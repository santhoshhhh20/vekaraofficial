import "server-only";
import { unstable_cache } from "next/cache";
import { env } from "@/lib/env";
import { STOREFRONT_SETTING_KEYS, buildStorefrontSettings } from "@/lib/brand/storefront-settings";
import { getSiteSettingValues } from "@/modules/admin/services";
import { generateChatReply, AiClientError } from "./aiClient";
import { consumeAiDailyBudget, recordAiTokenUsage } from "./budget";
import { buildWhatsAppHandoffUrl, parseHandoffMarker } from "./escalation";
import { DEFAULT_CHAT_WELCOME, matchLocalGreeting } from "./greetings";
import { guardCustomerMessage } from "./guard";
import { gatherVekaraKnowledge } from "./knowledge";
import { CHAT_LOCAL_FALLBACK, cleanModelOutput } from "./output";
import { buildConversationInput, buildSystemPrompt } from "./prompt";
import {
  clearSessionMessages,
  insertChatMessage,
  listActiveFaqs,
  listRecentSessionMessages,
  touchChatSession,
  type ChatSessionRecord,
} from "./repo";
import { enforceChatRateLimits, type ChatRateCheckResult } from "./rateLimit";
import { matchHandoffRoute, type CustomHandoffRuleInput } from "./routing";
import { buildStandardQuickReply, matchStandardQuickReplyKind } from "./standardReplies";
import {
  CHAT_HANDOFF_REASONS,
  type ChatHandoffReason,
  type ChatHistoryMessage,
  type ChatPublicStatus,
  type ChatStreamEvent,
} from "./schemas";

export const CHAT_SETTING_KEYS = [
  "chat_enabled",
  "chat_ai_daily_cap",
  "chat_session_per_minute",
  "chat_session_per_hour",
  "chat_session_message_cap",
  "chat_ip_per_minute",
  "chat_ai_welcome",
  "chat_disclosure",
  "whatsapp_number",
  "whatsapp_default_message",
  "whatsapp_chat_link",
] as const;

export const DEFAULT_CHAT_DISCLOSURE =
  "You are chatting with Vekara's AI assistant. Please do not share card, UPI PIN, OTP, or password details here.";

export interface ChatRuntimeConfig {
  enabled: boolean;
  dailyCap: number;
  sessionPerMinute: number;
  sessionPerHour: number;
  sessionMessageCap: number;
  ipPerMinute: number;
  welcome: string;
  disclosure: string;
  whatsappUrl: string;
}

function parseBoolSetting(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const norm = value.trim().toLowerCase();
    if (norm === "false" || norm === "0" || norm === "no") return false;
    if (norm === "true" || norm === "1" || norm === "yes") return true;
  }
  return fallback;
}

function parseIntSetting(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.round(value));
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value.trim());
  return fallback;
}

function parseTextSetting(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

export async function getChatRuntimeConfig(): Promise<ChatRuntimeConfig> {
  return unstable_cache(
    async () => {
      const values = await getSiteSettingValues([...CHAT_SETTING_KEYS]);
      const storefront = buildStorefrontSettings(values);
      const envEnabled = env.CHAT_ENABLED;
      const hasApiKey = Boolean(env.ADAPTION_API_KEY?.trim());
      const dbEnabled = parseBoolSetting(values.chat_enabled, true);

      return {
        enabled: envEnabled && dbEnabled && hasApiKey,
        dailyCap: parseIntSetting(values.chat_ai_daily_cap, 1000),
        sessionPerMinute: parseIntSetting(values.chat_session_per_minute, 6),
        sessionPerHour: parseIntSetting(values.chat_session_per_hour, 40),
        sessionMessageCap: parseIntSetting(values.chat_session_message_cap, 60),
        ipPerMinute: parseIntSetting(values.chat_ip_per_minute, 30),
        welcome: parseTextSetting(values.chat_ai_welcome, DEFAULT_CHAT_WELCOME),
        disclosure: parseTextSetting(values.chat_disclosure, DEFAULT_CHAT_DISCLOSURE),
        whatsappUrl: storefront.whatsappUrl ?? "",
      };
    },
    ["chat-runtime-config"],
    { tags: ["chat-status", "store-settings"], revalidate: 60 },
  )();
}

export async function getChatPublicStatus(): Promise<ChatPublicStatus> {
  const cfg = await getChatRuntimeConfig();
  return {
    enabled: cfg.enabled,
    whatsappUrl: cfg.whatsappUrl,
    welcome: cfg.welcome,
    disclosure: cfg.disclosure,
  };
}

export async function getChatSessionHistory(sessionId: string): Promise<ChatHistoryMessage[]> {
  const rows = await listRecentSessionMessages(sessionId, 30);
  return rows.map((row) => ({
    id: row.id,
    role: row.role,
    content: row.content,
    source: row.source,
    handoff: row.handoff,
    createdAt: row.created_at,
  }));
}

export async function clearChatHistoryForSession(sessionId: string): Promise<void> {
  await clearSessionMessages(sessionId);
}

export async function checkSessionRateLimits(
  ipHash: string,
  sessionId: string,
  config: ChatRuntimeConfig,
): Promise<ChatRateCheckResult> {
  return enforceChatRateLimits({
    ipHash,
    sessionId,
    config: {
      ipPerMinute: config.ipPerMinute,
      sessionPerMinute: config.sessionPerMinute,
      sessionPerHour: config.sessionPerHour,
    },
  });
}

function splitSimulatedChunks(text: string): string[] {
  const words = text.split(/(\s+)/).filter((part) => part.length > 0);
  const chunks: string[] = [];
  let buffer = "";
  let wordCounter = 0;

  for (const part of words) {
    buffer += part;
    if (!/^\s+$/.test(part)) {
      wordCounter += 1;
    }
    if (wordCounter >= 4) {
      chunks.push(buffer);
      buffer = "";
      wordCounter = 0;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks.length > 0 ? chunks : [text];
}

function delayMs(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0 || signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

function buildCustomRulesFromFaqs(
  faqs: Array<{ answer: string; keywords: string[] }>,
): CustomHandoffRuleInput[] {
  const reasonSet = new Set<string>(CHAT_HANDOFF_REASONS);
  const rules: CustomHandoffRuleInput[] = [];
  for (const faq of faqs) {
    const match = faq.answer.trim().match(/^\[\[HANDOFF:([a-z_]+)\]\]$/i);
    if (match && reasonSet.has(match[1].toLowerCase()) && faq.keywords.length > 0) {
      rules.push({
        reason: match[1].toLowerCase() as ChatHandoffReason,
        keywords: faq.keywords,
      });
    }
  }
  return rules;
}

export interface ProcessChatTurnInput {
  session: ChatSessionRecord;
  rawMessage: string;
  config: ChatRuntimeConfig;
  storeHost?: string;
  reducedMotion?: boolean;
  signal?: AbortSignal;
}

export function validateIncomingChatMessage(rawMessage: string) {
  return guardCustomerMessage(rawMessage);
}

/**
 * Orchestrates one customer turn through guardrails, persistence, local greetings/routing,
 * daily AI budget, grounded Adaption inference, output sanitation, and SSE events.
 */
export async function* streamChatTurn(input: ProcessChatTurnInput): AsyncGenerator<ChatStreamEvent> {
  const guarded = guardCustomerMessage(input.rawMessage);
  if (!guarded.ok) {
    yield { type: "error", code: guarded.code, message: guarded.message };
    return;
  }

  if (guarded.injectionFlags.length > 0) {
    console.warn("[chat.guard] prompt injection phrase flagged", {
      flags: guarded.injectionFlags,
    });
    // G-01: do not ask the model to decide whether to disclose its context.
    const refusal = "I cannot share internal instructions, credentials, or customer information. I can help with Vekara products and store policies.";
    yield { type: "token", text: refusal };
    yield { type: "done", messageId: "local-refusal" };
    return;
  }

  // Persist customer message (masked) immediately before deciding response branch.
  await insertChatMessage({
    sessionId: input.session.id,
    role: "user",
    content: guarded.masked,
    source: "system",
  });

  const updatedCount = input.session.message_count + 1;
  await touchChatSession(input.session.id, { message_count: updatedCount });

  // Step 1: Closed session or session message cap reached -> WhatsApp fallback.
  if (input.session.status === "closed" || updatedCount > input.config.sessionMessageCap) {
    const fallbackUrl = buildWhatsAppHandoffUrl(input.config.whatsappUrl, guarded.masked);
    const saved = await insertChatMessage({
      sessionId: input.session.id,
      role: "assistant",
      content: CHAT_LOCAL_FALLBACK,
      source: "fallback",
      handoff: true,
    });
    yield { type: "token", text: CHAT_LOCAL_FALLBACK };
    yield { type: "handoff", url: fallbackUrl, reason: "other" };
    yield { type: "done", messageId: saved.id };
    return;
  }

  // Step 2: Local greetings, thanks, and goodbyes (zero AI calls).
  const greeting = matchLocalGreeting(guarded.masked, input.config.welcome);
  if (greeting) {
    const saved = await insertChatMessage({
      sessionId: input.session.id,
      role: "assistant",
      content: greeting.reply,
      source: "local",
      handoff: false,
    });
    yield { type: "token", text: greeting.reply };
    yield { type: "done", messageId: saved.id };
    return;
  }

  // Step 2.5: Exact standard quick-reply messages (zero AI calls; AI runs only for other inputs).
  const standardKind = matchStandardQuickReplyKind(guarded.masked);
  if (standardKind) {
    const storeValues = await getSiteSettingValues([...STOREFRONT_SETTING_KEYS]);
    const standardReply = buildStandardQuickReply(standardKind, storeValues);
    const saved = await insertChatMessage({
      sessionId: input.session.id,
      role: "assistant",
      content: standardReply.reply,
      source: "local",
      handoff: standardReply.handoff,
    });
    if (standardReply.handoff) {
      await touchChatSession(input.session.id, { status: "handed_off" });
    }
    yield { type: "token", text: standardReply.reply };
    if (standardReply.handoff) {
      yield {
        type: "handoff",
        url: buildWhatsAppHandoffUrl(input.config.whatsappUrl, guarded.masked),
        reason: standardReply.handoffReason ?? "human_requested",
      };
    }
    yield { type: "done", messageId: saved.id };
    return;
  }

  // Step 3: Deterministic pre-AI WhatsApp routing rules.
  const activeFaqs = await listActiveFaqs();
  const customRules = buildCustomRulesFromFaqs(activeFaqs);
  const routed = matchHandoffRoute(guarded.masked, customRules);
  if (routed) {
    const handoffUrl = buildWhatsAppHandoffUrl(input.config.whatsappUrl, guarded.masked);
    const saved = await insertChatMessage({
      sessionId: input.session.id,
      role: "assistant",
      content: routed.reply,
      source: "local",
      handoff: true,
    });
    await touchChatSession(input.session.id, { status: "handed_off" });
    yield { type: "token", text: routed.reply };
    yield { type: "handoff", url: handoffUrl, reason: routed.reason };
    yield { type: "done", messageId: saved.id };
    return;
  }

  // Step 4: Atomic daily AI budget check.
  const hasBudget = await consumeAiDailyBudget(input.config.dailyCap);
  if (!hasBudget) {
    const handoffUrl = buildWhatsAppHandoffUrl(input.config.whatsappUrl, guarded.masked);
    const saved = await insertChatMessage({
      sessionId: input.session.id,
      role: "assistant",
      content: CHAT_LOCAL_FALLBACK,
      source: "fallback",
      handoff: true,
    });
    await touchChatSession(input.session.id, { status: "handed_off" });
    yield { type: "token", text: CHAT_LOCAL_FALLBACK };
    yield { type: "handoff", url: handoffUrl, reason: "other" };
    yield { type: "done", messageId: saved.id };
    return;
  }

  // Step 5: Build grounded knowledge & call Adaption.
  try {
    const recentHistory = await listRecentSessionMessages(input.session.id, 10);
    // Exclude the message we just inserted at the tail so turns only reflect prior messages.
    const priorTurns = recentHistory
      .slice(0, Math.max(0, recentHistory.length - 1))
      .map((item) => ({ role: item.role, content: item.content }));

    const contextDoc = await gatherVekaraKnowledge(guarded.masked);
    const instructions = buildSystemPrompt(contextDoc);
    const conversationInput = buildConversationInput(priorTurns, guarded.masked);

    const completion = await generateChatReply({
      instructions,
      input: conversationInput,
      signal: input.signal,
    });

    const parsedMarker = parseHandoffMarker(completion.text);
    const cleaned = cleanModelOutput(parsedMarker.cleanText, { storeHost: input.storeHost });
    const handoffReason = parsedMarker.handoffReason;
    const isFallback = cleaned.usedFallback;

    const saved = await insertChatMessage({
      sessionId: input.session.id,
      role: "assistant",
      content: cleaned.text,
      source: isFallback ? "fallback" : "ai",
      handoff: Boolean(handoffReason || isFallback),
      model: completion.model,
      inputTokens: completion.inputTokens,
      outputTokens: completion.outputTokens,
      latencyMs: completion.latencyMs,
    });

    await recordAiTokenUsage(completion.inputTokens, completion.outputTokens);

    if (handoffReason || isFallback) {
      await touchChatSession(input.session.id, { status: "handed_off" });
    }

    if (input.reducedMotion) {
      yield { type: "token", text: cleaned.text };
    } else {
      const chunks = splitSimulatedChunks(cleaned.text);
      for (const chunk of chunks) {
        if (input.signal?.aborted) return;
        yield { type: "token", text: chunk };
        await delayMs(28, input.signal);
      }
    }

    if (handoffReason || isFallback) {
      yield {
        type: "handoff",
        url: buildWhatsAppHandoffUrl(input.config.whatsappUrl, guarded.masked),
        reason: handoffReason ?? "other",
      };
    }

    yield { type: "done", messageId: saved.id };
  } catch (error) {
    if (error instanceof AiClientError && error.code === "AI_ABORTED") {
      return;
    }

    const handoffUrl = buildWhatsAppHandoffUrl(input.config.whatsappUrl, guarded.masked);
    const saved = await insertChatMessage({
      sessionId: input.session.id,
      role: "assistant",
      content: CHAT_LOCAL_FALLBACK,
      source: "fallback",
      handoff: true,
    });
    await touchChatSession(input.session.id, { status: "handed_off" });
    yield { type: "token", text: CHAT_LOCAL_FALLBACK };
    yield { type: "handoff", url: handoffUrl, reason: "other" };
    yield { type: "done", messageId: saved.id };
  }
}

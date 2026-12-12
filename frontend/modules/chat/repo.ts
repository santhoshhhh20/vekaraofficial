import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceSupabaseClient } from "@/lib/supabase/server-client";
import type { ChatHandoffReason, ChatMessageSource, ChatSessionStatus } from "./schemas";

function db(): SupabaseClient {
  // Chat tables are defined in additive migration 20261206180000_ai_chat.sql without modifying lib/database.types.ts.
  return createServiceSupabaseClient() as unknown as SupabaseClient;
}

export interface ChatSessionRecord {
  id: string;
  token_hash: string;
  user_id: string | null;
  status: ChatSessionStatus;
  message_count: number;
  ip_hash: string | null;
  created_at: string;
  last_active_at: string;
  expires_at: string;
}

export interface ChatMessageRecord {
  id: string;
  session_id: string;
  role: "user" | "assistant";
  content: string;
  source: ChatMessageSource;
  handoff: boolean;
  model: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  latency_ms: number | null;
  created_at: string;
}

export interface ChatFaqRecord {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
  is_active: boolean;
  sort_order: number;
  updated_at: string;
}

export interface ChatUsageDailyRecord {
  day: string;
  ai_calls: number;
  input_tokens: number;
  output_tokens: number;
}

export async function findSessionByTokenHash(tokenHash: string): Promise<ChatSessionRecord | null> {
  const { data, error } = await db()
    .from("chat_sessions")
    .select("id,token_hash,user_id,status,message_count,ip_hash,created_at,last_active_at,expires_at")
    .eq("token_hash", tokenHash)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  if (error) throw error;
  return (data as ChatSessionRecord | null) ?? null;
}

export async function createChatSession(input: {
  tokenHash: string;
  userId: string | null;
  ipHash: string;
}): Promise<ChatSessionRecord> {
  const { data, error } = await db()
    .from("chat_sessions")
    .insert({
      token_hash: input.tokenHash,
      user_id: input.userId,
      ip_hash: input.ipHash,
      status: "open",
      message_count: 0,
    })
    .select("id,token_hash,user_id,status,message_count,ip_hash,created_at,last_active_at,expires_at")
    .single();

  if (error) throw error;
  return data as ChatSessionRecord;
}

export async function touchChatSession(
  sessionId: string,
  updates: Partial<{
    status: ChatSessionStatus;
    user_id: string | null;
    message_count: number;
    last_active_at: string;
  }>,
): Promise<void> {
  const { error } = await db()
    .from("chat_sessions")
    .update({
      ...updates,
      last_active_at: updates.last_active_at ?? new Date().toISOString(),
    })
    .eq("id", sessionId);

  if (error) throw error;
}

export async function insertChatMessage(input: {
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  source: ChatMessageSource;
  handoff?: boolean;
  model?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  latencyMs?: number | null;
}): Promise<ChatMessageRecord> {
  const { data, error } = await db()
    .from("chat_messages")
    .insert({
      session_id: input.sessionId,
      role: input.role,
      content: input.content.slice(0, 2000),
      source: input.source,
      handoff: Boolean(input.handoff),
      model: input.model ?? null,
      input_tokens: input.inputTokens ?? null,
      output_tokens: input.outputTokens ?? null,
      latency_ms: input.latencyMs ?? null,
    })
    .select("id,session_id,role,content,source,handoff,model,input_tokens,output_tokens,latency_ms,created_at")
    .single();

  if (error) throw error;
  return data as ChatMessageRecord;
}

export async function listRecentSessionMessages(sessionId: string, limit = 30): Promise<ChatMessageRecord[]> {
  const { data, error } = await db()
    .from("chat_messages")
    .select("id,session_id,role,content,source,handoff,model,input_tokens,output_tokens,latency_ms,created_at")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return ((data as ChatMessageRecord[]) ?? []).reverse();
}

export async function clearSessionMessages(sessionId: string): Promise<void> {
  const { error: deleteError } = await db().from("chat_messages").delete().eq("session_id", sessionId);
  if (deleteError) throw deleteError;

  const { error: updateError } = await db()
    .from("chat_sessions")
    .update({ message_count: 0, status: "open", last_active_at: new Date().toISOString() })
    .eq("id", sessionId);
  if (updateError) throw updateError;
}

export async function hitRateLimitRpc(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await db().rpc("chat_rate_hit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) throw error;
  return Boolean(data);
}

export async function consumeDailyBudgetRpc(dailyCap: number): Promise<boolean> {
  const { data, error } = await db().rpc("chat_budget_consume", {
    p_cap: dailyCap,
  });
  if (error) throw error;
  return Boolean(data);
}

export async function addDailyUsageTokensRpc(inputTokens: number, outputTokens: number): Promise<void> {
  const { error } = await db().rpc("chat_usage_add_tokens", {
    p_input_tokens: Math.max(0, Math.round(inputTokens)),
    p_output_tokens: Math.max(0, Math.round(outputTokens)),
  });
  if (error) throw error;
}

export async function listActiveFaqs(): Promise<ChatFaqRecord[]> {
  const { data, error } = await db()
    .from("chat_faq")
    .select("id,question,answer,keywords,is_active,sort_order,updated_at")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return (data as ChatFaqRecord[]) ?? [];
}

export async function listAllFaqsAdmin(): Promise<ChatFaqRecord[]> {
  const { data, error } = await db()
    .from("chat_faq")
    .select("id,question,answer,keywords,is_active,sort_order,updated_at")
    .order("sort_order", { ascending: true })
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return (data as ChatFaqRecord[]) ?? [];
}

export async function saveFaqAdmin(input: {
  id?: string;
  question: string;
  answer: string;
  keywords: string[];
  is_active: boolean;
  sort_order: number;
}): Promise<ChatFaqRecord> {
  const payload = {
    question: input.question,
    answer: input.answer,
    keywords: input.keywords,
    is_active: input.is_active,
    sort_order: input.sort_order,
  };

  if (input.id) {
    const { data, error } = await db()
      .from("chat_faq")
      .update(payload)
      .eq("id", input.id)
      .select("id,question,answer,keywords,is_active,sort_order,updated_at")
      .single();
    if (error) throw error;
    return data as ChatFaqRecord;
  }

  const { data, error } = await db()
    .from("chat_faq")
    .insert(payload)
    .select("id,question,answer,keywords,is_active,sort_order,updated_at")
    .single();
  if (error) throw error;
  return data as ChatFaqRecord;
}

export async function deleteFaqAdmin(id: string): Promise<void> {
  const { error } = await db().from("chat_faq").delete().eq("id", id);
  if (error) throw error;
}

export async function getTodayUsageAdmin(): Promise<ChatUsageDailyRecord> {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await db()
    .from("chat_usage_daily")
    .select("day,ai_calls,input_tokens,output_tokens")
    .eq("day", today)
    .maybeSingle();

  if (error) throw error;
  return (
    (data as ChatUsageDailyRecord | null) ?? {
      day: today,
      ai_calls: 0,
      input_tokens: 0,
      output_tokens: 0,
    }
  );
}

export interface AdminHandoffQueueItem {
  id: string;
  status: ChatSessionStatus;
  message_count: number;
  last_active_at: string;
  last_question: string;
}

export async function listHandoffQueueAdmin(limit = 40): Promise<AdminHandoffQueueItem[]> {
  const { data: sessions, error: sessionsError } = await db()
    .from("chat_sessions")
    .select("id,status,message_count,last_active_at")
    .eq("status", "handed_off")
    .order("last_active_at", { ascending: false })
    .limit(limit);

  if (sessionsError) throw sessionsError;
  const rows = (sessions as Array<{ id: string; status: ChatSessionStatus; message_count: number; last_active_at: string }>) ?? [];
  if (rows.length === 0) return [];

  const { data: userMsgs, error: msgError } = await db()
    .from("chat_messages")
    .select("session_id,content,created_at")
    .in(
      "session_id",
      rows.map((r) => r.id),
    )
    .eq("role", "user")
    .order("created_at", { ascending: false });

  if (msgError) throw msgError;
  const latestBySession = new Map<string, string>();
  for (const msg of (userMsgs as Array<{ session_id: string; content: string }>) ?? []) {
    if (!latestBySession.has(msg.session_id)) {
      latestBySession.set(msg.session_id, msg.content);
    }
  }

  return rows.map((row) => ({
    ...row,
    last_question: latestBySession.get(row.id) ?? "Requested WhatsApp support",
  }));
}

export interface AdminQuestionLogItem {
  id: string;
  session_id: string;
  content: string;
  source: ChatMessageSource;
  handoff: boolean;
  created_at: string;
}

export async function listRecentQuestionsAdmin(limit = 200): Promise<AdminQuestionLogItem[]> {
  const { data: allMessages, error } = await db()
    .from("chat_messages")
    .select("id,session_id,role,content,source,handoff,created_at")
    .order("created_at", { ascending: false })
    .limit(limit * 3);

  if (error) throw error;
  const rows = (allMessages as Array<{
    id: string;
    session_id: string;
    role: "user" | "assistant";
    content: string;
    source: ChatMessageSource;
    handoff: boolean;
    created_at: string;
  }>) ?? [];

  // Correlate each user message with the source/handoff of the immediately following assistant reply when available.
  const assistantBySession = new Map<string, Array<{ source: ChatMessageSource; handoff: boolean; created_at: string }>>();
  for (const row of rows) {
    if (row.role === "assistant") {
      const list = assistantBySession.get(row.session_id) ?? [];
      list.push({ source: row.source, handoff: row.handoff, created_at: row.created_at });
      assistantBySession.set(row.session_id, list);
    }
  }

  const questions: AdminQuestionLogItem[] = [];
  for (const row of rows) {
    if (row.role !== "user") continue;
    const replies = assistantBySession.get(row.session_id) ?? [];
    const matchedReply = [...replies]
      .reverse()
      .find((reply) => reply.created_at >= row.created_at);

    questions.push({
      id: row.id,
      session_id: row.session_id,
      content: row.content,
      source: matchedReply?.source ?? row.source,
      handoff: matchedReply?.handoff ?? row.handoff,
      created_at: row.created_at,
    });
    if (questions.length >= limit) break;
  }

  return questions;
}

export type { ChatHandoffReason };

"use server";

import { revalidateTag } from "next/cache";
import { saveAdminEntity, logAdminAction, getSiteSettingValues } from "@/modules/admin/services";
import { buildStorefrontSettings } from "@/lib/brand/storefront-settings";
import { requireAdminContext } from "@/modules/users/services/user.service";
import {
  deleteFaqAdmin,
  getTodayUsageAdmin,
  listAllFaqsAdmin,
  listHandoffQueueAdmin,
  listRecentQuestionsAdmin,
  saveFaqAdmin,
} from "@/modules/chat/repo";
import { ChatFaqInputSchema, ChatSettingsSchema } from "@/modules/chat/schemas";
import { CHAT_SETTING_KEYS } from "@/modules/chat/service";

export async function saveChatSettingsAction(input: {
  chat_enabled: boolean;
  chat_ai_daily_cap: number;
  chat_session_per_minute: number;
  chat_session_per_hour: number;
  chat_session_message_cap: number;
  chat_ip_per_minute: number;
}) {
  const { user } = await requireAdminContext();
  const parsed = ChatSettingsSchema.parse(input);

  const pairs: Array<[string, string]> = [
    ["chat_enabled", parsed.chat_enabled ? "true" : "false"],
    ["chat_ai_daily_cap", String(parsed.chat_ai_daily_cap)],
    ["chat_session_per_minute", String(parsed.chat_session_per_minute)],
    ["chat_session_per_hour", String(parsed.chat_session_per_hour)],
    ["chat_session_message_cap", String(parsed.chat_session_message_cap)],
    ["chat_ip_per_minute", String(parsed.chat_ip_per_minute)],
  ];

  await Promise.all(
    pairs.map(([key, value]) => saveAdminEntity(user.id, "site_settings", { key, value }, key)),
  );

  await logAdminAction(user.id, "update", "chat_settings", "site_settings", parsed);
  revalidateTag("chat-status", "max");
  revalidateTag("store-settings", "max");

  return { ok: true, settings: parsed };
}

export async function saveChatFaqAction(input: {
  id?: string;
  question: string;
  answer: string;
  keywords: string[];
  is_active: boolean;
  sort_order: number;
}) {
  const { user } = await requireAdminContext();
  const parsed = ChatFaqInputSchema.parse(input);
  const saved = await saveFaqAdmin(parsed);
  await logAdminAction(
    user.id,
    parsed.id ? "update" : "create",
    "chat_faq",
    saved.id,
    { question: saved.question, is_active: saved.is_active, sort_order: saved.sort_order },
  );
  revalidateTag("chat-status", "max");
  return { ok: true, faq: saved };
}

export async function deleteChatFaqAction(id: string) {
  const { user } = await requireAdminContext();
  await deleteFaqAdmin(id);
  await logAdminAction(user.id, "delete", "chat_faq", id, {});
  revalidateTag("chat-status", "max");
  return { ok: true, id };
}

export async function getAdminChatSnapshotAction() {
  await requireAdminContext();
  const [usage, handoffs, questions, faqs, settingsMap] = await Promise.all([
    getTodayUsageAdmin(),
    listHandoffQueueAdmin(40),
    listRecentQuestionsAdmin(200),
    listAllFaqsAdmin(),
    getSiteSettingValues([...CHAT_SETTING_KEYS]),
  ]);

  const storefront = buildStorefrontSettings(settingsMap);

  return {
    usage,
    handoffs,
    questions,
    faqs,
    whatsappUrl: storefront.whatsappUrl ?? "",
  };
}

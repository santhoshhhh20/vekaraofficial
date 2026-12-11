import { z } from "zod";

export const CHAT_HANDOFF_REASONS = [
  "order_or_delivery",
  "payment_or_refund",
  "complaint",
  "bulk_or_custom",
  "not_in_context",
  "human_requested",
  "other",
] as const;

export type ChatHandoffReason = (typeof CHAT_HANDOFF_REASONS)[number];

export const ChatMessageInputSchema = z
  .object({
    message: z.string(),
  })
  .strict();

export type ChatMessageInput = z.infer<typeof ChatMessageInputSchema>;

export const ChatSettingsSchema = z
  .object({
    chat_enabled: z.boolean(),
    chat_ai_daily_cap: z.coerce.number().int().min(0).max(100_000),
    chat_session_per_minute: z.coerce.number().int().min(1).max(120),
    chat_session_per_hour: z.coerce.number().int().min(1).max(2000),
    chat_session_message_cap: z.coerce.number().int().min(1).max(500),
    chat_ip_per_minute: z.coerce.number().int().min(1).max(500),
  })
  .strict();

export type ChatSettingsInput = z.infer<typeof ChatSettingsSchema>;

export const ChatFaqInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    question: z.string().trim().min(3, "Question must be 3 to 200 characters.").max(200, "Question must be 3 to 200 characters."),
    answer: z.string().trim().min(3, "Answer must be 3 to 1200 characters.").max(1200, "Answer must be 3 to 1200 characters."),
    keywords: z.array(z.string().trim().min(1).max(60)).max(25).default([]),
    is_active: z.boolean().default(true),
    sort_order: z.coerce.number().int().min(-1000).max(10_000).default(0),
  })
  .strict();

export type ChatFaqInput = z.infer<typeof ChatFaqInputSchema>;

export type ChatMessageSource = "local" | "ai" | "fallback" | "system";
export type ChatSessionStatus = "open" | "handed_off" | "closed";

export type ChatStreamEvent =
  | { type: "token"; text: string }
  | { type: "handoff"; url: string; reason: ChatHandoffReason }
  | { type: "done"; messageId: string }
  | { type: "error"; code: string; message: string };

export interface ChatHistoryMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  source: ChatMessageSource;
  handoff: boolean;
  createdAt: string;
}

export interface ChatPublicStatus {
  enabled: boolean;
  whatsappUrl: string;
  welcome: string;
  disclosure: string;
}

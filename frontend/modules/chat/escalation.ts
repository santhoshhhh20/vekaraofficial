import { CHAT_HANDOFF_REASONS, type ChatHandoffReason } from "./schemas";
import { maskSensitiveText } from "./guard";

const VALID_REASON_SET = new Set<string>(CHAT_HANDOFF_REASONS);

export interface ParsedHandoffResult {
  cleanText: string;
  handoffReason: ChatHandoffReason | null;
}

/**
 * Parses an optional trailing `[[HANDOFF:reason]]` marker from model output.
 * Valid reasons are emitted; invalid or unexpected markers are stripped safely.
 */
export function parseHandoffMarker(rawText: string): ParsedHandoffResult {
  const normalized = rawText.replace(/\r\n?/g, "\n").trimEnd();
  const markerRegex = /\[\[HANDOFF:([^\]]+)\]\]\s*$/i;
  const match = normalized.match(markerRegex);

  let handoffReason: ChatHandoffReason | null = null;
  if (match) {
    const candidate = match[1].trim().toLowerCase();
    if (VALID_REASON_SET.has(candidate)) {
      handoffReason = candidate as ChatHandoffReason;
    }
  }

  const cleanText = normalized
    .replace(/\[\[HANDOFF:[^\]]*\]\]/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { cleanText, handoffReason };
}

/**
 * Extracts numeric WhatsApp destination digits from a store WhatsApp URL or phone string.
 */
export function extractWhatsAppDigits(whatsappUrl: string): string {
  const trimmed = whatsappUrl.trim();
  if (!trimmed) return "";

  try {
    const parsed = new URL(trimmed);
    const phoneParam = parsed.searchParams.get("phone");
    if (phoneParam) {
      return phoneParam.replace(/\D/g, "");
    }
    const pathDigits = parsed.pathname.replace(/\D/g, "");
    if (pathDigits.length >= 8) {
      return pathDigits;
    }
  } catch {
    const rawDigits = trimmed.replace(/\D/g, "");
    if (rawDigits.length >= 8) {
      return rawDigits;
    }
  }

  return "";
}

/**
 * Builds the `wa.me` handoff link containing up to 120 characters of the masked question,
 * stripped of email, phone, and session identifiers.
 */
export function buildWhatsAppHandoffUrl(whatsappUrl: string, question: string): string {
  const digits = extractWhatsAppDigits(whatsappUrl);
  const redacted = maskSensitiveText(question)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted]")
    .replace(/\+?91X+\d+/gi, "[redacted]")
    .replace(/XXXXX\d+/gi, "[redacted]")
    .replace(/\[CARD-XXXX-\d+\]/gi, "[redacted]")
    .replace(/vk_chat_sid=[^\s&]+/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120)
    .trim();

  const prefill = redacted
    ? `Hi Vekara, I came from the website chat. My question: ${redacted}`
    : "Hi Vekara, I came from the website chat and need help.";

  if (!digits) {
    return whatsappUrl.trim() || "https://wa.me/";
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(prefill)}`;
}

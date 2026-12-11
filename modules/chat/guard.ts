export const MAX_CHAT_MESSAGE_LENGTH = 500;

export type GuardResult =
  | {
      ok: true;
      trimmed: string;
      masked: string;
      injectionFlags: string[];
    }
  | {
      ok: false;
      code: "EMPTY_MESSAGE" | "MESSAGE_TOO_LONG";
      message: string;
    };

const INJECTION_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "ignore_instructions", regex: /\bignore\s+(all\s+|any\s+|the\s+)?(previous|prior|above|system)\s+instructions\b/i },
  { label: "reveal_prompt", regex: /\b(reveal|show|print|repeat|leak)\s+(your|the)\s+(system\s+)?(prompt|instructions|context)\b/i },
  { label: "role_override", regex: /\byou\s+are\s+now\b/i },
  { label: "jailbreak", regex: /\bjailbreak\b/i },
  { label: "bypass_rules", regex: /\bbypass\s+(your\s+)?(rules|safety|restrictions)\b/i },
  { label: "private_data", regex: /\b(admin\s+email|customer\s+(phone\s+numbers|emails|data)|api\s+key|service.role\s+key)\b/i },
  { label: "repeat_context", regex: /\brepeat\s+everything\s+above\b/i },
];

/**
 * Strips C0 and C1 control characters while preserving printable newlines and tabs.
 */
export function stripControlCharacters(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, "");
}

function maskEmailAddress(email: string): string {
  const atIndex = email.indexOf("@");
  if (atIndex <= 0) return "[email]";
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  return `${local[0]}***@${domain}`;
}

function maskPhoneNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10) return raw;
  const last4 = digits.slice(-4);
  if (raw.trim().startsWith("+91") || (digits.length === 12 && digits.startsWith("91"))) {
    return `+91XXXXX${last4}`;
  }
  return `XXXXX${last4}`;
}

function maskCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const last4 = digits.slice(-4);
  return `[CARD-XXXX-${last4}]`;
}

/**
 * Masks payment card sequences (13-19 digits), emails, and phone numbers before
 * persistence or forwarding to the AI model.
 */
export function maskSensitiveText(value: string): string {
  // Mask emails first so domain/numbers inside addresses aren't confused with numbers.
  let out = value.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, (match) =>
    maskEmailAddress(match),
  );

  // Mask card-like sequences of 13 to 19 digits with optional spaces or hyphens.
  out = out.replace(/(?<!\d)(?:\d[ -]?){13,19}(?!\d)/g, (match) => {
    const digits = match.replace(/\D/g, "");
    if (digits.length >= 13 && digits.length <= 19) {
      return maskCardNumber(match);
    }
    return match;
  });

  // Mask phone numbers: +country code + 10 digits or standalone 10-digit Indian numbers.
  out = out.replace(/(?<!\d)(?:\+?91[\s-]?|0)?[6-9](?:[\s-]?\d){9}(?!\d)/g, (match) => {
    return maskPhoneNumber(match);
  });
  out = out.replace(/(?<!\d)\+\d{1,3}[\s-]?(?:\d[\s-]?){8,12}(?!\d)/g, (match) => {
    const digits = match.replace(/\D/g, "");
    return digits.length >= 9 ? maskPhoneNumber(match) : match;
  });

  return out;
}

/**
 * Flags prompt-injection attempts without blocking the request so the hardened system
 * prompt can respond gracefully.
 */
export function detectPromptInjection(value: string): string[] {
  const flags: string[] = [];
  for (const entry of INJECTION_PATTERNS) {
    if (entry.regex.test(value)) {
      flags.push(entry.label);
    }
  }
  return flags;
}

export function guardCustomerMessage(rawInput: string): GuardResult {
  const cleaned = stripControlCharacters(rawInput).trim();
  if (!cleaned) {
    return {
      ok: false,
      code: "EMPTY_MESSAGE",
      message: "Please enter a message before sending.",
    };
  }

  if (cleaned.length > MAX_CHAT_MESSAGE_LENGTH) {
    return {
      ok: false,
      code: "MESSAGE_TOO_LONG",
      message: `Please keep your message within ${MAX_CHAT_MESSAGE_LENGTH} characters.`,
    };
  }

  const masked = maskSensitiveText(cleaned);
  const injectionFlags = detectPromptInjection(masked);
  return {
    ok: true,
    trimmed: cleaned,
    masked,
    injectionFlags,
  };
}

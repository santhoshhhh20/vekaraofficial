export const CHAT_LOCAL_FALLBACK = "I can't answer that right now. Our team can help on WhatsApp.";
export const MAX_CHAT_OUTPUT_LENGTH = 1200;

export interface CleanOutputOptions {
  storeHost?: string;
}

export interface CleanOutputResult {
  text: string;
  usedFallback: boolean;
}

function normalizeHost(host?: string): string | null {
  if (!host) return null;
  return host.trim().toLowerCase().replace(/^www\./, "").split(":")[0] || null;
}

function isAllowlistedUrl(rawUrl: string, storeHost: string | null): boolean {
  try {
    const candidate = rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`;
    const parsed = new URL(candidate);
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (hostname === "wa.me" || hostname.endsWith(".wa.me")) {
      return true;
    }
    if (hostname === "vekara.in" || hostname.endsWith(".vekara.in")) {
      return true;
    }
    if (storeHost && (hostname === storeHost || hostname.endsWith(`.${storeHost}`))) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

const PROMPT_LEAK_LINE_PATTERNS = [
  /^\s*CONTEXT\s*:?\s*$/i,
  /^\s*Current time \(Asia\/Kolkata\):/i,
  /^\s*\[SYSTEM\]/i,
  /^\s*===\s*(STORE SETTINGS|CATEGORIES|BRANDS|FAQ|POLICIES|PRODUCT MATCHES)\s*===\s*$/i,
  /^\s*You are Vekara Assistant\b/i,
  /^\s*Escalation markers\s*:?\s*$/i,
];

/**
 * Strips non-allowlisted URLs, removes leaked prompt headers, caps replies at
 * 1200 characters, and falls back gracefully if empty.
 */
export function cleanModelOutput(rawText: string, options: CleanOutputOptions = {}): CleanOutputResult {
  const storeHost = normalizeHost(options.storeHost);
  let text = rawText
    .replace(/\r\n?/g, "\n")
    .replace(/\[\[HANDOFF:[^\]]*\]\]/gi, "");

  // Remove lines resembling internal system prompt or context delimiters.
  text = text
    .split("\n")
    .filter((line) => !PROMPT_LEAK_LINE_PATTERNS.some((pattern) => pattern.test(line)))
    .join("\n");

  // Strip non-allowlisted URLs (http/https or bare www links).
  text = text.replace(/\b(?:https?:\/\/|www\.)[^\s<>"')\]}]+/gi, (match) => {
    const cleanMatch = match.replace(/[.,;:!?]+$/, "");
    const trailingPunct = match.slice(cleanMatch.length);
    return isAllowlistedUrl(cleanMatch, storeHost) ? match : trailingPunct;
  });

  text = text
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!text) {
    return { text: CHAT_LOCAL_FALLBACK, usedFallback: true };
  }

  if (text.length > MAX_CHAT_OUTPUT_LENGTH) {
    const slice = text.slice(0, MAX_CHAT_OUTPUT_LENGTH);
    const lastSpace = slice.lastIndexOf(" ");
    text = (lastSpace > MAX_CHAT_OUTPUT_LENGTH - 120 ? slice.slice(0, lastSpace) : slice).trim();
  }

  if (!text) {
    return { text: CHAT_LOCAL_FALLBACK, usedFallback: true };
  }

  return { text, usedFallback: false };
}

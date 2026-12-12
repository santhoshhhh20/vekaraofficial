export const ANALYTICS_CONSENT_KEY = "vekara-analytics-consent";
export type AnalyticsConsentState = "granted" | "denied" | "unset";

export type AnalyticsEventName =
  | "view_item"
  | "select_size"
  | "add_to_cart"
  | "remove_from_cart"
  | "begin_checkout"
  | "add_payment_info"
  | "purchase"
  | "size_analyser_complete"
  | "whatsapp_click"
  | "review_read_more"
  | "filter_apply"
  | "search";

const ALLOWED_KEYS = new Set([
  "currency",
  "value",
  "item_id",
  "item_name",
  "item_category",
  "item_brand",
  "price",
  "quantity",
  "size",
  "step",
  "method",
  "transaction_id",
  "search_term",
  "filter_type",
  "filter_value",
  "surface",
  "fit_preference",
  "recommended_size",
  "source",
  "count",
]);

const SENSITIVE_KEY_PATTERN =
  /email|phone|mobile|full_name|customer_name|first_name|last_name|user_name|address|line1|line2|landmark|pincode|postal|token|secret|password|user_id/i;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    clarity?: (...args: unknown[]) => void;
  }
}

const sessionDedupeCache = new Set<string>();

export function getAnalyticsConsent(): AnalyticsConsentState {
  if (typeof window === "undefined") return "unset";
  try {
    const stored = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
    if (stored === "granted" || stored === "denied") return stored;
  } catch {
    return "unset";
  }
  return "unset";
}

export function setAnalyticsConsent(state: "granted" | "denied") {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, state);
    window.dispatchEvent(new CustomEvent("vekara:consent-updated", { detail: { consent: state } }));
  } catch {
    // Ignore storage write restriction errors in private browsing modes.
  }
}

/**
 * Strips any personal or non-allowlisted fields to comply with India DPDP Act 2023.
 */
export function sanitizeAnalyticsPayload(payload: Record<string, unknown> = {}) {
  const sanitized: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (!ALLOWED_KEYS.has(key) || SENSITIVE_KEY_PATTERN.test(key)) continue;
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed && !trimmed.includes("@")) {
        sanitized[key] = trimmed.slice(0, 120);
      }
    } else if (typeof value === "number" && Number.isFinite(value)) {
      sanitized[key] = value;
    } else if (typeof value === "boolean") {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

/**
 * Single telemetry wrapper gated on explicit customer consent.
 * Emits GA4 and Microsoft Clarity events once per action (when dedupeKey is provided).
 */
export function track(
  eventName: AnalyticsEventName,
  payload: Record<string, unknown> = {},
  options?: { dedupeKey?: string },
): boolean {
  if (typeof window === "undefined") return false;
  if (getAnalyticsConsent() !== "granted") return false;
  if (options?.dedupeKey) {
    const cacheKey = `${eventName}:${options.dedupeKey}`;
    if (sessionDedupeCache.has(cacheKey)) return false;
    sessionDedupeCache.add(cacheKey);
  }

  const clean = sanitizeAnalyticsPayload(payload);
  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", eventName, clean);
    }
    if (typeof window.clarity === "function") {
      window.clarity("event", eventName);
    }
  } catch {
    return false;
  }
  return true;
}

export function resetAnalyticsDedupeForTests() {
  sessionDedupeCache.clear();
}

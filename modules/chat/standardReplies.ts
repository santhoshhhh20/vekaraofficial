import { buildStorefrontSettings } from "@/lib/brand/storefront-settings";
import type { ChatHandoffReason } from "./schemas";

export type StandardQuickReplyKind =
  | "store_address"
  | "delivery"
  | "returns"
  | "find_my_size"
  | "talk_on_whatsapp";

export interface StandardQuickReplyMatch {
  kind: StandardQuickReplyKind;
  reply: string;
  handoff: boolean;
  handoffReason?: ChatHandoffReason;
}

const STANDARD_INPUT_MAP: Record<string, StandardQuickReplyKind> = {
  "store address": "store_address",
  delivery: "delivery",
  returns: "returns",
  "find my size": "find_my_size",
  "talk on whatsapp": "talk_on_whatsapp",
};

function formatRupeesWhole(paise: number): string {
  return `Rs ${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

/**
 * Matches only the five standard quick-reply inputs ("Store address", "Delivery",
 * "Returns", "Find my size", "Talk on WhatsApp") so they respond immediately using
 * verified store settings without invoking the AI agent. All other inputs proceed
 * to the standard routing / AI pipeline.
 */
export function matchStandardQuickReplyKind(input: string): StandardQuickReplyKind | null {
  const normalized = input
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return null;
  return STANDARD_INPUT_MAP[normalized] ?? null;
}

export function buildStandardQuickReply(
  kind: StandardQuickReplyKind,
  settingValues: Record<string, unknown>,
): StandardQuickReplyMatch {
  const store = buildStorefrontSettings(settingValues);

  switch (kind) {
    case "store_address": {
      const address = store.details.address || "RM Towers, Dhali Road, Udumalpet, Tamil Nadu";
      const hours = store.details.hours ? ` Store hours: ${store.details.hours}.` : "";
      const phone = store.details.phonePrimary ? ` Phone: ${store.details.phonePrimary}.` : "";
      return {
        kind,
        reply: `Visit Vekara at ${address}.${hours}${phone}`,
        handoff: false,
      };
    }

    case "delivery": {
      const windowText = store.deliveryWindow || "2 to 5 business days in Tamil Nadu and 4 to 7 days across India";
      const freePart =
        store.freeShippingThresholdPaise > 0
          ? ` Free delivery on orders above ${formatRupeesWhole(store.freeShippingThresholdPaise)}`
          : "";
      const flatPart =
        store.flatShippingPaise > 0
          ? `${freePart ? ", or " : " Standard shipping is "}${formatRupeesWhole(store.flatShippingPaise)} flat below that.`
          : freePart
            ? "."
            : "";
      return {
        kind,
        reply: `Delivery takes ${windowText}.${freePart}${flatPart} Enter your 6-digit pincode on any product page to check serviceability.`,
        handoff: false,
      };
    }

    case "returns": {
      const windowPart = store.returnsWindow
        ? `within ${store.returnsWindow} days`
        : "per product return terms";
      return {
        kind,
        reply: `Returns are accepted ${windowPart} if items meet the product return conditions. Contact Vekara support with your order number to initiate a return; approved refunds are sent to your original payment method.`,
        handoff: false,
      };
    }

    case "find_my_size":
      return {
        kind,
        reply:
          "Use our Size Analyser tool at /size-finder to match your measurements across brands. Since fits vary between brands, you can also share your chest, waist, or preferred fit here for guidance.",
        handoff: false,
      };

    case "talk_on_whatsapp":
      return {
        kind,
        reply: "Our Udumalpet showroom team can help you directly on WhatsApp.",
        handoff: true,
        handoffReason: "human_requested",
      };
  }
}

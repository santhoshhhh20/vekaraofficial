import { buildInstagramLink, buildWhatsAppLink } from "@/lib/social-links";
import { safeExternalMapUrl, settingStringList, settingStringMap, settingText, type StoreDetails } from "@/lib/brand/store-details";
import { BRAND_VALUES } from "@/lib/brand/navigation";

export const STOREFRONT_SETTING_KEYS = [
  "brand_name",
  "brand_tagline",
  "brand_values",
  "store_estd_year",
  "store_address",
  "store_map_url",
  "store_hours",
  "store_phone_primary",
  "store_phone_secondary",
  "store_email",
  "whatsapp_number",
  "whatsapp_default_message",
  "instagram_url",
  "featured_category_slugs",
  "category_images",
  "hero_fallback_headline",
  "whatsapp_chat_link",
  "returns_window_days",
  "delivery_window_text",
  "low_stock_threshold",
  "free_shipping_threshold_paise",
  "shipping_rules",
  "cod_enabled",
  "cod_fee_paise",
  "grievance_officer_name",
  "grievance_officer_contact",
  "grievance_ack_sla",
  "grievance_resolution_sla",
  "ga_measurement_id",
  "clarity_project_id",
] as const;

function settingInt(value: unknown, fallback: number | null = null): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) return value;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value.trim());
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const key of ["amount_paise", "days", "threshold", "value", "flat_shipping_paise"]) {
      const candidate = (value as Record<string, unknown>)[key];
      if (typeof candidate === "number" && Number.isInteger(candidate) && candidate >= 0) return candidate;
    }
  }
  return fallback;
}

function settingBool(value: unknown, fallback = false): boolean {
  if (typeof value === "boolean") return value;
  if (value && typeof value === "object" && !Array.isArray(value) && "enabled" in value) {
    return Boolean((value as { enabled?: unknown }).enabled);
  }
  return fallback;
}

function safeGaId(value: unknown): string | null {
  const raw = settingText(value);
  return /^G-[A-Z0-9]{6,16}$/i.test(raw) ? raw.toUpperCase() : null;
}

function safeClarityId(value: unknown): string | null {
  const raw = settingText(value);
  return /^[a-z0-9]{6,24}$/i.test(raw) ? raw : null;
}

export function buildStorefrontSettings(values: Record<string, unknown>) {
  const email = settingText(values.store_email);
  const phonePrimary = settingText(values.store_phone_primary);
  const grievanceContactFallback = [email, phonePrimary].filter(Boolean).join(" · ");

  const details: StoreDetails = {
    name: settingText(values.brand_name, "Vekara Men's Multibrand Showroom"),
    tagline: settingText(values.brand_tagline),
    estdYear: settingText(values.store_estd_year, "2021"),
    address: settingText(values.store_address),
    mapUrl: safeExternalMapUrl(values.store_map_url),
    hours: settingText(values.store_hours),
    phonePrimary,
    phoneSecondary: settingText(values.store_phone_secondary),
    email,
    whatsappNumber: settingText(values.whatsapp_number),
    whatsappMessage: settingText(values.whatsapp_default_message, "Hi Vekara, I need help with sizing or an order."),
    instagramUrl: settingText(values.instagram_url),
    featuredCategorySlugs: settingStringList(values.featured_category_slugs),
    heroHeadline: settingText(values.hero_fallback_headline),
    brandValues: settingStringList(values.brand_values).length ? settingStringList(values.brand_values) : [...BRAND_VALUES],
    categoryImageUrls: settingStringMap(values.category_images),
    grievanceOfficer: {
      name: settingText(values.grievance_officer_name, "Grievance Desk · Vekara Showroom (Confirm name with advisor)"),
      contact: settingText(values.grievance_officer_contact, grievanceContactFallback || "vekarabrandfactory@gmail.com"),
      acknowledgementSla: settingText(values.grievance_ack_sla, "Acknowledgement within 48 hours"),
      resolutionSla: settingText(values.grievance_resolution_sla, "Resolution within 30 days"),
    },
  };

  const returnsRaw = settingInt(values.returns_window_days, null);
  const returnsWindow = returnsRaw !== null && returnsRaw > 0 ? returnsRaw : null;
  const lowStockThreshold = settingInt(values.low_stock_threshold, 3) ?? 3;
  const freeShippingThresholdPaise = settingInt(values.free_shipping_threshold_paise, 0) ?? 0;
  const flatShippingPaise =
    values.shipping_rules && typeof values.shipping_rules === "object" && !Array.isArray(values.shipping_rules)
      ? settingInt((values.shipping_rules as Record<string, unknown>).flat_shipping_paise, 0) ?? 0
      : 0;
  const codEnabled = settingBool(values.cod_enabled, false);
  const codFeePaise = codEnabled ? (settingInt(values.cod_fee_paise, 0) ?? 0) : 0;

  return {
    details,
    whatsappUrl: buildWhatsAppLink(details.whatsappNumber || values.whatsapp_chat_link, undefined, details.whatsappMessage),
    instagramUrl: buildInstagramLink(details.instagramUrl),
    returnsWindow,
    deliveryWindow: settingText(values.delivery_window_text, "2–5 business days in Tamil Nadu · 4–7 days across India"),
    lowStockThreshold,
    freeShippingThresholdPaise,
    flatShippingPaise,
    codEnabled,
    codFeePaise,
    analytics: {
      gaId: safeGaId(values.ga_measurement_id),
      clarityId: safeClarityId(values.clarity_project_id),
    },
  };
}

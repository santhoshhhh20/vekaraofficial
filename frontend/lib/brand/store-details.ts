export type GrievanceOfficerDetails = {
  name: string;
  contact: string;
  acknowledgementSla: string;
  resolutionSla: string;
};

export type StoreDetails = {
  name: string;
  tagline: string;
  estdYear: string;
  address: string;
  mapUrl: string | null;
  hours: string;
  phonePrimary: string;
  phoneSecondary: string;
  email: string;
  whatsappNumber: string;
  whatsappMessage: string;
  instagramUrl: string;
  featuredCategorySlugs: string[];
  heroHeadline: string;
  brandValues: string[];
  categoryImageUrls: Record<string, string>;
  grievanceOfficer: GrievanceOfficerDetails;
};

export function settingText(value: unknown, fallback = "") {
  if (typeof value === "string") return value.trim() || fallback;
  if (value && typeof value === "object" && !Array.isArray(value) && "value" in value) {
    const nested = (value as { value?: unknown }).value;
    return typeof nested === "string" ? nested.trim() : "";
  }
  return fallback;
}

export function settingStringList(value: unknown, fallback: readonly string[] = []) {
  const candidate = Array.isArray(value) ? value : value && typeof value === "object" && "value" in value ? (value as { value?: unknown }).value : null;
  return Array.isArray(candidate) ? candidate.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim()) : [...fallback];
}

export function settingStringMap(value: unknown) {
  const candidate = value && typeof value === "object" && !Array.isArray(value) && "value" in value ? (value as { value?: unknown }).value : value;
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return {};
  return Object.fromEntries(Object.entries(candidate).flatMap(([key, item]) => {
    if (typeof item !== "string") return [];
    try { const url = new URL(item); return url.protocol === "https:" && url.hostname.endsWith(".supabase.co") && url.pathname.includes("/storage/v1/object/public/") ? [[key, url.toString()]] : []; } catch { return []; }
  }));
}

export function safeExternalMapUrl(value: unknown) {
  const raw = settingText(value);
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && (url.hostname === "maps.google.com" || ((url.hostname === "www.google.com" || url.hostname === "google.com") && url.pathname.startsWith("/maps/"))) ? url.toString() : null;
  } catch { return null; }
}

export function telHref(value: string) {
  const digits = value.replace(/[^+\d]/g, "");
  return /^\+\d{7,15}$/.test(digits) ? `tel:${digits}` : null;
}

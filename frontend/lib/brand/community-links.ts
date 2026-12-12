export type CommunityPlatform = "instagram" | "whatsapp";

export interface CommunityCtaLink {
  id: CommunityPlatform;
  label: string;
  ariaLabel: string;
  href: string;
}

export const VEKARA_INSTAGRAM_PAGE_URL =
  "https://www.instagram.com/vekara_mens_multibrandshowroom?jplx=MTljYW56YnVidnFjeQ==";

export const VEKARA_WHATSAPP_CHANNEL_URL =
  "https://chat.whatsapp.com/GE0qsuLgCWcAXq4xAovGTj?s=cl&p=i&iam=2";

const ALLOWED_HOSTS = new Set(["www.instagram.com", "instagram.com", "chat.whatsapp.com", "whatsapp.com"]);

export function normalizeCommunityUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (!ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export const VEKARA_RAIL_COMMUNITY_CTAS: readonly CommunityCtaLink[] = [
  {
    id: "instagram",
    label: "Instagram Page",
    ariaLabel: "Visit Vekara Instagram page (opens in a new tab)",
    href: VEKARA_INSTAGRAM_PAGE_URL,
  },
  {
    id: "whatsapp",
    label: "WhatsApp Channel",
    ariaLabel: "Join Vekara WhatsApp channel (opens in a new tab)",
    href: VEKARA_WHATSAPP_CHANNEL_URL,
  },
];

export interface MagneticBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MagneticOffset {
  x: number;
  y: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function computeMagneticOffset({
  clientX,
  clientY,
  rect,
  maxPullPx = 10,
}: {
  clientX: number;
  clientY: number;
  rect: MagneticBounds;
  maxPullPx?: number;
}): MagneticOffset {
  if (rect.width <= 0 || rect.height <= 0 || maxPullPx <= 0) {
    return { x: 0, y: 0 };
  }
  const normalizedX = clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
  const normalizedY = clamp(((clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
  return {
    x: Math.round(normalizedX * maxPullPx * 100) / 100,
    y: Math.round(normalizedY * (maxPullPx * 0.65) * 100) / 100,
  };
}

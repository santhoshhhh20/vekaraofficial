export function buildWhatsAppLink(setting: unknown, fallback?: string, message = "Hi Vekara, I need help with sizing or an order.") {
  const raw = typeof setting === "string" && setting.trim() ? setting.trim() : fallback;
  if (!raw) return null;
  const digits = raw.replace(/^\+/, "").replace(/[\s()-]/g, "");
  if (/^\d{7,15}$/.test(digits)) return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.hostname !== "wa.me" || !/^\d{7,15}$/.test(url.pathname.slice(1))) return null;
    if (!url.searchParams.has("text")) url.searchParams.set("text", message);
    return url.toString();
  } catch { return null; }
}

export function buildInstagramLink(setting: unknown, fallback?: string) {
  const raw = typeof setting === "string" && setting.trim() ? setting.trim() : fallback;
  if (!raw) return null;
  const handle = raw.replace(/^@/, "");
  if (/^[a-zA-Z0-9._]{1,30}$/.test(handle)) return `https://www.instagram.com/${handle}/`;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && url.hostname === "www.instagram.com" && /^\/[a-zA-Z0-9._]+\/?$/.test(url.pathname) ? `https://www.instagram.com/${url.pathname.slice(1).replace(/\/$/, "")}/` : null;
  } catch { return null; }
}

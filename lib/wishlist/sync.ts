const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseWishlistIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item === "string" && UUID_RE.test(item) && !seen.has(item)) {
        seen.add(item);
        out.push(item);
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function mergeUniqueProductIds(primary: readonly string[], secondary: readonly string[]): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const id of [...primary, ...secondary]) {
    if (UUID_RE.test(id) && !seen.has(id)) {
      seen.add(id);
      merged.push(id);
    }
  }
  return merged;
}

export function toggleProductId(list: readonly string[], productId: string): { next: string[]; saved: boolean } {
  if (list.includes(productId)) {
    return { next: list.filter((id) => id !== productId), saved: false };
  }
  return { next: [productId, ...list], saved: true };
}

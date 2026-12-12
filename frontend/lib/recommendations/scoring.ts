import { ALSO_BOUGHT_LIMIT, ALSO_BOUGHT_MIN_ORDERS, COLOR_COMPATIBILITY_PAIRS, RELATED_PRODUCT_LIMIT } from "./config";

export type RecommendationProduct = {
  id: string; category_id: string; category_parent_id: string | null; brand_id: string; price_paise: number;
  tags: string[]; color: string | null; in_stock: boolean;
};
const normalize = (value: string | null) => value?.trim().toLowerCase() ?? "";

export function colorsAreCompatible(a: string | null, b: string | null): boolean {
  const first = normalize(a); const second = normalize(b);
  return Boolean(first && second && COLOR_COMPATIBILITY_PAIRS.some(([left, right]) => (left === first && right === second) || (left === second && right === first)));
}

export function compatibleColorNames(color: string | null) {
  const selected = normalize(color);
  return COLOR_COMPATIBILITY_PAIRS.flatMap(([a, b]) => a === selected ? [b] : b === selected ? [a] : []);
}

export function scoreRelatedProduct(current: RecommendationProduct, candidate: RecommendationProduct): number | null {
  if (candidate.id === current.id || !candidate.in_stock) return null;
  let score = current.category_id === candidate.category_id ? 40
    : current.category_parent_id !== null && current.category_parent_id === candidate.category_parent_id ? 20 : 0;
  if (candidate.brand_id === current.brand_id) score += 15;
  if (current.price_paise > 0) {
    const currentPrice = BigInt(current.price_paise);
    const priceGap = BigInt(Math.abs(candidate.price_paise - current.price_paise));
    const scaledGap = priceGap * 4n;
    if (scaledGap <= currentPrice) score += 20 * (1 - Number(scaledGap) / Number(currentPrice));
  }
  const candidateTags = new Set(candidate.tags.map(normalize));
  const sharedTags = new Set(current.tags.map(normalize).filter((tag) => tag && candidateTags.has(tag)));
  score += Math.min(sharedTags.size * 10, 20);
  if (colorsAreCompatible(current.color, candidate.color)) score += 10;
  return score > 0 ? score : null;
}

export function rankRelatedProducts<T extends RecommendationProduct>(current: RecommendationProduct, candidates: T[], limit = RELATED_PRODUCT_LIMIT) {
  return candidates.flatMap((candidate) => {
    const score = scoreRelatedProduct(current, candidate);
    return score === null ? [] : [{ ...candidate, recommendation_score: score }];
  }).sort((a, b) => b.recommendation_score - a.recommendation_score || a.id.localeCompare(b.id)).slice(0, limit);
}

export function rankCoOccurrence<T extends { product_id: string; order_count: number }>(currentProductId: string, rows: T[], minOrders = ALSO_BOUGHT_MIN_ORDERS, limit = ALSO_BOUGHT_LIMIT) {
  return rows.filter((row) => row.product_id !== currentProductId && row.order_count >= minOrders)
    .sort((a, b) => b.order_count - a.order_count || a.product_id.localeCompare(b.product_id)).slice(0, limit);
}

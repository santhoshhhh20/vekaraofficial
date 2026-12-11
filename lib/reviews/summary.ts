export type ProductReviewSummary = {
  average_rating: number | null;
  total_count: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
};

/** Summarizes published ratings into exact counts and one-decimal average. */
export function summarizeProductReviews(ratings: number[]): ProductReviewSummary {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  let count = 0;

  for (const raw of ratings) {
    if (!Number.isInteger(raw) || raw < 1 || raw > 5) continue;
    const key = raw as 1 | 2 | 3 | 4 | 5;
    distribution[key] += 1;
    sum += raw;
    count += 1;
  }

  return {
    average_rating: count > 0 ? Math.round((sum / count) * 10) / 10 : null,
    total_count: count,
    distribution,
  };
}

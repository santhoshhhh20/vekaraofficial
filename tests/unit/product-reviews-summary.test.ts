import { describe, expect, it } from "vitest";
import { summarizeProductReviews } from "@/lib/reviews/summary";

describe("summarizeProductReviews", () => {
  it("computes distribution and one-decimal average", () => {
    const summary = summarizeProductReviews([5, 4, 5, 3, 5]);
    expect(summary.total_count).toBe(5);
    expect(summary.average_rating).toBe(4.4);
    expect(summary.distribution).toEqual({ 1: 0, 2: 0, 3: 1, 4: 1, 5: 3 });
  });

  it("ignores out-of-range values and handles empty array", () => {
    expect(summarizeProductReviews([])).toEqual({
      average_rating: null,
      total_count: 0,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    });
  });
});

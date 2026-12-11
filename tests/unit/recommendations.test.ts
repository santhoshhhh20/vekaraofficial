import { describe, expect, it } from "vitest";
import { rankCoOccurrence, scoreRelatedProduct } from "@/lib/recommendations/scoring";
import type { RecommendationProduct } from "@/lib/recommendations/scoring";

const current: RecommendationProduct = { id: "one", category_id: "shirts", category_parent_id: "menswear", brand_id: "b1", price_paise: 10000, tags: ["cotton", "formal"], color: "navy", in_stock: true };

describe("related product scoring", () => {
  it("adds the same-category, brand, price, shared-tag, and compatible-color scores", () => {
    const candidate: RecommendationProduct = { ...current, id: "two", color: "beige" };
    expect(scoreRelatedProduct(current, candidate)).toBe(105);
  });
  it("scores sibling categories and linearly reduces price contribution toward the band edge", () => {
    const sibling: RecommendationProduct = { ...current, id: "two", category_id: "trousers", brand_id: "b2", price_paise: 12500, tags: [], color: "red" };
    expect(scoreRelatedProduct(current, sibling)).toBe(20);
    expect(scoreRelatedProduct(current, { ...sibling, price_paise: 11250 })).toBe(30);
  });
  it("excludes the current product and candidates with no available stock", () => {
    expect(scoreRelatedProduct(current, current)).toBeNull();
    expect(scoreRelatedProduct(current, { ...current, id: "two", in_stock: false })).toBeNull();
  });
});

describe("customers also bought co-occurrence", () => {
  it("requires three distinct co-purchase orders and ranks at most six candidates", () => {
    const rows = [{ product_id: "self", order_count: 99 }, { product_id: "a", order_count: 2 }, { product_id: "b", order_count: 3 }, { product_id: "c", order_count: 6 }, ...Array.from({ length: 8 }, (_, index) => ({ product_id: `p${index}`, order_count: 4 }))];
    const ranked = rankCoOccurrence("self", rows);
    expect(ranked).toHaveLength(6);
    expect(ranked[0]).toEqual({ product_id: "c", order_count: 6 });
    expect(ranked.some((row) => row.product_id === "a" || row.product_id === "self")).toBe(false);
  });
});

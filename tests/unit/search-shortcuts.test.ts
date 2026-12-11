import { describe, expect, it } from "vitest";
import { findMatchingStoreShortcuts } from "@/lib/brand/search-shortcuts";

describe("storefront search shortcuts mapper", () => {
  it("maps queries across departments, tools, orders, and showroom support", () => {
    const shirtHits = findMatchingStoreShortcuts("cotton pants");
    expect(shirtHits.some((s) => s.href === "/category/cotton-pants")).toBe(true);

    const sizeHits = findMatchingStoreShortcuts("size chart");
    expect(sizeHits[0]?.href).toBe("/size-finder");

    const orderHits = findMatchingStoreShortcuts("track order");
    expect(orderHits.some((s) => s.href === "/orders")).toBe(true);

    const contactHits = findMatchingStoreShortcuts("udumalpet");
    expect(contactHits.some((s) => s.href === "/contact")).toBe(true);
  });

  it("includes matching dynamic catalog categories without duplicates", () => {
    const dynamic = [
      { id: "1", name: "Dry Fit Activewear", slug: "dry-fit" },
      { id: "2", name: "Shirts", slug: "shirts" },
    ];
    const results = findMatchingStoreShortcuts("dry fit", dynamic);
    expect(results.some((r) => r.href === "/category/dry-fit")).toBe(true);
    expect(findMatchingStoreShortcuts("", dynamic)).toEqual([]);
  });
});

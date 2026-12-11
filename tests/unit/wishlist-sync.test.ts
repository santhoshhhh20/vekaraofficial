import { describe, expect, it } from "vitest";
import { mergeUniqueProductIds, parseWishlistIds, toggleProductId } from "@/lib/wishlist/sync";

const ID_1 = "11111111-1111-4111-8111-111111111111";
const ID_2 = "22222222-2222-4222-8222-222222222222";
const ID_3 = "33333333-3333-4333-8333-333333333333";

describe("wishlist pure sync helpers", () => {
  it("parses valid UUID strings and discards invalid or duplicate entries", () => {
    expect(parseWishlistIds(null)).toEqual([]);
    expect(parseWishlistIds("invalid json")).toEqual([]);
    expect(parseWishlistIds(JSON.stringify([ID_1, "not-a-uuid", ID_2, ID_1, 42]))).toEqual([ID_1, ID_2]);
  });

  it("merges primary and secondary lists without duplicates while preserving order", () => {
    expect(mergeUniqueProductIds([ID_1, ID_2], [ID_2, ID_3, "bad-id"])).toEqual([ID_1, ID_2, ID_3]);
  });

  it("toggles a product ID in and out cleanly", () => {
    const added = toggleProductId([ID_1], ID_2);
    expect(added).toEqual({ next: [ID_2, ID_1], saved: true });
    const removed = toggleProductId(added.next, ID_2);
    expect(removed).toEqual({ next: [ID_1], saved: false });
  });
});

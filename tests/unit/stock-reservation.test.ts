import { describe, expect, it } from "vitest";
import { commitInventory, releaseInventory, reserveInventory } from "@/modules/cart/domain/inventory";

describe("stock reservation math", () => {
  it("reserves only currently available inventory", () => {
    expect(reserveInventory({ stockQty: 8, reservedQty: 3 }, 4)).toEqual({ stockQty: 8, reservedQty: 7, availableQty: 1 });
    expect(() => reserveInventory({ stockQty: 8, reservedQty: 3 }, 6)).toThrow("Insufficient stock");
  });
  it("commits reserved units or releases them", () => {
    expect(commitInventory({ stockQty: 8, reservedQty: 3 }, 2)).toEqual({ stockQty: 6, reservedQty: 1, availableQty: 5 });
    expect(releaseInventory({ stockQty: 8, reservedQty: 3 }, 2)).toEqual({ stockQty: 8, reservedQty: 1, availableQty: 7 });
  });
});

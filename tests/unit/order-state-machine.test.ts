import { describe, expect, it } from "vitest";
import { assertOrderTransition, canTransitionOrder, InvalidOrderTransitionError } from "@/modules/orders/domain/state-machine";

describe("order state machine", () => {
  it("allows the standard fulfillment path", () => {
    const path = ["pending_payment", "paid", "confirmed", "packed", "shipped", "out_for_delivery", "delivered"] as const;
    path.slice(1).forEach((to, index) => assertOrderTransition(path[index], to));
  });
  it("rejects cancellation once shipping starts", () => {
    expect(canTransitionOrder("shipped", "cancelled")).toBe(false);
    expect(() => assertOrderTransition("shipped", "cancelled")).toThrow(InvalidOrderTransitionError);
  });
  it("allows returned and refunded branch states", () => {
    expect(canTransitionOrder("delivered", "return_requested")).toBe(true);
    expect(canTransitionOrder("returned", "refunded")).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { calculateOrderTotals, percentageToBasisPoints } from "@/lib/money";

describe("server price calculation", () => {
  it("calculates subtotal, GST, coupon and shipping in integer paise", () => {
    const result = calculateOrderTotals([
      { unitPricePaise: 10000, quantity: 1, gstRateBps: percentageToBasisPoints("5.00") },
      { unitPricePaise: 2000, quantity: 2, gstRateBps: percentageToBasisPoints("12") },
    ], { coupon: { type: "percent", value: 1000 }, shipping: { flatShippingPaise: 500, freeShippingThresholdPaise: 20000 } });
    expect(result).toEqual({ subtotalPaise: 14000, discountPaise: 1400, shippingPaise: 500, taxPaise: 980, totalPaise: 14080 });
  });
  it("caps flat discounts at subtotal and grants free shipping at the threshold", () => {
    expect(calculateOrderTotals([{ unitPricePaise: 300, quantity: 1, gstRateBps: 0 }], {
      coupon: { type: "flat", value: 500 }, shipping: { flatShippingPaise: 100, freeShippingThresholdPaise: 0 },
    })).toEqual({ subtotalPaise: 300, discountPaise: 300, shippingPaise: 0, taxPaise: 0, totalPaise: 0 });
  });
});

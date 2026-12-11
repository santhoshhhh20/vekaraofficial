import { z } from "zod";

export type CouponDiscount = { type: "percent" | "flat"; value: number; minOrderPaise?: number };
export type PricingLine = { unitPricePaise: number; quantity: number; gstRateBps: number };
export type ShippingRule = { flatShippingPaise: number; freeShippingThresholdPaise: number };
export type OrderTotals = { subtotalPaise: number; discountPaise: number; shippingPaise: number; taxPaise: number; totalPaise: number };

export function percentageToBasisPoints(value: string | number): number {
  const text = String(value);
  const match = /^(0|[1-9]\d{0,2})(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new Error("Percentage must be an exact decimal with up to two places.");
  const basisPoints = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0") || "0");
  if (!Number.isSafeInteger(basisPoints) || basisPoints > 10000) throw new Error("Percentage is outside the supported range.");
  return basisPoints;
}

export function calculateOrderTotals(lines: PricingLine[], options: { coupon?: CouponDiscount; shipping: ShippingRule }): OrderTotals {
  if (lines.length === 0) throw new Error("Cart is empty.");
  const subtotalBig = lines.reduce((total, line) => {
    if (!Number.isSafeInteger(line.unitPricePaise) || line.unitPricePaise < 0 || !Number.isSafeInteger(line.quantity) || line.quantity < 1 || !Number.isSafeInteger(line.gstRateBps) || line.gstRateBps < 0) throw new Error("Invalid pricing line.");
    return total + BigInt(line.unitPricePaise) * BigInt(line.quantity);
  }, 0n);
  if (subtotalBig > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Cart subtotal is too large.");
  const subtotalPaise = Number(subtotalBig);
  let taxBig = 0n;
  for (const line of lines) {
    const taxable = BigInt(line.unitPricePaise) * BigInt(line.quantity);
    taxBig += (taxable * BigInt(line.gstRateBps) + 5000n) / 10000n;
  }
  if (taxBig > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Cart tax is too large.");
  let discountPaise = 0;
  if (options.coupon) {
    const coupon = options.coupon;
    if (!Number.isSafeInteger(coupon.value) || coupon.value < 0) throw new Error("Invalid coupon value.");
    if (subtotalPaise < (coupon.minOrderPaise ?? 0)) throw new Error("Coupon minimum order value was not met.");
    discountPaise = coupon.type === "percent" ? percentOf(subtotalPaise, coupon.value) : Math.min(subtotalPaise, coupon.value);
  }
  for (const amount of [options.shipping.flatShippingPaise, options.shipping.freeShippingThresholdPaise]) {
    if (!Number.isSafeInteger(amount) || amount < 0) throw new Error("Invalid shipping configuration.");
  }
  const shippingPaise = subtotalPaise - discountPaise >= options.shipping.freeShippingThresholdPaise ? 0 : options.shipping.flatShippingPaise;
  const totalBig = subtotalBig - BigInt(discountPaise) + taxBig + BigInt(shippingPaise);
  if (totalBig > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Cart total is too large.");
  return { subtotalPaise, discountPaise, shippingPaise, taxPaise: Number(taxBig), totalPaise: Number(totalBig) };
}

export function toPaise(amountInRupees: string): number {
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(amountInRupees);
  if (!match) throw new Error("Amount must be a non-negative INR decimal with at most two decimal places.");
  const paise = BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
  if (paise > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Amount exceeds the safe integer range.");
  return Number(paise);
}
export function formatINR(amountPaise: number): string {
  if (!Number.isSafeInteger(amountPaise)) throw new Error("Money must be a safe integer number of paise.");
  const amount = BigInt(amountPaise); const negative = amount < 0n; const absolute = negative ? -amount : amount;
  const rupees = absolute / 100n; const paise = String(absolute % 100n).padStart(2, "0");
  const formatted = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(rupees);
  return `${negative ? "-" : ""}${formatted}.${paise}`;
}
export function percentOf(amountPaise: number, percentageBps: number): number {
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 0 || !Number.isSafeInteger(percentageBps) || percentageBps < 0) throw new Error("Expected non-negative integer paise and basis points.");
  const result = (BigInt(amountPaise) * BigInt(percentageBps) + 5000n) / 10000n;
  if (result > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Percentage result exceeds safe integer range.");
  return Number(result);
}

export const totalsOptionsSchema = z.object({
  coupon: z.object({ type: z.enum(["percent", "flat"]), value: z.number().int().nonnegative(), minOrderPaise: z.number().int().nonnegative().optional() }).optional(),
  shipping: z.object({ flatShippingPaise: z.number().int().nonnegative(), freeShippingThresholdPaise: z.number().int().nonnegative() }),
});

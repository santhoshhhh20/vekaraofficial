import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { ApiException } from "@/lib/api";
import { calculateOrderTotals, percentageToBasisPoints } from "@/lib/money";
import { env } from "@/lib/env";
import type { AddressInput } from "@/lib/validation";
import * as checkoutRepo from "@/modules/checkout/repositories/checkout.repository";
import { getCart } from "@/modules/cart/services/cart.service";
import { cashfreeClient, cashfreeMode } from "@/lib/cashfree";

const shippingRulesSchema = z.object({ flat_shipping_paise: z.number().int().nonnegative().default(0) }).passthrough();
const thresholdSchema = z.object({ amount_paise: z.number().int().nonnegative().default(0) }).passthrough();
function shippingAmountPaise(value: unknown) { return shippingRulesSchema.parse(value ?? {}).flat_shipping_paise; }
function freeThresholdPaise(value: unknown) { return thresholdSchema.parse(value ?? {}).amount_paise; }
function cashfreeAmount(amountPaise: number) {
  const rupees = Math.floor(amountPaise / 100);
  const paise = String(amountPaise % 100).padStart(2, "0");
  // Cashfree's SDK accepts INR as a decimal number; domain and database amounts remain integer paise.
  return Number(`${rupees}.${paise}`);
}

/**
 * Computes an itemized cart & checkout quote using the exact same pricing engine as checkout.
 * Never mutates inventory or creates an order.
 */
export async function quoteCartCheckout(input: {
  userId: string | null;
  guestSession: string | null;
  couponCode?: string;
}) {
  if (!input.userId && !input.guestSession) {
    return {
      subtotal_paise: 0,
      discount_paise: 0,
      shipping_paise: 0,
      tax_paise: 0,
      total_paise: 0,
      flat_shipping_paise: 0,
      free_shipping_threshold_paise: 0,
      amount_to_free_shipping_paise: 0,
      cod_enabled: false,
      cod_fee_paise: 0,
      coupon: { applied: false as boolean, code: undefined as string | undefined, error: undefined as string | undefined },
    };
  }
  const cart = await getCart(input.userId, input.guestSession);
  const [shippingSetting, thresholdSetting] = await Promise.all([
    checkoutRepo.getSetting("shipping_rules"),
    checkoutRepo.getSetting("free_shipping_threshold_paise"),
  ]);
  const flatShippingPaise = shippingAmountPaise(shippingSetting);
  const freeShippingThresholdPaise = freeThresholdPaise(thresholdSetting);
  const codEnabled = false;
  const codFeePaise = 0;

  if (cart.items.length === 0) {
    return {
      subtotal_paise: 0,
      discount_paise: 0,
      shipping_paise: 0,
      tax_paise: 0,
      total_paise: 0,
      flat_shipping_paise: flatShippingPaise,
      free_shipping_threshold_paise: freeShippingThresholdPaise,
      amount_to_free_shipping_paise: freeShippingThresholdPaise,
      cod_enabled: codEnabled,
      cod_fee_paise: codFeePaise,
      coupon: { applied: false, code: undefined, error: undefined },
    };
  }

  let coupon: Awaited<ReturnType<typeof checkoutRepo.getCouponByCode>> = null;
  let couponError: string | undefined;
  const trimmedCode = input.couponCode?.trim().toUpperCase();
  if (trimmedCode) {
    if (!/^[A-Z0-9_-]{2,40}$/.test(trimmedCode)) {
      couponError = "Coupon code format is invalid.";
    } else {
      coupon = await checkoutRepo.getCouponByCode(trimmedCode);
      if (
        !coupon ||
        !coupon.is_active ||
        (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) ||
        (coupon.max_uses !== null && coupon.used_count >= coupon.max_uses)
      ) {
        couponError = "Coupon is not available or has expired.";
        coupon = null;
      }
    }
  }

  const lines = cart.items.map((line) => ({
    unitPricePaise: line.product.price_paise,
    quantity: line.quantity,
    gstRateBps: percentageToBasisPoints(line.product.gst_rate),
  }));

  let totals;
  let couponApplied = false;
  try {
    totals = calculateOrderTotals(lines, {
      coupon: coupon ? { type: coupon.type as "percent" | "flat", value: coupon.value, minOrderPaise: coupon.min_order_paise } : undefined,
      shipping: { flatShippingPaise, freeShippingThresholdPaise },
    });
    couponApplied = Boolean(coupon && totals.discountPaise > 0);
  } catch (error) {
    if (error instanceof Error && error.message.includes("minimum")) {
      couponError = "Bag subtotal does not meet the minimum amount for this coupon.";
      totals = calculateOrderTotals(lines, { shipping: { flatShippingPaise, freeShippingThresholdPaise } });
    } else {
      throw error;
    }
  }

  const netSubtotal = Math.max(0, totals.subtotalPaise - totals.discountPaise);
  const amountToFree =
    freeShippingThresholdPaise > 0 ? Math.max(0, freeShippingThresholdPaise - netSubtotal) : 0;

  return {
    subtotal_paise: totals.subtotalPaise,
    discount_paise: totals.discountPaise,
    shipping_paise: totals.shippingPaise,
    tax_paise: totals.taxPaise,
    total_paise: totals.totalPaise,
    flat_shipping_paise: flatShippingPaise,
    free_shipping_threshold_paise: freeShippingThresholdPaise,
    amount_to_free_shipping_paise: amountToFree,
    cod_enabled: false,
    cod_fee_paise: 0,
    coupon: {
      applied: couponApplied,
      code: couponApplied ? coupon?.code : undefined,
      error: couponError,
    },
  };
}

export async function startCheckout(input: {
  userId: string | null; guestSession: string | null; idempotencyKey: string;
  addressId?: string; address?: AddressInput; email: string; phone: string; guestEmailVerified?: boolean; couponCode?: string;
}) {
  const ownerKey = input.userId ? `user:${input.userId}` : `guest:${input.guestSession ?? ""}`;
  if (!input.userId && !input.guestSession) throw new ApiException("CART_SESSION_REQUIRED", "Cart session is missing.", 400);
  if (input.userId) {
    const profile = await checkoutRepo.getVerifiedEmail(input.userId);
    if (!profile?.email_verified) {
      throw new ApiException("EMAIL_VERIFICATION_REQUIRED", "Verify your account email address before placing an order.", 403);
    }
  } else if (!input.guestEmailVerified) {
    throw new ApiException("EMAIL_VERIFICATION_REQUIRED", "Verify your email with OTP before placing a guest order.", 403);
  }
  const cart = await getCart(input.userId, input.guestSession);
  if (cart.items.length === 0) throw new ApiException("EMPTY_CART", "Add items before checkout.", 400);
  const unavailable = cart.items.find((line) => !line.in_stock);
  if (unavailable) throw new ApiException("INSUFFICIENT_STOCK", `${unavailable.product.name} is no longer available in the requested quantity.`, 409);

  let address: AddressInput & { id?: string };
  if (input.addressId) {
    if (!input.userId) throw new ApiException("ADDRESS_NOT_FOUND", "Saved addresses require a signed-in customer.", 400);
    const saved = await checkoutRepo.getSavedAddress(input.userId, input.addressId);
    if (!saved) throw new ApiException("ADDRESS_NOT_FOUND", "Saved address not found.", 404);
    address = { id: saved.id, full_name: saved.full_name, phone: saved.phone, line1: saved.line1, line2: saved.line2,
      landmark: saved.landmark, city: saved.city, state: saved.state, pincode: saved.pincode };
  } else if (input.address) address = input.address;
  else throw new ApiException("ADDRESS_REQUIRED", "A delivery address is required.", 400);

  let coupon: Awaited<ReturnType<typeof checkoutRepo.getCouponByCode>> = null;
  if (input.couponCode) {
    const code = input.couponCode.toUpperCase();
    if (!/^[A-Z0-9_-]{2,40}$/.test(code)) throw new ApiException("INVALID_COUPON", "Coupon code is invalid.", 400);
    coupon = await checkoutRepo.getCouponByCode(code);
    if (!coupon || !coupon.is_active || (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) || (coupon.max_uses !== null && coupon.used_count >= coupon.max_uses)) {
      throw new ApiException("COUPON_UNAVAILABLE", "Coupon is not available.", 400);
    }
  }
  const [shippingSetting, thresholdSetting, consent] = await Promise.all([
    checkoutRepo.getSetting("shipping_rules"), checkoutRepo.getSetting("free_shipping_threshold_paise"),
    input.userId ? checkoutRepo.getWhatsappConsent(input.userId) : Promise.resolve(null),
  ]);
  const lines = cart.items.map((line) => ({
    unitPricePaise: line.product.price_paise,
    quantity: line.quantity,
    gstRateBps: percentageToBasisPoints(line.product.gst_rate),
  }));
  let totals;
  try {
    totals = calculateOrderTotals(lines, {
      coupon: coupon ? { type: coupon.type as "percent" | "flat", value: coupon.value, minOrderPaise: coupon.min_order_paise } : undefined,
      shipping: { flatShippingPaise: shippingAmountPaise(shippingSetting), freeShippingThresholdPaise: freeThresholdPaise(thresholdSetting) },
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("minimum")) throw new ApiException("COUPON_MINIMUM_NOT_MET", "Cart does not meet the coupon minimum.", 400);
    throw error;
  }
  const addressSnapshot = { ...address, email: input.email };
  const contactSnapshot = {
    full_name: address.full_name,
    email: input.email,
    phone: input.phone,
    whatsapp_opt_in: Boolean(consent?.whatsapp_opt_in && consent.phone === input.phone),
  };
  const requestData = {
    userId: input.userId, addressSnapshot, contactSnapshot, couponId: coupon?.id ?? null, totals,
    items: cart.items.map((line) => ({ variant_id: line.variant_id, quantity: line.quantity })).sort((a, b) => a.variant_id.localeCompare(b.variant_id)),
  };
  const requestHash = createHash("sha256").update(JSON.stringify(requestData)).digest("hex");
  let orderId: string;
  try {
    orderId = await checkoutRepo.createCheckoutOrder({
      userId: input.userId, ownerKey, idempotencyKey: input.idempotencyKey, requestHash,
      addressSnapshot: addressSnapshot as never, contactSnapshot: contactSnapshot as never,
      items: requestData.items as never, subtotalPaise: totals.subtotalPaise, discountPaise: totals.discountPaise,
      shippingPaise: totals.shippingPaise, taxPaise: totals.taxPaise, totalPaise: totals.totalPaise, couponId: coupon?.id ?? null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("IDEMPOTENCY_CONFLICT")) throw new ApiException("IDEMPOTENCY_CONFLICT", "This idempotency key was already used for a different checkout.", 409);
    if (message.includes("INSUFFICIENT_STOCK")) throw new ApiException("INSUFFICIENT_STOCK", "Requested quantity is no longer available.", 409);
    if (message.includes("COUPON")) throw new ApiException("COUPON_UNAVAILABLE", "Coupon is no longer available.", 409);
    throw error;
  }
  const order = await checkoutRepo.getOrderById(orderId);
  if (!order) throw new Error("Created order could not be read.");
  const existingPayment = await checkoutRepo.getPaymentForOrder(orderId);
  if (existingPayment?.cashfree_payment_session_id) {
    return { order: { id: order.id, order_number: order.order_number, status: order.status, totals }, payment_session_id: existingPayment.cashfree_payment_session_id, payment_mode: cashfreeMode() };
  }
  try {
    const methodsValue = await checkoutRepo.getSetting("cashfree_payment_methods");
    const methods = z.array(z.enum(["upi", "cc", "dc", "nb"])).max(4).parse(methodsValue ?? ["upi", "cc", "dc", "nb"]);
    if (methods.length === 0) throw new ApiException("PAYMENT_METHODS_DISABLED", "Online payments are temporarily unavailable.", 503);
    const cashfree = cashfreeClient();
    const created = await cashfree.PGCreateOrder({
      order_id: order.order_number,
      order_amount: cashfreeAmount(totals.totalPaise),
      order_currency: "INR",
      customer_details: { customer_id: input.userId ?? `guest_${order.id.replaceAll("-", "")}`, customer_phone: input.phone.replace(/\D/g, ""), customer_email: input.email, customer_name: address.full_name },
      order_meta: { return_url: `${env.NEXT_PUBLIC_APP_URL}/checkout/return?order_id={order_id}`, payment_methods: methods.join(",") },
      order_expiry_time: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    }, undefined, order.id);
    const sessionId = created.data.payment_session_id;
    if (!sessionId) throw new Error("Cashfree did not return a payment session.");
    await checkoutRepo.saveCashfreeSession({ orderId, cashfreeOrderId: order.order_number, sessionId, amountPaise: totals.totalPaise });
    return { order: { id: order.id, order_number: order.order_number, status: order.status, totals }, payment_session_id: sessionId, payment_mode: cashfreeMode() };
  } catch (error) {
    if (error instanceof ApiException) throw error;
    throw new ApiException("PAYMENT_SESSION_FAILED", "Could not start the payment session. Please retry with the same idempotency key.", 502);
  }
}

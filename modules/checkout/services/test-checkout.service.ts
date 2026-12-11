import "server-only";
import { createHash } from "node:crypto";
import { ApiException } from "@/lib/api";
import { env } from "@/lib/env";
import { calculateOrderTotals, percentageToBasisPoints } from "@/lib/money";
import type { AddressInput } from "@/lib/validation";
import { buildTestPaymentIds, isTestPaymentModeEnabled } from "@/lib/checkout/test-payment";
import { getCart } from "@/modules/cart/services/cart.service";
import { clearCartForOwner } from "@/modules/cart/repositories/cart.repository";
import * as checkoutRepo from "@/modules/checkout/repositories/checkout.repository";
import * as paymentsRepo from "@/modules/payments/repositories";
import { updateOrderStatus } from "@/modules/orders/services/orders.service";
import { dispatchOrderConfirmationEmails } from "@/modules/notifications/services";

function shippingAmountPaise(value: unknown): number {
  if (typeof value === "object" && value !== null && "flat_shipping_paise" in value) {
    const raw = (value as { flat_shipping_paise?: unknown }).flat_shipping_paise;
    if (typeof raw === "number" && Number.isInteger(raw) && raw >= 0) return raw;
  }
  return 0;
}

function freeThresholdPaise(value: unknown): number {
  if (typeof value === "object" && value !== null && "amount_paise" in value) {
    const raw = (value as { amount_paise?: unknown }).amount_paise;
    if (typeof raw === "number" && Number.isInteger(raw) && raw >= 0) return raw;
  }
  return 0;
}

export async function completeTestCheckout(input: {
  userId: string | null;
  guestSession: string | null;
  idempotencyKey: string;
  addressId?: string;
  address?: AddressInput;
  email: string;
  phone: string;
  couponCode?: string;
}) {
  if (
    !isTestPaymentModeEnabled({
      nodeEnv: env.NODE_ENV,
      cashfreeAppId: env.CASHFREE_APP_ID,
      cashfreeSecretKey: env.CASHFREE_SECRET_KEY,
      cashfreeBaseUrl: env.CASHFREE_BASE_URL,
      appUrl: env.NEXT_PUBLIC_APP_URL,
    })
  ) {
    throw new ApiException("TEST_PAYMENT_DISABLED", "Test payment mode is disabled in live production.", 403);
  }

  const ownerKey = input.userId ? `user:${input.userId}` : `guest:${input.guestSession ?? ""}`;
  if (!input.userId && !input.guestSession) {
    throw new ApiException("CART_SESSION_REQUIRED", "Cart session is missing.", 400);
  }

  const cart = await getCart(input.userId, input.guestSession);
  if (cart.items.length === 0) {
    throw new ApiException("EMPTY_CART", "Add items before checkout.", 400);
  }
  const unavailable = cart.items.find((line) => !line.in_stock);
  if (unavailable) {
    throw new ApiException(
      "INSUFFICIENT_STOCK",
      `${unavailable.product.name} is no longer available in the requested quantity.`,
      409,
    );
  }

  let address: AddressInput & { id?: string };
  if (input.addressId) {
    if (!input.userId) {
      throw new ApiException("ADDRESS_NOT_FOUND", "Saved addresses require a signed-in customer.", 400);
    }
    const saved = await checkoutRepo.getSavedAddress(input.userId, input.addressId);
    if (!saved) {
      throw new ApiException("ADDRESS_NOT_FOUND", "Saved address not found.", 404);
    }
    address = {
      id: saved.id,
      full_name: saved.full_name,
      phone: saved.phone,
      line1: saved.line1,
      line2: saved.line2,
      landmark: saved.landmark,
      city: saved.city,
      state: saved.state,
      pincode: saved.pincode,
    };
  } else if (input.address) {
    address = input.address;
  } else {
    throw new ApiException("ADDRESS_REQUIRED", "A delivery address is required.", 400);
  }

  let coupon: Awaited<ReturnType<typeof checkoutRepo.getCouponByCode>> = null;
  if (input.couponCode) {
    const code = input.couponCode.toUpperCase();
    if (!/^[A-Z0-9_-]{2,40}$/.test(code)) {
      throw new ApiException("INVALID_COUPON", "Coupon code is invalid.", 400);
    }
    coupon = await checkoutRepo.getCouponByCode(code);
    if (
      !coupon ||
      !coupon.is_active ||
      (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) ||
      (coupon.max_uses !== null && coupon.used_count >= coupon.max_uses)
    ) {
      throw new ApiException("COUPON_UNAVAILABLE", "Coupon is not available.", 400);
    }
  }

  const [shippingSetting, thresholdSetting, consent] = await Promise.all([
    checkoutRepo.getSetting("shipping_rules"),
    checkoutRepo.getSetting("free_shipping_threshold_paise"),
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
      coupon: coupon
        ? { type: coupon.type as "percent" | "flat", value: coupon.value, minOrderPaise: coupon.min_order_paise }
        : undefined,
      shipping: {
        flatShippingPaise: shippingAmountPaise(shippingSetting),
        freeShippingThresholdPaise: freeThresholdPaise(thresholdSetting),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("minimum")) {
      throw new ApiException("COUPON_MINIMUM_NOT_MET", "Cart does not meet the coupon minimum.", 400);
    }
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
    mode: "test_online",
    userId: input.userId,
    addressSnapshot,
    contactSnapshot,
    couponId: coupon?.id ?? null,
    totals,
    items: cart.items
      .map((line) => ({ variant_id: line.variant_id, quantity: line.quantity }))
      .sort((a, b) => a.variant_id.localeCompare(b.variant_id)),
  };
  const requestHash = createHash("sha256").update(JSON.stringify(requestData)).digest("hex");

  let orderId: string;
  try {
    orderId = await checkoutRepo.createCheckoutOrder({
      userId: input.userId,
      ownerKey,
      idempotencyKey: input.idempotencyKey,
      requestHash,
      addressSnapshot: addressSnapshot as never,
      contactSnapshot: contactSnapshot as never,
      items: requestData.items as never,
      subtotalPaise: totals.subtotalPaise,
      discountPaise: totals.discountPaise,
      shippingPaise: totals.shippingPaise,
      taxPaise: totals.taxPaise,
      totalPaise: totals.totalPaise,
      couponId: coupon?.id ?? null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("IDEMPOTENCY_CONFLICT")) {
      throw new ApiException("IDEMPOTENCY_CONFLICT", "This idempotency key was already used for a different checkout.", 409);
    }
    if (message.includes("INSUFFICIENT_STOCK")) {
      throw new ApiException("INSUFFICIENT_STOCK", "Requested quantity is no longer available.", 409);
    }
    if (message.includes("COUPON")) {
      throw new ApiException("COUPON_UNAVAILABLE", "Coupon is no longer available.", 409);
    }
    throw error;
  }

  const order = await checkoutRepo.getOrderById(orderId);
  if (!order) throw new Error("Created order could not be read.");

  const { paymentSessionId, cfPaymentId, eventKey } = buildTestPaymentIds(order.order_number);
  const existingPayment = await checkoutRepo.getPaymentForOrder(orderId);

  if (!existingPayment) {
    await checkoutRepo.saveCashfreeSession({
      orderId,
      cashfreeOrderId: order.order_number,
      sessionId: paymentSessionId,
      amountPaise: totals.totalPaise,
    });
  }

  const latestPayment = await checkoutRepo.getPaymentForOrder(orderId);
  if (latestPayment?.status !== "success") {
    const eventPayload = {
      mode: "test_online",
      cf_payment_id: cfPaymentId,
      order_id: order.order_number,
      payment_status: "SUCCESS",
      payment_group: "test_online",
      recorded_at: new Date().toISOString(),
    };
    const payloadHash = createHash("sha256").update(JSON.stringify(eventPayload)).digest("hex");
    await paymentsRepo.processCashfreePaymentWebhook({
      eventKey,
      payloadHash,
      cashfreeOrderId: order.order_number,
      paymentId: cfPaymentId,
      status: "success",
      amountPaise: totals.totalPaise,
      payload: eventPayload,
    });
  }

  let updatedOrder = await checkoutRepo.getOrderById(orderId);
  if (updatedOrder?.status === "paid") {
    await updateOrderStatus(orderId, "confirmed", null, "Online test payment verified — order confirmed");
    updatedOrder = await checkoutRepo.getOrderById(orderId);
  }

  await clearCartForOwner(input.userId, input.guestSession);
  const emailNotification = await dispatchOrderConfirmationEmails(orderId);

  return {
    order: {
      id: order.id,
      order_number: order.order_number,
      status: updatedOrder?.status ?? "confirmed",
      payment_status: updatedOrder?.payment_status ?? "paid",
      subtotal_paise: totals.subtotalPaise,
      discount_paise: totals.discountPaise,
      shipping_paise: totals.shippingPaise,
      tax_paise: totals.taxPaise,
      total_paise: totals.totalPaise,
      created_at: order.created_at,
      email: input.email,
      items: cart.items.map((line) => ({
        product_name: line.product.name,
        sku: line.variant.sku,
        size: line.variant.size,
        color: line.variant.color,
        quantity: line.quantity,
        price_paise: line.product.price_paise,
      })),
    },
    payment: {
      mode: "test" as const,
      cf_payment_id: cfPaymentId,
      status: "success" as const,
    },
    email_notification: emailNotification,
  };
}

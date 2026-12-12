import "server-only";
import { randomUUID } from "node:crypto";
import { createHash } from "node:crypto";
import { cashfreeClient } from "@/lib/cashfree";
import { ApiException } from "@/lib/api";
import { env } from "@/lib/env";
import { toPaise } from "@/lib/money";
import { redactPersonalData } from "@/lib/security/redaction";
import * as repo from "@/modules/payments/repositories";

function rupeesFromPaise(amountPaise: number) {
  return Number(`${Math.floor(amountPaise / 100)}.${String(amountPaise % 100).padStart(2, "0")}`);
}

export async function createRefundForOrder(orderId: string, amountPaise: number, reason: string, actorId: string | null = null, idempotencyKey: string = randomUUID()) {
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) throw new ApiException("INVALID_REFUND_AMOUNT", "Refund amount must be a positive integer number of paise.", 400);
  const refundId = await repo.requestRefund({ orderId, amountPaise, reason, actorId, idempotencyKey });
  if (!env.CASHFREE_APP_ID || !env.CASHFREE_SECRET_KEY || !env.CASHFREE_BASE_URL) throw new ApiException("PAYMENT_NOT_CONFIGURED", "Payment service is not configured.", 503);
  const { refund, cashfreeOrderId } = await repo.getRefundContext(refundId);
  if (refund.cashfree_refund_id) return refund;
  try {
    const cashfree = cashfreeClient();
    const response = await cashfree.PGOrderCreateRefund(cashfreeOrderId, {
      refund_amount: rupeesFromPaise(amountPaise), refund_id: `vk${refund.id.replaceAll("-", "")}`,
      refund_note: reason.slice(0, 200),
    }, undefined, refund.id);
    const providerRefundId = response.data.cf_refund_id ?? response.data.refund_id;
    if (!providerRefundId) throw new Error("Cashfree returned no refund identifier.");
    await repo.saveCashfreeRefund(refundId, providerRefundId);
    return { ...refund, cashfree_refund_id: providerRefundId };
  } catch {
    throw new ApiException("REFUND_REQUEST_FAILED", "Could not initiate the refund. The refund request remains recorded for safe retry.", 502);
  }
}

function paymentEventHash(value: unknown) { return createHash("sha256").update(JSON.stringify(value)).digest("hex"); }
function paymentEvent(value: unknown) {
  if (typeof value !== "object" || value === null) return null;
  const item = value as { cf_payment_id?: string; order_id?: string; payment_status?: string; payment_amount?: number | string; payment_currency?: string };
  const status = item.payment_status?.toUpperCase();
  if (!item.cf_payment_id || !item.order_id || !item.payment_amount || item.payment_currency && item.payment_currency !== "INR") return null;
  if (status !== "SUCCESS" && status !== "FAILED" && status !== "USER_DROPPED" && status !== "CANCELLED" && status !== "VOID") return null;
  return { ...item, normalizedStatus: status === "SUCCESS" ? "success" as const : "failed" as const };
}

export async function confirmCashfreeOrder(cashfreeOrderId: string, userId: string | null, guestSession: string | null) {
  if (!await repo.canAccessCheckoutOrder(cashfreeOrderId, userId, guestSession)) throw new ApiException("ORDER_NOT_FOUND", "Payment order was not found.", 404);
  const payment = await repo.getCashfreePayment(cashfreeOrderId);
  if (!payment) throw new ApiException("ORDER_NOT_FOUND", "Payment order was not found.", 404);
  const { getOrderSummaryByNumber } = await import("@/modules/orders/services/orders.service");
  const order = await getOrderSummaryByNumber(cashfreeOrderId);
  if (!order) throw new ApiException("ORDER_NOT_FOUND", "Payment order was not found.", 404);
  if (payment.status === "success") {
    const { clearCartForOwner } = await import("@/modules/cart/repositories/cart.repository");
    const { dispatchOrderConfirmationEmails } = await import("@/modules/notifications/services");
    await clearCartForOwner(userId, guestSession).catch(() => {});
    const emailNotification = await dispatchOrderConfirmationEmails(order.id).catch(() => null);
    return { status: "paid" as const, order_number: order.order_number, order_id: order.id, amount_paise: payment.amount_paise, email_notification: emailNotification };
  }
  const response = await cashfreeClient().PGOrderFetchPayments(cashfreeOrderId);
  const rawPayments = Array.isArray(response.data) ? response.data : [];
  const events = rawPayments.map(paymentEvent).filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  const successful = events.find((entry) => entry.normalizedStatus === "success");
  const terminal = events.filter((entry) => entry.normalizedStatus === "failed");
  const pending = rawPayments.some((entry) => typeof entry === "object" && entry !== null && ["PENDING", "NOT_ATTEMPTED"].includes(String((entry as { payment_status?: unknown }).payment_status).toUpperCase()));
  const chosen = successful ?? (!pending && terminal.length === events.length && terminal.length > 0 ? terminal.at(-1) : null);
  if (!chosen) return { status: "pending" as const, order_number: order.order_number, order_id: order.id, amount_paise: payment.amount_paise };
  if (toPaise(String(chosen.payment_amount)) !== payment.amount_paise) throw new ApiException("PAYMENT_AMOUNT_MISMATCH", "Payment confirmation amount did not match the order.", 409);
  await repo.processCashfreePaymentWebhook({
    eventKey: `RETURN:${chosen.cf_payment_id}:${chosen.normalizedStatus.toUpperCase()}`,
    payloadHash: paymentEventHash(chosen), cashfreeOrderId, paymentId: String(chosen.cf_payment_id),
    status: chosen.normalizedStatus, amountPaise: payment.amount_paise,
    payload: redactPersonalData(chosen) as import("@/lib/database.types").Json,
  });
  if (chosen.normalizedStatus === "success") {
    const { clearCartForOwner } = await import("@/modules/cart/repositories/cart.repository");
    const { dispatchOrderConfirmationEmails } = await import("@/modules/notifications/services");
    await clearCartForOwner(userId, guestSession).catch(() => {});
    const emailNotification = await dispatchOrderConfirmationEmails(order.id).catch(() => null);
    return { status: "paid" as const, order_number: order.order_number, order_id: order.id, amount_paise: payment.amount_paise, email_notification: emailNotification };
  }
  return { status: "failed" as const, order_number: order.order_number, order_id: order.id, amount_paise: payment.amount_paise };
}

export async function reconcilePendingCashfreePayments() {
  const pending = await repo.listPendingCashfreePayments(new Date(Date.now() - 10 * 60_000).toISOString(), 100);
  let checked = 0; let updated = 0; let errors = 0;
  for (const item of pending) {
    try {
      const response = await cashfreeClient().PGOrderFetchPayments(item.cashfree_order_id);
      const entries = Array.isArray(response.data) ? response.data : [];
      const event = entries.map(paymentEvent).find((value) => value?.normalizedStatus === "success") ??
        entries.map(paymentEvent).filter((value) => value?.normalizedStatus === "failed").at(-1) ?? null;
      checked += 1;
      if (!event) continue;
      const amountPaise = toPaise(String(event.payment_amount));
      if (amountPaise !== item.amount_paise) throw new Error("Payment amount mismatch.");
      await repo.processCashfreePaymentWebhook({
        eventKey: `RECONCILIATION:${event.cf_payment_id}:${event.normalizedStatus.toUpperCase()}`,
        payloadHash: paymentEventHash(event), cashfreeOrderId: item.cashfree_order_id,
        paymentId: String(event.cf_payment_id), status: event.normalizedStatus, amountPaise,
        payload: redactPersonalData(event) as import("@/lib/database.types").Json,
      });
      if (event.normalizedStatus === "success") {
        const { dispatchOrderConfirmationEmails } = await import("@/modules/notifications/services");
        await dispatchOrderConfirmationEmails(item.order_id).catch(() => null);
      }
      updated += 1;
    } catch { errors += 1; }
  }
  return { checked, updated, errors };
}

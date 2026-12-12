import "server-only";
import { ApiException } from "@/lib/api";
import { verifyEmailProofToken } from "@/lib/auth/session";
import { isCursorId, isCursorTimestamp } from "@/lib/security/cursor";
import * as repo from "@/modules/orders/repositories/orders.repository";
import { assertOrderTransition, type OrderStatus } from "@/modules/orders/domain/state-machine";
function assertKnownStatus(status: string): asserts status is OrderStatus {
  const valid = ["pending_payment","paid","confirmed","packed","shipped","out_for_delivery","delivered","cancelled","returned","refunded","failed","return_requested","processing"];
  if (!valid.includes(status)) throw new ApiException("UNKNOWN_ORDER_STATUS", "Order has an unsupported status.", 409);
}
export async function listOrdersForCustomer(userId: string, limit: number, cursorToken?: string) {
  let cursor: { createdAt: string; id: string } | undefined;
  if (cursorToken) {
    try {
      const parsed = JSON.parse(Buffer.from(cursorToken, "base64url").toString("utf8")) as { createdAt?: unknown; id?: unknown };
      if (!isCursorTimestamp(parsed.createdAt) || !isCursorId(parsed.id)) throw new Error();
      cursor = { createdAt: parsed.createdAt, id: parsed.id };
    } catch { throw new ApiException("INVALID_CURSOR", "Order cursor is invalid.", 400); }
  }
  return repo.listCustomerOrders(userId, limit, cursor);
}
export async function getOrderForCustomer(userId: string, orderId: string) {
  return repo.getCustomerOrder(userId, orderId);
}
export async function getOrderSummaryByNumber(orderNumber: string) { return repo.getOrderSummaryByNumber(orderNumber); }
export async function trackOrderByNumberAndContact(orderNumber: string, contact: string, identity: { userId?: string; emailProof?: string } = {}) {
  const order = await repo.getOrderForGuestTracking(orderNumber.trim().toUpperCase());
  if (!order) return null;
  const snapshot = (order.contact_snapshot ?? {}) as { email?: string; phone?: string };
  // A-01: knowing a contact address is not proof of possession.
  const ownsOrder = Boolean(identity.userId && order.user_id === identity.userId);
  const ownsEmail = Boolean(identity.emailProof && typeof snapshot.email === "string" &&
    await verifyEmailProofToken(identity.emailProof, snapshot.email));
  if (!ownsOrder && !ownsEmail) return null;
  const normalizedInput = contact.trim().toLowerCase();
  const inputDigits = normalizedInput.replace(/\D/g, "").slice(-10);
  const emailMatch = typeof snapshot.email === "string" && snapshot.email.trim().toLowerCase() === normalizedInput;
  const phoneDigits = typeof snapshot.phone === "string" ? snapshot.phone.replace(/\D/g, "").slice(-10) : "";
  const phoneMatch = Boolean(inputDigits.length >= 10 && phoneDigits && phoneDigits === inputDigits);
  if (!emailMatch && !phoneMatch) return null;
  return {
    id: order.id,
    order_number: order.order_number,
    status: order.status,
    payment_status: order.payment_status,
    subtotal_paise: order.subtotal_paise,
    discount_paise: order.discount_paise,
    shipping_paise: order.shipping_paise,
    tax_paise: order.tax_paise,
    total_paise: order.total_paise,
    created_at: order.created_at,
    items: order.items,
    status_history: order.status_history,
    shipments: order.shipments,
  };
}
export async function exportCustomerOrders(userId: string) { return repo.exportCustomerOrders(userId); }
function preferredEventsForStatus(status: OrderStatus): string[] {
  switch (status) {
    case "paid":
      return ["order_placed"];
    case "confirmed":
      return ["order_confirmed", "order_placed"];
    case "shipped":
      return ["order_shipped"];
    case "delivered":
      return ["order_delivered"];
    case "cancelled":
      return ["order_cancelled"];
    case "refunded":
      return ["refund_processed", "order_cancelled"];
    case "returned":
    case "return_requested":
      return ["return_update"];
    default:
      return [];
  }
}

export async function updateOrderStatus(orderId: string, toStatus: OrderStatus, actorId: string | null, note?: string | null) {
  const order = await repo.getOrderForAdmin(orderId);
  if (!order) throw new ApiException("ORDER_NOT_FOUND", "Order not found.", 404);
  assertKnownStatus(order.status);
  try { assertOrderTransition(order.status, toStatus); }
  catch { throw new ApiException("INVALID_ORDER_TRANSITION", `Order cannot move from ${order.status} to ${toStatus}.`, 409); }
  await repo.transitionOrder(orderId, toStatus, note ?? null, actorId);
  const events = preferredEventsForStatus(toStatus);
  if (events.length > 0) {
    const { dispatchOrderStatusEmails } = await import("@/modules/notifications/services");
    await dispatchOrderStatusEmails(orderId, events).catch(() => null);
  }
  return repo.getOrderForAdmin(orderId);
}
export async function cancelCustomerOrder(userId: string, orderId: string) {
  const order = await repo.getCustomerOrder(userId, orderId);
  if (!order) throw new ApiException("ORDER_NOT_FOUND", "Order not found.", 404);
  assertKnownStatus(order.status);
  try { assertOrderTransition(order.status, "cancelled"); }
  catch { throw new ApiException("CANCELLATION_NOT_ALLOWED", "Orders can only be cancelled before shipping.", 409); }
  await repo.transitionOrder(orderId, "cancelled", "Cancelled by customer", userId);
  let refundStatus: "not_required" | "pending" = order.payment_status === "paid" ? "pending" : "not_required";
  if (order.payment_status === "paid") {
    try {
      const { createRefundForOrder } = await import("@/modules/payments/services/payments.service");
      await createRefundForOrder(orderId, order.total_paise, "Customer cancellation");
    } catch { refundStatus = "pending"; }
  }
  const { dispatchOrderStatusEmails } = await import("@/modules/notifications/services");
  const emailNotification = await dispatchOrderStatusEmails(orderId, ["order_cancelled"]).catch(() => null);
  return { order: await repo.getOrderForAdmin(orderId), refund_status: refundStatus, email_notification: emailNotification };
}
export async function addShipment(orderId: string, actorId: string, input: { courier: string; awb: string; tracking_url: string }) {
  const order = await repo.getOrderForAdmin(orderId);
  if (!order) throw new ApiException("ORDER_NOT_FOUND", "Order not found.", 404);
  assertKnownStatus(order.status);
  try { assertOrderTransition(order.status, "shipped"); }
  catch { throw new ApiException("INVALID_ORDER_TRANSITION", "Only packed orders can be shipped.", 409); }
  const shipmentId = await repo.createShipment(orderId, input.courier, input.awb, input.tracking_url, actorId);
  const { dispatchOrderStatusEmails } = await import("@/modules/notifications/services");
  await dispatchOrderStatusEmails(orderId, ["order_shipped"]).catch(() => null);
  return { shipment_id: shipmentId, order: await repo.getOrderForAdmin(orderId) };
}
export async function isOrderSheetSynced(orderId: string) { return repo.getOrderSheetSynced(orderId); }
export async function markOrderSheetSynced(orderId: string) { return repo.setOrderSheetSynced(orderId); }
export async function getCoPurchasedProductIds(productId: string) {
  const since = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString();
  return repo.getProductCoOccurrence(productId, since);
}

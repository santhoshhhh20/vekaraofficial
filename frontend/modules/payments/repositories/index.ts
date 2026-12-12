import "server-only";
import { createServiceSupabaseClient } from "@/lib/supabase/server-client";

export async function requestRefund(input: { orderId: string; amountPaise: number; reason: string; actorId: string | null; idempotencyKey: string }) {
  const { data, error } = await createServiceSupabaseClient().rpc("request_refund", {
    p_order_id: input.orderId, p_amount_paise: input.amountPaise, p_reason: input.reason,
    p_actor_id: input.actorId, p_idempotency_key: input.idempotencyKey,
  });
  if (error) throw error;
  return data;
}

export async function getRefundContext(refundId: string) {
  const client = createServiceSupabaseClient();
  const { data: refund, error } = await client.from("refunds").select("*").eq("id", refundId).single();
  if (error) throw error;
  const { data: payment, error: paymentError } = await client.from("payments").select("cashfree_order_id").eq("id", refund.payment_id ?? "").single();
  if (paymentError) throw paymentError;
  return { refund, cashfreeOrderId: payment.cashfree_order_id };
}

export async function saveCashfreeRefund(refundId: string, cashfreeRefundId: string) {
  const { error } = await createServiceSupabaseClient().from("refunds").update({ cashfree_refund_id: cashfreeRefundId }).eq("id", refundId);
  if (error) throw error;
}

export async function processCashfreePaymentWebhook(input: { eventKey: string; payloadHash: string; cashfreeOrderId: string; paymentId: string; status: "success" | "failed"; amountPaise: number; payload: import("@/lib/database.types").Json }) {
  const { data, error } = await createServiceSupabaseClient().rpc("apply_cashfree_payment_event", {
    p_event_key: input.eventKey, p_payload_sha256: input.payloadHash, p_cashfree_order_id: input.cashfreeOrderId,
    p_cf_payment_id: input.paymentId, p_payment_status: input.status, p_amount_paise: input.amountPaise, p_payload: input.payload,
  });
  if (error) throw error;
  return data;
}

export async function processCashfreeRefundWebhook(input: { eventKey: string; payloadHash: string; cashfreeRefundId: string | null; refundId: string | null; status: "pending" | "success" | "failed"; amountPaise: number; payload: import("@/lib/database.types").Json }) {
  const { data, error } = await createServiceSupabaseClient().rpc("process_cashfree_refund_webhook", {
    p_event_key: input.eventKey, p_payload_sha256: input.payloadHash, p_cf_refund_id: input.cashfreeRefundId,
    p_refund_id: input.refundId, p_refund_status: input.status, p_amount_paise: input.amountPaise, p_payload: input.payload,
  });
  if (error) throw error;
  return data;
}

export async function canAccessCheckoutOrder(cashfreeOrderId: string, userId: string | null, guestSession: string | null) {
  const { data, error } = await createServiceSupabaseClient().rpc("can_access_checkout_order", {
    p_cashfree_order_id: cashfreeOrderId, p_user_id: userId, p_guest_session: guestSession,
  });
  if (error) throw error;
  return data === true;
}

export async function getCashfreePayment(cashfreeOrderId: string) {
  const { data, error } = await createServiceSupabaseClient().from("payments").select("order_id,cashfree_order_id,amount_paise,status").eq("cashfree_order_id", cashfreeOrderId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function listPendingCashfreePayments(before: string, limit = 100) {
  const { data, error } = await createServiceSupabaseClient().from("payments").select("order_id,cashfree_order_id,amount_paise,created_at")
    .eq("status", "pending").lte("created_at", before).order("created_at", { ascending: true }).limit(limit);
  if (error) throw error;
  return data;
}

export async function recordTwilioStatusWebhook(eventKey: string, payloadHash: string) {
  const { data, error } = await createServiceSupabaseClient().rpc("record_verified_webhook", { p_provider: "twilio", p_event_key: eventKey, p_payload_sha256: payloadHash });
  if (error) throw error;
  return data;
}

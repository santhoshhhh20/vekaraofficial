import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { env } from "@/lib/env";
import { toPaise } from "@/lib/money";
import { redactPersonalData } from "@/lib/security/redaction";
import { processCashfreePaymentWebhook, processCashfreeRefundWebhook } from "@/modules/payments/repositories";
import { createRefundForOrder } from "@/modules/payments/services/payments.service";

const rootSchema = z.object({ type: z.string().min(1).max(120), data: z.record(z.string(), z.unknown()) }).passthrough();
const paymentSchema = z.object({
  data: z.object({ order: z.object({ order_id: z.string().min(1).max(100) }), payment: z.object({ cf_payment_id: z.union([z.string(), z.number()]), payment_status: z.string(), payment_currency: z.literal("INR"), payment_amount: z.union([z.number(), z.string()]) }).passthrough() }).passthrough(),
}).passthrough();
const refundSchema = z.object({ data: z.object({ refund: z.object({ cf_refund_id: z.union([z.string(), z.number()]).optional(), refund_id: z.string().optional(), refund_status: z.string(), refund_amount: z.union([z.number(), z.string()]) }).passthrough() }).passthrough() }).passthrough();

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 1_048_576) return apiError("PAYLOAD_TOO_LARGE", "Webhook payload exceeds the allowed size.", 413);
  const signature = request.headers.get("x-webhook-signature");
  const timestamp = request.headers.get("x-webhook-timestamp");
  if (!signature || !timestamp || !/^\d{10,13}$/.test(timestamp)) return apiError("INVALID_WEBHOOK_SIGNATURE", "Webhook signature headers are missing or invalid.", 401);
  const instant = Number(timestamp) * (timestamp.length === 10 ? 1000 : 1);
  if (Math.abs(Date.now() - instant) > 300_000) return apiError("STALE_WEBHOOK", "Webhook is outside the accepted time window.", 401);
  const secret = env.CASHFREE_WEBHOOK_SECRET ?? env.CASHFREE_SECRET_KEY;
  if (!secret || !env.CASHFREE_APP_ID) return apiError("WEBHOOK_NOT_CONFIGURED", "Payment webhook verification is not configured.", 503);
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > 1_048_576) return apiError("PAYLOAD_TOO_LARGE", "Webhook payload exceeds the allowed size.", 413);
  let payload: unknown;
  try {
    // E-02: Cashfree signs timestamp + unmodified raw body with HMAC-SHA256.
    // The installed SDK compares strings; use constant-time byte comparison.
    const expected = createHmac("sha256", secret).update(timestamp + rawBody).digest();
    const received = Buffer.from(signature, "base64");
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) throw new Error("Invalid signature");
    payload = JSON.parse(rawBody);
  } catch { return apiError("INVALID_WEBHOOK_SIGNATURE", "Webhook signature is invalid.", 401); }
  const root = rootSchema.safeParse(payload);
  if (!root.success) return apiError("INVALID_WEBHOOK", "Webhook payload is invalid.", 400);
  const payloadHash = createHash("sha256").update(rawBody).digest("hex");
  const safePayload = redactPersonalData(payload) as import("@/lib/database.types").Json;
  try {
    if (root.data.type.startsWith("PAYMENT_")) {
      const parsed = paymentSchema.safeParse(payload);
      if (!parsed.success) return apiError("INVALID_WEBHOOK", "Payment event payload is invalid.", 400);
      const payment = parsed.data.data.payment;
      const status = payment.payment_status.toUpperCase();
      if (status !== "SUCCESS" && status !== "FAILED") return apiSuccess({ accepted: true, ignored: true });
      const amountPaise = toPaise(String(payment.payment_amount));
      const paymentId = String(payment.cf_payment_id);
      const result = await processCashfreePaymentWebhook({
        eventKey: `${root.data.type}:${paymentId}:${status}`, payloadHash,
        cashfreeOrderId: parsed.data.data.order.order_id, paymentId,
        status: status === "SUCCESS" ? "success" : "failed", amountPaise, payload: safePayload,
      });
      if (result && typeof result === "object" && !Array.isArray(result) && typeof result.refund_id === "string") {
        await createRefundForOrder(String(result.order_id), Number(result.amount_paise), "Payment received after cancellation or stock reservation expiry", null, String(result.idempotency_key));
      } else if (status === "SUCCESS") {
        const { getOrderSummaryByNumber } = await import("@/modules/orders/services/orders.service");
        const { dispatchOrderConfirmationEmails } = await import("@/modules/notifications/services");
        const order = await getOrderSummaryByNumber(parsed.data.data.order.order_id).catch(() => null);
        if (order) {
          await dispatchOrderConfirmationEmails(order.id).catch(() => null);
        }
      }
      return apiSuccess({ accepted: true, duplicate: Boolean(result && typeof result === "object" && !Array.isArray(result) && result.duplicate === true) });
    }
    if (root.data.type.startsWith("REFUND_")) {
      const parsed = refundSchema.safeParse(payload);
      if (!parsed.success) return apiError("INVALID_WEBHOOK", "Refund event payload is invalid.", 400);
      const refund = parsed.data.data.refund;
      const status = refund.refund_status.toUpperCase();
      if (!new Set(["SUCCESS", "PENDING", "FAILED"]).has(status)) return apiSuccess({ accepted: true, ignored: true });
      const refundId = refund.refund_id ?? null;
      const refundCfId = refund.cf_refund_id === undefined ? null : String(refund.cf_refund_id);
      const eventId = refundCfId ?? refundId;
      if (!eventId) return apiError("INVALID_WEBHOOK", "Refund event has no identifier.", 400);
      const result = await processCashfreeRefundWebhook({
        eventKey: `${root.data.type}:${eventId}:${status}`, payloadHash, cashfreeRefundId: refundCfId,
        refundId, status: status.toLowerCase() as "pending" | "success" | "failed",
        amountPaise: toPaise(String(refund.refund_amount)), payload: safePayload,
      });
      if (status === "SUCCESS" && result && typeof result === "object" && !Array.isArray(result) && typeof result.order_id === "string") {
        const { dispatchOrderStatusEmails } = await import("@/modules/notifications/services");
        await dispatchOrderStatusEmails(String(result.order_id), ["refund_processed"]).catch(() => null);
      }
      return apiSuccess({ accepted: true, duplicate: Boolean(result && typeof result === "object" && !Array.isArray(result) && result.duplicate === true) });
    }
    return apiSuccess({ accepted: true, ignored: true });
  } catch (error) {
    const response = handleApiError(error);
    if (response.status >= 500) return response;
    return apiError("WEBHOOK_PROCESSING_FAILED", "Payment notification could not be processed and can be retried.", 500);
  }
}

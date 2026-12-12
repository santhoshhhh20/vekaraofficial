import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { env } from "@/lib/env";
import { updateWhatsAppDeliveryStatus } from "@/modules/notifications/services";
import { recordTwilioStatusWebhook } from "@/modules/payments/repositories";
import { validateTwilioSignature } from "@/lib/twilio";

export async function POST(request: NextRequest) {
  if (!env.TWILIO_STATUS_CALLBACK_URL) return apiError("WEBHOOK_NOT_CONFIGURED", "Twilio callback verification is not configured.", 503);
  if (Number(request.headers.get("content-length") ?? 0) > 262_144) return apiError("PAYLOAD_TOO_LARGE", "Webhook payload exceeds the allowed size.", 413);
  const signature = request.headers.get("x-twilio-signature");
  if (!signature) return apiError("INVALID_WEBHOOK_SIGNATURE", "Twilio signature is required.", 401);
  const rawBody = await request.text();
  let params: Record<string, string>;
  try { params = Object.fromEntries(new URLSearchParams(rawBody).entries()); }
  catch { return apiError("INVALID_WEBHOOK", "Twilio callback payload is invalid.", 400); }
  if (!validateTwilioSignature(signature, env.TWILIO_STATUS_CALLBACK_URL, params)) return apiError("INVALID_WEBHOOK_SIGNATURE", "Twilio signature is invalid.", 401);
  const sid = params.MessageSid;
  const status = params.MessageStatus;
  if (!sid || !status || sid.length > 64 || status.length > 40) return apiError("INVALID_WEBHOOK", "Twilio callback payload is incomplete.", 400);
  const timestamp = request.headers.get("x-twilio-request-timestamp");
  if (timestamp) {
    const instant = Date.parse(timestamp);
    if (!Number.isFinite(instant) || Math.abs(Date.now() - instant) > 5 * 60 * 1000) return apiError("STALE_WEBHOOK", "Twilio callback is outside the accepted time window.", 401);
  }
  const payloadHash = createHash("sha256").update(rawBody).digest("hex");
  try {
    const fresh = await recordTwilioStatusWebhook(`${sid}:${status}`, payloadHash);
    if (fresh) await updateWhatsAppDeliveryStatus(sid, status, params.ErrorCode);
    return apiSuccess({ accepted: true, duplicate: !fresh });
  } catch (error) { return handleApiError(error); }
}

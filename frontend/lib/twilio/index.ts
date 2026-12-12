import "server-only";
import twilio from "twilio";
import { env } from "@/lib/env";

function client() {
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_VERIFY_SERVICE_SID) throw new Error("Twilio Verify is not configured.");
  return twilio(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);
}

export async function sendPhoneVerification(phone: string) {
  return client().verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID!).verifications.create({ to: phone, channel: "sms" });
}

export async function checkPhoneVerification(phone: string, code: string) {
  return client().verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID!).verificationChecks.create({ to: phone, code });
}

export async function sendWhatsAppTemplate(input: { to: string; contentSid: string; variables: string[] }) {
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_STATUS_CALLBACK_URL) throw new Error("Twilio WhatsApp is not configured.");
  const sender = env.NODE_ENV === "development" ? env.TWILIO_WHATSAPP_SANDBOX_FROM : env.TWILIO_WHATSAPP_FROM;
  if (!sender) throw new Error("Twilio WhatsApp sender is not configured.");
  const client = twilio(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);
  const contentVariables = Object.fromEntries(input.variables.map((value, index) => [String(index + 1), value]));
  return client.messages.create({
    from: sender.startsWith("whatsapp:") ? sender : `whatsapp:${sender}`,
    to: input.to.startsWith("whatsapp:") ? input.to : `whatsapp:${input.to}`,
    contentSid: input.contentSid,
    contentVariables: JSON.stringify(contentVariables),
    statusCallback: env.TWILIO_STATUS_CALLBACK_URL,
  });
}

export function validateTwilioSignature(signature: string, canonicalUrl: string, params: Record<string, string>) {
  if (!env.TWILIO_AUTH_TOKEN) return false;
  return twilio.validateRequest(env.TWILIO_AUTH_TOKEN, signature, canonicalUrl, params);
}

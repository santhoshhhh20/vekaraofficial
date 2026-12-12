import "server-only";
import { google } from "googleapis";
import { render } from "@react-email/render";
import { env } from "@/lib/env";
import { getDefaultFromEmail, isEmailTransportConfigured, sendMail } from "@/lib/email/mailer";
import { formatINR } from "@/lib/money";
import { redactPersonalData } from "@/lib/security/redaction";
import { escapeSheetCell } from "@/lib/security/serialization";
import { sendWhatsAppTemplate } from "@/lib/twilio";
import { templateFor, maySendWhatsApp, type Audience } from "@/modules/notifications/domain/events";
import { OrderEmail } from "@/modules/notifications/templates/order-email";
import { buildOrderConfirmationSubject } from "@/lib/checkout/test-payment";
import * as repo from "@/modules/notifications/repositories";
import { getCustomerProfile, saveNotificationPreferences } from "@/modules/users/services";
import { getSiteSettingValue } from "@/modules/admin/services";
import { isOrderSheetSynced, markOrderSheetSynced } from "@/modules/orders/services";

type DeliveryResult = { providerMessageSid?: string; providerStatus?: string };
const asRecord = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
function audienceOf(row: repo.OutboxRow): Audience { return row.payload.audience === "admin" ? "admin" : "customer"; }

async function sendEmail(row: repo.OutboxRow): Promise<DeliveryResult> {
  if (!isEmailTransportConfigured()) throw new Error("Email transport is not configured.");
  const payload = asRecord(row.payload);
  const html = await render(<OrderEmail event={row.event_type} payload={payload} appUrl={env.NEXT_PUBLIC_APP_URL} />);
  const subject = buildOrderConfirmationSubject(String(payload.order_number ?? ""), row.event_type);
  const orderNumber = String(payload.order_number ?? "");
  const totalLabel = formatINR(Number(payload.total_paise ?? 0));
  const text = `${subject}\nOrder: ${orderNumber}\nTotal: ${totalLabel}\nView order updates at ${env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")}/orders`;
  const result = await sendMail({
    to: row.recipient,
    from: getDefaultFromEmail(),
    subject,
    html,
    text,
  });
  return {
    providerMessageSid: result.providerMessageId,
    providerStatus: result.providerStatus,
  };
}

async function sendWhatsApp(row: repo.OutboxRow): Promise<DeliveryResult> {
  const payload = asRecord(row.payload);
  const audience = audienceOf(row);
  let optedIn: boolean | null = audience === "admin" ? true : false;
  const userId = typeof payload.user_id === "string" ? payload.user_id : null;
  if (userId) {
    const profile = await getCustomerProfile(userId);
    optedIn = profile?.whatsapp_opt_in ?? false;
  } else if (audience === "customer") {
    optedIn = asRecord(payload.contact).whatsapp_opt_in === true;
  }
  if (!maySendWhatsApp({ audience, optedIn })) return { providerStatus: "skipped_opt_out" };

  const definition = templateFor(row.event_type, audience);
  if (!definition) throw new Error(`No WhatsApp template is mapped for ${row.event_type}.`);
  const settings = asRecord(await getSiteSettingValue("whatsapp_templates"));
  const configured = asRecord(settings[definition.templateKey]);
  const expectedName = `vk_${definition.templateKey}`;
  if (configured.name !== expectedName || typeof configured.content_sid !== "string" || !configured.content_sid) throw new Error(`WhatsApp template ${expectedName} is missing its approved name or Twilio Content SID in site_settings.`);
  const message = await sendWhatsAppTemplate({ to: row.recipient, contentSid: configured.content_sid, variables: definition.variables(payload) });
  return { providerMessageSid: message.sid, providerStatus: message.status };
}

async function appendSheetRow(row: repo.OutboxRow): Promise<DeliveryResult> {
  const payload = asRecord(row.payload);
  const orderId = String(payload.order_id ?? payload.entity_id ?? "");
  if (!orderId) throw new Error("Sheet outbox payload is missing order_id.");
  if (await isOrderSheetSynced(orderId)) return { providerStatus: "already_synced" };
  if (!env.GOOGLE_SERVICE_ACCOUNT_JSON) throw new Error("Google Sheets service account is not configured.");
  const credentials = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON) as { client_email: string; private_key: string };
  const auth = new google.auth.JWT({ email: credentials.client_email, key: credentials.private_key, scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
  const sheets = google.sheets({ version: "v4", auth });
  const siteSheet = await getSiteSettingValue("google_sheet_id");
  const sheetId = typeof siteSheet === "string" && siteSheet ? siteSheet : env.GOOGLE_SHEET_ID;
  if (!sheetId) throw new Error("Google Sheet ID is not configured.");
  const existing = await sheets.spreadsheets.values.get({ spreadsheetId: sheetId, range: "Orders!A:A" });
  const orderNumber = String(payload.order_number ?? "");
  if ((existing.data.values ?? []).some((values) => values[0] === orderNumber)) {
    await markOrderSheetSynced(orderId);
    return { providerStatus: "already_present" };
  }
  const contact = asRecord(payload.contact);
  const items = Array.isArray(payload.items) ? payload.items as Record<string, unknown>[] : [];
  const itemsSummary = items.map((item) => `${String(item.product_name ?? "Item")} / ${String(item.size ?? "—")} / ${String(item.color ?? "—")} ×${String(item.quantity ?? 0)}`).join("; ");
  const phone = String(contact.phone ?? "");
  const maskedPhone = phone.length > 4 ? `${"•".repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}` : phone;
  await sheets.spreadsheets.values.append({ spreadsheetId: sheetId, range: "Orders!A:H", valueInputOption: "USER_ENTERED", insertDataOption: "INSERT_ROWS", requestBody: { values: [[orderNumber, String(payload.created_at ?? new Date().toISOString()), String(contact.name ?? contact.full_name ?? ""), maskedPhone, itemsSummary, formatINR(Number(payload.total_paise ?? 0)), String(payload.payment_status ?? ""), String(payload.status ?? "")].map(escapeSheetCell)] } });
  await markOrderSheetSynced(orderId);
  return { providerStatus: "appended" };
}

export async function deliverOutboxRow(id: string, options?: { alreadyClaimed?: boolean }) {
  const row = options?.alreadyClaimed
    ? await repo.getOutboxRow(id)
    : await (async () => {
        const claim = await repo.claimOutboxRowForDelivery(id);
        if (claim.state === "not_found") throw new Error("Outbox row was not found.");
        if (claim.state === "already_sent") return { ...claim.row, status: "sent" };
        if (claim.state === "in_progress" || claim.state === "dead") return null;
        return claim.row;
      })();

  if (row === null && !options?.alreadyClaimed) {
    return { status: "queued", duplicate: true };
  }
  if (!row) throw new Error("Outbox row was not found.");
  if (row.status === "sent") return { status: "sent", duplicate: true };
  try {
    let result: DeliveryResult;
    if (row.channel === "email") result = await sendEmail(row);
    else if (row.channel === "whatsapp") result = await sendWhatsApp(row);
    else result = await appendSheetRow(row);
    await repo.finishAttempt(row.id, { success: true, sid: result.providerMessageSid, providerStatus: result.providerStatus });
    return { status: "sent", providerStatus: result.providerStatus };
  } catch (error) {
    const safeMessage = typeof redactPersonalData(error instanceof Error ? error.message : "Provider delivery failed.") === "string"
      ? String(redactPersonalData(error instanceof Error ? error.message : "Provider delivery failed.")).slice(0, 300)
      : "Provider delivery failed.";
    await repo.finishAttempt(row.id, { success: false, error: safeMessage });
    throw new Error("Notification provider delivery failed.");
  }
}

export type OrderEmailDispatchSummary = {
  sent: boolean;
  queued: boolean;
  recipient: string | null;
  from: string;
  subject: string;
  outbox_id: string | null;
  preview_html: string | null;
  reason?: string;
};

export async function dispatchOrderStatusEmails(
  orderId: string,
  preferredEvents: string[] = ["order_confirmed", "order_placed"],
): Promise<OrderEmailDispatchSummary> {
  const rows = await repo.listOrderEmailOutboxRows(orderId);
  let customerRow: repo.OutboxRow | null = null;
  for (const eventName of preferredEvents) {
    const match = rows.find((row) => audienceOf(row) === "customer" && row.event_type === eventName);
    if (match) {
      customerRow = match;
      break;
    }
  }
  customerRow ??= rows.find((row) => audienceOf(row) === "customer") ?? null;

  if (!customerRow) {
    const fallbackEvent = preferredEvents[0] ?? "order_confirmed";
    return {
      sent: false,
      queued: false,
      recipient: null,
      from: getDefaultFromEmail(),
      subject: buildOrderConfirmationSubject("Order", fallbackEvent),
      outbox_id: null,
      preview_html: null,
      reason: "NO_EMAIL_OUTBOX_ROW",
    };
  }

  const payload = asRecord(customerRow.payload);
  const subject = buildOrderConfirmationSubject(String(payload.order_number ?? ""), customerRow.event_type);
  const previewHtml = await render(
    <OrderEmail event={customerRow.event_type} payload={payload} appUrl={env.NEXT_PUBLIC_APP_URL} />,
  );

  if (!isEmailTransportConfigured()) {
    return {
      sent: false,
      queued: true,
      recipient: customerRow.recipient,
      from: getDefaultFromEmail(),
      subject,
      outbox_id: customerRow.id,
      preview_html: previewHtml,
      reason: "EMAIL_NOT_CONFIGURED",
    };
  }

  const hasCustomerConfirmed = rows.some(
    (row) => audienceOf(row) === "customer" && row.event_type === "order_confirmed",
  );

  let customerSent = customerRow.status === "sent";
  for (const row of rows) {
    if (row.status === "sent") continue;
    // Avoid double-sending identical confirmation mail when checkout confirms immediately after payment.
    if (hasCustomerConfirmed && audienceOf(row) === "customer" && row.event_type === "order_placed") {
      const claim = await repo.claimOutboxRowForDelivery(row.id).catch(() => null);
      if (claim?.state === "claimed") {
        await repo.finishAttempt(row.id, {
          success: true,
          providerStatus: "superseded_by_order_confirmed",
        }).catch(() => {});
      }
      continue;
    }
    try {
      const delivery = await deliverOutboxRow(row.id);
      if (row.id === customerRow.id && delivery.status === "sent") customerSent = true;
    } catch {
      // Leave failed attempt logged cleanly in notifications_outbox for retry worker
    }
  }

  return {
    sent: customerSent,
    queued: !customerSent,
    recipient: customerRow.recipient,
    from: getDefaultFromEmail(),
    subject,
    outbox_id: customerRow.id,
    preview_html: previewHtml,
    ...(customerSent ? {} : { reason: "DELIVERY_FAILED_QUEUED_RETRY" }),
  };
}

export async function dispatchOrderConfirmationEmails(orderId: string): Promise<OrderEmailDispatchSummary> {
  return dispatchOrderStatusEmails(orderId, ["order_confirmed", "order_placed"]);
}

export async function updateWhatsAppPreferences(userId: string, value: { whatsapp_opt_in: boolean; email_updates_opt_in: boolean }) { return saveNotificationPreferences(userId, value); }
export async function getWhatsAppPreferences(userId: string) { return getCustomerProfile(userId); }
export async function updateWhatsAppDeliveryStatus(sid: string, status: string, errorCode?: string) { return repo.updateTwilioStatus(sid, status, errorCode); }

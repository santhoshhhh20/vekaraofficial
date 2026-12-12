
import { formatINR } from "@/lib/money";

export type NotificationChannel = "email" | "whatsapp" | "sheet";
export type NotificationEvent = "order_placed" | "order_confirmed" | "order_shipped" | "order_out_for_delivery" | "order_delivered" | "order_cancelled" | "refund_processed" | "return_update" | "notification_deadletter";

export type Audience = "customer" | "admin";
export type TemplateDefinition = { templateKey: string; variables: (payload: Record<string, unknown>) => string[] };
const text = (value: unknown) => typeof value === "string" || typeof value === "number" ? String(value) : "";
const contactName = (payload: Record<string, unknown>) => {
  const contact = payload.contact as Record<string, unknown> | undefined;
  const address = payload.address as Record<string, unknown> | undefined;
  return text(contact?.name ?? contact?.full_name ?? address?.full_name) || "Customer";
};
const link = (payload: Record<string, unknown>) => text((payload.shipment as Record<string, unknown> | undefined)?.tracking_url);

export const TEMPLATE_DEFINITIONS: Record<NotificationEvent, (audience: Audience) => TemplateDefinition | null> = {
  order_placed: (audience) => audience === "admin"
    ? { templateKey: "admin_new_order", variables: (p) => [text(p.order_number), formatINR(Number(p.total_paise ?? 0)), text((p.contact as Record<string, unknown> | undefined)?.phone)] }
    : { templateKey: "order_placed", variables: (p) => [contactName(p), text(p.order_number), formatINR(Number(p.total_paise ?? 0))] },
  order_confirmed: () => null,
  order_shipped: () => ({ templateKey: "order_shipped", variables: (p) => [contactName(p), text(p.order_number), text((p.shipment as Record<string, unknown> | undefined)?.courier), text((p.shipment as Record<string, unknown> | undefined)?.awb), link(p)] }),
  order_out_for_delivery: () => ({ templateKey: "order_out_for_delivery", variables: (p) => [contactName(p), text(p.order_number)] }),
  order_delivered: () => ({ templateKey: "order_delivered", variables: (p) => [contactName(p), text(p.order_number)] }),
  order_cancelled: (audience) => audience === "admin"
    ? { templateKey: "admin_order_cancelled", variables: (p) => [text(p.order_number), text((p.contact as Record<string, unknown> | undefined)?.phone)] }
    : { templateKey: "order_cancelled", variables: (p) => [contactName(p), text(p.order_number)] },
  refund_processed: () => ({ templateKey: "refund_processed", variables: (p) => [contactName(p), text(p.order_number), formatINR(Number(p.refund_amount_paise ?? 0))] }),
  return_update: (audience) => audience === "admin"
    ? { templateKey: "admin_return_update", variables: (p) => [text(p.order_number), text((p.contact as Record<string, unknown> | undefined)?.phone)] }
    : { templateKey: "return_update", variables: (p) => [contactName(p), text(p.order_number)] },
  notification_deadletter: () => null,
};

export function templateFor(event: string, audience: Audience): TemplateDefinition | null {
  if (!(event in TEMPLATE_DEFINITIONS)) return null;
  return TEMPLATE_DEFINITIONS[event as NotificationEvent](audience);
}

export function retryDelayMinutes(attempt: number): number | null {
  return [1, 5, 15, 60, 360][attempt - 1] ?? null;
}

export function maySendWhatsApp(input: { audience: Audience; optedIn: boolean | null | undefined }): boolean {
  return input.audience === "admin" || input.optedIn === true;
}

export function getEventChannels(event: string, audience: Audience): NotificationChannel[] {
  const map: Record<string, Partial<Record<Audience, NotificationChannel[]>>> = {
    order_placed: { customer: ["whatsapp", "email"], admin: ["whatsapp", "email"] },
    order_confirmed: { customer: ["email"] },
    order_shipped: { customer: ["whatsapp", "email"] },
    order_out_for_delivery: { customer: ["whatsapp"] },
    order_delivered: { customer: ["whatsapp", "email"] },
    order_cancelled: { customer: ["whatsapp", "email"], admin: ["whatsapp"] },
    refund_processed: { customer: ["whatsapp", "email"] },
    return_update: { customer: ["whatsapp", "email"], admin: ["whatsapp"] },
    notification_deadletter: { admin: ["email"] },
  };
  return map[event]?.[audience] ?? [];
}

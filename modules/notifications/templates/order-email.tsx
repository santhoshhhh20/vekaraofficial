import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from "@react-email/components";
import type { ReactElement } from "react";
import { formatINR } from "@/lib/money";
import { getOrderEmailMeta } from "@/modules/notifications/domain/order-email-meta";

type Item = {
  product_name?: string;
  sku?: string;
  size?: string;
  color?: string | null;
  quantity?: number;
  price_paise?: number;
};

export type OrderEmailProps = {
  event: string;
  payload: Record<string, unknown>;
  appUrl?: string;
};

export function OrderEmail({ event, payload, appUrl = "http://localhost:3000" }: OrderEmailProps): ReactElement {
  const items = Array.isArray(payload.items) ? (payload.items as Item[]) : [];
  const address = payload.address as Record<string, unknown> | undefined;
  const shipment = payload.shipment as Record<string, unknown> | undefined;
  const orderNumber = String(payload.order_number ?? "");
  const orderId = String(payload.order_id ?? "");
  const meta = getOrderEmailMeta(event, payload.payment_status);
  const refundAmountPaise = Number(payload.refund_amount_paise ?? 0);
  const refundReason = typeof payload.refund_reason === "string" ? payload.refund_reason : "";
  const isCancellation = event === "order_cancelled";
  const addressText = [
    address?.full_name,
    address?.line1,
    address?.line2,
    address?.city,
    address?.state,
    address?.pincode,
  ]
    .filter(Boolean)
    .join(", ");
  const baseUrl = appUrl.replace(/\/+$/, "");
  const trackUrl =
    shipment?.tracking_url
      ? String(shipment.tracking_url)
      : orderId
        ? `${baseUrl}/orders/${orderId}`
        : `${baseUrl}/orders`;

  return (
    <Html>
      <Head />
      <Preview>
        {isCancellation
          ? `Vekara order ${orderNumber} has been cancelled.`
          : event === "order_placed" || event === "order_confirmed"
            ? `Vekara confirmed order ${orderNumber} — Thank you for shopping with us.`
            : `Vekara update for order ${orderNumber}: ${meta.eyebrow}`}
      </Preview>
      <Body style={{ backgroundColor: "#ffffff", fontFamily: "'Plus Jakarta Sans', Arial, sans-serif", color: "#111827", margin: 0, padding: "24px 12px" }}>
        <Container style={{ backgroundColor: "#ffffff", border: "1px solid #e5e7eb", borderRadius: 12, margin: "0 auto", padding: 28, maxWidth: 600 }}>
          <Text style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "#6b7280", margin: "0 0 8px" }}>
            VEKARA · {meta.eyebrow.toUpperCase()}
          </Text>
          <Heading style={{ fontSize: 24, lineHeight: "32px", fontWeight: 700, color: "#111827", margin: "0 0 8px" }}>
            {meta.heading}
          </Heading>
          <Text style={{ fontSize: 14, lineHeight: "22px", color: "#374151", margin: "0 0 12px" }}>
            {meta.intro}
          </Text>
          <Text style={{ fontSize: 14, color: "#374151", margin: "0 0 20px" }}>
            Order Number: <strong>{orderNumber || "Pending"}</strong> · Payment Status:{" "}
            <strong>{meta.paymentStatusLabel}</strong>
          </Text>

          {meta.showRefundNotice ? (
            <Section style={{ backgroundColor: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 10, padding: "14px 16px", marginBottom: 16 }}>
              <Text style={{ fontSize: 13, lineHeight: "20px", color: "#111827", margin: 0 }}>
                {refundAmountPaise > 0
                  ? `Refund amount: ${formatINR(refundAmountPaise)}${refundReason ? ` (${refundReason})` : ""}.`
                  : "If payment was captured online, your refund is automatically initiated to your original payment method and settles within 5–7 business days."}
              </Text>
            </Section>
          ) : null}

          {event === "notification_deadletter" ? (
            <Section>
              <Text>Notification delivery exhausted retries.</Text>
              <Text>Event: {String(payload.source_event ?? "unknown")}</Text>
              <Text>Channel: {String(payload.channel ?? "unknown")}</Text>
              <Text>Outbox ID: {String(payload.entity_id ?? "unknown")}</Text>
              <Text>Error: {String(payload.error ?? "No provider detail available")}</Text>
            </Section>
          ) : null}

          {event !== "notification_deadletter" && meta.showItemsAndTotals ? (
            <Section>
              <Hr style={{ borderColor: "#e5e7eb", margin: "16px 0" }} />
              <Heading as="h2" style={{ fontSize: 14, textTransform: "uppercase", letterSpacing: "0.08em", color: "#111827", margin: "0 0 10px" }}>
                {isCancellation ? "Cancelled Items" : "Order Items"}
              </Heading>
              {items.map((item, index) => (
                <Text key={`${item.sku ?? "item"}-${index}`} style={{ fontSize: 14, color: "#1f2937", margin: "4px 0" }}>
                  {item.product_name} · Size {item.size ?? "—"} · Color {item.color ?? "—"} · Qty {item.quantity ?? 0} ·{" "}
                  <strong>{formatINR(item.price_paise ?? 0)}</strong>
                </Text>
              ))}

              <Hr style={{ borderColor: "#e5e7eb", margin: "16px 0" }} />
              <Text style={{ fontSize: 13, color: "#4b5563", margin: "3px 0" }}>
                Subtotal: {formatINR(Number(payload.subtotal_paise ?? 0))}
              </Text>
              <Text style={{ fontSize: 13, color: "#4b5563", margin: "3px 0" }}>
                Discount: −{formatINR(Number(payload.discount_paise ?? 0))}
              </Text>
              <Text style={{ fontSize: 13, color: "#4b5563", margin: "3px 0" }}>
                Shipping: {Number(payload.shipping_paise ?? 0) === 0 ? "Free" : formatINR(Number(payload.shipping_paise ?? 0))}
              </Text>
              <Text style={{ fontSize: 13, color: "#4b5563", margin: "3px 0" }}>
                GST included: {formatINR(Number(payload.tax_paise ?? 0))}
              </Text>
              <Heading as="h2" style={{ fontSize: 18, color: "#111827", margin: "12px 0" }}>
                {isCancellation ? "Order Total" : "Total Paid"}: {formatINR(Number(payload.total_paise ?? 0))}
              </Heading>

              <Hr style={{ borderColor: "#e5e7eb", margin: "16px 0" }} />
              <Heading as="h2" style={{ fontSize: 14, textTransform: "uppercase", letterSpacing: "0.08em", color: "#111827", margin: "0 0 6px" }}>
                Delivery Address
              </Heading>
              <Text style={{ fontSize: 14, color: "#374151", margin: "0 0 20px" }}>
                {addressText || "Address on file"}
              </Text>

              <Button
                href={trackUrl}
                style={{
                  backgroundColor: "#111827",
                  color: "#ffffff",
                  fontSize: 14,
                  fontWeight: 600,
                  padding: "12px 24px",
                  borderRadius: 9999,
                  textDecoration: "none",
                  display: "inline-block",
                }}
              >
                {meta.ctaLabel}
              </Button>
            </Section>
          ) : null}

          <Hr style={{ borderColor: "#e5e7eb", margin: "24px 0 14px" }} />
          <Text style={{ fontSize: 12, color: "#6b7280", margin: 0 }}>
            Sent by Vekara · RM Towers, Palani Road, Udumalpet 642126 · vekarabrandfactoryofficial@gmail.com · +91 92065 00930
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

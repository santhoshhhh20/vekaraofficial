import { describe, expect, it } from "vitest";
import {
  isLocalSmtpHost,
  normalizeSmtpPassword,
  resolveDefaultSenderEmail,
  resolveSmtpTransportConfig,
} from "@/lib/email/smtp-config";
import {
  formatPaymentStatusLabel,
  getOrderEmailMeta,
} from "@/modules/notifications/domain/order-email-meta";

describe("SMTP transport configuration helpers", () => {
  it("resolves Gmail SMTPS on port 465 with strict TLS and normalized App Password", () => {
    const config = resolveSmtpTransportConfig({
      host: "smtp.gmail.com",
      port: 465,
      user: "vekarabrandfactoryofficial@gmail.com",
      pass: "abcd efgh ijkl mnop",
      fromEmail: "vekarabrandfactoryofficial@gmail.com",
    });

    expect(config).toEqual({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      requireTLS: false,
      rejectUnauthorized: true,
      auth: {
        user: "vekarabrandfactoryofficial@gmail.com",
        pass: "abcdefghijklmnop",
      },
      fromEmail: "vekarabrandfactoryofficial@gmail.com",
      isLocal: false,
    });
  });

  it("enforces STARTTLS on port 587 for non-local SMTP and relaxes TLS only for localhost", () => {
    const startTls = resolveSmtpTransportConfig({
      host: "smtp.gmail.com",
      port: 587,
      user: "user@gmail.com",
      pass: "secret-pass",
    });
    expect(startTls?.secure).toBe(false);
    expect(startTls?.requireTLS).toBe(true);
    expect(startTls?.rejectUnauthorized).toBe(true);

    const local = resolveSmtpTransportConfig({ host: "127.0.0.1", port: 1025 });
    expect(local?.isLocal).toBe(true);
    expect(local?.secure).toBe(false);
    expect(local?.requireTLS).toBe(false);
    expect(local?.rejectUnauthorized).toBe(false);
    expect(isLocalSmtpHost("LOCALHOST")).toBe(true);
    expect(normalizeSmtpPassword("smtp.example.com", "keep spaces here")).toBe("keep spaces here");
  });

  it("resolves default sender email fallback cleanly", () => {
    expect(resolveDefaultSenderEmail({ fromEmail: "orders@vekara.in", user: "a@gmail.com" })).toBe("orders@vekara.in");
    expect(resolveDefaultSenderEmail({ fromEmail: "", user: "a@gmail.com" })).toBe("a@gmail.com");
    expect(resolveDefaultSenderEmail({})).toBe("vekarabrandfactoryofficial@gmail.com");
  });
});

describe("order email metadata and payment status formatting", () => {
  it("formats confirmed and cancelled order email metadata with accurate payment labels", () => {
    const confirmed = getOrderEmailMeta("order_confirmed", "paid");
    expect(confirmed.eyebrow).toBe("Order Confirmed");
    expect(confirmed.heading).toBe("Thank you, your order is confirmed");
    expect(confirmed.paymentStatusLabel).toBe("Online Paid");
    expect(confirmed.showRefundNotice).toBe(false);
    expect(confirmed.showItemsAndTotals).toBe(true);

    const cancelled = getOrderEmailMeta("order_cancelled", "paid");
    expect(cancelled.eyebrow).toBe("Order Cancelled");
    expect(cancelled.heading).toBe("Your order has been cancelled");
    expect(cancelled.paymentStatusLabel).toBe("Paid (Refund Initiated if Eligible)");
    expect(cancelled.showRefundNotice).toBe(true);
    expect(cancelled.showItemsAndTotals).toBe(true);

    expect(formatPaymentStatusLabel("refunded", "refund_processed")).toBe("Refunded");
    expect(formatPaymentStatusLabel("pending_payment", "order_placed")).toBe("Payment Pending");
  });
});

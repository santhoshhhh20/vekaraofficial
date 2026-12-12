import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ payment: vi.fn(), refund: vi.fn() }));
vi.mock("@/lib/env", () => ({ env: { CASHFREE_APP_ID: "fixture", CASHFREE_SECRET_KEY: "fixture-only", CASHFREE_BASE_URL: "https://sandbox.cashfree.com/pg" } }));
vi.mock("@/modules/payments/repositories", () => ({ processCashfreePaymentWebhook: mocks.payment, processCashfreeRefundWebhook: mocks.refund }));
vi.mock("@/modules/payments/services/payments.service", () => ({ createRefundForOrder: vi.fn() }));
vi.mock("@/modules/orders/services/orders.service", () => ({ getOrderSummaryByNumber: async () => null }));
vi.mock("@/modules/notifications/services", () => ({ dispatchOrderConfirmationEmails: vi.fn() }));
import { POST } from "@/app/api/webhooks/cashfree/route";
function request(currency: string | undefined = "INR", age = 0, signatureOverride?: string) {
  const timestamp = String(Date.now() - age);
  const body = JSON.stringify({ type: "PAYMENT_SUCCESS_WEBHOOK", data: { order: { order_id: "fixture-order" }, payment: { cf_payment_id: "fixture-payment", payment_status: "SUCCESS", payment_amount: "10.00", payment_currency: currency } } });
  const signature = signatureOverride ?? createHmac("sha256", "fixture-only").update(timestamp + body).digest("base64");
  return new NextRequest("http://localhost/api/webhooks/cashfree", { method: "POST", headers: { "x-webhook-signature": signature, "x-webhook-timestamp": timestamp }, body });
}
describe("E-02 Cashfree raw signature, freshness and currency", () => {
  beforeEach(() => vi.clearAllMocks());
  it("rejects a correctly signed stale event before any state change", async () => {
    expect((await POST(request("INR", 301_000))).status).toBe(401);
    expect(mocks.payment).not.toHaveBeenCalled();
  });
  it("rejects a future event outside five minutes", async () => {
    expect((await POST(request("INR", -301_000))).status).toBe(401);
  });
  it("rejects a valid signature for non-INR payment", async () => {
    expect((await POST(request("USD"))).status).toBe(400);
    expect(mocks.payment).not.toHaveBeenCalled();
  });
  it("rejects wrong signatures", async () => {
    expect((await POST(request("INR", 0, "bad"))).status).toBe(401);
    expect(mocks.payment).not.toHaveBeenCalled();
  });
  it("accepts a fresh INR signature over the exact raw bytes", async () => {
    expect((await POST(request())).status).toBe(200);
    expect(mocks.payment).toHaveBeenCalledWith(expect.objectContaining({ amountPaise: 1000, cashfreeOrderId: "fixture-order" }));
  });
});

import { describe, expect, it } from "vitest";
import { blocksDemoAccount, blocksDemoPurchase, isVercelDemo } from "@/lib/demo-mode";

describe("Vercel demo purchase guard", () => {
  it("activates only on Vercel", () => {
    expect(isVercelDemo("1")).toBe(true);
    expect(isVercelDemo(undefined)).toBe(false);
  });

  it("blocks checkout, payments, webhooks, and order changes", () => {
    for (const path of ["/checkout", "/checkout/return", "/api/checkout", "/api/checkout/test-pay", "/api/payments/confirm", "/api/webhooks/cashfree", "/api/cron/payments/reconcile"]) {
      expect(blocksDemoPurchase(path, "POST")).toBe(true);
    }
    expect(blocksDemoPurchase("/api/orders/123/cancel", "POST")).toBe(true);
    expect(blocksDemoPurchase("/api/orders", "GET")).toBe(false);
    expect(blocksDemoPurchase("/api/orders/123", "HEAD")).toBe(false);
    expect(blocksDemoPurchase("/api/cart", "POST")).toBe(false);
    expect(blocksDemoPurchase("/api/checkout-extra", "POST")).toBe(false);
  });

  it("blocks account and admin access in the public demo", () => {
    for (const path of ["/login", "/reset-password", "/account", "/orders/123", "/admin/login", "/api/auth/login", "/api/account/profile", "/api/admin/orders/live"]) {
      expect(blocksDemoAccount(path)).toBe(true);
    }
    expect(blocksDemoAccount("/shop")).toBe(false);
    expect(blocksDemoAccount("/administer")).toBe(false);
  });
});

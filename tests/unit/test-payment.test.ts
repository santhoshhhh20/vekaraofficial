import { describe, expect, it } from "vitest";
import {
  buildOrderConfirmationSubject,
  buildTestPaymentIds,
  isTestPaymentModeEnabled,
} from "@/lib/checkout/test-payment";

describe("test payment helpers", () => {
  it("E-01 disables synthetic payment even without credentials or on sandbox and localhost", () => {
    expect(
      isTestPaymentModeEnabled({
        nodeEnv: "production",
        cashfreeAppId: "",
        cashfreeSecretKey: "",
        cashfreeBaseUrl: "",
        appUrl: "http://localhost:3000",
      }),
    ).toBe(false);

    expect(
      isTestPaymentModeEnabled({
        nodeEnv: "production",
        cashfreeAppId: "cf_app",
        cashfreeSecretKey: "cf_secret",
        cashfreeBaseUrl: "https://sandbox.cashfree.com/pg",
        appUrl: "https://vekara.in",
      }),
    ).toBe(false);
  });

  it("disables test payment mode when live Cashfree production keys are configured on an external HTTPS origin", () => {
    expect(
      isTestPaymentModeEnabled({
        nodeEnv: "production",
        cashfreeAppId: "cf_live_app",
        cashfreeSecretKey: "cf_live_secret",
        cashfreeBaseUrl: "https://api.cashfree.com/pg",
        appUrl: "https://vekara.in",
      }),
    ).toBe(false);
  });

  it("builds deterministic test payment identifiers and email subject", () => {
    expect(buildTestPaymentIds("VK-20261206-1001")).toEqual({
      paymentSessionId: "test_session_VK-20261206-1001",
      cfPaymentId: "TESTPAY-VK-20261206-1001",
      eventKey: "test-payment:VK-20261206-1001",
    });
    expect(buildOrderConfirmationSubject("VK-20261206-1001", "order_confirmed")).toBe(
      "Vekara — Order Confirmed (VK-20261206-1001)",
    );
    expect(buildOrderConfirmationSubject("VK-20261206-1001", "order_cancelled")).toBe(
      "Vekara — Order Cancelled (VK-20261206-1001)",
    );
    expect(buildOrderConfirmationSubject("VK-20261206-1001", "order_shipped")).toBe(
      "Vekara — Order Shipped (VK-20261206-1001)",
    );
    expect(buildOrderConfirmationSubject("VK-20261206-1001", "refund_processed")).toBe(
      "Vekara — Refund Processed (VK-20261206-1001)",
    );
  });
});

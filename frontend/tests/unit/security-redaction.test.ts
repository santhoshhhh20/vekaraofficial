import { describe, expect, it } from "vitest";
import { redactPersonalData } from "@/lib/security/redaction";

describe("security log redaction", () => {
  it("masks phone and email values recursively before auditing or provider payload retention", () => {
    expect(redactPersonalData({ customer_email: "customer@example.com", contact: { phone: "+919876543210" } })).toEqual({
      customer_email: "c***@example.com", contact: { phone: "+**********10" },
    });
  });
  it("does not alter unrelated data", () => {
    expect(redactPersonalData({ amount_paise: 12345, order_id: "VK-20261202-0001" })).toEqual({ amount_paise: 12345, order_id: "VK-20261202-0001" });
  });
  it("removes card and OTP fields from retained provider payloads", () => {
    expect(redactPersonalData({ card_number: "4111111111111111", otp: "123456", message: "Order confirmation" })).toEqual({ card_number: "[REDACTED]", otp: "[REDACTED]", message: "Order confirmation" });
  });
});

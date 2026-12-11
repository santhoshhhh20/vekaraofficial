import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ guest: vi.fn(), proof: vi.fn(), ilike: vi.fn() }));
vi.mock("@/modules/orders/repositories/orders.repository", () => ({ getOrderForGuestTracking: mocks.guest }));
vi.mock("@/lib/auth/session", () => ({ verifyEmailProofToken: mocks.proof }));
vi.mock("@/lib/supabase/server-client", () => ({ createServiceSupabaseClient: () => ({ from: () => ({ select: () => ({ ilike: mocks.ilike }) }) }) }));
import { isTestPaymentModeEnabled } from "@/lib/checkout/test-payment";
import { trackOrderByNumberAndContact } from "@/modules/orders/services/orders.service";
import { findProfileByEmail, findCredentialsByEmail, findLatestActiveEmailToken } from "@/modules/users/repositories/custom-auth.repository";

describe("E-01 synthetic payment bypass", () => {
  it.each(["production", "development", "test", undefined])("never fabricates payment success in %s", nodeEnv => {
    for (const cashfreeBaseUrl of [undefined, "https://sandbox.cashfree.com/pg", "https://api.cashfree.com/pg"]) {
      expect(isTestPaymentModeEnabled({ nodeEnv, cashfreeBaseUrl, appUrl: "http://localhost.attacker.invalid" })).toBe(false);
    }
  });
});
describe("A-01 guest order possession", () => {
  it("rejects known contact details without possession proof", async () => {
    mocks.guest.mockResolvedValue({ id: "fixture", contact_snapshot: { email: "buyer@example.invalid", phone: "+919999999999" } });
    mocks.proof.mockResolvedValue(false);
    expect(await trackOrderByNumberAndContact("VK-20261209-0001", "buyer@example.invalid")).toBeNull();
    expect(await trackOrderByNumberAndContact("VK-20261209-0001", "+919999999999")).toBeNull();
  });
});
describe("B-02 literal email identity", () => {
  it.each([findProfileByEmail, findCredentialsByEmail, (email: string) => findLatestActiveEmailToken(email, "login_otp")])("escapes LIKE metacharacters for every identity lookup", async lookup => {
    const chain = { eq: () => chain, is: () => chain, order: () => chain, limit: () => chain, maybeSingle: async () => ({ data: null, error: null }) };
    mocks.ilike.mockReturnValue(chain);
    await lookup("Owner_%@example.invalid");
    expect(mocks.ilike).toHaveBeenLastCalledWith("email", "owner\\_\\%@example.invalid");
  });
});

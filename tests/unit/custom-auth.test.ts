import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  generateEmailOtp,
  generateVerificationToken,
  hashAuthSecret,
  verifyHashedSecret,
} from "@/lib/auth/tokens";
import {
  signEmailProofToken,
  signSessionToken,
  verifyEmailProofToken,
  verifySessionToken,
} from "@/lib/auth/session";

describe("custom email auth primitives", () => {
  it("hashes and verifies passwords with scrypt", async () => {
    const hash = await hashPassword("vekara@123");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("vekara@123", hash)).toBe(true);
    expect(await verifyPassword("wrong-pass", hash)).toBe(false);
    expect(await verifyPassword("vekara@123", "invalid")).toBe(false);
  });

  it("generates and validates 6-digit OTPs and verification link tokens", () => {
    const otp = generateEmailOtp();
    expect(otp).toMatch(/^\d{6}$/);
    const otpHash = hashAuthSecret(otp);
    expect(verifyHashedSecret(otp, otpHash)).toBe(true);
    expect(verifyHashedSecret("000000", otpHash)).toBe(false);

    const token = generateVerificationToken();
    expect(token.length).toBeGreaterThanOrEqual(32);
    expect(verifyHashedSecret(token, hashAuthSecret(token))).toBe(true);
  });

  it("signs and verifies HMAC session and email proof tokens", async () => {
    const now = Math.floor(Date.now() / 1000);
    const secret = "test-session-secret-0123456789abcdef";
    const signed = await signSessionToken(
      {
        sid: "11111111-1111-1111-1111-111111111111",
        uid: "22222222-2222-2222-2222-222222222222",
        role: "customer",
        email: "user@example.com",
        iat: now,
        exp: now + 3600,
      },
      secret,
    );
    const verified = await verifySessionToken(signed, secret);
    expect(verified?.uid).toBe("22222222-2222-2222-2222-222222222222");
    expect(verified?.role).toBe("customer");
    expect(await verifySessionToken(signed, "other-secret-0123456789abcdef")).toBeNull();

    const proof = await signEmailProofToken("User@Example.com", secret);
    expect(await verifyEmailProofToken(proof, "user@example.com", secret)).toBe(true);
    expect(await verifyEmailProofToken(proof, "other@example.com", secret)).toBe(false);
  });
});

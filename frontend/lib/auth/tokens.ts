import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

export function generateEmailOtp(): string {
  return String(randomInt(100000, 1000000));
}

export function generateVerificationToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashAuthSecret(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function verifyHashedSecret(rawValue: string, expectedHex: string): boolean {
  const actual = Buffer.from(hashAuthSecret(rawValue), "hex");
  const expected = Buffer.from(expectedHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

import { describe, expect, it } from "vitest";
import { normalizeIndianPhone } from "@/lib/validation/phone";

describe("normalizeIndianPhone", () => {
  it.each(["9876543210", "+919876543210", "919876543210", "0091 98765 43210", "+91 98765-43210"])("normalizes %s", (input) => {
    expect(normalizeIndianPhone(input)).toBe("+919876543210");
  });

  it.each(["1234567890", "987654321", "+14155552671", "abc", "0091 12345 67890"])("rejects invalid number %s", (input) => {
    expect(() => normalizeIndianPhone(input)).toThrow("Enter a valid Indian phone number.");
  });
});

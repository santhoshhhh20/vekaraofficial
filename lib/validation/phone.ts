import { e164Schema } from "@/lib/validation";

/** Normalize common Indian phone input to E.164. Input is presentation data, not money. */
export function normalizeIndianPhone(input: string): string {
  const trimmed = input.trim();
  const digits = trimmed.replace(/[\s().-]/g, "");
  const normalized = digits.startsWith("+")
    ? digits
    : digits.startsWith("0091")
      ? `+${digits.slice(2)}`
      : digits.startsWith("91") && digits.length === 12
        ? `+${digits}`
        : digits.length === 10
          ? `+91${digits}`
          : digits;

  const parsed = e164Schema.safeParse(normalized);
  if (!parsed.success || !/^\+91[6-9]\d{9}$/.test(normalized)) {
    throw new Error("Enter a valid Indian phone number.");
  }
  return normalized;
}

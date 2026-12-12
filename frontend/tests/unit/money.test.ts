import { describe, expect, it } from "vitest";
import { formatINR, percentOf, toPaise } from "@/lib/money";

describe("money helpers", () => {
  it("converts decimal INR strings to integer paise", () => {
    expect(toPaise("1234.5")).toBe(123450);
    expect(() => toPaise("1.999")).toThrow();
  });
  it("formats INR without floating point calculations", () => {
    expect(formatINR(12345678)).toBe("₹1,23,456.78");
  });
  it("rounds percentage calculations half up", () => {
    expect(percentOf(1, 5000)).toBe(1);
    expect(percentOf(1, 4999)).toBe(0);
  });
});

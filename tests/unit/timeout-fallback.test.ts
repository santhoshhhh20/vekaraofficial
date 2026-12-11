import { describe, expect, it } from "vitest";
import { withTimeoutFallback } from "@/lib/async/timeout-fallback";

describe("withTimeoutFallback", () => {
  it("returns resolved value before deadline", async () => {
    const result = await withTimeoutFallback(Promise.resolve(["ok"]), [], 200);
    expect(result).toEqual(["ok"]);
  });

  it("returns fallback when promise stalls or rejects", async () => {
    const stalled = new Promise<string[]>((resolve) => setTimeout(() => resolve(["late"]), 250));
    await expect(withTimeoutFallback(stalled, ["fallback"], 25)).resolves.toEqual(["fallback"]);
    await expect(withTimeoutFallback(Promise.reject(new Error("boom")), ["safe"], 200)).resolves.toEqual(["safe"]);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ANALYTICS_CONSENT_KEY,
  resetAnalyticsDedupeForTests,
  sanitizeAnalyticsPayload,
  track,
} from "@/lib/analytics/track";

function mockBrowser(consent: "granted" | "denied" | null) {
  const store = new Map<string, string>();
  if (consent) store.set(ANALYTICS_CONSENT_KEY, consent);
  const gtag = vi.fn();
  const clarity = vi.fn();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => store.set(key, val),
    },
    gtag,
    clarity,
    dispatchEvent: vi.fn(),
  });
  return { gtag, clarity };
}

describe("consent-gated DPDP analytics wrapper", () => {
  afterEach(() => {
    resetAnalyticsDedupeForTests();
    vi.unstubAllGlobals();
  });

  it("does not emit analytics events when consent is unset or denied", () => {
    const { gtag, clarity } = mockBrowser(null);
    expect(track("view_item", { item_id: "vekara-oxford-shirt" })).toBe(false);
    expect(gtag).not.toHaveBeenCalled();
    expect(clarity).not.toHaveBeenCalled();

    const denied = mockBrowser("denied");
    expect(track("add_to_cart", { item_id: "vekara-oxford-shirt" })).toBe(false);
    expect(denied.gtag).not.toHaveBeenCalled();
  });

  it("emits allowlisted fields once per dedupeKey and strips personal data when consented", () => {
    const { gtag, clarity } = mockBrowser("granted");
    const first = track(
      "purchase",
      {
        transaction_id: "VEK-1001",
        currency: "INR",
        value: 2499,
        email: "customer@example.com",
        phone: "+919999999999",
        full_name: "Private User",
        pincode: "642126",
      },
      { dedupeKey: "VEK-1001" },
    );
    const second = track("purchase", { transaction_id: "VEK-1001" }, { dedupeKey: "VEK-1001" });

    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith("event", "purchase", {
      transaction_id: "VEK-1001",
      currency: "INR",
      value: 2499,
    });
    expect(clarity).toHaveBeenCalledWith("event", "purchase");
  });

  it("strips email-like strings even inside allowlisted keys", () => {
    expect(
      sanitizeAnalyticsPayload({
        search_term: "user@example.com",
        item_name: "Oxford Cotton Shirt",
        phone: "+919000000000",
      }),
    ).toEqual({
      item_name: "Oxford Cotton Shirt",
    });
  });
});

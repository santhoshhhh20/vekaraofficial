import { describe, expect, it } from "vitest";
import { buildInstagramLink, buildWhatsAppLink } from "@/lib/social-links";

describe("public storefront social links", () => {
  it("builds a WhatsApp chat link from a number and adds the agreed sizing prompt", () => {
    const value = buildWhatsAppLink("+91 98765 43210");
    expect(value).toContain("https://wa.me/919876543210?");
    expect(decodeURIComponent(new URL(value!).searchParams.get("text") ?? "")).toBe("Hi Vekara, I need help with sizing or an order.");
  });
  it("URL-encodes the owner-editable WhatsApp message", () => {
    const value = buildWhatsAppLink("919206500930", undefined, "Hi Vekara, I need help with sizing or an order.");
    expect(value).toBe("https://wa.me/919206500930?text=Hi%20Vekara%2C%20I%20need%20help%20with%20sizing%20or%20an%20order.");
  });
  it("accepts a wa.me URL but rejects untrusted hosts", () => {
    expect(buildWhatsAppLink("https://wa.me/919876543210")).toContain("text=");
    expect(buildWhatsAppLink("https://example.com/919876543210")).toBeNull();
  });
  it("normalizes an Instagram handle and accepts the official profile URL", () => {
    expect(buildInstagramLink("@vekara.menswear")).toBe("https://www.instagram.com/vekara.menswear/");
    expect(buildInstagramLink("https://www.instagram.com/vekara.menswear/")).toBe("https://www.instagram.com/vekara.menswear/");
    expect(buildInstagramLink("https://instagram.com/vekara")).toBeNull();
  });
  it("keeps missing public settings unset instead of inventing accounts", () => {
    expect(buildWhatsAppLink(undefined)).toBeNull();
    expect(buildInstagramLink(null)).toBeNull();
  });
});

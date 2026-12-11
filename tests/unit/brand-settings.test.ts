import { describe, expect, it } from "vitest";
import { buildStorefrontSettings } from "@/lib/brand/storefront-settings";
import { safeExternalMapUrl, settingStringMap, telHref } from "@/lib/brand/store-details";

describe("brand storefront settings", () => {
  it("uses only the configured WhatsApp number and message", () => {
    const settings = buildStorefrontSettings({ whatsapp_number: "919206500930", whatsapp_default_message: "Hi Vekara, I need help with sizing or an order.", instagram_url: "" });
    expect(settings.whatsappUrl).toBe("https://wa.me/919206500930?text=Hi%20Vekara%2C%20I%20need%20help%20with%20sizing%20or%20an%20order.");
    expect(settings.instagramUrl).toBeNull();
  });
  it("accepts safe showroom contact destinations only", () => {
    expect(telHref("+91 92065 00930")).toBe("tel:+919206500930");
    expect(telHref("not a phone number")).toBeNull();
    expect(safeExternalMapUrl("https://www.google.com/maps/search/?api=1&query=Udumalpet")).toContain("google.com/maps");
    expect(safeExternalMapUrl("https://example.com/" )).toBeNull();
  });
  it("accepts public Supabase category image URLs but skips other hosts", () => {
    expect(settingStringMap({ shirts: "https://project.supabase.co/storage/v1/object/public/product-images/shirts.webp", invalid: "https://example.com/image.webp" })).toEqual({ shirts: "https://project.supabase.co/storage/v1/object/public/product-images/shirts.webp" });
  });
});

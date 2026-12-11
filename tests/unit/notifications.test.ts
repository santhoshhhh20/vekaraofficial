import { describe, expect, it } from "vitest";
import { getEventChannels, maySendWhatsApp, retryDelayMinutes, templateFor } from "@/modules/notifications/domain/events";

describe("notification event mapping", () => {
  it("maps customer and admin order events to approved template keys with ordered variables", () => {
    const payload = { order_number: "VK-20261202-0001", total_paise: 123450, contact: { name: "Aarav", phone: "+919999999999" } };
    expect(templateFor("order_placed", "customer")?.templateKey).toBe("order_placed");
    expect(templateFor("order_placed", "customer")?.variables(payload)).toEqual(["Aarav", "VK-20261202-0001", "₹1,234.50"]);
    expect(templateFor("order_placed", "admin")?.templateKey).toBe("admin_new_order");
    expect(getEventChannels("order_shipped", "customer")).toEqual(["whatsapp", "email"]);
    expect(getEventChannels("order_placed", "admin")).toEqual(["whatsapp", "email"]);
  });
  it("uses the requested exponential retry schedule and stops after six attempts", () => {
    expect([1, 2, 3, 4, 5, 6].map(retryDelayMinutes)).toEqual([1, 5, 15, 60, 360, null]);
  });
  it("requires explicit customer WhatsApp opt-in and treats configured admin contacts as authorized", () => {
    expect(maySendWhatsApp({ audience: "customer", optedIn: false })).toBe(false);
    expect(maySendWhatsApp({ audience: "customer", optedIn: true })).toBe(true);
    expect(maySendWhatsApp({ audience: "admin", optedIn: null })).toBe(true);
  });
});

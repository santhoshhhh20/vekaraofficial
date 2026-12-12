import { describe, expect, it } from "vitest";
import { buildStorefrontSettings } from "@/lib/brand/storefront-settings";

describe("conversion trust and compliance storefront settings", () => {
  it("parses delivery window, returns window, thresholds, COD, and analytics IDs safely", () => {
    const built = buildStorefrontSettings({
      store_estd_year: "2021",
      delivery_window_text: "2-4 days in Tamil Nadu",
      returns_window_days: 14,
      low_stock_threshold: 0,
      free_shipping_threshold_paise: { amount_paise: 199900 },
      shipping_rules: { flat_shipping_paise: 9900 },
      cod_enabled: { enabled: true },
      cod_fee_paise: { amount_paise: 4900 },
      ga_measurement_id: "g-abc12345",
      clarity_project_id: "clar9999",
      grievance_officer_name: "R. Karthik",
      grievance_officer_contact: "grievance@vekara.in",
    });

    expect(built.details.estdYear).toBe("2021");
    expect(built.deliveryWindow).toBe("2-4 days in Tamil Nadu");
    expect(built.returnsWindow).toBe(14);
    expect(built.lowStockThreshold).toBe(0);
    expect(built.freeShippingThresholdPaise).toBe(199900);
    expect(built.flatShippingPaise).toBe(9900);
    expect(built.codEnabled).toBe(true);
    expect(built.codFeePaise).toBe(4900);
    expect(built.analytics.gaId).toBe("G-ABC12345");
    expect(built.analytics.clarityId).toBe("clar9999");
    expect(built.details.grievanceOfficer.name).toBe("R. Karthik");
  });

  it("rejects malformed or script-like GA and Clarity identifiers", () => {
    const built = buildStorefrontSettings({
      ga_measurement_id: "G-123';alert(1)//",
      clarity_project_id: "<script>",
    });
    expect(built.analytics.gaId).toBeNull();
    expect(built.analytics.clarityId).toBeNull();
  });
});

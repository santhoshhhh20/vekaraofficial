import { describe, expect, it } from "vitest";
import {
  VEKARA_INSTAGRAM_PAGE_URL,
  VEKARA_RAIL_COMMUNITY_CTAS,
  VEKARA_WHATSAPP_CHANNEL_URL,
  computeMagneticOffset,
  normalizeCommunityUrl,
} from "@/lib/brand/community-links";

describe("Vekara rail community CTAs & magnetic offset helper", () => {
  it("exposes exact verified Instagram page and WhatsApp channel links", () => {
    expect(VEKARA_RAIL_COMMUNITY_CTAS).toHaveLength(2);
    expect(VEKARA_RAIL_COMMUNITY_CTAS[0]?.id).toBe("instagram");
    expect(VEKARA_RAIL_COMMUNITY_CTAS[0]?.href).toBe(
      "https://www.instagram.com/vekara_mens_multibrandshowroom?jplx=MTljYW56YnVidnFjeQ==",
    );
    expect(VEKARA_RAIL_COMMUNITY_CTAS[1]?.id).toBe("whatsapp");
    expect(VEKARA_RAIL_COMMUNITY_CTAS[1]?.href).toBe(
      "https://chat.whatsapp.com/GE0qsuLgCWcAXq4xAovGTj?s=cl&p=i&iam=2",
    );
    expect(normalizeCommunityUrl(VEKARA_INSTAGRAM_PAGE_URL)).toBe(VEKARA_INSTAGRAM_PAGE_URL);
    expect(normalizeCommunityUrl(VEKARA_WHATSAPP_CHANNEL_URL)).toBe(VEKARA_WHATSAPP_CHANNEL_URL);
    expect(normalizeCommunityUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeCommunityUrl("https://evil.example.com")).toBeNull();
  });

  it("computes bounded magnetic pointer offset symmetrically around button center", () => {
    const rect = { left: 100, top: 200, width: 200, height: 48 };
    expect(computeMagneticOffset({ clientX: 200, clientY: 224, rect, maxPullPx: 10 })).toEqual({
      x: 0,
      y: 0,
    });
    expect(computeMagneticOffset({ clientX: 300, clientY: 248, rect, maxPullPx: 10 })).toEqual({
      x: 10,
      y: 6.5,
    });
    expect(computeMagneticOffset({ clientX: 50, clientY: 150, rect, maxPullPx: 10 })).toEqual({
      x: -10,
      y: -6.5,
    });
    expect(
      computeMagneticOffset({ clientX: 200, clientY: 224, rect: { left: 0, top: 0, width: 0, height: 0 } }),
    ).toEqual({ x: 0, y: 0 });
  });
});

import { describe, expect, it } from "vitest";
import { shouldShowBannerAnnouncement } from "@/lib/brand/header-announcement";

describe("header banner announcement visibility", () => {
  it("shows on home hero and hides after scrolling past the home banner", () => {
    expect(
      shouldShowBannerAnnouncement({
        pathname: "/",
        heroBottomPx: 720,
        scrollY: 0,
        viewportHeight: 800,
      }),
    ).toBe(true);

    // Scrolled down past hero banner
    expect(
      shouldShowBannerAnnouncement({
        pathname: "/",
        heroBottomPx: 40,
        scrollY: 760,
        viewportHeight: 800,
      }),
    ).toBe(false);

    // Scrolling up while still below the hero banner remains hidden
    expect(
      shouldShowBannerAnnouncement({
        pathname: "/",
        heroBottomPx: 80,
        scrollY: 680,
        viewportHeight: 800,
      }),
    ).toBe(false);

    // Scrolled back up into the homepage hero banner re-shows the strip
    expect(
      shouldShowBannerAnnouncement({
        pathname: "/",
        heroBottomPx: 220,
        scrollY: 540,
        viewportHeight: 800,
      }),
    ).toBe(true);
  });

  it("never shows on non-home storefront routes", () => {
    for (const route of ["/shop", "/category/shirts", "/products/vekara-oxford-shirt", "/contact", "/cart"]) {
      expect(
        shouldShowBannerAnnouncement({
          pathname: route,
          heroBottomPx: 700,
          scrollY: 0,
          viewportHeight: 800,
        }),
      ).toBe(false);
    }
  });
});

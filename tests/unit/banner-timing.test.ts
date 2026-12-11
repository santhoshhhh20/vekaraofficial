import { describe, expect, it } from "vitest";
import { HERO_AUTOPLAY_INTERVAL_MS, getNextBannerIndex, getPrevBannerIndex } from "@/lib/brand/banner-timing";

describe("homepage banner slideshow timing", () => {
  it("auto-advances after 4 seconds", () => {
    expect(HERO_AUTOPLAY_INTERVAL_MS).toBe(4000);
  });

  it("wraps cleanly forward and backward across slides", () => {
    expect(getNextBannerIndex(0, 3)).toBe(1);
    expect(getNextBannerIndex(2, 3)).toBe(0);
    expect(getPrevBannerIndex(0, 3)).toBe(2);
    expect(getPrevBannerIndex(1, 3)).toBe(0);
    expect(getNextBannerIndex(0, 1)).toBe(0);
  });
});

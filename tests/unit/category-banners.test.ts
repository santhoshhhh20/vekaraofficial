import { describe, expect, it } from "vitest";
import {
  filterActiveBannerSlides,
  normalizeCategoryBannerSlug,
  partitionAdminBanners,
  type BannerSlideRecord,
} from "@/lib/brand/category-banners";

const sampleBanners: BannerSlideRecord[] = [
  {
    id: "home-1",
    title: "Homepage Hero",
    subtitle: null,
    image_desktop_url: "https://example.com/home.webp",
    image_mobile_url: null,
    cta_text: "Shop now",
    cta_url: "/shop",
    starts_at: null,
    ends_at: null,
    position: 0,
    is_active: true,
    category_slug: null,
  },
  {
    id: "shirt-1",
    title: "Shirts Slide 2",
    subtitle: "Sub",
    image_desktop_url: "https://example.com/shirt2.webp",
    image_mobile_url: null,
    cta_text: "Explore",
    cta_url: "/category/shirts",
    starts_at: null,
    ends_at: null,
    position: 1,
    is_active: true,
    category_slug: "shirts",
  },
  {
    id: "shirt-0",
    title: "Shirts Slide 1",
    subtitle: null,
    image_desktop_url: "https://example.com/shirt1.webp",
    image_mobile_url: null,
    cta_text: "Shop Shirts",
    cta_url: "/category/shirts",
    starts_at: "2026-01-01T00:00:00Z",
    ends_at: "2027-12-31T00:00:00Z",
    position: 0,
    is_active: true,
    category_slug: "shirts",
  },
  {
    id: "shirt-expired",
    title: "Expired Shirt Slide",
    subtitle: null,
    image_desktop_url: "https://example.com/expired.webp",
    image_mobile_url: null,
    cta_text: "Expired",
    cta_url: "/category/shirts",
    starts_at: null,
    ends_at: "2026-06-01T00:00:00Z",
    position: 2,
    is_active: true,
    category_slug: "shirts",
  },
  {
    id: "shirt-inactive",
    title: "Inactive Shirt Slide",
    subtitle: null,
    image_desktop_url: "https://example.com/inactive.webp",
    image_mobile_url: null,
    cta_text: "Off",
    cta_url: "/category/shirts",
    starts_at: null,
    ends_at: null,
    position: 3,
    is_active: false,
    category_slug: "shirts",
  },
];

describe("category banners pure helpers", () => {
  it("normalizes category slug aliases cleanly", () => {
    expect(normalizeCategoryBannerSlug("Shirts")).toBe("shirts");
    expect(normalizeCategoryBannerSlug("pant")).toBe("pants");
    expect(normalizeCategoryBannerSlug("")).toBe("all");
  });

  it("partitions homepage vs category banners and sorts by position", () => {
    expect(partitionAdminBanners(sampleBanners, null).map((b) => b.id)).toEqual(["home-1"]);
    expect(partitionAdminBanners(sampleBanners, "shirts").map((b) => b.id)).toEqual([
      "shirt-0",
      "shirt-1",
      "shirt-expired",
      "shirt-inactive",
    ]);
  });

  it("filters active, scheduled banners ordered by position", () => {
    const shirtRows = partitionAdminBanners(sampleBanners, "shirts");
    const active = filterActiveBannerSlides(shirtRows, "2026-12-07T12:00:00Z");
    expect(active.map((b) => b.id)).toEqual(["shirt-0", "shirt-1"]);
  });
});

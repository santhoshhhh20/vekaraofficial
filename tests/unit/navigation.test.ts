import { describe, expect, it } from "vitest";
import { PANTS_CATEGORY_SLUGS, PRIMARY_NAV_LINKS } from "@/lib/brand/navigation";

describe("storefront primary navigation config", () => {
  it("exposes Shirt, Pant, T-Shirt, and Cotton Pants linking to dedicated category routes", () => {
    expect(PRIMARY_NAV_LINKS.map((item) => item.label)).toEqual(["Shirt", "Pant", "T-Shirt", "Cotton Pants"]);
    expect(PRIMARY_NAV_LINKS.map((item) => item.href)).toEqual([
      "/category/shirts",
      "/category/pants",
      "/category/t-shirts",
      "/category/cotton-pants",
    ]);
  });

  it("includes core trouser and pant subcategories under Pants", () => {
    expect(PANTS_CATEGORY_SLUGS).toContain("cotton-pants");
    expect(PANTS_CATEGORY_SLUGS).toContain("casual-pants");
    expect(PANTS_CATEGORY_SLUGS).toContain("formal-pants");
    expect(PANTS_CATEGORY_SLUGS).toContain("linen-pants");
  });
});

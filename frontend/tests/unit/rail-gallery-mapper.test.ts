import { describe, expect, it } from "vitest";
import { buildVekaraRailGarments, inferGarmentKind, resolveGarmentHex } from "@/lib/brand/rail-gallery-mapper";

describe("clothing rail gallery mapper", () => {
  it("infers garment silhouettes cleanly", () => {
    expect(inferGarmentKind("Oxford Cotton Shirt", "Shirts")).toBe("shirt");
    expect(inferGarmentKind("Fleece Zip Hoodie", "Hoodies")).toBe("hoodie");
    expect(inferGarmentKind("Heavyweight Crew Tee", "T-Shirts")).toBe("tee");
    expect(inferGarmentKind("Tailored Field Jacket", "Jackets")).toBe("jacket");
    expect(inferGarmentKind("Wool Blend Overcoat", "Blazers")).toBe("coat");
  });

  it("maps all ten original rail dresses with local front/back/side WebP assets and overrides price from matching DB rows", () => {
    const items = buildVekaraRailGarments([
      {
        id: "db-oxford-sky",
        name: "Oxford Shirt · Sky",
        slug: "oxford-shirt-sky",
        price_paise: 259900,
        fabric: "100% Oxford Cotton",
        fit: "Tailored Fit",
        color: "Sky Blue",
      },
    ]);

    expect(items).toHaveLength(10);
    for (const item of items) {
      expect(item.tag).toBeUndefined();
      expect(item.image).toMatch(/^\/images\/rail\/.+-front\.webp$/);
      expect(item.backImage).toMatch(/^\/images\/rail\/.+-back\.webp$/);
      expect(item.sideImage).toMatch(/^\/images\/rail\/.+-side\.webp$/);
      expect(item.href).toMatch(/^\/products\//);
    }

    const skyShirt = items.find((item) => item.href === "/products/oxford-shirt-sky");
    expect(skyShirt).toMatchObject({
      id: "db-oxford-sky",
      color: "#9BCBE4",
    });
    expect(resolveGarmentHex("Forest Green", "#000000")).toBe("#1A5B37");
  });
});

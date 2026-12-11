import { describe, expect, it } from "vitest";
import {
  buildDefaultVariantSku,
  buildSafeSlug,
  formatAdminSaveError,
  pickUniqueValue,
} from "@/lib/admin/product-helpers";

describe("admin product slug, SKU, and error helpers", () => {
  it("normalizes product names cleanly and guarantees fallback slugs", () => {
    expect(buildSafeSlug("Vekara Oxford Shirt")).toBe("vekara-oxford-shirt");
    expect(buildSafeSlug("   !!!   ")).toBe("item");
    expect(buildSafeSlug("Shirt", "custom-slug-1")).toBe("custom-slug-1");
  });

  it("picks unique suffix when base slug or SKU collides", () => {
    expect(pickUniqueValue("vekara", ["vekara", "vekara-2"])).toBe("vekara-3");
    expect(buildDefaultVariantSku("vekara-2", "XL", ["VEKARA-2-XL"])).toBe("VEKARA-2-XL-2");
  });

  it("formats Postgres duplicate slug and SKU errors into readable staff copy", () => {
    const dupSlugErr = {
      code: "23505",
      details: "Key (slug)=(vekara) already exists.",
      message: 'duplicate key value violates unique constraint "products_slug_key"',
    };
    expect(formatAdminSaveError(dupSlugErr)).toMatch(/web link \(slug\) already exists/i);

    const dupSkuErr = {
      code: "23505",
      details: "Key (sku)=(SHIRT-M) already exists.",
      message: 'duplicate key value violates unique constraint "product_variants_sku_key"',
    };
    expect(formatAdminSaveError(dupSkuErr)).toMatch(/Item Code \(SKU\)/i);
  });
});

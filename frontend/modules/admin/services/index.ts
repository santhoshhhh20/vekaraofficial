import "server-only";
import * as repo from "@/modules/admin/repositories";
import { redactPersonalData } from "@/lib/security/redaction";
import { buildDefaultVariantSku } from "@/lib/admin/product-helpers";
import { unstable_cache } from "next/cache";
import { revalidateTag } from "next/cache";

type EntityTable = Parameters<typeof repo.saveAdminEntity>[0];
export async function getSiteSettingValue(key: string) { return repo.getSiteSettingValue(key); }
export async function getSiteSettingValues(keys: string[]) { return repo.getSiteSettingValues(keys); }
export async function getActiveStoreBanners() {
  return unstable_cache(() => repo.listActiveStoreBanners(), ["active-store-banners"], { tags: ["banners"], revalidate: 300 })();
}
export async function getActiveCategoryBanners(categorySlug: string) {
  const normalized = categorySlug.trim().toLowerCase() === "pant" ? "pants" : categorySlug.trim().toLowerCase() || "all";
  return unstable_cache(
    () => repo.listActiveCategoryBanners(normalized),
    ["active-category-banners", normalized],
    { tags: ["banners", `category-banners:${normalized}`], revalidate: 300 },
  )();
}
export async function listAdminEntities(table: EntityTable) { return repo.listAdminEntities(table); }
export async function getAdminOrdersSnapshot(limit = 150) {
  return repo.listAdminOrdersWithDetails(limit);
}
export async function saveAdminEntity(actorId: string, table: EntityTable, value: Record<string, unknown>, id?: string) {
  const saved = await repo.saveAdminEntity(table, value, id);
  const entityId = id ?? (typeof saved === "object" && saved !== null && "id" in saved ? String(saved.id) : null);
  await repo.addAuditLog(actorId, id ? "update" : "create", table, entityId, redactPersonalData(value) as Record<string, unknown>);
  revalidateEntityTags(table, entityId, value);
  return saved;
}

export async function createCompleteAdminProduct(
  actorId: string,
  input: {
    product: Record<string, unknown>;
    variants: Array<{ size: string; sku?: string; stock_qty: number; color?: string | null; weight_grams?: number }>;
    images: Array<{ url: string; alt_text?: string | null }>;
  },
) {
  const product = (await repo.saveAdminEntity("products", input.product)) as {
    id: string;
    slug: string;
    name: string;
    color?: string | null;
    category_id?: string;
  };
  await repo.addAuditLog(actorId, "create", "products", product.id, redactPersonalData(input.product) as Record<string, unknown>);

  const skuPrefix = product.slug.toUpperCase().replace(/[^A-Z0-9]+/g, "-").slice(0, 14) || "ITEM";
  const takenSkus = await repo.listTakenVariantSkus(skuPrefix);

  const createdVariants: unknown[] = [];
  for (const variantInput of input.variants) {
    const sku = variantInput.sku?.trim()
      ? variantInput.sku.trim().toUpperCase()
      : buildDefaultVariantSku(product.slug, variantInput.size, takenSkus);
    if (!takenSkus.includes(sku)) {
      takenSkus.push(sku);
    }
    const savedVariant = await repo.saveAdminEntity("product_variants", {
      product_id: product.id,
      sku,
      size: variantInput.size.trim(),
      color: variantInput.color ?? product.color ?? null,
      stock_qty: Math.max(0, Math.round(variantInput.stock_qty)),
      weight_grams: variantInput.weight_grams ?? 350,
      is_active: true,
    });
    createdVariants.push(savedVariant);
  }

  const createdImages: unknown[] = [];
  for (let idx = 0; idx < input.images.length; idx += 1) {
    const img = input.images[idx];
    const savedImg = await repo.saveAdminEntity("product_images", {
      product_id: product.id,
      url: img.url,
      position: idx,
      alt_text: img.alt_text ?? `${product.name} studio image ${idx + 1}`,
    });
    createdImages.push(savedImg);
  }

  revalidateEntityTags("products", product.id, input.product);
  if (product.category_id) {
    revalidateTag(`category:${product.category_id}`, "max");
  }
  return { product, variants: createdVariants, images: createdImages };
}
export async function deleteAdminEntity(actorId: string, table: EntityTable, id: string) {
  await repo.deleteAdminEntity(table, id);
  await repo.addAuditLog(actorId, "delete", table, id, {});
  revalidateEntityTags(table, id, {});
  return { id };
}
function revalidateEntityTags(table: EntityTable, entityId: string | null, value: Record<string, unknown>) {
  revalidateTag("catalog", "max");
  if (table === "site_settings") revalidateTag("store-settings", "max");
  if (table === "banners") {
    revalidateTag("banners", "max");
    if (typeof value.category_slug === "string" && value.category_slug.trim()) {
      revalidateTag(`category-banners:${value.category_slug.trim().toLowerCase()}`, "max");
    }
  }
  if ((table === "products" || table === "product_variants" || table === "product_images") && entityId) revalidateTag(`product:${table === "products" ? entityId : String(value.product_id ?? entityId)}`, "max");
  if (table === "categories" && entityId) revalidateTag(`category:${entityId}`, "max");
}
export async function logAdminAction(actorId: string, action: string, entity: string, entityId: string | null, details: Record<string, unknown> = {}) {
  await repo.addAuditLog(actorId, action, entity, entityId, redactPersonalData(details) as Record<string, unknown>);
}
export async function uploadAdminImage(actorId: string, bucket: "product-images" | "banners", path: string, content: Buffer) {
  const url = await repo.uploadAdminImage(bucket, path, content);
  await logAdminAction(actorId, "storage.upload", bucket, path, { content_type: "image/webp", size_bytes: content.byteLength });
  return { path, url, content_type: "image/webp", size_bytes: content.byteLength };
}

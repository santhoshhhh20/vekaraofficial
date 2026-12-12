import "server-only";
import { unstable_cache } from "next/cache";
import * as repository from "@/modules/catalog/repositories/catalog.repository";
import type { ProductListInput } from "@/lib/validation";
import { getCoPurchasedProductIds } from "@/modules/orders/services";
import { rankCoOccurrence } from "@/lib/recommendations/scoring";

export async function listCatalogProducts(input: ProductListInput) {
  const tags = ["catalog", input.category ? `category:${input.category}` : "catalog:all"];
  return unstable_cache(() => repository.listProducts(input), ["catalog-products", JSON.stringify(input)], { tags, revalidate: 300 })();
}
export async function getHomeNewArrivals() {
  const result = await listCatalogProducts({ limit: 20, sort: "newest" });
  return result.items.filter((product) => product.in_stock).slice(0, 20);
}
export async function getHomeCategoryShowcases() {
  const categories = await getActiveCategories();
  const featuredSubSlugs = ["shirts", "jeans", "cotton-pants"] as const;
  const featuredApparel = featuredSubSlugs
    .map((slug) => categories.find((c) => c.slug === slug))
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
  const otherParents = categories.filter((category) => category.parent_id === null && category.slug !== "apparel");

  const targets = [...featuredApparel, ...otherParents];
  const showcases = await Promise.all(
    targets.map(async (target) => {
      const children = categories.filter((c) => c.parent_id === target.id);
      if (children.length > 1) {
        const perChild = Math.max(2, Math.ceil(20 / children.length));
        const batches = await Promise.all(
          children.slice(0, 10).map((child) => listCatalogProducts({ limit: perChild as never, category: child.slug, sort: "newest" }))
        );
        const interleaved: Awaited<ReturnType<typeof listCatalogProducts>>["items"] = [];
        for (let round = 0; round < perChild && interleaved.length < 20; round += 1) {
          for (const batch of batches) {
            const item = batch.items[round];
            if (item && item.in_stock && !interleaved.some((existing) => existing.id === item.id)) {
              interleaved.push(item);
              if (interleaved.length >= 20) break;
            }
          }
        }
        return { category: target, children, items: interleaved };
      }
      const result = await listCatalogProducts({ limit: 20, category: target.slug, sort: "newest" });
      return { category: target, children, items: result.items.filter((product) => product.in_stock).slice(0, 20) };
    })
  );
  return showcases.filter((entry) => entry.items.length > 0);
}
export async function getCatalogSitemapProducts() {
  return unstable_cache(() => repository.listSitemapProducts(), ["catalog-sitemap-products"], { tags: ["catalog"], revalidate: 3600 })();
}
export const searchCatalogProducts = (term: string, limit = 24) => repository.searchProducts(term, limit);
export async function getCatalogProduct(slug: string) {
  const key = await repository.getProductCacheKeyBySlug(slug);
  if (!key) return null;
  return unstable_cache(() => repository.getProductById(key.id), ["catalog-product", key.id], {
    tags: [`product:${key.id}`, `product-slug:${slug}`, `category:${key.category_id}`, "catalog"], revalidate: 300,
  })();
}
export async function getCatalogRelatedProducts(id: string, limit = 8) {
  const key = await repository.getProductCacheKeyById(id);
  if (!key) return [];
  return unstable_cache(() => repository.getRelatedProducts(id, limit), ["catalog-related", id, String(limit)], {
    tags: [`product:${id}`, `category:${key.category_id}`, "catalog"], revalidate: 300,
  })();
}
export async function getAlsoBoughtProducts(productId: string) {
  const coOccurrences = await getCoPurchasedProductIds(productId);
  const ranked = rankCoOccurrence(productId, coOccurrences.map((row) => ({ product_id: row.product_id, order_count: Number(row.order_count) })));
  return repository.getActiveProductsWithStockByIds(ranked.map((row) => row.product_id));
}
export const getCatalogProductsByIds = (ids: string[]) => repository.getActiveProductsWithStockByIds(ids);
export const recordCatalogProductView = (userId: string, productId: string) => repository.recordProductView(userId, productId);
export const getCatalogRecentProducts = (userId: string, guestIds: string[]) => userId ? repository.getRecentProductsForUser(userId) : repository.getActiveProductsWithStockByIds(guestIds.slice(0, 8));
export async function getActiveCategories() {
  return unstable_cache(() => repository.listActiveCategories(), ["active-categories"], { tags: ["catalog"], revalidate: 3600 })();
}
export async function getHomeCategoryTiles() {
  return unstable_cache(() => repository.listHomeCategoryTiles(), ["home-category-tiles-brand-tree-v2"], { tags: ["catalog"], revalidate: 300 })();
}
export async function getActiveBrands(ids?: string[]) {
  return unstable_cache(() => repository.listActiveBrands(ids), ["active-brands", JSON.stringify(ids ?? null)], { tags: ["catalog"], revalidate: 3600 })();
}
export const getSizeRecommendationProducts = (input: Parameters<typeof repository.listProductsForSizeRecommendations>[0]) => repository.listProductsForSizeRecommendations(input);

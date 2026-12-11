import type { MetadataRoute } from "next";
import { getActiveCategories, getCatalogSitemapProducts } from "@/modules/catalog/services";
export const dynamic = "force-dynamic";
const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://vekara.in";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products] = await Promise.all([getActiveCategories(), getCatalogSitemapProducts()]);
  return [
    { url: baseUrl, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/size-finder`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/contact`, changeFrequency: "yearly", priority: 0.6 },
    ...categories.map((category) => ({ url: `${baseUrl}/category/${category.slug}`, changeFrequency: "daily" as const, priority: 0.8 })),
    ...products.map((product) => ({ url: `${baseUrl}/products/${product.slug}`, lastModified: product.updated_at, changeFrequency: "weekly" as const, priority: 0.7 })),
  ];
}

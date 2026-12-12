import "server-only";
import { createPublicSupabaseClient, createServiceSupabaseClient } from "@/lib/supabase/server-client";
import type { ProductListInput } from "@/lib/validation";
import { isCursorId, isCursorTimestamp } from "@/lib/security/cursor";
import type { Tables } from "@/lib/database.types";
import { PANTS_CATEGORY_SLUGS } from "@/lib/brand/navigation";
import { compatibleColorNames, rankRelatedProducts, type RecommendationProduct } from "@/lib/recommendations/scoring";

type ProductRow = Tables<"products">;
type Cursor = { sort: ProductListInput["sort"]; value: string | number; id: string };

async function decorateCatalogCards<T extends { id: string; brand_id: string }>(products: T[]) {
  if (!products.length) return products;
  const supabase = createPublicSupabaseClient();
  const ids = products.map((product) => product.id);
  const [{ data: images, error: imagesError }, { data: brands, error: brandsError }, { data: variants, error: variantsError }] = await Promise.all([
    supabase.from("product_images").select("product_id,url,alt_text,position").in("product_id", ids).order("position"),
    supabase.from("brands").select("id,name").in("id", [...new Set(products.map((product) => product.brand_id))]),
    supabase.from("product_variants").select("product_id,size,stock_qty,reserved_qty,is_active").in("product_id", ids).eq("is_active", true),
  ]);
  if (imagesError) throw imagesError;
  if (brandsError) throw brandsError;
  if (variantsError) throw variantsError;
  const brandNames = new Map(brands.map((brand) => [brand.id, brand.name]));
  return products.map((product) => {
    const sizes = [...new Set(variants.filter((v) => v.product_id === product.id && v.stock_qty > v.reserved_qty).map((v) => v.size))];
    return { ...product, brand_name: brandNames.get(product.brand_id), sizes, images: images.filter((image) => image.product_id === product.id).slice(0, 2) };
  });
}

function decodeCursor(token: string | undefined, sort: ProductListInput["sort"]): Cursor | null {
  if (!token) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(token, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object") return null;
    const cursor = parsed as Partial<Cursor>;
    if (cursor.sort !== sort || !isCursorId(cursor.id)) return null;
    if (sort === "newest" && isCursorTimestamp(cursor.value)) return cursor as Cursor;
    if (sort !== "newest" && typeof cursor.value === "number" && Number.isSafeInteger(cursor.value)) return cursor as Cursor;
    return null;
  } catch { return null; }
}
function encodeCursor(row: ProductRow, sort: ProductListInput["sort"]): string {
  const value = sort === "newest" ? row.created_at : row.price_paise;
  return Buffer.from(JSON.stringify({ sort, value, id: row.id })).toString("base64url");
}

export async function listProducts(input: ProductListInput) {
  const supabase = createPublicSupabaseClient();
  let query = supabase.from("products").select("*").eq("status", "active").is("deleted_at", null);
  if (input.category) {
    if (input.category === "pants" || input.category === "pant") {
      const { data: pantCategories, error: pantError } = await supabase
        .from("categories")
        .select("id")
        .in("slug", [...PANTS_CATEGORY_SLUGS])
        .eq("is_active", true);
      if (pantError) throw pantError;
      const pantIds = (pantCategories ?? []).map((cat) => cat.id);
      if (pantIds.length === 0) return { items: [], nextCursor: null };
      query = query.in("category_id", pantIds);
    } else {
      const { data: category, error } = await supabase.from("categories").select("id,parent_id").eq("slug", input.category).eq("is_active", true).maybeSingle();
      if (error) throw error;
      if (!category) return { items: [], nextCursor: null };
      if (category.parent_id === null) {
        const { data: children, error: childError } = await supabase.from("categories").select("id").eq("parent_id", category.id).eq("is_active", true);
        if (childError) throw childError;
        const categoryIds = [category.id, ...children.map((child) => child.id)];
        query = query.in("category_id", categoryIds);
      } else {
        query = query.eq("category_id", category.id);
      }
    }
  }
  if (input.brand) {
    const { data: brand, error } = await supabase.from("brands").select("id").eq("slug", input.brand).eq("is_active", true).maybeSingle();
    if (error) throw error;
    if (!brand) return { items: [], nextCursor: null };
    query = query.eq("brand_id", brand.id);
  }
  if (input.min_price_paise !== undefined) query = query.gte("price_paise", input.min_price_paise);
  if (input.max_price_paise !== undefined) query = query.lte("price_paise", input.max_price_paise);
  if (input.fabric) query = query.ilike("fabric", `%${input.fabric}%`);
  if (input.size || input.color) {
    let variants = supabase.from("product_variants").select("product_id").eq("is_active", true);
    if (input.size) variants = variants.eq("size", input.size);
    if (input.color) variants = variants.ilike("color", input.color);
    const { data, error } = await variants;
    if (error) throw error;
    const productIds = [...new Set(data.map((variant) => variant.product_id))];
    if (productIds.length === 0) return { items: [], nextCursor: null };
    query = query.in("id", productIds);
  }
  const cursor = decodeCursor(input.cursor, input.sort);
  if (input.sort === "popular" && input.cursor) throw new Error("Popular products do not accept a cursor.");
  if (input.cursor && !cursor) throw new Error("Invalid pagination cursor.");
  if (cursor) {
    if (input.sort === "newest") {
      query = query.or(`created_at.lt.${cursor.value},and(created_at.eq.${cursor.value},id.lt.${cursor.id})`);
    } else if (input.sort === "price_asc") {
      query = query.or(`price_paise.gt.${cursor.value},and(price_paise.eq.${cursor.value},id.gt.${cursor.id})`);
    } else {
      query = query.or(`price_paise.lt.${cursor.value},and(price_paise.eq.${cursor.value},id.gt.${cursor.id})`);
    }
  }
  if (input.sort === "newest" || input.sort === "popular") query = query.order("created_at", { ascending: false }).order("id", { ascending: false });
  else if (input.sort === "price_asc") query = query.order("price_paise", { ascending: true }).order("id", { ascending: true });
  else query = query.order("price_paise", { ascending: false }).order("id", { ascending: true });
  const { data, error } = await query.limit(input.sort === "popular" ? Math.max(input.limit + 1, 200) : input.limit + 1);
  if (error) throw error;
  const hasMore = input.sort !== "popular" && data.length > input.limit;
  let page = data.slice(0, input.sort === "popular" ? 200 : input.limit);
  let nextCursor: string | null = null;
  if (hasMore && page.length) nextCursor = encodeCursor(page[page.length - 1], input.sort);
  if (page.length === 0) return { items: [], nextCursor };
  const { data: variants, error: variantsError } = await supabase.from("product_variants").select("product_id,size,stock_qty,reserved_qty,is_active").in("product_id", page.map((row) => row.id)).eq("is_active", true);
  if (variantsError) throw variantsError;
  const [{ data: images, error: imagesError }, { data: brands, error: brandsError }] = await Promise.all([
    supabase.from("product_images").select("product_id,url,alt_text,position").in("product_id", page.map((row) => row.id)).order("position"),
    supabase.from("brands").select("id,name").in("id", [...new Set(page.map((row) => row.brand_id))]),
  ]);
  if (imagesError) throw imagesError;
  if (brandsError) throw brandsError;
  const inStock = new Set(variants.filter((variant) => variant.stock_qty > variant.reserved_qty).map((variant) => variant.product_id));
  const sizesByProduct = new Map<string, string[]>();
  for (const variant of variants) {
    if (variant.stock_qty > variant.reserved_qty) {
      const list = sizesByProduct.get(variant.product_id) ?? [];
      if (!list.includes(variant.size)) list.push(variant.size);
      sizesByProduct.set(variant.product_id, list);
    }
  }
  const brandNames = new Map(brands.map((brand) => [brand.id, brand.name]));
  if (input.sort === "popular") {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: views, error: viewsError } = await createServiceSupabaseClient().from("product_views").select("product_id").in("product_id", page.map((product) => product.id)).gte("viewed_at", since);
    if (viewsError) throw viewsError;
    const counts = new Map<string, number>();
    for (const view of views) counts.set(view.product_id, (counts.get(view.product_id) ?? 0) + 1);
    page = page.sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0));
  }
  return { items: page.slice(0, input.limit).map((product) => ({ ...product, in_stock: inStock.has(product.id), sizes: sizesByProduct.get(product.id) ?? [], brand_name: brandNames.get(product.brand_id), images: images.filter((image) => image.product_id === product.id).slice(0, 2) })), nextCursor };
}

export async function searchProducts(term: string, limit: number) {
  const supabase = createPublicSupabaseClient();
  const safe = term.replace(/[%,()\\]/g, " ").replace(/\s+/g, " ").trim();
  if (safe.length < 2) return [];

  const [directResult, brandResult, categoryResult, variantResult] = await Promise.all([
    supabase
      .from("products")
      .select("id")
      .eq("status", "active")
      .is("deleted_at", null)
      .or(`name.ilike.%${safe}%,description.ilike.%${safe}%,fabric.ilike.%${safe}%,color.ilike.%${safe}%`)
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase.from("brands").select("id").ilike("name", `%${safe}%`).eq("is_active", true).limit(10),
    supabase
      .from("categories")
      .select("id,parent_id")
      .or(`name.ilike.%${safe}%,slug.ilike.%${safe.replace(/\s+/g, "-")}%`)
      .eq("is_active", true)
      .limit(20),
    supabase.from("product_variants").select("product_id").or(`color.ilike.%${safe}%,sku.ilike.%${safe}%`).eq("is_active", true).limit(limit),
  ]);

  if (directResult.error) throw directResult.error;
  if (brandResult.error) throw brandResult.error;
  if (categoryResult.error) throw categoryResult.error;
  if (variantResult.error) throw variantResult.error;

  const brandIds = brandResult.data.map((b) => b.id);
  const directCategoryIds = categoryResult.data.map((c) => c.id);
  let allMatchedCategoryIds = [...directCategoryIds];
  if (directCategoryIds.length > 0) {
    const { data: childCats, error: childErr } = await supabase
      .from("categories")
      .select("id")
      .in("parent_id", directCategoryIds)
      .eq("is_active", true);
    if (childErr) throw childErr;
    allMatchedCategoryIds = [...new Set([...allMatchedCategoryIds, ...childCats.map((c) => c.id)])];
  }

  const secondaryQueries: Array<PromiseLike<{ data: Array<{ id: string }> | null; error: unknown }>> = [];
  if (brandIds.length > 0) {
    secondaryQueries.push(
      supabase
        .from("products")
        .select("id")
        .in("brand_id", brandIds)
        .eq("status", "active")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(limit),
    );
  }
  if (allMatchedCategoryIds.length > 0) {
    secondaryQueries.push(
      supabase
        .from("products")
        .select("id")
        .in("category_id", allMatchedCategoryIds)
        .eq("status", "active")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(limit),
    );
  }

  const secondaryResults = await Promise.all(secondaryQueries);
  for (const res of secondaryResults) {
    if (res.error) throw res.error;
  }

  const orderedIds: string[] = [];
  const seen = new Set<string>();
  const pushIds = (ids: string[]) => {
    for (const id of ids) {
      if (orderedIds.length >= limit) break;
      if (!seen.has(id)) {
        seen.add(id);
        orderedIds.push(id);
      }
    }
  };

  pushIds(directResult.data.map((p) => p.id));
  for (const res of secondaryResults) {
    pushIds((res.data ?? []).map((p) => p.id));
  }
  pushIds(variantResult.data.map((v) => v.product_id));

  if (orderedIds.length === 0) return [];
  return getActiveProductsWithStockByIds(orderedIds);
}

export async function getProductCacheKeyBySlug(slug: string) {
  const { data, error } = await createPublicSupabaseClient().from("products").select("id,category_id").eq("slug", slug).eq("status", "active").is("deleted_at", null).maybeSingle();
  if (error) throw error;
  return data;
}

export async function getProductCacheKeyById(productId: string) {
  const { data, error } = await createPublicSupabaseClient().from("products").select("category_id").eq("id", productId).eq("status", "active").is("deleted_at", null).maybeSingle();
  if (error) throw error;
  return data;
}

export async function getProductById(productId: string) {
  const supabase = createPublicSupabaseClient();
  const { data: product, error } = await supabase.from("products").select("*").eq("id", productId).eq("status", "active").is("deleted_at", null).maybeSingle();
  if (error) throw error;
  if (!product) return null;
  const [variantsResult, imagesResult, brandResult, categoryResult] = await Promise.all([
    supabase.from("product_variants").select("id,sku,size,color,stock_qty,reserved_qty,weight_grams,is_active").eq("product_id", product.id).eq("is_active", true).order("size"),
    supabase.from("product_images").select("id,url,position,alt_text").eq("product_id", product.id).order("position"),
    supabase.from("brands").select("name,slug").eq("id", product.brand_id).maybeSingle(),
    supabase.from("categories").select("name,slug").eq("id", product.category_id).maybeSingle(),
  ]);
  if (variantsResult.error) throw variantsResult.error;
  if (imagesResult.error) throw imagesResult.error;
  if (brandResult.error) throw brandResult.error;
  if (categoryResult.error) throw categoryResult.error;
  const variants = variantsResult.data.map((variant) => ({ ...variant, available_qty: Math.max(0, variant.stock_qty - variant.reserved_qty), in_stock: variant.stock_qty > variant.reserved_qty }));
  return { ...product, brand: brandResult.data, category: categoryResult.data, variants, images: imagesResult.data, in_stock: variants.some((variant) => variant.in_stock) };
}

export async function getProductBySlug(slug: string) {
  const key = await getProductCacheKeyBySlug(slug);
  return key ? getProductById(key.id) : null;
}

export async function getRelatedProducts(productId: string, limit: number) {
  const supabase = createPublicSupabaseClient();
  const { data: relations, error } = await supabase.from("product_relations").select("related_product_id,score")
    .eq("product_id", productId).eq("relation_type", "similar").order("score", { ascending: false }).limit(limit);
  if (error) throw error;
  if (relations.length > 0) {
    const { data, error: productsError } = await supabase.from("products").select("id,brand_id,category_id,name,slug,color,price_paise,mrp_paise,tags")
      .in("id", relations.map((row) => row.related_product_id)).eq("status", "active").is("deleted_at", null);
    if (productsError) throw productsError;
    const { data: variants, error: variantsError } = await supabase.from("product_variants").select("product_id,stock_qty,reserved_qty,is_active").in("product_id", data.map((row) => row.id)).eq("is_active", true);
    if (variantsError) throw variantsError;
    const inStock = new Set(variants.filter((variant) => variant.stock_qty > variant.reserved_qty).map((variant) => variant.product_id));
    const byId = new Map(data.map((product) => [product.id, product]));
    const related = relations.flatMap((relation) => {
      const product = byId.get(relation.related_product_id);
      return product && inStock.has(product.id) ? [{ ...product, recommendation_score: relation.score }] : [];
    });
    return decorateCatalogCards(related);
  }

  const { data: current, error: currentError } = await supabase.from("products").select("id,category_id,brand_id,price_paise,color,tags")
    .eq("id", productId).eq("status", "active").is("deleted_at", null).maybeSingle();
  if (currentError) throw currentError;
  if (!current) return [];
  const { data: category, error: categoryError } = await supabase.from("categories").select("parent_id").eq("id", current.category_id).maybeSingle();
  if (categoryError) throw categoryError;
  let siblingIds: string[] = [];
  if (category?.parent_id) {
    const siblings = await supabase.from("categories").select("id").eq("parent_id", category.parent_id).neq("id", current.category_id).eq("is_active", true);
    if (siblings.error) throw siblings.error;
    siblingIds = siblings.data.map((row) => row.id);
  }
  const alternatives = compatibleColorNames(current.color);
  const currentPrice = BigInt(current.price_paise);
  const priceFloor = Number((currentPrice * 75n) / 100n);
  const priceCeiling = Number((currentPrice * 125n + 99n) / 100n);
  const queries = [
    supabase.from("products").select("id,brand_id,category_id,name,slug,color,price_paise,mrp_paise,tags").eq("brand_id", current.brand_id).eq("status", "active").is("deleted_at", null),
    supabase.from("products").select("id,brand_id,category_id,name,slug,color,price_paise,mrp_paise,tags").eq("category_id", current.category_id).eq("status", "active").is("deleted_at", null),
    supabase.from("products").select("id,brand_id,category_id,name,slug,color,price_paise,mrp_paise,tags").gte("price_paise", priceFloor).lte("price_paise", priceCeiling).eq("status", "active").is("deleted_at", null),
    current.tags.length ? supabase.from("products").select("id,brand_id,category_id,name,slug,color,price_paise,mrp_paise,tags").overlaps("tags", current.tags).eq("status", "active").is("deleted_at", null) : Promise.resolve({ data: [], error: null }),
    alternatives.length ? supabase.from("products").select("id,brand_id,category_id,name,slug,color,price_paise,mrp_paise,tags").in("color", alternatives).eq("status", "active").is("deleted_at", null) : Promise.resolve({ data: [], error: null }),
  ];
  if (siblingIds.length) queries.push(supabase.from("products").select("id,brand_id,category_id,name,slug,color,price_paise,mrp_paise,tags").in("category_id", siblingIds).eq("status", "active").is("deleted_at", null));
  const results = await Promise.all(queries);
  for (const result of results) if (result.error) throw result.error;
  const rawCandidates = results.flatMap((result) => result.data ?? []).filter((product) => product.id !== current.id);
  const uniqueCandidates = [...new Map(rawCandidates.map((candidate) => [candidate.id, candidate])).values()];
  if (uniqueCandidates.length === 0) return [];
  const categoryIds = [...new Set(uniqueCandidates.map((product) => product.category_id))];
  const [{ data: categories, error: categoriesError }, { data: variants, error: variantsError }] = await Promise.all([
    supabase.from("categories").select("id,parent_id").in("id", categoryIds),
    supabase.from("product_variants").select("product_id,stock_qty,reserved_qty,is_active").in("product_id", uniqueCandidates.map((product) => product.id)).eq("is_active", true),
  ]);
  if (categoriesError) throw categoriesError;
  if (variantsError) throw variantsError;
  const categoryParents = new Map(categories.map((row) => [row.id, row.parent_id]));
  const inStock = new Set(variants.filter((variant) => variant.stock_qty > variant.reserved_qty).map((variant) => variant.product_id));
  const currentRecommendation: RecommendationProduct = { ...current, category_parent_id: category?.parent_id ?? null, in_stock: true };
  const scored = rankRelatedProducts(currentRecommendation, uniqueCandidates.map((candidate) => ({ ...candidate, category_parent_id: categoryParents.get(candidate.category_id) ?? null, in_stock: inStock.has(candidate.id) })), limit);
  return decorateCatalogCards(scored);
}

export async function listActiveCategories() {
  const { data, error } = await createPublicSupabaseClient().from("categories").select("id,name,slug,parent_id,sort_order").eq("is_active", true).order("sort_order").order("name");
  if (error) throw error;
  return data;
}

export async function listHomeCategoryTiles() {
  const supabase = createPublicSupabaseClient();
  const { data: categories, error: categoryError } = await supabase.from("categories")
    .select("id,name,slug,parent_id,sort_order").eq("is_active", true).order("sort_order").order("name");
  if (categoryError) throw categoryError;
  if (!categories.length) return [];
  const categoryIdsByCategory = new Map(categories.map((category) => [category.id, [category.id, ...categories.filter((child) => child.parent_id === category.id).map((child) => child.id)]]));
  const allIds = [...new Set([...categoryIdsByCategory.values()].flat())];
  const { data: products, error: productError } = await supabase.from("products")
    .select("id,category_id,created_at").in("category_id", allIds).eq("status", "active").is("deleted_at", null)
    .order("created_at", { ascending: false }).limit(5000);
  if (productError) throw productError;
  return categories.map((root) => {
    const ids = new Set(categoryIdsByCategory.get(root.id) ?? [root.id]);
    const categoryProducts = products.filter((product) => ids.has(product.category_id));
    return { ...root, product_count: categoryProducts.length, image_url: null as string | null, image_alt: root.name };
  });
}

export async function listSitemapProducts() {
  const { data, error } = await createPublicSupabaseClient().from("products").select("slug,updated_at").eq("status", "active").is("deleted_at", null).order("updated_at", { ascending: false }).limit(10000);
  if (error) throw error;
  return data;
}

export async function listActiveBrands(brandIds?: string[]) {
  if (brandIds?.length === 0) return [];
  let query = createPublicSupabaseClient().from("brands").select("id,name,slug").eq("is_active", true).order("name");
  if (brandIds) query = query.in("id", brandIds);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function listProductsForSizeRecommendations(input: { categoryId: string; sizesByBrand: Record<string, string>; brandId?: string; minPricePaise?: number; maxPricePaise?: number; color?: string }) {
  const supabase = createPublicSupabaseClient();
  let productsQuery = supabase.from("products").select("id,brand_id,name,slug,color,price_paise,mrp_paise").eq("category_id", input.categoryId).eq("status", "active").is("deleted_at", null);
  if (input.brandId) productsQuery = productsQuery.eq("brand_id", input.brandId);
  if (input.minPricePaise !== undefined) productsQuery = productsQuery.gte("price_paise", input.minPricePaise);
  if (input.maxPricePaise !== undefined) productsQuery = productsQuery.lte("price_paise", input.maxPricePaise);
  if (input.color) productsQuery = productsQuery.ilike("color", `%${input.color}%`);
  const { data: products, error } = await productsQuery.order("price_paise").limit(200);
  if (error) throw error;
  if (products.length === 0) return [];
  const sizes = [...new Set(Object.values(input.sizesByBrand))];
  if (sizes.length === 0) return [];
  const { data: variants, error: variantsError } = await supabase.from("product_variants").select("id,product_id,sku,size,color,stock_qty,reserved_qty")
    .in("product_id", products.map((product) => product.id)).in("size", sizes).eq("is_active", true);
  if (variantsError) throw variantsError;
  const productById = new Map(products.map((product) => [product.id, product]));
  return variants.flatMap((variant) => {
    const product = productById.get(variant.product_id);
    if (!product || input.sizesByBrand[product.brand_id] !== variant.size || variant.stock_qty <= variant.reserved_qty) return [];
    if (input.color && !`${product.color ?? ""} ${variant.color ?? ""}`.toLowerCase().includes(input.color.toLowerCase())) return [];
    return [{ ...product, variant_id: variant.id, sku: variant.sku, size: variant.size, variant_color: variant.color, available_qty: variant.stock_qty - variant.reserved_qty }];
  });
}

export async function getActiveProductsWithStockByIds(ids: string[]) {
  if (ids.length === 0) return [];
  const supabase = createPublicSupabaseClient();
  const { data: products, error } = await supabase.from("products").select("id,brand_id,category_id,name,slug,color,price_paise,mrp_paise,tags")
    .in("id", ids).eq("status", "active").is("deleted_at", null);
  if (error) throw error;
  if (products.length === 0) return [];
  const { data: variants, error: variantsError } = await supabase.from("product_variants").select("id,product_id,size,color,stock_qty,reserved_qty")
    .in("product_id", products.map((product) => product.id)).eq("is_active", true);
  if (variantsError) throw variantsError;
  const byProduct = new Map(products.map((product) => [product.id, product]));
  const firstInStockVariant = new Map<string, typeof variants[number]>();
  for (const variant of variants) if (variant.stock_qty > variant.reserved_qty && !firstInStockVariant.has(variant.product_id)) firstInStockVariant.set(variant.product_id, variant);
  const selected = ids.flatMap((id) => {
    const product = byProduct.get(id); const variant = firstInStockVariant.get(id);
    return product && variant ? [{ ...product, variant_id: variant.id, size: variant.size, variant_color: variant.color, available_qty: variant.stock_qty - variant.reserved_qty }] : [];
  });
  return decorateCatalogCards(selected);
}

export async function recordProductView(userId: string, productId: string) {
  const { error } = await createServiceSupabaseClient().from("product_views").insert({ user_id: userId, product_id: productId, viewed_at: new Date().toISOString() });
  if (error) throw error;
}

export async function getRecentProductsForUser(userId: string) {
  const { data: views, error } = await createServiceSupabaseClient().from("product_views").select("product_id,viewed_at")
    .eq("user_id", userId).order("viewed_at", { ascending: false }).limit(100);
  if (error) throw error;
  const ids = [...new Set(views.map((view) => view.product_id))].slice(0, 8);
  return getActiveProductsWithStockByIds(ids);
}

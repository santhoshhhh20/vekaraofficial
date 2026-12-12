import "server-only";
import { ApiException } from "@/lib/api";
import { createServiceSupabaseClient } from "@/lib/supabase/server-client";

const service = () => createServiceSupabaseClient();

export async function listWishlistProductIds(userId: string): Promise<string[]> {
  const { data, error } = await service()
    .from("wishlist_items")
    .select("product_id, products!inner(id,status,deleted_at)")
    .eq("user_id", userId)
    .eq("products.status", "active")
    .is("products.deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => row.product_id);
}

export async function addWishlistItem(userId: string, productId: string): Promise<string[]> {
  const supabase = service();
  const { data: product, error: prodError } = await supabase
    .from("products")
    .select("id")
    .eq("id", productId)
    .eq("status", "active")
    .is("deleted_at", null)
    .maybeSingle();
  if (prodError) throw prodError;
  if (!product) throw new ApiException("NOT_FOUND", "Product not found.", 404);

  const { error } = await supabase
    .from("wishlist_items")
    .upsert({ user_id: userId, product_id: productId }, { onConflict: "user_id,product_id", ignoreDuplicates: true });
  if (error) throw error;
  return listWishlistProductIds(userId);
}

export async function removeWishlistItem(userId: string, productId: string): Promise<string[]> {
  const { error } = await service()
    .from("wishlist_items")
    .delete()
    .eq("user_id", userId)
    .eq("product_id", productId);
  if (error) throw error;
  return listWishlistProductIds(userId);
}

export async function mergeWishlistItems(userId: string, productIds: string[]): Promise<string[]> {
  const uniqueIds = [...new Set(productIds)];
  if (!uniqueIds.length) return listWishlistProductIds(userId);

  const supabase = service();
  const { data: validProducts, error: validError } = await supabase
    .from("products")
    .select("id")
    .in("id", uniqueIds)
    .eq("status", "active")
    .is("deleted_at", null);
  if (validError) throw validError;

  const rows = (validProducts ?? []).map((product) => ({
    user_id: userId,
    product_id: product.id,
  }));
  if (rows.length) {
    const { error } = await supabase
      .from("wishlist_items")
      .upsert(rows, { onConflict: "user_id,product_id", ignoreDuplicates: true });
    if (error) throw error;
  }
  return listWishlistProductIds(userId);
}

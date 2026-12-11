import "server-only";
import { createServiceSupabaseClient } from "@/lib/supabase/server-client";
import type { Tables } from "@/lib/database.types";
const service = () => createServiceSupabaseClient();
export async function findOrCreateCart(userId: string | null, sessionId: string | null) {
  if (!userId && !sessionId) throw new Error("Cart owner is missing.");
  const supabase = service();
  const read = () => {
    let query = supabase.from("carts").select("id").eq("status", "active");
    query = userId ? query.eq("user_id", userId) : query.is("user_id", null).eq("session_id", sessionId!);
    return query.maybeSingle();
  };
  const existing = await read();
  if (existing.error) throw existing.error;
  if (existing.data) return existing.data.id;
  const inserted = await supabase.from("carts").insert(userId ? { user_id: userId, status: "active" } : { session_id: sessionId, status: "active" }).select("id").single();
  if (inserted.error?.code === "23505") {
    const retry = await read();
    if (retry.error) throw retry.error;
    if (retry.data) return retry.data.id;
  }
  if (inserted.error) throw inserted.error;
  return inserted.data.id;
}
export async function readCart(cartId: string) {
  const supabase = service();
  const { data: cart, error: cartError } = await supabase.from("carts").select("id,status,created_at,updated_at").eq("id", cartId).maybeSingle();
  if (cartError) throw cartError;
  if (!cart) return null;
  const { data: items, error } = await supabase.from("cart_items").select("id,variant_id,quantity").eq("cart_id", cartId).order("created_at");
  if (error) throw error;
  if (items.length === 0) return { ...cart, items: [], subtotal_paise: 0 };
  const variantIds = items.map((item) => item.variant_id);
  const { data: variants, error: variantsError } = await supabase.from("product_variants").select("id,product_id,sku,size,color,stock_qty,reserved_qty,is_active").in("id", variantIds);
  if (variantsError) throw variantsError;
  const productIds = [...new Set(variants.map((variant) => variant.product_id))];
  const { data: products, error: productsError } = await supabase.from("products").select("id,name,slug,price_paise,mrp_paise,gst_rate,status,deleted_at").in("id", productIds);
  if (productsError) throw productsError;
  const variantsById = new Map(variants.map((variant) => [variant.id, variant]));
  const productsById = new Map(products.map((product) => [product.id, product]));
  const lines = items.flatMap((item) => {
    const variant = variantsById.get(item.variant_id);
    const product = variant ? productsById.get(variant.product_id) : undefined;
    if (!variant || !product) return [];
    const availableQty = Math.max(0, variant.stock_qty - variant.reserved_qty);
    return [{ ...item, variant, product, available_qty: availableQty, in_stock: variant.is_active && product.status === "active" && !product.deleted_at && availableQty >= item.quantity, line_total_paise: Number(BigInt(product.price_paise) * BigInt(item.quantity)) }];
  });
  const subtotal = lines.reduce((value, line) => value + BigInt(line.line_total_paise), 0n);
  if (subtotal > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Cart subtotal is too large.");
  return { ...cart, items: lines, subtotal_paise: Number(subtotal) };
}
export async function readActiveUserCart(userId: string) {
  const { data, error } = await service().from("carts").select("id").eq("user_id", userId).eq("status", "active").maybeSingle();
  if (error) throw error;
  return data ? readCart(data.id) : null;
}
export async function setCartItem(cartId: string, variantId: string, quantity: number) {
  const { data, error } = await service().rpc("set_cart_item_quantity", { p_cart_id: cartId, p_variant_id: variantId, p_quantity: quantity });
  if (error) throw error;
  return data;
}
export async function mergeGuestCart(sessionId: string, userId: string) {
  const { data, error } = await service().rpc("merge_guest_cart", { p_session_id: sessionId, p_user_id: userId });
  if (error) throw error;
  return data;
}
export async function clearCartForOwner(userId: string | null, sessionId: string | null) {
  if (!userId && !sessionId) return;
  const supabase = service();
  let query = supabase.from("carts").select("id").eq("status", "active");
  query = userId ? query.eq("user_id", userId) : query.is("user_id", null).eq("session_id", sessionId!);
  const { data: cart, error: readError } = await query.maybeSingle();
  if (readError) throw readError;
  if (!cart) return;
  const { error: deleteError } = await supabase.from("cart_items").delete().eq("cart_id", cart.id);
  if (deleteError) throw deleteError;
}
export type CartRow = Tables<"carts">;

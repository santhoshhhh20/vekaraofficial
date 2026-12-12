import "server-only";
import { createPublicSupabaseClient, createServiceSupabaseClient } from "@/lib/supabase/server-client";

export async function listPublishedProductReviews(productId: string) {
  const { data, error } = await createPublicSupabaseClient()
    .from("product_reviews")
    .select("id,product_id,reviewer_name,rating,title,body,is_verified_purchase,created_at")
    .eq("product_id", productId)
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  return data;
}

export async function hasCustomerPurchasedProduct(userId: string, productId: string) {
  const { data, error } = await createServiceSupabaseClient()
    .from("order_items")
    .select("order_id, orders!inner(user_id, payment_status)")
    .eq("product_id", productId)
    .eq("orders.user_id", userId)
    .eq("orders.payment_status", "paid")
    .limit(1);
  if (error) return false;
  return Array.isArray(data) && data.length > 0;
}

export async function insertProductReview(input: {
  product_id: string;
  user_id: string | null;
  reviewer_name: string;
  rating: number;
  title: string | null;
  body: string;
  is_verified_purchase: boolean;
}) {
  const { data, error } = await createServiceSupabaseClient()
    .from("product_reviews")
    .insert({ ...input, is_published: true })
    .select("id,product_id,reviewer_name,rating,title,body,is_verified_purchase,created_at")
    .single();
  if (error) throw error;
  return data;
}

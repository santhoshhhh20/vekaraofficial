import "server-only";
import { createServiceSupabaseClient } from "@/lib/supabase/server-client";
import type { Json } from "@/lib/database.types";
const db = () => createServiceSupabaseClient();
export async function getSavedAddress(userId: string, addressId: string) {
  const { data, error } = await db().from("addresses").select("*").eq("id", addressId).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data;
}
export async function getWhatsappConsent(userId: string) {
  const { data, error } = await db().from("profiles").select("phone,phone_verified,whatsapp_opt_in").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data;
}
export async function getVerifiedEmail(userId: string) {
  const { data, error } = await db().from("profiles").select("email,email_verified").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data;
}
export async function getVerifiedPhone(userId: string) {
  const { data, error } = await db().from("profiles").select("phone,phone_verified").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data;
}
export async function getSetting(key: string) {
  const { data, error } = await db().from("site_settings").select("value").eq("key", key).maybeSingle();
  if (error) throw error;
  return data?.value ?? null;
}
export async function getCouponByCode(code: string) {
  const { data, error } = await db().from("coupons").select("id,code,type,value,min_order_paise,max_uses,used_count,expires_at,is_active").eq("code", code).maybeSingle();
  if (error) throw error;
  return data;
}
export async function createCheckoutOrder(input: {
  userId: string | null; ownerKey: string; idempotencyKey: string; requestHash: string;
  addressSnapshot: Json; contactSnapshot: Json; items: Json; subtotalPaise: number;
  discountPaise: number; shippingPaise: number; taxPaise: number; totalPaise: number; couponId: string | null;
}) {
  const { data, error } = await db().rpc("create_checkout_order", {
    p_user_id: input.userId, p_owner_key: input.ownerKey, p_idempotency_key: input.idempotencyKey,
    p_request_hash: input.requestHash, p_address_snapshot: input.addressSnapshot, p_contact_snapshot: input.contactSnapshot,
    p_items: input.items, p_subtotal_paise: input.subtotalPaise, p_discount_paise: input.discountPaise,
    p_shipping_paise: input.shippingPaise, p_tax_paise: input.taxPaise, p_total_paise: input.totalPaise,
    p_coupon_id: input.couponId,
  });
  if (error) throw error;
  return data;
}
export async function getOrderById(id: string) {
  const { data, error } = await db().from("orders").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}
export async function getPaymentForOrder(orderId: string) {
  const { data, error } = await db().from("payments").select("id,cashfree_order_id,cashfree_payment_session_id,status").eq("order_id", orderId).maybeSingle();
  if (error) throw error;
  return data;
}
export async function saveCashfreeSession(input: { orderId: string; cashfreeOrderId: string; sessionId: string; amountPaise: number }) {
  const { data, error } = await db().from("payments").upsert({
    order_id: input.orderId, cashfree_order_id: input.cashfreeOrderId, cashfree_payment_session_id: input.sessionId,
    amount_paise: input.amountPaise, status: "pending",
  }, { onConflict: "cashfree_order_id" }).select("id,status").single();
  if (error) throw error;
  return data;
}

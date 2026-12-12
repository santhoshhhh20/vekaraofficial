import "server-only";
import "server-only";
import { createServiceSupabaseClient } from "@/lib/supabase/server-client";
import type { OrderStatus } from "@/modules/orders/domain/state-machine";
const db = () => createServiceSupabaseClient();
export async function listCustomerOrders(userId: string, limit: number, cursor?: { createdAt: string; id: string }) {
  let query = db().from("orders").select("id,order_number,status,payment_status,total_paise,created_at").eq("user_id", userId);
  if (cursor) query = query.or(`created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`);
  const { data, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(limit + 1);
  if (error) throw error;
  const hasMore = data.length > limit;
  const items = data.slice(0, limit);
  const last = items[items.length - 1];
  return { items, nextCursor: hasMore && last ? Buffer.from(JSON.stringify({ createdAt: last.created_at, id: last.id })).toString("base64url") : null };
}
export async function getCustomerOrder(userId: string, orderId: string) {
  const { data: order, error } = await db().from("orders").select("*").eq("id", orderId).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (!order) return null;
  const [items, history, shipments] = await Promise.all([
    db().from("order_items").select("*").eq("order_id", orderId).order("created_at"),
    db().from("order_status_history").select("id,from_status,to_status,note,created_at").eq("order_id", orderId).order("created_at"),
    db().from("shipments").select("courier,awb,tracking_url,shipped_at,out_for_delivery_at,delivered_at,status").eq("order_id", orderId).order("created_at", { ascending: false }),
  ]);
  if (items.error) throw items.error; if (history.error) throw history.error; if (shipments.error) throw shipments.error;
  return { ...order, items: items.data, status_history: history.data, shipments: shipments.data };
}
export async function getOrderForAdmin(orderId: string) {
  const { data, error } = await db().from("orders").select("*").eq("id", orderId).maybeSingle();
  if (error) throw error;
  return data;
}
export async function getOrderSummaryByNumber(orderNumber: string) {
  const { data, error } = await db().from("orders").select("id,order_number,status,total_paise").eq("order_number", orderNumber).maybeSingle();
  if (error) throw error;
  return data;
}
export async function getOrderForGuestTracking(orderNumber: string) {
  const { data: order, error } = await db()
    .from("orders")
    .select("id,user_id,order_number,status,payment_status,total_paise,subtotal_paise,discount_paise,shipping_paise,tax_paise,contact_snapshot,created_at")
    .eq("order_number", orderNumber)
    .maybeSingle();
  if (error) throw error;
  if (!order) return null;
  const [items, history, shipments] = await Promise.all([
    db().from("order_items").select("id,product_name,sku,size,color,quantity,price_paise").eq("order_id", order.id).order("created_at"),
    db().from("order_status_history").select("id,from_status,to_status,note,created_at").eq("order_id", order.id).order("created_at"),
    db().from("shipments").select("courier,awb,tracking_url,shipped_at,out_for_delivery_at,delivered_at,status").eq("order_id", order.id).order("created_at", { ascending: false }),
  ]);
  if (items.error) throw items.error;
  if (history.error) throw history.error;
  if (shipments.error) throw shipments.error;
  return { ...order, items: items.data, status_history: history.data, shipments: shipments.data };
}
export async function exportCustomerOrders(userId: string) {
  const { data: orders, error } = await db().from("orders").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  if (error) throw error;
  if (orders.length === 0) return [];
  const orderIds = orders.map((order) => order.id);
  const [items, history, shipments] = await Promise.all([
    db().from("order_items").select("*").in("order_id", orderIds),
    db().from("order_status_history").select("*").in("order_id", orderIds),
    db().from("shipments").select("*").in("order_id", orderIds),
  ]);
  if (items.error) throw items.error; if (history.error) throw history.error; if (shipments.error) throw shipments.error;
  return orders.map((order) => ({ ...order, items: items.data.filter((item) => item.order_id === order.id), status_history: history.data.filter((entry) => entry.order_id === order.id), shipments: shipments.data.filter((shipment) => shipment.order_id === order.id) }));
}
export async function transitionOrder(orderId: string, toStatus: OrderStatus, note: string | null, actorId: string | null) {
  const { data, error } = await db().rpc("transition_order", { p_order_id: orderId, p_to_status: toStatus, p_note: note, p_actor_id: actorId });
  if (error) throw error;
  return data;
}
export async function createShipment(orderId: string, courier: string, awb: string, trackingUrl: string, actorId: string) {
  const { data, error } = await db().rpc("create_order_shipment", { p_order_id: orderId, p_courier: courier, p_awb: awb, p_tracking_url: trackingUrl, p_actor_id: actorId });
  if (error) throw error;
  return data;
}
export async function getOrderSheetSynced(orderId: string) {
  const { data, error } = await db().from("orders").select("sheet_synced_at").eq("id", orderId).maybeSingle();
  if (error) throw error;
  return Boolean(data?.sheet_synced_at);
}
export async function setOrderSheetSynced(orderId: string) {
  const { error } = await db().from("orders").update({ sheet_synced_at: new Date().toISOString() }).eq("id", orderId);
  if (error) throw error;
}
export async function getProductCoOccurrence(productId: string, since: string) {
  const { data, error } = await db().rpc("product_co_occurrence", { p_product_id: productId, p_since: since, p_limit: 6 });
  if (error) throw error;
  return data;
}

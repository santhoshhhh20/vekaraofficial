import "server-only";
import https from "node:https";
import { createPublicSupabaseClient, createServiceSupabaseClient } from "@/lib/supabase/server-client";
import { env } from "@/lib/env";
import { buildSafeSlug, pickUniqueValue } from "@/lib/admin/product-helpers";
import { filterActiveBannerSlides, normalizeCategoryBannerSlug } from "@/lib/brand/category-banners";
import type { Json } from "@/lib/database.types";

type EntityTable = "products" | "product_variants" | "product_images" | "brands" | "categories" | "banners" | "coupons" | "size_charts" | "size_chart_rows" | "site_settings";
type DbResult = { data: unknown; error: Error | null };
type SelectQuery = PromiseLike<DbResult> & { single(): Promise<DbResult>; order(column: string, options?: { ascending?: boolean }): SelectQuery; limit(count: number): SelectQuery };
type AdminTableQuery = {
  select(columns?: string): SelectQuery;
  upsert(values: Record<string, unknown>, options?: { onConflict?: string }): { select(columns?: string): { single(): Promise<DbResult> } };
  update(values: Record<string, unknown>): { eq(column: string, value: string): { select(columns?: string): { single(): Promise<DbResult> } } };
  delete(): { eq(column: string, value: string): Promise<DbResult> };
};
const query = (table: EntityTable) => createServiceSupabaseClient().from(table) as unknown as AdminTableQuery;

export async function getSiteSettingValue(key: string): Promise<unknown> {
  // Storefront layout treats this as optional; a public client cannot read the admin-only setting.
  // Avoid making the entire customer storefront fail when only public Supabase credentials exist.
  if (!process.env.SUPABASE_SECRET_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY) return undefined;
  const { data, error } = await createServiceSupabaseClient().from("site_settings").select("value").eq("key", key).maybeSingle();
  if (error) throw error;
  return data?.value;
}

export async function getSiteSettingValues(keys: string[]): Promise<Record<string, unknown>> {
  if (!process.env.SUPABASE_SECRET_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY) return {};
  const { data, error } = await createServiceSupabaseClient().from("site_settings").select("key,value").in("key", keys);
  if (error) throw error;
  return Object.fromEntries(data.map((row) => [row.key, row.value]));
}

export async function listActiveStoreBanners() {
  const now = new Date().toISOString();
  const { data, error } = await createPublicSupabaseClient()
    .from("banners")
    .select("id,title,subtitle,image_desktop_url,image_mobile_url,cta_text,cta_url,starts_at,ends_at,position,category_slug")
    .is("category_slug", null)
    .eq("is_active", true)
    .order("position")
    .limit(20);
  if (error) throw error;
  return filterActiveBannerSlides(data, now, 4);
}

export async function listActiveCategoryBanners(categorySlug: string) {
  const now = new Date().toISOString();
  const normalized = normalizeCategoryBannerSlug(categorySlug);
  const { data, error } = await createPublicSupabaseClient()
    .from("banners")
    .select("id,title,subtitle,image_desktop_url,image_mobile_url,cta_text,cta_url,starts_at,ends_at,position,category_slug")
    .eq("category_slug", normalized)
    .eq("is_active", true)
    .order("position")
    .limit(10);
  if (error) throw error;
  return filterActiveBannerSlides(data, now, 1);
}

export async function listAdminEntities(table: EntityTable) {
  const key = table === "site_settings" ? "key" : "created_at";
  const ascending = table !== "products";
  if (table === "products" || table === "product_variants" || table === "product_images") {
    const db = createServiceSupabaseClient();
    const allRows: unknown[] = [];
    const pageSize = 1000;
    for (let from = 0; from < 10000; from += pageSize) {
      const { data, error } = await db
        .from(table)
        .select("*")
        .order(key, { ascending })
        .range(from, from + pageSize - 1);
      if (error) throw error;
      if (!data || data.length === 0) break;
      allRows.push(...data);
      if (data.length < pageSize) break;
    }
    return allRows;
  }
  const { data, error } = await query(table).select("*").order(key, { ascending }).limit(1000);
  if (error) throw error;
  return data;
}

export async function listAdminOrdersWithDetails(limit = 150) {
  const db = createServiceSupabaseClient();
  const { data: orders, error } = await db
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  if (!orders.length) {
    return { orders: [], items: [], payments: [], refunds: [], shipments: [], history: [] };
  }
  const orderIds = orders.map((order) => order.id);
  const [items, payments, refunds, shipments, history] = await Promise.all([
    db.from("order_items").select("*").in("order_id", orderIds).order("created_at"),
    db.from("payments").select("*").in("order_id", orderIds).order("created_at", { ascending: false }),
    db.from("refunds").select("*").in("order_id", orderIds).order("created_at", { ascending: false }),
    db.from("shipments").select("*").in("order_id", orderIds).order("created_at", { ascending: false }),
    db.from("order_status_history").select("*").in("order_id", orderIds).order("created_at"),
  ]);
  if (items.error) throw items.error;
  if (payments.error) throw payments.error;
  if (refunds.error) throw refunds.error;
  if (shipments.error) throw shipments.error;
  if (history.error) throw history.error;
  return {
    orders,
    items: items.data,
    payments: payments.data,
    refunds: refunds.data,
    shipments: shipments.data,
    history: history.data,
  };
}

async function resolveUniqueEntitySlug(table: "products" | "brands" | "categories", rawSlug: string): Promise<string> {
  const base = buildSafeSlug(rawSlug, rawSlug);
  const { data, error } = await createServiceSupabaseClient()
    .from(table)
    .select("slug")
    .ilike("slug", `${base}%`)
    .limit(500);
  if (error) throw error;
  return pickUniqueValue(base, (data ?? []).map((row) => row.slug));
}

export async function listTakenVariantSkus(prefix: string): Promise<string[]> {
  const cleanPrefix = prefix.trim().toUpperCase();
  if (!cleanPrefix) return [];
  const { data, error } = await createServiceSupabaseClient()
    .from("product_variants")
    .select("sku")
    .ilike("sku", `${cleanPrefix}%`)
    .limit(500);
  if (error) throw error;
  return (data ?? []).map((row) => row.sku);
}

export async function saveAdminEntity(table: EntityTable, value: Record<string, unknown>, id?: string) {
  const fields = { ...value };
  delete fields.id;
  if (!id && (table === "products" || table === "brands" || table === "categories") && typeof fields.slug === "string") {
    fields.slug = await resolveUniqueEntitySlug(table, fields.slug);
  }
  const result = id
    ? await query(table).update(fields).eq("id", id).select("*").single()
    : await query(table).upsert(fields, table === "site_settings" ? { onConflict: "key" } : undefined).select("*").single();
  if (result.error) throw result.error;
  return result.data;
}

export async function deleteAdminEntity(table: EntityTable, id: string) {
  if (table === "products") {
    const result = await createServiceSupabaseClient().from("products").update({ deleted_at: new Date().toISOString(), status: "archived" }).eq("id", id);
    if (result.error) throw result.error;
    return;
  }
  const result = await query(table).delete().eq(table === "site_settings" ? "key" : "id", id);
  if (result.error) throw result.error;
}

export async function addAuditLog(actorId: string, action: string, entity: string, entityId: string | null, diff: Record<string, unknown>) {
  const { error } = await createServiceSupabaseClient().from("audit_logs").insert({ actor_id: actorId, action, entity, entity_id: entityId, diff: diff as Json });
  if (error) throw error;
}

export async function uploadAdminImage(bucket: "product-images" | "banners", path: string, content: Buffer) {
  const serviceKey = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) throw new Error("Missing Supabase service credentials for upload.");
  const targetUrl = new URL(`/storage/v1/object/${bucket}/${path}`, env.SUPABASE_URL);

  await new Promise<void>((resolve, reject) => {
    const req = https.request(
      targetUrl,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey,
          "Content-Type": "image/webp",
          "Cache-Control": "public, max-age=31536000",
          "Content-Length": String(content.byteLength),
          Connection: "close",
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            resolve();
          } else {
            reject(new Error(`Storage upload failed (${res.statusCode}): ${Buffer.concat(chunks).toString("utf8")}`));
          }
        });
      },
    );
    req.on("error", reject);
    req.write(content);
    req.end();
  });

  return createServiceSupabaseClient().storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

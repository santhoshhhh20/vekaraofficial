"use server";

import { z } from "zod";
import { ApiException } from "@/lib/api";
import { uuidSchema, slugSchema } from "@/lib/validation";
import { requireAdminContext, requireAdminIdentityContext } from "@/modules/users/services/user.service";
import { createCompleteAdminProduct, listAdminEntities, getAdminOrdersSnapshot, logAdminAction, saveAdminEntity, deleteAdminEntity } from "@/modules/admin/services";
import { computeAdminRevenueMetrics } from "@/lib/admin/metrics";
import { buildSafeSlug, formatAdminSaveError } from "@/lib/admin/product-helpers";
import { updateOrderStatus, addShipment } from "@/modules/orders/services/orders.service";
import { createRefundForOrder } from "@/modules/payments/services/payments.service";
import { revalidatePath, revalidateTag } from "next/cache";

const entitySchemas = {
  products: z.object({ id: uuidSchema.optional(), brand_id: uuidSchema, category_id: uuidSchema, name: z.string().trim().min(1).max(200), slug: slugSchema, description: z.string().nullable().optional(), fabric: z.string().nullable().optional(), fit: z.string().nullable().optional(), color: z.string().nullable().optional(), mrp_paise: z.number().int().nonnegative().safe(), price_paise: z.number().int().nonnegative().safe(), gst_rate: z.number().min(0).max(100), status: z.enum(["draft","active","archived"]).default("draft"), tags: z.array(z.string().max(40)).default([]) }),
  product_variants: z.object({ id: uuidSchema.optional(), product_id: uuidSchema, sku: z.string().trim().min(1).max(100), size: z.string().trim().min(1).max(32), color: z.string().max(64).nullable().optional(), stock_qty: z.number().int().nonnegative().max(100000), weight_grams: z.number().int().nonnegative().default(0), is_active: z.boolean().default(true) }),
  product_images: z.object({ id: uuidSchema.optional(), product_id: uuidSchema, url: z.string().url(), position: z.number().int().nonnegative(), alt_text: z.string().max(200).nullable().optional() }),
  brands: z.object({ id: uuidSchema.optional(), name: z.string().trim().min(1).max(120), slug: slugSchema, logo_url: z.string().url().nullable().optional(), is_active: z.boolean().default(true) }),
  categories: z.object({ id: uuidSchema.optional(), name: z.string().trim().min(1).max(120), slug: slugSchema, parent_id: uuidSchema.nullable().optional(), sort_order: z.number().int().default(0), is_active: z.boolean().default(true) }),
  banners: z.object({ id: uuidSchema.optional(), category_slug: slugSchema.nullable().optional(), title: z.string().trim().min(1).max(160), subtitle: z.string().max(250).nullable().optional(), image_desktop_url: z.string().url(), image_mobile_url: z.string().url().nullable().optional(), cta_text: z.string().trim().min(1).max(80), cta_url: z.string().trim().min(1).max(500), starts_at: z.string().datetime().nullable().optional(), ends_at: z.string().datetime().nullable().optional(), position: z.number().int().nonnegative().max(9), is_active: z.boolean().default(true) }),
  coupons: z.object({ id: uuidSchema.optional(), code: z.string().trim().min(2).max(40).transform((v) => v.toUpperCase()), type: z.enum(["percent","flat"]), value: z.number().int().positive().safe(), min_order_paise: z.number().int().nonnegative().safe().default(0), max_uses: z.number().int().positive().nullable().optional(), used_count: z.number().int().nonnegative().default(0), expires_at: z.string().datetime().nullable().optional(), is_active: z.boolean().default(true) }),
  size_charts: z.object({ id: uuidSchema.optional(), brand_id: uuidSchema, category_id: uuidSchema, name: z.string().trim().min(1).max(120) }),
  size_chart_rows: z.object({ id: uuidSchema.optional(), size_chart_id: uuidSchema, size_label: z.string().trim().min(1).max(32), chest_cm: z.number().nonnegative().nullable().optional(), waist_cm: z.number().nonnegative().nullable().optional(), length_cm: z.number().nonnegative().nullable().optional(), shoulder_cm: z.number().nonnegative().nullable().optional(), inseam_cm: z.number().nonnegative().nullable().optional(), sort_order: z.number().int().default(0) }),
  site_settings: z.object({ key: z.string().trim().min(1).max(120), value: z.unknown() }),
} as const;
type Entity = keyof typeof entitySchemas;
const entityEnum = z.enum(["products","product_variants","product_images","brands","categories","banners","coupons","size_charts","size_chart_rows","site_settings"]);
const saveSchema = z.object({ entity: entityEnum, id: uuidSchema.optional(), value: z.record(z.string(), z.unknown()) });
const deleteSchema = z.object({ entity: entityEnum, id: z.string().min(1).max(120) });

export async function beginAdminTotpSetup() {
  await requireAdminIdentityContext();
  throw new ApiException("MFA_NOT_REQUIRED", "Administrator sign-in uses verified email/password and email OTP.", 400);
}

export async function verifyAdminTotp(input: unknown) {
  const parsed = z.object({ factor_id: uuidSchema, code: z.string().regex(/^\d{6,8}$/) }).safeParse(input);
  if (!parsed.success) throw new ApiException("VALIDATION_ERROR", "Enter the current verification code.", 400);
  await requireAdminIdentityContext();
  return { verified: true };
}

export async function saveAdminRecord(input: unknown) {
  const request = saveSchema.safeParse(input);
  if (!request.success) throw new ApiException("VALIDATION_ERROR", request.error.issues[0]?.message ?? "Invalid request.", 400);
  const validated = entitySchemas[request.data.entity as Entity].safeParse(request.data.value);
  if (!validated.success) throw new ApiException("VALIDATION_ERROR", validated.error.issues[0]?.message ?? "Invalid entity data.", 400);
  const { user } = await requireAdminContext();
  const value = validated.data as Record<string, unknown>;
  const saved = await saveAdminEntity(user.id, request.data.entity, value, request.data.id ?? (typeof value.id === "string" ? value.id : undefined));
  revalidatePath("/", "layout");
  return saved;
}

export type AdminActionResult<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

export async function saveAdminRecordSafe(input: unknown): Promise<AdminActionResult> {
  try {
    const saved = await saveAdminRecord(input);
    return { ok: true, data: saved };
  } catch (error) {
    return { ok: false, error: formatAdminSaveError(error) };
  }
}

export async function deleteAdminRecordSafe(input: unknown): Promise<AdminActionResult> {
  try {
    const removed = await deleteAdminRecord(input);
    return { ok: true, data: removed };
  } catch (error) {
    return { ok: false, error: formatAdminSaveError(error, "Could not delete this item.") };
  }
}

const createBundleSchema = z.object({
  product: z.object({
    brand_id: uuidSchema,
    category_id: uuidSchema,
    name: z.string().trim().min(1, "Enter a product name.").max(200),
    slug: z.string().trim().max(120).optional(),
    description: z.string().nullable().optional(),
    fabric: z.string().nullable().optional(),
    fit: z.string().nullable().optional(),
    color: z.string().nullable().optional(),
    mrp_paise: z.number().int().nonnegative().safe(),
    price_paise: z.number().int().positive("Selling price must be greater than ₹0.").safe(),
    gst_rate: z.number().min(0).max(100),
    status: z.enum(["draft", "active", "archived"]).default("active"),
    tags: z.array(z.string().max(40)).default([]),
  }),
  variants: z
    .array(
      z.object({
        size: z.string().trim().min(1).max(32),
        sku: z.string().trim().max(100).optional(),
        stock_qty: z.number().int().nonnegative().max(100000),
        color: z.string().max(64).nullable().optional(),
        weight_grams: z.number().int().nonnegative().optional(),
      }),
    )
    .default([]),
  images: z
    .array(
      z.object({
        url: z.string().url(),
        alt_text: z.string().max(200).nullable().optional(),
      }),
    )
    .default([]),
});

export async function createAdminProductWithDetails(input: unknown): Promise<AdminActionResult> {
  try {
    const parsed = createBundleSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the product details and try again." };
    }
    const { user } = await requireAdminContext();
    const safeSlug = buildSafeSlug(parsed.data.product.name, parsed.data.product.slug);
    const created = await createCompleteAdminProduct(user.id, {
      product: { ...parsed.data.product, slug: safeSlug },
      variants: parsed.data.variants,
      images: parsed.data.images,
    });
    revalidatePath("/", "layout");
    revalidatePath("/shop", "layout");
    revalidatePath(`/products/${created.product.slug}`);
    return { ok: true, data: created };
  } catch (error) {
    return { ok: false, error: formatAdminSaveError(error, "Could not create this product. Please try again.") };
  }
}

export async function listAdminRecords(input: unknown) {
  const parsed = entityEnum.safeParse(input);
  if (!parsed.success) throw new ApiException("VALIDATION_ERROR", "Unknown admin resource.", 400);
  const { user } = await requireAdminContext();
  await logAdminAction(user.id, "admin.list", parsed.data, null);
  return listAdminEntities(parsed.data);
}

export async function deleteAdminRecord(input: unknown) {
  const request = deleteSchema.safeParse(input);
  if (!request.success) throw new ApiException("VALIDATION_ERROR", request.error.issues[0]?.message ?? "Invalid request.", 400);
  const { user } = await requireAdminContext();
  const removed = await deleteAdminEntity(user.id, request.data.entity, request.data.id);
  revalidatePath("/", "layout");
  return removed;
}

export async function getAdminDashboardOrders() {
  const { user } = await requireAdminContext();
  await logAdminAction(user.id, "admin.orders.list", "orders", null);
  const snapshot = await getAdminOrdersSnapshot(150);
  const metrics = computeAdminRevenueMetrics(snapshot.orders, snapshot.payments, snapshot.refunds);
  return { ...snapshot, metrics };
}

export async function changeAdminOrderStatus(input: unknown) {
  const schema = z.object({ order_id: uuidSchema, to_status: z.enum(["confirmed","packed","out_for_delivery","delivered","cancelled","returned","return_requested"]), note: z.string().trim().max(500).optional() });
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new ApiException("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid order status change.", 400);
  const { user } = await requireAdminContext();
  const order = await updateOrderStatus(parsed.data.order_id, parsed.data.to_status, user.id, parsed.data.note);
  revalidateTag(`order:${parsed.data.order_id}`, "max");
  await logAdminAction(user.id, "order.status_change", "orders", parsed.data.order_id, { to_status: parsed.data.to_status, note: parsed.data.note ?? null });
  if (parsed.data.to_status === "cancelled" && order?.payment_status === "paid") {
    await createRefundForOrder(parsed.data.order_id, order.total_paise, "Admin cancellation", user.id, `admin-cancel-${parsed.data.order_id}`);
  }
  return order;
}

export async function createAdminShipment(input: unknown) {
  const schema = z.object({ order_id: uuidSchema, courier: z.string().trim().min(1).max(100), awb: z.string().trim().min(1).max(120), tracking_url: z.string().url().max(1000) });
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new ApiException("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid shipment.", 400);
  const { user } = await requireAdminContext();
  const shipment = await addShipment(parsed.data.order_id, user.id, { courier: parsed.data.courier, awb: parsed.data.awb, tracking_url: parsed.data.tracking_url });
  revalidateTag(`order:${parsed.data.order_id}`, "max");
  await logAdminAction(user.id, "shipment.create", "shipments", shipment.shipment_id, { order_id: parsed.data.order_id, courier: parsed.data.courier, awb: parsed.data.awb });
  return shipment;
}

export async function initiateAdminRefund(input: unknown) {
  const schema = z.object({ order_id: uuidSchema, amount_paise: z.number().int().positive().safe(), reason: z.string().trim().min(1).max(200), idempotency_key: z.string().min(8).max(200) });
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new ApiException("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid refund request.", 400);
  const { user } = await requireAdminContext();
  const refund = await createRefundForOrder(parsed.data.order_id, parsed.data.amount_paise, parsed.data.reason, user.id as typeof parsed.data.order_id, parsed.data.idempotency_key);
  revalidateTag(`order:${parsed.data.order_id}`, "max");
  if (typeof refund === "object" && refund !== null && "id" in refund) revalidateTag(`refund:${String(refund.id)}`, "max");
  await logAdminAction(user.id, "refund.initiate", "refunds", typeof refund === "object" && refund !== null && "id" in refund ? String(refund.id) : null, { order_id: parsed.data.order_id, amount_paise: parsed.data.amount_paise, reason: parsed.data.reason });
  return refund;
}

export async function updateAdminPaymentSettings(input: unknown) {
  const schema = z.object({ upi: z.boolean(), cards: z.boolean(), netbanking: z.boolean(), cod_enabled: z.boolean().optional() });
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new ApiException("VALIDATION_ERROR", "Payment method settings are invalid.", 400);
  const { user } = await requireAdminContext();
  const methods = [parsed.data.upi ? "upi" : null, ...(parsed.data.cards ? ["cc", "dc"] : []), parsed.data.netbanking ? "nb" : null].filter((method): method is string => method !== null);
  await saveAdminRecord({ entity: "site_settings", value: { key: "cashfree_payment_methods", value: methods } });
  await saveAdminRecord({ entity: "site_settings", value: { key: "cod_enabled", value: { enabled: false } } });
  await saveAdminRecord({ entity: "site_settings", value: { key: "cod_fee_paise", value: 0 } });
  await logAdminAction(user.id, "payment.methods.update", "site_settings", null, { cashfree_payment_methods: methods, cod_enabled: false });
  return { cashfree_payment_methods: methods, cod_enabled: false };
}

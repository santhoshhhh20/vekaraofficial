import { z } from "zod";

export const uuidSchema = z.string().uuid();
export const e164Schema = z.string().regex(/^\+[1-9]\d{1,14}$/, "Phone must use E.164 format.");
export const slugSchema = z.string().trim().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const pincodeSchema = z.string().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit Indian pincode.");
export const jsonObjectSchema = z.record(z.string(), z.unknown());

export const addressSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: e164Schema,
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).nullable().optional(),
  landmark: z.string().trim().max(200).nullable().optional(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  pincode: pincodeSchema,
});
export type AddressInput = z.infer<typeof addressSchema>;

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(48).default(24),
  cursor: z.string().max(1000).optional(),
  category: z.string().trim().max(120).optional(),
  brand: z.string().trim().max(120).optional(),
  size: z.string().trim().max(24).optional(),
  color: z.string().trim().max(64).optional(),
  fabric: z.string().trim().max(80).optional(),
  min_price_paise: z.coerce.number().int().nonnegative().optional(),
  max_price_paise: z.coerce.number().int().nonnegative().optional(),
  sort: z.enum(["newest", "price_asc", "price_desc", "popular"]).default("newest"),
  q: z.string().trim().max(120).optional(),
}).refine((value) => value.min_price_paise === undefined || value.max_price_paise === undefined || value.min_price_paise <= value.max_price_paise, { message: "Minimum price must be at most maximum price." });
export type ProductListInput = z.infer<typeof paginationSchema>;

export const cartItemSchema = z.object({ variant_id: uuidSchema, quantity: z.number().int().min(0).max(100) });
export const checkoutSchema = z.object({
  address_id: uuidSchema.optional(),
  address: addressSchema.optional(),
  email: z.string().email().max(254),
  phone: e164Schema,
  coupon_code: z.string().trim().min(1).max(40).optional(),
}).strict().refine((value) => Boolean(value.address_id) !== Boolean(value.address), { message: "Provide exactly one saved or new address." });

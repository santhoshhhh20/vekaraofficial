import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, apiValidationError, handleApiError } from "@/lib/api";
import { hasValidSameOrigin } from "@/lib/security/request";
import {
  addProductToWishlist,
  getAuthContext,
  mergeCustomerWishlist,
  removeProductFromWishlist,
  requireCustomerContext,
  getWishlistProductIds,
} from "@/modules/users/services/user.service";

const itemSchema = z.object({
  product_id: z.string().uuid("Invalid product identifier."),
});

const mergeSchema = z.object({
  product_ids: z.array(z.string().uuid()).max(100),
});

export async function GET() {
  try {
    const { user } = await getAuthContext();
    if (!user) return apiSuccess({ authenticated: false, product_ids: [] as string[] });
    const productIds = await getWishlistProductIds(user.id);
    return apiSuccess({ authenticated: true, product_ids: productIds });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }
  const parsed = itemSchema.safeParse(body);
  if (!parsed.success) return apiValidationError(parsed.error);
  try {
    const { user } = await requireCustomerContext();
    const productIds = await addProductToWishlist(user.id, parsed.data.product_id);
    return apiSuccess({ authenticated: true, product_ids: productIds });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }
  const parsed = itemSchema.safeParse(body);
  if (!parsed.success) return apiValidationError(parsed.error);
  try {
    const { user } = await requireCustomerContext();
    const productIds = await removeProductFromWishlist(user.id, parsed.data.product_id);
    return apiSuccess({ authenticated: true, product_ids: productIds });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }
  const parsed = mergeSchema.safeParse(body);
  if (!parsed.success) return apiValidationError(parsed.error);
  try {
    const { user } = await requireCustomerContext();
    const productIds = await mergeCustomerWishlist(user.id, parsed.data.product_ids);
    return apiSuccess({ authenticated: true, product_ids: productIds });
  } catch (error) {
    return handleApiError(error);
  }
}

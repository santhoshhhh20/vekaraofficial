import { NextRequest } from "next/server";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { cartItemSchema } from "@/lib/validation";
import { getOrCreateGuestCartSession, setGuestCartCookie } from "@/lib/supabase/guest-cart";
import { getAuthContext } from "@/modules/users/services/user.service";
import { changeCartQuantity } from "@/modules/cart/services/cart.service";
import { clientAddressKey, hasValidSameOrigin, isRateLimited } from "@/lib/security/request";
export async function PATCH(request: NextRequest, context: { params: Promise<{ variantId: string }> }) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  try { if (await isRateLimited("cart-write", [clientAddressKey(request)], 60, 120)) return apiError("RATE_LIMITED", "Too many cart changes. Try again shortly.", 429); }
  catch (error) { return handleApiError(error); }
  const { variantId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
  const bodyRecord = body !== null && typeof body === "object" ? body as Record<string, unknown> : {};
  const parsed = cartItemSchema.safeParse({ ...bodyRecord, variant_id: variantId });
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid cart item.", 400);
  try {
    const { user } = await getAuthContext();
    const guest = user ? null : getOrCreateGuestCartSession(request);
    const cart = await changeCartQuantity(user?.id ?? null, guest?.token ?? null, parsed.data.variant_id, parsed.data.quantity);
    const response = apiSuccess(cart);
    if (guest?.isNew) setGuestCartCookie(response, guest.token);
    return response;
  } catch (error) { return handleApiError(error); }
}
export async function DELETE(request: NextRequest, context: { params: Promise<{ variantId: string }> }) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  try { if (await isRateLimited("cart-write", [clientAddressKey(request)], 60, 120)) return apiError("RATE_LIMITED", "Too many cart changes. Try again shortly.", 429); }
  catch (error) { return handleApiError(error); }
  const { variantId } = await context.params;
  const parsed = cartItemSchema.safeParse({ variant_id: variantId, quantity: 0 });
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Invalid variant ID.", 400);
  try {
    const { user } = await getAuthContext();
    const guest = user ? null : getOrCreateGuestCartSession(request);
    const cart = await changeCartQuantity(user?.id ?? null, guest?.token ?? null, parsed.data.variant_id, 0);
    const response = apiSuccess(cart);
    if (guest?.isNew) setGuestCartCookie(response, guest.token);
    return response;
  } catch (error) { return handleApiError(error); }
}

import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { getOrCreateGuestCartSession, setGuestCartCookie } from "@/lib/supabase/guest-cart";
import { getAuthContext } from "@/modules/users/services/user.service";
import { quoteCartCheckout } from "@/modules/checkout/services/checkout.service";
import { hasValidSameOrigin } from "@/lib/security/request";

const quoteSchema = z.object({
  coupon_code: z.string().trim().max(40).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { user } = await getAuthContext();
    const guest = user ? null : getOrCreateGuestCartSession(request);
    const quote = await quoteCartCheckout({
      userId: user?.id ?? null,
      guestSession: guest?.token ?? null,
    });
    const response = apiSuccess(quote);
    if (guest?.isNew) setGuestCartCookie(response, guest.token);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  if (!hasValidSameOrigin(request)) {
    return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  }
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }
  const parsed = quoteSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid quote request.", 400);
  }
  try {
    const { user } = await getAuthContext();
    const guest = user ? null : getOrCreateGuestCartSession(request);
    const quote = await quoteCartCheckout({
      userId: user?.id ?? null,
      guestSession: guest?.token ?? null,
      couponCode: parsed.data.coupon_code,
    });
    const response = apiSuccess(quote);
    if (guest?.isNew) setGuestCartCookie(response, guest.token);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

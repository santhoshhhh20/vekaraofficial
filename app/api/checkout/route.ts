import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { EMAIL_PROOF_COOKIE_NAME, verifyEmailProofToken } from "@/lib/auth/session";
import { checkoutSchema } from "@/lib/validation";
import { getOrCreateGuestCartSession, setGuestCartCookie } from "@/lib/supabase/guest-cart";
import { getAuthContext } from "@/modules/users/services/user.service";
import { startCheckout } from "@/modules/checkout/services/checkout.service";
import { clientAddressKey, hasValidSameOrigin, isRateLimited } from "@/lib/security/request";

const idempotencySchema = z.string().trim().min(8).max(200);

export async function POST(request: NextRequest) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  try {
    if (await isRateLimited("checkout", [clientAddressKey(request)], 600, 10)) {
      return apiError("RATE_LIMITED", "Too many checkout attempts. Try again later.", 429);
    }
  } catch (error) {
    return handleApiError(error);
  }

  let body: unknown;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid checkout request.", 400);
  const idempotencyKey = idempotencySchema.safeParse(request.headers.get("idempotency-key"));
  if (!idempotencyKey.success) return apiError("IDEMPOTENCY_KEY_REQUIRED", "Provide a valid Idempotency-Key header.", 400);

  try {
    const { user } = await getAuthContext();
    const guest = user ? null : getOrCreateGuestCartSession(request);
    if (parsed.data.coupon_code && await isRateLimited("checkout-coupon", [clientAddressKey(request), user?.id ?? guest?.token ?? "guest"], 900, 5)) {
      const limited = apiError("COUPON_RATE_LIMITED", "Too many coupon attempts. Try again later.", 429);
      if (guest?.isNew) setGuestCartCookie(limited, guest.token);
      return limited;
    }

    const guestEmailVerified = user
      ? undefined
      : await verifyEmailProofToken(request.cookies.get(EMAIL_PROOF_COOKIE_NAME)?.value, parsed.data.email);

    const result = await startCheckout({
      userId: user?.id ?? null,
      guestSession: guest?.token ?? null,
      idempotencyKey: idempotencyKey.data,
      addressId: parsed.data.address_id,
      address: parsed.data.address,
      email: parsed.data.email,
      phone: parsed.data.phone,
      guestEmailVerified,
      couponCode: parsed.data.coupon_code,
    });

    const response = apiSuccess(result, 201);
    if (guest?.isNew) setGuestCartCookie(response, guest.token);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

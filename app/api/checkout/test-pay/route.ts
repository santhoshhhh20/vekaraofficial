import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { clientAddressKey, hasValidSameOrigin, isRateLimited } from "@/lib/security/request";
import { checkoutSchema } from "@/lib/validation";
import { completeTestCheckout } from "@/modules/checkout/services/test-checkout.service";
import { getAuthContext } from "@/modules/users/services/user.service";

export async function POST(request: NextRequest) {
  if (!hasValidSameOrigin(request)) {
    return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  }

  const idempotencyKey = request.headers.get("idempotency-key")?.trim();
  if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 200) {
    return apiError("IDEMPOTENCY_KEY_REQUIRED", "Provide a valid idempotency-key header.", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid checkout request.", 400);
  }

  try {
    const [{ user }, cookieStore] = await Promise.all([getAuthContext(), cookies()]);
    const guestSession = user ? null : cookieStore.get("vekara_cart_session")?.value ?? null;
    if (await isRateLimited("checkout-test-pay", [user?.id ?? clientAddressKey(request)], 3600, 30)) {
      return apiError("RATE_LIMITED", "Too many test checkout attempts. Try again shortly.", 429);
    }

    const result = await completeTestCheckout({
      userId: user?.id ?? null,
      guestSession,
      idempotencyKey,
      addressId: parsed.data.address_id,
      address: parsed.data.address,
      email: parsed.data.email,
      phone: parsed.data.phone,
      couponCode: parsed.data.coupon_code,
    });
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

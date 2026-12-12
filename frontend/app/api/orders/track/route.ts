import { z } from "zod";
import { cookies } from "next/headers";
import { EMAIL_PROOF_COOKIE_NAME } from "@/lib/auth/session";
import { getAuthContext } from "@/modules/users/services/user.service";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { clientAddressKey, hasValidSameOrigin, isRateLimited } from "@/lib/security/request";
import { trackOrderByNumberAndContact } from "@/modules/orders/services/orders.service";

const trackSchema = z.object({
  order_number: z.string().trim().min(4).max(60),
  contact: z.string().trim().min(4).max(254),
});

export async function POST(request: Request) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }
  const parsed = trackSchema.safeParse(body);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Enter a valid order number and matching email or phone.", 400);
  try {
    const ip = clientAddressKey(request);
    if (await isRateLimited("order-track", [ip], 900, 15)) {
      return apiError("RATE_LIMITED", "Too many order lookup requests. Please wait a moment.", 429);
    }
    const [{ user }, cookieStore] = await Promise.all([getAuthContext(), cookies()]);
    const order = await trackOrderByNumberAndContact(parsed.data.order_number, parsed.data.contact, {
      userId: user?.id,
      emailProof: cookieStore.get(EMAIL_PROOF_COOKIE_NAME)?.value,
    });
    if (!order) return apiError("ORDER_NOT_FOUND", "No matching order was found for those details.", 404);
    return apiSuccess(order);
  } catch (error) {
    return handleApiError(error);
  }
}

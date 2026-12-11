import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { clientAddressKey, isRateLimited } from "@/lib/security/request";
import { getAuthContext } from "@/modules/users/services/user.service";
import { confirmCashfreeOrder } from "@/modules/payments/services/payments.service";
export async function GET(request: NextRequest) {
  const parsed = z.string().regex(/^VK-\d{8}-\d{4,}$/).safeParse(request.nextUrl.searchParams.get("order_id"));
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Payment order ID is invalid.", 400);
  try {
    if (await isRateLimited("payment-confirm", [clientAddressKey(request), parsed.data], 600, 20)) return apiError("RATE_LIMITED", "Too many status checks. Try again shortly.", 429);
    const { user } = await getAuthContext();
    const guestSession = user ? null : request.cookies.get("vekara_cart_session")?.value ?? null;
    return apiSuccess(await confirmCashfreeOrder(parsed.data, user?.id ?? null, guestSession));
  } catch (error) { return handleApiError(error); }
}

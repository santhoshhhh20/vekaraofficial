import { NextRequest } from "next/server";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { getOrCreateGuestCartSession } from "@/lib/supabase/guest-cart";
import { getCart, mergeCartAfterLogin } from "@/modules/cart/services/cart.service";
import { requireCustomerContext } from "@/modules/users/services/user.service";
import { hasValidSameOrigin } from "@/lib/security/request";
export async function POST(request: NextRequest) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  try {
    const { user } = await requireCustomerContext();
    const guest = getOrCreateGuestCartSession(request);
    const cart = guest.isNew ? await getCart(user.id, null) : await mergeCartAfterLogin(guest.token, user.id);
    const response = apiSuccess(cart);
    const secureCookies = process.env.NODE_ENV === "production" && (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://");
    response.cookies.set("vekara_cart_session", "", { httpOnly: true, sameSite: "lax", secure: secureCookies, path: "/", maxAge: 0 });
    return response;
  } catch (error) { return handleApiError(error); }
}

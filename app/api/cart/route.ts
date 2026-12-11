import { NextRequest } from "next/server";
import { apiSuccess, handleApiError } from "@/lib/api";
import { getOrCreateGuestCartSession, setGuestCartCookie } from "@/lib/supabase/guest-cart";
import { getAuthContext } from "@/modules/users/services/user.service";
import { getCart } from "@/modules/cart/services/cart.service";
export async function GET(request: NextRequest) {
  try {
    const { user } = await getAuthContext();
    const guest = user ? null : getOrCreateGuestCartSession(request);
    const cart = await getCart(user?.id ?? null, guest?.token ?? null);
    const response = apiSuccess(cart);
    if (guest?.isNew) setGuestCartCookie(response, guest.token);
    return response;
  } catch (error) { return handleApiError(error); }
}

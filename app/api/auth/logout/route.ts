import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { hasValidSameOrigin } from "@/lib/security/request";
import {
  clearSessionCookies,
  revokeCurrentSession,
} from "@/modules/users/services/custom-auth.service";

export async function POST(request: NextRequest) {
  if (!hasValidSameOrigin(request)) {
    return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  }
  try {
    await revokeCurrentSession();
    const response = apiSuccess({ signed_out: true });
    clearSessionCookies(response);

    const cookieStore = await cookies();
    for (const cookie of cookieStore.getAll()) {
      if (cookie.name.startsWith("sb-") || cookie.name === "supabase-auth-token") {
        response.cookies.set(cookie.name, "", {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 0,
        });
      }
    }

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

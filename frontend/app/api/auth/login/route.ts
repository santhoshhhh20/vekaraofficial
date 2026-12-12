import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { clientAddressKey, hasValidSameOrigin, isRateLimited, resolveRequestOrigin } from "@/lib/security/request";
import {
  attachSessionCookie,
  loginWithEmailAndPassword,
} from "@/modules/users/services/custom-auth.service";

const schema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(256),
});

export async function POST(request: NextRequest) {
  if (!hasValidSameOrigin(request)) {
    return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", "Email or password is invalid.", 400);
  }

  try {
    const ip = clientAddressKey(request);
    const email = parsed.data.email.toLowerCase();
    const limited = await Promise.all([
      isRateLimited("login-ip", [ip], 900, 30),
      isRateLimited("login-account", [email], 900, 15),
    ]);
    if (limited.some(Boolean)) {
      return apiError("RATE_LIMITED", "Too many sign-in attempts. Try again later.", 429);
    }

    const origin = resolveRequestOrigin(request);
    const result = await loginWithEmailAndPassword({
      email,
      password: parsed.data.password,
      origin,
    });

    if (result.needs_verification) {
      return apiSuccess({
        authenticated: false,
        needs_verification: true,
        email: result.email,
      });
    }

    const response = apiSuccess({
      authenticated: true,
      is_admin: result.is_admin,
      requires_mfa: false,
      user: {
        id: result.user.id,
        email: result.user.email,
        full_name: result.user.full_name,
        role: result.role,
      },
    });
    attachSessionCookie(response, result.token, result.role);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

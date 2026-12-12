import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { EMAIL_PROOF_COOKIE_NAME } from "@/lib/auth/session";
import { hasValidSameOrigin } from "@/lib/security/request";
import {
  attachSessionCookie,
  buildCookieOptions,
  confirmEmailByLinkToken,
} from "@/modules/users/services/custom-auth.service";

const schema = z.object({
  token: z.string().trim().min(16, "Confirmation link token is missing or invalid.").max(500),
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
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid confirmation link.", 400);
  }

  try {
    const result = await confirmEmailByLinkToken(parsed.data.token);
    const response = apiSuccess({
      verified: result.verified,
      purpose: result.purpose,
      email: result.email,
      authenticated: Boolean(result.issued),
      is_admin: result.issued?.role === "admin",
      redirect_to:
        result.purpose === "password_reset"
          ? `/reset-password?token=${encodeURIComponent(parsed.data.token)}`
          : result.issued?.role === "admin"
            ? "/admin"
            : "/account",
    });

    if (result.issued) {
      attachSessionCookie(response, result.issued.token, result.issued.role);
    }
    if ("email_proof" in result && result.email_proof) {
      response.cookies.set(EMAIL_PROOF_COOKIE_NAME, result.email_proof, buildCookieOptions(900));
    }
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

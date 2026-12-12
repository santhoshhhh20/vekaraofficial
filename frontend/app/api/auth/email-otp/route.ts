import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { EMAIL_PROOF_COOKIE_NAME } from "@/lib/auth/session";
import { clientAddressKey, hasValidSameOrigin, isRateLimited, resolveRequestOrigin } from "@/lib/security/request";
import {
  attachSessionCookie,
  buildCookieOptions,
  sendLoginOrVerifyOtpToEmail,
  verifyEmailOtpChallenge,
} from "@/modules/users/services/custom-auth.service";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("send"),
    email: z.string().trim().email("Enter a valid email address.").max(254),
    purpose: z.enum(["login_otp", "signup_verify", "checkout_email"]).optional(),
  }),
  z.object({
    action: z.literal("verify"),
    email: z.string().trim().email().max(254),
    code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit verification code."),
    purpose: z.enum(["login_otp", "signup_verify", "checkout_email"]).optional(),
  }),
]);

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
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid email OTP request.", 400);
  }

  try {
    const ip = clientAddressKey(request);
    const email = parsed.data.email.toLowerCase();

    if (parsed.data.action === "send") {
      const limited = await isRateLimited("email-otp-send", [ip, email], 900, 15);
      if (limited) {
        return apiError("RATE_LIMITED", "Too many OTP requests. Please wait a moment.", 429);
      }

      const purpose = parsed.data.purpose === "signup_verify" ? "signup_verify" : "login_otp";
      const result = await sendLoginOrVerifyOtpToEmail({
        email,
        purpose,
        origin: resolveRequestOrigin(request),
        allowUnregisteredGuest: parsed.data.purpose === "checkout_email",
      });

      return apiSuccess({
        sent: result.sent,
        email,
        digits: 6,
        expires_in_seconds: 900,
        resend_after_seconds: 30,
      });
    }

    const limited = await isRateLimited("email-otp-verify", [ip, email], 900, 20);
    if (limited) {
      return apiError("RATE_LIMITED", "Too many verification attempts. Try again later.", 429);
    }

    const verifyPurpose =
      parsed.data.purpose === "signup_verify"
        ? "signup_verify"
        : parsed.data.purpose === "checkout_email"
          ? undefined
          : parsed.data.purpose;

    const result = await verifyEmailOtpChallenge({
      email,
      code: parsed.data.code,
      purpose: verifyPurpose,
    });

    const response = apiSuccess({
      authenticated: result.authenticated,
      email_verified: true,
      email,
      is_admin: result.role === "admin",
      user: result.user
        ? {
            id: result.user.id,
            email: result.user.email,
            full_name: result.user.full_name,
            role: result.role,
          }
        : null,
    });

    if (result.token) {
      attachSessionCookie(response, result.token, result.role);
    }
    response.cookies.set(EMAIL_PROOF_COOKIE_NAME, result.email_proof, buildCookieOptions(900));
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

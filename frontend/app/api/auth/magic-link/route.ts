import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { clientAddressKey, hasValidSameOrigin, isRateLimited, resolveRequestOrigin } from "@/lib/security/request";
import { sendLoginOrVerifyOtpToEmail } from "@/modules/users/services/custom-auth.service";

const schema = z.object({ email: z.string().trim().email().max(254) });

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
    return apiError("VALIDATION_ERROR", "Enter a valid email address.", 400);
  }

  try {
    const ip = clientAddressKey(request);
    if (await isRateLimited("magic-link", [ip, parsed.data.email.toLowerCase()], 900, 10)) {
      return apiError("RATE_LIMITED", "Too many requests. Please wait before trying again.", 429);
    }
    const result = await sendLoginOrVerifyOtpToEmail({
      email: parsed.data.email,
      purpose: "login_otp",
      origin: resolveRequestOrigin(request),
    });
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

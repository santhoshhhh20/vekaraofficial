import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { hasValidSameOrigin, isRateLimited, clientAddressKey, resolveRequestOrigin } from "@/lib/security/request";
import { sendAuthChallengeEmail } from "@/modules/users/services/custom-auth.service";
import { requireCustomerContext } from "@/modules/users/services/user.service";

export async function PATCH(request: NextRequest) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  let body: unknown;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
  const parsed = z.object({ email: z.string().trim().email().max(254) }).safeParse(body);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Enter a valid email address.", 400);
  try {
    if (await isRateLimited("email-change", [clientAddressKey(request)], 3600, 10)) {
      return apiError("RATE_LIMITED", "Too many email update requests.", 429);
    }
    const { user } = await requireCustomerContext();
    await sendAuthChallengeEmail({
      userId: user.id,
      email: parsed.data.email.toLowerCase(),
      purpose: "email_change",
      origin: resolveRequestOrigin(request),
    });
    return apiSuccess({ verification_sent: true });
  } catch (error) {
    return handleApiError(error);
  }
}

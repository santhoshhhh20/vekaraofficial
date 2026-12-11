import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { clientAddressKey, hasValidSameOrigin, isRateLimited } from "@/lib/security/request";
import { clearSessionCookies } from "@/modules/users/services/custom-auth.service";
import { deleteCurrentUserAccount } from "@/modules/users/services/user.service";

const confirmationSchema = z.object({ confirm: z.literal(true) });

export async function POST(request: NextRequest) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  if (await isRateLimited("privacy-delete", [clientAddressKey(request)], 3600, 3)) return apiError("RATE_LIMITED", "Try again later.", 429);
  let body: unknown;
  try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
  const parsed = confirmationSchema.safeParse(body);
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Explicit account deletion confirmation is required.", 400);
  try {
    const result = await deleteCurrentUserAccount();
    const response = apiSuccess(result);
    clearSessionCookies(response);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

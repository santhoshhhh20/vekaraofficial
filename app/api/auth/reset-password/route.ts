import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { hasValidSameOrigin } from "@/lib/security/request";
import { completePasswordReset } from "@/modules/users/services/custom-auth.service";

const schema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters.").max(128),
    token: z.string().trim().min(16).max(500).optional(),
    email: z.string().trim().email().max(254).optional(),
    code: z.string().regex(/^\d{6}$/).optional(),
  })
  .refine((data) => Boolean(data.token) || Boolean(data.email && data.code), {
    message: "Provide the reset link token or your email and 6-digit OTP.",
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
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid password reset details.", 400);
  }
  try {
    const result = await completePasswordReset({
      token: parsed.data.token,
      email: parsed.data.email,
      code: parsed.data.code,
      newPassword: parsed.data.password,
    });
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

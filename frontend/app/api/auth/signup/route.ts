import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { clientAddressKey, hasValidSameOrigin, isRateLimited, resolveRequestOrigin } from "@/lib/security/request";
import { signupCustomerWithEmail } from "@/modules/users/services/custom-auth.service";

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name (at least 2 characters).").max(120),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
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
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Signup details are invalid.", 400);
  }

  try {
    if (await isRateLimited("signup", [clientAddressKey(request)], 3600, 15)) {
      return apiError("RATE_LIMITED", "Too many signup attempts. Try again later.", 429);
    }

    const origin = resolveRequestOrigin(request);
    const result = await signupCustomerWithEmail({
      fullName: parsed.data.full_name,
      email: parsed.data.email,
      password: parsed.data.password,
      origin,
    });
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

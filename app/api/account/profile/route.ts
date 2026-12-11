import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, apiValidationError, handleApiError } from "@/lib/api";
import { hasValidSameOrigin } from "@/lib/security/request";
import {
  getCustomerAccountProfile,
  requireCustomerContext,
  saveCustomerFullName,
} from "@/modules/users/services/user.service";

const updateSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name (at least 2 characters).").max(80),
});

export async function GET() {
  try {
    const { user } = await requireCustomerContext();
    const profile = await getCustomerAccountProfile(user.id);
    return apiSuccess({
      id: user.id,
      full_name: profile?.full_name ?? "",
      email: profile?.email ?? user.email ?? "",
      phone: profile?.phone ?? user.phone ?? "",
      phone_verified: Boolean(profile?.phone_verified),
      email_verified: Boolean(profile?.email_verified ?? user.email_verified),
      created_at: profile?.created_at ?? user.created_at ?? null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return apiValidationError(parsed.error);
  try {
    const { user } = await requireCustomerContext();
    const updated = await saveCustomerFullName(user.id, parsed.data.full_name);
    return apiSuccess({
      id: updated.id,
      full_name: updated.full_name ?? "",
      email: updated.email ?? user.email ?? "",
      phone: updated.phone ?? user.phone ?? "",
      phone_verified: Boolean(updated.phone_verified),
      email_verified: Boolean(updated.email_verified ?? user.email_verified),
      created_at: updated.created_at,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

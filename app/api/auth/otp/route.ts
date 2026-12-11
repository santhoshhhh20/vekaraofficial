import { NextRequest } from "next/server";
import { apiError } from "@/lib/api";
import { hasValidSameOrigin } from "@/lib/security/request";

export async function POST(request: NextRequest) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  return apiError("EMAIL_OTP_USE_EMAIL_OTP", "Use /api/auth/email-otp for email OTP verification.", 410);
}

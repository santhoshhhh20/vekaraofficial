import { NextRequest } from "next/server";
import { apiError } from "@/lib/api";
import { hasValidSameOrigin } from "@/lib/security/request";

export async function POST(request: NextRequest) {
  if (!hasValidSameOrigin(request)) {
    return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  }
  return apiError(
    "PHONE_OTP_DISABLED",
    "Mobile OTP is no longer used. Sign in or verify using Email, Password, or Email OTP.",
    410,
  );
}

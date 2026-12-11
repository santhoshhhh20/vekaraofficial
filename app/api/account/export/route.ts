import { NextRequest } from "next/server";
import { apiSuccess, handleApiError, apiError } from "@/lib/api";
import { clientAddressKey, isRateLimited } from "@/lib/security/request";
import { exportCurrentUserData } from "@/modules/users/services/user.service";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    if (await isRateLimited("privacy-export", [clientAddressKey(request)], 3600, 5)) return apiError("RATE_LIMITED", "Try exporting your account data again later.", 429);
    const data = await exportCurrentUserData();
    const response = apiSuccess(data);
    response.headers.set("Cache-Control", "no-store, private");
    return response;
  } catch (error) { return handleApiError(error); }
}

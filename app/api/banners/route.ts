import type { NextRequest } from "next/server";
import { apiSuccess, handleApiError } from "@/lib/api";
import { getActiveCategoryBanners, getActiveStoreBanners } from "@/modules/admin/services";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const category = request.nextUrl.searchParams.get("category")?.trim();
    if (category) {
      return apiSuccess(await getActiveCategoryBanners(category));
    }
    return apiSuccess(await getActiveStoreBanners());
  } catch (error) {
    return handleApiError(error);
  }
}

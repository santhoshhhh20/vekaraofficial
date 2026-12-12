import { NextRequest } from "next/server";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { uuidSchema } from "@/lib/validation";
import { getAuthContext } from "@/modules/users/services/user.service";
import { getCatalogRecentProducts } from "@/modules/catalog/services";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const rawIds = request.nextUrl.searchParams.get("ids") ?? "";
    const ids = rawIds ? rawIds.split(",").slice(0, 8) : [];
    if (ids.some((id) => !uuidSchema.safeParse(id).success)) return apiError("VALIDATION_ERROR", "Recently viewed product IDs are invalid.", 400);
    const { user } = await getAuthContext();
    return apiSuccess(await getCatalogRecentProducts(user?.id ?? "", ids));
  } catch (error) { return handleApiError(error); }
}

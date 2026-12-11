import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { uuidSchema } from "@/lib/validation";
import { clientAddressKey, hasValidSameOrigin, isRateLimited } from "@/lib/security/request";
import { getAuthContext } from "@/modules/users/services/user.service";
import { recordCatalogProductView } from "@/modules/catalog/services";
const schema = z.object({ product_id: uuidSchema });
export async function POST(request: NextRequest) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin is not allowed.", 403);
  try {
    if (await isRateLimited("product-view", [clientAddressKey(request)], 3600, 120)) return apiError("RATE_LIMITED", "Product view rate limit exceeded.", 429);
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return apiError("VALIDATION_ERROR", "Product ID is invalid.", 400);
    const { user } = await getAuthContext();
    if (!user) return apiSuccess({ recorded: false });
    // Views remain useful recommendation signals when an item is temporarily out of stock.
    await recordCatalogProductView(user.id, parsed.data.product_id);
    return apiSuccess({ recorded: true });
  } catch (error) { return handleApiError(error); }
}

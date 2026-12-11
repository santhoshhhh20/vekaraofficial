import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { requireCustomerContext } from "@/modules/users/services/user.service";
import { listOrdersForCustomer } from "@/modules/orders/services/orders.service";
const querySchema = z.object({ limit: z.coerce.number().int().min(1).max(50).default(20), cursor: z.string().max(1000).optional() });
export async function GET(request: NextRequest) {
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid pagination.", 400);
  try { const { user } = await requireCustomerContext(); return apiSuccess(await listOrdersForCustomer(user.id, parsed.data.limit, parsed.data.cursor)); }
  catch (error) { return handleApiError(error); }
}

import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { uuidSchema } from "@/lib/validation";
import { requireCustomerContext } from "@/modules/users/services/user.service";
import { cancelCustomerOrder } from "@/modules/orders/services/orders.service";
import { hasValidSameOrigin } from "@/lib/security/request";
export async function POST(_request: Request, context: { params: Promise<{ orderId: string }> }) {
  if (!hasValidSameOrigin(_request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  const { orderId } = await context.params;
  if (!uuidSchema.safeParse(orderId).success) return apiError("VALIDATION_ERROR", "Invalid order ID.", 400);
  try { const { user } = await requireCustomerContext(); return apiSuccess(await cancelCustomerOrder(user.id, orderId)); }
  catch (error) { return handleApiError(error); }
}

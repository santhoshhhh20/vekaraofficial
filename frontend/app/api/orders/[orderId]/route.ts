import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { uuidSchema } from "@/lib/validation";
import { requireCustomerContext } from "@/modules/users/services/user.service";
import { getOrderForCustomer } from "@/modules/orders/services/orders.service";
export async function GET(_request: Request, context: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await context.params;
  if (!uuidSchema.safeParse(orderId).success) return apiError("VALIDATION_ERROR", "Invalid order ID.", 400);
  try {
    const { user } = await requireCustomerContext();
    const order = await getOrderForCustomer(user.id, orderId);
    return order ? apiSuccess(order) : apiError("NOT_FOUND", "Order not found.", 404);
  } catch (error) { return handleApiError(error); }
}

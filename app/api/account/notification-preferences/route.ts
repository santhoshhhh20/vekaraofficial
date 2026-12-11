import { z } from "zod";
import { apiSuccess, handleApiError, apiValidationError } from "@/lib/api";
import { requireCustomerContext } from "@/modules/users/services/user.service";
import { getWhatsAppPreferences, updateWhatsAppPreferences } from "@/modules/notifications/services";
const preferenceSchema = z.object({ whatsapp_opt_in: z.boolean(), email_updates_opt_in: z.boolean() });
export async function GET() {
  try { const { user } = await requireCustomerContext(); return apiSuccess(await getWhatsAppPreferences(user.id)); }
  catch (error) { return handleApiError(error); }
}
export async function PATCH(request: Request) {
  try {
    const { user } = await requireCustomerContext();
    const parsed = preferenceSchema.safeParse(await request.json());
    if (!parsed.success) return apiValidationError(parsed.error);
    await updateWhatsAppPreferences(user.id, parsed.data);
    return apiSuccess({ updated: true });
  } catch (error) { return handleApiError(error); }
}

import { apiSuccess, handleApiError } from "@/lib/api";
import { requireCustomerContext } from "@/modules/users/services/user.service";
import { getSavedSizeProfile } from "@/modules/sizing/services";
export async function GET() { try { const { user } = await requireCustomerContext(); return apiSuccess(await getSavedSizeProfile(user.id)); } catch (error) { return handleApiError(error); } }

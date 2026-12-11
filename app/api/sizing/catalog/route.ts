import { apiSuccess, handleApiError } from "@/lib/api";
import { getSizeFinderCategories, getSavedSizeProfile } from "@/modules/sizing/services";
import { getAuthContext } from "@/modules/users/services/user.service";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const [{ user }, categories] = await Promise.all([getAuthContext(), getSizeFinderCategories()]);
    const profile = user ? await getSavedSizeProfile(user.id) : null;
    return apiSuccess({ categories: categories.filter((category) => category.parent_id !== null), profile });
  } catch (error) { return handleApiError(error); }
}

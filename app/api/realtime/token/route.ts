import { apiSuccess, handleApiError } from "@/lib/api";
import { requireAdminContext, getAuthContext } from "@/modules/users/services/user.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const scope = new URL(request.url).searchParams.get("scope");
    const context = scope === "admin" ? await requireAdminContext() : await getAuthContext();
    const response = apiSuccess({
      enabled: false,
      authenticated: Boolean(context.user),
      access_token: null,
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

import { apiSuccess, handleApiError } from "@/lib/api";
import { computeAdminRevenueMetrics } from "@/lib/admin/metrics";
import { getAdminOrdersSnapshot } from "@/modules/admin/services";
import { requireAdminContext } from "@/modules/users/services/user.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdminContext();
    const snapshot = await getAdminOrdersSnapshot(150);
    const metrics = computeAdminRevenueMetrics(snapshot.orders, snapshot.payments, snapshot.refunds);
    const response = apiSuccess({
      ...snapshot,
      metrics,
      synced_at: new Date().toISOString(),
    });
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

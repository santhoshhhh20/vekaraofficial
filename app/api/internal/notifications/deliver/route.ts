import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { env } from "@/lib/env";
import { deliverOutboxRow } from "@/modules/notifications/services";

const bodySchema = z.object({ id: z.string().uuid() });
export async function POST(request: Request) {
  const expected = env.CRON_SECRET;
  if (!expected || request.headers.get("x-dispatch-secret") !== expected) return apiError("UNAUTHORIZED", "Dispatcher authentication failed.", 401);
  try {
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) return apiError("VALIDATION_ERROR", "Outbox row ID is invalid.", 400);
    return apiSuccess(await deliverOutboxRow(parsed.data.id));
  } catch (error) { return handleApiError(error); }
}

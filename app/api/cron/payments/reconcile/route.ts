import { timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { env } from "@/lib/env";
import { reconcilePendingCashfreePayments } from "@/modules/payments/services/payments.service";
export async function GET(request: NextRequest) {
  if (!env.CRON_SECRET) return apiError("CRON_NOT_CONFIGURED", "Payment reconciliation is not configured.", 503);
  const authorization = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${env.CRON_SECRET}`;
  const suppliedBytes = Buffer.from(authorization); const expectedBytes = Buffer.from(expected);
  if (suppliedBytes.length !== expectedBytes.length || !timingSafeEqual(suppliedBytes, expectedBytes)) return apiError("UNAUTHORIZED", "A valid scheduled-job credential is required.", 401);
  try { return apiSuccess(await reconcilePendingCashfreePayments()); }
  catch (error) { return handleApiError(error); }
}

import { apiError, apiSuccess } from "@/lib/api";
import { env } from "@/lib/env";
import { createHealthClient } from "@/lib/supabase/health-client";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { error } = await createHealthClient().rpc("health_check");
    if (error) return apiError("DATABASE_UNAVAILABLE", "Database connectivity check failed.", 503);
    return apiSuccess({ version: env.APP_VERSION, database: "ok" as const });
  } catch { return apiError("DATABASE_UNAVAILABLE", "Database connectivity check failed.", 503); }
}

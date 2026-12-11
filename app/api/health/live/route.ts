import { apiSuccess } from "@/lib/api";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export function GET() {
  const response = apiSuccess({
    status: "live" as const,
    version: env.APP_VERSION,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

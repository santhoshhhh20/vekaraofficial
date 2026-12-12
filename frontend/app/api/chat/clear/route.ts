import type { NextRequest } from "next/server";
import { apiError, apiSuccess } from "@/lib/api";
import { hasValidSameOrigin } from "@/lib/security/request";
import { clearChatHistoryForSession } from "@/modules/chat/service";
import { resolveExistingChatSession } from "@/modules/chat/session";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasValidSameOrigin(request)) {
    const response = apiError("FORBIDDEN", "Origin is not allowed.", 403);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  try {
    const session = await resolveExistingChatSession(request);
    if (session) {
      await clearChatHistoryForSession(session.id);
    }
    const response = apiSuccess({ cleared: true });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    console.error("[chat.clear] failed", { message: error instanceof Error ? error.message : "unknown" });
    const response = apiError("INTERNAL_SERVER_ERROR", "Unable to clear chat.", 500);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
}

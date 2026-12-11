import type { NextRequest } from "next/server";
import { apiError, apiSuccess } from "@/lib/api";
import { getChatSessionHistory } from "@/modules/chat/service";
import { resolveExistingChatSession } from "@/modules/chat/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await resolveExistingChatSession(request);
    const messages = session ? await getChatSessionHistory(session.id) : [];
    const response = apiSuccess({ messages });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    console.error("[chat.history] failed", { message: error instanceof Error ? error.message : "unknown" });
    const response = apiError("INTERNAL_SERVER_ERROR", "Unable to load chat history.", 500);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
}

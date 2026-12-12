import { NextResponse, type NextRequest } from "next/server";
import { apiError, apiValidationError } from "@/lib/api";
import { env } from "@/lib/env";
import { hasValidSameOrigin } from "@/lib/security/request";
import { ChatMessageInputSchema, type ChatStreamEvent } from "@/modules/chat/schemas";
import {
  checkSessionRateLimits,
  getChatRuntimeConfig,
  streamChatTurn,
  validateIncomingChatMessage,
} from "@/modules/chat/service";
import { CHAT_SESSION_COOKIE, CHAT_SESSION_MAX_AGE_SECONDS, getOrCreateChatSession } from "@/modules/chat/session";
import { getAuthContext } from "@/modules/users/services/user.service";

export const dynamic = "force-dynamic";

function noStoreJson(response: NextResponse) {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function encodeSseEvent(event: ChatStreamEvent): string {
  switch (event.type) {
    case "token":
      return `event: token\ndata: ${JSON.stringify({ text: event.text })}\n\n`;
    case "handoff":
      return `event: handoff\ndata: ${JSON.stringify({ url: event.url, reason: event.reason })}\n\n`;
    case "done":
      return `event: done\ndata: ${JSON.stringify({ messageId: event.messageId })}\n\n`;
    case "error":
      return `event: error\ndata: ${JSON.stringify({ code: event.code, message: event.message })}\n\n`;
  }
}

export async function POST(request: NextRequest) {
  if (!hasValidSameOrigin(request)) {
    return noStoreJson(apiError("FORBIDDEN", "Origin is not allowed.", 403));
  }

  const config = await getChatRuntimeConfig();
  if (!config.enabled) {
    return noStoreJson(apiError("CHAT_DISABLED", "Chat assistant is unavailable right now.", 404));
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return noStoreJson(apiError("INVALID_JSON", "Invalid request body.", 400));
  }

  const parsedBody = ChatMessageInputSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return noStoreJson(apiValidationError(parsedBody.error));
  }

  const preGuard = validateIncomingChatMessage(parsedBody.data.message);
  if (!preGuard.ok) {
    return noStoreJson(apiError(preGuard.code, preGuard.message, 400));
  }

  let userId: string | null = null;
  try {
    const auth = await getAuthContext();
    userId = auth.user?.id ?? null;
  } catch {
    userId = null;
  }

  const { session, newCookieToken, ipHash } = await getOrCreateChatSession(request, userId);

  const rateResult = await checkSessionRateLimits(ipHash, session.id, config);
  if (!rateResult.allowed) {
    return NextResponse.json(
      {
        ok: false,
        data: null,
        error: {
          code: "RATE_LIMITED",
          message: rateResult.message,
          retryAfterSeconds: rateResult.retryAfterSeconds,
        },
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(rateResult.retryAfterSeconds),
        },
      },
    );
  }

  let storeHost: string | undefined;
  try {
    storeHost = new URL(env.NEXT_PUBLIC_APP_URL).host;
  } catch {
    storeHost = undefined;
  }

  const reducedMotion = request.headers.get("x-reduced-motion") === "1";
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of streamChatTurn({
          session,
          rawMessage: parsedBody.data.message,
          config,
          storeHost,
          reducedMotion,
          signal: request.signal,
        })) {
          if (request.signal.aborted) break;
          controller.enqueue(encoder.encode(encodeSseEvent(event)));
        }
      } catch {
        if (!request.signal.aborted) {
          controller.enqueue(
            encoder.encode(
              encodeSseEvent({
                type: "error",
                code: "STREAM_ERROR",
                message: "Unable to complete response right now.",
              }),
            ),
          );
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Stream may already be closed if client aborted.
        }
      }
    },
  });

  const response = new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
      Connection: "keep-alive",
    },
  });

  if (newCookieToken) {
    response.cookies.set({
      name: CHAT_SESSION_COOKIE,
      value: newCookieToken,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: CHAT_SESSION_MAX_AGE_SECONDS,
    });
  }

  return response;
}

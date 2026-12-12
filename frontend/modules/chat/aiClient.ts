import "server-only";
import { randomUUID } from "node:crypto";
import { env } from "@/lib/env";
import type { PromptTurn } from "./prompt";

export interface AdaptionCompletionRequest {
  instructions: string;
  input: PromptTurn[];
  signal?: AbortSignal;
}

export interface AdaptionCompletionResult {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

export class AiClientError extends Error {
  constructor(
    public readonly code: "AI_DISABLED" | "AI_TIMEOUT" | "AI_ABORTED" | "AI_UPSTREAM_ERROR",
    message: string,
    public readonly status?: number,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = "AiClientError";
  }
}

interface AdaptionResponsePayload {
  id?: string;
  model?: string;
  output_text?: string;
  output?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
}

function extractOutputText(payload: AdaptionResponsePayload): string {
  if (typeof payload.output_text === "string" && payload.output_text.trim()) {
    return payload.output_text;
  }

  if (Array.isArray(payload.output)) {
    const parts: string[] = [];
    for (const item of payload.output) {
      if (item.type !== "message" || !Array.isArray(item.content)) continue;
      for (const block of item.content) {
        if ((block.type === "output_text" || block.type === "text") && typeof block.text === "string") {
          parts.push(block.text);
        }
      }
    }
    return parts.join("\n").trim();
  }

  return "";
}

/**
 * Calls the Adaption REST Responses API (`POST /api/v1/responses`) from the server only.
 * Enforces CHAT_AI_TIMEOUT_MS and caller abort signals; never logs prompts, messages, or secrets.
 */
export async function generateChatReply(
  req: AdaptionCompletionRequest,
): Promise<AdaptionCompletionResult> {
  const apiKey = env.ADAPTION_API_KEY?.trim();
  if (!apiKey) {
    throw new AiClientError("AI_DISABLED", "AI assistant is not configured.");
  }

  const baseUrl = (env.ADAPTION_BASE_URL || "https://api.prod.adaptionlabs.ai/api/v1").replace(/\/+$/, "");
  const model = (env.ADAPTION_MODEL || "deepseek-v4-flash").trim();
  const timeoutMs = env.CHAT_AI_TIMEOUT_MS || 15_000;
  const requestId = randomUUID().slice(0, 8);

  const timeoutController = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    timeoutController.abort();
  }, timeoutMs);

  const onCallerAbort = () => {
    timeoutController.abort();
  };

  if (req.signal) {
    if (req.signal.aborted) {
      clearTimeout(timer);
      throw new AiClientError("AI_ABORTED", "Request aborted by client.", undefined, requestId);
    }
    req.signal.addEventListener("abort", onCallerAbort, { once: true });
  }

  const startedAt = Date.now();

  try {
    const response = await fetch(`${baseUrl}/responses`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        instructions: req.instructions,
        input: req.input,
        stream: false,
      }),
      signal: timeoutController.signal,
      cache: "no-store",
    });

    const latencyMs = Date.now() - startedAt;

    if (!response.ok) {
      console.error("[chat.aiClient] upstream error", {
        status: response.status,
        requestId,
        model,
        latencyMs,
      });
      throw new AiClientError(
        "AI_UPSTREAM_ERROR",
        "AI upstream service returned an error.",
        response.status,
        requestId,
      );
    }

    const data = (await response.json()) as AdaptionResponsePayload;
    const text = extractOutputText(data);

    return {
      text,
      model: data.model || model,
      inputTokens: Math.max(0, Math.round(data.usage?.input_tokens ?? 0)),
      outputTokens: Math.max(0, Math.round(data.usage?.output_tokens ?? 0)),
      latencyMs,
    };
  } catch (error) {
    if (error instanceof AiClientError) {
      throw error;
    }

    const latencyMs = Date.now() - startedAt;
    if (timedOut) {
      console.error("[chat.aiClient] timeout", { requestId, model, latencyMs });
      throw new AiClientError("AI_TIMEOUT", "AI request timed out.", 504, requestId);
    }

    if (req.signal?.aborted) {
      throw new AiClientError("AI_ABORTED", "Request aborted by client.", undefined, requestId);
    }

    console.error("[chat.aiClient] transport error", { requestId, model, latencyMs });
    throw new AiClientError("AI_UPSTREAM_ERROR", "AI service unavailable.", 502, requestId);
  } finally {
    clearTimeout(timer);
    if (req.signal) {
      req.signal.removeEventListener("abort", onCallerAbort);
    }
  }
}

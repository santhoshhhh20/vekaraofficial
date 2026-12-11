import "server-only";
import { hitRateLimitRpc } from "./repo";

export interface ChatRateLimitsConfig {
  ipPerMinute: number;
  sessionPerMinute: number;
  sessionPerHour: number;
}

export type ChatRateCheckResult =
  | { allowed: true }
  | {
      allowed: false;
      limitKind: "ip_per_minute" | "session_per_minute" | "session_per_hour";
      retryAfterSeconds: number;
      message: string;
    };

export function secondsUntilNextWindow(windowSeconds: number, nowMs: number = Date.now()): number {
  const epochSeconds = Math.floor(nowMs / 1000);
  const remaining = windowSeconds - (epochSeconds % windowSeconds);
  return Math.max(1, remaining);
}

/**
 * Evaluates IP per-minute, session per-minute, and session per-hour limits in strict
 * order using injected RPC checks (defaulting to repo.hitRateLimitRpc).
 */
export async function enforceChatRateLimits(
  input: {
    ipHash: string;
    sessionId: string;
    config: ChatRateLimitsConfig;
  },
  hitFn: (key: string, limit: number, windowSeconds: number) => Promise<boolean> = hitRateLimitRpc,
): Promise<ChatRateCheckResult> {
  const ipOk = await hitFn(`ip:${input.ipHash}`, input.config.ipPerMinute, 60);
  if (!ipOk) {
    return {
      allowed: false,
      limitKind: "ip_per_minute",
      retryAfterSeconds: secondsUntilNextWindow(60),
      message: "You are sending messages quickly. Please wait a minute and try again.",
    };
  }

  const sessMinOk = await hitFn(`sess-m:${input.sessionId}`, input.config.sessionPerMinute, 60);
  if (!sessMinOk) {
    return {
      allowed: false,
      limitKind: "session_per_minute",
      retryAfterSeconds: secondsUntilNextWindow(60),
      message: "You are sending messages quickly. Please wait a minute and try again.",
    };
  }

  const sessHourOk = await hitFn(`sess-h:${input.sessionId}`, input.config.sessionPerHour, 3600);
  if (!sessHourOk) {
    return {
      allowed: false,
      limitKind: "session_per_hour",
      retryAfterSeconds: secondsUntilNextWindow(3600),
      message: "You are sending messages quickly. Please wait a bit before starting another message.",
    };
  }

  return { allowed: true };
}

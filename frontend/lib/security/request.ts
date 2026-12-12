import "server-only";
import { createHmac } from "node:crypto";
import { env } from "@/lib/env";
import { createServiceSupabaseClient } from "@/lib/supabase/server-client";
import { extractClientIp, isAllowedRequestOrigin } from "@/lib/security/proxy-headers";

export function hasValidSameOrigin(request: Request) {
  return isAllowedRequestOrigin(
    request.headers.get("origin"),
    env.NEXT_PUBLIC_APP_URL,
    env.ADDITIONAL_ALLOWED_ORIGINS,
  );
}

export function resolveRequestOrigin(request: Request): string {
  const originHeader = request.headers.get("origin")?.trim();
  if (
    originHeader &&
    isAllowedRequestOrigin(originHeader, env.NEXT_PUBLIC_APP_URL, env.ADDITIONAL_ALLOWED_ORIGINS)
  ) {
    return originHeader.replace(/\/+$/, "");
  }
  return env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
}

export function hashPrivateIdentifier(value: string) {
  const secretKey = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secretKey) throw new Error("Rate limiter is not configured.");
  return createHmac("sha256", secretKey).update(value).digest("hex");
}

export async function isRateLimited(scope: string, keyParts: string[], windowSeconds: number, limit: number) {
  const clientKey = keyParts.join("\u0000");
  const { data, error } = await createServiceSupabaseClient().rpc("consume_rate_limit", {
    p_scope: scope, p_key_hash: hashPrivateIdentifier(clientKey), p_window_seconds: windowSeconds, p_limit: limit,
  });
  if (error) throw error;
  return data !== true;
}

export function clientAddressKey(request: Request) {
  const ip = extractClientIp(request.headers, env.TRUSTED_PROXY_HEADERS, env.CLOUDFLARE_ORIGIN_SECRET, process.env.VERCEL === "1");
  return `ip:${ip}`;
}

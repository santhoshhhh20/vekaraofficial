import { isIP } from "node:net";
const SAFE_HOST_PATTERN = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/;

/**
 * Extracts a validated client IP address. Only honors forwarded headers
 * (CF-Connecting-IP, X-Forwarded-For) when explicitly trusted behind a
 * configured load balancer or reverse proxy.
 */
export function extractClientIp(headers: Headers, trustForwarded = false, originSecret?: string, onVercel = false): string {
  // A direct request to Railway can supply every forwarded header.
  // Vercel overwrites X-Forwarded-For before invoking the application.
  const trustedRailwayProxy = trustForwarded && hasTrustedOriginHeader(headers, originSecret);
  const candidates = onVercel
    ? [headers.get("x-forwarded-for")?.split(",")[0]]
    : trustedRailwayProxy
    ? [
        headers.get("cf-connecting-ip"),
        headers.get("x-real-ip"),
        headers.get("x-forwarded-for")?.split(",")[0],
      ]
    : [];

  for (const raw of candidates) {
    const clean = raw?.trim();
    if (clean && isIP(clean) !== 0) {
      return clean;
    }
  }
  return "unknown";
}

export function hasTrustedOriginHeader(headers: Headers, originSecret?: string): boolean {
  return Boolean(originSecret) && headers.get("x-vekara-origin-secret") === originSecret;
}

export function requiresTrustedOriginHeader(nodeEnv?: string, deploymentTarget?: string, vercel?: string): boolean {
  return nodeEnv === "production" && !["cloudflare-workers", "render"].includes(deploymentTarget ?? "") && vercel !== "1";
}

export function parseAllowedOrigins(primaryAppUrl: string, additionalOriginsCsv?: string): string[] {
  const seen = new Set<string>();
  const rawList = [
    primaryAppUrl,
    ...(additionalOriginsCsv ? additionalOriginsCsv.split(",") : []),
  ];

  for (const raw of rawList) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    try {
      seen.add(new URL(trimmed).origin);
    } catch {
      // Ignore malformed optional origin entries cleanly.
    }
  }

  return [...seen];
}

export function isAllowedRequestOrigin(
  originHeader: string | null,
  primaryAppUrl: string,
  additionalOriginsCsv?: string,
): boolean {
  if (!originHeader) return false;
  try {
    const requestOrigin = new URL(originHeader).origin;
    const allowed = parseAllowedOrigins(primaryAppUrl, additionalOriginsCsv);
    return allowed.includes(requestOrigin);
  } catch {
    return false;
  }
}

/**
 * Reconstructs the public external URL for Edge/Node middleware redirects when running
 * behind a TLS-terminating reverse proxy or load balancer.
 */
export function resolveCanonicalRequestUrl(requestUrl: string, headers: Headers): URL {
  const parsed = new URL(requestUrl);
  const forwardedProtoRaw = headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const forwardedHostRaw = (headers.get("x-forwarded-host") ?? headers.get("host"))
    ?.split(",")[0]
    ?.trim();

  if (forwardedProtoRaw === "http" || forwardedProtoRaw === "https") {
    parsed.protocol = `${forwardedProtoRaw}:`;
  }
  if (forwardedHostRaw && SAFE_HOST_PATTERN.test(forwardedHostRaw)) {
    const colonIdx = forwardedHostRaw.lastIndexOf(":");
    if (colonIdx > 0 && /^\d+$/.test(forwardedHostRaw.slice(colonIdx + 1))) {
      parsed.hostname = forwardedHostRaw.slice(0, colonIdx);
      parsed.port = forwardedHostRaw.slice(colonIdx + 1);
    } else {
      parsed.hostname = forwardedHostRaw;
      parsed.port = "";
    }
  }
  return parsed;
}

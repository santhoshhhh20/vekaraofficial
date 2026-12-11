/** Extracts Unix seconds session-issue timestamp from Supabase JWT claims (`auth_time`, `amr`, or `iat`). */
export function extractSessionTimestampSeconds(claims: Record<string, unknown> | null | undefined): number | null {
  if (!claims) return null;
  if (typeof claims.auth_time === "number" && Number.isFinite(claims.auth_time)) return claims.auth_time;
  if (Array.isArray(claims.amr) && claims.amr.length > 0) {
    const first = claims.amr[0];
    if (first && typeof first === "object" && "timestamp" in first && typeof (first as { timestamp?: unknown }).timestamp === "number") {
      return (first as { timestamp: number }).timestamp;
    }
  }
  if (typeof claims.iat === "number" && Number.isFinite(claims.iat)) return claims.iat;
  return null;
}

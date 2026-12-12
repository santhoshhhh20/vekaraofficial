const startedAt = Date.now();
const log = (event, fields = {}) => console.log(JSON.stringify({ event, job: "payment-reconciliation", ...fields }));
const target = process.env.RECONCILE_TARGET_URL;
const secret = process.env.CRON_SECRET;

try {
  if (!target || !secret) throw new Error("RECONCILE_TARGET_URL and CRON_SECRET are required");
  const url = new URL("/api/cron/payments/reconcile", target);
  const privateTarget = url.hostname.endsWith(".railway.internal");
  const localTarget = process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if (!(["https:", "http:"].includes(url.protocol) && (privateTarget || localTarget))) {
    throw new Error("Reconciliation target must use Railway private networking");
  }
  log("started");
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${secret}`, "x-vekara-origin-secret": process.env.CLOUDFLARE_ORIGIN_SECRET ?? "" },
    signal: AbortSignal.timeout(120_000),
    cache: "no-store",
  });
  const body = await response.json();
  if (!response.ok || body?.ok !== true || !body.data || !Number.isInteger(body.data.errors)) {
    throw new Error(`Reconciliation endpoint failed with HTTP ${response.status}`);
  }
  const { checked, updated, errors } = body.data;
  log("finished", { checked, updated, errors, duration_ms: Date.now() - startedAt });
  if (errors > 0) process.exitCode = 1;
} catch (error) {
  log("failed", { reason: error instanceof Error ? error.message : "Unknown failure", duration_ms: Date.now() - startedAt });
  process.exitCode = 1;
}

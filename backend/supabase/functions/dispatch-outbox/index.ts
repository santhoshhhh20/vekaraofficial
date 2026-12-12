import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "content-type": "application/json" };
Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response(JSON.stringify({ ok: false, error: { code: "METHOD_NOT_ALLOWED", message: "POST required." } }), { status: 405, headers: cors });
  const secret = Deno.env.get("DISPATCH_SECRET");
  const origin = Deno.env.get("APP_ORIGIN");
  const projectUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || request.headers.get("x-dispatch-secret") !== secret) return new Response(JSON.stringify({ ok: false, error: { code: "UNAUTHORIZED", message: "Dispatcher authentication failed." } }), { status: 401, headers: cors });
  if (!origin || !projectUrl || !serviceKey) return new Response(JSON.stringify({ ok: false, error: { code: "NOT_CONFIGURED", message: "Dispatcher configuration is incomplete." } }), { status: 503, headers: cors });

  const supabase = createClient(projectUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: rows, error } = await supabase.rpc("claim_notification_outbox", { p_limit: 50 });
  if (error) return new Response(JSON.stringify({ ok: false, error: { code: "CLAIM_FAILED", message: "Could not claim outbox rows." } }), { status: 503, headers: cors });

  const outcomes: { id: string; delivered: boolean }[] = [];
  for (const row of rows ?? []) {
    try {
      const response = await fetch(new URL("/api/internal/notifications/deliver", origin), {
        method: "POST",
        headers: { "content-type": "application/json", "x-dispatch-secret": secret },
        body: JSON.stringify({ id: row.id }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new Error("delivery endpoint returned a failure");
      outcomes.push({ id: row.id, delivered: true });
    } catch {
      // Delivery endpoint couldn't acknowledge the row, so release the lease through the common retry policy.
      await supabase.rpc("finish_notification_attempt", { p_id: row.id, p_success: false, p_error: "Delivery endpoint unavailable." });
      outcomes.push({ id: row.id, delivered: false });
    }
  }
  return new Response(JSON.stringify({ ok: true, data: { claimed: rows?.length ?? 0, outcomes } }), { status: 200, headers: cors });
});

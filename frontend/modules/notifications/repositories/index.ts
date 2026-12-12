import "server-only";
import { createServiceSupabaseClient } from "@/lib/supabase/server-client";

const db = () => createServiceSupabaseClient();
export type OutboxRow = { id: string; event_type: string; channel: "email" | "whatsapp" | "sheet"; recipient: string; payload: Record<string, unknown>; status: string; attempts: number; idempotency_key: string };

export async function getOutboxRow(id: string) {
  const { data, error } = await db().from("notifications_outbox").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as OutboxRow | null;
}

export async function claimOutboxRowForDelivery(id: string): Promise<
  | { state: "claimed"; row: OutboxRow }
  | { state: "already_sent"; row: OutboxRow }
  | { state: "in_progress"; row: OutboxRow }
  | { state: "dead"; row: OutboxRow }
  | { state: "not_found" }
> {
  const current = await getOutboxRow(id);
  if (!current) return { state: "not_found" };
  if (current.status === "sent") return { state: "already_sent", row: current };
  if (current.status === "dead") return { state: "dead", row: current };
  if (current.status === "processing") {
    return { state: "claimed", row: current };
  }

  const { data: claimed, error } = await db()
    .from("notifications_outbox")
    .update({
      status: "processing",
      attempts: current.attempts + 1,
      locked_until: new Date(Date.now() + 5 * 60_000).toISOString(),
    })
    .eq("id", id)
    .eq("status", current.status)
    .eq("attempts", current.attempts)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!claimed) {
    const latest = await getOutboxRow(id);
    if (!latest) return { state: "not_found" };
    if (latest.status === "sent") return { state: "already_sent", row: latest };
    return { state: "in_progress", row: latest };
  }
  return { state: "claimed", row: claimed as OutboxRow };
}
export async function listOrderEmailOutboxRows(orderId: string) {
  const { data, error } = await db()
    .from("notifications_outbox")
    .select("*")
    .eq("channel", "email")
    .contains("payload", { order_id: orderId })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as OutboxRow[];
}
export async function finishAttempt(id: string, result: { success: boolean; error?: string; sid?: string; providerStatus?: string }) {
  const { data, error } = await db().rpc("finish_notification_attempt", { p_id: id, p_success: result.success, p_error: result.error ?? null, p_provider_message_sid: result.sid ?? null, p_provider_status: result.providerStatus ?? null });
  if (error) throw error;
  return data;
}
export async function updateTwilioStatus(sid: string, status: string, errorCode?: string) {
  const { data, error } = await db().rpc("update_twilio_outbox_status", { p_message_sid: sid, p_status: status, p_error_code: errorCode ?? null });
  if (error) throw error;
  return data;
}
export async function updateOutboxStatusByTwilio(sid: string, status: string, errorCode?: string) { return updateTwilioStatus(sid, status, errorCode); }

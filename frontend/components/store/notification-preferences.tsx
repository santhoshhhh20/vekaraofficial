"use client";
import { useEffect, useState } from "react";

type Preferences = { whatsapp_opt_in: boolean; email_updates_opt_in: boolean };
export function NotificationPreferences() {
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => { void fetch("/api/account/notification-preferences").then((response) => response.json()).then((result: { data?: Preferences }) => { if (result.data) setPreferences(result.data); }).catch(() => setMessage("Could not load notification preferences.")); }, []);
  async function update(next: Preferences) {
    setMessage("");
    const response = await fetch("/api/account/notification-preferences", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(next) });
    const result = await response.json() as { ok: boolean; error?: { message: string } };
    if (!response.ok || !result.ok) { setMessage(result.error?.message ?? "Could not save preferences."); return; }
    setPreferences(next); setMessage("Preferences saved.");
  }
  if (!preferences) return <section aria-busy="true"><h2 className="text-lg font-medium">Notification preferences</h2><p>Loading…</p></section>;
  return <section className="space-y-3"><h2 className="text-lg font-medium">Notification preferences</h2>
    <label className="flex gap-2"><input type="checkbox" checked={preferences.whatsapp_opt_in} onChange={(event) => void update({ ...preferences, whatsapp_opt_in: event.target.checked })} /> WhatsApp updates</label>
    <label className="flex gap-2"><input type="checkbox" checked={preferences.email_updates_opt_in} onChange={(event) => void update({ ...preferences, email_updates_opt_in: event.target.checked })} /> Email updates</label>
    <p className="text-sm">Transactional emails about orders, delivery, cancellation, and refunds are always sent.</p>{message && <p role="status">{message}</p>}
  </section>;
}

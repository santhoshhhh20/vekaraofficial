"use client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createRealtimeBrowserClient } from "@/lib/supabase/browser-client";

export function startRealtimeSubscription(topic: string, register: (channel: RealtimeChannel) => RealtimeChannel, options: { authScope?: "user" | "admin" } = {}) {
  const client = createRealtimeBrowserClient();
  let channel: RealtimeChannel | null = null;
  let timer: number | undefined;
  let delay = 1000;
  let stopped = false;
  const connect = async () => {
    if (stopped || !navigator.onLine) return;
    if (options.authScope) {
      try {
        const response = await fetch(`/api/realtime/token${options.authScope === "admin" ? "?scope=admin" : ""}`, { cache: "no-store" });
        const result = await response.json() as { ok: boolean; data?: { enabled?: boolean; access_token: string | null } };
        if (!response.ok || !result.ok) throw new Error("Realtime authentication failed.");
        if (!result.data?.enabled || !result.data.access_token) {
          return;
        }
        client.realtime.setAuth(result.data.access_token);
      } catch {
        if (timer !== undefined) window.clearTimeout(timer);
        timer = window.setTimeout(() => { void connect(); }, delay);
        delay = Math.min(delay * 2, 30000);
        return;
      }
    }
    if (stopped) return;
    if (channel) void client.removeChannel(channel);
    channel = register(client.channel(topic)).subscribe((status) => {
      if (status === "SUBSCRIBED") { delay = 1000; return; }
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        if (timer !== undefined) window.clearTimeout(timer);
        timer = window.setTimeout(() => { void connect(); }, delay);
        delay = Math.min(delay * 2, 30000);
      }
    });
  };
  const online = () => { if (timer !== undefined) window.clearTimeout(timer); void connect(); };
  window.addEventListener("online", online);
  void connect();
  return () => {
    stopped = true;
    window.removeEventListener("online", online);
    if (timer !== undefined) window.clearTimeout(timer);
    if (channel) void client.removeChannel(channel);
  };
}

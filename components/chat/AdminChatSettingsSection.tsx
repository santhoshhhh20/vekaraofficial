"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { MessageSquare, ArrowUpRight } from "lucide-react";
import { saveChatSettingsAction } from "@/app/(admin)/admin/chat/actions";

interface AdminChatSettingsSectionProps {
  initialSettings: Array<{ key: string; value: unknown }>;
}

function readBool(settings: Array<{ key: string; value: unknown }>, key: string, fallback: boolean): boolean {
  const found = settings.find((item) => item.key === key)?.value;
  if (typeof found === "boolean") return found;
  if (typeof found === "string") {
    const lower = found.trim().toLowerCase();
    if (lower === "false" || lower === "0") return false;
    if (lower === "true" || lower === "1") return true;
  }
  return fallback;
}

function readNum(settings: Array<{ key: string; value: unknown }>, key: string, fallback: number): number {
  const found = settings.find((item) => item.key === key)?.value;
  if (typeof found === "number" && Number.isFinite(found)) return found;
  if (typeof found === "string" && /^\d+$/.test(found.trim())) return Number(found.trim());
  return fallback;
}

export function AdminChatSettingsSection({ initialSettings }: AdminChatSettingsSectionProps) {
  const [chatEnabled, setChatEnabled] = useState(() => readBool(initialSettings, "chat_enabled", true));
  const [dailyCap, setDailyCap] = useState(() => readNum(initialSettings, "chat_ai_daily_cap", 1000));
  const [sessionPerMin, setSessionPerMin] = useState(() => readNum(initialSettings, "chat_session_per_minute", 6));
  const [sessionPerHour, setSessionPerHour] = useState(() => readNum(initialSettings, "chat_session_per_hour", 40));
  const [sessionMsgCap, setSessionMsgCap] = useState(() => readNum(initialSettings, "chat_session_message_cap", 60));
  const [ipPerMin, setIpPerMin] = useState(() => readNum(initialSettings, "chat_ip_per_minute", 30));
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setStatusMessage(null);
    setErrorMessage(null);

    startTransition(async () => {
      try {
        await saveChatSettingsAction({
          chat_enabled: chatEnabled,
          chat_ai_daily_cap: Number(dailyCap),
          chat_session_per_minute: Number(sessionPerMin),
          chat_session_per_hour: Number(sessionPerHour),
          chat_session_message_cap: Number(sessionMsgCap),
          chat_ip_per_minute: Number(ipPerMin),
        });
        setStatusMessage("AI chat settings saved.");
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "Failed to save AI chat settings.");
      }
    });
  }

  return (
    <section
      aria-labelledby="admin-ai-chat-settings-heading"
      className="rounded-xl border border-neutral-200 bg-white p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-4">
        <div className="flex items-start gap-3">
          <span
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg"
            style={{ background: "var(--brand-paper)", color: "var(--brand-navy)" }}
          >
            <MessageSquare size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 id="admin-ai-chat-settings-heading" className="text-lg font-semibold text-neutral-900">
              AI Chat
            </h2>
            <p className="text-sm text-neutral-600">
              Control storefront AI chat availability, daily DeepSeek request budget, and abuse rate limits.
            </p>
          </div>
        </div>

        <Link
          href="/admin/chat"
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"
          style={{ borderColor: "var(--brand-navy)", color: "var(--brand-navy)" }}
        >
          <span>Open AI Chat Console</span>
          <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>

      <form onSubmit={handleSave} className="mt-5 space-y-4">
        <label className="flex items-center gap-3 text-sm font-medium text-neutral-900">
          <input
            type="checkbox"
            checked={chatEnabled}
            onChange={(event) => setChatEnabled(event.target.checked)}
            className="h-4 w-4 rounded border-neutral-300"
          />
          <span>Enable AI chat launcher on storefront (master env CHAT_ENABLED must also be true)</span>
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block text-xs font-medium text-neutral-700">
            <span>Daily AI calls cap</span>
            <input
              type="number"
              min={0}
              max={100000}
              value={dailyCap}
              onChange={(event) => setDailyCap(Number(event.target.value))}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900"
            />
          </label>

          <label className="block text-xs font-medium text-neutral-700">
            <span>Session messages / minute</span>
            <input
              type="number"
              min={1}
              max={120}
              value={sessionPerMin}
              onChange={(event) => setSessionPerMin(Number(event.target.value))}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900"
            />
          </label>

          <label className="block text-xs font-medium text-neutral-700">
            <span>Session messages / hour</span>
            <input
              type="number"
              min={1}
              max={2000}
              value={sessionPerHour}
              onChange={(event) => setSessionPerHour(Number(event.target.value))}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900"
            />
          </label>

          <label className="block text-xs font-medium text-neutral-700">
            <span>Max messages per session</span>
            <input
              type="number"
              min={1}
              max={500}
              value={sessionMsgCap}
              onChange={(event) => setSessionMsgCap(Number(event.target.value))}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900"
            />
          </label>

          <label className="block text-xs font-medium text-neutral-700">
            <span>IP messages / minute</span>
            <input
              type="number"
              min={1}
              max={500}
              value={ipPerMin}
              onChange={(event) => setIpPerMin(Number(event.target.value))}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900"
            />
          </label>
        </div>

        {errorMessage ? <p className="text-xs font-medium text-red-700">{errorMessage}</p> : null}
        {statusMessage ? <p className="text-xs font-medium text-emerald-700">{statusMessage}</p> : null}

        <div>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            style={{ background: "var(--brand-navy)" }}
          >
            {isPending ? "Saving..." : "Save AI Chat Settings"}
          </button>
        </div>
      </form>
    </section>
  );
}

"use client";

import { Bell, X } from "lucide-react";
import { formatINR } from "@/lib/money";

export type LiveOrderAlert = {
  id: string;
  order_number: string;
  total_paise: number;
};

export function NewPaidOrderToast({
  alert,
  onOpenOrders,
  onDismiss,
}: {
  alert: LiveOrderAlert | null;
  onOpenOrders: (orderId: string) => void;
  onDismiss: () => void;
}) {
  if (!alert) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[999] flex max-w-sm items-start gap-3 rounded-2xl border border-neutral-900 bg-neutral-950 p-4 text-white shadow-2xl"
    >
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
        <Bell size={16} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold text-white">New order received</p>
        <p className="mt-0.5 text-xs text-neutral-300">
          {alert.order_number} · {formatINR(alert.total_paise)}
        </p>
        <button
          type="button"
          onClick={() => onOpenOrders(alert.id)}
          className="mt-2 inline-flex rounded-full bg-white px-3 py-1 text-xs font-semibold text-neutral-950 transition hover:bg-neutral-200"
        >
          View order
        </button>
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={onDismiss}
        className="rounded-full p-1 text-neutral-400 transition hover:bg-white/10 hover:text-white"
      >
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CheckCircle2, Clock, Package, ShieldCheck, Truck, XCircle } from "lucide-react";
import { formatINR } from "@/lib/money";
import { startRealtimeSubscription } from "@/lib/supabase/realtime";

type HistoryEntry = { id: string; to_status: string; created_at: string; note: string | null };
type OrderItem = { id: string; product_name: string; sku: string; size: string; color: string | null; quantity: number; price_paise: number };
type Order = {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  subtotal_paise: number;
  discount_paise: number;
  shipping_paise: number;
  tax_paise: number;
  total_paise: number;
  created_at: string;
  items?: OrderItem[];
  status_history: HistoryEntry[];
  shipments: { courier: string | null; awb: string | null; tracking_url: string | null }[];
};

const label = (status: string) => status.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase());
const STEPS = ["pending_payment", "paid", "confirmed", "packed", "shipped", "out_for_delivery", "delivered"] as const;

export function OrderTrackingLive({ initialOrder }: { initialOrder: Order }) {
  const [order, setOrder] = useState(initialOrder);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    const refreshOrder = async () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      try {
        const response = await fetch(`/api/orders/${initialOrder.id}`, { cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json() as { ok: boolean; data?: Order };
        if (active && result.ok && result.data?.id === initialOrder.id) setOrder(result.data);
      } catch {
        // Keep the last confirmed order state until the next refresh.
      }
    };
    const refreshInterval = window.setInterval(() => { void refreshOrder(); }, 10_000);
    const onVisibilityChange = () => { if (document.visibilityState === "visible") void refreshOrder(); };
    document.addEventListener("visibilitychange", onVisibilityChange);
    let stopRealtime: (() => void) | undefined;
    try {
      stopRealtime = startRealtimeSubscription(
        `order_tracking:${initialOrder.id}`,
        (channel) =>
          channel
            .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${initialOrder.id}` }, (payload) => {
              const record = payload.new as Partial<Order>;
              setOrder((current) => ({ ...current, status: record.status ?? current.status, payment_status: record.payment_status ?? current.payment_status }));
            })
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "order_status_history", filter: `order_id=eq.${initialOrder.id}` }, (payload) => {
              const row = payload.new as HistoryEntry;
              setOrder((current) =>
                current.status_history.some((entry) => entry.id === row.id)
                  ? current
                  : { ...current, status_history: [...current.status_history, row].sort((a, b) => a.created_at.localeCompare(b.created_at)) },
              );
            }),
        { authScope: "user" },
      );
    } catch {
      // The authenticated API refresh remains available without Realtime.
    }
    return () => {
      active = false;
      window.clearInterval(refreshInterval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stopRealtime?.();
    };
  }, [initialOrder.id]);

  const shipment = order.shipments[0];
  const stepIndex = Math.max(0, STEPS.indexOf(order.status as (typeof STEPS)[number]));
  const canCancel = ["pending_payment", "paid", "confirmed", "packed"].includes(order.status);

  async function cancelOrder() {
    setCancelBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/orders/${order.id}/cancel`, { method: "POST" });
      const result = (await response.json()) as {
        ok: boolean;
        data?: { email_notification?: { sent?: boolean; recipient?: string | null } | null };
        error?: { message?: string };
      };
      if (!response.ok || !result.ok) throw new Error(result.error?.message ?? "Could not cancel order.");
      setOrder((current) => ({ ...current, status: "cancelled" }));
      const mailSent = result.data?.email_notification?.sent;
      const recipient = result.data?.email_notification?.recipient;
      setNotice(
        mailSent
          ? `Order cancelled. Cancellation email sent${recipient ? ` to ${recipient}` : ""}. Any eligible refund will process back to your payment source.`
          : "Order cancelled. Any eligible refund will process back to your payment source.",
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not cancel order.");
    } finally {
      setCancelBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/orders" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#282B4A]">
          <ArrowLeft size={14} aria-hidden="true" /> All Orders
        </Link>
        {canCancel && (
          <button type="button" className="cta-pill cta-pill-outline-dark !min-h-10 !px-4 !text-xs" disabled={cancelBusy} onClick={() => void cancelOrder()}>
            <XCircle size={14} aria-hidden="true" />
            <span>{cancelBusy ? "Cancelling…" : "Cancel Order"}</span>
          </button>
        )}
      </div>

      {notice && (
        <p role="status" className="rounded-xl border border-[#E5E7EB] bg-white p-4 text-sm font-medium text-[#111827]">
          {notice}
        </p>
      )}

      <section className="orders-detail-card">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#282B4A]/10 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#282B4A]/65">Order {order.order_number}</p>
            <h2 className="mt-1 text-3xl font-bold text-[#282B4A]">{label(order.status)}</h2>
            <p className="mt-1 text-xs text-[#282B4A]/70">
              Placed {new Date(order.created_at).toLocaleString("en-IN")} · Payment: <strong>{label(order.payment_status)}</strong>
            </p>
          </div>
          <div className="text-right">
            <span className="text-xs uppercase tracking-widest text-[#282B4A]/60">Total Paid</span>
            <p className="text-2xl font-bold text-[#6D001A]">{formatINR(order.total_paise)}</p>
          </div>
        </div>

        {order.status !== "cancelled" && order.status !== "failed" && (
          <div className="orders-stepper mt-6" aria-label="Delivery progress">
            {STEPS.map((step, index) => (
              <div key={step} className={`orders-step ${index <= stepIndex ? "is-complete" : ""}`}>
                <span className="orders-step-dot">{index <= stepIndex ? <CheckCircle2 size={14} /> : <Clock size={12} />}</span>
                <span>{label(step)}</span>
              </div>
            ))}
          </div>
        )}

        {shipment && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E7EB] bg-white p-4">
            <div className="flex items-center gap-3">
              <Truck size={20} className="text-[#6D001A]" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-[#282B4A]">{shipment.courier ?? "Dispatched Courier"}</p>
                <p className="text-xs text-[#282B4A]/75">AWB / Consignment: {shipment.awb ?? "Updating"}</p>
              </div>
            </div>
            {shipment.tracking_url && (
              <a className="cta-pill cta-pill-dark !min-h-10 !px-4 !text-xs" href={shipment.tracking_url} rel="noreferrer" target="_blank">
                <span>Live Courier Tracking</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="orders-detail-card">
          <div className="mb-4 flex items-center gap-2">
            <Package size={18} className="text-[#282B4A]" aria-hidden="true" />
            <h3 className="text-lg font-bold text-[#282B4A]">Tracking Timeline</h3>
          </div>
          <ol aria-live="polite" className="space-y-4 border-l-2 border-[#282B4A]/20 pl-5">
            {order.status_history.map((entry) => (
              <li key={entry.id} className="relative">
                <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full bg-[#6D001A]" />
                <p className="font-semibold text-[#282B4A]">{label(entry.to_status)}</p>
                <time className="text-xs text-[#282B4A]/70" dateTime={entry.created_at}>
                  {new Date(entry.created_at).toLocaleString("en-IN")}
                </time>
                {entry.note && <p className="mt-1 text-xs text-[#282B4A]/85">{entry.note}</p>}
              </li>
            ))}
          </ol>
        </section>

        <section className="orders-detail-card">
          <div className="mb-4 flex items-center gap-2">
            <ShieldCheck size={18} className="text-[#282B4A]" aria-hidden="true" />
            <h3 className="text-lg font-bold text-[#282B4A]">Order Summary</h3>
          </div>
          {order.items && order.items.length > 0 && (
            <ul className="mb-4 space-y-2.5 border-b border-[#282B4A]/10 pb-4 text-sm">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-2">
                  <span>
                    {item.product_name} · <strong>{item.size}</strong> × {item.quantity}
                  </span>
                  <strong>{formatINR(item.price_paise * item.quantity)}</strong>
                </li>
              ))}
            </ul>
          )}
          <dl className="space-y-1.5 text-sm text-[#282B4A]/80">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(order.subtotal_paise)}</dd></div>
            {order.discount_paise > 0 && <div className="flex justify-between text-[#6D001A]"><dt>Discount</dt><dd>-{formatINR(order.discount_paise)}</dd></div>}
            <div className="flex justify-between"><dt>Shipping</dt><dd>{order.shipping_paise ? formatINR(order.shipping_paise) : "Free"}</dd></div>
            <div className="flex justify-between"><dt>GST Included</dt><dd>{formatINR(order.tax_paise)}</dd></div>
            <div className="flex justify-between border-t border-[#282B4A]/15 pt-2 text-base font-bold text-[#282B4A]">
              <dt>Total</dt>
              <dd className="text-[#6D001A]">{formatINR(order.total_paise)}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}

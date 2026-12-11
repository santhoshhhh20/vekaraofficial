"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronDown, ChevronUp, Mail, PackageCheck, RefreshCw, ShieldCheck, Truck, X } from "lucide-react";
import { formatINR } from "@/lib/money";

export type ConfirmedOrderItem = {
  product_name: string;
  sku?: string;
  size: string;
  color?: string | null;
  quantity: number;
  price_paise: number;
};

export type EmailNotificationInfo = {
  sent: boolean;
  queued: boolean;
  recipient: string | null;
  from: string;
  subject: string;
  outbox_id: string | null;
  preview_html: string | null;
  reason?: string;
};

export type ConfirmedOrderModalData = {
  orderId: string;
  orderNumber: string;
  totalPaise: number | null;
  paymentId?: string | null;
  isTestMode?: boolean;
  email?: string;
  items?: ConfirmedOrderItem[];
  deliveryWindow: string;
  returnsWindow: number | null;
  isAuthenticated?: boolean;
  emailNotification?: EmailNotificationInfo | null;
};

export function OrderConfirmedModal({
  open,
  data,
  onClose,
}: {
  open: boolean;
  data: ConfirmedOrderModalData | null;
  onClose: () => void;
}) {
  const [showEmailPreview, setShowEmailPreview] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !data) return null;

  const trackHref = data.isAuthenticated
    ? `/orders/${data.orderId}`
    : `/orders?order_number=${encodeURIComponent(data.orderNumber)}${data.email ? `&contact=${encodeURIComponent(data.email)}` : ""}`;

  const recipient = data.emailNotification?.recipient ?? data.email ?? "your checkout email";

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-confirmed-title"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white text-neutral-900 shadow-2xl">
        <div className="overflow-y-auto p-6 sm:p-8 sm:pb-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close confirmation dialog"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 transition hover:border-neutral-900 hover:text-neutral-950"
        >
          <X size={16} aria-hidden="true" />
        </button>

        <div className="flex items-start gap-3.5 pr-8">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
            <CheckCircle2 size={24} aria-hidden="true" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-500">
              Payment received · Online transaction {data.isTestMode ? "(Test Mode)" : "Verified"}
            </p>
            <h2 id="order-confirmed-title" className="mt-1 text-2xl font-bold tracking-tight text-neutral-950">
              Your order is confirmed
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-neutral-600">
              Thank you for shopping with Vekara Men&apos;s Multibrand Showroom. Next: we inspect, pack, and dispatch
              from Udumalpet ({data.deliveryWindow}).
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-neutral-200 bg-white p-4 text-sm sm:grid-cols-3">
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Order number</span>
            <strong className="mt-0.5 block font-mono text-sm text-neutral-950">{data.orderNumber}</strong>
          </div>
          {typeof data.totalPaise === "number" && (
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Amount paid</span>
              <strong className="mt-0.5 block text-sm font-bold text-[#6D001A]">{formatINR(data.totalPaise)}</strong>
            </div>
          )}
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Status</span>
            <strong className="mt-0.5 inline-flex items-center gap-1 text-sm text-emerald-700">
              <PackageCheck size={14} aria-hidden="true" /> Confirmed
            </strong>
          </div>
          {data.paymentId && (
            <div className="col-span-2 border-t border-neutral-100 pt-2 sm:col-span-3">
              <span className="text-xs text-neutral-500">Transaction reference: </span>
              <span className="font-mono text-xs font-medium text-neutral-800">{data.paymentId}</span>
            </div>
          )}
        </div>

        {data.items && data.items.length > 0 && (
          <div className="mt-4 rounded-xl border border-neutral-200 bg-white p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">Confirmed items</p>
            <ul className="mt-2 divide-y divide-neutral-100 text-sm">
              {data.items.map((item, idx) => (
                <li key={`${item.sku ?? item.product_name}-${idx}`} className="flex items-center justify-between gap-3 py-2">
                  <div>
                    <p className="font-medium text-neutral-900">{item.product_name}</p>
                    <p className="text-xs text-neutral-500">
                      Size {item.size}
                      {item.color ? ` · ${item.color}` : ""} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold text-neutral-900">
                    {formatINR(Number(BigInt(item.price_paise) * BigInt(item.quantity)))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 rounded-xl border border-neutral-200 bg-white p-4">
          <div className="flex items-start gap-3">
            <Mail size={18} className="mt-0.5 shrink-0 text-neutral-900" aria-hidden="true" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold text-neutral-950">Order confirmation mail from Vekara</p>
              <p className="mt-0.5 text-xs leading-5 text-neutral-600">
                {data.emailNotification?.sent ? (
                  <>
                    Sent to <strong className="text-neutral-900">{recipient}</strong> from{" "}
                    <span className="font-medium">{data.emailNotification.from}</span>.
                  </>
                ) : (
                  <>
                    Prepared &amp; queued for <strong className="text-neutral-900">{recipient}</strong> in Vekara&apos;s
                    notifications outbox from <span className="font-medium">{data.emailNotification?.from ?? "vekarabrandfactoryofficial@gmail.com"}</span>.
                  </>
                )}
              </p>
              {data.emailNotification?.preview_html && (
                <button
                  type="button"
                  onClick={() => setShowEmailPreview((current) => !current)}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-neutral-900 underline underline-offset-4 hover:text-[#6D001A]"
                >
                  <span>{showEmailPreview ? "Hide confirmation email preview" : "Preview Vekara confirmation email"}</span>
                  {showEmailPreview ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
                </button>
              )}
            </div>
          </div>
          {showEmailPreview && data.emailNotification?.preview_html && (
            <div className="mt-3 overflow-hidden rounded-lg border border-neutral-200 bg-white">
              <div className="border-b border-neutral-200 bg-neutral-50 px-3 py-2 text-[11px] text-neutral-600">
                Subject: <strong className="text-neutral-900">{data.emailNotification.subject}</strong>
              </div>
              <iframe
                title="Vekara order confirmation email preview"
                sandbox=""
                srcDoc={data.emailNotification.preview_html}
                className="h-72 w-full bg-white"
              />
            </div>
          )}
        </div>
        </div>

        <div className="shrink-0 border-t border-neutral-200 bg-white px-6 py-4 sm:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={trackHref}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 text-sm font-semibold text-white transition hover:bg-[#6D001A]"
            >
              <Truck size={16} aria-hidden="true" />
              <span>Track your order</span>
            </Link>
            <Link
              href="/shop/all"
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-neutral-300 bg-white px-5 text-sm font-semibold text-neutral-900 transition hover:border-neutral-950"
            >
              Continue shopping
            </Link>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} aria-hidden="true" /> 100% Authentic Multibrand Showroom
            </span>
            <span className="inline-flex items-center gap-1.5">
              <RefreshCw size={14} aria-hidden="true" />{" "}
              {data.returnsWindow ? `${data.returnsWindow}-day easy returns` : "Easy showroom returns"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

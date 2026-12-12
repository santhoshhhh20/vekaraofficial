"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Clock, PackageCheck, Search, ShieldCheck, Truck } from "lucide-react";
import { formatINR } from "@/lib/money";
import { ArrowFillButton } from "@/components/ui/arrow-fill-button";

type Order = {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  total_paise: number;
  created_at: string;
};

type TrackedOrderResult = {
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
  items: { id: string; product_name: string; sku: string; size: string; color: string | null; quantity: number; price_paise: number }[];
  status_history: { id: string; to_status: string; note: string | null; created_at: string }[];
  shipments: { courier: string | null; awb: string | null; tracking_url: string | null; status: string }[];
};

const formatLabel = (status: string) => status.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase());

const TIMELINE_STEPS = ["pending_payment", "paid", "confirmed", "packed", "shipped", "out_for_delivery", "delivered"] as const;

export function CustomerOrders({
  initialOrderNumber = "",
  initialContact = "",
}: {
  initialOrderNumber?: string;
  initialContact?: string;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [contact, setContact] = useState(initialContact);
  const [lookupBusy, setLookupBusy] = useState(Boolean(initialOrderNumber && initialContact));
  const [lookupError, setLookupError] = useState("");
  const [tracked, setTracked] = useState<TrackedOrderResult | null>(null);

  useEffect(() => {
    void fetch("/api/orders", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          setUnauthenticated(true);
          return;
        }
        const result = (await response.json()) as { ok?: boolean; data?: { items?: Order[] } };
        if (result.ok) setOrders(result.data?.items ?? []);
      })
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (!initialOrderNumber || !initialContact) return;
    let active = true;
    void fetch("/api/orders/track", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order_number: initialOrderNumber, contact: initialContact }),
    })
      .then(async (response) => {
        const result = (await response.json()) as { ok: boolean; data?: TrackedOrderResult };
        if (active && response.ok && result.ok && result.data) setTracked(result.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLookupBusy(false);
      });
    return () => {
      active = false;
    };
  }, [initialOrderNumber, initialContact]);

  async function lookupOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLookupBusy(true);
    setLookupError("");
    setTracked(null);
    try {
      const response = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ order_number: orderNumber, contact }),
      });
      const result = (await response.json()) as { ok: boolean; data?: TrackedOrderResult; error?: { message?: string } };
      if (!response.ok || !result.ok || !result.data) {
        throw new Error(result.error?.message ?? "No matching order found.");
      }
      setTracked(result.data);
    } catch (error) {
      setLookupError(error instanceof Error ? error.message : "Could not locate order.");
    } finally {
      setLookupBusy(false);
    }
  }

  const activeStepIdx = tracked ? Math.max(0, TIMELINE_STEPS.indexOf(tracked.status as (typeof TIMELINE_STEPS)[number])) : -1;

  return (
    <div className="orders-hub-grid">
      <section className="orders-lookup-card" aria-label="Track order by order number">
        <div className="orders-card-head">
          <Search size={18} className="text-[#6D001A]" aria-hidden="true" />
          <div>
            <h2>Track by Order Number</h2>
            <p>Enter your Vekara Order ID and the checkout phone or email.</p>
          </div>
        </div>
        <form className="orders-lookup-form" onSubmit={(event) => void lookupOrder(event)}>
          <label className="sf-field">
            <span>Order Number</span>
            <input
              className="store-input"
              required
              placeholder="e.g. VK-20261203-1042"
              value={orderNumber}
              onChange={(event) => setOrderNumber(event.target.value)}
            />
          </label>
          <label className="sf-field">
            <span>Checkout Email or Phone</span>
            <input
              className="store-input"
              required
              placeholder="you@example.com or 9876543210"
              value={contact}
              onChange={(event) => setContact(event.target.value)}
            />
          </label>
          <ArrowFillButton
            as="button"
            type="submit"
            fullWidth
            btnText={lookupBusy ? "Searching…" : "Track Shipment Status"}
            disabled={lookupBusy}
          />
        </form>

        {lookupError && (
          <p role="alert" className="mt-4 rounded-lg border border-[#6D001A]/25 bg-[#6D001A]/5 px-3 py-2 text-xs font-medium text-[#6D001A]">
            {lookupError}
          </p>
        )}

        {tracked && (
          <div className="orders-tracked-result">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#282B4A]/10 pb-3">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#282B4A]/65">{tracked.order_number}</span>
                <h3 className="text-lg font-bold text-[#282B4A]">{formatLabel(tracked.status)}</h3>
              </div>
              <div className="text-right">
                <strong className="text-lg text-[#6D001A]">{formatINR(tracked.total_paise)}</strong>
                <span className="block text-xs text-[#282B4A]/70">Payment: {formatLabel(tracked.payment_status)}</span>
              </div>
            </div>

            {tracked.status !== "cancelled" && tracked.status !== "failed" && (
              <div className="orders-stepper" aria-label="Order progress milestones">
                {TIMELINE_STEPS.map((step, index) => (
                  <div key={step} className={`orders-step ${index <= activeStepIdx ? "is-complete" : ""}`}>
                    <span className="orders-step-dot">{index <= activeStepIdx ? <CheckCircle2 size={14} /> : <Clock size={12} />}</span>
                    <span>{formatLabel(step)}</span>
                  </div>
                ))}
              </div>
            )}

            {tracked.shipments[0] && (
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-3 text-xs">
                <strong>Courier Dispatch:</strong> {tracked.shipments[0].courier ?? "Assigned Courier"} · AWB{" "}
                <code>{tracked.shipments[0].awb ?? "Pending"}</code>
                {tracked.shipments[0].tracking_url && (
                  <a
                    href={tracked.shipments[0].tracking_url}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-2 inline-flex items-center gap-1 font-semibold text-[#6D001A] underline"
                  >
                    Courier Link <ArrowUpRight size={12} />
                  </a>
                )}
              </div>
            )}

            <ul className="space-y-2 text-xs text-[#282B4A]">
              {tracked.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-2 border-b border-[#282B4A]/10 pb-2">
                  <span>
                    {item.product_name} ({item.size}) × {item.quantity}
                  </span>
                  <strong>{formatINR(item.price_paise * item.quantity)}</strong>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="orders-account-card" aria-label="Signed-in customer orders">
        <div className="orders-card-head">
          <PackageCheck size={18} className="text-[#282B4A]" aria-hidden="true" />
          <div>
            <h2>Your Account Orders</h2>
            <p>Full order history, live Courier AWB updates &amp; GST totals.</p>
          </div>
        </div>

        {!loaded ? (
          <p className="py-8 text-sm text-[#282B4A]/70">Loading your order history…</p>
        ) : unauthenticated ? (
          <div className="orders-signin-box">
            <ShieldCheck size={24} className="text-[#282B4A]" aria-hidden="true" />
            <h3>Sign in to view all past orders</h3>
            <p>Access live real-time delivery status updates, return eligibility, and downloadable order details in one place.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <ArrowFillButton href="/login?next=%2Forders" btnText="Sign in with Email or OTP" size="md" />
              <Link href="/shop" className="cta-pill cta-pill-outline-dark">
                <span>Continue Shopping</span>
              </Link>
            </div>
          </div>
        ) : !orders.length ? (
          <div className="orders-signin-box">
            <Truck size={24} className="text-[#282B4A]" aria-hidden="true" />
            <h3>No orders placed yet</h3>
            <p>Explore our curated menswear showcase to place your first order.</p>
            <Link href="/shop" className="cta-pill cta-pill-dark mt-4">
              <span>Explore Collection</span>
            </Link>
          </div>
        ) : (
          <div className="orders-list-stack">
            {orders.map((order) => (
              <article key={order.id} className="orders-list-row">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-base text-[#282B4A]">{order.order_number}</strong>
                    <span className="orders-status-pill">{formatLabel(order.status)}</span>
                    <span className="orders-payment-pill">{formatLabel(order.payment_status)}</span>
                  </div>
                  <p className="text-xs text-[#282B4A]/70">
                    Placed {new Date(order.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <strong className="text-base text-[#6D001A]">{formatINR(order.total_paise)}</strong>
                  <Link className="cta-pill cta-pill-outline-dark !min-h-10 !px-4 !text-xs" href={`/orders/${order.id}`}>
                    <span>Track timeline</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

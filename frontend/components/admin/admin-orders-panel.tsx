"use client";

import { useMemo, useState } from "react";
import { Check, CheckCircle2, CreditCard, Mail, Package, Phone, RefreshCcw, Search, Truck } from "lucide-react";
import { changeAdminOrderStatus, createAdminShipment, initiateAdminRefund } from "@/app/(admin)/actions";
import { formatINR } from "@/lib/money";
import type { AdminRevenueMetrics } from "@/lib/admin/metrics";

export type AdminOrderRecord = {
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
  contact_snapshot: unknown;
  address_snapshot: unknown;
};

export type AdminOrderItemRecord = {
  id: string;
  order_id: string;
  product_name: string;
  sku: string;
  size: string;
  color: string | null;
  quantity: number;
  price_paise: number;
};

export type AdminPaymentRecord = {
  id: string;
  order_id: string;
  cashfree_order_id: string;
  cf_payment_id: string | null;
  method: string | null;
  amount_paise: number;
  status: string;
  created_at: string;
};

export type AdminRefundRecord = {
  id: string;
  order_id: string;
  amount_paise: number;
  reason: string | null;
  status: string;
  cashfree_refund_id: string | null;
  created_at: string;
};

export type AdminShipmentRecord = {
  id: string;
  order_id: string;
  courier: string | null;
  awb: string | null;
  tracking_url: string | null;
  status: string;
};

type PresetFilter = "all" | "needs_action" | "in_transit" | "delivered" | "cancelled";

const ORDER_PROGRESS_STEPS = ["paid", "confirmed", "packed", "shipped", "out_for_delivery", "delivered"] as const;

const COURIER_TRACKING_TEMPLATES: Record<string, (awb: string) => string> = {
  Delhivery: (code) => `https://www.delhivery.com/track/package/${encodeURIComponent(code)}`,
  BlueDart: (code) => `https://www.bluedart.com/tracking?trackFor=0&trackNo=${encodeURIComponent(code)}`,
  DTDC: (code) => `https://www.dtdc.in/tracking.asp?strCnno=${encodeURIComponent(code)}`,
  "India Post": (code) => `https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx?${encodeURIComponent(code)}`,
};

const nice = (text: string) => text.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());

export function AdminOrdersPanel({
  orders,
  items,
  payments,
  refunds,
  shipments,
  metrics,
  selectedOrderId,
  onSelectOrder,
  initialPreset = "all",
  onRefreshRequested,
}: {
  orders: AdminOrderRecord[];
  items: AdminOrderItemRecord[];
  payments: AdminPaymentRecord[];
  refunds: AdminRefundRecord[];
  shipments: AdminShipmentRecord[];
  metrics: AdminRevenueMetrics;
  selectedOrderId: string | null;
  onSelectOrder: (id: string) => void;
  initialPreset?: "all" | "needs_action";
  onRefreshRequested: () => Promise<void>;
}) {
  const [preset, setPreset] = useState<PresetFilter>(initialPreset);
  const [search, setSearch] = useState("");
  const [courier, setCourier] = useState("Delhivery");
  const [awb, setAwb] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [refundReason, setRefundReason] = useState("Customer requested refund");
  const [confirmingRefund, setConfirmingRefund] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [isError, setIsError] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (preset === "needs_action" && !["paid", "confirmed", "packed"].includes(order.status)) return false;
      if (preset === "in_transit" && !["shipped", "out_for_delivery"].includes(order.status)) return false;
      if (preset === "delivered" && order.status !== "delivered") return false;
      if (preset === "cancelled" && !["cancelled", "refunded", "failed"].includes(order.status)) return false;
      if (!q) return true;
      const contact = JSON.stringify(order.contact_snapshot ?? "").toLowerCase();
      return order.order_number.toLowerCase().includes(q) || contact.includes(q);
    });
  }, [orders, preset, search]);

  const activeOrder = orders.find((o) => o.id === selectedOrderId) ?? filtered[0] ?? null;
  const orderItems = items.filter((i) => i.order_id === activeOrder?.id);
  const orderPayments = payments.filter((p) => p.order_id === activeOrder?.id);
  const orderRefunds = refunds.filter((r) => r.order_id === activeOrder?.id);
  const orderShipments = shipments.filter((s) => s.order_id === activeOrder?.id);

  async function transition(
    orderId: string,
    toStatus: "confirmed" | "packed" | "out_for_delivery" | "delivered" | "cancelled" | "returned",
  ) {
    setBusy(true);
    setNotice("");
    setIsError(false);
    try {
      await changeAdminOrderStatus({ order_id: orderId, to_status: toStatus });
      await onRefreshRequested();
      setNotice(`Order updated to "${nice(toStatus)}".`);
    } catch (error) {
      setIsError(true);
      setNotice(error instanceof Error ? error.message : "Could not change order status.");
    } finally {
      setBusy(false);
    }
  }

  async function dispatchOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeOrder) return;
    const cleanAwb = awb.trim();
    const resolvedUrl =
      trackingUrl.trim() ||
      (COURIER_TRACKING_TEMPLATES[courier]?.(cleanAwb) ?? `https://vekara.in/track/${encodeURIComponent(cleanAwb)}`);
    setBusy(true);
    setNotice("");
    setIsError(false);
    try {
      await createAdminShipment({
        order_id: activeOrder.id,
        courier,
        awb: cleanAwb,
        tracking_url: resolvedUrl,
      });
      await onRefreshRequested();
      setAwb("");
      setTrackingUrl("");
      setNotice("Courier tracking added. Order marked as Shipped and customer email queued.");
    } catch (error) {
      setIsError(true);
      setNotice(error instanceof Error ? error.message : "Could not save shipment tracking.");
    } finally {
      setBusy(false);
    }
  }

  async function issueRefund() {
    if (!activeOrder) return;
    setBusy(true);
    setNotice("");
    setIsError(false);
    try {
      await initiateAdminRefund({
        order_id: activeOrder.id,
        amount_paise: activeOrder.total_paise,
        reason: refundReason.trim() || "Customer requested refund",
        idempotency_key: `admin-ref-${activeOrder.id}`,
      });
      await onRefreshRequested();
      setConfirmingRefund(false);
      setNotice("Refund request initiated cleanly.");
    } catch (error) {
      setIsError(true);
      setNotice(error instanceof Error ? error.message : "Could not initiate refund.");
    } finally {
      setBusy(false);
    }
  }

  const contact = (activeOrder?.contact_snapshot ?? {}) as { full_name?: string; email?: string; phone?: string };
  const address = (activeOrder?.address_snapshot ?? {}) as {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  const stepIndex = activeOrder ? ORDER_PROGRESS_STEPS.indexOf(activeOrder.status as (typeof ORDER_PROGRESS_STEPS)[number]) : -1;

  return (
    <section className="admin-panel-stack" aria-label="Orders and shipping">
      <div className="admin-kpi-grid">
        <article className="admin-kpi-card is-highlight">
          <span className="admin-kpi-icon">
            <CheckCircle2 size={18} />
          </span>
          <div>
            <small>Total Revenue Collected</small>
            <strong>{formatINR(metrics.net_received_paise)}</strong>
            <span>Gross online payments {formatINR(metrics.gross_paid_paise)}</span>
          </div>
        </article>
        <article className="admin-kpi-card">
          <span className="admin-kpi-icon">
            <CreditCard size={18} />
          </span>
          <div>
            <small>Paid Orders</small>
            <strong>{metrics.paid_orders_count}</strong>
            <span>Out of {metrics.total_orders} total orders</span>
          </div>
        </article>
        <article className="admin-kpi-card">
          <span className="admin-kpi-icon">
            <Package size={18} />
          </span>
          <div>
            <small>Ready to Pack &amp; Ship</small>
            <strong>{orders.filter((o) => ["paid", "confirmed", "packed"].includes(o.status)).length}</strong>
            <span>Waiting for showroom dispatch</span>
          </div>
        </article>
        <article className="admin-kpi-card">
          <span className="admin-kpi-icon">
            <RefreshCcw size={18} />
          </span>
          <div>
            <small>Delivered / Refunded</small>
            <strong>{metrics.delivered_orders_count} delivered</strong>
            <span>Refunded {formatINR(metrics.refunded_paise)}</span>
          </div>
        </article>
      </div>

      {notice && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            isError ? "border-red-200 bg-red-50 text-[#6D001A]" : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <Check size={16} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-3.5">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick order filters">
          {(
            [
              ["all", "All Orders"],
              ["needs_action", "Needs Action"],
              ["in_transit", "Shipped"],
              ["delivered", "Delivered"],
              ["cancelled", "Cancelled"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPreset(id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                preset === id
                  ? "bg-neutral-950 text-white"
                  : "border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="admin-search-input !min-w-[240px] flex-1 sm:max-w-xs">
          <Search size={15} aria-hidden="true" />
          <input
            placeholder="Search order # or customer name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      <div className="admin-orders-split">
        <div className="admin-orders-list">
          {filtered.length ? (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((order) => {
                  const cust = ((order.contact_snapshot ?? {}) as { full_name?: string }).full_name || "Customer";
                  return (
                    <tr
                      key={order.id}
                      className={order.id === activeOrder?.id ? "is-selected cursor-pointer" : "cursor-pointer"}
                      onClick={() => {
                        onSelectOrder(order.id);
                        setConfirmingRefund(false);
                      }}
                    >
                      <td>
                        <strong className="font-mono text-xs">{order.order_number}</strong>
                        <span className="block text-[11px] text-neutral-500">
                          {new Date(order.created_at).toLocaleDateString("en-IN")}
                        </span>
                      </td>
                      <td className="text-xs font-medium text-neutral-800">{cust}</td>
                      <td>
                        <span className={`admin-status-chip is-${order.status}`}>{nice(order.status)}</span>
                      </td>
                      <td>
                        <span className={`admin-status-chip is-${order.payment_status}`}>{nice(order.payment_status)}</span>
                      </td>
                      <td>
                        <strong>{formatINR(order.total_paise)}</strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="p-10 text-center text-sm text-neutral-500">
              No orders in this view. Try switching the filter chip above.
            </div>
          )}
        </div>

        <aside className="admin-order-inspector">
          {activeOrder ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 pb-4">
                <div>
                  <span className="admin-eyebrow">Order Details</span>
                  <h3 className="font-mono text-lg font-bold text-neutral-950">{activeOrder.order_number}</h3>
                  <p className="text-xs text-neutral-500">
                    Placed {new Date(activeOrder.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
                <strong className="text-xl text-[#6D001A]">{formatINR(activeOrder.total_paise)}</strong>
              </div>

              {stepIndex >= 0 && (
                <div className="grid grid-cols-3 gap-1.5 text-center sm:grid-cols-6">
                  {ORDER_PROGRESS_STEPS.map((s, idx) => {
                    const done = idx <= stepIndex;
                    return (
                      <div
                        key={s}
                        className={`rounded-lg border px-1.5 py-1.5 text-[10px] font-semibold ${
                          done
                            ? "border-neutral-900 bg-neutral-950 text-white"
                            : "border-neutral-200 bg-white text-neutral-400"
                        }`}
                      >
                        {nice(s)}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1.5 rounded-xl border border-neutral-200 bg-white p-3.5 text-xs text-neutral-700">
                <p className="font-semibold text-neutral-950">{contact.full_name ?? "Customer"}</p>
                <p className="flex flex-wrap gap-3">
                  {contact.phone && (
                    <a href={`tel:${contact.phone}`} className="inline-flex items-center gap-1 underline">
                      <Phone size={12} aria-hidden="true" /> {contact.phone}
                    </a>
                  )}
                  {contact.email && (
                    <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-1 underline">
                      <Mail size={12} aria-hidden="true" /> {contact.email}
                    </a>
                  )}
                </p>
                <p className="text-neutral-600">
                  {[address.line1, address.line2, address.city, address.state, address.pincode].filter(Boolean).join(", ") || "—"}
                </p>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-neutral-500">Items Ordered</h4>
                <ul className="space-y-1.5 text-xs">
                  {orderItems.map((item) => (
                    <li key={item.id} className="flex justify-between gap-2 border-b border-neutral-100 pb-1.5">
                      <span>
                        <strong className="font-medium text-neutral-900">{item.product_name}</strong> · Size {item.size} ×{" "}
                        {item.quantity}
                      </span>
                      <strong>{formatINR(item.price_paise * item.quantity)}</strong>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-neutral-500">Payment Summary</h4>
                {orderPayments.length ? (
                  orderPayments.map((pay) => (
                    <div key={pay.id} className="rounded-xl border border-neutral-200 bg-white p-3 text-xs text-neutral-700">
                      <p>
                        <strong>Status:</strong> {nice(pay.status)} · <strong className="text-neutral-950">{formatINR(pay.amount_paise)}</strong>
                      </p>
                      <p>
                        <strong>Method:</strong> {pay.method ?? "Online Payment"} · <strong>Ref:</strong>{" "}
                        <span className="font-mono">{pay.cf_payment_id ?? pay.cashfree_order_id}</span>
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-neutral-500">Payment status: {nice(activeOrder.payment_status)}.</p>
                )}
              </div>

              {/* Next fulfillment actions */}
              <div className="space-y-3 rounded-xl border border-neutral-200 bg-white p-3.5">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">Next Step</p>

                {activeOrder.status === "paid" && (
                  <button
                    type="button"
                    className="admin-primary-btn w-full"
                    disabled={busy}
                    onClick={() => void transition(activeOrder.id, "confirmed")}
                  >
                    Step 1: Confirm Order
                  </button>
                )}

                {activeOrder.status === "confirmed" && (
                  <button
                    type="button"
                    className="admin-primary-btn w-full"
                    disabled={busy}
                    onClick={() => void transition(activeOrder.id, "packed")}
                  >
                    Step 2: Mark Order as Packed
                  </button>
                )}

                {activeOrder.status === "packed" && (
                  <form className="space-y-2.5" onSubmit={(e) => void dispatchOrder(e)}>
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900">
                      <Truck size={14} aria-hidden="true" />
                      Step 3: Enter Courier Tracking &amp; Ship
                    </p>
                    <select
                      aria-label="Select courier partner"
                      className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs"
                      value={courier}
                      onChange={(e) => {
                        const nextCourier = e.target.value;
                        setCourier(nextCourier);
                        if (awb.trim() && COURIER_TRACKING_TEMPLATES[nextCourier]) {
                          setTrackingUrl(COURIER_TRACKING_TEMPLATES[nextCourier](awb.trim()));
                        }
                      }}
                    >
                      <option value="Delhivery">Delhivery</option>
                      <option value="BlueDart">BlueDart</option>
                      <option value="DTDC">DTDC</option>
                      <option value="India Post">India Post</option>
                      <option value="Other Courier">Other Courier</option>
                    </select>
                    <input
                      className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs"
                      placeholder="Tracking / AWB Number"
                      required
                      value={awb}
                      onChange={(e) => {
                        const nextAwb = e.target.value;
                        setAwb(nextAwb);
                        if (nextAwb.trim() && COURIER_TRACKING_TEMPLATES[courier]) {
                          setTrackingUrl(COURIER_TRACKING_TEMPLATES[courier](nextAwb.trim()));
                        }
                      }}
                    />
                    <input
                      className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs"
                      type="url"
                      placeholder="Tracking link (auto-filled when you type AWB)"
                      required
                      value={trackingUrl}
                      onChange={(e) => setTrackingUrl(e.target.value)}
                    />
                    <button type="submit" className="admin-primary-btn w-full" disabled={busy}>
                      Save Courier &amp; Mark Shipped
                    </button>
                  </form>
                )}

                {activeOrder.status === "shipped" && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="admin-secondary-button flex-1 !text-xs"
                      disabled={busy}
                      onClick={() => void transition(activeOrder.id, "out_for_delivery")}
                    >
                      Out for Delivery
                    </button>
                    <button
                      type="button"
                      className="admin-primary-btn flex-1 !text-xs"
                      disabled={busy}
                      onClick={() => void transition(activeOrder.id, "delivered")}
                    >
                      Mark Delivered
                    </button>
                  </div>
                )}

                {activeOrder.status === "out_for_delivery" && (
                  <button
                    type="button"
                    className="admin-primary-btn w-full"
                    disabled={busy}
                    onClick={() => void transition(activeOrder.id, "delivered")}
                  >
                    Mark as Delivered
                  </button>
                )}

                {activeOrder.status === "delivered" && (
                  <p className="text-xs font-medium text-emerald-700">Order delivered to customer.</p>
                )}

                {activeOrder.status === "return_requested" && (
                  <button
                    type="button"
                    className="admin-primary-btn w-full"
                    disabled={busy}
                    onClick={() => void transition(activeOrder.id, "returned")}
                  >
                    Confirm Return Received
                  </button>
                )}

                {(activeOrder.status === "cancelled" || activeOrder.status === "refunded" || activeOrder.status === "returned") && (
                  <p className="text-xs font-medium text-neutral-600">
                    Order is {nice(activeOrder.status).toLowerCase()}. No packing or courier dispatch required.
                  </p>
                )}

                {orderShipments.length > 0 && (
                  <p className="border-t border-neutral-100 pt-2 text-xs text-neutral-700">
                    <strong>Courier:</strong> {orderShipments[0].courier} · Tracking{" "}
                    <span className="font-mono">{orderShipments[0].awb}</span>
                  </p>
                )}
              </div>

              {activeOrder.payment_status === "paid" &&
                orderRefunds.length === 0 &&
                !["cancelled", "refunded"].includes(activeOrder.status) && (
                  <div className="rounded-xl border border-neutral-200 bg-white p-3.5 text-xs">
                    {!confirmingRefund ? (
                      <button
                        type="button"
                        className="text-xs font-semibold text-[#6D001A] underline underline-offset-4"
                        onClick={() => setConfirmingRefund(true)}
                      >
                        Cancel order or issue refund…
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <p className="font-semibold text-neutral-900">Refund full amount ({formatINR(activeOrder.total_paise)})?</p>
                        <input
                          className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                          placeholder="Reason for refund"
                          value={refundReason}
                          onChange={(e) => setRefundReason(e.target.value)}
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="admin-primary-btn flex-1 !min-h-9 !text-xs"
                            disabled={busy}
                            onClick={() => void issueRefund()}
                          >
                            Confirm Refund
                          </button>
                          <button
                            type="button"
                            className="admin-secondary-button !min-h-9 !text-xs"
                            onClick={() => setConfirmingRefund(false)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
            </div>
          ) : (
            <p className="text-sm text-neutral-500">Click any order on the left to inspect items, payment, and shipping steps.</p>
          )}
        </aside>
      </div>
    </section>
  );
}

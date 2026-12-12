"use client";

import { useState } from "react";
import { AlertCircle, Check, Plus, Tag, Trash2 } from "lucide-react";
import { deleteAdminRecord, saveAdminRecord } from "@/app/(admin)/actions";
import { formatINR, percentageToBasisPoints } from "@/lib/money";

export type AdminCouponRow = {
  id: string;
  code: string;
  type: "percent" | "flat";
  value: number;
  min_order_paise: number;
  max_uses: number | null;
  used_count: number;
  is_active: boolean;
};

type NoticeBanner = {
  tone: "success" | "error";
  text: string;
} | null;

export function AdminCouponsPanel({ initialCoupons }: { initialCoupons: AdminCouponRow[] }) {
  const [coupons, setCoupons] = useState(initialCoupons);
  const [code, setCode] = useState("");
  const [type, setType] = useState<"percent" | "flat">("percent");
  const [valueInput, setValueInput] = useState("10");
  const [minOrderInr, setMinOrderInr] = useState("999");
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeBanner>(null);

  async function createCoupon(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedCode = code.trim().toUpperCase();
    const numericVal = Number(valueInput);
    if (!trimmedCode) {
      setNotice({ tone: "error", text: "Enter a short promo code like VEKARA10." });
      return;
    }
    if (!Number.isFinite(numericVal) || numericVal <= 0 || (type === "percent" && numericVal > 90)) {
      setNotice({
        tone: "error",
        text: type === "percent" ? "Percentage off must be between 1% and 90%." : "Flat discount must be greater than ₹0.",
      });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const saved = (await saveAdminRecord({
        entity: "coupons",
        value: {
          code: trimmedCode,
          type,
          value: type === "flat" ? Math.round(numericVal * 100) : percentageToBasisPoints(numericVal),
          min_order_paise: Math.max(0, Math.round((Number(minOrderInr) || 0) * 100)),
          is_active: true,
        },
      })) as AdminCouponRow;
      setCoupons((prev) => [saved, ...prev]);
      setCode("");
      setNotice({ tone: "success", text: `Promo code "${saved.code}" is now active at checkout.` });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not create promo code." });
    } finally {
      setBusy(false);
    }
  }

  async function toggleCoupon(coupon: AdminCouponRow) {
    setBusy(true);
    try {
      const saved = (await saveAdminRecord({
        entity: "coupons",
        id: coupon.id,
        value: {
          code: coupon.code,
          type: coupon.type,
          value: coupon.value,
          min_order_paise: coupon.min_order_paise,
          max_uses: coupon.max_uses,
          used_count: coupon.used_count,
          is_active: !coupon.is_active,
        },
      })) as AdminCouponRow;
      setCoupons((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
      setNotice({ tone: "success", text: `Promo code "${saved.code}" is now ${saved.is_active ? "active" : "paused"}.` });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not update promo code." });
    } finally {
      setBusy(false);
    }
  }

  async function removeCoupon(coupon: AdminCouponRow) {
    setBusy(true);
    try {
      await deleteAdminRecord({ entity: "coupons", id: coupon.id });
      setCoupons((prev) => prev.filter((c) => c.id !== coupon.id));
      setConfirmDeleteId(null);
      setNotice({ tone: "success", text: `Removed promo code "${coupon.code}".` });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not remove promo code." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-brand-panel space-y-5">
      <header>
        <div>
          <p className="admin-eyebrow">Promotions &amp; Offers</p>
          <h2>Discount Promo Codes</h2>
          <p>Create percentage or flat rupee discount codes that shoppers can enter in their bag.</p>
        </div>
      </header>

      {notice && (
        <div
          role={notice.tone === "error" ? "alert" : "status"}
          className={`admin-toast-banner ${notice.tone === "error" ? "is-error" : "is-success"}`}
        >
          {notice.tone === "error" ? <AlertCircle size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
          <span>{notice.text}</span>
        </div>
      )}

      <form className="grid gap-3 sm:grid-cols-5 sm:items-end" onSubmit={(e) => void createCoupon(e)}>
        <label className="sf-field">
          <span>Promo Code *</span>
          <input className="store-input uppercase" required placeholder="e.g. VEKARA10" value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <label className="sf-field">
          <span>Discount Type</span>
          <select className="store-input" value={type} onChange={(e) => setType(e.target.value as "percent" | "flat")}>
            <option value="percent">Percent Off (%)</option>
            <option value="flat">Flat Amount Off (₹)</option>
          </select>
        </label>
        <label className="sf-field">
          <span>{type === "percent" ? "Percent Off (%)" : "Rupees Off (₹)"}</span>
          <input className="store-input" type="number" min={1} required value={valueInput} onChange={(e) => setValueInput(e.target.value)} />
        </label>
        <label className="sf-field">
          <span>Min Bag Value (₹)</span>
          <input className="store-input" type="number" min={0} value={minOrderInr} onChange={(e) => setMinOrderInr(e.target.value)} />
        </label>
        <button type="submit" className="admin-primary-btn" disabled={busy}>
          <Plus size={15} aria-hidden="true" />
          <span>Add Code</span>
        </button>
      </form>

      <div className="overflow-x-auto">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Promo Code</th>
              <th>Discount</th>
              <th>Min Bag</th>
              <th>Times Used</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {coupons.map((c) => (
              <tr key={c.id}>
                <td>
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <Tag size={13} aria-hidden="true" />
                    {c.code}
                  </span>
                </td>
                <td>{c.type === "percent" ? `${Number((c.value / 100).toFixed(2))}% off` : `${formatINR(c.value)} off`}</td>
                <td>{formatINR(c.min_order_paise)}</td>
                <td>{c.used_count}</td>
                <td>
                  <button
                    type="button"
                    className={`admin-mini-save ${c.is_active ? "is-live" : ""}`}
                    disabled={busy}
                    onClick={() => void toggleCoupon(c)}
                  >
                    {c.is_active ? "Active (Click to Pause)" : "Paused (Click to Enable)"}
                  </button>
                </td>
                <td>
                  {confirmDeleteId === c.id ? (
                    <div className="flex items-center gap-2">
                      <button type="button" className="admin-danger-chip" disabled={busy} onClick={() => void removeCoupon(c)}>
                        Delete
                      </button>
                      <button type="button" className="text-xs font-semibold text-[#4B5563]" onClick={() => setConfirmDeleteId(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete ${c.code}`}
                      className="text-[#6D001A] hover:opacity-75"
                      disabled={busy}
                      onClick={() => setConfirmDeleteId(c.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!coupons.length && (
              <tr>
                <td colSpan={6} className="text-center text-xs text-[#282B4A]/65">
                  No promo codes created yet. Use the form above to add one.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

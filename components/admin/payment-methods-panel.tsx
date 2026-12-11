"use client";

import { useState } from "react";
import { AlertCircle, Check, CreditCard, Lock } from "lucide-react";
import { updateAdminPaymentSettings } from "@/app/(admin)/actions";

type Settings = { upi: boolean; cards: boolean; netbanking: boolean; cod_enabled: boolean };

type NoticeBanner = {
  tone: "success" | "error";
  text: string;
} | null;

const PAYMENT_OPTIONS: Array<{ key: "upi" | "cards" | "netbanking"; label: string; hint: string }> = [
  { key: "upi", label: "UPI Payments", hint: "Google Pay, PhonePe, Paytm, BHIM & all UPI apps" },
  { key: "cards", label: "Credit & Debit Cards", hint: "Visa, Mastercard, RuPay & domestic bank cards" },
  { key: "netbanking", label: "Netbanking", hint: "Direct bank login across major Indian banks" },
];

export function PaymentMethodsPanel({ initial }: { initial: Settings }) {
  const [settings, setSettings] = useState({ ...initial, cod_enabled: false });
  const [notice, setNotice] = useState<NoticeBanner>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings.upi && !settings.cards && !settings.netbanking) {
      setNotice({ tone: "error", text: "Keep at least one online payment option active for checkout." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await updateAdminPaymentSettings({ ...settings, cod_enabled: false });
      setNotice({ tone: "success", text: "Payment options saved. Checkout uses these active online methods." });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not save payment settings." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-brand-panel space-y-5">
      <header>
        <div>
          <p className="admin-eyebrow">Online Checkout</p>
          <h2>Accepted Payment Methods</h2>
          <p>Choose which online payment methods customers see at checkout. All orders settle digitally.</p>
        </div>
        <span className="admin-safe-pill">
          <Lock size={14} aria-hidden="true" />
          <span>Online-Only Store</span>
        </span>
      </header>

      {notice && (
        <div
          role={notice.tone === "error" ? "alert" : "status"}
          className={`admin-toast-banner ${notice.tone === "error" ? "is-error" : "is-success"}`}
        >
          {notice.tone === "error" ? <AlertCircle size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
          <span>{notice.text}</span>
        </div>
      )}

      <form className="space-y-4" onSubmit={(event) => void save(event)}>
        <div className="grid gap-3 md:grid-cols-3">
          {PAYMENT_OPTIONS.map((option) => (
            <label key={option.key} className={`admin-toggle-card ${settings[option.key] ? "is-checked" : ""}`}>
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={settings[option.key]}
                  onChange={(event) => setSettings((current) => ({ ...current, [option.key]: event.target.checked }))}
                />
                <div>
                  <strong className="flex items-center gap-1.5 text-sm text-[#111827]">
                    <CreditCard size={14} aria-hidden="true" />
                    <span>{option.label}</span>
                  </strong>
                  <p className="mt-1 text-xs text-[#6B7280]">{option.hint}</p>
                </div>
              </div>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3">
          <p className="text-xs text-[#4B5563]">
            Cash on Delivery is disabled storewide. Every checkout collects instant digital payment before packing begins.
          </p>
          <button type="submit" className="admin-primary-btn" disabled={busy}>
            <Check size={15} aria-hidden="true" />
            <span>{busy ? "Saving..." : "Save Payment Options"}</span>
          </button>
        </div>
      </form>
    </section>
  );
}

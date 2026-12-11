"use client";

import { useState } from "react";
import { FlaskConical, Loader2 } from "lucide-react";
import { formatINR } from "@/lib/money";
import type { ConfirmedOrderItem, EmailNotificationInfo } from "@/components/store/order-confirmed-modal";

export type TestPaymentResultPayload = {
  order: {
    id: string;
    order_number: string;
    status: string;
    payment_status: string;
    total_paise: number;
    email: string;
    items: ConfirmedOrderItem[];
  };
  payment: {
    mode: "test";
    cf_payment_id: string;
    status: "success";
  };
  email_notification: EmailNotificationInfo;
};

function idempotencyKeyForCheckout() {
  const existing = sessionStorage.getItem("vekara-test-checkout-idempotency");
  if (existing && existing.length >= 16) return existing;
  const fresh = crypto.randomUUID();
  sessionStorage.setItem("vekara-test-checkout-idempotency", fresh);
  return fresh;
}

export function TestPaymentButton({
  checkoutRequest,
  totalPaise,
  disabled,
  onSuccess,
}: {
  checkoutRequest: Record<string, unknown>;
  totalPaise: number;
  disabled?: boolean;
  onSuccess: (result: TestPaymentResultPayload) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function runTestPayment() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/checkout/test-pay", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": idempotencyKeyForCheckout(),
        },
        body: JSON.stringify(checkoutRequest),
      });
      const result = (await response.json()) as {
        ok: boolean;
        data?: TestPaymentResultPayload;
        error?: { message?: string };
      };
      if (!response.ok || !result.ok || !result.data) {
        throw new Error(result.error?.message ?? "Test payment simulation failed.");
      }
      sessionStorage.removeItem("vekara-test-checkout-idempotency");
      onSuccess(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete test payment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-dashed border-neutral-300 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-900">
            <FlaskConical size={14} aria-hidden="true" />
            <span>Test Mode Payment Gateway</span>
          </p>
          <p className="mt-0.5 text-xs text-neutral-600">
            Simulates an instant online payment capture, confirms the order in Supabase, clears your bag, and triggers
            the Vekara confirmation email without charging a live card.
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={disabled || busy}
        onClick={() => void runTestPayment()}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-neutral-900 bg-white px-6 text-sm font-semibold text-neutral-950 transition hover:bg-neutral-950 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
        <span>{busy ? "Processing Test Online Payment…" : `Test Online Payment (${formatINR(totalPaise)})`}</span>
      </button>

      {error && (
        <p role="alert" className="text-xs font-medium text-[#6D001A]">
          {error}
        </p>
      )}
    </div>
  );
}

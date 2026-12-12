"use client";

import Script from "next/script";
import { useRef, useState } from "react";
import { Lock } from "lucide-react";
import { formatINR } from "@/lib/money";
import { CtaButton } from "@/components/ui/cta";
import { storeCopy } from "@/content/copy";

type StartResult = {
  order: { order_number: string; totals: { totalPaise: number } };
  payment_session_id: string;
  payment_mode: "sandbox" | "production";
};

declare global {
  interface Window {
    Cashfree?: (options: { mode: "sandbox" | "production" }) => {
      checkout: (options: { paymentSessionId: string; redirectTarget: "_self" }) => Promise<unknown>;
    };
  }
}

export function CashfreePaymentButton({
  checkoutRequest,
  totalPaise,
  disabled = false,
}: {
  checkoutRequest: Record<string, unknown>;
  totalPaise: number;
  disabled?: boolean;
}) {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const idempotencyKey = useRef<string | null>(null);

  async function startPayment() {
    if (!window.Cashfree || busy || disabled) return;
    setBusy(true);
    setError("");
    try {
      if (idempotencyKey.current === null) {
        idempotencyKey.current = sessionStorage.getItem("vekara-checkout-idempotency") ?? crypto.randomUUID();
        sessionStorage.setItem("vekara-checkout-idempotency", idempotencyKey.current);
      }
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": idempotencyKey.current },
        body: JSON.stringify(checkoutRequest),
      });
      const envelope = (await response.json()) as { ok: boolean; data?: StartResult; error?: { message: string } };
      if (!response.ok || !envelope.ok || !envelope.data?.payment_session_id) {
        throw new Error(envelope.error?.message ?? "Could not start checkout.");
      }
      setNotice(`Opening Cashfree checkout for ${formatINR(envelope.data.order.totals.totalPaise)}.`);
      const cashfree = window.Cashfree({ mode: envelope.data.payment_mode });
      await cashfree.checkout({ paymentSessionId: envelope.data.payment_session_id, redirectTarget: "_self" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open Cashfree checkout.");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <Script src="https://sdk.cashfree.com/js/v3/cashfree.js" strategy="afterInteractive" onReady={() => setReady(true)} />
      <CtaButton
        variant="primary"
        size="lg"
        fullWidth
        disabled={!ready || busy || disabled}
        onClick={() => void startPayment()}
      >
        <Lock size={16} aria-hidden="true" />
        <span>{busy ? "Opening secure payment…" : `Pay ${formatINR(totalPaise)} securely`}</span>
      </CtaButton>
      <p className="text-center text-xs leading-5 text-brand-navy/75">
        {storeCopy.checkout.cashfreeNotice}
      </p>
      {notice && (
        <p role="status" className="text-sm font-medium text-brand-navy">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded border border-brand-red bg-brand-white p-2.5 text-sm font-medium text-brand-red">
          {error}
        </p>
      )}
    </div>
  );
}

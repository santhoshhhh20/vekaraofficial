"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, MessageCircle, PackageCheck, RefreshCw, Ruler } from "lucide-react";
import { CtaLink } from "@/components/ui/cta";
import { OrderConfirmedModal, type EmailNotificationInfo } from "@/components/store/order-confirmed-modal";
import { track } from "@/lib/analytics/track";
import { formatINR } from "@/lib/money";
import { storeCopy } from "@/content/copy";

type ConfirmPayload = {
  status: "paid" | "pending" | "failed";
  order_number: string;
  order_id: string;
  amount_paise?: number;
  email_notification?: EmailNotificationInfo | null;
};

export function PaymentResult({
  orderId,
  isAuthenticated = false,
  helpWhatsappUrl,
  deliveryWindow,
  returnsWindow,
}: {
  orderId: string;
  isAuthenticated?: boolean;
  helpWhatsappUrl: string | null;
  deliveryWindow: string;
  returnsWindow: number | null;
}) {
  const [state, setState] = useState<"checking" | "paid" | "pending" | "failed" | "error">("checking");
  const [orderNumber, setOrderNumber] = useState(orderId);
  const [orderUuid, setOrderUuid] = useState("");
  const [amountPaise, setAmountPaise] = useState<number | null>(null);
  const [emailNotification, setEmailNotification] = useState<EmailNotificationInfo | null>(null);
  const [showConfirmedModal, setShowConfirmedModal] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/payments/confirm?order_id=${encodeURIComponent(orderId)}`)
      .then(async (response) => {
        const result = (await response.json()) as { ok: boolean; data?: ConfirmPayload };
        if (!response.ok || !result.ok || !result.data) throw new Error();
        if (active) {
          setState(result.data.status);
          setOrderNumber(result.data.order_number);
          setOrderUuid(result.data.order_id);
          if (typeof result.data.amount_paise === "number") setAmountPaise(result.data.amount_paise);
          if (result.data.email_notification) setEmailNotification(result.data.email_notification);
          if (result.data.status === "paid") {
            setShowConfirmedModal(true);
            sessionStorage.removeItem("vekara-checkout-idempotency");
            window.dispatchEvent(new Event("vekara-cart-updated"));
            track(
              "purchase",
              {
                transaction_id: result.data.order_number,
                currency: "INR",
                ...(typeof result.data.amount_paise === "number"
                  ? { value: Number((result.data.amount_paise / 100).toFixed(2)) }
                  : {}),
              },
              { dedupeKey: result.data.order_number },
            );
          }
        }
      })
      .catch(() => {
        if (active) setState("error");
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  const message =
    state === "checking"
      ? "Confirming your payment securely with Cashfree…"
      : state === "paid"
        ? `Your order is confirmed. Next: we inspect, pack, and dispatch from Udumalpet (${deliveryWindow}).`
        : state === "failed"
          ? "Payment was not completed. No funds were captured—you can safely return to your bag and retry."
          : state === "pending"
            ? "Payment confirmation is still processing. We’ll update your order status automatically once Cashfree settles."
            : "We couldn’t verify the confirmation yet. Refresh or check your order status below.";

  return (
    <main className="store-page">
      <section className="store-container max-w-xl space-y-6 rounded-2xl border border-line bg-brand-white p-6 sm:p-8">
        <p className="eyebrow">Vekara · Checkout</p>
        <div className="flex items-center gap-3">
          {state === "paid" && <CheckCircle2 size={28} className="shrink-0 text-brand-navy" aria-hidden="true" />}
          <h1 className="page-title !m-0">
            {state === "paid"
              ? storeCopy.success.confirmedTitle
              : state === "failed"
                ? storeCopy.success.failedTitle
                : storeCopy.success.pendingTitle}
          </h1>
        </div>
        <p role="status" className="text-base leading-7 text-brand-navy/85">
          {message}
        </p>

        {state === "paid" && orderUuid && (
          <>
            <OrderConfirmedModal
              open={showConfirmedModal}
              onClose={() => setShowConfirmedModal(false)}
              data={{
                orderId: orderUuid,
                orderNumber,
                totalPaise: amountPaise,
                isTestMode: false,
                deliveryWindow,
                returnsWindow,
                isAuthenticated,
                emailNotification,
              }}
            />
            <button
              type="button"
              onClick={() => setShowConfirmedModal(true)}
              className="text-xs font-semibold text-neutral-900 underline underline-offset-4"
            >
              View confirmation summary popup
            </button>
          </>
        )}

        {orderNumber && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-y border-line py-4 text-sm text-brand-navy">
            <span>
              Order number <strong className="ml-2">{orderNumber}</strong>
            </span>
            {amountPaise !== null && <strong className="text-brand-red">{formatINR(amountPaise)}</strong>}
          </div>
        )}

        {state === "paid" ? (
          <div className="space-y-4">
            <p className="text-sm text-brand-navy/80">
              Your invoice and live dispatch updates are sent by email (and WhatsApp if you opted in).
            </p>
            <div className="flex flex-wrap gap-3">
              {orderUuid && (
                <CtaLink variant="primary" size="lg" href={`/orders/${orderUuid}`}>
                  <PackageCheck size={17} aria-hidden="true" />
                  <span>{storeCopy.success.trackOrder}</span>
                </CtaLink>
              )}
              {helpWhatsappUrl && (
                <CtaLink
                  variant="secondary"
                  size="lg"
                  href={helpWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track("whatsapp_click", { surface: "order_success" })}
                >
                  <MessageCircle size={17} aria-hidden="true" />
                  <span>{storeCopy.success.whatsappSupport}</span>
                </CtaLink>
              )}
            </div>
            <div className="border-t border-line pt-4 text-sm text-brand-navy/85">
              <p className="flex items-center gap-2">
                <RefreshCw size={15} className="shrink-0 text-brand-navy" aria-hidden="true" />
                <span>
                  {storeCopy.success.returnsNote}{" "}
                  <Link href="/policies/returns" className="font-semibold text-brand-navy underline">
                    {returnsWindow ? `${returnsWindow}-day return policy` : "return policy"}
                  </Link>
                  .
                </span>
              </p>
              <Link
                href="/size-finder"
                className="mt-3 inline-flex min-h-[44px] items-center gap-2 font-semibold text-brand-navy underline underline-offset-4"
              >
                <Ruler size={15} aria-hidden="true" />
                <span>{storeCopy.success.nextActionSizing}</span>
              </Link>
            </div>
          </div>
        ) : state === "failed" ? (
          <div className="flex flex-wrap gap-3">
            <CtaLink variant="primary" size="lg" href="/cart">
              Return to your bag
            </CtaLink>
            {helpWhatsappUrl && (
              <CtaLink
                variant="secondary"
                size="lg"
                href={helpWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track("whatsapp_click", { surface: "order_failed" })}
              >
                {storeCopy.checkout.helpLink}
              </CtaLink>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            <CtaLink variant="secondary" size="md" href="/orders">
              {storeCopy.success.trackOrder}
            </CtaLink>
            <Link className="inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-navy underline" href="/">
              {storeCopy.success.nextActionContinue}
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}

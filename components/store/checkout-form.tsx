"use client";

import Link from "next/link";
import { startTransition, useEffect, useOptimistic, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FlaskConical, Lock, RefreshCw, ShieldCheck } from "lucide-react";
import { formatINR } from "@/lib/money";
import { CashfreePaymentButton } from "@/components/store/cashfree-payment-button";
import { TestPaymentButton, type TestPaymentResultPayload } from "@/components/store/test-payment-button";
import { OrderConfirmedModal, type ConfirmedOrderModalData } from "@/components/store/order-confirmed-modal";
import { VEKARA_TEST_CHECKOUT_DATA } from "@/lib/checkout/test-payment";
import { CtaButton, CtaLink } from "@/components/ui/cta";
import { lookupIndianPincode } from "@/lib/validation/pincode";
import { track } from "@/lib/analytics/track";
import { storeCopy } from "@/content/copy";
import type { CartQuoteData } from "@/components/store/cart-lines";

type CartLine = {
  variant_id: string;
  quantity: number;
  line_total_paise: number;
  available_qty: number;
  in_stock: boolean;
  product: { name: string; price_paise: number };
  variant: { size: string };
};

type Address = {
  full_name: string;
  phone: string;
  line1: string;
  line2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
};

export type SavedCustomerAddress = {
  id: string;
  full_name: string;
  phone: string;
  line1: string;
  line2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  pincode: string;
  is_default?: boolean;
};

const emptyAddress: Address = {
  full_name: "",
  phone: "+91",
  line1: "",
  line2: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
};

function toEditableAddress(saved: SavedCustomerAddress | undefined, fallbackPhone: string): Address {
  if (!saved) return { ...emptyAddress, phone: fallbackPhone || "+91" };
  return {
    full_name: saved.full_name,
    phone: saved.phone || fallbackPhone || "+91",
    line1: saved.line1,
    line2: saved.line2 ?? "",
    landmark: saved.landmark ?? "",
    city: saved.city,
    state: saved.state,
    pincode: saved.pincode,
  };
}

const stepTitles = [
  "Contact & verification",
  "Delivery address",
  "Payment method",
  "Review & pay",
] as const;

export function CheckoutForm({
  items,
  initialQuote,
  initialEmail,
  initialPhone,
  phoneVerified,
  initialAddresses = [],
  isAuthenticated = false,
  testPaymentEnabled = false,
  helpWhatsappUrl,
  deliveryWindow,
  returnsWindow,
}: {
  items: CartLine[];
  subtotalPaise?: number;
  initialQuote: CartQuoteData;
  initialEmail: string;
  initialPhone: string;
  phoneVerified: boolean;
  initialAddresses?: SavedCustomerAddress[];
  isAuthenticated?: boolean;
  testPaymentEnabled?: boolean;
  helpWhatsappUrl: string | null;
  deliveryWindow: string;
  returnsWindow: number | null;
}) {
  const router = useRouter();
  const [optimisticItems, setOptimisticItems] = useOptimistic(
    items,
    (current, action: { variantId: string; quantity: number }) =>
      action.quantity === 0
        ? current.filter((item) => item.variant_id !== action.variantId)
        : current.map((item) =>
            item.variant_id === action.variantId
              ? { ...item, quantity: action.quantity, line_total_paise: Number(BigInt(item.product.price_paise) * BigInt(action.quantity)) }
              : item,
          ),
  );

  const [email, setEmail] = useState(initialEmail);
  const [address, setAddress] = useState<Address>(() => toEditableAddress(initialAddresses[0], initialPhone));
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [code, setCode] = useState("");
  const [couponCode, setCouponCode] = useState(initialQuote.coupon.code ?? "");
  const [quote, setQuote] = useState<CartQuoteData>(initialQuote);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [sent, setSent] = useState(false);
  const [verified, setVerified] = useState(phoneVerified);
  const [seconds, setSeconds] = useState(0);
  const [notice, setNotice] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pincodeHint, setPincodeHint] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrderModalData | null>(null);
  const [confirmedModalOpen, setConfirmedModalOpen] = useState(false);
  const [couponMessage, setCouponMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);

  useEffect(() => {
    track(
      "begin_checkout",
      {
        currency: "INR",
        value: Number((initialQuote.total_paise / 100).toFixed(2)),
        count: items.reduce((sum, item) => sum + item.quantity, 0),
      },
      { dedupeKey: "checkout-start" },
    );
  }, [initialQuote.total_paise, items]);

  useEffect(() => {
    if (!seconds) return;
    const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  async function refreshQuote(codeToApply = couponCode) {
    try {
      const response = await fetch("/api/cart/quote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ coupon_code: codeToApply.trim() || undefined }),
      });
      const result = (await response.json()) as { ok: boolean; data?: CartQuoteData };
      if (response.ok && result.ok && result.data) {
        setQuote(result.data);
        if (codeToApply.trim() && result.data.coupon.error) {
          setCouponMessage(result.data.coupon.error);
        } else if (codeToApply.trim() && result.data.coupon.applied) {
          setCouponMessage(`Coupon ${result.data.coupon.code} applied.`);
        } else {
          setCouponMessage("");
        }
      }
    } catch {
      // Keep last known quote.
    }
  }

  async function updateCartLine(variantId: string, quantity: number) {
    setCartBusy(true);
    setNotice("");
    startTransition(async () => {
      setOptimisticItems({ variantId, quantity });
      try {
        const response = await fetch("/api/cart/items", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ variant_id: variantId, quantity }),
        });
        const result = (await response.json()) as { ok: boolean; data?: { items: CartLine[] }; error?: { message: string } };
        if (!response.ok || !result.ok || !result.data) throw new Error(result.error?.message ?? "Cart update failed.");
        window.dispatchEvent(new Event("vekara-cart-updated"));
        await refreshQuote();
        router.refresh();
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Cart update failed. Your previous cart was restored.");
        router.refresh();
      } finally {
        setCartBusy(false);
      }
    });
  }

  async function otp(action: "send" | "verify") {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/auth/email-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          action === "send"
            ? { action, email, purpose: "checkout_email" }
            : { action, email, code, purpose: "checkout_email" },
        ),
      });
      const result = (await response.json()) as { ok: boolean; error?: { message: string } };
      if (!response.ok || !result.ok) throw new Error(result.error?.message ?? "Email verification failed.");
      if (action === "send") {
        setSent(true);
        setSeconds(30);
        setNotice("A 6-digit verification OTP was sent to your email inbox.");
      } else {
        setVerified(true);
        setFieldErrors((prev) => {
          const next = { ...prev };
          delete next.email;
          return next;
        });
        setNotice("Email verified. You can continue to delivery address.");
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Email verification failed.");
    } finally {
      setBusy(false);
    }
  }

  function handlePincodeChange(nextPinRaw: string) {
    const cleanPin = nextPinRaw.replace(/\D/g, "").slice(0, 6);
    const resolved = lookupIndianPincode(cleanPin);
    setAddress((current) => ({
      ...current,
      pincode: cleanPin,
      state: resolved ? resolved.state : current.state,
      city: !current.city.trim() && resolved?.cityHint ? resolved.cityHint : current.city,
    }));
    if (resolved) {
      setPincodeHint(
        `Detected ${resolved.cityHint ? `${resolved.cityHint}, ` : ""}${resolved.state} · ${deliveryWindow}`,
      );
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.pincode;
        if (resolved.state) delete next.state;
        if (resolved.cityHint) delete next.city;
        return next;
      });
    } else {
      setPincodeHint(cleanPin.length === 6 ? "Enter a valid 6-digit Indian pincode." : "");
    }
  }

  function validateStep1(): boolean {
    const errors: Record<string, string> = {};
    if (!email.trim() || !email.includes("@")) errors.email = "Email is required to receive your GST invoice.";
    else if (!verified) errors.email = "Verify your email with OTP before continuing.";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function validateStep2(): boolean {
    const errors: Record<string, string> = {};
    if (address.full_name.trim().length < 2) errors.full_name = "Full name must be at least 2 characters.";
    if (!/^\+[1-9]\d{7,14}$/.test(address.phone.trim())) errors.phone = "Enter a valid delivery contact number starting with +91.";
    if (address.line1.trim().length < 3) errors.line1 = "Street address / building is required.";
    if (address.city.trim().length < 2) errors.city = "City or town name is required.";
    if (address.state.trim().length < 2) errors.state = "State is required.";
    if (!/^[1-9]\d{5}$/.test(address.pincode.trim())) errors.pincode = "Enter a valid 6-digit Indian pincode.";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function goNext() {
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !validateStep2()) return;
    if (step === 3) {
      track("add_payment_info", {
        currency: "INR",
        value: Number((payableTotalPaise / 100).toFixed(2)),
        method: "cashfree",
      });
    }
    setStep((current) => Math.min(4, current + 1) as 1 | 2 | 3 | 4);
  }

  function fillTestCheckoutDetails() {
    setEmail(VEKARA_TEST_CHECKOUT_DATA.email);
    setAddress({
      full_name: VEKARA_TEST_CHECKOUT_DATA.full_name,
      phone: VEKARA_TEST_CHECKOUT_DATA.phone,
      line1: VEKARA_TEST_CHECKOUT_DATA.line1,
      line2: VEKARA_TEST_CHECKOUT_DATA.line2,
      landmark: VEKARA_TEST_CHECKOUT_DATA.landmark,
      city: VEKARA_TEST_CHECKOUT_DATA.city,
      state: VEKARA_TEST_CHECKOUT_DATA.state,
      pincode: VEKARA_TEST_CHECKOUT_DATA.pincode,
    });
    setVerified(true);
    setFieldErrors({});
    setPincodeHint(`${VEKARA_TEST_CHECKOUT_DATA.city}, ${VEKARA_TEST_CHECKOUT_DATA.state}`);
    setNotice("Test customer details and shipping address populated.");
  }

  function handleTestPaymentSuccess(result: TestPaymentResultPayload) {
    sessionStorage.removeItem("vekara-checkout-idempotency");
    window.dispatchEvent(new Event("vekara-cart-updated"));
    track(
      "purchase",
      {
        transaction_id: result.order.order_number,
        currency: "INR",
        value: Number((result.order.total_paise / 100).toFixed(2)),
      },
      { dedupeKey: result.order.order_number },
    );
    setConfirmedOrder({
      orderId: result.order.id,
      orderNumber: result.order.order_number,
      totalPaise: result.order.total_paise,
      paymentId: result.payment.cf_payment_id,
      isTestMode: true,
      email: result.order.email || email,
      items: result.order.items,
      deliveryWindow,
      returnsWindow,
      isAuthenticated,
      emailNotification: result.email_notification,
    });
    setConfirmedModalOpen(true);
  }

  const payableTotalPaise = quote.total_paise;

  const canPay = Boolean(
    email.includes("@") &&
      address.full_name.trim() &&
      address.line1.trim() &&
      address.city.trim() &&
      address.state.trim() &&
      /^[1-9]\d{5}$/.test(address.pincode) &&
      verified &&
      optimisticItems.length > 0 &&
      optimisticItems.every((item) => item.in_stock) &&
      !cartBusy,
  );

  const checkoutRequest = {
    address,
    email,
    phone: address.phone,
    ...(couponCode.trim() ? { coupon_code: couponCode.trim().toUpperCase() } : {}),
  };

  return (
    <main className="mx-auto grid max-w-[1280px] grid-cols-1 gap-8 px-5 py-10 lg:grid-cols-[1fr_380px] sm:px-8">
      <OrderConfirmedModal
        open={confirmedModalOpen}
        data={confirmedOrder}
        onClose={() => setConfirmedModalOpen(false)}
      />
      <section className="space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8" data-clarity-mask="true">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow">Checkout · Step {step} of 4</p>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1 text-[11px] font-semibold text-neutral-800">
              <Lock size={12} aria-hidden="true" /> Online Payment Only
            </span>
          </div>
          {testPaymentEnabled && !confirmedOrder && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-neutral-300 bg-white px-3.5 py-2.5 text-xs text-neutral-700">
              <span className="inline-flex items-center gap-1.5 font-medium text-neutral-900">
                <FlaskConical size={14} aria-hidden="true" />
                Test Mode active — inspect the full 4-step online checkout &amp; confirmation email flow
              </span>
              <button
                type="button"
                onClick={fillTestCheckoutDetails}
                className="rounded-full border border-neutral-900 bg-white px-3 py-1 text-xs font-semibold text-neutral-900 transition hover:bg-neutral-950 hover:text-white"
              >
                Fill test details
              </button>
            </div>
          )}
          <div className="checkout-progress mt-3" role="navigation" aria-label={`Checkout step ${step} of 4`}>
            {storeCopy.checkout.steps.map((label, idx) => {
              const stepNum = (idx + 1) as 1 | 2 | 3 | 4;
              const isCurrent = step === stepNum;
              const isCompleted = step > stepNum;
              return (
                <span key={label} className={step >= stepNum ? "active" : ""} aria-current={isCurrent ? "step" : undefined}>
                  {isCompleted ? `${label} ✓` : label}
                </span>
              );
            })}
          </div>
          <h1 className="mt-5 font-sans text-2xl font-semibold text-brand-navy sm:text-3xl">{stepTitles[step - 1]}</h1>
        </div>

        {helpWhatsappUrl && (
          <a
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-brand-navy underline"
            href={helpWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("whatsapp_click", { surface: `checkout_step_${step}` })}
          >
            {storeCopy.checkout.helpLink} <span aria-hidden="true">↗</span>
          </a>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div className="grid gap-4">
              <div>
                <label className="text-sm font-medium text-brand-navy" htmlFor="checkout-email">
                  Email
                </label>
                <input
                  id="checkout-email"
                  className="store-input mt-1 block w-full"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  aria-invalid={Boolean(fieldErrors.email)}
                  onChange={(event) => {
                    const nextVal = event.target.value;
                    setEmail(nextVal);
                    if (nextVal.trim().toLowerCase() !== initialEmail.trim().toLowerCase() || !phoneVerified) {
                      setVerified(false);
                    }
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.email;
                      return next;
                    });
                  }}
                />
                {fieldErrors.email && (
                  <p role="alert" className="mt-1 text-xs font-medium text-brand-red">
                    {fieldErrors.email}
                  </p>
                )}
              </div>
            </div>

            <section className="space-y-3 border-y border-line py-5">
              <h2 className="font-sans text-lg font-semibold text-brand-navy">Verify your email</h2>
              {verified ? (
                <p role="status" className="text-sm font-semibold text-emerald-700">
                  Email verified ✓
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <CtaButton variant="secondary" size="sm" disabled={busy || seconds > 0 || !email.includes("@")} onClick={() => void otp("send")}>
                      {seconds ? `Resend in ${seconds}s` : sent ? "Resend code" : "Send 6-digit OTP to email"}
                    </CtaButton>
                    {testPaymentEnabled && (
                      <button
                        type="button"
                        onClick={() => {
                          setVerified(true);
                          setFieldErrors((current) => ({ ...current, email: "" }));
                          setNotice("Email marked verified for local/sandbox test mode.");
                        }}
                        className="inline-flex min-h-[40px] items-center rounded-full border border-neutral-300 bg-white px-4 text-xs font-semibold text-neutral-900 transition hover:border-neutral-900"
                      >
                        Verify in Test Mode
                      </button>
                    )}
                  </div>
                  {sent && (
                    <div className="flex flex-wrap gap-2">
                      <label className="sr-only" htmlFor="checkout-otp">
                        6-digit verification code
                      </label>
                      <input
                        id="checkout-otp"
                        className="store-input max-w-48"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="[0-9]{6}"
                        maxLength={6}
                        placeholder="6-digit OTP"
                        value={code}
                        onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                      />
                      <CtaButton variant="primary" size="sm" disabled={busy || code.length !== 6} onClick={() => void otp("verify")}>
                        Verify email
                      </CtaButton>
                    </div>
                  )}
                </div>
              )}
            </section>

            <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-sm text-brand-navy">
              <input
                type="checkbox"
                checked={whatsappOptIn}
                onChange={(event) => setWhatsappOptIn(event.target.checked)}
                className="mt-1 h-5 w-5 rounded border-line"
              />
              <span>{storeCopy.checkout.whatsappOptInLabel}</span>
            </label>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            {initialAddresses.length > 0 && (
              <div className="space-y-2 rounded-xl border border-neutral-200 bg-white p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-600">Saved Showroom Addresses</p>
                <div className="flex flex-wrap gap-2">
                  {initialAddresses.map((saved) => (
                    <button
                      key={saved.id}
                      type="button"
                      onClick={() => {
                        setAddress(toEditableAddress(saved, address.phone));
                        setPincodeHint(`${saved.city}, ${saved.state}`);
                        setFieldErrors({});
                      }}
                      className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-left text-xs text-neutral-800 transition hover:border-neutral-900"
                    >
                      <strong className="block font-semibold text-neutral-950">{saved.full_name}</strong>
                      <span>
                        {saved.line1}, {saved.city} {saved.pincode}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-brand-navy" htmlFor="addr-phone">
                Delivery contact phone
              </label>
              <input
                id="addr-phone"
                className="store-input mt-1 block w-full"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+919876543210"
                required
                value={address.phone}
                aria-invalid={Boolean(fieldErrors.phone)}
                onChange={(event) => setAddress((current) => ({ ...current, phone: event.target.value }))}
              />
              {fieldErrors.phone && (
                <p role="alert" className="mt-1 text-xs font-medium text-brand-red">
                  {fieldErrors.phone}
                </p>
              )}
            </div>
            <div>
              <label className="text-sm font-medium text-brand-navy" htmlFor="addr-pincode">
                Pincode · 6 digits
              </label>
              <input
                id="addr-pincode"
                className="store-input mt-1 block w-full"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={6}
                required
                value={address.pincode}
                aria-invalid={Boolean(fieldErrors.pincode)}
                onChange={(event) => handlePincodeChange(event.target.value)}
              />
              {pincodeHint && <p className="mt-1 text-xs text-brand-navy/80">{pincodeHint}</p>}
              {fieldErrors.pincode && (
                <p role="alert" className="mt-1 text-xs font-medium text-brand-red">
                  {fieldErrors.pincode}
                </p>
              )}
            </div>

            <div>
              <label className="text-sm font-medium text-brand-navy" htmlFor="addr-fullname">
                Full name
              </label>
              <input
                id="addr-fullname"
                className="store-input mt-1 block w-full"
                autoComplete="name"
                required
                value={address.full_name}
                aria-invalid={Boolean(fieldErrors.full_name)}
                onChange={(event) => setAddress((current) => ({ ...current, full_name: event.target.value }))}
              />
              {fieldErrors.full_name && (
                <p role="alert" className="mt-1 text-xs font-medium text-brand-red">
                  {fieldErrors.full_name}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="text-sm font-medium text-brand-navy" htmlFor="addr-line1">
                Address line 1 (House / Flat / Street)
              </label>
              <input
                id="addr-line1"
                className="store-input mt-1 block w-full"
                autoComplete="address-line1"
                required
                value={address.line1}
                aria-invalid={Boolean(fieldErrors.line1)}
                onChange={(event) => setAddress((current) => ({ ...current, line1: event.target.value }))}
              />
              {fieldErrors.line1 && (
                <p role="alert" className="mt-1 text-xs font-medium text-brand-red">
                  {fieldErrors.line1}
                </p>
              )}
            </div>

            <div>
              <label className="text-sm font-medium text-brand-navy" htmlFor="addr-line2">
                Address line 2 (Optional)
              </label>
              <input
                id="addr-line2"
                className="store-input mt-1 block w-full"
                autoComplete="address-line2"
                value={address.line2}
                onChange={(event) => setAddress((current) => ({ ...current, line2: event.target.value }))}
              />
            </div>

            <div>
              <label className="text-sm font-medium text-brand-navy" htmlFor="addr-landmark">
                Landmark (Optional)
              </label>
              <input
                id="addr-landmark"
                className="store-input mt-1 block w-full"
                value={address.landmark}
                onChange={(event) => setAddress((current) => ({ ...current, landmark: event.target.value }))}
              />
            </div>

            <div>
              <label className="text-sm font-medium text-brand-navy" htmlFor="addr-city">
                City
              </label>
              <input
                id="addr-city"
                className="store-input mt-1 block w-full"
                autoComplete="address-level2"
                required
                value={address.city}
                aria-invalid={Boolean(fieldErrors.city)}
                onChange={(event) => setAddress((current) => ({ ...current, city: event.target.value }))}
              />
              {fieldErrors.city && (
                <p role="alert" className="mt-1 text-xs font-medium text-brand-red">
                  {fieldErrors.city}
                </p>
              )}
            </div>

            <div>
              <label className="text-sm font-medium text-brand-navy" htmlFor="addr-state">
                State
              </label>
              <input
                id="addr-state"
                className="store-input mt-1 block w-full"
                autoComplete="address-level1"
                required
                value={address.state}
                aria-invalid={Boolean(fieldErrors.state)}
                onChange={(event) => setAddress((current) => ({ ...current, state: event.target.value }))}
              />
              {fieldErrors.state && (
                <p role="alert" className="mt-1 text-xs font-medium text-brand-red">
                  {fieldErrors.state}
                </p>
              )}
            </div>
          </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-neutral-950">Online Payment Method (Online Transactions Only)</legend>
              <label className="flex min-h-[60px] cursor-pointer items-center justify-between rounded-xl border-2 border-neutral-900 bg-white p-4 text-sm text-neutral-950">
                <span className="flex items-center gap-3">
                  <input type="radio" name="payment_method" checked readOnly />
                  <span>
                    <strong className="block">Cashfree Verified Online Checkout</strong>
                    <span className="text-xs text-neutral-600">
                      UPI (GPay, PhonePe, Paytm), Credit / Debit Cards, Netbanking · 256-bit SSL encrypted
                    </span>
                  </span>
                </span>
                <span className="font-semibold text-[#6D001A]">{formatINR(quote.total_paise)}</span>
              </label>
              <p className="text-xs text-neutral-600">
                Vekara accepts verified online payments only. Cash on Delivery is unavailable to ensure faster dispatch
                and instant order confirmation.
              </p>
            </fieldset>

            <details className="rounded-xl border border-line p-4">
              <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-brand-navy">
                {storeCopy.cart.couponDisclosure}
              </summary>
              <div className="mt-3 flex gap-2">
                <label className="sr-only" htmlFor="checkout-coupon">
                  Coupon code
                </label>
                <input
                  id="checkout-coupon"
                  className="store-input"
                  autoCapitalize="characters"
                  value={couponCode}
                  onChange={(event) => setCouponCode(event.target.value.toUpperCase())}
                  placeholder="Enter code"
                />
                <CtaButton variant="secondary" size="sm" onClick={() => void refreshQuote(couponCode)}>
                  Apply
                </CtaButton>
              </div>
              {couponMessage && <p role="status" className="mt-2 text-xs text-brand-navy">{couponMessage}</p>}
            </details>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <p className="text-sm leading-6 text-brand-navy/85">
              Please review your contact details, address, and itemized charges before payment.
            </p>
            <div className="space-y-2 rounded-xl border border-line p-4 text-sm text-brand-navy">
              <p className="font-semibold">{address.full_name}</p>
              <p className="text-brand-navy/80">
                {address.line1}
                {address.line2 ? `, ${address.line2}` : ""}
                {address.landmark ? ` (${address.landmark})` : ""} · {address.city}, {address.state} {address.pincode}
              </p>
              <p className="text-brand-navy/80">
                {email} · {address.phone} {whatsappOptIn ? "· WhatsApp updates enabled" : ""}
              </p>
              <p className="text-xs text-neutral-600">
                Method: Cashfree Online Payment (UPI / Card / Netbanking) · Estimated delivery: {deliveryWindow}
              </p>
            </div>
            {confirmedOrder ? (
              <div className="space-y-3 rounded-xl border border-emerald-200 bg-white p-5 text-sm">
                <p className="inline-flex items-center gap-2 font-bold text-emerald-700">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  Order {confirmedOrder.orderNumber} is confirmed
                </p>
                <p className="text-neutral-600">
                  Online payment received and Vekara confirmation mail queued for {confirmedOrder.email}.
                </p>
                <div className="flex flex-wrap gap-3">
                  <CtaLink
                    variant="primary"
                    size="md"
                    href={
                      isAuthenticated
                        ? `/orders/${confirmedOrder.orderId}`
                        : `/orders?order_number=${encodeURIComponent(confirmedOrder.orderNumber)}&contact=${encodeURIComponent(confirmedOrder.email ?? "")}`
                    }
                  >
                    Track your order
                  </CtaLink>
                  <button
                    type="button"
                    onClick={() => setConfirmedModalOpen(true)}
                    className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-900"
                  >
                    Open confirmation popup
                  </button>
                </div>
              </div>
            ) : optimisticItems.length === 0 ? (
              <p>Your cart is empty.</p>
            ) : (
              <div className="space-y-4">
                <CashfreePaymentButton
                  checkoutRequest={checkoutRequest}
                  totalPaise={payableTotalPaise}
                  disabled={!canPay}
                />
                {testPaymentEnabled && (
                  <TestPaymentButton
                    checkoutRequest={checkoutRequest}
                    totalPaise={payableTotalPaise}
                    disabled={!canPay}
                    onSuccess={handleTestPaymentSuccess}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {notice && (
          <p role="status" className="rounded border border-line bg-brand-paper/60 p-3 text-sm text-brand-navy">
            {notice}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex gap-3">
            {step > 1 ? (
              <CtaButton variant="secondary" size="md" onClick={() => setStep((current) => (current - 1) as 1 | 2 | 3 | 4)}>
                Back
              </CtaButton>
            ) : (
              <Link
                href="/cart"
                className="inline-flex min-h-[48px] items-center rounded-full border border-line px-5 text-sm font-semibold text-brand-navy"
              >
                Return to bag
              </Link>
            )}
          </div>
          {step < 4 && (
            <CtaButton variant="primary" size="md" onClick={goNext}>
              {step === 1 ? "Continue to address" : step === 2 ? "Continue to payment" : "Review order"}
            </CtaButton>
          )}
        </div>
      </section>

      <aside className="checkout-order-summary h-fit space-y-4 rounded-2xl border border-line bg-brand-white p-6 lg:sticky lg:top-24" aria-label={storeCopy.checkout.summaryHeading}>
        <h2 className="font-sans text-xl font-semibold text-brand-navy">Review your order</h2>

        <div className="divide-y divide-line">
          {optimisticItems.map((item) => (
            <div className="flex items-center justify-between gap-3 py-3 text-sm" key={item.variant_id}>
              <div className="min-w-0">
                <p className="truncate font-semibold text-brand-navy">{item.product.name}</p>
                <p className="text-xs text-brand-navy/75">
                  Size {item.variant.size} · <span className="text-brand-red">{formatINR(item.line_total_paise)}</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className="inline-flex min-h-[44px] min-w-[36px] items-center justify-center rounded border border-line text-sm"
                  aria-label={`Decrease ${item.product.name} quantity`}
                  disabled={cartBusy || item.quantity <= 1}
                  onClick={() => void updateCartLine(item.variant_id, item.quantity - 1)}
                >
                  −
                </button>
                <span className="min-w-5 text-center font-medium">{item.quantity}</span>
                <button
                  type="button"
                  className="inline-flex min-h-[44px] min-w-[36px] items-center justify-center rounded border border-line text-sm"
                  aria-label={`Increase ${item.product.name} quantity`}
                  disabled={cartBusy || !item.in_stock || item.quantity >= item.available_qty}
                  onClick={() => void updateCartLine(item.variant_id, item.quantity + 1)}
                >
                  +
                </button>
                <button
                  type="button"
                  className="inline-flex min-h-[44px] items-center px-1.5 text-xs font-semibold text-brand-red underline"
                  aria-label={`Remove ${item.product.name}`}
                  disabled={cartBusy}
                  onClick={() => void updateCartLine(item.variant_id, 0)}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>

        <dl className="space-y-2 border-t border-line pt-4 text-sm text-brand-navy">
          <div className="flex justify-between">
            <dt>{storeCopy.cart.subtotal}</dt>
            <dd className="font-semibold">{formatINR(quote.subtotal_paise)}</dd>
          </div>
          {quote.discount_paise > 0 && (
            <div className="flex justify-between text-brand-red">
              <dt>{storeCopy.cart.discount}</dt>
              <dd className="font-semibold">−{formatINR(quote.discount_paise)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt>{storeCopy.cart.delivery}</dt>
            <dd className="font-semibold">{quote.shipping_paise === 0 ? "Free" : formatINR(quote.shipping_paise)}</dd>
          </div>
          <div className="flex justify-between text-xs text-brand-navy/75">
            <dt>{storeCopy.cart.gstNote}</dt>
            <dd>{formatINR(quote.tax_paise)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
            <dt>Total payable</dt>
            <dd className="text-brand-red">{formatINR(payableTotalPaise)}</dd>
          </div>
        </dl>

        <div className="space-y-1.5 border-t border-line pt-3 text-xs text-brand-navy/80">
          <p className="flex items-center gap-1.5">
            <ShieldCheck size={14} className="shrink-0 text-brand-navy" aria-hidden="true" />
            <span>{storeCopy.checkout.cashfreeNotice}</span>
          </p>
          <p className="flex items-center gap-1.5">
            <RefreshCw size={14} className="shrink-0 text-brand-navy" aria-hidden="true" />
            <span>{returnsWindow ? `${returnsWindow}-day easy returns` : "Easy showroom returns"}</span>
          </p>
        </div>

        {helpWhatsappUrl && (
          <a
            className="inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-navy underline"
            href={helpWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("whatsapp_click", { surface: "checkout_summary" })}
          >
            {storeCopy.checkout.helpLink} ↗
          </a>
        )}
        {optimisticItems.some((item) => !item.in_stock) && (
          <p role="alert" className="text-sm font-medium text-brand-red">
            One or more items are no longer in stock.
          </p>
        )}
      </aside>
    </main>
  );
}

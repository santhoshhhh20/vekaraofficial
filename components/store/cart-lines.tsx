"use client";

import Link from "next/link";
import { useState } from "react";
import { Bookmark, RefreshCw, ShieldCheck, Truck } from "lucide-react";
import { formatINR } from "@/lib/money";
import { CtaButton, CtaLink } from "@/components/ui/cta";
import { track } from "@/lib/analytics/track";
import { storeCopy } from "@/content/copy";

export type CartQuoteData = {
  subtotal_paise: number;
  discount_paise: number;
  shipping_paise: number;
  tax_paise: number;
  total_paise: number;
  flat_shipping_paise: number;
  free_shipping_threshold_paise: number;
  amount_to_free_shipping_paise: number;
  cod_enabled: boolean;
  cod_fee_paise: number;
  coupon: { applied: boolean; code?: string; error?: string };
};

type Line = {
  variant_id: string;
  quantity: number;
  line_total_paise: number;
  product: { name: string; slug?: string; price_paise: number };
  variant: { size: string; color?: string | null };
};

type SavedItem = {
  variant_id: string;
  name: string;
  slug?: string;
  size: string;
  color?: string | null;
  price_paise: number;
};

const SAVED_FOR_LATER_KEY = "vekara-saved-for-later";

function loadSavedItems(): SavedItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(window.localStorage.getItem(SAVED_FOR_LATER_KEY) ?? "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function CartLines({
  items,
  initialQuote,
  deliveryWindow,
  returnsWindow,
  helpWhatsappUrl,
}: {
  items: Line[];
  subtotalPaise?: number;
  initialQuote: CartQuoteData;
  deliveryWindow: string;
  returnsWindow: number | null;
  helpWhatsappUrl: string | null;
}) {
  const [lines, setLines] = useState(items);
  const [quote, setQuote] = useState<CartQuoteData>(initialQuote);
  const [savedItems, setSavedItems] = useState<SavedItem[]>(loadSavedItems);
  const [couponInput, setCouponInput] = useState(initialQuote.coupon.code ?? "");
  const [couponNotice, setCouponNotice] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function refreshQuote(code?: string) {
    try {
      const response = await fetch("/api/cart/quote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ coupon_code: code?.trim() || undefined }),
      });
      const result = (await response.json()) as { ok: boolean; data?: CartQuoteData };
      if (response.ok && result.ok && result.data) {
        setQuote(result.data);
        if (code?.trim() && result.data.coupon.error) {
          setCouponNotice(result.data.coupon.error);
        } else if (code?.trim() && result.data.coupon.applied) {
          setCouponNotice(`Coupon ${result.data.coupon.code} applied.`);
        } else {
          setCouponNotice("");
        }
      }
    } catch {
      // Keep last known quote when offline.
    }
  }

  async function change(variantId: string, quantity: number, reason: "step" | "remove" | "save_later" = "step") {
    const targetLine = lines.find((line) => line.variant_id === variantId);
    const previous = lines;
    setLines((current) =>
      quantity === 0
        ? current.filter((line) => line.variant_id !== variantId)
        : current.map((line) =>
            line.variant_id === variantId
              ? { ...line, quantity, line_total_paise: Number(BigInt(line.product.price_paise) * BigInt(quantity)) }
              : line,
          ),
    );
    setBusy(variantId);
    setError("");
    try {
      const response = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ variant_id: variantId, quantity }),
      });
      const result = (await response.json()) as { ok: boolean; error?: { message: string }; data?: { items: Line[] } };
      if (!response.ok || !result.ok) throw new Error(result.error?.message ?? "Cart update failed.");
      if (result.data) setLines(result.data.items);
      if (quantity === 0 && targetLine && reason !== "save_later") {
        track("remove_from_cart", {
          item_id: targetLine.product.slug ?? variantId,
          item_name: targetLine.product.name,
          quantity: targetLine.quantity,
        });
      }
      window.dispatchEvent(new Event("vekara-cart-updated"));
      await refreshQuote(couponInput);
    } catch (cause) {
      setLines(previous);
      setError(cause instanceof Error ? cause.message : "Cart update failed.");
    } finally {
      setBusy(null);
    }
  }

  function saveForLater(line: Line) {
    const nextSaved: SavedItem[] = [
      {
        variant_id: line.variant_id,
        name: line.product.name,
        slug: line.product.slug,
        size: line.variant.size,
        color: line.variant.color,
        price_paise: line.product.price_paise,
      },
      ...savedItems.filter((item) => item.variant_id !== line.variant_id),
    ].slice(0, 12);
    setSavedItems(nextSaved);
    try {
      window.localStorage.setItem(SAVED_FOR_LATER_KEY, JSON.stringify(nextSaved));
    } catch {
      // Ignore storage restriction.
    }
    void change(line.variant_id, 0, "save_later");
  }

  async function moveToBag(item: SavedItem) {
    setBusy(item.variant_id);
    setError("");
    try {
      const response = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ variant_id: item.variant_id, quantity: 1 }),
      });
      const result = (await response.json()) as { ok: boolean; error?: { message: string }; data?: { items: Line[] } };
      if (!response.ok || !result.ok) throw new Error(result.error?.message ?? "Could not restore item to bag.");
      if (result.data) setLines(result.data.items);
      const remaining = savedItems.filter((entry) => entry.variant_id !== item.variant_id);
      setSavedItems(remaining);
      try {
        window.localStorage.setItem(SAVED_FOR_LATER_KEY, JSON.stringify(remaining));
      } catch {
        // Ignore storage restriction.
      }
      window.dispatchEvent(new Event("vekara-cart-updated"));
      await refreshQuote(couponInput);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not restore item to bag.");
    } finally {
      setBusy(null);
    }
  }

  function removeSaved(variantId: string) {
    const remaining = savedItems.filter((item) => item.variant_id !== variantId);
    setSavedItems(remaining);
    try {
      window.localStorage.setItem(SAVED_FOR_LATER_KEY, JSON.stringify(remaining));
    } catch {
      // Ignore.
    }
  }

  const threshold = quote.free_shipping_threshold_paise;
  const amountRemaining = quote.amount_to_free_shipping_paise;
  const progressPct = threshold > 0 ? Math.min(100, Math.round(((threshold - amountRemaining) / threshold) * 100)) : 0;

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_380px] lg:items-start">
      <div className="space-y-6">
        {threshold > 0 && lines.length > 0 && (
          <div className="free-delivery-card" role="status">
            <div className="flex items-center gap-2 text-sm font-semibold text-brand-navy">
              <Truck size={16} aria-hidden="true" />
              {amountRemaining > 0 ? (
                <span>Add {formatINR(amountRemaining)} more to unlock free delivery</span>
              ) : (
                <span>You have unlocked free pan-India delivery</span>
              )}
            </div>
            <div className="free-delivery-track" aria-hidden="true">
              <div className="free-delivery-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        )}

        <div className="divide-y divide-line rounded-xl border border-line bg-brand-white px-5">
          {lines.map((line) => (
            <article key={line.variant_id} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <Link
                  href={line.product.slug ? `/products/${line.product.slug}` : "/shop"}
                  className="text-base font-semibold text-brand-navy hover:underline"
                >
                  {line.product.name}
                </Link>
                <p className="mt-1 text-sm text-brand-navy/75">
                  Size {line.variant.size}
                  {line.variant.color ? ` · ${line.variant.color}` : ""}
                </p>
                <p className="mt-1 text-sm font-medium text-brand-red">{formatINR(line.product.price_paise)} each</p>
                <div className="mt-2 flex flex-wrap gap-4">
                  <button
                    type="button"
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-brand-navy underline"
                    disabled={busy === line.variant_id}
                    onClick={() => saveForLater(line)}
                  >
                    <Bookmark size={13} aria-hidden="true" />
                    <span>{storeCopy.cart.saveForLater}</span>
                  </button>
                  <button
                    type="button"
                    className="inline-flex min-h-[44px] items-center text-xs font-semibold text-brand-red underline"
                    disabled={busy === line.variant_id}
                    onClick={() => void change(line.variant_id, 0, "remove")}
                  >
                    Remove
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    className="size-option min-h-[44px] min-w-[44px]"
                    aria-label={`Decrease ${line.product.name}`}
                    disabled={busy === line.variant_id || line.quantity <= 1}
                    onClick={() => void change(line.variant_id, line.quantity - 1)}
                  >
                    −
                  </button>
                  <span className="min-w-6 text-center text-sm font-semibold">{line.quantity}</span>
                  <button
                    type="button"
                    className="size-option min-h-[44px] min-w-[44px]"
                    aria-label={`Increase ${line.product.name}`}
                    disabled={busy === line.variant_id}
                    onClick={() => void change(line.variant_id, line.quantity + 1)}
                  >
                    +
                  </button>
                </div>
                <strong className="min-w-24 text-right text-base font-semibold text-brand-red">
                  {formatINR(line.line_total_paise)}
                </strong>
              </div>
            </article>
          ))}
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-brand-red bg-brand-white p-3 text-sm font-medium text-brand-red">
            {error}
          </p>
        )}

        {savedItems.length > 0 && (
          <section className="rounded-xl border border-line bg-brand-white p-5" aria-label={storeCopy.cart.savedSectionTitle}>
            <h2 className="text-base font-semibold text-brand-navy">{storeCopy.cart.savedSectionTitle}</h2>
            <ul className="mt-3 divide-y divide-line">
              {savedItems.map((item) => (
                <li key={item.variant_id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <Link href={item.slug ? `/products/${item.slug}` : "/shop"} className="font-semibold text-brand-navy hover:underline">
                      {item.name}
                    </Link>
                    <p className="text-xs text-brand-navy/75">
                      Size {item.size}
                      {item.color ? ` · ${item.color}` : ""} · <span className="text-brand-red">{formatINR(item.price_paise)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <CtaButton variant="secondary" size="sm" disabled={busy === item.variant_id} onClick={() => void moveToBag(item)}>
                      {storeCopy.cart.moveToBag}
                    </CtaButton>
                    <button
                      type="button"
                      className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-brand-red underline"
                      onClick={() => removeSaved(item.variant_id)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <aside className="space-y-4 rounded-xl border border-line bg-brand-white p-6 lg:sticky lg:top-24" aria-label={storeCopy.cart.summaryHeading}>
        <h2 className="text-lg font-semibold text-brand-navy">{storeCopy.cart.summaryHeading}</h2>

        <dl className="space-y-2.5 text-sm text-brand-navy">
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
            <dd className="font-semibold">
              {quote.shipping_paise === 0 ? "Free" : formatINR(quote.shipping_paise)}
            </dd>
          </div>
          <div className="flex justify-between text-xs text-brand-navy/75">
            <dt>{storeCopy.cart.gstNote}</dt>
            <dd>{formatINR(quote.tax_paise)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
            <dt>{storeCopy.cart.total}</dt>
            <dd className="text-brand-red">{formatINR(quote.total_paise)}</dd>
          </div>
        </dl>

        <details className="border-t border-line pt-3">
          <summary className="cursor-pointer py-1 text-xs font-semibold uppercase tracking-wider text-brand-navy">
            {storeCopy.cart.couponDisclosure}
          </summary>
          <div className="mt-2 flex gap-2">
            <label className="sr-only" htmlFor="cart-coupon">
              Coupon code
            </label>
            <input
              id="cart-coupon"
              className="store-input"
              autoCapitalize="characters"
              placeholder="Enter coupon code"
              value={couponInput}
              onChange={(event) => setCouponInput(event.target.value.toUpperCase())}
            />
            <CtaButton variant="secondary" size="sm" onClick={() => void refreshQuote(couponInput)}>
              Apply
            </CtaButton>
          </div>
          {couponNotice && (
            <p role="status" className="mt-2 text-xs text-brand-navy">
              {couponNotice}
            </p>
          )}
        </details>

        <CtaLink
          variant="primary"
          size="lg"
          fullWidth
          href="/checkout"
          aria-label="Checkout — Proceed to checkout"
        >
          {storeCopy.cart.checkoutCta}
        </CtaLink>

        <Link className="inline-flex min-h-[44px] w-full items-center justify-center text-sm font-semibold text-brand-navy underline underline-offset-4" href="/shop">
          {storeCopy.cart.continueShopping}
        </Link>

        <div className="space-y-2 border-t border-line pt-4 text-xs text-brand-navy/80">
          <p className="flex items-center gap-2">
            <ShieldCheck size={14} className="shrink-0 text-brand-navy" aria-hidden="true" />
            <span>{storeCopy.checkout.cashfreeNotice}</span>
          </p>
          <p className="flex items-center gap-2">
            <RefreshCw size={14} className="shrink-0 text-brand-navy" aria-hidden="true" />
            <span>
              {returnsWindow ? `${returnsWindow}-day easy returns` : "Easy returns"} · {deliveryWindow}
            </span>
          </p>
          {helpWhatsappUrl && (
            <a
              className="inline-flex min-h-[44px] items-center font-semibold text-brand-navy underline"
              href={helpWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("whatsapp_click", { surface: "cart" })}
            >
              {storeCopy.checkout.helpLink} ↗
            </a>
          )}
        </div>
      </aside>
    </div>
  );
}

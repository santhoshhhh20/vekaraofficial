"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ShoppingBag, X } from "lucide-react";
import { CtaLink } from "@/components/ui/cta";
import { formatINR } from "@/lib/money";

type CartLine = {
  variant_id: string;
  quantity: number;
  available_qty?: number;
  line_total_paise: number;
  product: { name: string; slug?: string; price_paise?: number };
  variant: { size: string; color?: string | null };
};

type Cart = {
  items: CartLine[];
  subtotal_paise: number;
};

export function CartDrawerButton() {
  const [open, setOpen] = useState(false);
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const refreshCart = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    try {
      const response = await fetch("/api/cart", { cache: "no-store" });
      const result = (await response.json()) as { ok: boolean; data?: Cart };
      if (response.ok && result.ok) {
        setCart(result.data ?? null);
      }
    } catch {
      /* Keep the last available count if the network is unavailable. */
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  async function show() {
    setError("");
    setOpen(true);
    await refreshCart(!cart);
  }

  async function updateLine(variantId: string, quantity: number) {
    setBusyId(variantId);
    setError("");
    try {
      const response = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ variant_id: variantId, quantity }),
      });
      const result = (await response.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: Cart;
      };
      if (!response.ok || !result.ok) {
        throw new Error(result.error?.message ?? "Could not update your bag.");
      }
      if (result.data) {
        setCart(result.data);
      }
      window.dispatchEvent(new Event("vekara-cart-updated"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update your bag.");
    } finally {
      setBusyId(null);
    }
  }

  useEffect(() => {
    const update = () => void refreshCart(false);
    update();
    window.addEventListener("vekara-cart-updated", update);
    return () => window.removeEventListener("vekara-cart-updated", update);
  }, [refreshCart]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const items = cart?.items ?? [];
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const portalTarget =
    open && typeof document !== "undefined"
      ? (document.querySelector(".storefront-theme") ?? document.body)
      : null;

  return (
    <>
      <button
        type="button"
        className="header-icon relative"
        aria-label="Open shopping bag"
        aria-expanded={open}
        onClick={() => void show()}
      >
        <ShoppingBag size={20} />
        {count > 0 && <span className="cart-badge">{count}</span>}
      </button>

      {open &&
        portalTarget &&
        createPortal(
          <div
            className="cart-drawer-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setOpen(false);
            }}
          >
            <aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping bag">
              <div className="flex items-center justify-between border-b border-line px-6 py-4">
                <div>
                  <h2 className="text-xl font-semibold text-brand-navy">Your bag</h2>
                  <p className="text-xs text-brand-navy/70">
                    {count === 0 ? "No items selected yet" : `${count} ${count === 1 ? "item" : "items"} in your bag`}
                  </p>
                </div>
                <button
                  type="button"
                  className="cart-drawer-close"
                  aria-label="Close bag"
                  onClick={() => setOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-4">
                {error && (
                  <p role="alert" className="mb-4 rounded-lg border border-brand-red bg-brand-white p-3 text-xs font-medium text-brand-red">
                    {error}
                  </p>
                )}

                {loading ? (
                  <p className="py-10 text-sm text-brand-navy/75">Loading your selection…</p>
                ) : items.length === 0 ? (
                  <div className="flex flex-col items-center py-12 text-center">
                    <div className="mb-4 grid h-14 w-14 place-items-center rounded-full border border-line bg-brand-paper/40 text-brand-navy">
                      <ShoppingBag size={22} />
                    </div>
                    <p className="text-base font-semibold text-brand-navy">Your bag is waiting for something good.</p>
                    <p className="mt-1.5 max-w-xs text-xs leading-5 text-brand-navy/75">
                      Explore curated shirts, jeans, cotton trousers, and footwear from our Udumalpet showroom.
                    </p>
                    <div className="mt-6 w-full max-w-xs">
                      <CtaLink href="/shop" variant="primary" size="md" fullWidth onClick={() => setOpen(false)}>
                        Explore the collection
                      </CtaLink>
                    </div>
                  </div>
                ) : (
                  <ul className="divide-y divide-line">
                    {items.map((item) => (
                      <li key={item.variant_id} className="py-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <Link
                              href={item.product.slug ? `/products/${item.product.slug}` : "/shop"}
                              onClick={() => setOpen(false)}
                              className="block truncate text-sm font-semibold text-brand-navy hover:underline"
                            >
                              {item.product.name}
                            </Link>
                            <p className="mt-1 text-xs text-brand-navy/75">
                              Size {item.variant.size}
                              {item.variant.color ? ` · ${item.variant.color}` : ""}
                            </p>
                            {typeof item.product.price_paise === "number" && (
                              <p className="mt-1 text-xs font-medium text-brand-red">
                                {formatINR(item.product.price_paise)} each
                              </p>
                            )}
                          </div>
                          <strong className="shrink-0 text-sm font-semibold text-brand-navy">
                            {formatINR(item.line_total_paise)}
                          </strong>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              className="cart-drawer-qty-btn"
                              aria-label={`Decrease quantity of ${item.product.name}`}
                              disabled={busyId === item.variant_id || item.quantity <= 1}
                              onClick={() => void updateLine(item.variant_id, item.quantity - 1)}
                            >
                              −
                            </button>
                            <span className="min-w-6 text-center text-sm font-semibold text-brand-navy">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              className="cart-drawer-qty-btn"
                              aria-label={`Increase quantity of ${item.product.name}`}
                              disabled={
                                busyId === item.variant_id ||
                                (typeof item.available_qty === "number" && item.quantity >= item.available_qty)
                              }
                              onClick={() => void updateLine(item.variant_id, item.quantity + 1)}
                            >
                              +
                            </button>
                          </div>

                          <button
                            type="button"
                            className="cart-drawer-remove-btn"
                            disabled={busyId === item.variant_id}
                            onClick={() => void updateLine(item.variant_id, 0)}
                          >
                            Remove
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {items.length > 0 && (
                <div className="border-t border-line bg-white px-6 py-5">
                  <div className="mb-4 flex items-center justify-between text-sm text-brand-navy">
                    <span className="font-medium">Subtotal</span>
                    <strong className="text-base font-semibold">{formatINR(cart?.subtotal_paise ?? 0)}</strong>
                  </div>
                  <div className="grid gap-2.5">
                    <CtaLink
                      href="/checkout"
                      variant="primary"
                      size="md"
                      fullWidth
                      onClick={() => setOpen(false)}
                    >
                      Proceed to checkout
                    </CtaLink>
                    <CtaLink
                      href="/cart"
                      variant="secondary"
                      size="sm"
                      fullWidth
                      onClick={() => setOpen(false)}
                    >
                      View bag
                    </CtaLink>
                  </div>
                </div>
              )}
            </aside>
          </div>,
          portalTarget,
        )}
    </>
  );
}

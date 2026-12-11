"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Ruler, X } from "lucide-react";
import { CtaButton } from "@/components/ui/cta";
import { track } from "@/lib/analytics/track";
import { storeCopy } from "@/content/copy";

type Variant = { id: string; size: string; color: string | null; stock_qty: number; reserved_qty: number; is_active: boolean };

export function QuickAddButton({ productSlug }: { productSlug: string }) {
  const [open, setOpen] = useState(false);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void fetch(`/api/products/${productSlug}`)
      .then((response) => response.json())
      .then((result: { ok?: boolean; data?: { variants?: Variant[] } }) => {
        if (active && result.ok) setVariants(result.data?.variants ?? []);
      })
      .catch(() => setMessage("Could not load available sizes."));
    return () => {
      active = false;
    };
  }, [open, productSlug]);

  async function add() {
    if (!selected) return;
    setBusy(true);
    setMessage("");
    setAdded(false);
    try {
      const response = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ variant_id: selected, quantity: 1 }),
      });
      const result = (await response.json()) as { ok: boolean; error?: { message: string } };
      if (!response.ok || !result.ok) throw new Error(result.error?.message ?? "Could not add item.");
      const chosen = variants.find((v) => v.id === selected);
      setAdded(true);
      setMessage("Added to your bag.");
      track("add_to_cart", { item_id: productSlug, size: chosen?.size ?? "", quantity: 1, surface: "quick_add" });
      window.dispatchEvent(new Event("vekara-cart-updated"));
      window.setTimeout(() => setAdded(false), 1200);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not add item.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="quick-add"
        onClick={() => setOpen(true)}
        aria-label="Choose a size to add to bag"
      >
        <span>{storeCopy.browse.quickAdd}</span>
        <span aria-hidden="true">+</span>
      </button>

      {open && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section className="size-picker-modal rounded-t-2xl sm:rounded-xl" role="dialog" aria-modal="true" aria-labelledby="quick-add-title">
            <button className="modal-close inline-flex min-h-[44px] min-w-[44px] items-center justify-center" aria-label="Close size picker" onClick={() => setOpen(false)}>
              <X size={20} />
            </button>
            <p className="eyebrow">Choose your fit</p>
            <h2 id="quick-add-title">Select a size</h2>
            {variants.length ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {variants.map((variant) => {
                  const available = variant.is_active && variant.stock_qty > variant.reserved_qty;
                  return (
                    <button
                      key={variant.id}
                      className="size-option min-h-[44px]"
                      type="button"
                      disabled={!available}
                      aria-pressed={selected === variant.id}
                      onClick={() => {
                        setSelected(variant.id);
                        track("select_size", { item_id: productSlug, size: variant.size, surface: "quick_add" });
                      }}
                    >
                      {variant.size}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 text-sm text-brand-navy/75">Loading available sizes…</p>
            )}

            {!selected && (
              <Link href="/size-finder" className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-brand-navy underline">
                <Ruler size={14} aria-hidden="true" />
                <span>{storeCopy.product.notSurePrompt}</span>
              </Link>
            )}

            <div className="mt-5">
              <CtaButton variant="primary" size="md" fullWidth disabled={!selected || busy} onClick={() => void add()}>
                {added && <Check size={16} aria-hidden="true" />}
                <span>{busy ? storeCopy.product.addingToBag : storeCopy.product.addToBag}</span>
              </CtaButton>
            </div>

            {message && (
              <p role={message.includes("Added") ? "status" : "alert"} className="mt-3 text-sm font-medium text-brand-navy">
                {message}
                {message.includes("Added") && (
                  <>
                    {" "}
                    <Link href="/cart" className="font-semibold text-brand-red underline underline-offset-4" onClick={() => setOpen(false)}>
                      View bag →
                    </Link>
                  </>
                )}
              </p>
            )}
            <Link className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center text-xs font-semibold text-brand-navy underline" href={`/products/${productSlug}`}>
              View full product details
            </Link>
          </section>
        </div>
      )}
    </>
  );
}

"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Heart, MessageCircle, Ruler, Truck, ZoomIn } from "lucide-react";
import type { Tables } from "@/lib/database.types";
import { startRealtimeSubscription } from "@/lib/supabase/realtime";
import { WARM_BLUR_DATA_URL } from "@/lib/ui/image-placeholder";
import { BrandMark } from "@/components/brand/brand-mark";
import { CtaButton, CtaLink } from "@/components/ui/cta";
import { formatINR } from "@/lib/money";
import { lookupIndianPincode } from "@/lib/validation/pincode";
import { track } from "@/lib/analytics/track";
import { storeCopy } from "@/content/copy";
import { getCachedWishlistIds, hydrateWishlistIds, toggleWishlistProduct, WISHLIST_UPDATED_EVENT } from "@/lib/wishlist/client-store";

type Variant = Pick<Tables<"product_variants">, "id" | "sku" | "size" | "color" | "stock_qty" | "reserved_qty" | "is_active">;

export function ProductDetailControls({
  productId,
  productSlug,
  name,
  brandName,
  categoryName,
  pricePaise,
  variants,
  sizeChartId,
  recommendedSizeLabel,
  lowStockThreshold = 3,
  deliveryWindow,
  returnsWindow,
  whatsappUrl,
}: {
  productId: string;
  productSlug: string;
  name: string;
  brandName: string;
  categoryName: string;
  pricePaise: number;
  variants: Variant[];
  sizeChartId?: string;
  recommendedSizeLabel?: string | null;
  lowStockThreshold?: number;
  deliveryWindow: string;
  returnsWindow: number | null;
  whatsappUrl: string | null;
}) {
  const router = useRouter();
  const primaryButton = useRef<HTMLButtonElement>(null);
  const [stickyVisible, setStickyVisible] = useState(false);
  const [liveVariants, setLiveVariants] = useState(variants);

  const recommendedVariant = recommendedSizeLabel
    ? variants.find((v) => v.size === recommendedSizeLabel && v.is_active && v.stock_qty > v.reserved_qty) ?? null
    : null;

  const [selected, setSelected] = useState<string | null>(recommendedVariant?.id ?? null);
  const [preselectedByProfile, setPreselectedByProfile] = useState(Boolean(recommendedVariant));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [pincode, setPincode] = useState("");
  const [delivery, setDelivery] = useState("");
  const [wishlisted, setWishlisted] = useState(false);

  useEffect(() => {
    const syncWishlist = () => {
      setWishlisted(getCachedWishlistIds().includes(productId));
    };
    syncWishlist();
    void hydrateWishlistIds().then((ids) => {
      setWishlisted(ids.includes(productId));
    });
    window.addEventListener(WISHLIST_UPDATED_EVENT, syncWishlist);
    return () => window.removeEventListener(WISHLIST_UPDATED_EVENT, syncWishlist);
  }, [productId]);

  useEffect(() => {
    track(
      "view_item",
      {
        currency: "INR",
        value: Number((pricePaise / 100).toFixed(2)),
        item_id: productSlug,
        item_name: name,
        item_brand: brandName,
        item_category: categoryName,
      },
      { dedupeKey: productId },
    );
  }, [brandName, categoryName, name, pricePaise, productId, productSlug]);

  useEffect(() => {
    const button = primaryButton.current;
    if (!button || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => setStickyVisible(window.innerWidth < 1024 && !entry.isIntersecting),
      { threshold: 0.35 },
    );
    observer.observe(button);
    const update = () => {
      const bounds = button.getBoundingClientRect();
      setStickyVisible(window.innerWidth < 1024 && (bounds.bottom <= 0 || bounds.top >= window.innerHeight));
    };
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.dispatchEvent(new CustomEvent("vekara:sticky-cart", { detail: { visible: false } }));
    };
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("vekara:sticky-cart", { detail: { visible: stickyVisible } }));
  }, [stickyVisible]);

  useEffect(() => {
    try {
      return startRealtimeSubscription(`product_detail:${productId}`, (channel) =>
        channel.on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "product_variants", filter: `product_id=eq.${productId}` },
          (payload) => {
            const updated = payload.new as Partial<Variant> & { id?: string };
            if (updated.id) {
              setLiveVariants((current) =>
                current.map((variant) => (variant.id === updated.id ? { ...variant, ...updated } : variant)),
              );
            }
          },
        ),
      );
    } catch {
      return undefined;
    }
  }, [productId]);

  const colors = [...new Set(liveVariants.map((variant) => variant.color).filter((color): color is string => Boolean(color)))];
  const anyInStock = liveVariants.some((item) => item.is_active && item.stock_qty > item.reserved_qty);
  const selectedVariant = liveVariants.find((item) => item.id === selected);
  const selectedRemaining = selectedVariant ? Math.max(0, selectedVariant.stock_qty - selectedVariant.reserved_qty) : 0;

  async function add(buyNow = false) {
    if (!selected) {
      setMessage("Please select a size above to add this item.");
      return;
    }
    setBusy(true);
    setMessage("");
    setJustAdded(false);
    try {
      const response = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ variant_id: selected, quantity: 1 }),
      });
      const result = (await response.json()) as { ok: boolean; error?: { message: string } };
      if (!response.ok || !result.ok) throw new Error(result.error?.message ?? "Could not add this item to your bag.");
      setJustAdded(true);
      setMessage(`${name} has been added to your bag.`);
      track("add_to_cart", {
        currency: "INR",
        value: Number((pricePaise / 100).toFixed(2)),
        item_id: productSlug,
        item_name: name,
        size: selectedVariant?.size ?? "",
        quantity: 1,
      });
      window.dispatchEvent(new Event("vekara-cart-updated"));
      if (buyNow) {
        router.push("/checkout");
        return;
      }
      window.setTimeout(() => setJustAdded(false), 1200);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not add this item to your bag.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleWishlist() {
    const nextSaved = await toggleWishlistProduct(productId);
    setWishlisted(nextSaved);
  }

  function handleCheckPincode() {
    const resolved = lookupIndianPincode(pincode);
    if (!resolved) {
      setDelivery("Enter a valid 6-digit Indian pincode (for example 642126).");
      return;
    }
    const location = resolved.cityHint ? `${resolved.cityHint}, ${resolved.state}` : resolved.state;
    const windowCopy =
      resolved.zone === "tamil-nadu" ? "Estimated delivery in 2–4 business days" : deliveryWindow;
    setDelivery(`Ships to ${location} (${resolved.pincode}) · ${windowCopy}.`);
  }

  const productWhatsappHref = whatsappUrl
    ? `${whatsappUrl}${whatsappUrl.includes("?") ? "&" : "?"}`
    : null;
  const whatsappAskUrl = productWhatsappHref
    ? (() => {
        try {
          const parsed = new URL(whatsappUrl!);
          parsed.searchParams.set("text", `Hi Vekara, I have a question about ${name} (${selectedVariant ? `Size ${selectedVariant.size}` : "sizing"}).`);
          return parsed.toString();
        } catch {
          return whatsappUrl;
        }
      })()
    : null;

  return (
    <>
      {colors.length > 0 && (
        <fieldset className="mt-6">
          <legend className="mb-3 text-xs font-semibold uppercase tracking-widest text-brand-navy">
            Color · {selectedVariant?.color ?? "Select"}
          </legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => {
                  const match = liveVariants.find(
                    (variant) => variant.color === color && variant.is_active && variant.stock_qty > variant.reserved_qty,
                  );
                  setSelected(match?.id ?? null);
                  setPreselectedByProfile(false);
                }}
                className="min-h-[44px] rounded-full border border-line bg-brand-white px-4 py-2 text-xs font-semibold text-brand-navy aria-pressed:border-brand-navy aria-pressed:bg-brand-navy aria-pressed:text-brand-white"
                aria-pressed={selectedVariant?.color === color}
              >
                {color}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-brand-navy">
            {storeCopy.product.selectSize}
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-brand-navy">
            {sizeChartId && (
              <a className="inline-flex min-h-[44px] items-center underline underline-offset-4" href={`#${sizeChartId}`}>
                Size chart ↗
              </a>
            )}
            <Link className="inline-flex min-h-[44px] items-center underline underline-offset-4" href="/size-finder">
              {storeCopy.product.findMySize} ↗
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {liveVariants.map((variant) => {
            const available = variant.is_active && variant.stock_qty > variant.reserved_qty;
            const remaining = Math.max(0, variant.stock_qty - variant.reserved_qty);
            const isLow = available && lowStockThreshold > 0 && remaining <= lowStockThreshold;
            return (
              <button
                key={variant.id}
                type="button"
                className="size-option min-h-[48px] px-3.5 py-2"
                aria-pressed={selected === variant.id}
                disabled={!available}
                onClick={() => {
                  setSelected(variant.id);
                  setPreselectedByProfile(false);
                  setMessage("");
                  track("select_size", { item_id: productSlug, size: variant.size });
                }}
              >
                <span className="font-semibold">{variant.size}</span>
                <span className={`block text-[10px] ${isLow ? "font-semibold text-brand-red" : ""}`}>
                  {!available ? "Sold out" : isLow ? `${remaining} left` : "In stock"}
                </span>
              </button>
            );
          })}
        </div>

        {preselectedByProfile && selectedVariant && (
          <p className="mt-2.5 text-xs font-medium text-brand-navy">
            Size {selectedVariant.size} pre-selected from your saved size profile.
          </p>
        )}

        {!selected && (
          <p className="mt-3 text-sm text-brand-navy">
            <Link href="/size-finder" className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-4">
              <Ruler size={14} aria-hidden="true" />
              <span>{storeCopy.product.notSurePrompt} →</span>
            </Link>
          </p>
        )}

        {selected && selectedVariant && (
          <p className="mt-3 text-xs font-medium text-brand-navy">
            {lowStockThreshold > 0 && selectedRemaining > 0 && selectedRemaining <= lowStockThreshold ? (
              <span className="font-semibold text-brand-red">
                Only {selectedRemaining} left in {selectedVariant.size} from live showroom stock.
              </span>
            ) : (
              <span>Size {selectedVariant.size} is in stock and ready to dispatch.</span>
            )}
          </p>
        )}
      </div>

      <div className="detail-actions mt-6">
        <button
          ref={primaryButton}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-brand-navy px-6 font-semibold text-brand-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-55"
          type="button"
          disabled={busy || !anyInStock}
          onClick={() => void add(false)}
        >
          {justAdded && <Check size={17} aria-hidden="true" />}
          <span>{busy ? storeCopy.product.addingToBag : storeCopy.product.addToBag}</span>
        </button>
        <button
          type="button"
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={wishlisted}
          onClick={toggleWishlist}
          className={`detail-wishlist-btn grid min-h-[48px] min-w-[48px] place-items-center rounded-full border border-line bg-brand-white text-brand-navy ${wishlisted ? "is-saved text-brand-red" : ""}`}
        >
          <Heart size={20} fill={wishlisted ? "currentColor" : "none"} />
        </button>
      </div>

      <div className="mt-3 grid gap-2.5 xl:grid-cols-2">
        <CtaLink variant="secondary" size="sm" href="/size-finder" fullWidth>
          <Ruler size={15} aria-hidden="true" />
          <span>{storeCopy.product.findMySize}</span>
        </CtaLink>
        {whatsappAskUrl && (
          <CtaLink
            variant="secondary"
            size="sm"
            href={whatsappAskUrl}
            target="_blank"
            rel="noopener noreferrer"
            fullWidth
            onClick={() => track("whatsapp_click", { surface: "product_page", item_id: productSlug })}
          >
            <MessageCircle size={15} aria-hidden="true" />
            <span>{storeCopy.product.askWhatsapp}</span>
          </CtaLink>
        )}
      </div>

      <p aria-live="polite" role={message.includes("added") ? "status" : "alert"} className="mt-3 min-h-5 text-sm font-medium text-brand-navy">
        {message}
        {message.includes("added") && (
          <>
            {" "}
            <Link href="/cart" className="font-semibold text-brand-red underline underline-offset-4">
              View bag →
            </Link>
          </>
        )}
      </p>

      <section className="mt-5 border-y border-line py-5" aria-label="Delivery and return assurance">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-brand-navy">
          <Truck size={15} aria-hidden="true" />
          <span>{storeCopy.product.deliveryCheckTitle}</span>
        </h2>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-stretch">
          <label className="sr-only" htmlFor="delivery-pincode">
            Enter 6-digit delivery pincode
          </label>
          <input
            className="store-input min-w-0 flex-1"
            id="delivery-pincode"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            placeholder={storeCopy.product.deliveryPlaceholder}
            value={pincode}
            onChange={(event) => {
              setPincode(event.target.value.replace(/\D/g, ""));
              setDelivery("");
            }}
          />
          <CtaButton variant="secondary" size="sm" className="shrink-0 whitespace-nowrap" onClick={handleCheckPincode}>
            {pincode.length === 6 ? `Check delivery ${pincode}` : storeCopy.product.deliveryCheckAction}
          </CtaButton>
        </div>
        {delivery && (
          <p aria-live="polite" className="mt-2 text-xs font-medium text-brand-navy">
            {delivery}
          </p>
        )}
        <p className="mt-3 text-xs leading-5 text-brand-navy/80">
          {returnsWindow ? `${returnsWindow}-day easy returns` : "Easy showroom returns"} · {deliveryWindow} ·{" "}
          <Link href="/policies/returns" className="font-semibold text-brand-navy underline underline-offset-4">
            {storeCopy.product.returnPolicyLink}
          </Link>
        </p>
      </section>

      {stickyVisible && (
        <div className="product-sticky-bar" role="region" aria-label="Quick add bar">
          <div className="min-w-0">
            <span className="sticky-price block">{formatINR(pricePaise)}</span>
            <span className="block truncate text-xs text-brand-navy/80">
              {selectedVariant ? `Size ${selectedVariant.size}` : "Choose a size above"}
            </span>
          </div>
          <CtaButton
            variant="primary"
            size="md"
            disabled={busy || !anyInStock}
            onClick={() => {
              if (!selected) {
                primaryButton.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                setMessage("Select a size to add this item.");
                return;
              }
              void add(false);
            }}
          >
            {justAdded && <Check size={16} aria-hidden="true" />}
            <span>{busy ? storeCopy.product.addingToBag : storeCopy.product.addToBag}</span>
          </CtaButton>
        </div>
      )}
    </>
  );
}

export function ProductGallery({ images, name }: { images: { url: string; alt_text: string | null }[]; name: string }) {
  const [zoom, setZoom] = useState<string | null>(null);
  return (
    <>
      <div className="gallery-grid snap-x snap-mandatory overflow-x-auto sm:overflow-visible">
        {(images.length ? images : [{ url: "", alt_text: name }]).map((image, index) => (
          <div key={`${image.url}-${index}`} className="gallery-image snap-center">
            {image.url ? (
              <Image
                src={image.url}
                alt={image.alt_text ?? `${name}, view ${index + 1}`}
                fill
                sizes="(max-width: 640px) 88vw, (max-width: 899px) 45vw, 56vw"
                preload={index === 0}
                loading={index < 2 ? "eager" : "lazy"}
                placeholder="blur"
                blurDataURL={WARM_BLUR_DATA_URL}
              />
            ) : (
              <div className="product-placeholder">
                <BrandMark variant="navy" title="Vekara emblem" />
              </div>
            )}
            <button
              type="button"
              aria-label={`Zoom ${name}, view ${index + 1}`}
              className="gallery-zoom min-h-[44px] min-w-[44px]"
              onClick={() => image.url && setZoom(image.url)}
            >
              <ZoomIn size={17} />
            </button>
          </div>
        ))}
      </div>
      {zoom && (
        <div className="modal-backdrop" role="presentation" onClick={() => setZoom(null)}>
          <button
            className="modal-close min-h-[44px] min-w-[44px] text-brand-white"
            aria-label="Close zoomed image"
            onClick={() => setZoom(null)}
          >
            ×
          </button>
          <Image src={zoom} alt={`Zoomed ${name}`} fill className="!relative max-h-[90svh] max-w-[90vw] object-contain" />
        </div>
      )}
    </>
  );
}

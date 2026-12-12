"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, BadgeCheck, Heart, Minus, Plus, RefreshCw, Ruler, ShieldCheck, ShoppingBag, X } from "lucide-react";
import { ArrowFillButton } from "@/components/ui/arrow-fill-button";
import { formatINR } from "@/lib/money";
import { WARM_BLUR_DATA_URL } from "@/lib/ui/image-placeholder";
import { BrandMark } from "@/components/brand/brand-mark";
import { ProductReviewsSection, type ProductReviewItem, type ProductReviewSummaryData } from "@/components/store/product-reviews-section";
import type { StoreProduct } from "@/components/store/product-card";

type VariantDetail = {
  id: string;
  sku: string;
  size: string;
  color: string | null;
  stock_qty: number;
  reserved_qty: number;
  is_active: boolean;
};

type ProductDetailPayload = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  fabric: string | null;
  fit: string | null;
  color: string | null;
  mrp_paise: number;
  price_paise: number;
  brand?: { id: string; name: string; slug: string } | null;
  category?: { id: string; name: string; slug: string } | null;
  images: { id: string; url: string; alt_text: string | null; position: number }[];
  variants: VariantDetail[];
  in_stock: boolean;
};

export function openProductQuickView(slug: string) {
  if (typeof window === "undefined") return;
  (window as Window & { __vekaraPendingQuickView?: string }).__vekaraPendingQuickView = slug;
  window.dispatchEvent(new CustomEvent("vekara:open-product", { detail: { slug } }));
}

export function ProductQuickViewModal() {
  const router = useRouter();
  const [slug, setSlug] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState<ProductDetailPayload | null>(null);
  const [related, setRelated] = useState<StoreProduct[]>([]);
  const [reviews, setReviews] = useState<{ items: ProductReviewItem[]; summary: ProductReviewSummaryData }>({
    items: [],
    summary: { average_rating: null, total_count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
  });
  const [activeImage, setActiveImage] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [wishlisted, setWishlisted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [pincode, setPincode] = useState("");
  const [deliveryMsg, setDeliveryMsg] = useState("");

  const close = useCallback(() => {
    setSlug(null);
    setProduct(null);
    setNotice("");
  }, []);

  const loadSlug = useCallback(async (targetSlug: string) => {
    setSlug(targetSlug);
    setLoading(true);
    setNotice("");
    setActiveImage(0);
    setQuantity(1);
    setDeliveryMsg("");
    try {
      const [prodRes, relRes, revRes] = await Promise.all([
        fetch(`/api/products/${encodeURIComponent(targetSlug)}`),
        fetch(`/api/products/${encodeURIComponent(targetSlug)}/related`),
        fetch(`/api/products/${encodeURIComponent(targetSlug)}/reviews`),
      ]);
      const prodJson = (await prodRes.json()) as { ok: boolean; data?: ProductDetailPayload };
      if (!prodRes.ok || !prodJson.ok || !prodJson.data) throw new Error("Could not load product details.");
      const loaded = prodJson.data;
      setProduct(loaded);
      const firstAvailable = loaded.variants.find((variant) => variant.is_active && variant.stock_qty > variant.reserved_qty);
      setSelectedVariantId(firstAvailable?.id ?? loaded.variants[0]?.id ?? null);
      const savedWishlist = JSON.parse(localStorage.getItem("vekara-wishlist") ?? "[]") as string[];
      setWishlisted(savedWishlist.includes(loaded.id));

      if (relRes.ok) {
        const relJson = (await relRes.json()) as { ok: boolean; data?: StoreProduct[] };
        if (relJson.ok && Array.isArray(relJson.data)) setRelated(relJson.data);
      } else {
        setRelated([]);
      }
      if (revRes.ok) {
        const revJson = (await revRes.json()) as {
          ok: boolean;
          data?: { items: ProductReviewItem[]; summary: ProductReviewSummaryData };
        };
        if (revJson.ok && revJson.data) setReviews(revJson.data);
      }
    } catch {
      setNotice("Could not open quick view right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const win = window as Window & { __vekaraPendingQuickView?: string };
    if (win.__vekaraPendingQuickView) {
      const pendingSlug = win.__vekaraPendingQuickView;
      delete win.__vekaraPendingQuickView;
      queueMicrotask(() => {
        void loadSlug(pendingSlug);
      });
    }
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ slug?: string }>).detail;
      if (detail?.slug) {
        delete win.__vekaraPendingQuickView;
        void loadSlug(detail.slug);
      }
    };
    window.addEventListener("vekara:open-product", onOpen);
    return () => window.removeEventListener("vekara:open-product", onOpen);
  }, [loadSlug]);

  useEffect(() => {
    if (!slug) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [slug, close]);

  if (!slug) return null;

  const variants = product?.variants ?? [];
  const selectedVariant = variants.find((variant) => variant.id === selectedVariantId) ?? null;
  const maxAvailable = selectedVariant ? Math.max(0, selectedVariant.stock_qty - selectedVariant.reserved_qty) : 0;
  const discount =
    product && product.mrp_paise > product.price_paise
      ? Number((BigInt(product.mrp_paise - product.price_paise) * 100n) / BigInt(product.mrp_paise))
      : 0;
  const colors = [...new Set(variants.map((variant) => variant.color).filter((color): color is string => Boolean(color)))];

  async function addToCart(buyNow: boolean) {
    if (!product || !selectedVariantId) {
      setNotice("Choose a size before continuing.");
      return;
    }
    if (maxAvailable < 1) {
      setNotice("This size is currently sold out.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ variant_id: selectedVariantId, quantity: Math.min(quantity, maxAvailable) }),
      });
      const result = (await response.json()) as { ok: boolean; error?: { message: string } };
      if (!response.ok || !result.ok) throw new Error(result.error?.message ?? "Could not add item to bag.");
      window.dispatchEvent(new Event("vekara-cart-updated"));
      if (buyNow) {
        close();
        router.push("/checkout");
        return;
      }
      setNotice(`${product.name} (${selectedVariant?.size}) added to your bag.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not add item to bag.");
    } finally {
      setBusy(false);
    }
  }

  function toggleWishlist() {
    if (!product) return;
    const saved = JSON.parse(localStorage.getItem("vekara-wishlist") ?? "[]") as string[];
    const next = saved.includes(product.id) ? saved.filter((id) => id !== product.id) : [...saved, product.id];
    localStorage.setItem("vekara-wishlist", JSON.stringify(next));
    setWishlisted(next.includes(product.id));
    window.dispatchEvent(new Event("vekara-wishlist-updated"));
  }

  return (
    <div className="qv-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="qv-dialog" role="dialog" aria-modal="true" aria-label={product?.name ?? "Product quick view"}>
        <div className="qv-topbar">
          <div className="qv-topbar-meta">
            <span>{product?.brand?.name ?? "Vekara Collection"}</span>
            {product?.category?.name && (
              <>
                <span aria-hidden="true">·</span>
                <span>{product.category.name}</span>
              </>
            )}
          </div>
          <div className="qv-topbar-actions">
            {product && (
              <Link href={`/products/${product.slug}`} className="qv-fullpage-link" onClick={close}>
                <span>Full product page</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            )}
            <button type="button" className="qv-close-btn" aria-label="Close product popup" onClick={close}>
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="qv-scroll-body">
          {loading || !product ? (
            <div className="qv-loading-state">
              <div className="qv-skeleton-media" />
              <div className="qv-skeleton-copy">
                <div className="qv-skel-line w-1/3" />
                <div className="qv-skel-line w-3/4 h-8" />
                <div className="qv-skel-line w-1/2" />
                <div className="qv-skel-line w-full h-24" />
              </div>
            </div>
          ) : (
            <>
              <div className="qv-main-grid">
                <div className="qv-gallery">
                  <div className="qv-main-photo">
                    {product.images[activeImage] ? (
                      <Image
                        src={product.images[activeImage].url}
                        alt={product.images[activeImage].alt_text ?? product.name}
                        fill
                        sizes="(max-width: 767px) 92vw, 480px"
                        className="object-cover"
                        placeholder="blur"
                        blurDataURL={WARM_BLUR_DATA_URL}
                      />
                    ) : (
                      <div className="product-placeholder">
                        <BrandMark variant="navy" title="Vekara emblem" />
                      </div>
                    )}
                    {discount > 0 ? <span className="discount-chip">-{discount}%</span> : <span className="new-chip">NEW</span>}
                  </div>
                  {product.images.length > 1 && (
                    <div className="qv-thumbs">
                      {product.images.map((image, idx) => (
                        <button
                          key={image.id}
                          type="button"
                          className={`qv-thumb-btn ${idx === activeImage ? "is-active" : ""}`}
                          onClick={() => setActiveImage(idx)}
                          aria-label={`View image ${idx + 1}`}
                        >
                          <Image src={image.url} alt={image.alt_text ?? `${product.name} view ${idx + 1}`} fill sizes="80px" className="object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="qv-details-col">
                  <p className="eyebrow">{product.brand?.name ?? "Vekara"}</p>
                  <h2 className="qv-title">{product.name}</h2>

                  <div className="qv-price-wrap">
                    <span className="qv-price">{formatINR(product.price_paise)}</span>
                    {discount > 0 && (
                      <>
                        <del className="qv-mrp">{formatINR(product.mrp_paise)}</del>
                        <span className="qv-save-badge">Save {discount}%</span>
                      </>
                    )}
                  </div>
                  <p className="qv-tax-note">Inclusive of all taxes · GST compliant invoice</p>

                  {product.description && <p className="qv-description">{product.description}</p>}

                  {(product.fabric || product.fit) && (
                    <div className="qv-specs-pills">
                      {product.fabric && <span>Fabric: <strong>{product.fabric}</strong></span>}
                      {product.fit && <span>Fit: <strong>{product.fit}</strong></span>}
                    </div>
                  )}

                  {colors.length > 0 && (
                    <div className="qv-option-group">
                      <span className="qv-option-label">Color: {selectedVariant?.color ?? colors[0]}</span>
                      <div className="qv-color-list">
                        {colors.map((color) => (
                          <button
                            key={color}
                            type="button"
                            className={`qv-color-pill ${selectedVariant?.color === color ? "is-selected" : ""}`}
                            onClick={() => {
                              const match = variants.find((v) => v.color === color && v.is_active && v.stock_qty > v.reserved_qty) ?? variants.find((v) => v.color === color);
                              if (match) setSelectedVariantId(match.id);
                            }}
                          >
                            {color}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="qv-option-group">
                    <div className="qv-size-header">
                      <span className="qv-option-label">Select Size &amp; Live Stock</span>
                      <Link href="/size-finder" className="qv-size-guide-link" onClick={close}>
                        <Ruler size={14} aria-hidden="true" />
                        <span>Size Analyser</span>
                      </Link>
                    </div>
                    <div className="qv-sizes-grid">
                      {variants.map((variant) => {
                        const available = variant.is_active && variant.stock_qty > variant.reserved_qty;
                        const remaining = Math.max(0, variant.stock_qty - variant.reserved_qty);
                        return (
                          <button
                            key={variant.id}
                            type="button"
                            disabled={!available}
                            aria-pressed={selectedVariantId === variant.id}
                            className={`qv-size-btn ${selectedVariantId === variant.id ? "is-selected" : ""}`}
                            onClick={() => {
                              setSelectedVariantId(variant.id);
                              setQuantity(1);
                              setNotice("");
                            }}
                          >
                            <strong>{variant.size}</strong>
                            <span>{!available ? "Sold out" : remaining <= 3 ? `${remaining} left` : "In stock"}</span>
                          </button>
                        );
                      })}
                    </div>
                    {selectedVariant && (
                      <p className="qv-stock-status">
                        {maxAvailable > 0
                          ? maxAvailable <= 3
                            ? `Only ${maxAvailable} unit${maxAvailable === 1 ? "" : "s"} remaining in size ${selectedVariant.size} — ready to dispatch.`
                            : `Size ${selectedVariant.size} is in stock (${maxAvailable} available) · Ships from Udumalpet showroom.`
                          : `Size ${selectedVariant.size} is currently out of stock.`}
                      </p>
                    )}
                  </div>

                  <div className="qv-purchase-row">
                    <div className="qv-qty-stepper" aria-label="Quantity">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={quantity <= 1}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      >
                        <Minus size={14} />
                      </button>
                      <span>{quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={quantity >= Math.max(1, maxAvailable)}
                        onClick={() => setQuantity((q) => Math.min(Math.max(1, maxAvailable), q + 1))}
                      >
                        <Plus size={14} />
                      </button>
                    </div>

                    <button
                      type="button"
                      className="cta-pill cta-pill-dark qv-add-btn"
                      disabled={busy || maxAvailable < 1}
                      onClick={() => void addToCart(false)}
                    >
                      <ShoppingBag size={16} aria-hidden="true" />
                      <span>{busy ? "Adding…" : "Add to cart"}</span>
                    </button>

                    <button
                      type="button"
                      aria-label={wishlisted ? "Remove from wishlist" : "Save to wishlist"}
                      aria-pressed={wishlisted}
                      className={`qv-wish-btn ${wishlisted ? "is-saved" : ""}`}
                      onClick={toggleWishlist}
                    >
                      <Heart size={18} fill={wishlisted ? "currentColor" : "none"} />
                    </button>
                  </div>

                  <ArrowFillButton
                    as="button"
                    type="button"
                    fullWidth
                    btnText="Buy now"
                    variant="primary"
                    disabled={busy || maxAvailable < 1}
                    onClick={() => void addToCart(true)}
                  />

                  {notice && (
                    <p role={notice.includes("added") ? "status" : "alert"} className="qv-notice-banner">
                      {notice}{" "}
                      {notice.includes("added") && (
                        <Link href="/cart" className="underline font-semibold" onClick={close}>
                          View bag →
                        </Link>
                      )}
                    </p>
                  )}

                  <div className="qv-pincode-row">
                    <input
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Check delivery pincode (e.g. 642126)"
                      value={pincode}
                      onChange={(event) => {
                        setPincode(event.target.value.replace(/\D/g, ""));
                        setDeliveryMsg("");
                      }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDeliveryMsg(
                          /^[1-9]\d{5}$/.test(pincode)
                            ? "Estimated delivery: 3–6 business days via tracked courier."
                            : "Enter a valid 6-digit Indian pincode.",
                        )
                      }
                    >
                      Check
                    </button>
                  </div>
                  {deliveryMsg && <p className="qv-delivery-msg">{deliveryMsg}</p>}

                  <div className="qv-trust-mini">
                    <span><BadgeCheck size={14} aria-hidden="true" /> Authentic Brand</span>
                    <span><RefreshCw size={14} aria-hidden="true" /> Easy Returns</span>
                    <span><ShieldCheck size={14} aria-hidden="true" /> Cashfree Secure</span>
                  </div>
                </div>
              </div>

              <ProductReviewsSection
                productSlug={product.slug}
                initialItems={reviews.items}
                initialSummary={reviews.summary}
                compact
              />

              {related.length > 0 && (
                <section className="qv-similar-section" aria-label="Similar products">
                  <div className="qv-similar-head">
                    <div>
                      <p className="eyebrow">Pair it with</p>
                      <h3>Similar Styles</h3>
                    </div>
                    <Link href={`/category/${product.category?.slug ?? "apparel"}`} className="text-link" onClick={close}>
                      Explore category ↗
                    </Link>
                  </div>
                  <div className="qv-similar-grid">
                    {related.slice(0, 4).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="qv-similar-card"
                        onClick={() => void loadSlug(item.slug)}
                      >
                        <div className="qv-similar-media">
                          {item.images?.[0] ? (
                            <Image src={item.images[0].url} alt={item.name} fill sizes="180px" className="object-cover" />
                          ) : (
                            <BrandMark variant="navy" title="Vekara emblem" />
                          )}
                        </div>
                        <div className="qv-similar-copy">
                          <span className="qv-similar-brand">{item.brand?.name ?? item.brand_name ?? "Vekara"}</span>
                          <strong>{item.name}</strong>
                          <em>{formatINR(item.price_paise)}</em>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { formatINR } from "@/lib/money";
import { QuickAddButton } from "@/components/store/quick-add-button";
import { WishlistHeartButton } from "@/components/store/wishlist-heart-button";
import { openProductQuickView } from "@/components/store/product-quick-view-modal";
import { BrandMark } from "@/components/brand/brand-mark";
import { WARM_BLUR_DATA_URL } from "@/lib/ui/image-placeholder";

export type StoreProduct = {
  id: string;
  name: string;
  slug: string;
  price_paise: number;
  mrp_paise?: number;
  brand?: { name: string } | null;
  brand_name?: string;
  in_stock?: boolean;
  sizes?: string[];
  images?: { url: string; alt_text: string | null }[];
};

export function ProductCard({ product }: { product: StoreProduct }) {
  const images = product.images ?? [];
  const hasSavings = Boolean(product.mrp_paise && product.mrp_paise > product.price_paise);
  const savingsPaise = hasSavings ? product.mrp_paise! - product.price_paise : 0;
  const discount = hasSavings
    ? Number((BigInt(savingsPaise) * 100n) / BigInt(product.mrp_paise!))
    : 0;
  const brandLabel = product.brand?.name ?? product.brand_name;
  const sizes = product.sizes ?? [];

  function handleOpenPopup(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    openProductQuickView(product.slug);
  }

  return (
    <article className="product-card group relative">
      <div className="product-card-media">
        <Link
          href={`/products/${product.slug}`}
          aria-label={`View ${product.name}`}
          className="product-card-media-link"
          onClick={handleOpenPopup}
        >
          {images[0] ? (
            <Image
              className="product-card-image"
              src={images[0].url}
              alt={images[0].alt_text ?? product.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              placeholder="blur"
              blurDataURL={WARM_BLUR_DATA_URL}
            />
          ) : (
            <div className="product-placeholder">
              <BrandMark variant="navy" title="Vekara emblem" />
            </div>
          )}
          {images[1] && (
            <Image
              className="product-card-image product-card-image-hover"
              src={images[1].url}
              alt={images[1].alt_text ?? `${product.name}, alternate view`}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              placeholder="blur"
              blurDataURL={WARM_BLUR_DATA_URL}
            />
          )}
        </Link>
        {discount > 0 ? <span className="discount-chip">-{discount}%</span> : <span className="new-chip">NEW</span>}
        <WishlistHeartButton productId={product.id} productName={product.name} />
        <QuickAddButton productSlug={product.slug} />
      </div>
      <div className="product-card-body">
        {brandLabel && <p className="product-brand">{brandLabel}</p>}
        <Link href={`/products/${product.slug}`} className="product-name product-name-overlay" onClick={handleOpenPopup}>
          {product.name}
        </Link>
        <div className="product-price-row">
          <span className="product-price">{formatINR(product.price_paise)}</span>
          {discount > 0 && (
            <>
              <span className="product-mrp">{formatINR(product.mrp_paise!)}</span>
              <span className="product-discount-inline">{discount}% off</span>
            </>
          )}
        </div>
        {sizes.length > 0 && (
          <p className="product-sizes-line" aria-label="Available sizes">
            {sizes.slice(0, 5).join(" · ")}
          </p>
        )}
      </div>
    </article>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import {
  getCachedWishlistIds,
  hydrateWishlistIds,
  toggleWishlistProduct,
  WISHLIST_UPDATED_EVENT,
} from "@/lib/wishlist/client-store";

export function WishlistHeartButton({ productId, productName }: { productId: string; productName: string }) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => {
      setSaved(getCachedWishlistIds().includes(productId));
    };
    sync();
    void hydrateWishlistIds().then((ids) => {
      setSaved(ids.includes(productId));
    });
    window.addEventListener(WISHLIST_UPDATED_EVENT, sync);
    return () => window.removeEventListener(WISHLIST_UPDATED_EVENT, sync);
  }, [productId]);

  async function toggle() {
    const nextSaved = await toggleWishlistProduct(productId);
    setSaved(nextSaved);
  }

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      aria-label={saved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`}
      aria-pressed={saved}
      className={`product-wishlist-btn${saved ? " is-saved" : ""}`}
    >
      <Heart size={16} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}

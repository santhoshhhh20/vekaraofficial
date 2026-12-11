"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ProductCard, type StoreProduct } from "@/components/store/product-card";
import { hydrateWishlistIds, WISHLIST_UPDATED_EVENT } from "@/lib/wishlist/client-store";

type Response = { ok: boolean; data?: StoreProduct[] };

export function WishlistProducts() {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    async function load(forceHydrate = false) {
      const ids = await hydrateWishlistIds(forceHydrate);
      if (!active) return;
      if (!ids.length) {
        setProducts([]);
        setLoaded(true);
        return;
      }
      try {
        const response = await fetch(`/api/products/recent?ids=${ids.slice(0, 24).join(",")}`, { cache: "no-store" });
        const result = (await response.json()) as Response;
        if (active && response.ok && result.ok && result.data) {
          setProducts(result.data.filter((product) => ids.includes(product.id)));
        }
      } finally {
        if (active) setLoaded(true);
      }
    }
    const onChange = () => void load(false);
    void load(true);
    window.addEventListener(WISHLIST_UPDATED_EVENT, onChange);
    return () => {
      active = false;
      window.removeEventListener(WISHLIST_UPDATED_EVENT, onChange);
    };
  }, []);

  if (!loaded) return <p>Loading your saved pieces…</p>;
  if (!products.length) {
    return (
      <div className="empty-state">
        <h2>Nothing saved just yet</h2>
        <p className="text-sm text-muted">Save pieces you love and come back to them anytime.</p>
        <Link className="button-dark" href="/shop">
          Explore the collection
        </Link>
      </div>
    );
  }
  return (
    <div className="product-grid">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}

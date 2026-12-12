"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatINR } from "@/lib/money";

type Product = { id: string; slug: string; name: string; price_paise: number };
type Envelope = { ok: true; data: Product[] } | { ok: false; error: { message: string } };
const storageKey = "vekara_recent_products_v1";

export function RecentlyViewed({ product, signedIn }: { product?: Product; signedIn: boolean }) {
  const [items, setItems] = useState<Product[]>([]);
  const productId = product?.id ?? null;

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        let ids: string[] = [];
        if (!signedIn) {
          try {
            ids = JSON.parse(localStorage.getItem(storageKey) ?? "[]") as string[];
          } catch {
            ids = [];
          }
          if (productId) {
            ids = [productId, ...ids.filter((id) => id !== productId)].slice(0, 8);
            localStorage.setItem(storageKey, JSON.stringify(ids));
          }
        }
        if (!signedIn && ids.length === 0) return;
        const response = await fetch(`/api/products/recent?ids=${encodeURIComponent(ids.join(","))}`, { cache: "no-store" });
        const result = (await response.json()) as Envelope;
        if (!response.ok || !result.ok) return;
        if (active) {
          setItems(result.data.filter((item) => item.id !== productId).slice(0, 8));
        }
        if (signedIn && productId) {
          await fetch("/api/products/views", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ product_id: productId }),
          });
        }
      } catch {
        // Recently viewed is optional and should not interrupt browsing.
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [productId, signedIn]);

  if (items.length === 0) return null;

  return (
    <section className="space-y-4 border-t border-line pt-10" aria-label="Recently viewed">
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <p className="eyebrow">Your browse history</p>
          <h2 className="mt-1 text-2xl font-semibold text-brand-navy">Recently viewed</h2>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item) => (
          <li className="rounded-lg border border-line bg-brand-white p-4" key={item.id}>
            <Link href={`/products/${item.slug}`} className="block font-semibold text-brand-navy hover:underline">
              {item.name}
            </Link>
            <p className="mt-1 text-sm font-semibold text-brand-red">{formatINR(item.price_paise)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

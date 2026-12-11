"use client";
import { useState } from "react";
import { ProductCard, type StoreProduct } from "@/components/store/product-card";

type Page = { items: StoreProduct[]; nextCursor: string | null };
type Envelope = { ok: true; data: Page } | { ok: false; error: { code: string; message: string } };
export function LoadMoreProducts({ initialItems, initialCursor, query }: { initialItems: StoreProduct[]; initialCursor: string | null; query: string }) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function loadMore() {
    if (!cursor || busy) return;
    setBusy(true); setError("");
    try {
      const params = new URLSearchParams(query); params.set("limit", "48"); params.set("cursor", cursor);
      const response = await fetch(`/api/products?${params.toString()}`, { cache: "no-store" });
      const result = await response.json() as Envelope;
      if (!response.ok || !result.ok) throw new Error(result.ok ? "Could not load more pieces." : result.error.message);
      setItems((current) => [...current, ...result.data.items]); setCursor(result.data.nextCursor);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load more pieces."); }
    finally { setBusy(false); }
  }
  return <>
    <div className="product-grid" aria-live="polite">{items.map((product) => <ProductCard key={product.id} product={product} />)}</div>
    {cursor && <div className="load-more-wrap"><button type="button" className="button-dark" onClick={() => void loadMore()} disabled={busy}>{busy ? "Loading more…" : "Load more"}</button>{error && <p role="alert">{error}</p>}</div>}
  </>;
}

"use client";
import { useState } from "react";
import { saveAdminRecord } from "@/app/(admin)/actions";

type Variant = { id: string; product_id: string; sku: string; size: string; color: string | null; stock_qty: number; reserved_qty: number; weight_grams: number; is_active: boolean };
export function ProductStockPanel({ initialVariants }: { initialVariants: Variant[] }) {
  const [variants, setVariants] = useState(initialVariants);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  async function save(variant: Variant) {
    if (variant.stock_qty < variant.reserved_qty) {
      setMessage(`Stock for ${variant.sku} cannot be lower than its ${variant.reserved_qty} reserved units.`);
      return;
    }
    setBusyId(variant.id); setMessage("");
    try {
      await saveAdminRecord({ entity: "product_variants", id: variant.id, value: variant as unknown as Record<string, unknown> });
      setMessage(`Stock updated for ${variant.sku}.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not update stock."); }
    finally { setBusyId(null); }
  }
  return <section className="space-y-3"><h2 className="text-lg font-medium">Product stock</h2><div className="max-h-96 overflow-auto rounded border"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">SKU</th><th className="p-2">Size</th><th className="p-2">Available</th><th className="p-2">Stock quantity</th><th /></tr></thead><tbody>{variants.map((variant) => <tr className="border-t" key={variant.id}><td className="p-2">{variant.sku}</td><td className="p-2">{variant.size}</td><td className="p-2">{Math.max(0, variant.stock_qty - variant.reserved_qty)}</td><td className="p-2"><label className="sr-only" htmlFor={`stock-${variant.sku}`}>Stock quantity for {variant.sku}</label><input id={`stock-${variant.sku}`} data-testid={`stock-input-${variant.sku}`} className="w-24 rounded border p-1" type="number" min={variant.reserved_qty} value={variant.stock_qty} onChange={(event) => { const next = Number(event.target.value); setVariants((rows) => rows.map((row) => row.id === variant.id ? { ...row, stock_qty: Number.isSafeInteger(next) ? next : row.stock_qty } : row)); }} /></td><td className="p-2"><button data-testid={`save-stock-${variant.sku}`} disabled={busyId === variant.id} onClick={() => void save(variant)}>{busyId === variant.id ? "Saving…" : "Save"}</button></td></tr>)}</tbody></table></div>{message && <p role="status">{message}</p>}</section>;
}

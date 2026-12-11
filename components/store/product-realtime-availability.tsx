"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, XCircle } from "lucide-react";
import { startRealtimeSubscription } from "@/lib/supabase/realtime";

type Variant = {
  id: string;
  sku: string;
  size: string;
  color: string | null;
  stock_qty: number;
  reserved_qty: number;
  is_active: boolean;
};

export function ProductRealtimeAvailability({
  productId,
  initialVariants,
  lowStockThreshold = 3,
}: {
  productId: string;
  initialVariants: Variant[];
  lowStockThreshold?: number;
}) {
  const [variants, setVariants] = useState(initialVariants);

  useEffect(() => {
    try {
      return startRealtimeSubscription(`variant_availability:${productId}`, (channel) =>
        channel.on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "product_variants",
            filter: `product_id=eq.${productId}`,
          },
          (payload) => {
            const updated = payload.new as Partial<Variant> & { id?: string };
            if (!updated.id) return;
            setVariants((current) =>
              current.map((variant) => (variant.id === updated.id ? ({ ...variant, ...updated } as Variant) : variant)),
            );
          },
        ),
      );
    } catch {
      return undefined;
    }
  }, [productId]);

  return (
    <ul aria-live="polite" className="flex flex-wrap gap-2">
      {variants.map((variant) => {
        const available = variant.is_active ? Math.max(0, variant.stock_qty - variant.reserved_qty) : 0;
        const isOut = available === 0;
        const isLow = available > 0 && lowStockThreshold > 0 && available <= lowStockThreshold;
        const message = isOut
          ? `Out of stock in ${variant.size}.`
          : isLow
            ? `Only ${available} left in ${variant.size}.`
            : `In stock in ${variant.size}.`;

        return (
          <li
            key={variant.id}
            data-testid={`availability-${variant.sku}`}
            className="inline-flex items-center gap-1.5 rounded border border-line bg-brand-white px-3 py-2 text-xs font-medium text-brand-navy"
          >
            {isOut ? (
              <XCircle size={13} className="text-brand-navy/55" aria-hidden="true" />
            ) : isLow ? (
              <AlertCircle size={13} className="text-brand-red" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={13} className="text-brand-navy" aria-hidden="true" />
            )}
            <span>
              {variant.size}
              {variant.color ? ` · ${variant.color}` : ""}
            </span>
            <span className="sr-only"> {message}</span>
            <span aria-hidden="true" className={isLow ? "font-semibold text-brand-red" : "text-brand-navy/80"}>
              {isOut ? " · Out of stock" : isLow ? ` · Only ${available} left` : " · In stock"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

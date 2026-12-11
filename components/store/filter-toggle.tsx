"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { CtaButton } from "@/components/ui/cta";
import { track } from "@/lib/analytics/track";
import { storeCopy } from "@/content/copy";

type BrandOption = { id: string; name: string; slug: string };

export function FilterToggle({
  basePath,
  brands,
  currentFilters,
}: {
  basePath: string;
  brands: BrandOption[];
  currentFilters: { brand?: string; size?: string; color?: string; fabric?: string; min?: string; max?: string };
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-brand-navy px-4 text-sm font-semibold text-brand-navy lg:hidden"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal size={15} aria-hidden="true" />
        <span>{storeCopy.browse.openFilters}</span>
      </button>

      {open && (
        <div
          className="filter-sheet-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section className="filter-sheet-panel" role="dialog" aria-modal="true" aria-labelledby="mobile-filter-title">
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <h2 id="mobile-filter-title" className="text-lg font-semibold text-brand-navy">
                Filter styles
              </h2>
              <button
                type="button"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-line text-brand-navy"
                aria-label={storeCopy.browse.closeFilters}
                onClick={() => setOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form
              action={basePath}
              className="space-y-4"
              onSubmit={() => {
                track("filter_apply", { surface: "mobile_sheet" });
                setOpen(false);
              }}
            >
              <fieldset className="space-y-2 border-b border-line pb-4">
                <legend className="text-xs font-semibold uppercase tracking-widest text-brand-navy">Brand</legend>
                <div className="grid grid-cols-2 gap-2 pt-2">
                  {brands.slice(0, 12).map((item) => (
                    <label key={item.id} className="flex min-h-[44px] items-center gap-2 text-sm text-brand-navy">
                      <input type="radio" name="brand" value={item.slug} defaultChecked={currentFilters.brand === item.slug} />
                      <span>{item.name}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="space-y-2 border-b border-line pb-4">
                <legend className="text-xs font-semibold uppercase tracking-widest text-brand-navy">Size</legend>
                <select className="store-input" aria-label="Filter by size" name="size" defaultValue={currentFilters.size ?? ""}>
                  <option value="">All sizes</option>
                  {["XS", "S", "M", "L", "XL", "XXL", "28", "30", "32", "34", "36"].map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </fieldset>
              <fieldset className="space-y-2 border-b border-line pb-4">
                <legend className="text-xs font-semibold uppercase tracking-widest text-brand-navy">Color</legend>
                <input
                  className="store-input"
                  type="text"
                  name="color"
                  aria-label="Filter by color"
                  placeholder="e.g. Navy"
                  defaultValue={currentFilters.color}
                />
              </fieldset>
              <fieldset className="space-y-2 border-b border-line pb-4">
                <legend className="text-xs font-semibold uppercase tracking-widest text-brand-navy">Price (₹)</legend>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    className="store-input"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    name="min"
                    placeholder="From"
                    aria-label="Minimum price in rupees"
                    defaultValue={currentFilters.min}
                  />
                  <input
                    className="store-input"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    name="max"
                    placeholder="To"
                    aria-label="Maximum price in rupees"
                    defaultValue={currentFilters.max}
                  />
                </div>
              </fieldset>
              <fieldset className="space-y-2 pb-2">
                <legend className="text-xs font-semibold uppercase tracking-widest text-brand-navy">Fabric</legend>
                <select className="store-input" aria-label="Filter by fabric" name="fabric" defaultValue={currentFilters.fabric ?? ""}>
                  <option value="">All fabrics</option>
                  <option>Cotton</option>
                  <option>Linen</option>
                  <option>Denim</option>
                  <option>Wool</option>
                </select>
              </fieldset>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <CtaButton variant="primary" size="md" type="submit" fullWidth>
                  {storeCopy.browse.applyFilters}
                </CtaButton>
                <Link
                  href={basePath}
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-brand-navy text-sm font-semibold text-brand-navy"
                >
                  {storeCopy.browse.clearAll}
                </Link>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, LayoutGrid, Columns3 } from "lucide-react";
import { ProductCard, type StoreProduct } from "@/components/store/product-card";
import { ArrowFillButton } from "@/components/ui/arrow-fill-button";

export function ProductRail({
  eyebrow,
  title,
  href,
  ctaLabel = "View all",
  items,
  sublinks,
  sectionIndex,
}: {
  eyebrow: string;
  title: string;
  href: string;
  ctaLabel?: string;
  items: StoreProduct[];
  sublinks?: { id: string; name: string; slug: string }[];
  sectionIndex?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [gridMode, setGridMode] = useState(false);

  if (items.length === 0) return null;

  function slide(direction: -1 | 1) {
    const node = trackRef.current;
    if (!node) return;
    const distance = Math.max(280, node.clientWidth * 0.78);
    node.scrollBy({ left: direction * distance, behavior: "smooth" });
  }

  return (
    <section className="showcase-section" aria-label={title}>
      <div className="showcase-header">
        <div className="showcase-title-wrap">
          <p className="eyebrow">
            {sectionIndex ? `${sectionIndex} · ` : ""}
            {eyebrow}
          </p>
          <h2>{title}</h2>
          {sublinks && sublinks.length > 0 && (
            <div className="showcase-sublinks" aria-label={`${title} subcategories`}>
              {sublinks.slice(0, 8).map((child) => (
                <Link key={child.id} href={`/category/${child.slug}`} className="showcase-sublink">
                  {child.name}
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="showcase-controls">
          <button
            type="button"
            className="showcase-toggle-btn"
            onClick={() => setGridMode((current) => !current)}
            aria-pressed={gridMode}
          >
            {gridMode ? <Columns3 size={15} aria-hidden="true" /> : <LayoutGrid size={15} aria-hidden="true" />}
            <span>{gridMode ? "Carousel" : `Grid (${items.length})`}</span>
          </button>
          {!gridMode && (
            <div className="showcase-arrows">
              <button type="button" className="showcase-arrow-btn" onClick={() => slide(-1)} aria-label={`Scroll ${title} left`}>
                <ArrowLeft size={16} />
              </button>
              <button type="button" className="showcase-arrow-btn" onClick={() => slide(1)} aria-label={`Scroll ${title} right`}>
                <ArrowRight size={16} />
              </button>
            </div>
          )}
          <ArrowFillButton
            btnText={ctaLabel}
            href={href}
            size="sm"
            variant="primary"
          />
        </div>
      </div>

      {gridMode ? (
        <div className="product-grid showcase-grid">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div ref={trackRef} className="product-rail-track" role="region" aria-label={`${title} carousel`}>
          {items.map((product) => (
            <div key={product.id} className="product-rail-slide">
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

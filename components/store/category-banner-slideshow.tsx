"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { normalizeCategoryBannerSlug, type BannerSlideRecord } from "@/lib/brand/category-banners";
import { startRealtimeSubscription } from "@/lib/supabase/realtime";
import { WARM_BLUR_DATA_URL } from "@/lib/ui/image-placeholder";

type Envelope =
  | { ok: true; data: BannerSlideRecord[] }
  | { ok: false; error: { message: string } };

export function CategoryBannerSlideshow({
  categorySlug,
  categoryTitle,
  categoryGroup,
  initialBanners,
}: {
  categorySlug: string;
  categoryTitle: string;
  categoryGroup?: { name: string; slug: string } | null;
  initialBanners: BannerSlideRecord[];
}) {
  const normalizedSlug = normalizeCategoryBannerSlug(categorySlug);
  const [banner, setBanner] = useState<BannerSlideRecord | null>(initialBanners[0] ?? null);

  useEffect(() => {
    try {
      return startRealtimeSubscription(`storefront:category-banners:${normalizedSlug}`, (channel) =>
        channel.on("postgres_changes", { event: "*", schema: "public", table: "banners" }, () => {
          void fetch(`/api/banners?category=${encodeURIComponent(normalizedSlug)}`, { cache: "no-store" })
            .then(async (response) => {
              const result = (await response.json()) as Envelope;
              if (response.ok && result.ok) {
                setBanner(result.data[0] ?? null);
              }
            })
            .catch(() => undefined);
        }),
      );
    } catch {
      return undefined;
    }
  }, [normalizedSlug]);

  if (!banner) {
    return null;
  }

  const ctaHref = banner.cta_url?.trim() || `/category/${normalizedSlug}`;
  const ctaText = banner.cta_text?.trim() || `Explore ${categoryTitle}`;

  return (
    <section
      aria-label={`${categoryTitle} category banner`}
      className="category-hero-slideshow"
      data-testid="category-banner-slideshow"
    >
      <div className="category-hero-slide">
        <picture className="category-hero-media">
          <source media="(max-width: 767px)" srcSet={banner.image_mobile_url ?? banner.image_desktop_url} />
          <Image
            src={banner.image_desktop_url}
            alt={`${categoryTitle}${banner.subtitle ? ` — ${banner.subtitle}` : ""}`}
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
            placeholder="blur"
            blurDataURL={WARM_BLUR_DATA_URL}
          />
        </picture>

        <div className="category-hero-scrim" aria-hidden="true" />

        <div className="store-container category-hero-inner">
          <div className="category-hero-copy">
            <nav className="category-hero-breadcrumb" aria-label="Breadcrumb">
              <Link href="/">Home</Link>
              {categoryGroup && (
                <>
                  <span aria-hidden="true">/</span>
                  <Link href={`/category/${categoryGroup.slug}`}>{categoryGroup.name}</Link>
                </>
              )}
              <span aria-hidden="true">/</span>
              <span aria-current="page">{categoryTitle}</span>
            </nav>

            <p className="category-hero-eyebrow">
              VEKARA COLLECTION · {banner.title.toUpperCase()}
            </p>
            <h1 className="category-hero-title">{categoryTitle}</h1>
            {banner.subtitle && <p className="category-hero-subtitle">{banner.subtitle}</p>}
            <Link href={ctaHref} className="category-hero-cta">
              <span>{ctaText}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

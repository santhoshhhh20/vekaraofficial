"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Clock, Star } from "lucide-react";
import { ArrowFillButton } from "@/components/ui/arrow-fill-button";
import { HERO_AUTOPLAY_INTERVAL_MS, getNextBannerIndex, getPrevBannerIndex } from "@/lib/brand/banner-timing";
import { startRealtimeSubscription } from "@/lib/supabase/realtime";
import { WARM_BLUR_DATA_URL } from "@/lib/ui/image-placeholder";
import { BrandMark } from "@/components/brand/brand-mark";
import { storeCopy } from "@/content/copy";

type Banner = {
  id: string;
  title: string;
  subtitle: string | null;
  image_desktop_url: string;
  image_mobile_url: string | null;
  cta_text: string | null;
  cta_url: string | null;
  ends_at?: string | null;
};
type Envelope = { ok: true; data: Banner[] } | { ok: false; error: { message: string } };

function formatRealCountdown(endsAt: string | null | undefined, nowMs: number): string | null {
  if (!endsAt) return null;
  const endMs = Date.parse(endsAt);
  if (!Number.isFinite(endMs) || endMs <= nowMs) return null;
  const diffMs = endMs - nowMs;
  const hoursTotal = Math.floor(diffMs / 3_600_000);
  const days = Math.floor(hoursTotal / 24);
  const hours = hoursTotal % 24;
  if (days >= 1) return `Offer ends in ${days}d ${hours}h`;
  const mins = Math.max(1, Math.floor((diffMs % 3_600_000) / 60_000));
  return hours >= 1 ? `Offer ends in ${hours}h ${mins}m` : `Offer ends in ${mins}m`;
}

export function BannerSlideshow({
  initialBanners,
  storeRating,
}: {
  initialBanners: Banner[];
  headline?: string;
  storeRating?: { rating: number | null; reviewCount: number } | null;
}) {
  const [banners, setBanners] = useState(initialBanners);
  const [index, setIndex] = useState(0);
  const [hasCycled, setHasCycled] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [hiddenPaused, setHiddenPaused] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const reducedMotion = useReducedMotion();
  const pointerStart = useRef<number | null>(null);
  const paused = hoverPaused || focusPaused || hiddenPaused;
  const next = useCallback(() => {
    setHasCycled(true);
    setIndex((current) => getNextBannerIndex(current, banners.length));
  }, [banners.length]);
  const previous = useCallback(() => {
    setHasCycled(true);
    setIndex((current) => getPrevBannerIndex(current, banners.length));
  }, [banners.length]);
  const goToSlide = useCallback((dotIndex: number) => {
    setHasCycled(true);
    setIndex(dotIndex);
  }, []);

  useEffect(() => {
    try {
      return startRealtimeSubscription("storefront:banners", (channel) =>
        channel.on("postgres_changes", { event: "*", schema: "public", table: "banners" }, () => {
          void fetch("/api/banners", { cache: "no-store" })
            .then(async (response) => {
              const result = (await response.json()) as Envelope;
              if (response.ok && result.ok) {
                setBanners(result.data);
                setIndex(0);
              }
            })
            .catch(() => undefined);
        }),
      );
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      setHiddenPaused(document.visibilityState === "hidden");
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    if (banners.length < 2 || paused || reducedMotion) return;
    const timer = window.setTimeout(next, HERO_AUTOPLAY_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [index, banners.length, next, paused, reducedMotion]);

  const activeEndsAt = banners.length ? banners[index % banners.length]?.ends_at : null;
  useEffect(() => {
    if (!activeEndsAt) return;
    const frame = window.requestAnimationFrame(() => setNowMs(Date.now()));
    const interval = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(interval);
    };
  }, [activeEndsAt]);

  const ratingBadge =
    storeRating && storeRating.rating !== null && storeRating.reviewCount > 0 ? (
      <a href="#reviews-heading" className="hero-trust-rating">
        <Star size={14} className="text-brand-charcoal" fill="currentColor" aria-hidden="true" />
        <span>
          {storeRating.rating.toFixed(1)} · {storeRating.reviewCount.toLocaleString("en-IN")} Google reviews
        </span>
      </a>
    ) : null;

  const heroPrimaryCtaProps = {
    variant: "secondary" as const,
    bgColor: "var(--brand-white)",
    textColor: "var(--brand-charcoal)",
    fillBgColor: "var(--brand-red)",
    hoverFillBgColor: "var(--brand-red)",
    fillTextColor: "var(--brand-white)",
    hoverFillTextColor: "var(--brand-white)",
    arrowColor: "var(--brand-white)",
    hoverArrowColor: "var(--brand-white)",
  };

  if (banners.length === 0) {
    return (
      <section className="hero-empty" aria-label="Vekara introduction">
        <div className="hero-empty-bg" aria-hidden="true" />
        <div className="hero-empty-copy">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 className="hero-brand-display hero-brand-crisp">
              <span className="hero-brand-word">VEKARA</span>
            </h2>
          </motion.div>
          <p className="hero-empty-lead">{storeCopy.brand.showroomTagline}</p>
          {ratingBadge}
          <motion.div
            className="hero-cta-group"
            initial={reducedMotion ? false : { y: 8 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <ArrowFillButton
              btnText="Shop now"
              href="/shop?sort=newest"
              size="lg"
              {...heroPrimaryCtaProps}
            />
            <ArrowFillButton
              btnText={storeCopy.home.heroSecondaryCta}
              href="/size-finder"
              size="sm"
              {...heroPrimaryCtaProps}
            />
          </motion.div>
        </div>
        <motion.div
          className="hero-emblem-wrap"
          aria-hidden="true"
          initial={reducedMotion ? false : { opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.75, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="hero-emblem-frame">
            <span className="hero-emblem-ring" />
            <BrandMark variant="mono" title="Vekara emblem" className={`hero-emblem${reducedMotion ? "" : " brand-mark-rising"}`} />
            <span className="hero-emblem-caption">SEVEN STRIPES · {storeCopy.brand.estdBadge}</span>
          </div>
        </motion.div>
        <span className="hero-scroll-hint">
          SCROLL <span aria-hidden="true">↓</span>
        </span>
      </section>
    );
  }

  const activeIdx = index % banners.length;
  const banner = banners[activeIdx];
  const titleLines = banner.title.split(/\r?\n/).filter(Boolean);
  const isBrandHero = titleLines[0]?.trim().toUpperCase() === "VEKARA";
  const realCountdown = nowMs !== null ? formatRealCountdown(banner.ends_at, nowMs) : null;

  return (
    <section
      aria-label="Offers"
      role="region"
      aria-roledescription="carousel"
      tabIndex={0}
      className="hero-slideshow"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocusCapture={() => setFocusPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusPaused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          next();
        }
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          previous();
        }
      }}
      onPointerDown={(event) => {
        if (event.pointerType === "touch" || (event.pointerType === "mouse" && event.button === 0)) {
          pointerStart.current = event.clientX;
        }
      }}
      onPointerUp={(event) => {
        if ((event.pointerType === "touch" || event.pointerType === "mouse") && pointerStart.current !== null && Math.abs(event.clientX - pointerStart.current) > 48) {
          if (event.clientX < pointerStart.current) next();
          else previous();
        }
        pointerStart.current = null;
      }}
    >
      <div className="hero-slide">
        <AnimatePresence initial={false}>
          <motion.picture
            key={`media-${banner.id}`}
            className="hero-media"
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.65, ease: [0.22, 1, 0.36, 1] }}
          >
            <source media="(max-width: 767px)" srcSet={banner.image_mobile_url ?? banner.image_desktop_url} />
            <Image
              src={banner.image_desktop_url}
              alt={`${banner.title}${banner.subtitle ? ` — ${banner.subtitle}` : ""}`}
              fill
              priority={activeIdx === 0}
              loading="eager"
              sizes="100vw"
              className="object-cover object-top hero-background-image"
              placeholder="blur"
              blurDataURL={WARM_BLUR_DATA_URL}
            />
          </motion.picture>
        </AnimatePresence>

        <div className="hero-scrim" />

        <motion.div
          key={`copy-${banner.id}`}
          className="hero-copy"
          initial={(!hasCycled && activeIdx === 0) || reducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="hero-kicker">
            {isBrandHero ? `DROP 01 · ${storeCopy.brand.showroomTagline.toUpperCase()}` : `THE NEW SEASON · VEKARA · ${storeCopy.brand.estdBadge}`}
          </p>
          <h2 className={isBrandHero ? "hero-brand-display hero-brand-crisp" : "hero-crisp-heading"}>
            {titleLines.map((line, lineIndex) => (
              <span className="hero-title-mask" key={`${banner.id}-${lineIndex}`}>
                {lineIndex > 0 && " "}
                <motion.span
                  className={isBrandHero && lineIndex === 0 ? "hero-brand-word" : undefined}
                  initial={(!hasCycled && activeIdx === 0) || reducedMotion ? false : { y: "100%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.6, delay: reducedMotion ? 0 : 0.08 + lineIndex * 0.09, ease: [0.22, 1, 0.36, 1] }}
                >
                  {line}
                </motion.span>
              </span>
            ))}
          </h2>
          {banner.subtitle && (
            <motion.p
              className="hero-subtitle"
              initial={(!hasCycled && activeIdx === 0) || reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.08 }}
            >
              {banner.subtitle}
            </motion.p>
          )}
          {realCountdown && (
            <div className="hero-offer-countdown" role="status">
              <Clock size={14} aria-hidden="true" />
              <span>{realCountdown}</span>
            </div>
          )}
          {ratingBadge}
          <motion.div
            className="hero-cta-group"
            initial={(!hasCycled && activeIdx === 0) || reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.12 }}
          >
            <ArrowFillButton
              btnText={banner.cta_text ?? "Shop now"}
              href={banner.cta_url ?? "/shop?sort=newest"}
              size="lg"
              {...heroPrimaryCtaProps}
            />
            <ArrowFillButton
              btnText={storeCopy.home.heroSecondaryCta}
              href="/size-finder"
              size="sm"
              {...heroPrimaryCtaProps}
            />
          </motion.div>
        </motion.div>
      </div>

      {banners.length > 1 && (
        <>
          <div className="hero-controls">
            <button
              type="button"
              className="hero-arrow hero-arrow-left"
              aria-label="Previous slide"
              onClick={previous}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="hero-arrow hero-arrow-right"
              aria-label="Next slide"
              onClick={next}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
          <div className="hero-dots" aria-label="Slide selector">
            {banners.map((item, dotIndex) => (
              <button
                key={item.id}
                type="button"
                className="hero-dot"
                aria-label={`Show slide ${dotIndex + 1}`}
                aria-current={dotIndex === activeIdx ? "true" : undefined}
                onClick={() => goToSlide(dotIndex)}
              />
            ))}
          </div>
          {!reducedMotion && (
            <div
              key={`progress-${banner.id}-${activeIdx}`}
              className={paused ? "hero-progress is-paused" : "hero-progress"}
              aria-hidden="true"
            >
              <span />
            </div>
          )}
        </>
      )}
    </section>
  );
}

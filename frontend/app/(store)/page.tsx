import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight, ChevronRight, Instagram, Layers, MessageCircle, ShieldCheck, Truck, RefreshCw, MapPin, Phone, Mail, Ruler, BadgeCheck } from "lucide-react";
import { BannerSlideshow } from "@/components/store/banner-slideshow";
import { HomeClothingRail } from "@/components/store/home-clothing-rail";
import { ProductRail } from "@/components/store/product-rail";
import { ScrollReveal } from "@/components/store/scroll-reveal";
import { GoogleReviewsSection } from "@/components/store/google-reviews-section";
import { BrandMark } from "@/components/brand/brand-mark";
import { ArrowFillButton } from "@/components/ui/arrow-fill-button";
import TestimonialsVerticalMarquee from "@/components/ui/testimonials-with-verticalmarquee";
import { VEKARA_INSTAGRAM_PAGE_URL, VEKARA_WHATSAPP_CHANNEL_URL } from "@/lib/brand/community-links";
import { buildVekaraRailGarments } from "@/lib/brand/rail-gallery-mapper";
import { getActiveStoreBanners, getSiteSettingValues } from "@/modules/admin/services";
import { getHomeCategoryTiles, getHomeNewArrivals, getHomeCategoryShowcases } from "@/modules/catalog/services";
import { getStoreReviews } from "@/modules/reviews/services";
import { buildStorefrontSettings, STOREFRONT_SETTING_KEYS } from "@/lib/brand/storefront-settings";
import { withTimeoutFallback } from "@/lib/async/timeout-fallback";
import { telHref } from "@/lib/brand/store-details";
import { WARM_BLUR_DATA_URL } from "@/lib/ui/image-placeholder";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const values = await withTimeoutFallback(getSiteSettingValues(["brand_name", "brand_tagline"]), {});
  const { details } = buildStorefrontSettings(values);
  return { title: details.name, description: details.tagline || "Vekara Men's Multibrand Showroom in Udumalpet, Tamil Nadu." };
}

function jsonLd(value: Record<string, unknown>) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export default async function StoreHomePage() {
  const [banners, categoryTiles, arrivals, showcases, reviews, rawSettings] = await Promise.all([
    withTimeoutFallback(getActiveStoreBanners(), []),
    withTimeoutFallback(getHomeCategoryTiles(), []),
    withTimeoutFallback(getHomeNewArrivals(), []),
    withTimeoutFallback(getHomeCategoryShowcases(), []),
    withTimeoutFallback(getStoreReviews(), null),
    withTimeoutFallback(getSiteSettingValues([...STOREFRONT_SETTING_KEYS]), {}),
  ]);

  const { details, whatsappUrl, instagramUrl, returnsWindow } = buildStorefrontSettings(rawSettings);
  const categories = details.featuredCategorySlugs.length
    ? details.featuredCategorySlugs
        .flatMap((slug) => {
          const category = categoryTiles.find((item) => item.slug === slug);
          return category ? [category] : [];
        })
        .slice(0, 12)
    : categoryTiles.filter((category) => category.parent_id !== null).slice(0, 12);
  const totalLeafCategories = categoryTiles.filter((category) => category.parent_id !== null).length;
  const headline = details.heroHeadline;
  const railGarments = buildVekaraRailGarments([
    ...arrivals,
    ...showcases.flatMap((showcase) =>
      showcase.items.map((item) => ({
        ...item,
        categoryName: showcase.category.name,
      })),
    ),
  ]);

  const business = {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: details.name,
    address: {
      "@type": "PostalAddress",
      streetAddress: "RM Towers, Dhali Road",
      addressLocality: "Udumalpet",
      postalCode: "642126",
      addressRegion: "Tamil Nadu",
      addressCountry: "IN",
    },
    ...(details.phonePrimary ? { telephone: details.phonePrimary } : {}),
    ...(details.email ? { email: details.email } : {}),
    ...(instagramUrl ? { sameAs: [instagramUrl] } : {}),
    ...(details.mapUrl ? { hasMap: details.mapUrl } : {}),
  };

  return (
    <main className="store-home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(business) }} />
      <h1 className="sr-only">{details.name}</h1>
      <BannerSlideshow
        initialBanners={banners}
        headline={headline}
        storeRating={reviews ? { rating: reviews.rating, reviewCount: reviews.review_count } : null}
      />

      {/* Interactive Clothing Rail directly under Home Hero */}
      <HomeClothingRail items={railGarments} />

      {/* 4-Column Trust & Assurance Strip */}
      <section className="showroom-trust-strip" aria-label="Vekara showroom guarantees">
        <div className="showroom-trust-grid">
          <Link href="/size-finder" className="showroom-trust-item">
            <Ruler size={18} aria-hidden="true" />
            <span>Precision Size Analyser</span>
          </Link>
          <Link href="/policies/returns" className="showroom-trust-item">
            <RefreshCw size={18} aria-hidden="true" />
            <span>{returnsWindow ? `${returnsWindow}-Day Easy Returns` : "Easy Return Policy"}</span>
          </Link>
          <div className="showroom-trust-item">
            <BadgeCheck size={18} aria-hidden="true" />
            <span>Authentic Multibrand</span>
          </div>
          <div className="showroom-trust-item">
            <ShieldCheck size={18} aria-hidden="true" />
            <span>Cashfree Secure Checkout</span>
          </div>
        </div>
      </section>

      {/* New Arrivals */}
      {arrivals.length > 0 && (
        <div className="editorial-section mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <ScrollReveal>
            <ProductRail
              eyebrow="Curated For You"
              title="New Arrivals"
              href="/shop?sort=newest"
              ctaLabel="View all"
              items={arrivals.slice(0, 8)}
            />
          </ScrollReveal>
        </div>
      )}

      {/* Shop by Category Grid (12 featured visual cards + All Categories bar) */}
      {categories.length > 0 && (
        <section className="editorial-section mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10" aria-labelledby="category-title">
          <ScrollReveal>
            <div className="section-heading">
              <div>
                <p className="eyebrow">Explore the collection</p>
                <h2 id="category-title">Shop by Category</h2>
              </div>
              <Link href="/shop" className="text-link">
                See all <span className="cta-arrow" aria-hidden="true">↗</span>
              </Link>
            </div>
          </ScrollReveal>
          <div className="category-tiles">
            {categories.map((category, index) => (
              <ScrollReveal key={category.id} delay={Math.min(index, 11) * 35} variant="scale">
                <Link
                  href={`/category/${category.slug}`}
                  className={`category-tile${details.categoryImageUrls[category.slug] ? " category-tile-has-image" : ""}`}
                >
                  {details.categoryImageUrls[category.slug] ? (
                    <Image
                      src={details.categoryImageUrls[category.slug]}
                      alt={`${category.name} collection`}
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 1023px) 33vw, 25vw"
                      className="category-tile-image"
                      placeholder="blur"
                      blurDataURL={WARM_BLUR_DATA_URL}
                    />
                  ) : (
                    <span className="category-tile-brand">
                      <BrandMark variant="mono" title="Vekara emblem" />
                    </span>
                  )}
                  <span className="category-tile-content">
                    <span className="category-tile-name">{category.name}</span>
                    {category.product_count > 0 && (
                      <span className="category-tile-meta">
                        {category.product_count} {category.product_count === 1 ? "style" : "styles"}
                      </span>
                    )}
                  </span>
                  <span className="category-tile-arrow" aria-hidden="true">
                    <ArrowUpRight size={16} />
                  </span>
                </Link>
              </ScrollReveal>
            ))}
            <Link href="/shop" className="category-tile all-categories-tile">
              <BrandMark variant="mono" title="Vekara emblem" />
              <span>Explore all {totalLeafCategories} categories</span>
              <span className="category-tile-arrow" aria-hidden="true">
                <ArrowUpRight size={16} />
              </span>
            </Link>
          </div>
        </section>
      )}

      {/* Showcases: Dedicated rows for Shirts, Jeans, Cotton Pants + Dry Fit, Footwear, Accessories */}
      <div className="category-showcases-wrap">
        {showcases.map((showcase, idx) => (
          <div key={showcase.category.id} className="category-showcase-band">
            <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
              <ScrollReveal>
                <ProductRail
                  sectionIndex={String(idx + 1).padStart(2, "0")}
                  eyebrow="Department Edit"
                  title={showcase.category.name}
                  href={`/category/${showcase.category.slug}`}
                  ctaLabel={`Shop ${showcase.category.name}`}
                  items={showcase.items}
                  sublinks={showcase.children}
                />
              </ScrollReveal>
            </div>
          </div>
        ))}
      </div>

      <GoogleReviewsSection reviews={reviews} />

      {/* Monochrome Black & White Flagship Showroom Contact & Concierge */}
      <ScrollReveal>
        <section className="showroom-concierge-band" aria-labelledby="visit-title">
          <div className="mx-auto grid max-w-[1280px] gap-6 px-5 sm:px-8 lg:grid-cols-[1.2fr_0.8fr] lg:px-10">
            <div className="vekara-visit-bw-card">
              <div>
                <span className="vekara-bw-kicker">UDUMALPET FLAGSHIP · ESTD {details.estdYear}</span>
                <h2 id="visit-title" className="mt-3 text-3xl font-semibold tracking-tight text-black sm:text-4xl">
                  Visit Vekara in person.
                </h2>
                <p className="mt-2 max-w-[54ch] text-sm leading-relaxed text-black/75">
                  Compare tailoring, fabric weights, and multi-label sizing on the floor with direct assistance from our showroom staff.
                </p>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {details.address && (
                  <div className="vekara-bw-contact-item sm:col-span-2">
                    <MapPin size={17} aria-hidden="true" />
                    <div>
                      <small>Showroom Address</small>
                      <span>{details.address}</span>
                    </div>
                  </div>
                )}
                {details.phonePrimary && telHref(details.phonePrimary) && (
                  <a className="vekara-bw-contact-item" href={telHref(details.phonePrimary)!}>
                    <Phone size={16} aria-hidden="true" />
                    <div>
                      <small>Primary Desk</small>
                      <span>{details.phonePrimary}</span>
                    </div>
                  </a>
                )}
                {details.phoneSecondary && telHref(details.phoneSecondary) && (
                  <a className="vekara-bw-contact-item" href={telHref(details.phoneSecondary)!}>
                    <Phone size={16} aria-hidden="true" />
                    <div>
                      <small>Alternate Line</small>
                      <span>{details.phoneSecondary}</span>
                    </div>
                  </a>
                )}
                {details.email && (
                  <a className="vekara-bw-contact-item sm:col-span-2" href={`mailto:${details.email}`}>
                    <Mail size={16} aria-hidden="true" />
                    <div>
                      <small>Email Concierge</small>
                      <span>{details.email}</span>
                    </div>
                  </a>
                )}
              </div>

              {details.hours && <p className="mt-4 text-xs font-medium text-black/70">{details.hours}</p>}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {details.mapUrl && (
                  <ArrowFillButton
                    btnText="Get Directions"
                    href={details.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    size="md"
                    bgColor="var(--brand-charcoal)"
                    textColor="var(--brand-white)"
                    fillBgColor="var(--brand-white)"
                    hoverFillBgColor="var(--brand-white)"
                    fillTextColor="var(--brand-charcoal)"
                    hoverFillTextColor="var(--brand-charcoal)"
                    arrowColor="var(--brand-charcoal)"
                    hoverArrowColor="var(--brand-charcoal)"
                  />
                )}
                <Link
                  className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-black bg-white px-6 text-sm font-semibold text-black transition-colors hover:bg-black hover:text-white"
                  href="/contact"
                >
                  Showroom Contact
                </Link>
              </div>
            </div>

            <div className="showroom-channels-stack">
              <a
                className="vekara-bw-channel-card"
                href={whatsappUrl ?? VEKARA_WHATSAPP_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="vekara-bw-channel-icon">
                    <MessageCircle size={20} aria-hidden="true" />
                  </span>
                  <ArrowUpRight size={18} className="shrink-0 text-slate-700" aria-hidden="true" />
                </div>
                <div>
                  <small className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1D4ED8]">
                    Personal Styling &amp; Order Help
                  </small>
                  <strong className="mt-1.5 block text-xl font-semibold tracking-tight text-slate-950">
                    Chat on WhatsApp
                  </strong>
                  <span className="mt-1.5 block text-sm leading-relaxed text-slate-600">
                    Direct sizing guidance and order tracking straight from our Udumalpet showroom floor.
                  </span>
                  <ul className="vekara-card-checklist">
                    <li>
                      <ChevronRight size={14} aria-hidden="true" />
                      <span>Instant chest &amp; waist fit confirmation</span>
                    </li>
                    <li>
                      <ChevronRight size={14} aria-hidden="true" />
                      <span>Fabric texture &amp; shade check photos</span>
                    </li>
                    <li>
                      <ChevronRight size={14} aria-hidden="true" />
                      <span>Live dispatch &amp; courier tracking help</span>
                    </li>
                  </ul>
                </div>
              </a>

              <a
                className="vekara-bw-channel-card"
                href={instagramUrl ?? VEKARA_INSTAGRAM_PAGE_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="vekara-bw-channel-icon">
                    <Instagram size={20} aria-hidden="true" />
                  </span>
                  <ArrowUpRight size={18} className="shrink-0 text-slate-700" aria-hidden="true" />
                </div>
                <div>
                  <small className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1D4ED8]">
                    Daily Drops &amp; Lookbooks
                  </small>
                  <strong className="mt-1.5 block text-xl font-semibold tracking-tight text-slate-950">
                    Follow @vekara_mens_multibrandshowroom
                  </strong>
                  <span className="mt-1.5 block text-sm leading-relaxed text-slate-600">
                    Fresh shirting, cotton trousers, and seasonal arrivals photographed directly in-store.
                  </span>
                </div>
              </a>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* Architectural Trust Pillars */}
      <ScrollReveal>
        <section className="vekara-trust-bw-band" aria-label="Shopping assurances">
          <div className="mx-auto grid max-w-[1280px] gap-6 px-5 sm:grid-cols-3 sm:px-8 lg:px-10">
            <div className="vekara-trust-bw-card">
              <span className="vekara-trust-bw-icon">
                <ShieldCheck size={20} aria-hidden="true" />
              </span>
              <h2>Cashfree Secure Payments</h2>
              <p>Protected online checkout across UPI, cards, netbanking, and instant order confirmation.</p>
              <ul className="vekara-card-checklist">
                <li>
                  <ChevronRight size={14} aria-hidden="true" />
                  <span>Instant UPI &amp; card confirmation</span>
                </li>
                <li>
                  <ChevronRight size={14} aria-hidden="true" />
                  <span>GST tax invoice on every order</span>
                </li>
              </ul>
            </div>
            <div className="vekara-trust-bw-card">
              <span className="vekara-trust-bw-icon">
                <Layers size={20} aria-hidden="true" />
              </span>
              <h2>Verified Sizing &amp; Craft</h2>
              <p>Every multibrand shirt, trouser, sneaker, and dry-fit knit is size-chart matched.</p>
              <ul className="vekara-card-checklist">
                <li>
                  <ChevronRight size={14} aria-hidden="true" />
                  <span>GSM weight &amp; collar checks</span>
                </li>
                <li>
                  <ChevronRight size={14} aria-hidden="true" />
                  <span>Built-in Vekara Size Analyser</span>
                </li>
              </ul>
            </div>
            <div className="vekara-trust-bw-card">
              <span className="vekara-trust-bw-icon">
                <Truck size={20} aria-hidden="true" />
              </span>
              <h2>Pan-India Delivery</h2>
              <p>Live pincode availability checks and tracked courier dispatch across India.</p>
              <ul className="vekara-card-checklist">
                <li>
                  <ChevronRight size={14} aria-hidden="true" />
                  <span>Verified pincode ETA before pay</span>
                </li>
                <li>
                  <ChevronRight size={14} aria-hidden="true" />
                  <span>Insured dispatch from Udumalpet</span>
                </li>
              </ul>
            </div>
          </div>
        </section>
      </ScrollReveal>

      <TestimonialsVerticalMarquee />
    </main>
  );
}

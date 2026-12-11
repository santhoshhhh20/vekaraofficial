import { BadgeCheck, RefreshCw, Ruler, ShieldCheck, Star } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { formatINR } from "@/lib/money";
import { serializeJsonLd } from "@/lib/security/serialization";
import { getCatalogProduct, getCatalogRelatedProducts, getAlsoBoughtProducts, getActiveCategories } from "@/modules/catalog/services";
import { getSiteSettingValues } from "@/modules/admin/services";
import { buildStorefrontSettings, STOREFRONT_SETTING_KEYS } from "@/lib/brand/storefront-settings";
import { ProductSizeRecommendation } from "@/components/store/product-size-recommendation";
import { ProductRealtimeAvailability } from "@/components/store/product-realtime-availability";
import { RecentlyViewed } from "@/components/store/recently-viewed";
import { ProductCard } from "@/components/store/product-card";
import { ProductDetailControls, ProductGallery } from "@/components/store/product-detail-controls";
import { ProductReviewsSection } from "@/components/store/product-reviews-section";
import { getAuthContext } from "@/modules/users/services/user.service";
import { getBrandSizeChart, recommendForProfile } from "@/modules/sizing/services";
import { getProductReviewsByProductId } from "@/modules/reviews/services";
import { storeCopy } from "@/content/copy";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getCatalogProduct(slug);
  if (!product) return { title: "Product not found | Vekara" };
  const image = product.images[0]?.url;
  return {
    title: `${product.name} | Vekara`,
    description: product.description?.slice(0, 155) ?? `Discover ${product.name} at Vekara.`,
    openGraph: {
      title: product.name,
      description: product.description ?? undefined,
      images: image ? [{ url: image, alt: product.images[0]?.alt_text ?? product.name }] : ["/opengraph-image"],
    },
    alternates: { canonical: `/products/${product.slug}` },
  };
}

function inrDecimal(paise: number) {
  const value = BigInt(paise);
  return `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await getCatalogProduct(slug);
  if (!product) notFound();

  const [{ user }, related, alsoBought, brandChart, categories, productReviews, rawSettings] = await Promise.all([
    getAuthContext(),
    getCatalogRelatedProducts(product.id, 8),
    getAlsoBoughtProducts(product.id),
    getBrandSizeChart(product.brand_id, product.category_id),
    getActiveCategories(),
    getProductReviewsByProductId(product.id),
    getSiteSettingValues([...STOREFRONT_SETTING_KEYS]),
  ]);

  const { whatsappUrl, deliveryWindow, returnsWindow, lowStockThreshold } = buildStorefrontSettings(rawSettings);
  const profileRec = user ? await recommendForProfile({ userId: user.id, brandId: product.brand_id, categoryId: product.category_id }) : null;

  const productCategory = categories.find((category) => category.id === product.category_id);
  const parentCategory = productCategory?.parent_id ? categories.find((category) => category.id === productCategory.parent_id) : undefined;
  const savingsPaise = product.mrp_paise > product.price_paise ? product.mrp_paise - product.price_paise : 0;
  const discountPct = savingsPaise > 0 ? Number((BigInt(savingsPaise) * 100n) / BigInt(product.mrp_paise)) : 0;

  const offer = {
    "@type": "Offer",
    priceCurrency: "INR",
    price: inrDecimal(product.price_paise),
    availability: product.in_stock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    url: `https://vekara.in/products/${product.slug}`,
  };
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description ?? undefined,
    image: product.images.map((image) => image.url),
    sku: product.variants[0]?.sku,
    brand: { "@type": "Brand", name: product.brand?.name ?? "Vekara" },
    offers: offer,
  };

  return (
    <main>
      <nav aria-label="Breadcrumb" className="product-breadcrumb mx-auto max-w-[1280px] px-5 py-4 text-sm text-brand-navy sm:px-8">
        <Link href="/">Home</Link>
        {parentCategory && (
          <>
            <span aria-hidden="true">/</span>
            <Link href={`/category/${parentCategory.slug}`}>{parentCategory.name}</Link>
          </>
        )}
        <span aria-hidden="true">/</span>
        <Link href={`/category/${product.category?.slug ?? "all"}`}>{product.category?.name ?? "Collection"}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="product-detail mx-auto max-w-[1280px]">
        <ProductGallery images={product.images} name={product.name} />
        <section className="detail-buy-box">
          <p className="eyebrow">{product.brand?.name ?? "Vekara edit"}</p>
          <h1>{product.name}</h1>
          <div className="mt-2 flex flex-wrap items-baseline gap-3">
            <p className="detail-price text-xl font-semibold text-brand-red">{formatINR(product.price_paise)}</p>
            {savingsPaise > 0 && (
              <>
                <del className="text-sm text-brand-navy/80">{formatINR(product.mrp_paise)}</del>
                <span className="text-sm font-semibold text-brand-red">
                  -{discountPct}% · Save {formatINR(savingsPaise)}
                </span>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-brand-navy/75">{storeCopy.product.taxNote}</p>

          {productReviews.summary.total_count > 0 && productReviews.summary.average_rating !== null && (
            <a
              href="#product-reviews"
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-brand-navy underline underline-offset-4"
            >
              <Star size={15} fill="currentColor" aria-hidden="true" />
              <span>
                {productReviews.summary.average_rating.toFixed(1)} · {productReviews.summary.total_count}{" "}
                {productReviews.summary.total_count === 1 ? "review" : "reviews"}
              </span>
            </a>
          )}

          <ProductSizeRecommendation brandId={product.brand_id} categoryId={product.category_id} />

          {product.description && <p className="detail-description prose-measure mt-4">{product.description}</p>}

          <ProductDetailControls
            productId={product.id}
            productSlug={product.slug}
            name={product.name}
            brandName={product.brand?.name ?? "Vekara"}
            categoryName={product.category?.name ?? "Menswear"}
            pricePaise={product.price_paise}
            variants={product.variants}
            sizeChartId={brandChart ? "brand-size-chart" : undefined}
            recommendedSizeLabel={profileRec?.sizeLabel ?? null}
            lowStockThreshold={lowStockThreshold}
            deliveryWindow={deliveryWindow}
            returnsWindow={returnsWindow}
            whatsappUrl={whatsappUrl}
          />

          {brandChart && (
            <section id="brand-size-chart" className="brand-size-chart mt-7 scroll-mt-28">
              <h2>{brandChart.name}</h2>
              <p className="text-sm text-brand-navy/75">
                Measurements in centimetres · {brandChart.measurement_type === "body" ? "Body measurements" : "Garment measurements"}
              </p>
              <div className="mt-3 overflow-x-auto">
                <table>
                  <thead>
                    <tr>
                      <th>Size</th>
                      <th>Chest</th>
                      <th>Waist</th>
                      <th>Length</th>
                      <th>Shoulder</th>
                      <th>Inseam</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brandChart.rows.map((row) => (
                      <tr key={row.size_label}>
                        <th scope="row">{row.size_label}</th>
                        <td>{row.chest_cm ?? "—"}</td>
                        <td>{row.waist_cm ?? "—"}</td>
                        <td>{row.length_cm ?? "—"}</td>
                        <td>{row.shoulder_cm ?? "—"}</td>
                        <td>{row.inseam_cm ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <div className="mt-7">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-navy">Live size availability</h2>
            <ProductRealtimeAvailability
              productId={product.id}
              initialVariants={product.variants}
              lowStockThreshold={lowStockThreshold}
            />
          </div>

          <details className="info-accordion mt-7">
            <summary>Fabric, fit &amp; care</summary>
            <div className="space-y-2 pt-4 text-sm text-brand-navy/80">
              {product.fabric && (
                <p>
                  <strong className="text-brand-navy">Fabric:</strong> {product.fabric}
                </p>
              )}
              {product.fit && (
                <p>
                  <strong className="text-brand-navy">Fit:</strong> {product.fit}
                </p>
              )}
              <p>Follow the care label inside your garment for lasting wear.</p>
            </div>
          </details>
          <details className="info-accordion">
            <summary>Shipping &amp; returns</summary>
            <p className="pt-4 text-sm leading-6 text-brand-navy/80">
              {deliveryWindow}. Returns are accepted within {returnsWindow ?? 7} days under our{" "}
              <Link className="font-semibold text-brand-navy underline" href="/policies/returns">
                {storeCopy.product.returnPolicyLink}
              </Link>
              .
            </p>
          </details>

          <div className="detail-trust-bw-grid" aria-label="Product assurances">
            <div className="detail-trust-bw-card">
              <span className="detail-trust-bw-icon"><BadgeCheck size={16} aria-hidden="true" /></span>
              <div>
                <strong>Authentic Label</strong>
                <small>Sourced from official brand houses</small>
              </div>
            </div>
            <div className="detail-trust-bw-card">
              <span className="detail-trust-bw-icon"><Ruler size={16} aria-hidden="true" /></span>
              <div>
                <strong>Fit Verified</strong>
                <small>Measured against brand charts</small>
              </div>
            </div>
            <div className="detail-trust-bw-card">
              <span className="detail-trust-bw-icon"><RefreshCw size={16} aria-hidden="true" /></span>
              <div>
                <strong>{returnsWindow ? `${returnsWindow}-Day Returns` : "Easy Returns"}</strong>
                <small>Hassle-free exchange &amp; support</small>
              </div>
            </div>
            <div className="detail-trust-bw-card">
              <span className="detail-trust-bw-icon"><ShieldCheck size={16} aria-hidden="true" /></span>
              <div>
                <strong>Cashfree Secure</strong>
                <small>UPI, cards, netbanking &amp; GST bill</small>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="mx-auto max-w-[1280px] space-y-12 px-5 pb-20 sm:px-8">
        <div id="product-reviews" className="scroll-mt-24">
          <ProductReviewsSection
            productSlug={product.slug}
            initialItems={productReviews.items}
            initialSummary={productReviews.summary}
          />
        </div>

        {related.length > 0 && (
          <section aria-label={storeCopy.product.completeTheLook}>
            <div className="section-heading">
              <div>
                <p className="eyebrow">Pair it with</p>
                <h2>{storeCopy.product.completeTheLook}</h2>
              </div>
            </div>
            <div className="product-grid">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}

        {alsoBought.length > 0 && (
          <section aria-label={storeCopy.product.alsoBought}>
            <div className="section-heading">
              <div>
                <p className="eyebrow">Worn together</p>
                <h2>{storeCopy.product.alsoBought}</h2>
              </div>
            </div>
            <div className="product-grid">
              {alsoBought.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}

        <RecentlyViewed product={{ id: product.id, slug: product.slug, name: product.name, price_paise: product.price_paise }} signedIn={Boolean(user)} />
      </div>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
    </main>
  );
}

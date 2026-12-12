import type { Metadata } from "next";
import Link from "next/link";
import { X } from "lucide-react";
import { listCatalogProducts, getActiveCategories, getActiveBrands } from "@/modules/catalog/services";
import { getActiveCategoryBanners } from "@/modules/admin/services";
import { getAuthContext } from "@/modules/users/services/user.service";
import { CategoryBannerSlideshow } from "@/components/store/category-banner-slideshow";
import { FilterToggle } from "@/components/store/filter-toggle";
import { LoadMoreProducts } from "@/components/store/load-more-products";
import { RecentlyViewed } from "@/components/store/recently-viewed";
import { CatalogSearchBar } from "@/components/store/catalog-search-bar";
import { CtaButton, CtaLink } from "@/components/ui/cta";
import { storeCopy } from "@/content/copy";

type Search = { [key: string]: string | string[] | undefined };
type Props = { params: Promise<{ category: string }>; searchParams: Promise<Search> };
export type CategorySearch = Search;

export async function categoryMetadata(category: string): Promise<Metadata> {
  const title =
    category === "new-arrivals"
      ? "New arrivals"
      : category === "all"
        ? "All menswear"
        : category === "pants" || category === "pant"
          ? "Pants"
          : category.replaceAll("-", " ");
  return {
    title: `${title} | Vekara`,
    description: `Shop men's ${title.toLowerCase()} from Vekara's multibrand edit.`,
    openGraph: { images: ["/opengraph-image"] },
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return categoryMetadata((await params).category);
}

const value = (input: string | string[] | undefined) => (Array.isArray(input) ? input[0] : input);

function rupeesToPaise(raw?: string) {
  if (!raw || !/^\d{1,7}(?:\.\d{1,2})?$/.test(raw)) return undefined;
  const [whole, fraction = ""] = raw.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

function buildFilterUrl(basePath: string, paramsObj: Record<string, string | undefined>) {
  const query = new URLSearchParams();
  for (const [key, val] of Object.entries(paramsObj)) {
    if (val) query.set(key, val);
  }
  const qs = query.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const [{ category }, filters] = await Promise.all([params, searchParams]);
  return CategoryListing({ category, filters, basePath: `/shop/${category}` });
}

export async function CategoryListing({ category, filters, basePath }: { category: string; filters: Search; basePath: string }) {
  const [categories, brands, { user }, categoryBanners] = await Promise.all([
    getActiveCategories(),
    getActiveBrands(),
    getAuthContext(),
    getActiveCategoryBanners(category),
  ]);
  const title =
    category === "new-arrivals"
      ? "New arrivals"
      : category === "all"
        ? "All menswear"
        : category === "pants" || category === "pant"
          ? "Pants"
          : categories.find((item) => item.slug === category)?.name ?? category.replaceAll("-", " ");
  const activeCategory = categories.find((item) => item.slug === category);
  const categoryGroup = activeCategory?.parent_id ? categories.find((item) => item.id === activeCategory.parent_id) : undefined;

  const brand = value(filters.brand);
  const size = value(filters.size);
  const color = value(filters.color);
  const fabric = value(filters.fabric);
  const minRupees = value(filters.min);
  const maxRupees = value(filters.max);
  const sortRaw = value(filters.sort);
  const sort: "newest" | "price_asc" | "price_desc" | "popular" =
    sortRaw === "price_asc" || sortRaw === "price_desc" || sortRaw === "popular" ? sortRaw : "newest";

  const categoryFilter = category === "all" || category === "new-arrivals" ? undefined : category;
  const productsInput = {
    limit: 48 as const,
    category: categoryFilter,
    brand,
    size,
    color,
    fabric,
    sort,
    min_price_paise: rupeesToPaise(minRupees),
    max_price_paise: rupeesToPaise(maxRupees),
  };
  const products = await listCatalogProducts(productsInput);
  const loadMoreParams = new URLSearchParams({ sort });
  for (const [key, val] of Object.entries(productsInput)) {
    if (key !== "limit" && val !== undefined) loadMoreParams.set(key, String(val));
  }

  const filterState = { brand, size, color, fabric, min: minRupees, max: maxRupees, sort: sort === "newest" ? undefined : sort };
  const activeChips: { label: string; removeHref: string }[] = [];
  if (brand) {
    const brandName = brands.find((b) => b.slug === brand)?.name ?? brand;
    activeChips.push({ label: `Brand: ${brandName}`, removeHref: buildFilterUrl(basePath, { ...filterState, brand: undefined }) });
  }
  if (size) activeChips.push({ label: `Size: ${size}`, removeHref: buildFilterUrl(basePath, { ...filterState, size: undefined }) });
  if (color) activeChips.push({ label: `Color: ${color}`, removeHref: buildFilterUrl(basePath, { ...filterState, color: undefined }) });
  if (fabric) activeChips.push({ label: `Fabric: ${fabric}`, removeHref: buildFilterUrl(basePath, { ...filterState, fabric: undefined }) });
  if (minRupees || maxRupees) {
    activeChips.push({
      label: `Price: ₹${minRupees || "0"}–${maxRupees ? `₹${maxRupees}` : "Any"}`,
      removeHref: buildFilterUrl(basePath, { ...filterState, min: undefined, max: undefined }),
    });
  }

  return (
    <main className={categoryBanners.length > 0 ? "store-page store-page--with-banner" : "store-page"}>
      <CategoryBannerSlideshow
        key={category}
        categorySlug={category}
        categoryTitle={title}
        categoryGroup={categoryGroup ? { name: categoryGroup.name, slug: categoryGroup.slug } : null}
        initialBanners={categoryBanners}
      />
      <div className={categoryBanners.length > 0 ? "store-container space-y-8 pt-7 sm:pt-9" : "store-container space-y-8"}>
        {categoryBanners.length === 0 ? (
          <div>
            {activeCategory && (
              <nav className="category-breadcrumb" aria-label="Breadcrumb">
                <Link href="/">Home</Link>
                {categoryGroup && (
                  <>
                    <span aria-hidden="true">/</span>
                    <Link href={`/category/${categoryGroup.slug}`}>{categoryGroup.name}</Link>
                  </>
                )}
                <span aria-hidden="true">/</span>
                <span aria-current="page">{title}</span>
              </nav>
            )}
            <p className="eyebrow">Vekara collection</p>
            <h1 className="page-title">{title}</h1>
            <p className="page-description prose-measure">
              Thoughtful pieces, considered details. Explore {title.toLowerCase()} across curated menswear labels.
            </p>
            <CatalogSearchBar
              className="mx-auto mt-5 max-w-2xl"
              placeholder="Search shirts, jeans, cotton pants, dry fit, footwear, brands…"
            />
          </div>
        ) : (
          <div className="flex justify-center">
            <CatalogSearchBar
              className="mx-auto w-full max-w-2xl"
              placeholder="Search shirts, jeans, cotton pants, dry fit, footwear, brands…"
            />
          </div>
        )}

        <div className="listing-layout">
          <form className="filter-panel" action={basePath}>
            <fieldset>
              <legend>Brand</legend>
              {brands.slice(0, 10).map((item) => (
                <label key={item.id}>
                  <input type="radio" name="brand" value={item.slug} defaultChecked={brand === item.slug} />
                  {item.name}
                </label>
              ))}
            </fieldset>
            <fieldset>
              <legend>Size</legend>
              <select aria-label="Filter by size" name="size" defaultValue={size ?? ""}>
                <option value="">All sizes</option>
                {["XS", "S", "M", "L", "XL", "XXL", "28", "30", "32", "34", "36"].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </fieldset>
            <fieldset>
              <legend>Color</legend>
              <input className="store-input" type="text" name="color" aria-label="Filter by color" placeholder="e.g. Navy" defaultValue={color} />
            </fieldset>
            <fieldset>
              <legend>Price (₹)</legend>
              <div className="grid grid-cols-2 gap-2">
                <input
                  className="store-input"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  name="min"
                  placeholder="From"
                  aria-label="Minimum price in rupees"
                  defaultValue={minRupees}
                />
                <input
                  className="store-input"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  name="max"
                  placeholder="To"
                  aria-label="Maximum price in rupees"
                  defaultValue={maxRupees}
                />
              </div>
            </fieldset>
            <fieldset>
              <legend>Fabric</legend>
              <select aria-label="Filter by fabric" name="fabric" defaultValue={fabric ?? ""}>
                <option value="">All fabrics</option>
                <option>Cotton</option>
                <option>Linen</option>
                <option>Denim</option>
                <option>Wool</option>
              </select>
            </fieldset>
            <CtaButton variant="primary" size="md" type="submit" fullWidth>
              {storeCopy.browse.applyFilters}
            </CtaButton>
            <Link href={basePath} className="inline-flex min-h-[44px] items-center justify-center text-sm font-semibold text-brand-navy underline">
              {storeCopy.browse.clearAll}
            </Link>
          </form>

          <section aria-label="Product results">
            <div className="listing-toolbar flex-wrap gap-3">
              <span aria-live="polite" className="font-semibold text-brand-navy">
                {products.items.length} {products.items.length === 1 ? "style" : "styles"}
                {products.nextCursor ? "+" : ""}
              </span>
              <FilterToggle
                basePath={basePath}
                brands={brands}
                currentFilters={{ brand, size, color, fabric, min: minRupees, max: maxRupees }}
              />
              <form action={basePath} className="flex items-center gap-2">
                <input type="hidden" name="brand" value={brand ?? ""} />
                <input type="hidden" name="size" value={size ?? ""} />
                <input type="hidden" name="color" value={color ?? ""} />
                <input type="hidden" name="fabric" value={fabric ?? ""} />
                <input type="hidden" name="min" value={minRupees ?? ""} />
                <input type="hidden" name="max" value={maxRupees ?? ""} />
                <label className="flex items-center gap-2 text-sm text-brand-navy">
                  <span>{storeCopy.browse.sortLabel}</span>
                  <select aria-label="Sort products" name="sort" defaultValue={sort}>
                    <option value="newest">{storeCopy.browse.sortNewest}</option>
                    <option value="price_asc">{storeCopy.browse.sortPriceAsc}</option>
                    <option value="price_desc">{storeCopy.browse.sortPriceDesc}</option>
                    <option value="popular">{storeCopy.browse.sortPopular}</option>
                  </select>
                </label>
                <button className="inline-flex min-h-[44px] items-center rounded border border-line px-3 text-xs font-semibold uppercase text-brand-navy" type="submit">
                  Apply
                </button>
              </form>
            </div>

            {activeChips.length > 0 && (
              <div className="mb-5 flex flex-wrap items-center gap-2" aria-label="Active filters">
                {activeChips.map((chip) => (
                  <Link
                    key={chip.label}
                    href={chip.removeHref}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-brand-navy/25 bg-brand-white px-3.5 text-xs font-semibold text-brand-navy hover:border-brand-navy"
                    aria-label={`Remove ${chip.label}`}
                  >
                    <span>{chip.label}</span>
                    <X size={13} aria-hidden="true" />
                  </Link>
                ))}
                <Link href={basePath} className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-brand-navy underline">
                  {storeCopy.browse.clearAll}
                </Link>
              </div>
            )}

            {products.items.length ? (
              <LoadMoreProducts initialItems={products.items} initialCursor={products.nextCursor} query={loadMoreParams.toString()} />
            ) : (
              <div className="empty-state">
                <p className="eyebrow">A little quiet here</p>
                <h2>No pieces match these filters</h2>
                <p className="mt-2 text-sm text-brand-navy/75">Try clearing one filter or explore the full menswear collection.</p>
                <div className="mt-5">
                  <CtaLink variant="primary" size="md" href={basePath}>
                    {storeCopy.browse.clearAll}
                  </CtaLink>
                </div>
              </div>
            )}
          </section>
        </div>

        <RecentlyViewed signedIn={Boolean(user)} />
      </div>
    </main>
  );
}

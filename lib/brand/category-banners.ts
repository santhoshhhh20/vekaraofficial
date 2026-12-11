export interface BannerSlideRecord {
  id: string;
  title: string;
  subtitle: string | null;
  image_desktop_url: string;
  image_mobile_url: string | null;
  cta_text: string | null;
  cta_url: string | null;
  starts_at: string | null;
  ends_at: string | null;
  position: number;
  is_active?: boolean;
  category_slug?: string | null;
}

/**
 * Normalizes category route aliases so `/category/pant` shares banners with `pants`.
 */
export function normalizeCategoryBannerSlug(rawSlug: string | null | undefined): string {
  const cleaned = (rawSlug ?? "").trim().toLowerCase();
  if (!cleaned) return "all";
  if (cleaned === "pant") return "pants";
  return cleaned;
}

/**
 * Filters banners to active & schedule-valid slides ordered by ascending position (max 4).
 */
export function filterActiveBannerSlides<T extends BannerSlideRecord>(
  rows: T[],
  nowIso: string = new Date().toISOString(),
  limit = 4,
): T[] {
  return [...rows]
    .filter((banner) => {
      if (banner.is_active === false) return false;
      if (banner.starts_at && banner.starts_at > nowIso) return false;
      if (banner.ends_at && banner.ends_at < nowIso) return false;
      return true;
    })
    .sort((a, b) => a.position - b.position)
    .slice(0, limit);
}

/**
 * Partitions admin banner rows between homepage (`scope = null`) and category scopes (`scope = slug`).
 */
export function partitionAdminBanners<T extends BannerSlideRecord>(
  banners: T[],
  categorySlugScope: string | null,
): T[] {
  if (!categorySlugScope) {
    return banners
      .filter((banner) => !banner.category_slug)
      .sort((a, b) => a.position - b.position);
  }
  const normalized = normalizeCategoryBannerSlug(categorySlugScope);
  return banners
    .filter((banner) => banner.category_slug === normalized)
    .sort((a, b) => a.position - b.position);
}

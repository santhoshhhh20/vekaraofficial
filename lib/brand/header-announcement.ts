export interface BannerAnnouncementStateInput {
  pathname: string | null | undefined;
  heroBottomPx: number | null;
  scrollY: number;
  viewportHeight: number;
  headerBottomThresholdPx?: number;
}

/**
 * Shows the top announcement strip only on the storefront home page ("/") while the
 * visitor is still within the hero banner. Once scrolled past the hero banner it stays
 * hidden until the visitor scrolls back up into the hero banner.
 */
export function shouldShowBannerAnnouncement({
  pathname,
  heroBottomPx,
  scrollY,
  viewportHeight,
  headerBottomThresholdPx = 96,
}: BannerAnnouncementStateInput): boolean {
  if (pathname !== "/") {
    return false;
  }

  if (heroBottomPx !== null && Number.isFinite(heroBottomPx)) {
    return heroBottomPx > headerBottomThresholdPx;
  }

  const fallbackThreshold = Math.max(420, Math.round(viewportHeight * 0.72));
  return scrollY < fallbackThreshold;
}

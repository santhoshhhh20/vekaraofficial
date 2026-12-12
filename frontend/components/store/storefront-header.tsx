"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Heart, Instagram, LogOut, MapPin, Menu, PackageCheck, Phone, Ruler, Search, User, X } from "lucide-react";
import { CartDrawerButton } from "@/components/store/cart-drawer-button";
import { CatalogSearchBar } from "@/components/store/catalog-search-bar";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { BrandMark } from "@/components/brand/brand-mark";
import { MagneticCtaButton } from "@/components/ui/magnetic-cta-button";
import { CATEGORY_GROUPS, PRIMARY_NAV_LINKS } from "@/lib/brand/navigation";
import { shouldShowBannerAnnouncement } from "@/lib/brand/header-announcement";
import { telHref } from "@/lib/brand/store-details";
import { track } from "@/lib/analytics/track";
import { storeCopy } from "@/content/copy";
import { resetWishlistClientSession } from "@/lib/wishlist/client-store";

type NavCategory = { id: string; name: string; slug: string; parent_id: string | null; sort_order: number };
type SocialLinks = { whatsappUrl: string | null; instagramUrl: string | null; phonePrimary?: string };
type FeaturedMedia = { src: string; alt: string } | null;

export function StorefrontHeader({
  categories,
  socialLinks,
  isLoggedIn,
  featuredMedia,
}: {
  categories: NavCategory[];
  socialLinks: SocialLinks;
  isLoggedIn: boolean;
  featuredMedia: FeaturedMedia;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpenPath, setAccountOpenPath] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [inHomeBanner, setInHomeBanner] = useState(true);
  const megaRef = useRef<HTMLDetailsElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const desktopSearchRef = useRef<HTMLInputElement>(null);
  const accountOpen = accountOpenPath === pathname;
  const showAnnouncement = pathname === "/" && inHomeBanner;

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpenPath(null);
      }
      if (megaRef.current?.open && !megaRef.current.contains(event.target as Node)) {
        megaRef.current.open = false;
      }
    };
    const onGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setAccountOpenPath(null);
        setOpen(false);
        if (megaRef.current) megaRef.current.open = false;
        return;
      }
      if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey) {
        const target = event.target as HTMLElement | null;
        const tag = target?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
        event.preventDefault();
        if (window.matchMedia("(min-width: 1024px)").matches && desktopSearchRef.current) {
          desktopSearchRef.current.focus();
        } else {
          setSearchOpen(true);
        }
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onGlobalKeyDown);
    };
  }, []);

  useEffect(() => {
    if (pathname !== "/") return;

    let rafId = 0;
    const syncBannerVisibility = () => {
      rafId = 0;
      const hero = document.querySelector<HTMLElement>(".hero-slideshow, .hero-empty");
      const nextVisible = shouldShowBannerAnnouncement({
        pathname,
        heroBottomPx: hero ? hero.getBoundingClientRect().bottom : null,
        scrollY: window.scrollY,
        viewportHeight: window.innerHeight,
      });
      setInHomeBanner((prev) => (prev === nextVisible ? prev : nextVisible));
    };

    const scheduleSync = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(syncBannerVisibility);
    };

    rafId = window.requestAnimationFrame(syncBannerVisibility);
    window.addEventListener("scroll", scheduleSync, { passive: true });
    window.addEventListener("resize", scheduleSync, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("resize", scheduleSync);
    };
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = oldOverflow;
    };
  }, [open]);

  const roots = categories.filter((category) => category.parent_id === null);
  const groups = [
    ...CATEGORY_GROUPS.map((group) => ({ ...group, root: roots.find((root) => root.slug === group.slug) })).filter((group) => group.root),
    ...roots.filter((root) => !CATEGORY_GROUPS.some((group) => group.slug === root.slug)).map((root) => ({ slug: root.slug, label: root.name, root })),
  ];
  const phoneLink = socialLinks.phonePrimary ? telHref(socialLinks.phonePrimary) : null;

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setAccountOpenPath(null);
    setOpen(false);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      resetWishlistClientSession();
      window.dispatchEvent(new Event("vekara-cart-updated"));
      window.location.assign("/");
    }
  }

  function onMegaKeyDown(event: React.KeyboardEvent<HTMLDetailsElement>) {
    if (event.key === "Escape") {
      event.currentTarget.open = false;
      event.currentTarget.querySelector("summary")?.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const links = event.currentTarget.querySelectorAll<HTMLAnchorElement>(".mega-menu-panel a");
    if (!links.length) return;
    event.preventDefault();
    (event.key === "ArrowDown" ? links[0] : links[links.length - 1]).focus();
  }

  return (
    <>
      <header className="site-header site-header-solid">
        <div
          className={`store-announcement${showAnnouncement ? "" : " is-hidden"}`}
          aria-label="Store assurances and help"
          aria-hidden={!showAnnouncement}
          data-testid="store-announcement"
        >
          <span>{storeCopy.header.announcementDelivery}</span>
          <span aria-hidden="true">·</span>
          <span>{storeCopy.header.announcementSecure}</span>
          {phoneLink && (
            <>
              <span aria-hidden="true">·</span>
              <a href={phoneLink} tabIndex={showAnnouncement ? undefined : -1} className="inline-flex items-center gap-1">
                <Phone size={12} aria-hidden="true" />
                <span>{socialLinks.phonePrimary}</span>
              </a>
            </>
          )}
          {socialLinks.whatsappUrl && (
            <a
              href={socialLinks.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={showAnnouncement ? undefined : -1}
              onClick={() => track("whatsapp_click", { surface: "header" })}
            >
              {storeCopy.header.announcementHelp} <span aria-hidden="true">↗</span>
            </a>
          )}
        </div>
        <div className="site-header-inner mx-auto flex h-[76px] w-full max-w-[1600px] items-center gap-2 px-3 sm:px-5 lg:gap-2.5 lg:px-6 xl:gap-4">
          <button
            type="button"
            aria-label="Open menu"
            aria-haspopup="dialog"
            aria-expanded={open}
            className="header-icon mobile-menu-button shrink-0"
            onClick={() => setOpen(true)}
          >
            <Menu size={22} />
          </button>
          <BrandLockup variant="color" />
          <nav aria-label="Shop categories" className="desktop-store-nav">
            <div className="desktop-nav-links">
              {PRIMARY_NAV_LINKS.map((item) => (
                <Link
                  key={item.slug}
                  href={item.href}
                  aria-current={pathname === item.href ? "page" : undefined}
                  className={`desktop-nav-link ${pathname === item.href ? "font-bold underline underline-offset-4" : ""}`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <details className="mega-menu" ref={megaRef} onKeyDown={onMegaKeyDown}>
              <summary>
                {storeCopy.header.allCategories} <ChevronDown size={14} aria-hidden="true" />
              </summary>
              <div className="mega-menu-panel">
                <div className="mega-category-columns">
                  {groups.map((group) => (
                    <section className="mega-category" key={group.slug} aria-labelledby={`mega-${group.slug}`}>
                      <h2 id={`mega-${group.slug}`}>
                        <Link href={`/category/${group.root!.slug}`}>{group.label}</Link>
                      </h2>
                      {categories
                        .filter((category) => category.parent_id === group.root!.id)
                        .map((child) => (
                          <Link key={child.id} href={`/category/${child.slug}`}>
                            {child.name}
                          </Link>
                        ))}
                    </section>
                  ))}
                </div>
                <aside className="mega-featured">
                  {featuredMedia ? (
                    <Image src={featuredMedia.src} alt={featuredMedia.alt} fill sizes="300px" />
                  ) : (
                    <BrandMark variant="mono" title="Vekara emblem" className="mega-featured-mark" />
                  )}
                  <span className="mega-featured-shade" />
                  <div>
                    <p>Vekara showroom · {storeCopy.brand.estdBadge}</p>
                    <Link href="/shop">
                      Shop all categories <span aria-hidden="true">↗</span>
                    </Link>
                  </div>
                </aside>
              </div>
            </details>
          </nav>

          {/* Desktop Inline Live Search Bar positioned directly after Categories */}
          <div className="header-inline-search hidden min-w-[110px] max-w-[380px] flex-1 lg:block">
            <CatalogSearchBar
              variant="navbar"
              categories={categories}
              inputRefExternal={desktopSearchRef}
              placeholder="Search shirts, pants, tees, brands…"
            />
          </div>

          <div className="header-actions ml-auto shrink-0">
            <button
              type="button"
              className="header-search-toggle lg:hidden"
              aria-label={searchOpen ? "Close search" : "Open search"}
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen((value) => !value)}
            >
              {searchOpen ? <X size={17} /> : <Search size={17} />}
              <span className="header-search-toggle-label">Search</span>
            </button>
            <Link
              href="/size-finder"
              className="header-icon vekara-header-icon-only"
              aria-label={storeCopy.header.sizeAnalyser}
              title={storeCopy.header.sizeAnalyser}
            >
              <Ruler size={19} aria-hidden="true" />
            </Link>
            <Link
              href="/orders"
              className="header-icon vekara-header-icon-only"
              aria-label={storeCopy.header.orders}
              title={storeCopy.header.orders}
            >
              <PackageCheck size={19} aria-hidden="true" />
            </Link>
            <CartDrawerButton />
            {isLoggedIn ? (
              <div className="account-menu" ref={accountRef}>
                <button
                  type="button"
                  className="account-menu-trigger"
                  aria-label="Open account menu"
                  aria-haspopup="menu"
                  aria-expanded={accountOpen}
                  onClick={() => setAccountOpenPath((prev) => (prev === pathname ? null : pathname))}
                >
                  <span className="account-avatar">V</span>
                </button>
                {accountOpen && (
                  <div className="account-menu-panel" role="menu">
                    <Link href="/account" role="menuitem" onClick={() => setAccountOpenPath(null)}>
                      <User size={15} aria-hidden="true" />
                      <span>My account</span>
                    </Link>
                    <Link href="/account/addresses" role="menuitem" onClick={() => setAccountOpenPath(null)}>
                      <MapPin size={15} aria-hidden="true" />
                      <span>Addresses</span>
                    </Link>
                    <Link href="/wishlist" role="menuitem" onClick={() => setAccountOpenPath(null)}>
                      <Heart size={15} aria-hidden="true" />
                      <span>Wishlist</span>
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      className="account-logout-item"
                      disabled={signingOut}
                      onClick={() => void signOut()}
                    >
                      <LogOut size={15} aria-hidden="true" />
                      <span>{signingOut ? "Logging out…" : "Log out"}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <MagneticCtaButton
                href={`/login?next=${encodeURIComponent(pathname || "/")}`}
                external={false}
                tone="blue-to-white"
                label={storeCopy.header.login}
                ariaLabel="Log in to Vekara"
                maxPullPx={6}
                className="header-login-cta !min-h-[40px] !px-4 !py-1.5 !text-[13px] xl:!px-5"
              />
            )}
          </div>
        </div>
        {searchOpen && (
          <div className="header-search-band lg:hidden">
            <div className="mx-auto max-w-[820px] px-4 py-3 sm:px-8">
              <CatalogSearchBar
                autoFocus
                categories={categories}
                placeholder="Search shirts, jeans, cotton pants, footwear, brands…"
                onNavigate={() => setSearchOpen(false)}
                onClose={() => setSearchOpen(false)}
              />
            </div>
          </div>
        )}
      </header>
      {open && (
        <div className="mobile-drawer" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="mobile-drawer-header">
            <BrandLockup variant="color" />
            <button className="header-icon" onClick={() => setOpen(false)} aria-label="Close menu">
              <X />
            </button>
          </div>
          <nav className="mobile-drawer-nav" aria-label="Mobile navigation">
            <p className="eyebrow">Quick shop</p>
            <div className="grid grid-cols-2 gap-2 pb-3">
              {PRIMARY_NAV_LINKS.map((item) => (
                <Link
                  key={item.slug}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-center text-sm font-semibold text-neutral-900"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <p className="eyebrow">Shop by category</p>
            {groups.map((group) => (
              <details className="mobile-category-group" key={group.slug} open={openGroup === group.slug}>
                <summary
                  onClick={(event) => {
                    event.preventDefault();
                    setOpenGroup((current) => (current === group.slug ? null : group.slug));
                  }}
                  aria-expanded={openGroup === group.slug}
                >
                  {group.label}
                  <ChevronDown size={17} aria-hidden="true" />
                </summary>
                <Link href={`/category/${group.root!.slug}`} onClick={() => setOpen(false)}>
                  Shop all {group.label}
                </Link>
                {categories
                  .filter((category) => category.parent_id === group.root!.id)
                  .map((child) => (
                    <Link key={child.id} href={`/category/${child.slug}`} onClick={() => setOpen(false)}>
                      {child.name}
                    </Link>
                  ))}
              </details>
            ))}
            <Link className="mobile-nav-item" href="/size-finder" onClick={() => setOpen(false)}>
              {storeCopy.header.sizeAnalyser} <Ruler size={17} />
            </Link>
            <Link className="mobile-nav-item" href="/orders" onClick={() => setOpen(false)}>
              {storeCopy.header.orders} <PackageCheck size={17} />
            </Link>
            {isLoggedIn ? (
              <>
                <Link className="mobile-nav-item" href="/account" onClick={() => setOpen(false)}>
                  My account <span>↗</span>
                </Link>
                <Link className="mobile-nav-item" href="/account/addresses" onClick={() => setOpen(false)}>
                  Addresses <span>↗</span>
                </Link>
                <Link className="mobile-nav-item" href="/wishlist" onClick={() => setOpen(false)}>
                  Wishlist <span>↗</span>
                </Link>
                <button
                  type="button"
                  className="mobile-nav-item w-full border-0 bg-transparent text-left text-[#6D001A]"
                  disabled={signingOut}
                  onClick={() => void signOut()}
                >
                  {signingOut ? "Logging out…" : "Log out"} <LogOut size={17} aria-hidden="true" />
                </button>
              </>
            ) : (
              <Link
                className="mobile-nav-item"
                href={`/login?next=${encodeURIComponent(pathname || "/")}`}
                onClick={() => setOpen(false)}
              >
                {storeCopy.header.login} <span>↗</span>
              </Link>
            )}
            <Link className="mobile-nav-item" href="/contact" onClick={() => setOpen(false)}>
              Contact <span>↗</span>
            </Link>
            <div className="mobile-social-links">
              {phoneLink && (
                <a href={phoneLink}>
                  <Phone size={17} aria-hidden="true" />
                  <span>{socialLinks.phonePrimary}</span>
                </a>
              )}
              {socialLinks.whatsappUrl && (
                <a
                  href={socialLinks.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track("whatsapp_click", { surface: "mobile_drawer" })}
                >
                  <span>WhatsApp</span>
                  <span aria-hidden="true">↗</span>
                </a>
              )}
              {socialLinks.instagramUrl && (
                <a href={socialLinks.instagramUrl} target="_blank" rel="noopener noreferrer">
                  <span>Instagram</span>
                  <Instagram size={17} aria-hidden="true" />
                </a>
              )}
            </div>
          </nav>
        </div>
      )}
    </>
  );
}

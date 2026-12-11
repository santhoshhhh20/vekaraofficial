import { Outfit } from "next/font/google";
import { StorefrontHeader } from "@/components/store/storefront-header";
import { StorefrontFooter } from "@/components/store/storefront-footer";
import { ProductQuickViewModal } from "@/components/store/product-quick-view-modal";
import { WhatsAppFloat } from "@/components/store/whatsapp-float";
import { ConsentBanner } from "@/components/store/consent-banner";
import { AnalyticsScripts } from "@/components/store/analytics-scripts";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { getActiveCategories } from "@/modules/catalog/services";
import { getActiveStoreBanners, getSiteSettingValues } from "@/modules/admin/services";
import { getAuthContext } from "@/modules/users/services/user.service";
import { STOREFRONT_SETTING_KEYS, buildStorefrontSettings } from "@/lib/brand/storefront-settings";
import { withTimeoutFallback } from "@/lib/async/timeout-fallback";

const storeSans = Outfit({ subsets: ["latin"], variable: "--font-store-ui", display: "swap", weight: ["400", "600"] });
export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [categories, banners, rawSettings, auth] = await Promise.all([
    withTimeoutFallback(getActiveCategories(), []),
    withTimeoutFallback(getActiveStoreBanners(), []),
    withTimeoutFallback(getSiteSettingValues([...STOREFRONT_SETTING_KEYS]), {}),
    withTimeoutFallback(getAuthContext(), { user: null, sessionIat: null }),
  ]);
  const { details, whatsappUrl, instagramUrl, analytics } = buildStorefrontSettings(rawSettings);
  const featuredMedia = banners[0] ? { src: banners[0].image_desktop_url, alt: banners[0].title } : null;

  return (
    <div className={`${storeSans.variable} storefront-theme`}>
      <AnalyticsScripts gaId={analytics.gaId} clarityId={analytics.clarityId} />
      <StorefrontHeader
        categories={categories}
        socialLinks={{ whatsappUrl, instagramUrl, phonePrimary: details.phonePrimary }}
        isLoggedIn={Boolean(auth.user)}
        featuredMedia={featuredMedia}
      />
      <div className="storefront-content">{children}</div>
      <StorefrontFooter details={details} whatsappUrl={whatsappUrl} instagramUrl={instagramUrl} />
      <ProductQuickViewModal />
      <WhatsAppFloat href={whatsappUrl} />
      <ChatWidget />
      <ConsentBanner />
    </div>
  );
}

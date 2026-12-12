import { cookies } from "next/headers";
import { getAuthContext } from "@/modules/users/services/user.service";
import { getCart } from "@/modules/cart/services/cart.service";
import { quoteCartCheckout } from "@/modules/checkout/services/checkout.service";
import { getSiteSettingValues } from "@/modules/admin/services";
import { buildStorefrontSettings, STOREFRONT_SETTING_KEYS } from "@/lib/brand/storefront-settings";
import { CartLines } from "@/components/store/cart-lines";
import { CtaLink } from "@/components/ui/cta";
import { storeCopy } from "@/content/copy";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your Bag | Vekara", description: "Review your selected Vekara pieces with complete itemized totals." };

export default async function CartPage() {
  const [{ user }, jar, rawSettings] = await Promise.all([
    getAuthContext(),
    cookies(),
    getSiteSettingValues([...STOREFRONT_SETTING_KEYS]),
  ]);
  const session = user ? null : jar.get("vekara_cart_session")?.value ?? null;
  const [cart, quote] = await Promise.all([
    user || session ? getCart(user?.id ?? null, session) : Promise.resolve(null),
    quoteCartCheckout({ userId: user?.id ?? null, guestSession: session }),
  ]);
  const { deliveryWindow, returnsWindow, whatsappUrl } = buildStorefrontSettings(rawSettings);

  return (
    <main className="store-page">
      <div className="store-container">
        <p className="eyebrow">{storeCopy.cart.eyebrow}</p>
        <h1 className="page-title">{storeCopy.cart.title}</h1>
        {!cart || cart.items.length === 0 ? (
          <div className="empty-state mt-10">
            <p className="eyebrow">Waiting for the right piece</p>
            <h2>{storeCopy.cart.emptyTitle}</h2>
            <p className="mt-2 text-sm text-brand-navy/75">{storeCopy.cart.emptyBody}</p>
            <div className="mt-6">
              <CtaLink variant="primary" size="md" href="/shop">
                Explore the collection
              </CtaLink>
            </div>
          </div>
        ) : (
          <div className="mt-9">
            <CartLines
              items={cart.items}
              subtotalPaise={cart.subtotal_paise}
              initialQuote={quote}
              deliveryWindow={deliveryWindow}
              returnsWindow={returnsWindow}
              helpWhatsappUrl={whatsappUrl}
            />
          </div>
        )}
      </div>
    </main>
  );
}

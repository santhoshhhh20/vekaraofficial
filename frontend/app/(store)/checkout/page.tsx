import { cookies } from "next/headers";
import { CheckoutForm } from "@/components/store/checkout-form";
import { getCart } from "@/modules/cart/services/cart.service";
import { quoteCartCheckout } from "@/modules/checkout/services/checkout.service";
import { getAuthContext, getCustomerAddresses, getCustomerContactProfile } from "@/modules/users/services/user.service";
import { getSiteSettingValues } from "@/modules/admin/services";
import { buildStorefrontSettings, STOREFRONT_SETTING_KEYS } from "@/lib/brand/storefront-settings";
import { isTestPaymentModeEnabled } from "@/lib/checkout/test-payment";
import { env } from "@/lib/env";
import { CtaLink } from "@/components/ui/cta";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkout | Vekara", description: "Securely complete your Vekara order." };

export default async function CheckoutPage() {
  const [{ user }, cookieStore, rawSettings] = await Promise.all([
    getAuthContext(),
    cookies(),
    getSiteSettingValues([...STOREFRONT_SETTING_KEYS]),
  ]);
  const { whatsappUrl, deliveryWindow, returnsWindow } = buildStorefrontSettings(rawSettings);
  const testPaymentEnabled = isTestPaymentModeEnabled({
    nodeEnv: env.NODE_ENV,
    cashfreeAppId: env.CASHFREE_APP_ID,
    cashfreeSecretKey: env.CASHFREE_SECRET_KEY,
    cashfreeBaseUrl: env.CASHFREE_BASE_URL,
    appUrl: env.NEXT_PUBLIC_APP_URL,
  });
  const session = user ? null : cookieStore.get("vekara_cart_session")?.value ?? null;
  const [cart, quote, contact, addresses] = await Promise.all([
    user || session ? getCart(user?.id ?? null, session) : Promise.resolve(null),
    quoteCartCheckout({ userId: user?.id ?? null, guestSession: session }),
    user ? getCustomerContactProfile(user.id) : Promise.resolve(null),
    user ? getCustomerAddresses(user.id) : Promise.resolve([]),
  ]);

  if (!cart || cart.items.length === 0) {
    return (
      <main className="store-page">
        <section className="store-container empty-state max-w-2xl">
          <p className="eyebrow">Almost there</p>
          <h1 className="page-title">Your bag is waiting</h1>
          <p className="mt-2 text-sm text-brand-navy/75">Add a piece to your bag before moving on to checkout.</p>
          <div className="mt-6">
            <CtaLink variant="primary" size="md" href="/shop">
              Explore the collection
            </CtaLink>
          </div>
        </section>
      </main>
    );
  }

  return (
    <CheckoutForm
      items={cart.items}
      subtotalPaise={cart.subtotal_paise}
      initialQuote={quote}
      initialEmail={user?.email ?? ""}
      initialPhone={contact?.phone ?? user?.phone ?? "+91"}
      phoneVerified={Boolean(user?.email_verified || contact?.email_verified)}
      initialAddresses={addresses}
      isAuthenticated={Boolean(user)}
      testPaymentEnabled={testPaymentEnabled}
      helpWhatsappUrl={whatsappUrl}
      deliveryWindow={deliveryWindow}
      returnsWindow={returnsWindow}
    />
  );
}

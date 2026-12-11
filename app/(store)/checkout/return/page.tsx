import { PaymentResult } from "@/components/store/payment-result";
import { getSiteSettingValues } from "@/modules/admin/services";
import { getAuthContext } from "@/modules/users/services/user.service";
import { buildStorefrontSettings, STOREFRONT_SETTING_KEYS } from "@/lib/brand/storefront-settings";

export default async function CheckoutReturnPage({ searchParams }: { searchParams: Promise<{ order_id?: string }> }) {
  const [params, rawSettings, auth] = await Promise.all([
    searchParams,
    getSiteSettingValues([...STOREFRONT_SETTING_KEYS]),
    getAuthContext(),
  ]);
  const { whatsappUrl, deliveryWindow, returnsWindow } = buildStorefrontSettings(rawSettings);
  return (
    <PaymentResult
      orderId={params.order_id ?? ""}
      isAuthenticated={Boolean(auth.user)}
      helpWhatsappUrl={whatsappUrl}
      deliveryWindow={deliveryWindow}
      returnsWindow={returnsWindow}
    />
  );
}

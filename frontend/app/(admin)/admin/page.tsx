import { getAdminDashboardOrders, listAdminRecords } from "../actions";
import { getAuthContext } from "@/modules/users/services/user.service";
import { AdminDashboardClient } from "@/components/admin/admin-dashboard-client";
import type { AdminBrandRow, AdminImageRow, AdminProductRow, AdminVariantRow } from "@/components/admin/admin-products-panel";
import type { AdminCategoryFullRow } from "@/components/admin/admin-categories-mapper";
import type { AdminCouponRow } from "@/components/admin/admin-coupons-panel";
import type { AdminOrderItemRecord, AdminOrderRecord, AdminPaymentRecord, AdminRefundRecord, AdminShipmentRecord } from "@/components/admin/admin-orders-panel";

export const dynamic = "force-dynamic";

type BannerRow = {
  id: string;
  category_slug?: string | null;
  title: string;
  subtitle: string | null;
  image_desktop_url: string;
  image_mobile_url: string | null;
  cta_text: string | null;
  cta_url: string | null;
  starts_at: string | null;
  ends_at: string | null;
  position: number;
  is_active: boolean;
};

export default async function AdminHomePage() {
  const [auth, settings, banners, products, variants, images, brands, categories, coupons, ordersData] = await Promise.all([
    getAuthContext(),
    listAdminRecords("site_settings") as Promise<Array<{ key: string; value: unknown }>>,
    listAdminRecords("banners") as Promise<BannerRow[]>,
    listAdminRecords("products") as Promise<AdminProductRow[]>,
    listAdminRecords("product_variants") as Promise<AdminVariantRow[]>,
    listAdminRecords("product_images") as Promise<AdminImageRow[]>,
    listAdminRecords("brands") as Promise<AdminBrandRow[]>,
    listAdminRecords("categories") as Promise<AdminCategoryFullRow[]>,
    listAdminRecords("coupons") as Promise<AdminCouponRow[]>,
    getAdminDashboardOrders(),
  ]);

  const cashfreeRaw = settings.find((item) => item.key === "cashfree_payment_methods")?.value
    ?? settings.find((item) => item.key === "payment_methods")?.value;
  const enabled = Array.isArray(cashfreeRaw)
    ? cashfreeRaw.filter((method): method is string => typeof method === "string")
    : ["upi", "cc", "dc", "nb"];

  return (
    <AdminDashboardClient
      adminEmail={auth.user?.email ?? null}
      settings={settings}
      banners={banners}
      products={products}
      variants={variants}
      images={images}
      brands={brands}
      categories={categories}
      coupons={coupons}
      ordersData={{
        orders: ordersData.orders as AdminOrderRecord[],
        items: ordersData.items as AdminOrderItemRecord[],
        payments: ordersData.payments as AdminPaymentRecord[],
        refunds: ordersData.refunds as AdminRefundRecord[],
        shipments: ordersData.shipments as AdminShipmentRecord[],
        metrics: ordersData.metrics,
      }}
      paymentInitial={{
        upi: enabled.includes("upi"),
        cards: enabled.includes("cc") || enabled.includes("dc"),
        netbanking: enabled.includes("nb"),
        cod_enabled: false,
      }}
    />
  );
}

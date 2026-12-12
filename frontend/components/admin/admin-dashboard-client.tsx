"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  FolderTree,
  Image as ImageIcon,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Package,
  RefreshCw,
  Settings,
  ShoppingBag,
  Tag,
  Truck,
} from "lucide-react";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { NewPaidOrderToast, type LiveOrderAlert } from "@/components/admin/new-paid-order-toast";
import { BannerManager } from "@/components/admin/banner-manager";
import { BrandSettingsPanel } from "@/components/admin/brand-settings-panel";
import { AdminChatSettingsSection } from "@/components/chat/AdminChatSettingsSection";
import { PaymentMethodsPanel } from "@/components/admin/payment-methods-panel";
import {
  AdminProductsPanel,
  type AdminBrandRow,
  type AdminImageRow,
  type AdminProductRow,
  type AdminVariantRow,
} from "@/components/admin/admin-products-panel";
import {
  AdminOrdersPanel,
  type AdminOrderItemRecord,
  type AdminOrderRecord,
  type AdminPaymentRecord,
  type AdminRefundRecord,
  type AdminShipmentRecord,
} from "@/components/admin/admin-orders-panel";
import { AdminCategoriesMapper, type AdminCategoryFullRow } from "@/components/admin/admin-categories-mapper";
import { AdminCouponsPanel, type AdminCouponRow } from "@/components/admin/admin-coupons-panel";
import { formatINR } from "@/lib/money";
import type { AdminRevenueMetrics } from "@/lib/admin/metrics";

type TabId = "overview" | "orders" | "products" | "categories" | "banners" | "payments" | "settings";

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

type OrdersSnapshotData = {
  orders: AdminOrderRecord[];
  items: AdminOrderItemRecord[];
  payments: AdminPaymentRecord[];
  refunds: AdminRefundRecord[];
  shipments: AdminShipmentRecord[];
  metrics: AdminRevenueMetrics;
};

const NICE_STATUS = (status: string) =>
  status.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());

export function AdminDashboardClient({
  adminEmail,
  settings,
  banners,
  products,
  variants,
  images,
  brands,
  categories,
  coupons,
  ordersData,
  paymentInitial,
}: {
  adminEmail: string | null;
  settings: Array<{ key: string; value: unknown }>;
  banners: BannerRow[];
  products: AdminProductRow[];
  variants: AdminVariantRow[];
  images: AdminImageRow[];
  brands: AdminBrandRow[];
  categories: AdminCategoryFullRow[];
  coupons: AdminCouponRow[];
  ordersData: OrdersSnapshotData;
  paymentInitial: { upi: boolean; cards: boolean; netbanking: boolean; cod_enabled: boolean };
}) {
  const [tab, setTab] = useState<TabId>("overview");
  const [signingOut, setSigningOut] = useState(false);

  // Live synced orders state
  const [liveData, setLiveData] = useState<OrdersSnapshotData>(ordersData);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [lastSyncedTime, setLastSyncedTime] = useState("Live");
  const [orderAlert, setOrderAlert] = useState<LiveOrderAlert | null>(null);
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(ordersData.orders[0]?.id ?? null);
  const [ordersPresetFilter, setOrdersPresetFilter] = useState<"all" | "needs_action">("all");
  const [productsLowStockOnly, setProductsLowStockOnly] = useState(false);
  const [focusedProductId, setFocusedProductId] = useState<string | null>(null);

  const seenOrderIds = useRef<Set<string>>(new Set(ordersData.orders.map((o) => o.id)));

  const refreshLiveOrders = useCallback(async (manual = false) => {
    if (manual) setSyncing(true);
    try {
      const response = await fetch("/api/admin/orders/live", { cache: "no-store" });
      if (!response.ok) throw new Error("Live sync paused");
      const json = (await response.json()) as {
        ok: boolean;
        data?: OrdersSnapshotData & { synced_at?: string };
      };
      if (!json.ok || !json.data) throw new Error("Invalid live snapshot");
      const next = json.data;

      // Detect newly received order(s)
      const newestUnseen = next.orders.find((o) => !seenOrderIds.current.has(o.id));
      for (const o of next.orders) {
        seenOrderIds.current.add(o.id);
      }
      if (newestUnseen) {
        setOrderAlert({
          id: newestUnseen.id,
          order_number: newestUnseen.order_number,
          total_paise: newestUnseen.total_paise,
        });
        window.setTimeout(() => {
          setOrderAlert((curr) => (curr?.id === newestUnseen.id ? null : curr));
        }, 8000);
      }

      setLiveData({
        orders: next.orders,
        items: next.items,
        payments: next.payments,
        refunds: next.refunds,
        shipments: next.shipments,
        metrics: next.metrics,
      });
      setSyncError(false);
      setLastSyncedTime(
        new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      );
    } catch {
      setSyncError(true);
    } finally {
      if (manual) setSyncing(false);
    }
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshLiveOrders(false);
      }
    }, 8000);
    const onFocus = () => void refreshLiveOrders(false);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshLiveOrders]);

  const categoryImagesSetting = settings.find((s) => s.key === "category_images")?.value;
  const initialCategoryImages: Record<string, string> =
    categoryImagesSetting && typeof categoryImagesSetting === "object" && !Array.isArray(categoryImagesSetting)
      ? Object.fromEntries(Object.entries(categoryImagesSetting).map(([k, v]) => [k, String(v)]))
      : {};

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const lowStockVariants = useMemo(
    () =>
      variants.filter((v) => v.is_active && Math.max(0, v.stock_qty - v.reserved_qty) <= 3),
    [variants],
  );
  const activeProductsCount = products.filter((p) => p.status === "active").length;
  const readyToFulfillCount = liveData.orders.filter((o) =>
    ["paid", "confirmed", "packed"].includes(o.status),
  ).length;
  const activeCouponsCount = coupons.filter((c) => c.is_active).length;

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/admin/login");
    }
  }

  function openOrderInOrdersTab(orderId?: string) {
    if (orderId) setFocusedOrderId(orderId);
    setOrdersPresetFilter("all");
    setTab("orders");
  }

  const navItems: Array<{ id: TabId; label: string; shortLabel: string; icon: React.ReactNode; badge?: number }> = [
    { id: "overview", label: "Dashboard Home", shortLabel: "Home", icon: <LayoutDashboard size={17} /> },
    {
      id: "orders",
      label: "Orders & Shipping",
      shortLabel: "Orders",
      icon: <Truck size={17} />,
      badge: readyToFulfillCount > 0 ? readyToFulfillCount : liveData.orders.length,
    },
    { id: "products", label: "Products & Stock", shortLabel: "Products", icon: <ShoppingBag size={17} />, badge: products.length },
    { id: "categories", label: "Categories", shortLabel: "Categories", icon: <FolderTree size={17} />, badge: categories.length },
    { id: "banners", label: "Homepage Banners", shortLabel: "Banners", icon: <ImageIcon size={17} />, badge: banners.filter((b) => b.is_active).length },
    { id: "payments", label: "Discounts & Payments", shortLabel: "Promos & Pay", icon: <CreditCard size={17} />, badge: activeCouponsCount },
    { id: "settings", label: "Store Info & Rules", shortLabel: "Store Info", icon: <Settings size={17} /> },
  ];

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar" aria-label="Admin sections">
        <div className="admin-sidebar-brand">
          <BrandLockup variant="color" />
          <span className="admin-sidebar-role">Store Manager Console</span>
        </div>

        <nav className="admin-nav-list">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={tab === item.id ? "page" : undefined}
              className={`admin-nav-btn ${tab === item.id ? "is-active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              <span className="flex items-center gap-3">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && <span className="admin-nav-badge">{item.badge}</span>}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          {adminEmail && <p className="truncate text-xs text-neutral-500">{adminEmail}</p>}
          <Link href="/admin/chat" className="admin-sidebar-link">
            <span>AI Chat Console</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <Link href="/" target="_blank" className="admin-sidebar-link">
            <span>Open Customer Store</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <button type="button" className="admin-signout-btn" disabled={signingOut} onClick={() => void signOut()}>
            <LogOut size={14} aria-hidden="true" />
            <span>{signingOut ? "Signing out…" : "Sign out"}</span>
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <NewPaidOrderToast
          alert={orderAlert}
          onOpenOrders={(id) => {
            setOrderAlert(null);
            openOrderInOrdersTab(id);
          }}
          onDismiss={() => setOrderAlert(null)}
        />

        {/* Mobile Quick Tabs */}
        <nav className="admin-mobile-tabs" aria-label="Mobile sections">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-mobile-tab ${tab === item.id ? "is-active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              {item.shortLabel}
            </button>
          ))}
        </nav>

        <header className="admin-topbar">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="admin-eyebrow">Vekara Men&apos;s Multibrand Showroom</p>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  syncError
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${syncError ? "bg-amber-500" : "bg-emerald-500"}`} />
                {syncError ? "Offline — Retry Sync" : `Live Sync · ${lastSyncedTime}`}
              </span>
            </div>
            <h1>{navItems.find((i) => i.id === tab)?.label ?? "Dashboard Home"}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="admin-secondary-button"
              disabled={syncing}
              onClick={() => void refreshLiveOrders(true)}
            >
              <RefreshCw size={14} className={syncing ? "animate-spin" : ""} aria-hidden="true" />
              <span>{syncing ? "Updating…" : "Refresh"}</span>
            </button>
            <button
              type="button"
              className="admin-primary-btn"
              onClick={() => {
                setProductsLowStockOnly(false);
                setFocusedProductId(null);
                setTab("products");
              }}
            >
              <Package size={15} aria-hidden="true" />
              <span>Products ({products.length})</span>
            </button>
          </div>
        </header>

        {tab === "overview" && (
          <div className="admin-panel-stack">
            <div className="admin-kpi-grid">
              <button type="button" className="admin-kpi-card is-highlight text-left" onClick={() => openOrderInOrdersTab()}>
                <span className="admin-kpi-icon">
                  <IndianRupee size={18} />
                </span>
                <div>
                  <small>Total Sales Received</small>
                  <strong>{formatINR(liveData.metrics.net_received_paise)}</strong>
                  <span>{liveData.metrics.paid_orders_count} online paid orders</span>
                </div>
              </button>

              <button
                type="button"
                className="admin-kpi-card text-left"
                onClick={() => {
                  setOrdersPresetFilter("needs_action");
                  setTab("orders");
                }}
              >
                <span className="admin-kpi-icon">
                  <Truck size={18} />
                </span>
                <div>
                  <small>Orders to Pack &amp; Ship</small>
                  <strong>{readyToFulfillCount}</strong>
                  <span>{liveData.orders.length} total orders placed</span>
                </div>
              </button>

              <button
                type="button"
                className="admin-kpi-card text-left"
                onClick={() => {
                  setProductsLowStockOnly(false);
                  setTab("products");
                }}
              >
                <span className="admin-kpi-icon">
                  <Package size={18} />
                </span>
                <div>
                  <small>Products Live on Store</small>
                  <strong>{activeProductsCount}</strong>
                  <span>In {categories.filter((c) => c.is_active).length} active categories</span>
                </div>
              </button>

              <button
                type="button"
                className="admin-kpi-card text-left"
                onClick={() => {
                  setProductsLowStockOnly(true);
                  setTab("products");
                }}
              >
                <span className="admin-kpi-icon">
                  <AlertTriangle size={18} />
                </span>
                <div>
                  <small>Low Stock Alerts</small>
                  <strong>{lowStockVariants.length}</strong>
                  <span>Sizes with 3 or fewer left</span>
                </div>
              </button>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="admin-brand-panel space-y-4">
                <header>
                  <div>
                    <p className="admin-eyebrow">Quick Everyday Actions</p>
                    <h2>What would you like to do?</h2>
                  </div>
                </header>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    className="admin-quick-action"
                    onClick={() => {
                      setOrdersPresetFilter("needs_action");
                      setTab("orders");
                    }}
                  >
                    <span className="mb-1 inline-flex items-center gap-1.5 text-neutral-950">
                      <Truck size={15} aria-hidden="true" />
                      <strong>Pack &amp; Ship Orders</strong>
                    </span>
                    <span>Confirm orders, enter courier tracking &amp; deliver</span>
                  </button>

                  <button
                    type="button"
                    className="admin-quick-action"
                    onClick={() => {
                      setProductsLowStockOnly(false);
                      setTab("products");
                    }}
                  >
                    <span className="mb-1 inline-flex items-center gap-1.5 text-neutral-950">
                      <ShoppingBag size={15} aria-hidden="true" />
                      <strong>Add or Edit Products</strong>
                    </span>
                    <span>Upload garment photos, set prices &amp; stock sizes</span>
                  </button>

                  <button type="button" className="admin-quick-action" onClick={() => setTab("banners")}>
                    <span className="mb-1 inline-flex items-center gap-1.5 text-neutral-950">
                      <ImageIcon size={15} aria-hidden="true" />
                      <strong>Change Homepage Banners</strong>
                    </span>
                    <span>Update the top sliding campaign posters</span>
                  </button>

                  <button type="button" className="admin-quick-action" onClick={() => setTab("payments")}>
                    <span className="mb-1 inline-flex items-center gap-1.5 text-neutral-950">
                      <Tag size={15} aria-hidden="true" />
                      <strong>Create Discount Coupon</strong>
                    </span>
                    <span>Launch % or ₹ off promo codes for shoppers</span>
                  </button>
                </div>
              </section>

              <section className="admin-brand-panel space-y-4">
                <header>
                  <div>
                    <p className="admin-eyebrow">Live Updates</p>
                    <h2>Latest Customer Orders</h2>
                  </div>
                  <button type="button" className="admin-secondary-button" onClick={() => openOrderInOrdersTab()}>
                    View all
                  </button>
                </header>
                {liveData.orders.length ? (
                  <ul className="divide-y divide-neutral-100 text-sm">
                    {liveData.orders.slice(0, 6).map((order) => {
                      const customer = ((order.contact_snapshot ?? {}) as { full_name?: string }).full_name || "Customer";
                      return (
                        <li key={order.id}>
                          <button
                            type="button"
                            onClick={() => openOrderInOrdersTab(order.id)}
                            className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition hover:bg-neutral-50"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <strong className="font-mono text-xs text-neutral-950">{order.order_number}</strong>
                                <span className={`admin-status-chip is-${order.status}`}>{NICE_STATUS(order.status)}</span>
                              </div>
                              <p className="mt-0.5 truncate text-xs text-neutral-500">
                                {customer} · {new Date(order.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <strong className="text-sm text-[#6D001A]">{formatINR(order.total_paise)}</strong>
                              <span className="block text-[11px] text-neutral-500">{NICE_STATUS(order.payment_status)}</span>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-sm text-neutral-600">
                    No customer orders recorded yet. Every verified online order will appear here automatically.
                  </p>
                )}
              </section>
            </div>

            {lowStockVariants.length > 0 && (
              <section className="admin-brand-panel space-y-3">
                <header>
                  <div>
                    <p className="admin-eyebrow">Inventory Check</p>
                    <h2>Items Running Low on Stock</h2>
                  </div>
                  <button
                    type="button"
                    className="admin-secondary-button"
                    onClick={() => {
                      setProductsLowStockOnly(true);
                      setTab("products");
                    }}
                  >
                    See all {lowStockVariants.length} alerts
                  </button>
                </header>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {lowStockVariants.slice(0, 6).map((v) => {
                    const prod = productMap.get(v.product_id);
                    const avail = Math.max(0, v.stock_qty - v.reserved_qty);
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setFocusedProductId(v.product_id);
                          setProductsLowStockOnly(false);
                          setTab("products");
                        }}
                        className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-3.5 text-left transition hover:border-neutral-900"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-neutral-950">{prod?.name ?? v.sku}</p>
                          <p className="text-xs text-neutral-500">Size {v.size}{v.color ? ` · ${v.color}` : ""}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                          {avail} left
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {lowStockVariants.length === 0 && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-sm text-emerald-800">
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>All product sizes are well stocked right now.</span>
              </div>
            )}
          </div>
        )}

        {tab === "products" && (
          <AdminProductsPanel
            initialProducts={products}
            initialVariants={variants}
            initialImages={images}
            brands={brands}
            categories={categories}
            initialLowStockOnly={productsLowStockOnly}
            initialOpenProductId={focusedProductId}
          />
        )}

        {tab === "banners" && <BannerManager initialBanners={banners} categories={categories} />}

        {tab === "categories" && (
          <AdminCategoriesMapper initialCategories={categories} initialCategoryImages={initialCategoryImages} />
        )}

        {tab === "orders" && (
          <AdminOrdersPanel
            orders={liveData.orders}
            items={liveData.items}
            payments={liveData.payments}
            refunds={liveData.refunds}
            shipments={liveData.shipments}
            metrics={liveData.metrics}
            selectedOrderId={focusedOrderId}
            onSelectOrder={setFocusedOrderId}
            initialPreset={ordersPresetFilter}
            onRefreshRequested={() => refreshLiveOrders(true)}
          />
        )}

        {tab === "settings" && (
          <div className="admin-panel-stack">
            <BrandSettingsPanel initialSettings={settings} />
            <AdminChatSettingsSection initialSettings={settings} />
          </div>
        )}

        {tab === "payments" && (
          <div className="admin-panel-stack">
            <PaymentMethodsPanel initial={paymentInitial} />
            <AdminCouponsPanel initialCoupons={coupons} />
          </div>
        )}
      </main>
    </div>
  );
}

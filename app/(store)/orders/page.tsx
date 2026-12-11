import { CustomerOrders } from "@/components/store/customer-orders";
import { Truck } from "lucide-react";

export const metadata = { title: "Orders & Shipment Tracking | Vekara" };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ order_number?: string; contact?: string }>;
}) {
  const params = await searchParams;
  return (
    <main className="sf-page">
      <section className="sf-hero-band">
        <div className="mx-auto max-w-[1440px] px-5 py-12 sm:px-10 lg:px-12">
          <p className="sf-hero-eyebrow">
            <Truck size={14} aria-hidden="true" />
            <span>LIVE DISPATCH &amp; ORDER HISTORY</span>
          </p>
          <h1>Track Your Orders</h1>
          <p className="max-w-xl">
            Follow packing, courier AWB handoff, and Cashfree payment status in real time across every Vekara purchase.
          </p>
        </div>
      </section>
      <div className="mx-auto max-w-[1440px] px-5 py-10 sm:px-10 lg:px-12">
        <CustomerOrders
          initialOrderNumber={params.order_number?.trim() ?? ""}
          initialContact={params.contact?.trim() ?? ""}
        />
      </div>
    </main>
  );
}

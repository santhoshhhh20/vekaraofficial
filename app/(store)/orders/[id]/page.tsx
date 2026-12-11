import { notFound, redirect } from "next/navigation";
import { getOrderForCustomer } from "@/modules/orders/services/orders.service";
import { getAuthContext } from "@/modules/users/services/user.service";
import { OrderTrackingLive } from "@/components/store/order-tracking-live";
export const dynamic = "force-dynamic";
export default async function OrderTrackingPage({ params }: { params: Promise<{ id: string }> }) { const [{ id }, { user }] = await Promise.all([params, getAuthContext()]); if (!user) redirect("/login"); const order = await getOrderForCustomer(user.id, id); if (!order) notFound(); return <main className="store-page"><div className="store-container max-w-3xl"><p className="eyebrow">Your order</p><h1 className="page-title">Track your order</h1><OrderTrackingLive initialOrder={order} /></div></main>; }

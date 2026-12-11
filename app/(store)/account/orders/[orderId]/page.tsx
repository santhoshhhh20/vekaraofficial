import { notFound, redirect } from "next/navigation";
import { getOrderForCustomer } from "@/modules/orders/services/orders.service";
import { getAuthContext } from "@/modules/users/services/user.service";
import { OrderTrackingLive } from "@/components/store/order-tracking-live";
export const dynamic = "force-dynamic";
export default async function OrderTrackingPage({ params }: { params: Promise<{ orderId: string }> }) {
  const [{ orderId }, { user }] = await Promise.all([params, getAuthContext()]);
  if (!user) redirect("/login");
  const order = await getOrderForCustomer(user.id, orderId);
  if (!order) notFound();
  return <OrderTrackingLive initialOrder={order} />;
}

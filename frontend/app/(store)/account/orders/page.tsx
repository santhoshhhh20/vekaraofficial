import { CustomerOrders } from "@/components/store/customer-orders";
export const metadata = { title: "Your orders | Vekara" };
export default function AccountOrdersPage() { return <main className="store-page"><div className="store-container max-w-4xl"><p className="eyebrow">Your account</p><h1 className="page-title">Orders</h1><CustomerOrders /></div></main>; }

import { CustomerAddresses } from "@/components/store/customer-addresses";
export const metadata = { title: "Addresses | Vekara" };
export default function AddressesPage() { return <main className="store-page"><div className="store-container max-w-4xl"><p className="eyebrow">Your account</p><h1 className="page-title">Addresses</h1><CustomerAddresses /></div></main>; }

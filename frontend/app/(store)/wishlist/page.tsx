import { WishlistProducts } from "@/components/store/wishlist-products";
export const metadata = { title: "Wishlist | Vekara", description: "Your saved Vekara pieces." };
export default function WishlistPage() { return <main className="store-page"><div className="store-container"><p className="eyebrow">Your edit</p><h1 className="page-title">Wishlist</h1><div className="mt-10"><WishlistProducts /></div></div></main>; }

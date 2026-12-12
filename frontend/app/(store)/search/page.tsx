import type { Metadata } from "next";
import { searchCatalogProducts } from "@/modules/catalog/services/catalog.service";
import { ProductCard } from "@/components/store/product-card";
import { CatalogSearchBar } from "@/components/store/catalog-search-bar";
export const metadata: Metadata = { title: "Search | Vekara", description: "Find your next favourite piece from the Vekara edit." };
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const products = q.trim().length >= 2 ? await searchCatalogProducts(q.trim(), 48) : [];
  return (
    <main className="store-page">
      <div className="store-container">
        <p className="eyebrow">Search the collection</p>
        <h1 className="page-title">{q ? `Results for “${q}”` : "What are you looking for?"}</h1>
        <CatalogSearchBar className="mt-6 max-w-2xl" defaultValue={q} placeholder="Search shirts, denim, cotton pants, footwear, brands…" />
        {q && (products.length ? <div className="product-grid mt-10">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div> : <div className="empty-state mt-10"><h2>No results found</h2><p className="text-sm text-muted">Try a different search term.</p></div>)}
      </div>
    </main>
  );
}

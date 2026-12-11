import { redirect } from "next/navigation";
type Search = Record<string, string | string[] | undefined>;
export default async function ShopPage({ searchParams }: { searchParams: Promise<Search> }) {
  const values = await searchParams;
  const query = new URLSearchParams();
  for (const [key, raw] of Object.entries(values)) for (const value of Array.isArray(raw) ? raw : raw ? [raw] : []) query.append(key, value);
  const suffix = query.size ? `?${query.toString()}` : "";
  redirect(`/shop/all${suffix}`);
}

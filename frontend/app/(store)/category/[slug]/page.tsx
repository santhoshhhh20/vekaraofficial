import { CategoryListing, categoryMetadata, type CategorySearch } from "@/app/(store)/shop/[category]/page";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<CategorySearch> };
export async function generateMetadata({ params }: Props) { return categoryMetadata((await params).slug); }
export default async function CategoryRoute({ params, searchParams }: Props) {
  const [{ slug }, filters] = await Promise.all([params, searchParams]);
  return CategoryListing({ category: slug, filters, basePath: `/category/${slug}` });
}

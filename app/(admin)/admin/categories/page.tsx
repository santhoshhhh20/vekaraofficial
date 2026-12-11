import { CategoryEditor } from "@/components/admin/category-editor";
import { listAdminRecords } from "../../actions";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const categories = await listAdminRecords("categories") as Array<{ id: string; name: string; slug: string; parent_id: string | null; sort_order: number; is_active: boolean }>;
  return <main className="admin-home space-y-6 p-6 md:p-8"><CategoryEditor initialCategories={categories} /></main>;
}

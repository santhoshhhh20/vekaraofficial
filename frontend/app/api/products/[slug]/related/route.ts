import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { getCatalogProduct, getCatalogRelatedProducts } from "@/modules/catalog/services/catalog.service";
import { slugSchema } from "@/lib/validation";
export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!slugSchema.safeParse(slug).success) return apiError("VALIDATION_ERROR", "Invalid product slug.", 400);
  try {
    const product = await getCatalogProduct(slug);
    if (!product) return apiError("NOT_FOUND", "Product not found.", 404);
    return apiSuccess(await getCatalogRelatedProducts(product.id, 8));
  } catch (error) { return handleApiError(error); }
}

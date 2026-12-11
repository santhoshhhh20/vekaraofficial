import { NextRequest } from "next/server";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { paginationSchema } from "@/lib/validation";
import { listCatalogProducts } from "@/modules/catalog/services/catalog.service";
export async function GET(request: NextRequest) {
  const parsed = paginationSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid filters.", 400);
  try { return apiSuccess(await listCatalogProducts(parsed.data)); } catch (error) { return handleApiError(error); }
}

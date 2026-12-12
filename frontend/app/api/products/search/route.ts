import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { searchCatalogProducts } from "@/modules/catalog/services/catalog.service";
const querySchema = z.object({ q: z.string().trim().min(2).max(120), limit: z.coerce.number().int().min(1).max(48).default(24) });
export async function GET(request: NextRequest) {
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid search.", 400);
  try { return apiSuccess(await searchCatalogProducts(parsed.data.q, parsed.data.limit)); } catch (error) { return handleApiError(error); }
}

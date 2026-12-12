import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { hasValidSameOrigin } from "@/lib/security/request";
import { slugSchema } from "@/lib/validation";
import { getAuthContext, requireCustomerContext } from "@/modules/users/services/user.service";
import { getProductReviewsBySlug, submitProductReview } from "@/modules/reviews/services";

const reviewCreateSchema = z.object({
  reviewer_name: z.string().trim().min(2).max(80),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(6).max(1000),
});

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!slugSchema.safeParse(slug).success) return apiError("VALIDATION_ERROR", "Invalid product slug.", 400);
  try {
    const result = await getProductReviewsBySlug(slug);
    return result ? apiSuccess(result) : apiError("NOT_FOUND", "Product not found.", 404);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  const { slug } = await context.params;
  if (!slugSchema.safeParse(slug).success) return apiError("VALIDATION_ERROR", "Invalid product slug.", 400);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }
  const parsed = reviewCreateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Please complete all required review fields.", 400);
  }
  try {
    const { user } = await getAuthContext();
    const customer = user ?? (await requireCustomerContext()).user;
    const saved = await submitProductReview(slug, customer.id, {
      reviewerName: parsed.data.reviewer_name,
      rating: parsed.data.rating,
      title: parsed.data.title?.trim() || null,
      body: parsed.data.body,
    });
    return apiSuccess(saved, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

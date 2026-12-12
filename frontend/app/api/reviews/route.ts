import { apiError, apiSuccess } from "@/lib/api";
import { getStoreReviews } from "@/modules/reviews/services";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const reviews = await getStoreReviews();
    const response = apiSuccess(reviews);
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    return response;
  } catch {
    return apiError("REVIEWS_UNAVAILABLE", "Reviews are temporarily unavailable.", 503);
  }
}

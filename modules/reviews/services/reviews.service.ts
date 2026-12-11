import "server-only";
import { z } from "zod";
import { ApiException } from "@/lib/api";
import { getSiteSettingValue } from "@/modules/admin/services";
import { getCatalogProduct } from "@/modules/catalog/services/catalog.service";
import { hasCustomerPurchasedProduct, insertProductReview, listPublishedProductReviews } from "@/modules/reviews/repositories/product-reviews.repository";
import { summarizeProductReviews } from "@/lib/reviews/summary";
import { env } from "@/lib/env";
import { formatReviewAuthorName } from "@/lib/review-presentation";

const reviewSchema = z.object({
  authorAttribution: z.object({ displayName: z.string().min(1), uri: z.string().url().optional(), photoUri: z.string().url().optional() }),
  rating: z.number().min(1).max(5),
  text: z.object({ text: z.string().min(1) }).optional(),
  relativePublishTimeDescription: z.string().optional(),
  publishTime: z.string().optional(),
  googleMapsUri: z.string().url().optional(),
});
const placeSchema = z.object({
  rating: z.number().min(1).max(5).optional(),
  userRatingCount: z.number().int().nonnegative().optional(),
  googleMapsUri: z.string().url().optional(),
  reviews: z.array(reviewSchema).max(5).optional(),
});
const fallbackSchema = z.object({
  rating: z.number().min(1).max(5).nullable().optional(),
  review_count: z.number().int().nonnegative().optional(),
  google_maps_url: z.string().url(),
  reviews: z.array(z.object({
    author_name: z.string().min(1), author_url: z.string().url().optional(), author_photo_url: z.string().url().optional(),
    rating: z.number().min(1).max(5), relative_date: z.string().min(1), text: z.string().min(1), google_maps_url: z.string().url(),
  })).max(5),
});

export type StoreReview = {
  author_name: string; author_url?: string; author_photo_url?: string; rating: number;
  relative_date: string; text: string; google_maps_url: string;
};
export type StoreReviews = {
  source: "google" | "owner"; rating: number | null; review_count: number; google_maps_url: string; reviews: StoreReview[];
};

async function getOwnerFallback(): Promise<StoreReviews | null> {
  const value = await getSiteSettingValue("google_reviews_fallback");
  const parsed = fallbackSchema.safeParse(value);
  if (!parsed.success) return null;
  return {
    source: "owner", rating: parsed.data.rating ?? null, review_count: parsed.data.review_count ?? parsed.data.reviews.length,
    google_maps_url: parsed.data.google_maps_url,
    reviews: parsed.data.reviews.map((review) => ({ author_name: formatReviewAuthorName(review.author_name), author_url: review.author_url, author_photo_url: review.author_photo_url, rating: review.rating, relative_date: review.relative_date, text: review.text, google_maps_url: review.google_maps_url })),
  };
}

export async function getStoreReviews(): Promise<StoreReviews | null> {
  if (!env.GOOGLE_PLACES_API_KEY || !env.GOOGLE_PLACE_ID) return getOwnerFallback();
  try {
    const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(env.GOOGLE_PLACE_ID)}`, {
      method: "GET",
      cache: "no-store",
      headers: { "X-Goog-Api-Key": env.GOOGLE_PLACES_API_KEY, "X-Goog-FieldMask": "rating,userRatingCount,googleMapsUri,reviews" },
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) return getOwnerFallback();
    const place = placeSchema.safeParse(await response.json());
    if (!place.success || !place.data.googleMapsUri) return getOwnerFallback();
    const reviews = (place.data.reviews ?? []).slice().sort((a, b) => Date.parse(b.publishTime ?? "") - Date.parse(a.publishTime ?? ""));
    return {
      source: "google", rating: place.data.rating ?? null, review_count: place.data.userRatingCount ?? 0,
      google_maps_url: place.data.googleMapsUri,
      reviews: reviews.map((review) => ({
        author_name: formatReviewAuthorName(review.authorAttribution.displayName), author_url: review.authorAttribution.uri,
        author_photo_url: review.authorAttribution.photoUri, rating: review.rating,
        relative_date: review.relativePublishTimeDescription ?? "",
        text: review.text?.text ?? "", google_maps_url: review.googleMapsUri ?? place.data.googleMapsUri!,
      })).filter((review) => review.text.length > 0),
    };
  } catch {
    return getOwnerFallback();
  }
}

export async function getProductReviewsByProductId(productId: string) {
  const items = await listPublishedProductReviews(productId);
  const summary = summarizeProductReviews(items.map((item) => item.rating));
  return {
    items: items.map((item) => ({ ...item, reviewer_name: formatReviewAuthorName(item.reviewer_name) })),
    summary,
  };
}

export async function getProductReviewsBySlug(slug: string) {
  const product = await getCatalogProduct(slug);
  if (!product) return null;
  return getProductReviewsByProductId(product.id);
}

export async function submitProductReview(
  slug: string,
  userId: string,
  input: { reviewerName: string; rating: number; title: string | null; body: string },
) {
  const product = await getCatalogProduct(slug);
  if (!product) throw new ApiException("NOT_FOUND", "Product not found.", 404);
  const verified = await hasCustomerPurchasedProduct(userId, product.id);
  const created = await insertProductReview({
    product_id: product.id,
    user_id: userId,
    reviewer_name: formatReviewAuthorName(input.reviewerName),
    rating: input.rating,
    title: input.title,
    body: input.body,
    is_verified_purchase: verified,
  });
  return created;
}

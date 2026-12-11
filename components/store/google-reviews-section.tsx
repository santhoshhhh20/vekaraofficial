"use client";

import Image from "next/image";
import { Star } from "lucide-react";
import type { StoreReviews } from "@/modules/reviews/services";
import { WARM_BLUR_DATA_URL } from "@/lib/ui/image-placeholder";
import { ScrollReveal } from "@/components/store/scroll-reveal";
import { track } from "@/lib/analytics/track";
import { storeCopy } from "@/content/copy";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="review-stars" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star key={index} size={15} fill={index < Math.round(rating) ? "currentColor" : "none"} aria-hidden="true" />
      ))}
    </span>
  );
}

export function GoogleReviewsSection({ reviews }: { reviews: StoreReviews | null }) {
  if (!reviews || reviews.reviews.length === 0) return null;

  return (
    <ScrollReveal>
      <section className="editorial-section reviews-section mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10" aria-labelledby="reviews-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Verified customer feedback</p>
            <h2 id="reviews-heading">{storeCopy.home.reviewsTitle}</h2>
            <p className="review-order-note">
              {reviews.source === "google"
                ? "Google Maps reviews · sorted by most recent from Google"
                : "Verified customer feedback shared with Vekara"}
            </p>
          </div>
        </div>
        <div className="reviews-layout">
          <aside className="review-summary-card">
            <span className="review-summary-label">OVERALL RATING</span>
            <strong>
              {reviews.rating === null ? "—" : reviews.rating.toFixed(1)}
              <span>/5</span>
            </strong>
            <Stars rating={reviews.rating ?? 0} />
            <p>
              {reviews.review_count.toLocaleString("en-IN")}{" "}
              {reviews.source === "google" ? "Google ratings" : "customer reviews"}
            </p>
            <a href={reviews.google_maps_url} target="_blank" rel="noopener noreferrer">
              {storeCopy.home.reviewsBadgeLink} <span className="cta-arrow" aria-hidden="true">↗</span>
            </a>
            <a className="google-maps-attribution" translate="no" href={reviews.google_maps_url} target="_blank" rel="noopener noreferrer">
              Google Maps
            </a>
          </aside>
          <div className="reviews-track" aria-label="Customer reviews">
            {reviews.reviews.map((review, index) => (
              <article className="review-card" key={`${review.google_maps_url}-${index}`}>
                <div className="review-author">
                  {review.author_photo_url ? (
                    <Image src={review.author_photo_url} width={40} height={40} alt="" unoptimized placeholder="blur" blurDataURL={WARM_BLUR_DATA_URL} />
                  ) : (
                    <span className="review-avatar" aria-hidden="true">
                      {review.author_name.split(" ").map((part) => part[0]).join("").slice(0, 2)}
                    </span>
                  )}
                  <div>
                    <a href={review.author_url ?? review.google_maps_url} target="_blank" rel="noopener noreferrer">
                      {review.author_name}
                    </a>
                    <span>{review.relative_date}</span>
                  </div>
                </div>
                <Stars rating={review.rating} />
                <details
                  className="review-text"
                  onToggle={(event) => {
                    if (event.currentTarget.open) {
                      track("review_read_more", { source: reviews.source }, { dedupeKey: `review-${index}` });
                    }
                  }}
                >
                  <summary>
                    <span>{review.text}</span>
                    <span className="read-more-label">Read more</span>
                  </summary>
                </details>
                <a className="review-source-link" href={review.google_maps_url} target="_blank" rel="noopener noreferrer">
                  View this review on Google Maps ↗
                </a>
                {reviews.source === "google" && (
                  <span className="google-maps-attribution" translate="no">
                    Google Maps
                  </span>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>
    </ScrollReveal>
  );
}

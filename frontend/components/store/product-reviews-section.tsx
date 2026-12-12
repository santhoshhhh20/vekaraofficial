"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, Star } from "lucide-react";

export type ProductReviewItem = {
  id: string;
  product_id: string;
  reviewer_name: string;
  rating: number;
  title: string | null;
  body: string;
  is_verified_purchase: boolean;
  created_at: string;
};

export type ProductReviewSummaryData = {
  average_rating: number | null;
  total_count: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
};

export function ProductReviewsSection({
  productSlug,
  initialItems,
  initialSummary,
  compact = false,
}: {
  productSlug: string;
  initialItems: ProductReviewItem[];
  initialSummary: ProductReviewSummaryData;
  compact?: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [summary, setSummary] = useState(initialSummary);
  const [composerOpen, setComposerOpen] = useState(false);
  const [reviewerName, setReviewerName] = useState("");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err" | "auth"; text: string } | null>(null);

  async function submitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/products/${productSlug}/reviews`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          reviewer_name: reviewerName,
          rating,
          title: title.trim() || undefined,
          body,
        }),
      });
      const result = (await response.json()) as { ok: boolean; data?: ProductReviewItem; error?: { code?: string; message?: string } };
      if (response.status === 401 || result.error?.code === "UNAUTHORIZED") {
        setFeedback({ kind: "auth", text: "Sign in to submit a verified customer review." });
        return;
      }
      if (!response.ok || !result.ok || !result.data) {
        throw new Error(result.error?.message ?? "Could not save your review.");
      }
      const nextItems = [result.data, ...items];
      setItems(nextItems);
      const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      let sum = 0;
      for (const entry of nextItems) {
        const key = Math.min(5, Math.max(1, entry.rating)) as 1 | 2 | 3 | 4 | 5;
        counts[key] += 1;
        sum += key;
      }
      setSummary({
        average_rating: nextItems.length ? Math.round((sum / nextItems.length) * 10) / 10 : null,
        total_count: nextItems.length,
        distribution: counts,
      });
      setReviewerName("");
      setTitle("");
      setBody("");
      setRating(5);
      setComposerOpen(false);
      setFeedback({ kind: "ok", text: "Thank you — your review is now live." });
    } catch (error) {
      setFeedback({ kind: "err", text: error instanceof Error ? error.message : "Could not save your review." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={compact ? "qv-reviews-block" : "pdp-reviews-section"} aria-label="Product reviews">
      <div className="qv-reviews-head">
        <div>
          <p className="eyebrow">Customer feedback</p>
          <h3>
            {summary.average_rating !== null ? (
              <>
                {summary.average_rating.toFixed(1)} <span className="qv-rating-outof">/ 5</span> ·{" "}
                <span className="qv-rating-count">
                  {summary.total_count} {summary.total_count === 1 ? "review" : "reviews"}
                </span>
              </>
            ) : (
              "Product Reviews"
            )}
          </h3>
        </div>
        <button
          type="button"
          className="cta-pill cta-pill-outline-dark qv-write-review-btn"
          onClick={() => setComposerOpen((open) => !open)}
        >
          {composerOpen ? "Close form" : "Write a review"}
        </button>
      </div>

      {composerOpen && (
        <form className="qv-review-form" onSubmit={(event) => void submitReview(event)}>
          <div className="qv-review-form-row">
            <label>
              <span>Your name *</span>
              <input
                required
                minLength={2}
                maxLength={80}
                placeholder="e.g. Karthik R."
                value={reviewerName}
                onChange={(event) => setReviewerName(event.target.value)}
              />
            </label>
            <div>
              <span className="qv-star-label">Rating</span>
              <div className="qv-star-picker" role="radiogroup" aria-label="Select star rating">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={rating === value}
                    aria-label={`${value} stars`}
                    className={value <= rating ? "is-active" : undefined}
                    onClick={() => setRating(value)}
                  >
                    <Star size={16} fill={value <= rating ? "currentColor" : "none"} />
                  </button>
                ))}
              </div>
            </div>
          </div>
          <label>
            <span>Headline (optional)</span>
            <input
              maxLength={120}
              placeholder="Fit, fabric feel, stitching..."
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label>
            <span>Review *</span>
            <textarea
              required
              minLength={6}
              maxLength={1000}
              rows={3}
              placeholder="Share how this piece fits and feels."
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
          </label>
          <div className="qv-review-form-actions">
            <button type="submit" className="cta-pill cta-pill-dark" disabled={busy}>
              {busy ? "Submitting…" : "Publish review"}
            </button>
          </div>
        </form>
      )}

      {feedback && (
        <p role="status" className={`qv-review-feedback ${feedback.kind === "err" ? "is-error" : ""}`}>
          {feedback.text}{" "}
          {feedback.kind === "auth" && (
            <Link href={`/login?next=${encodeURIComponent(`/products/${productSlug}`)}`} className="underline font-semibold">
              Sign in →
            </Link>
          )}
        </p>
      )}

      {items.length > 0 ? (
        <div className="qv-reviews-list">
          {items.slice(0, compact ? 4 : 12).map((review) => (
            <article key={review.id} className="qv-review-card">
              <div className="qv-review-card-top">
                <div className="qv-review-stars" role="img" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }, (_, idx) => (
                    <Star key={idx} size={13} fill={idx < review.rating ? "currentColor" : "none"} aria-hidden="true" />
                  ))}
                </div>
                <span className="qv-review-date">{new Date(review.created_at).toLocaleDateString("en-IN")}</span>
              </div>
              {review.title && <h4 className="qv-review-title">{review.title}</h4>}
              <p className="qv-review-body">{review.body}</p>
              <div className="qv-review-author">
                <strong>{review.reviewer_name}</strong>
                {review.is_verified_purchase && (
                  <span className="qv-verified-tag">
                    <BadgeCheck size={13} aria-hidden="true" />
                    Verified buyer
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="qv-reviews-empty">No customer reviews yet for this piece. Order and share the first review.</p>
      )}
    </section>
  );
}

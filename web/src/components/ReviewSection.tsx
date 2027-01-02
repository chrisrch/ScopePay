import { useState, type FormEvent } from "react";
import type { ApiError } from "../api/client";
import { reviewProject, type ProjectReview } from "../api/projects";
import Stars from "./Stars";

type ReviewSectionProps = {
  projectId: number;
  viewerRole: "client" | "freelancer";
  reviews: ProjectReview[] | undefined;
  onChanged: () => Promise<void> | void;
};

/**
 * Bidirectional review panel for completed projects: the client rates the
 * freelancer and the freelancer rates the client. Each side reviews once.
 */
export default function ReviewSection({ projectId, viewerRole, reviews, onChanged }: ReviewSectionProps) {
  const list = (reviews ?? []).filter((r) => r.reviewerRole === "client" || r.reviewerRole === "freelancer");
  const myReview = list.find((r) => r.reviewerRole === viewerRole);
  const otherRole: "client" | "freelancer" = viewerRole === "client" ? "freelancer" : "client";
  const otherReview = list.find((r) => r.reviewerRole === otherRole);

  const target = viewerRole === "client" ? "freelancer" : "client";
  const targetLabel = target === "freelancer" ? "freelancer" : "client";

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (rating < 1) {
      setError("Pick a rating from 1 to 5 stars.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await reviewProject(projectId, { rating, comment: comment.trim() });
      setRating(0);
      setComment("");
      await onChanged();
    } catch (err) {
      const apiErr = (err as ApiError).error;
      setError(Object.values(apiErr?.fields ?? {})[0] ?? apiErr?.message ?? "failed to save review");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="block">
      <div className="block-head">
        <div>
          <h2>Reviews</h2>
          <p className="block-sub">
            Both sides can leave one review after the project is complete.
          </p>
        </div>
      </div>

      <div className="review-pair">
        <div className="review-side">
          <h3 className="review-side-title">Your review of the {targetLabel}</h3>
          {myReview ? (
            <div className="review-card">
              <div className="review-card-top">
                <Stars value={myReview.rating} />
              </div>
              {myReview.comment && <p className="review-comment">{myReview.comment}</p>}
            </div>
          ) : (
            <form className="review-form" onSubmit={submit}>
              <div className="field">
                Rating
                <Stars value={rating} size={22} onChange={setRating} />
              </div>
              <label className="field">
                Comment
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder={
                    target === "freelancer"
                      ? "What went well? Anything future clients should know?"
                      : "Clear brief, quick approvals, easy to work with?"
                  }
                />
              </label>
              {error && <p className="alert" role="alert">{error}</p>}
              <div className="form-actions">
                <button className="btn btn-primary" type="submit" disabled={saving}>
                  {saving ? "Posting…" : `Review ${targetLabel}`}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="review-side">
          <h3 className="review-side-title">The {targetLabel === "freelancer" ? "freelancer" : "client"}'s review of you</h3>
          {otherReview ? (
            <div className="review-card">
              <div className="review-card-top">
                <Stars value={otherReview.rating} />
              </div>
              {otherReview.comment && <p className="review-comment">{otherReview.comment}</p>}
            </div>
          ) : (
            <p className="block-meta">
              No review from the {viewerRole === "client" ? "freelancer" : "client"} yet.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

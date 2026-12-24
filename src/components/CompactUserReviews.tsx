import React, { useState } from 'react';
import { Loader2, LogIn, Send, Star, Trash2 } from 'lucide-react';
import type { UserRestaurantReview } from '../types';

interface CompactUserReviewsProps {
  restaurantKey: string;
  restaurantName: string;
  reviews: UserRestaurantReview[];
  currentUserUid?: string;
  onRequestSignIn: () => Promise<boolean>;
  onAddReview: (payload: {
    restaurantKey: string;
    restaurantName: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
}

function formatShortDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}

export function CompactUserReviews({
  restaurantKey,
  restaurantName,
  reviews,
  currentUserUid,
  onRequestSignIn,
  onAddReview,
  onDeleteReview,
}: CompactUserReviewsProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = comment.trim();
    if (!trimmed) return;
    setError(null);
    setSubmitting(true);
    try {
      await onAddReview({
        restaurantKey,
        restaurantName,
        rating,
        comment: trimmed,
      });
      setComment('');
      setRating(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : '送出評論失敗，請稍後再試。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (reviewId: string) => {
    setError(null);
    setDeletingId(reviewId);
    try {
      await onDeleteReview(reviewId);
    } catch (err) {
      setError(err instanceof Error ? err.message : '刪除評論失敗。');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="compact-reviews-indent" aria-label={`${restaurantName} 站內評論`}>
      {reviews.length > 0 ? (
        <ul className="compact-reviews-list">
          {reviews.map((rev) => {
            const isOwn = Boolean(currentUserUid && rev.ownerId === currentUserUid);
            return (
              <li key={rev.id} className="compact-review-item">
                <div className="compact-review-meta">
                  <div className="compact-review-author">
                    {rev.authorPhotoUrl && (
                      <img
                        src={rev.authorPhotoUrl}
                        alt=""
                        className="compact-review-avatar"
                        referrerPolicy="no-referrer"
                      />
                    )}
                    <span className="compact-review-name">{rev.authorName}</span>
                    <span className="compact-review-stars" aria-label={`${rev.rating} 顆星`}>
                      <Star size={11} fill="#C58B2A" stroke="#C58B2A" />
                      {rev.rating}
                    </span>
                    <span className="compact-review-date">{formatShortDate(rev.createdAt)}</span>
                  </div>
                  {isOwn && (
                    <button
                      type="button"
                      className="compact-review-del-btn"
                      title="刪除我的評論"
                      aria-label="刪除我的評論"
                      disabled={deletingId === rev.id}
                      onClick={() => handleDelete(rev.id)}
                    >
                      {deletingId === rev.id ? (
                        <Loader2 size={11} className="spin" />
                      ) : (
                        <Trash2 size={11} />
                      )}
                    </button>
                  )}
                </div>
                <p className="compact-review-body">{rev.comment}</p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="compact-reviews-empty">尚無站內食客評論，歡迎搶先分享心得。</p>
      )}

      {error && <p className="compact-review-error">{error}</p>}

      {currentUserUid ? (
        <form className="compact-review-form" onSubmit={handleSubmit}>
          <div className="compact-star-picker" role="group" aria-label="評分星等">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={`compact-star-btn ${n <= rating ? 'active' : ''}`}
                aria-label={`${n} 顆星`}
                onClick={() => setRating(n)}
              >
                <Star
                  size={13}
                  fill={n <= rating ? '#C58B2A' : 'none'}
                  stroke={n <= rating ? '#C58B2A' : '#8c8074'}
                />
              </button>
            ))}
          </div>
          <input
            type="text"
            className="compact-review-input"
            placeholder="寫一句真實用餐心得…"
            maxLength={400}
            value={comment}
            disabled={submitting}
            onChange={(e) => setComment(e.target.value)}
          />
          <button
            type="submit"
            className="compact-review-submit"
            disabled={submitting || !comment.trim()}
            aria-label="送出評論"
          >
            {submitting ? <Loader2 size={12} className="spin" /> : <Send size={12} />}
            <span>送出</span>
          </button>
        </form>
      ) : (
        <button
          type="button"
          className="compact-review-signin-btn"
          onClick={() => {
            void onRequestSignIn();
          }}
        >
          <LogIn size={12} />
          Google 登入後發表評論
        </button>
      )}
    </div>
  );
}

import { useState, useEffect, useMemo } from 'react';
import {
  Star,
  Quote,
  Send,
  Loader2,
  CheckCircle,
  AlertCircle,
  MessageSquareHeart,
  Pause,
  Play,
  X
} from 'lucide-react';
import { parseApiResponse } from '../utils/parseApiResponse';

const OCCASION_OPTIONS = [
  'Bridal Mehandi',
  '5-Person Combo',
  'Arabic Mehandi',
  'Engagement & Party',
  'Festival / Other'
];

const RATING_LABELS = {
  1: 'Needs Improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Absolutely Loved It!'
};

const getInitials = (name) => {
  const parts = String(name || 'M')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatDate = (dateVal) => {
  if (!dateVal) return 'Recently';
  try {
    return new Date(dateVal).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return 'Recently';
  }
};

const Reviews = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [starFilter, setStarFilter] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedReview, setSelectedReview] = useState(null);

  // Public Review Form State
  const [name, setName] = useState('');
  const [occasion, setOccasion] = useState(OCCASION_OPTIONS[0]);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    let active = true;
    const loadReviews = async () => {
      try {
        const res = await fetch('/api/reviews');
        const data = await parseApiResponse(res);
        if (active && Array.isArray(data)) {
          setReviews(data);
        }
      } catch (err) {
        console.error('Error fetching reviews:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadReviews();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedReview) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedReview(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedReview]);

  const stats = useMemo(() => {
    if (reviews.length === 0) {
      return { average: '5.0', count: 0 };
    }
    const sum = reviews.reduce((acc, r) => acc + Math.min(5, Math.max(1, Number(r.rating) || 5)), 0);
    return {
      average: (sum / reviews.length).toFixed(1),
      count: reviews.length
    };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    if (starFilter === 0) return reviews;
    return reviews.filter((r) => Math.round(Number(r.rating) || 5) === starFilter);
  }, [reviews, starFilter]);

  // Repeat cycles smoothly so the half-track always exceeds viewport width for a seamless circular loop
  const halfTrackReviews = useMemo(() => {
    if (filteredReviews.length === 0) return [];
    const repeatCount = Math.max(1, Math.ceil(6 / filteredReviews.length));
    const list = [];
    for (let i = 0; i < repeatCount; i += 1) {
      list.push(...filteredReviews);
    }
    return list;
  }, [filteredReviews]);

  const marqueeDurationSec = Math.max(28, halfTrackReviews.length * 8);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });

    const cleanName = name.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2) {
      setFeedback({ type: 'error', text: 'Please enter your name (at least 2 characters).' });
      return;
    }
    if (cleanMessage.length < 5) {
      setFeedback({ type: 'error', text: 'Please write at least 5 characters in your review.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          occasion,
          rating,
          message: cleanMessage
        })
      });

      const data = await parseApiResponse(res);
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Could not submit your review.' });
        return;
      }

      const savedReview = data.review || {
        _id: `local-${Date.now()}`,
        name: cleanName,
        occasion,
        rating,
        message: cleanMessage,
        createdAt: new Date().toISOString()
      };

      setReviews((prev) => [savedReview, ...prev]);
      setName('');
      setOccasion(OCCASION_OPTIONS[0]);
      setRating(5);
      setMessage('');
      setStarFilter(0);
      setIsPaused(false);
      setFeedback({
        type: 'success',
        text: 'Thank you! Your review is now live in the showcase above.'
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'Network error while submitting review. Please try again.'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const activeStarValue = hoverRating || rating;

  const renderReviewCard = (review, keyPrefix, index) => {
    const reviewStars = Math.min(5, Math.max(1, Number(review.rating) || 5));
    return (
      <article
        key={`${keyPrefix}-${review._id || review.name}-${index}`}
        className="review-marquee-card"
        onClick={() => setSelectedReview(review)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelectedReview(review);
          }
        }}
      >
        <div className="review-card-head">
          <div className="flex items-center gap-2">
            <div className="review-avatar">{getInitials(review.name)}</div>
            <div>
              <h4 className="review-author-name">{review.name}</h4>
              <div className="review-meta-line">
                {review.occasion || 'Bridal Mehandi'} • {formatDate(review.createdAt)}
              </div>
            </div>
          </div>
          <Quote size={18} color="#C89B3C" style={{ opacity: 0.75, flexShrink: 0 }} />
        </div>

        <div className="flex items-center gap-1 mb-2">
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              size={15}
              fill={star <= reviewStars ? '#C89B3C' : 'none'}
              color="#C89B3C"
            />
          ))}
        </div>

        <p className="review-marquee-text">{review.message}</p>
        <span className="review-read-hint">Click to read full review</span>
      </article>
    );
  };

  return (
    <section id="reviews" className="section-padding reviews-section">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">Client Love</span>
          <h2 className="section-title">Client Reviews &amp; Experiences</h2>
          <p className="section-subtitle">
            Watch real client reviews glide smoothly below — anyone can share their Mehandi
            experience and join our live review showcase.
          </p>
          <div className="gold-divider" />
        </div>

        {/* Summary, Star Filters & Circular Motion Controls */}
        <div className="reviews-summary-bar">
          <div className="reviews-score-box">
            <span className="reviews-score-num">{stats.count > 0 ? stats.average : 'New'}</span>
            <div>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={16}
                    fill={
                      stats.count === 0 || star <= Math.round(Number(stats.average))
                        ? '#C89B3C'
                        : 'none'
                    }
                    color="#C89B3C"
                  />
                ))}
              </div>
              <div className="reviews-score-meta">
                {stats.count > 0
                  ? `Based on ${stats.count} ${stats.count === 1 ? 'review' : 'reviews'}`
                  : 'Be the first to rate us'}
              </div>
            </div>
          </div>

          {reviews.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="gallery-filter-pills"
                role="tablist"
                aria-label="Filter reviews by stars"
              >
                <button
                  type="button"
                  className={`gallery-filter-btn ${starFilter === 0 ? 'active' : ''}`}
                  onClick={() => setStarFilter(0)}
                >
                  All ({reviews.length})
                </button>
                {[5, 4, 3].map((stars) => (
                  <button
                    key={stars}
                    type="button"
                    className={`gallery-filter-btn ${starFilter === stars ? 'active' : ''}`}
                    onClick={() => setStarFilter(stars)}
                  >
                    {stars}★
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="review-motion-btn"
                onClick={() => setIsPaused((prev) => !prev)}
                aria-label={isPaused ? 'Resume review rotation' : 'Pause review rotation'}
              >
                {isPaused ? <Play size={14} /> : <Pause size={14} />}
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Circular Slow-Moving Reviews Marquee Showcase */}
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="animate-spin text-primary" size={38} />
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="reviews-empty-card">
            <Quote size={34} color="#C89B3C" style={{ margin: '0 auto 12px' }} />
            <h4 className="font-serif" style={{ fontSize: '1.35rem', marginBottom: '8px' }}>
              {starFilter > 0 ? `No ${starFilter}-Star Reviews Yet` : 'No Reviews Yet'}
            </h4>
            <p style={{ color: 'var(--text-light)', maxWidth: '420px', margin: '0 auto' }}>
              {starFilter > 0
                ? 'Switch back to All reviews or add your own review below.'
                : 'Be the first client to submit a review below — it will appear right here in the circular showcase!'}
            </p>
            {starFilter > 0 && (
              <button
                type="button"
                className="btn btn-outline btn-sm mt-4"
                onClick={() => setStarFilter(0)}
              >
                Show All Reviews
              </button>
            )}
          </div>
        ) : (
          <div className="reviews-marquee-shell">
            <div className="reviews-marquee-viewport">
              <div
                className={`reviews-marquee-track ${isPaused || selectedReview ? 'paused' : ''}`}
                style={{ animationDuration: `${marqueeDurationSec}s` }}
              >
                <div className="reviews-marquee-group">
                  {halfTrackReviews.map((review, idx) => renderReviewCard(review, 'a', idx))}
                </div>
                <div className="reviews-marquee-group" aria-hidden="true">
                  {halfTrackReviews.map((review, idx) => renderReviewCard(review, 'b', idx))}
                </div>
              </div>
            </div>
            <p className="reviews-marquee-caption">
              Hover or tap any review card to pause and read in full
            </p>
          </div>
        )}

        {/* Open Public Review Submission Card */}
        <div className="review-form-card review-form-centered">
          <div className="flex items-center gap-2 mb-2">
            <MessageSquareHeart size={21} color="#7A3B1E" />
            <h3 className="font-serif" style={{ fontSize: '1.55rem', color: 'var(--text-dark)' }}>
              Write a Review
            </h3>
          </div>
          <p style={{ color: 'var(--text-light)', fontSize: '0.92rem', marginBottom: '20px' }}>
            Anyone who experienced Mohit Mehandi can share feedback here — it publishes straight to
            the moving showcase above.
          </p>

          {feedback.text && (
            <div
              className={`review-feedback-alert ${feedback.type === 'success' ? 'success' : 'error'}`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle size={18} style={{ flexShrink: 0 }} />
              ) : (
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Your Rating</label>
              <div className="review-star-picker" onMouseLeave={() => setHoverRating(0)}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className="review-star-btn"
                    onMouseEnter={() => setHoverRating(star)}
                    onClick={() => setRating(star)}
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      size={26}
                      fill={star <= activeStarValue ? '#C89B3C' : 'none'}
                      color={star <= activeStarValue ? '#C89B3C' : '#C8B9AE'}
                    />
                  </button>
                ))}
                <span className="review-rating-label">
                  {activeStarValue}/5 • {RATING_LABELS[activeStarValue]}
                </span>
              </div>
            </div>

            <div className="contact-form-row">
              <div className="form-group">
                <label htmlFor="review-name">Your Name</label>
                <input
                  id="review-name"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Priya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="review-occasion">Service / Occasion</label>
                <select
                  id="review-occasion"
                  className="form-input"
                  value={occasion}
                  onChange={(e) => setOccasion(e.target.value)}
                >
                  {OCCASION_OPTIONS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <div className="flex justify-between items-center">
                <label htmlFor="review-message">Your Review</label>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-light)' }}>
                  {message.length}/500
                </span>
              </div>
              <textarea
                id="review-message"
                rows="3"
                className="form-input"
                placeholder="How was the design, stain color, and overall experience?"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={500}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" size={18} /> Publishing Review...
                </>
              ) : (
                <>
                  <Send size={17} /> Publish Review
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Full Review Lightbox Modal */}
      {selectedReview && (
        <div
          onClick={() => setSelectedReview(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(14, 10, 8, 0.72)',
            backdropFilter: 'blur(6px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="review-modal-card"
          >
            <button
              type="button"
              onClick={() => setSelectedReview(null)}
              aria-label="Close review"
              className="review-modal-close"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="review-avatar" style={{ width: '50px', height: '50px', fontSize: '1rem' }}>
                {getInitials(selectedReview.name)}
              </div>
              <div>
                <h4 className="review-author-name" style={{ fontSize: '1.15rem' }}>
                  {selectedReview.name}
                </h4>
                <div className="review-meta-line">
                  {selectedReview.occasion || 'Bridal Mehandi'} •{' '}
                  {formatDate(selectedReview.createdAt)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 mb-4">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  size={18}
                  fill={
                    star <= Math.min(5, Math.max(1, Number(selectedReview.rating) || 5))
                      ? '#C89B3C'
                      : 'none'
                  }
                  color="#C89B3C"
                />
              ))}
            </div>

            <p style={{ color: 'var(--text-dark)', lineHeight: '1.8', fontSize: '1rem' }}>
              &ldquo;{selectedReview.message}&rdquo;
            </p>
          </div>
        </div>
      )}
    </section>
  );
};

export default Reviews;

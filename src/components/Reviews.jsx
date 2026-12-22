import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Star,
  Quote,
  Send,
  Loader2,
  CheckCircle,
  AlertCircle,
  MessageSquareHeart
} from 'lucide-react';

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
  const [showAll, setShowAll] = useState(false);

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
        const data = await res.json();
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

  const visibleReviews = showAll ? filteredReviews : filteredReviews.slice(0, 6);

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

      const data = await res.json();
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
      setFeedback({ type: 'success', text: 'Thank you! Your review has been published.' });
    } catch {
      setFeedback({ type: 'error', text: 'Network error while submitting review. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const activeStarValue = hoverRating || rating;

  return (
    <section id="reviews" className="section-padding reviews-section">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">Client Love</span>
          <h2 className="section-title">Client Reviews &amp; Experiences</h2>
          <p className="section-subtitle">
            Read real words from our brides and families — anyone who booked with us can share their
            honest Mehandi review right here.
          </p>
          <div className="gold-divider" />
        </div>

        {/* Summary & Filter Bar */}
        <div className="reviews-summary-bar">
          <div className="reviews-score-box">
            <span className="reviews-score-num">{stats.count > 0 ? stats.average : 'New'}</span>
            <div>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={16}
                    fill={stats.count === 0 || star <= Math.round(Number(stats.average)) ? '#C89B3C' : 'none'}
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
            <div className="gallery-filter-pills" role="tablist" aria-label="Filter reviews by stars">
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
          )}
        </div>

        <div className="reviews-layout">
          {/* Left Column: Open Public Review Submission Form */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="review-form-card"
          >
            <div className="flex items-center gap-2 mb-2">
              <MessageSquareHeart size={20} color="#7A3B1E" />
              <h3 className="font-serif" style={{ fontSize: '1.45rem', color: 'var(--text-dark)' }}>
                Write a Review
              </h3>
            </div>
            <p style={{ color: 'var(--text-light)', fontSize: '0.9rem', marginBottom: '20px' }}>
              Share your experience with our Mehandi stain, design detailing, and service.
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
                <div
                  className="review-star-picker"
                  onMouseLeave={() => setHoverRating(0)}
                >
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

              <div className="form-group">
                <div className="flex justify-between items-center">
                  <label htmlFor="review-message">Your Review</label>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-light)' }}>
                    {message.length}/500
                  </span>
                </div>
                <textarea
                  id="review-message"
                  rows="4"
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
          </motion.div>

          {/* Right Column: Live Reviews Wall */}
          <div>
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
                <p style={{ color: 'var(--text-light)', maxWidth: '400px', margin: '0 auto' }}>
                  {starFilter > 0
                    ? 'Try switching back to All reviews or write a new review on the left.'
                    : 'Be the first client to share your Mehandi experience using the form!'}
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
              <>
                <div className="reviews-list-grid">
                  {visibleReviews.map((review, index) => {
                    const reviewStars = Math.min(5, Math.max(1, Number(review.rating) || 5));
                    return (
                      <motion.article
                        key={review._id || `${review.name}-${index}`}
                        initial={{ opacity: 0, y: 16 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: Math.min(index * 0.05, 0.25) }}
                        viewport={{ once: true }}
                        className="review-card"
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
                          <Quote size={18} color="#C89B3C" style={{ opacity: 0.7, flexShrink: 0 }} />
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

                        <p className="review-message-text">{review.message}</p>
                      </motion.article>
                    );
                  })}
                </div>

                {filteredReviews.length > 6 && (
                  <div className="text-center mt-6">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setShowAll((prev) => !prev)}
                    >
                      {showAll
                        ? 'Show Fewer Reviews'
                        : `View All ${filteredReviews.length} Reviews`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Reviews;

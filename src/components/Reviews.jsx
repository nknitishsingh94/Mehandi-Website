import { useState, useEffect, useMemo, useRef } from 'react';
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
  X,
  ShieldCheck,
  Lock,
  BadgeCheck,
  CalendarCheck
} from 'lucide-react';
import { parseApiResponse } from '../utils/parseApiResponse';
import reviewRules from '../../api/reviewRules.cjs';

const { ALLOWED_OCCASIONS, validateReviewFields } = reviewRules;
const LIVE_POLL_INTERVAL_MS = 8000;
const BROADCAST_CHANNEL_NAME = 'mohit_mehandi_reviews';
const DRAFT_STORAGE_KEY = 'mohitVerifiedBookingDraft';

const RATING_LABELS = {
  1: 'Needs Improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Absolutely Loved It!'
};

const readStoredDraft = () => {
  try {
    const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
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

const getReviewKey = (r) => r?._id || `${r?.name || ''}::${r?.message || ''}`;

const Reviews = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [starFilter, setStarFilter] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedReview, setSelectedReview] = useState(null);
  const [newLiveNotice, setNewLiveNotice] = useState(false);

  // Booking Verification Gate State (Booked Clients Only, 1 Review Per Booking)
  const [bookingCode, setBookingCode] = useState(() => readStoredDraft()?.bookingCode || '');
  const [bookingPhone, setBookingPhone] = useState(() => readStoredDraft()?.phone || '');
  const [verifyingBooking, setVerifyingBooking] = useState(false);
  const [verifiedBooking, setVerifiedBooking] = useState(null);

  // Verified Review Form State
  const [name, setName] = useState('');
  const [occasion, setOccasion] = useState(ALLOWED_OCCASIONS[0]);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot field for bots
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const knownKeysRef = useRef(new Set());
  const noticeTimerRef = useRef(null);

  // Listen when user completes a booking on AdvanceBooking section
  useEffect(() => {
    const onBookingCreated = (event) => {
      const draft = event?.detail;
      if (!draft?.bookingCode) return;
      setBookingCode(draft.bookingCode);
      setBookingPhone(draft.phone || '');
      setVerifiedBooking(null);
      setFeedback({ type: '', text: '' });
    };
    window.addEventListener('mohit:booking-created', onBookingCreated);
    return () => window.removeEventListener('mohit:booking-created', onBookingCreated);
  }, []);

  // Initial load + visibility-aware real-time polling + cross-tab instant sync
  useEffect(() => {
    let active = true;

    const triggerLiveNotice = () => {
      if (!active) return;
      setNewLiveNotice(true);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = setTimeout(() => {
        if (active) setNewLiveNotice(false);
      }, 4000);
    };

    const syncReviews = async ({ notifyOnNew = false } = {}) => {
      try {
        const res = await fetch('/api/reviews', { cache: 'no-store' });
        const data = await parseApiResponse(res);
        if (!active || !Array.isArray(data)) return;

        const nextKeys = new Set(data.map(getReviewKey));
        if (notifyOnNew && knownKeysRef.current.size > 0) {
          const hasNew = data.some((item) => !knownKeysRef.current.has(getReviewKey(item)));
          if (hasNew) triggerLiveNotice();
        }
        knownKeysRef.current = nextKeys;
        setReviews(data);
      } catch (err) {
        console.error('Error syncing reviews:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    syncReviews({ notifyOnNew: false });

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncReviews({ notifyOnNew: true });
      }
    }, LIVE_POLL_INTERVAL_MS);

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        syncReviews({ notifyOnNew: true });
      }
    };

    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        channel.onmessage = (event) => {
          const incoming = event?.data?.review;
          if (!active || !incoming) return;
          const key = getReviewKey(incoming);
          if (!knownKeysRef.current.has(key)) {
            knownKeysRef.current.add(key);
            setReviews((prev) => [incoming, ...prev]);
            triggerLiveNotice();
          }
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      active = false;
      clearInterval(intervalId);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      if (channel) channel.close();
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

  const handleVerifyBooking = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });

    const cleanCode = bookingCode.trim().toUpperCase();
    const cleanPhone = bookingPhone.trim();

    if (!/^MM-\d{4}-\d{4}$/.test(cleanCode)) {
      setFeedback({ type: 'error', text: 'Please enter a valid Booking ID (e.g. MM-2026-1234).' });
      return;
    }
    if (cleanPhone.replace(/[^0-9]/g, '').length < 7) {
      setFeedback({
        type: 'error',
        text: 'Please enter the mobile number you used during booking.'
      });
      return;
    }

    setVerifyingBooking(true);
    try {
      const res = await fetch('/api/reviews/verify-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingCode: cleanCode,
          phone: cleanPhone
        })
      });

      const data = await parseApiResponse(res);
      if (!res.ok || !data.verified) {
        setFeedback({
          type: 'error',
          text: data.error || 'Booking verification failed. Only booked clients can review.'
        });
        return;
      }

      setVerifiedBooking({
        bookingCode: data.bookingCode,
        phone: cleanPhone,
        customerName: data.customerName,
        packageName: data.packageName,
        occasion: data.occasion || ALLOWED_OCCASIONS[0],
        eventDate: data.eventDate
      });
      setName(data.customerName || '');
      setOccasion(
        ALLOWED_OCCASIONS.includes(data.occasion) ? data.occasion : ALLOWED_OCCASIONS[0]
      );
      setFeedback({ type: '', text: '' });
    } catch {
      setFeedback({
        type: 'error',
        text: 'Network error while verifying booking. Please try again.'
      });
    } finally {
      setVerifyingBooking(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!verifiedBooking) return;
    setFeedback({ type: '', text: '' });

    const validation = validateReviewFields({
      name,
      occasion,
      rating,
      message,
      website
    });

    if (validation.error) {
      setFeedback({ type: 'error', text: validation.error });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingCode: verifiedBooking.bookingCode,
          phone: verifiedBooking.phone,
          name: validation.name,
          occasion: validation.occasion,
          rating: validation.rating,
          message: validation.message,
          website
        })
      });

      const data = await parseApiResponse(res);
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Could not submit your review.' });
        return;
      }

      const savedReview = data.review || {
        _id: `local-${Date.now()}`,
        name: validation.name,
        occasion: validation.occasion,
        rating: validation.rating,
        message: validation.message,
        verifiedBooking: true,
        createdAt: new Date().toISOString()
      };

      knownKeysRef.current.add(getReviewKey(savedReview));
      setReviews((prev) => [savedReview, ...prev]);

      if (typeof BroadcastChannel !== 'undefined') {
        try {
          const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
          ch.postMessage({ review: savedReview });
          ch.close();
        } catch {
          // Ignore BroadcastChannel errors
        }
      }

      try {
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore sessionStorage errors
      }

      setVerifiedBooking(null);
      setBookingCode('');
      setBookingPhone('');
      setName('');
      setOccasion(ALLOWED_OCCASIONS[0]);
      setRating(5);
      setMessage('');
      setWebsite('');
      setStarFilter(0);
      setIsPaused(false);
      setFeedback({
        type: 'success',
        text: 'Thank you! Your verified review is now live (1 review allowed per booking).'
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

        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                size={15}
                fill={star <= reviewStars ? '#C89B3C' : 'none'}
                color="#C89B3C"
              />
            ))}
          </div>
          <span className="review-verified-tag">
            <BadgeCheck size={13} /> Verified Booking
          </span>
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
          <span className="section-eyebrow">Verified Client Love</span>
          <h2 className="section-title">Client Reviews &amp; Experiences</h2>
          <p className="section-subtitle">
            Real-time reviews exclusively from verified booked clients — ensuring 100% genuine
            feedback with strictly one review per booking.
          </p>
          <div className="gold-divider" />
        </div>

        {/* Summary, Live Status, Star Filters & Circular Motion Controls */}
        <div className="reviews-summary-bar">
          <div className="reviews-score-box">
            <span className="reviews-score-num">{stats.count > 0 ? stats.average : 'New'}</span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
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
                <span className="reviews-live-pill">
                  <span className="reviews-live-dot" /> Live
                </span>
                {newLiveNotice && <span className="reviews-new-toast">New review added!</span>}
              </div>
              <div className="reviews-score-meta">
                {stats.count > 0
                  ? `Based on ${stats.count} verified ${stats.count === 1 ? 'review' : 'reviews'} • Auto-updating`
                  : 'Verified client reviews appear here in real time'}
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
              {starFilter > 0 ? `No ${starFilter}-Star Reviews Yet` : 'No Verified Reviews Yet'}
            </h4>
            <p style={{ color: 'var(--text-light)', maxWidth: '430px', margin: '0 auto' }}>
              {starFilter > 0
                ? 'Switch back to All reviews or verify your booking below to post a review.'
                : 'Clients who complete a booking can verify their Booking ID below to publish their review live!'}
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

        {/* Booking-Locked Review Submission Card */}
        <div className="review-form-card review-form-centered">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
            <div className="flex items-center gap-2">
              <MessageSquareHeart size={21} color="#7A3B1E" />
              <h3 className="font-serif" style={{ fontSize: '1.55rem', color: 'var(--text-dark)' }}>
                Write a Verified Review
              </h3>
            </div>
            <span className="review-shield-note">
              <ShieldCheck size={14} /> Booked Clients Only • 1 Review / Booking
            </span>
          </div>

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

          {!verifiedBooking ? (
            <>
              <p style={{ color: 'var(--text-light)', fontSize: '0.92rem', marginBottom: '20px' }}>
                Only clients who have booked with Mohit Mehandi can submit a review. Verify your{' '}
                <strong>Booking ID</strong> and <strong>registered mobile number</strong> below
                (strictly 1 review per booking).
              </p>

              <form onSubmit={handleVerifyBooking}>
                <div className="contact-form-row">
                  <div className="form-group">
                    <label htmlFor="verify-booking-id">Booking ID</label>
                    <input
                      id="verify-booking-id"
                      type="text"
                      className="form-input"
                      placeholder="e.g. MM-2026-1234"
                      value={bookingCode}
                      onChange={(e) => setBookingCode(e.target.value.toUpperCase())}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="verify-booking-phone">Registered Mobile Number</label>
                    <input
                      id="verify-booking-phone"
                      type="tel"
                      className="form-input"
                      placeholder="Mobile number used for booking"
                      value={bookingPhone}
                      onChange={(e) => setBookingPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={verifyingBooking}
                  >
                    {verifyingBooking ? (
                      <>
                        <Loader2 className="animate-spin" size={17} /> Verifying Booking...
                      </>
                    ) : (
                      <>
                        <Lock size={16} /> Verify Booking to Write Review
                      </>
                    )}
                  </button>

                  <a
                    href="#advance-booking"
                    style={{
                      fontSize: '0.88rem',
                      fontWeight: 600,
                      color: 'var(--primary)',
                      textDecoration: 'underline'
                    }}
                  >
                    Haven&apos;t booked yet? Book Bridal (₹1k) or Combo (₹2k) &rarr;
                  </a>
                </div>
              </form>
            </>
          ) : (
            <>
              <div className="review-verified-banner">
                <div className="flex items-center gap-2">
                  <CalendarCheck size={19} color="#166534" />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#166534' }}>
                      Verified Booking: {verifiedBooking.bookingCode}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#15803d' }}>
                      {verifiedBooking.customerName} • {verifiedBooking.packageName} • Event:{' '}
                      {verifiedBooking.eventDate}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="review-change-booking-btn"
                  onClick={() => {
                    setVerifiedBooking(null);
                    setFeedback({ type: '', text: '' });
                  }}
                >
                  Change Booking
                </button>
              </div>

              <form onSubmit={handleSubmit}>
                {/* Honeypot input hidden from real users */}
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="review-honeypot"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />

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
                      minLength={2}
                      maxLength={50}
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
                      {ALLOWED_OCCASIONS.map((item) => (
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
                      {message.length}/400
                    </span>
                  </div>
                  <textarea
                    id="review-message"
                    rows="3"
                    className="form-input"
                    placeholder="Write at least 10 characters about the design, stain color, and experience..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    minLength={10}
                    maxLength={400}
                    required
                  />
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-light)', marginTop: '6px' }}>
                    One verified review per booking — links, phone numbers &amp; abusive language
                    are blocked.
                  </div>
                </div>

                <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="animate-spin" size={18} /> Publishing Verified Review...
                    </>
                  ) : (
                    <>
                      <Send size={17} /> Publish Verified Review
                    </>
                  )}
                </button>
              </form>
            </>
          )}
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
          <div onClick={(e) => e.stopPropagation()} className="review-modal-card">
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

            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-1">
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
              <span className="review-verified-tag">
                <BadgeCheck size={14} /> Verified Booking
              </span>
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

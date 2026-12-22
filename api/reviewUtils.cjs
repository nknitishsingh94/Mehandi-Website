const crypto = require('crypto');
const {
  ALLOWED_OCCASIONS,
  validateReviewFields,
  normalizeWhitespace
} = require('./reviewRules.cjs');

const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_VERIFY_ATTEMPTS_PER_WINDOW = 10;
const MAX_REVIEWS_PER_WINDOW = 3;
const DUPLICATE_TTL_MS = 24 * 60 * 60 * 1000;

const BOOKING_CODE_RE = /^MM-\d{4}-\d{4}$/;

const ipVerifyAttempts = new Map();
const ipSubmissions = new Map();
const recentFingerprints = new Map();

const getClientIp = (req) => {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
};

const normalizeBookingCode = (code) =>
  typeof code === 'string' ? code.trim().toUpperCase() : '';

const normalizeDigits = (val) => String(val || '').replace(/[^0-9]/g, '');

const phonesMatch = (booking, providedPhone) => {
  const inputDigits = normalizeDigits(providedPhone);
  if (inputDigits.length < 7) return false;

  const storedRawDigits = normalizeDigits(booking?.phone);
  const storedFullDigits = normalizeDigits(`${booking?.countryCode || ''}${booking?.phone || ''}`);

  if (inputDigits.length >= 10 && storedRawDigits.length >= 10) {
    return inputDigits.slice(-10) === storedRawDigits.slice(-10);
  }
  return inputDigits === storedRawDigits || inputDigits === storedFullDigits;
};

const validateBookingVerificationInput = (body = {}) => {
  const bookingCode = normalizeBookingCode(body.bookingCode);
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';

  if (!BOOKING_CODE_RE.test(bookingCode)) {
    return { error: 'Please enter a valid Booking ID (e.g. MM-2026-1234).' };
  }
  if (normalizeDigits(phone).length < 7) {
    return { error: 'Please enter the mobile number used during your booking.' };
  }

  return { bookingCode, phone };
};

const createReviewFingerprint = (name, message) => {
  const normalized = `${normalizeWhitespace(name).toLowerCase()}::${normalizeWhitespace(
    message
  ).toLowerCase()}`;
  return crypto.createHash('sha256').update(normalized).digest('hex');
};

const checkWindowLimit = (store, req, maxCount, waitMessage) => {
  const now = Date.now();
  const ip = getClientIp(req);
  const existing = (store.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (existing.length >= maxCount) {
    return { allowed: false, error: waitMessage };
  }
  return { allowed: true, ip };
};

const recordWindowAttempt = (store, ip) => {
  const now = Date.now();
  const existing = (store.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  existing.push(now);
  store.set(ip, existing);
};

const checkReviewRateLimit = (req) =>
  checkWindowLimit(
    ipSubmissions,
    req,
    MAX_REVIEWS_PER_WINDOW,
    'Too many reviews submitted from this device. Please wait a few minutes.'
  );

const recordReviewSubmission = (ip, fingerprint) => {
  recordWindowAttempt(ipSubmissions, ip);
  const now = Date.now();
  for (const [fp, ts] of recentFingerprints.entries()) {
    if (now - ts > DUPLICATE_TTL_MS) recentFingerprints.delete(fp);
  }
  recentFingerprints.set(fingerprint, now);
};

const isRecentDuplicateFingerprint = (fingerprint) => {
  const ts = recentFingerprints.get(fingerprint);
  if (!ts) return false;
  if (Date.now() - ts > DUPLICATE_TTL_MS) {
    recentFingerprints.delete(fingerprint);
    return false;
  }
  return true;
};

const validateReviewPayload = (body = {}) => {
  const bookingCheck = validateBookingVerificationInput(body);
  if (bookingCheck.error) return bookingCheck;

  const fieldCheck = validateReviewFields(body);
  if (fieldCheck.error) return fieldCheck;

  return {
    ...fieldCheck,
    bookingCode: bookingCheck.bookingCode,
    phone: bookingCheck.phone
  };
};

const mapPackageToOccasion = (packageId) =>
  packageId === 'combo-2k' ? '5-Person Combo' : 'Bridal Mehandi';

const verifyBookingForReview = async ({ req, res, connectDB, AdvanceBooking, Review }) => {
  const verifyRate = checkWindowLimit(
    ipVerifyAttempts,
    req,
    MAX_VERIFY_ATTEMPTS_PER_WINDOW,
    'Too many verification attempts. Please wait a few minutes.'
  );
  if (!verifyRate.allowed) {
    return res.status(429).json({ error: verifyRate.error });
  }

  const input = validateBookingVerificationInput(req.body || {});
  if (input.error) {
    return res.status(400).json({ error: input.error });
  }

  const db = await connectDB();
  if (!db.connected) {
    return res.status(503).json({ error: db.error || 'Database not configured' });
  }

  try {
    const booking = await AdvanceBooking.findOne({ bookingCode: input.bookingCode }).lean();
    if (!booking || !phonesMatch(booking, input.phone)) {
      recordWindowAttempt(ipVerifyAttempts, verifyRate.ip);
      return res.status(404).json({
        error: 'Booking not found or mobile number does not match. Only booked clients can leave a review.'
      });
    }

    const existingReview = await Review.findOne({ bookingCode: input.bookingCode }).lean();
    if (booking.hasReviewed || existingReview) {
      return res.status(409).json({
        error: 'A review has already been submitted for this booking (only 1 review allowed per booking).'
      });
    }

    return res.json({
      verified: true,
      bookingCode: booking.bookingCode,
      customerName: booking.customerName,
      packageName: booking.packageName,
      occasion: mapPackageToOccasion(booking.packageId),
      eventDate: booking.eventDate
    });
  } catch (err) {
    console.error('Booking Verify Error:', err.message);
    return res.status(500).json({ error: 'Could not verify booking right now.' });
  }
};

const submitVerifiedReview = async ({ req, res, connectDB, AdvanceBooking, Review, Stat }) => {
  const rateCheck = checkReviewRateLimit(req);
  if (!rateCheck.allowed) {
    return res.status(429).json({ error: rateCheck.error });
  }

  const validated = validateReviewPayload(req.body || {});
  if (validated.error) {
    return res.status(400).json({ error: validated.error });
  }

  const fingerprint = createReviewFingerprint(validated.name, validated.message);
  if (isRecentDuplicateFingerprint(fingerprint)) {
    return res.status(409).json({ error: 'This review has already been submitted.' });
  }

  const db = await connectDB();
  if (!db.connected) {
    return res.status(503).json({ error: db.error || 'Database not configured' });
  }

  let claimedBookingId = null;
  try {
    const booking = await AdvanceBooking.findOne({ bookingCode: validated.bookingCode }).lean();
    if (!booking || !phonesMatch(booking, validated.phone)) {
      return res.status(403).json({
        error: 'Valid booking verification is required. Only customers who booked can submit a review.'
      });
    }

    const existingReview = await Review.findOne({
      $or: [{ bookingCode: validated.bookingCode }, { fingerprint }]
    }).lean();
    if (booking.hasReviewed || existingReview) {
      return res.status(409).json({
        error: 'Only 1 review is allowed per booking. This booking has already submitted a review.'
      });
    }

    // Atomically lock this booking so concurrent clicks cannot create duplicate reviews
    const claimedBooking = await AdvanceBooking.findOneAndUpdate(
      { _id: booking._id, hasReviewed: { $ne: true } },
      { $set: { hasReviewed: true } },
      { new: true }
    );

    if (!claimedBooking) {
      return res.status(409).json({
        error: 'Only 1 review is allowed per booking. This booking has already submitted a review.'
      });
    }
    claimedBookingId = claimedBooking._id;

    const newReview = new Review({
      name: validated.name,
      occasion: validated.occasion,
      rating: validated.rating,
      message: validated.message,
      bookingCode: validated.bookingCode,
      verifiedBooking: true,
      fingerprint
    });

    await newReview.save();
    recordReviewSubmission(rateCheck.ip, fingerprint);

    if (Stat) {
      try {
        await Stat.findOneAndUpdate(
          { key: 'happyBrides' },
          { $inc: { value: 1 } },
          { upsert: true }
        );
      } catch (statErr) {
        console.error('Review counter update failed:', statErr.message);
      }
    }

    const publicReview = newReview.toObject();
    delete publicReview.fingerprint;
    delete publicReview.bookingCode;
    return res.status(201).json({ success: true, review: publicReview });
  } catch (err) {
    if (claimedBookingId && err?.code !== 11000) {
      await AdvanceBooking.findByIdAndUpdate(claimedBookingId, {
        $set: { hasReviewed: false }
      }).catch(() => {});
    }
    if (err?.code === 11000) {
      return res.status(409).json({
        error: 'Only 1 review is allowed per booking. This booking has already submitted a review.'
      });
    }
    console.error('Verified Review Save Error:', err.message);
    return res.status(500).json({ error: 'Failed to save review' });
  }
};

module.exports = {
  ALLOWED_OCCASIONS,
  normalizeBookingCode,
  phonesMatch,
  validateBookingVerificationInput,
  validateReviewPayload,
  createReviewFingerprint,
  checkReviewRateLimit,
  recordReviewSubmission,
  isRecentDuplicateFingerprint,
  verifyBookingForReview,
  submitVerifiedReview
};

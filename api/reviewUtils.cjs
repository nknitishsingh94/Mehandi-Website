const crypto = require('crypto');
const {
  ALLOWED_OCCASIONS,
  validateReviewFields,
  normalizeWhitespace
} = require('./reviewRules.cjs');

const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_REVIEWS_PER_WINDOW = 3;
const DUPLICATE_TTL_MS = 24 * 60 * 60 * 1000;

const ipSubmissions = new Map();
const recentFingerprints = new Map();

const getClientIp = (req) => {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
};

const createReviewFingerprint = (name, message) => {
  const normalized = `${normalizeWhitespace(name).toLowerCase()}::${normalizeWhitespace(
    message
  ).toLowerCase()}`;
  return crypto.createHash('sha256').update(normalized).digest('hex');
};

const checkReviewRateLimit = (req) => {
  const now = Date.now();
  const ip = getClientIp(req);
  const existing = (ipSubmissions.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);

  if (existing.length >= MAX_REVIEWS_PER_WINDOW) {
    return {
      allowed: false,
      error: 'Too many reviews submitted from this device. Please wait a few minutes.'
    };
  }
  return { allowed: true, ip, timestamps: existing };
};

const recordReviewSubmission = (ip, fingerprint) => {
  const now = Date.now();
  const existing = (ipSubmissions.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  existing.push(now);
  ipSubmissions.set(ip, existing);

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

const validateReviewPayload = (body = {}) => validateReviewFields(body);

module.exports = {
  ALLOWED_OCCASIONS,
  validateReviewPayload,
  createReviewFingerprint,
  checkReviewRateLimit,
  recordReviewSubmission,
  isRecentDuplicateFingerprint
};

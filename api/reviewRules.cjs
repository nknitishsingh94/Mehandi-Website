const ALLOWED_OCCASIONS = [
  'Bridal Mehandi',
  '5-Person Combo',
  'Arabic Mehandi',
  'Engagement & Party',
  'Festival / Other'
];

const OCCASION_SET = new Set(ALLOWED_OCCASIONS);

const BLOCKED_TEST_NAMES = new Set([
  'test',
  'testing',
  'asdf',
  'asdfg',
  'qwerty',
  'abcd',
  'abc',
  'xyz',
  'none',
  'null',
  'undefined',
  'anonymous',
  'unknown',
  'admin',
  'user',
  'demo'
]);

const PROFANE_WORDS = new Set([
  'fuck',
  'fucking',
  'fucker',
  'shit',
  'bullshit',
  'bitch',
  'bitches',
  'asshole',
  'bastard',
  'dick',
  'cock',
  'pussy',
  'slut',
  'whore',
  'porn',
  'porno',
  'xxx',
  'nude',
  'nudes',
  'sex',
  'sexy',
  'madarchod',
  'maderchod',
  'bhenchod',
  'behenchod',
  'bhosdike',
  'bhosdi',
  'bsdk',
  'chutiya',
  'chutiye',
  'choot',
  'chut',
  'gandu',
  'gaandu',
  'randi',
  'harami',
  'haramkhor',
  'kamina',
  'kamine',
  'kutta',
  'kutti',
  'lauda',
  'loda',
  'lund',
  'jhatu',
  'suar',
  'ullu',
  'bakwas'
]);

const HTML_OR_SCRIPT_RE = /<[^>]*>|javascript:|onerror\s*=|onload\s*=/i;
const URL_OR_LINK_RE =
  /(?:https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(?:com|in|net|org|co|io|me|ly|xyz|info|biz|site|online|app|shop)\b|wa\.me\/|t\.me\/|bit\.ly\/)/i;
const LONG_DIGITS_RE = /\d{7,}/;
const REPEATED_CHAR_RE = /(.)\1{3,}/u;
const VALID_NAME_CHARS_RE = /^[a-zA-Z\u0900-\u097F\s.'-]+$/u;
const LETTER_RE = /[a-zA-Z\u0900-\u097F]/gu;
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

const normalizeWhitespace = (val) =>
  typeof val === 'string'
    ? val.replace(CONTROL_CHARS_RE, ' ').replace(/\s+/g, ' ').trim()
    : '';

const containsProfanity = (text) => {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097F\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  for (const token of tokens) {
    if (PROFANE_WORDS.has(token)) return true;
    const collapsed = token.replace(/(.)\1+/g, '$1');
    if (collapsed.length >= 4 && PROFANE_WORDS.has(collapsed)) return true;
  }
  return false;
};

const validateReviewFields = (body = {}) => {
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return { error: 'Automated spam submission rejected.' };
  }

  const name = normalizeWhitespace(body.name);
  const message = normalizeWhitespace(body.message);
  const rawOccasion = normalizeWhitespace(body.occasion);
  const occasion = OCCASION_SET.has(rawOccasion) ? rawOccasion : 'Bridal Mehandi';
  const ratingNum = Number(body.rating);

  // Name validation
  if (name.length < 2 || name.length > 50) {
    return { error: 'Please enter your real name (2 to 50 characters).' };
  }
  if (HTML_OR_SCRIPT_RE.test(name) || URL_OR_LINK_RE.test(name)) {
    return { error: 'Links and HTML tags are not allowed in the name.' };
  }
  if (!VALID_NAME_CHARS_RE.test(name)) {
    return { error: 'Name can only contain letters, spaces, dots, hyphens, or apostrophes.' };
  }
  const nameLetters = name.match(LETTER_RE) || [];
  if (nameLetters.length < 2) {
    return { error: 'Please enter a valid name with at least 2 letters.' };
  }
  if (REPEATED_CHAR_RE.test(name) || BLOCKED_TEST_NAMES.has(name.toLowerCase())) {
    return { error: 'Please enter your genuine name (no dummy or repeated text).' };
  }
  if (containsProfanity(name)) {
    return { error: 'Please enter a respectful name without offensive words.' };
  }

  // Rating validation
  if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
    return { error: 'Please select a star rating between 1 and 5.' };
  }

  // Message validation
  if (message.length < 10 || message.length > 400) {
    return { error: 'Please write a meaningful review between 10 and 400 characters.' };
  }
  if (HTML_OR_SCRIPT_RE.test(message)) {
    return { error: 'HTML or script tags are not allowed in reviews.' };
  }
  if (URL_OR_LINK_RE.test(message) || LONG_DIGITS_RE.test(message)) {
    return { error: 'Website links, promo URLs, and phone numbers are not allowed in reviews.' };
  }
  if (REPEATED_CHAR_RE.test(message)) {
    return { error: 'Please avoid repeating the same character many times.' };
  }
  if (/\S{28,}/.test(message)) {
    return { error: 'Please write normal readable words with spaces.' };
  }

  const words = message.split(/\s+/).filter(Boolean);
  if (words.length < 2) {
    return { error: 'Please write at least 2 words in your review.' };
  }

  const msgLetters = message.match(LETTER_RE) || [];
  const nonSpaceLen = message.replace(/\s+/g, '').length;
  if (msgLetters.length < 8 || (nonSpaceLen > 0 && msgLetters.length / nonSpaceLen < 0.5)) {
    return { error: 'Please write a clear review using proper words.' };
  }

  if (words.length >= 4) {
    const normalizedWords = words.map((w) => w.toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/gu, ''));
    const uniqueWords = new Set(normalizedWords.filter(Boolean));
    if (uniqueWords.size <= 1) {
      return { error: 'Please write a genuine review instead of repeating the same word.' };
    }
  }

  if (containsProfanity(message)) {
    return { error: 'Please keep reviews respectful — abusive or offensive language is not allowed.' };
  }

  return {
    name,
    occasion,
    rating: ratingNum,
    message
  };
};

module.exports = {
  ALLOWED_OCCASIONS,
  validateReviewFields,
  normalizeWhitespace
};

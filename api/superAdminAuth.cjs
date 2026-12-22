const crypto = require('crypto');

const OWNER_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_DATA_URL_LENGTH = 5 * 1024 * 1024;
const IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;
const VIDEO_DATA_URL_RE = /^data:video\/(mp4|webm|quicktime|ogg|x-m4v);base64,[A-Za-z0-9+/=]+$/i;
const IMAGE_EXT_RE = /\.(jpg|jpeg|png|webp|gif|avif)$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogv)$/i;
const BLOCKED_EXT_RE = /\.(pdf|txt|html|htm|js|mjs|json|xml|svg|zip|rar|doc|docx|xls|xlsx|ppt|pptx|mp3|wav|aac|m4a|flac)$/i;

const getOwnerPassword = () =>
  process.env.SUPER_ADMIN_PASSWORD || process.env.OWNER_PASSWORD || 'MohitOwner@2026';

const getTokenSecret = () =>
  process.env.SUPER_ADMIN_SECRET || `${getOwnerPassword()}::mohit-mehandi-owner-v1`;

const hashValue = (value) => crypto.createHash('sha256').update(String(value)).digest();

const verifyOwnerPassword = (password) => {
  if (typeof password !== 'string' || !password) return false;
  return crypto.timingSafeEqual(hashValue(password), hashValue(getOwnerPassword()));
};

const createOwnerToken = () => {
  const payload = Buffer.from(
    JSON.stringify({ role: 'owner', exp: Date.now() + OWNER_TOKEN_TTL_MS })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getTokenSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
};

const verifyOwnerToken = (token) => {
  if (!token || typeof token !== 'string' || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getTokenSecret())
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return decoded.role === 'owner' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
};

const extractOwnerToken = (req) => {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return req.headers['x-owner-token'] || '';
};

const requireOwnerAuth = (req, res, next) => {
  if (!verifyOwnerToken(extractOwnerToken(req))) {
    return res.status(401).json({ error: 'Owner authentication required' });
  }
  next();
};

const validateMediaPayload = ({ title, src, mediaType }) => {
  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  const cleanSrc = typeof src === 'string' ? src.trim() : '';
  if (!cleanTitle || cleanTitle.length > 120) {
    return { error: 'Please enter a valid title (1 to 120 characters).' };
  }
  if (mediaType !== 'image' && mediaType !== 'video') {
    return { error: 'Only image and video media types are allowed.' };
  }
  if (!cleanSrc) {
    return { error: 'Please provide an image or video file or URL.' };
  }
  if (cleanSrc.startsWith('data:')) {
    if (cleanSrc.length > MAX_DATA_URL_LENGTH) {
      return {
        error: 'Uploaded file is too large. Please keep files under 3.5 MB or use a direct URL.'
      };
    }
    const regex = mediaType === 'image' ? IMAGE_DATA_URL_RE : VIDEO_DATA_URL_RE;
    if (!regex.test(cleanSrc)) {
      return {
        error:
          mediaType === 'image'
            ? 'Only valid image files (JPG, PNG, WEBP, GIF) are allowed.'
            : 'Only valid video files (MP4, WEBM, MOV, OGG) are allowed.'
      };
    }
    return { title: cleanTitle, src: cleanSrc, mediaType };
  }
  if (cleanSrc.startsWith('/') && !cleanSrc.startsWith('//') && !cleanSrc.includes('..')) {
    if (BLOCKED_EXT_RE.test(cleanSrc)) {
      return { error: 'Only image and video files are allowed.' };
    }
    return { title: cleanTitle, src: cleanSrc, mediaType };
  }
  try {
    const parsed = new URL(cleanSrc);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { error: 'Only HTTP or HTTPS image/video URLs are allowed.' };
    }
    const pathname = parsed.pathname || '';
    if (BLOCKED_EXT_RE.test(pathname)) {
      return { error: 'Only image and video URLs are allowed.' };
    }
    if (mediaType === 'image' && VIDEO_EXT_RE.test(pathname)) {
      return { error: 'This URL looks like a video. Please switch to the Add Video tab.' };
    }
    if (mediaType === 'video' && IMAGE_EXT_RE.test(pathname)) {
      return { error: 'This URL looks like an image. Please switch to the Add Image tab.' };
    }
    return { title: cleanTitle, src: cleanSrc, mediaType };
  } catch {
    return { error: 'Please enter a valid image or video URL.' };
  }
};

module.exports = {
  verifyOwnerPassword,
  createOwnerToken,
  verifyOwnerToken,
  requireOwnerAuth,
  validateMediaPayload
};

const crypto = require('crypto');

const OWNER_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const OWNER_DEVICE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_DATA_URL_LENGTH = 5 * 1024 * 1024;
const IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;
const VIDEO_DATA_URL_RE = /^data:video\/(mp4|webm|quicktime|ogg|x-m4v);base64,[A-Za-z0-9+/=]+$/i;
const IMAGE_EXT_RE = /\.(jpg|jpeg|png|webp|gif|avif)$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogv)$/i;
const BLOCKED_EXT_RE = /\.(pdf|txt|html|htm|js|mjs|json|xml|svg|zip|rar|doc|docx|xls|xlsx|ppt|pptx|mp3|wav|aac|m4a|flac)$/i;

const getOwnerPassword = () =>
  process.env.SUPER_ADMIN_PASSWORD || process.env.OWNER_PASSWORD || 'MohitOwner@2026';

const getOwnerAccessKey = () =>
  process.env.OWNER_ACCESS_KEY || process.env.SUPER_ADMIN_KEY || 'MohitKey9696';

const getTokenSecret = () =>
  process.env.SUPER_ADMIN_SECRET || `${getOwnerPassword()}::mohit-mehandi-owner-v1`;

const hashValue = (value) => crypto.createHash('sha256').update(String(value)).digest();

const timingSafeMatch = (provided, expected) => {
  if (typeof provided !== 'string' || !provided) return false;
  return crypto.timingSafeEqual(hashValue(provided), hashValue(expected));
};

const verifyOwnerPassword = (password) => timingSafeMatch(password, getOwnerPassword());

const verifyOwnerAccessKey = (accessKey) => timingSafeMatch(accessKey, getOwnerAccessKey());

const createSignedToken = (role, ttlMs) => {
  const payload = Buffer.from(
    JSON.stringify({ role, exp: Date.now() + ttlMs })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getTokenSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
};

const verifySignedToken = (token, expectedRole) => {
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
    return (
      decoded.role === expectedRole &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
};

const createOwnerToken = () => createSignedToken('owner', OWNER_TOKEN_TTL_MS);

const verifyOwnerToken = (token) => verifySignedToken(token, 'owner');

const createOwnerDeviceToken = () => createSignedToken('owner-device', OWNER_DEVICE_TTL_MS);

const verifyOwnerDeviceToken = (token) => verifySignedToken(token, 'owner-device');

const extractBearerOrHeader = (req, headerName) => {
  const direct = req.headers[headerName];
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
};

const requireOwnerDevice = (req, res, next) => {
  const deviceToken = extractBearerOrHeader(req, 'x-owner-device-token');
  if (!verifyOwnerDeviceToken(deviceToken)) {
    return res.status(403).json({ authorized: false, error: 'Owner device authorization required' });
  }
  next();
};

const requireOwnerAuth = (req, res, next) => {
  const token = extractBearerOrHeader(req, 'x-owner-token');
  if (!verifyOwnerToken(token)) {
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

const registerSuperAdminRoutes = (app, { connectDB, Design }) => {
  app.post('/api/super-admin/authorize-device', (req, res) => {
    const { accessKey } = req.body || {};
    if (!verifyOwnerAccessKey(accessKey)) {
      return res.status(403).json({ authorized: false, error: 'Forbidden' });
    }
    return res.json({ authorized: true, deviceToken: createOwnerDeviceToken() });
  });

  app.get('/api/super-admin/verify-device', requireOwnerDevice, (req, res) => {
    res.json({ authorized: true });
  });

  app.post('/api/super-admin/login', requireOwnerDevice, (req, res) => {
    const { password } = req.body || {};
    if (!verifyOwnerPassword(password)) {
      return res.status(401).json({ error: 'Invalid owner password' });
    }
    return res.json({ success: true, token: createOwnerToken() });
  });

  app.get('/api/super-admin/verify', requireOwnerAuth, (req, res) => {
    res.json({ authenticated: true, role: 'owner' });
  });

  app.post('/api/super-admin/media', requireOwnerAuth, async (req, res) => {
    const validated = validateMediaPayload(req.body || {});
    if (validated.error) {
      return res.status(400).json({ error: validated.error });
    }

    const db = await connectDB();
    if (!db.connected) {
      return res.status(503).json({ error: db.error || 'Database not configured' });
    }

    try {
      const newDesign = new Design({
        title: validated.title,
        src: validated.src,
        mediaType: validated.mediaType,
        addedBy: 'super-admin'
      });
      await newDesign.save();
      return res.status(201).json({ success: true, design: newDesign });
    } catch {
      return res.status(500).json({ error: 'Failed to save media' });
    }
  });
};

module.exports = {
  verifyOwnerPassword,
  verifyOwnerAccessKey,
  createOwnerToken,
  verifyOwnerToken,
  createOwnerDeviceToken,
  verifyOwnerDeviceToken,
  requireOwnerDevice,
  requireOwnerAuth,
  validateMediaPayload,
  registerSuperAdminRoutes
};

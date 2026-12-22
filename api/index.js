import express from 'express';
import nodemailer from 'nodemailer';
import cors from 'cors';
import mongoose from 'mongoose';
import superAdminAuth from './superAdminAuth.cjs';
import advanceBookingUtils from './advanceBookingUtils.cjs';
import reviewUtils from './reviewUtils.cjs';
import dbUtils from './dbUtils.cjs';

const {
  verifyOwnerPassword,
  createOwnerToken,
  requireOwnerAuth,
  validateMediaPayload
} = superAdminAuth;

const { validateAdvanceBookingPayload, validateUtrPayload, formatAdvanceBookingEmail } = advanceBookingUtils;
const {
  validateReviewPayload,
  createReviewFingerprint,
  checkReviewRateLimit,
  recordReviewSubmission,
  isRecentDuplicateFingerprint
} = reviewUtils;
const { loadEnvFiles, getMongoUri, connectMongoose } = dbUtils;

loadEnvFiles();

const app = express();
app.use(express.json({ limit: '6mb' }));
app.use(cors());

const connectDB = () => connectMongoose(mongoose);

// Design Schema
const designSchema = new mongoose.Schema({
  src: { type: String, required: true },
  title: { type: String, required: true },
  mediaType: { type: String, enum: ['image', 'video'], default: 'image' },
  addedBy: { type: String, default: 'admin' },
  createdAt: { type: Date, default: Date.now }
});

const Design = mongoose.models.Design || mongoose.model('Design', designSchema);

// Stat Schema (for dynamic counters)
const statSchema = new mongoose.Schema({
  key: { type: String, unique: true },
  value: { type: Number, default: 0 }
});

const Stat = mongoose.models.Stat || mongoose.model('Stat', statSchema);

// Review Schema
const reviewSchema = new mongoose.Schema({
  name: { type: String, required: true },
  occasion: { type: String, default: 'Bridal Mehandi' },
  message: { type: String, required: true },
  rating: { type: Number, default: 5 },
  fingerprint: { type: String, index: true, select: false },
  createdAt: { type: Date, default: Date.now }
});

const Review = mongoose.models.Review || mongoose.model('Review', reviewSchema);

// Advance Booking Schema (Bridal 1k & 5-Person Combo 2k)
const advanceBookingSchema = new mongoose.Schema({
  bookingCode: { type: String, required: true, unique: true },
  packageId: { type: String, enum: ['bridal-1k', 'combo-2k'], required: true },
  packageName: { type: String, required: true },
  advanceAmount: { type: Number, required: true },
  peopleCount: { type: Number, required: true },
  peopleDetails: [
    {
      name: { type: String, required: true },
      style: { type: String, default: 'Arabic' }
    }
  ],
  customerName: { type: String, required: true },
  countryCode: { type: String, default: '+91' },
  phone: { type: String, required: true },
  email: { type: String, default: '' },
  eventDate: { type: String, required: true },
  location: { type: String, default: '' },
  upiReference: { type: String, default: '' },
  paymentStatus: {
    type: String,
    enum: ['pending_whatsapp_upi', 'utr_submitted'],
    default: 'pending_whatsapp_upi'
  },
  notes: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});

const AdvanceBooking =
  mongoose.models.AdvanceBooking || mongoose.model('AdvanceBooking', advanceBookingSchema);

// Routes
app.get(['/api', '/api/health'], async (req, res) => {
  const db = await connectDB();
  res.json({
    status: 'Active',
    database: db.connected ? 'Connected' : 'Disconnected',
    configured: Boolean(getMongoUri()),
    error: db.connected ? null : db.error
  });
});

app.get('/api/test', (req, res) => {
  res.json({ success: true, message: 'Backend is Live (ESM Mode)' });
});

app.get('/api/designs', async (req, res) => {
  const db = await connectDB();
  if (!db.connected) return res.json([]);
  try {
    const designs = await Design.find().sort({ createdAt: -1 });
    res.json(designs || []);
  } catch {
    res.json([]);
  }
});

// Get Stats
app.get('/api/stats', async (req, res) => {
  const db = await connectDB();
  if (!db.connected) return res.json({ happyBrides: 0 });
  try {
    let stats = await Stat.findOne({ key: 'happyBrides' });
    
    if (stats && stats.value > 10) {
       stats.value = 0;
       await stats.save();
    }

    if (!stats) {
      stats = new Stat({ key: 'happyBrides', value: 0 });
      await stats.save();
    }
    res.json({ happyBrides: stats.value });
  } catch {
    res.json({ happyBrides: 0 });
  }
});

// Reviews API
app.get('/api/reviews', async (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  const db = await connectDB();
  if (!db.connected) return res.json([]);
  try {
    const reviews = await Review.find().select('-fingerprint').sort({ createdAt: -1 }).limit(50);
    res.json(reviews || []);
  } catch {
    res.json([]);
  }
});

app.post('/api/reviews', async (req, res) => {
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

  try {
    const existingDuplicate = await Review.findOne({ fingerprint }).lean();
    if (existingDuplicate) {
      return res.status(409).json({ error: 'This exact review already exists.' });
    }

    const newReview = new Review({ ...validated, fingerprint });
    await newReview.save();
    recordReviewSubmission(rateCheck.ip, fingerprint);

    // Increment Happy Brides count for each review too
    try {
      await Stat.findOneAndUpdate(
        { key: 'happyBrides' },
        { $inc: { value: 1 } },
        { upsert: true }
      );
    } catch (statErr) {
      console.error('Review counter update failed:', statErr.message);
    }

    const publicReview = newReview.toObject();
    delete publicReview.fingerprint;
    res.status(201).json({ success: true, review: publicReview });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save review' });
  }
});

app.post('/api/super-admin/login', (req, res) => {
  const { password } = req.body || {};
  if (!verifyOwnerPassword(password)) {
    return res.status(401).json({ error: 'Invalid owner password' });
  }
  res.json({ success: true, token: createOwnerToken() });
});

app.get('/api/super-admin/verify', requireOwnerAuth, (req, res) => {
  res.json({ authenticated: true, role: 'owner' });
});

// Super Admin (Owner-Only): Strictly Adding Images & Videos Only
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
    res.status(201).json({ success: true, design: newDesign });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save media' });
  }
});

app.post('/api/designs', async (req, res) => {
  const db = await connectDB();
  if (!db.connected) {
    return res.status(503).json({ error: db.error || 'Database not configured' });
  }

  try {
    const { src, title, mediaType } = req.body;
    const newDesign = new Design({
      src,
      title,
      mediaType: mediaType === 'video' ? 'video' : 'image'
    });
    await newDesign.save();
    res.json({ success: true, design: newDesign });
  } catch (err) {
    res.status(500).json({ error: 'Save failed' });
  }
});

app.delete('/api/designs/:id', async (req, res) => {
  const db = await connectDB();
  if (!db.connected) {
    return res.status(503).json({ error: db.error || 'Database not configured' });
  }

  try {
    await Design.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Design deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Delete failed' });
  }
});

app.post('/api/advance-bookings', async (req, res) => {
  const validated = validateAdvanceBookingPayload(req.body || {});
  if (validated.error) {
    return res.status(400).json({ error: validated.error });
  }

  let savedToDb = false;
  const db = await connectDB();
  if (db.connected) {
    try {
      const bookingDoc = new AdvanceBooking(validated);
      await bookingDoc.save();
      savedToDb = true;
    } catch (err) {
      console.error('Advance booking save error:', err.message);
    }
  }

  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
      });
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: process.env.EMAIL_RECEIVER || 'nknitishsingh94@gmail.com',
        subject: `Advance Booking ${validated.bookingCode} - ${validated.packageName} (₹${validated.advanceAmount})`,
        text: formatAdvanceBookingEmail(validated)
      });
    } catch (err) {
      console.error('Advance booking email error:', err.message);
    }
  }

  res.status(201).json({
    success: true,
    savedToDb,
    booking: validated
  });
});

app.patch('/api/advance-bookings/:bookingCode/utr', async (req, res) => {
  const bookingCode = String(req.params.bookingCode || '').trim();
  if (!/^MM-\d{4}-\d{4}$/.test(bookingCode)) {
    return res.status(400).json({ error: 'Invalid booking code.' });
  }
  const validated = validateUtrPayload(req.body || {});
  if (validated.error) {
    return res.status(400).json({ error: validated.error });
  }

  let updatedInDb = false;
  const db = await connectDB();
  if (db.connected) {
    try {
      const updated = await AdvanceBooking.findOneAndUpdate(
        { bookingCode },
        { upiReference: validated.upiReference, paymentStatus: 'utr_submitted' },
        { new: true }
      );
      updatedInDb = Boolean(updated);
    } catch (err) {
      console.error('UTR update error:', err.message);
    }
  }

  res.json({
    success: true,
    updatedInDb,
    bookingCode,
    upiReference: validated.upiReference,
    paymentStatus: 'utr_submitted'
  });
});

app.post('/api/send-email', async (req, res) => {
  const { name, email, countryCode, phone, date, message } = req.body;

  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    return res.status(500).json({ error: 'Server Email Config Missing' });
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: process.env.EMAIL_RECEIVER || 'nknitishsingh94@gmail.com',
      subject: `Inquiry: ${name}`,
      text: `Name: ${name}\nEmail: ${email}\nMobile: ${countryCode} ${phone}\nDate: ${date}\nMessage: ${message}`
    });

    // Increment Happy Brides count on successful contact
    try {
      await Stat.findOneAndUpdate(
        { key: 'happyBrides' },
        { $inc: { value: 1 } },
        { upsert: true }
      );
    } catch (e) {
      console.error("Counter update failed", e);
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Mail failed' });
  }
});

export default app;

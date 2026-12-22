const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const nodemailer = require('nodemailer');
const {
  verifyOwnerPassword,
  createOwnerToken,
  requireOwnerAuth,
  validateMediaPayload
} = require('../api/superAdminAuth.cjs');
const { validateAdvanceBookingPayload, validateUtrPayload, formatAdvanceBookingEmail } = require('../api/advanceBookingUtils.cjs');
const {
  validateReviewPayload,
  createReviewFingerprint,
  checkReviewRateLimit,
  recordReviewSubmission,
  isRecentDuplicateFingerprint
} = require('../api/reviewUtils.cjs');
const { loadEnvFiles, connectMongoose } = require('../api/dbUtils.cjs');

const rootDir = path.resolve(__dirname, '..');
loadEnvFiles(rootDir);

const app = express();
app.use(express.json({ limit: '6mb' }));
app.use(cors());

const connectDB = () => connectMongoose(mongoose, rootDir);

connectDB().then((status) => {
  if (status.connected) {
    console.log('MongoDB Connected');
  } else {
    console.error('MongoDB Connection Status:', status.error);
  }
});

// Design Schema
const designSchema = new mongoose.Schema({
  title: { type: String, required: true },
  src: { type: String, required: true },
  mediaType: { type: String, enum: ['image', 'video'], default: 'image' },
  addedBy: { type: String, default: 'admin' },
  createdAt: { type: Date, default: Date.now }
});
const Design = mongoose.model('Design', designSchema);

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
const AdvanceBooking = mongoose.model('AdvanceBooking', advanceBookingSchema);

// Review Schema
const reviewSchema = new mongoose.Schema({
  name: { type: String, required: true },
  occasion: { type: String, default: 'Bridal Mehandi' },
  message: { type: String, required: true },
  rating: { type: Number, default: 5 },
  fingerprint: { type: String, index: true, select: false },
  createdAt: { type: Date, default: Date.now }
});
const Review = mongoose.model('Review', reviewSchema);

// Email Configuration
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// API Routes
app.get('/api/designs', async (req, res) => {
  const db = await connectDB();
  if (!db.connected) return res.json([]);
  try {
    const designs = await Design.find().sort({ createdAt: -1 });
    // Always return an array, even if empty
    res.json(designs || []);
  } catch (err) {
    console.error('Fetch Designs Error:', err);
    res.status(500).json([]); // Return empty array on error to prevent frontend crash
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
    console.error('Super Admin Media Save Error:', err);
    res.status(500).json({ error: 'Failed to save media' });
  }
});

app.post('/api/designs', async (req, res) => {
  const db = await connectDB();
  if (!db.connected) {
    return res.status(503).json({ error: db.error || 'Database not configured' });
  }
  try {
    const { title, src, mediaType } = req.body;
    if (!title || !src) return res.status(400).json({ error: 'Missing fields' });
    
    const newDesign = new Design({
      title,
      src,
      mediaType: mediaType === 'video' ? 'video' : 'image'
    });
    await newDesign.save();
    res.status(201).json(newDesign);
  } catch (err) {
    console.error('Post Design Error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.delete('/api/designs/:id', async (req, res) => {
  const db = await connectDB();
  if (!db.connected) {
    return res.status(503).json({ error: db.error || 'Database not configured' });
  }
  try {
    const deletedDesign = await Design.findByIdAndDelete(req.params.id);
    if (!deletedDesign) return res.status(404).json({ error: 'Design not found' });
    res.json({ success: true, message: 'Design deleted' });
  } catch (err) {
    console.error('Delete Design Error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

const sendInquiryEmail = async (req, res) => {
  const { name, email, countryCode, phone, date, message } = req.body;

  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: process.env.EMAIL_RECEIVER || process.env.EMAIL_USER,
    subject: `New Inquiry from ${name} - Mohit Mehandi`,
    text: `
      Name: ${name}
      Email: ${email}
      Mobile: ${countryCode || ''} ${phone || ''}
      Occasion Date: ${date}
      Message: ${message}
    `
  };

  try {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      throw new Error('Email credentials missing');
    }
    await transporter.sendMail(mailOptions);
    res.json({ success: true, message: 'Email sent successfully' });
  } catch (err) {
    console.error('Email Error:', err);
    res.status(500).json({ error: 'Failed to send email' });
  }
};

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
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: process.env.EMAIL_RECEIVER || process.env.EMAIL_USER,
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

// Reviews API
app.get('/api/reviews', async (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  const db = await connectDB();
  if (!db.connected) {
    return res.json([]);
  }
  try {
    const reviews = await Review.find().select('-fingerprint').sort({ createdAt: -1 }).limit(50);
    res.json(reviews || []);
  } catch (err) {
    console.error('Fetch Reviews Error:', err);
    res.status(500).json([]);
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
    return res.status(503).json({ error: db.error || 'Database not connected' });
  }
  try {
    const existingDuplicate = await Review.findOne({ fingerprint }).lean();
    if (existingDuplicate) {
      return res.status(409).json({ error: 'This exact review already exists.' });
    }

    const newReview = new Review({ ...validated, fingerprint });
    await newReview.save();
    recordReviewSubmission(rateCheck.ip, fingerprint);

    const publicReview = newReview.toObject();
    delete publicReview.fingerprint;
    res.status(201).json({ success: true, review: publicReview });
  } catch (err) {
    console.error('Save Review Error:', err);
    res.status(500).json({ error: 'Failed to save review' });
  }
});

app.post('/api/contact', sendInquiryEmail);
app.post('/api/send-email', sendInquiryEmail);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

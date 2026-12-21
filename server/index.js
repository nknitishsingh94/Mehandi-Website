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
require('dotenv').config();

const app = express();
app.use(express.json({ limit: '6mb' }));
app.use(cors());

// MongoDB Connection
const mongoURI = process.env.MONGO_URI;
if (!mongoURI) {
  console.error('CRITICAL: MONGO_URI is not defined in .env file');
}

mongoose.connect(mongoURI)
  .then(() => console.log('MongoDB Connected'))
  .catch(err => console.error('MongoDB Connection Error:', err));

// Design Schema
const designSchema = new mongoose.Schema({
  title: { type: String, required: true },
  src: { type: String, required: true },
  mediaType: { type: String, enum: ['image', 'video'], default: 'image' },
  addedBy: { type: String, default: 'admin' },
  createdAt: { type: Date, default: Date.now }
});
const Design = mongoose.model('Design', designSchema);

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

app.post('/api/contact', sendInquiryEmail);
app.post('/api/send-email', sendInquiryEmail);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

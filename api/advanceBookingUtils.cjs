const crypto = require('crypto');

const ADVANCE_PACKAGES = {
  'bridal-1k': {
    id: 'bridal-1k',
    name: 'Bridal Advance Booking',
    advanceAmount: 1000,
    peopleCount: 1
  },
  'combo-2k': {
    id: 'combo-2k',
    name: '5-Person Combo Booking',
    advanceAmount: 2000,
    peopleCount: 5
  }
};

const ALLOWED_STYLES = new Set(['Bridal', 'Arabic', 'Floral', 'Festive Minimal', 'Custom']);

const generateBookingCode = () => {
  const randomDigits = crypto.randomInt(1000, 9999);
  const year = new Date().getFullYear();
  return `MM-${year}-${randomDigits}`;
};

const sanitizeText = (val, maxLen = 120) =>
  typeof val === 'string' ? val.trim().slice(0, maxLen) : '';

const validateAdvanceBookingPayload = (body = {}) => {
  const pkg = ADVANCE_PACKAGES[body.packageId];
  if (!pkg) {
    return { error: 'Please select a valid booking package (Bridal ₹1,000 or Combo ₹2,000).' };
  }

  const customerName = sanitizeText(body.customerName, 100);
  const countryCode = sanitizeText(body.countryCode || '+91', 10) || '+91';
  const phoneDigits = sanitizeText(body.phone, 24);
  const email = sanitizeText(body.email, 120);
  const eventDate = sanitizeText(body.eventDate, 30);
  const location = sanitizeText(body.location, 160);
  const upiReference = sanitizeText(body.upiReference, 80);
  const notes = sanitizeText(body.notes, 400);

  if (customerName.length < 2) {
    return { error: 'Please enter your full name.' };
  }
  if (phoneDigits.replace(/[^0-9]/g, '').length < 7) {
    return { error: 'Please enter a valid mobile / WhatsApp number.' };
  }
  if (!eventDate) {
    return { error: 'Please select your event / Mehandi date.' };
  }

  const rawPeople = Array.isArray(body.peopleDetails) ? body.peopleDetails : [];
  const peopleDetails = Array.from({ length: pkg.peopleCount }, (_, index) => {
    const entry = rawPeople[index] || {};
    const defaultLabel = pkg.peopleCount === 1 ? 'Bride' : `Person ${index + 1}`;
    const name = sanitizeText(entry.name, 80) || defaultLabel;
    const style = ALLOWED_STYLES.has(entry.style)
      ? entry.style
      : pkg.peopleCount === 1
        ? 'Bridal'
        : 'Arabic';
    return { name, style };
  });

  return {
    bookingCode: generateBookingCode(),
    packageId: pkg.id,
    packageName: pkg.name,
    advanceAmount: pkg.advanceAmount,
    peopleCount: pkg.peopleCount,
    peopleDetails,
    customerName,
    countryCode,
    phone: phoneDigits,
    email,
    eventDate,
    location,
    upiReference,
    paymentStatus: upiReference ? 'utr_submitted' : 'pending_whatsapp_upi',
    notes
  };
};

const formatAdvanceBookingEmail = (booking) => {
  const peopleSummary = booking.peopleDetails
    .map((p, idx) => `${idx + 1}. ${p.name} (${p.style})`)
    .join('\n');
  return [
    `Booking ID: ${booking.bookingCode}`,
    `Package: ${booking.packageName}`,
    `Advance Amount: ₹${booking.advanceAmount}`,
    `People Covered: ${booking.peopleCount}`,
    `Customer: ${booking.customerName}`,
    `Mobile: ${booking.countryCode} ${booking.phone}`,
    `Email: ${booking.email || 'N/A'}`,
    `Event Date: ${booking.eventDate}`,
    `Location: ${booking.location || 'N/A'}`,
    `UTR / Reference: ${booking.upiReference || 'Pending via WhatsApp/UPI'}`,
    `\nPeople Roster:\n${peopleSummary}`,
    booking.notes ? `\nNotes: ${booking.notes}` : ''
  ].join('\n');
};

const validateUtrPayload = (body = {}) => {
  const upiReference = sanitizeText(body.upiReference, 80);
  if (upiReference.length < 4) {
    return { error: 'Please enter a valid UPI Transaction / UTR ID (at least 4 characters).' };
  }
  return { upiReference };
};

module.exports = {
  ADVANCE_PACKAGES,
  validateAdvanceBookingPayload,
  validateUtrPayload,
  formatAdvanceBookingEmail
};

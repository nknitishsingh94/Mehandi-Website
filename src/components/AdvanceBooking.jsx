import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Crown,
  Users,
  Check,
  CheckCircle,
  MessageSquare,
  Calendar,
  MapPin,
  Copy,
  Smartphone,
  ShieldCheck,
  Loader2,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { SITE_DATA } from '../data';

const COUNTRY_CODES = [
  { code: '+91', name: 'India' },
  { code: '+1', name: 'USA/Canada' },
  { code: '+44', name: 'UK' },
  { code: '+971', name: 'UAE' },
  { code: '+61', name: 'Australia' },
  { code: '+966', name: 'Saudi Arabia' }
];

const STYLE_OPTIONS = ['Arabic', 'Floral', 'Festive Minimal', 'Bridal'];

const createEmptyComboRoster = () => [
  { name: '', style: 'Bridal' },
  { name: '', style: 'Arabic' },
  { name: '', style: 'Floral' },
  { name: '', style: 'Arabic' },
  { name: '', style: 'Festive Minimal' }
];

const AdvanceBooking = () => {
  const packages = SITE_DATA.advancePayment.packages;
  const configuredUpiId = SITE_DATA.advancePayment.upiId;
  const payeeName = SITE_DATA.advancePayment.payeeName;

  const [selectedPkgId, setSelectedPkgId] = useState(packages[0].id);
  const [customerName, setCustomerName] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [location, setLocation] = useState('');
  const [upiReference, setUpiReference] = useState('');
  const [notes, setNotes] = useState('');
  const [comboRoster, setComboRoster] = useState(createEmptyComboRoster);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [copiedKey, setCopiedKey] = useState('');

  const selectedPackage = packages.find((p) => p.id === selectedPkgId) || packages[0];
  const todayIso = new Date().toISOString().split('T')[0];

  const handleRosterChange = (index, field, value) => {
    setComboRoster((prev) =>
      prev.map((member, idx) => (idx === index ? { ...member, [field]: value } : member))
    );
  };

  const buildWhatsAppText = (booking) => {
    const rosterLines = (booking.peopleDetails || [])
      .map((person, idx) => `  ${idx + 1}. ${person.name} (${person.style})`)
      .join('\n');

    return [
      `Hello ${SITE_DATA.name}! I want to confirm my Advance Mehandi Booking:`,
      ``,
      `*Booking ID:* ${booking.bookingCode}`,
      `*Package:* ${booking.packageName}`,
      `*Advance Amount:* ₹${booking.advanceAmount}`,
      `*People Included:* ${booking.peopleCount}`,
      `*Name:* ${booking.customerName}`,
      `*Mobile:* ${booking.countryCode} ${booking.phone}`,
      `*Event Date:* ${booking.eventDate}`,
      booking.location ? `*Location:* ${booking.location}` : null,
      booking.upiReference
        ? `*UPI / UTR Ref:* ${booking.upiReference}`
        : `*Payment:* Please share UPI QR / number to pay ₹${booking.advanceAmount} advance.`,
      rosterLines ? `\n*Mehandi Roster (${booking.peopleCount} People):*\n${rosterLines}` : null,
      booking.notes ? `\n*Notes:* ${booking.notes}` : null
    ]
      .filter(Boolean)
      .join('\n');
  };

  const copyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2500);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    const peopleDetails =
      selectedPackage.id === 'combo-2k'
        ? comboRoster.map((person, idx) => ({
            name: person.name.trim() || `Person ${idx + 1}`,
            style: person.style
          }))
        : [{ name: customerName.trim() || 'Bride', style: 'Bridal' }];

    try {
      const response = await fetch('/api/advance-bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageId: selectedPackage.id,
          customerName,
          countryCode,
          phone,
          email,
          eventDate,
          location,
          upiReference,
          notes,
          peopleDetails
        })
      });

      const data = await response.json();
      if (!response.ok || !data.booking) {
        setErrorMsg(data.error || 'Could not confirm booking. Please check your details.');
        return;
      }

      setConfirmedBooking(data.booking);
    } catch {
      setErrorMsg('Unable to connect to the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setConfirmedBooking(null);
    setCustomerName('');
    setPhone('');
    setEmail('');
    setEventDate('');
    setLocation('');
    setUpiReference('');
    setNotes('');
    setComboRoster(createEmptyComboRoster());
    setErrorMsg('');
  };

  const whatsappDigits = SITE_DATA.phone.replace(/[^0-9]/g, '');

  const upiDeepLink =
    configuredUpiId && confirmedBooking
      ? `upi://pay?pa=${encodeURIComponent(configuredUpiId)}&pn=${encodeURIComponent(
          payeeName
        )}&am=${confirmedBooking.advanceAmount}&cu=INR&tn=${encodeURIComponent(
          `Advance ${confirmedBooking.bookingCode}`
        )}`
      : '';

  return (
    <section id="advance-booking" className="section-padding advance-section">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">Reserve Your Date</span>
          <h2 className="section-title">Advance Payment &amp; Combo Booking</h2>
          <p className="section-subtitle">
            Lock your Mehandi slot in advance — choose ₹1,000 advance for Bridal or ₹2,000 advance
            for our 5-Person Combo package, and confirm seamlessly via WhatsApp &amp; UPI.
          </p>
          <div className="gold-divider" />
        </div>

        {/* Step 1: Package Selection Cards */}
        <div className="advance-packages-grid">
          {packages.map((pkg, idx) => {
            const isSelected = pkg.id === selectedPkgId;
            return (
              <motion.div
                key={pkg.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                viewport={{ once: true }}
                className={`advance-package-card ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  setSelectedPkgId(pkg.id);
                  setConfirmedBooking(null);
                  setErrorMsg('');
                }}
              >
                <div className="advance-card-top">
                  <div className="advance-card-icon">
                    {pkg.id === 'bridal-1k' ? <Crown size={24} /> : <Users size={24} />}
                  </div>
                  <span className="advance-badge">{pkg.badge}</span>
                </div>

                <h3 className="advance-card-title">{pkg.name}</h3>
                <div className="advance-price-row">
                  <span className="advance-price">{pkg.advanceDisplay}</span>
                  <span className="advance-price-note">
                    Advance • {pkg.peopleCount} {pkg.peopleCount === 1 ? 'Bride' : 'People'}
                  </span>
                </div>
                <p className="advance-card-summary">{pkg.summary}</p>

                <ul className="advance-highlights">
                  {pkg.highlights.map((item) => (
                    <li key={item}>
                      <Check size={16} className="advance-check-icon" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  className={`btn w-full ${isSelected ? 'btn-primary' : 'btn-outline'}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPkgId(pkg.id);
                    setConfirmedBooking(null);
                    setErrorMsg('');
                  }}
                >
                  {isSelected ? `Selected • ${pkg.advanceDisplay}` : `Select ${pkg.advanceDisplay} Plan`}
                </button>
              </motion.div>
            );
          })}
        </div>

        {/* Step 2: Advance Booking Form or Confirmation Slip */}
        <div className="advance-booking-panel">
          {confirmedBooking ? (
            <div className="advance-receipt">
              <div className="advance-receipt-header">
                <CheckCircle size={48} color="#15803d" style={{ margin: '0 auto 12px' }} />
                <span className="advance-badge" style={{ marginBottom: '10px' }}>
                  Booking ID: {confirmedBooking.bookingCode}
                </span>
                <h3 className="font-serif text-3xl font-bold mb-2">Advance Booking Registered!</h3>
                <p style={{ color: 'var(--text-light)', maxWidth: '560px', margin: '0 auto' }}>
                  Complete your <strong>₹{confirmedBooking.advanceAmount}</strong> advance payment
                  confirmation directly on WhatsApp with {SITE_DATA.name}.
                </p>
              </div>

              <div className="advance-receipt-grid">
                <div className="advance-receipt-item">
                  <span>Selected Package</span>
                  <strong>{confirmedBooking.packageName}</strong>
                </div>
                <div className="advance-receipt-item">
                  <span>Advance Payable</span>
                  <strong style={{ color: 'var(--primary)' }}>
                    ₹{confirmedBooking.advanceAmount}
                  </strong>
                </div>
                <div className="advance-receipt-item">
                  <span>People Covered</span>
                  <strong>
                    {confirmedBooking.peopleCount}{' '}
                    {confirmedBooking.peopleCount === 1 ? 'Bride' : 'People'}
                  </strong>
                </div>
                <div className="advance-receipt-item">
                  <span>Event Date</span>
                  <strong>{confirmedBooking.eventDate}</strong>
                </div>
                <div className="advance-receipt-item">
                  <span>Customer</span>
                  <strong>
                    {confirmedBooking.customerName} ({confirmedBooking.countryCode}{' '}
                    {confirmedBooking.phone})
                  </strong>
                </div>
                <div className="advance-receipt-item">
                  <span>Payment Status</span>
                  <strong>
                    {confirmedBooking.upiReference
                      ? `UTR Submitted (${confirmedBooking.upiReference})`
                      : 'Pending via WhatsApp / UPI'}
                  </strong>
                </div>
              </div>

              {confirmedBooking.peopleCount > 1 && (
                <div className="advance-receipt-roster">
                  <div className="advance-roster-title">5-Person Mehandi Roster</div>
                  <div className="advance-roster-chips">
                    {confirmedBooking.peopleDetails.map((person, idx) => (
                      <div key={idx} className="advance-roster-chip">
                        <span>
                          {idx + 1}. {person.name}
                        </span>
                        <small>{person.style}</small>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="advance-receipt-actions">
                <a
                  href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
                    buildWhatsAppText(confirmedBooking)
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn advance-whatsapp-btn"
                >
                  <MessageSquare size={18} /> Pay ₹{confirmedBooking.advanceAmount} &amp; Confirm on
                  WhatsApp
                </a>

                {upiDeepLink && (
                  <a href={upiDeepLink} className="btn btn-gold">
                    <Smartphone size={18} /> Open UPI App (₹{confirmedBooking.advanceAmount})
                  </a>
                )}

                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => copyText('receipt', buildWhatsAppText(confirmedBooking))}
                >
                  <Copy size={16} />
                  {copiedKey === 'receipt' ? 'Copied Details!' : 'Copy Booking Details'}
                </button>

                <button type="button" className="btn btn-outline" onClick={resetForm}>
                  Book Another Slot
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="advance-summary-bar">
                <div>
                  <span className="advance-summary-eyebrow">Active Selection</span>
                  <h3 className="advance-summary-title">
                    {selectedPackage.name} — {selectedPackage.advanceDisplay} Advance
                  </h3>
                </div>
                <div className="advance-summary-pill">
                  <Sparkles size={15} />
                  {selectedPackage.peopleCount}{' '}
                  {selectedPackage.peopleCount === 1 ? 'Bride Covered' : 'People Covered'}
                </div>
              </div>

              {errorMsg && (
                <div className="advance-error-alert">
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="contact-form-row">
                <div className="form-group">
                  <label htmlFor="adv-name">Your Full Name</label>
                  <input
                    id="adv-name"
                    type="text"
                    className="form-input"
                    placeholder="Enter your full name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="adv-phone">WhatsApp / Mobile Number</label>
                  <div className="flex gap-2">
                    <select
                      className="form-input"
                      style={{ width: '112px', padding: '12px 8px', flexShrink: 0 }}
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} ({c.name})
                        </option>
                      ))}
                    </select>
                    <input
                      id="adv-phone"
                      type="tel"
                      className="form-input"
                      style={{ minWidth: 0, flex: 1 }}
                      placeholder="10-digit WhatsApp number"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="contact-form-row">
                <div className="form-group">
                  <label htmlFor="adv-date">
                    <Calendar size={14} style={{ display: 'inline', marginRight: '6px' }} />
                    Event / Mehandi Date
                  </label>
                  <input
                    id="adv-date"
                    type="date"
                    min={todayIso}
                    className="form-input"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="adv-location">
                    <MapPin size={14} style={{ display: 'inline', marginRight: '6px' }} />
                    Venue / City
                  </label>
                  <input
                    id="adv-location"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Fazilnagar / Kushinagar / Home Venue"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                </div>
              </div>

              {selectedPackage.id === 'combo-2k' && (
                <div className="advance-roster-box">
                  <div className="advance-roster-head">
                    <div>
                      <h4>5 People Mehandi Details (₹2,000 Combo)</h4>
                      <p>
                        Enter names and preferred styles for all 5 people (optional — defaults to
                        Person 1–5).
                      </p>
                    </div>
                    <span className="advance-badge">5 / 5 People</span>
                  </div>

                  <div className="advance-roster-grid">
                    {comboRoster.map((person, index) => (
                      <div key={index} className="advance-roster-row">
                        <span className="advance-slot-num">#{index + 1}</span>
                        <input
                          type="text"
                          className="form-input"
                          placeholder={`Person ${index + 1} Name`}
                          value={person.name}
                          onChange={(e) => handleRosterChange(index, 'name', e.target.value)}
                        />
                        <select
                          className="form-input"
                          value={person.style}
                          onChange={(e) => handleRosterChange(index, 'style', e.target.value)}
                        >
                          {STYLE_OPTIONS.map((style) => (
                            <option key={style} value={style}>
                              {style}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="advance-payment-box">
                <div className="advance-payment-info">
                  <div className="flex items-center gap-2 mb-2">
                    <ShieldCheck size={18} color="#7A3B1E" />
                    <strong>
                      Advance Payment Step ({selectedPackage.advanceDisplay} via WhatsApp / UPI)
                    </strong>
                  </div>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-light)' }}>
                    {configuredUpiId
                      ? `You can pay ${selectedPackage.advanceDisplay} directly to UPI ID "${configuredUpiId}" and enter your UTR below, or confirm via WhatsApp.`
                      : `Submit your booking below to get your Booking ID, then complete your ${selectedPackage.advanceDisplay} advance payment via UPI QR or link directly with ${SITE_DATA.name} on WhatsApp.`}
                  </p>
                  {configuredUpiId && (
                    <div className="flex flex-wrap gap-2 mt-4">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => copyText('upi', configuredUpiId)}
                      >
                        <Copy size={14} />
                        {copiedKey === 'upi' ? 'UPI ID Copied!' : `Copy UPI: ${configuredUpiId}`}
                      </button>
                    </div>
                  )}
                </div>

                <div className="contact-form-row" style={{ marginTop: '14px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="adv-utr">UPI Transaction / UTR ID (Optional)</label>
                    <input
                      id="adv-utr"
                      type="text"
                      className="form-input"
                      placeholder="Enter UTR if already paid"
                      value={upiReference}
                      onChange={(e) => setUpiReference(e.target.value)}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="adv-email">Email (Optional for receipt)</label>
                    <input
                      id="adv-email"
                      type="email"
                      className="form-input"
                      placeholder="your@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="adv-notes">Special Design Notes (Optional)</label>
                <textarea
                  id="adv-notes"
                  rows="2"
                  className="form-input"
                  placeholder="Any timing preference, theme, or custom portrait details..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" size={18} /> Creating Booking...
                  </>
                ) : (
                  <>
                    <MessageSquare size={18} /> Confirm {selectedPackage.advanceDisplay} Advance &amp;
                    Proceed to WhatsApp
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};

export default AdvanceBooking;

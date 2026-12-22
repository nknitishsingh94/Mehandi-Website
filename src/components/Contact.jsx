import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Phone,
  Mail,
  MapPin,
  MessageSquare,
  Camera,
  Send,
  Loader2,
  CheckCircle
} from 'lucide-react';
import { SITE_DATA } from '../data';
import { parseApiResponse } from '../utils/parseApiResponse';

const API_URL = '/api';

const COUNTRY_CODES = [
  { code: '+91', name: 'India' },
  { code: '+1', name: 'USA/Canada' },
  { code: '+44', name: 'UK' },
  { code: '+971', name: 'UAE' },
  { code: '+61', name: 'Australia' },
  { code: '+966', name: 'Saudi Arabia' },
  { code: '+92', name: 'Pakistan' },
  { code: '+880', name: 'Bangladesh' },
  { code: '+65', name: 'Singapore' },
  { code: '+60', name: 'Malaysia' },
  { code: '+49', name: 'Germany' },
  { code: '+33', name: 'France' },
  { code: '+81', name: 'Japan' }
];

const Contact = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    countryCode: '+91',
    phone: '',
    date: '',
    message: ''
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/send-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        setSuccess(true);
        setFormData({
          name: '',
          email: '',
          countryCode: '+91',
          phone: '',
          date: '',
          message: ''
        });
        setTimeout(() => setSuccess(false), 5000);
      } else {
        const errorData = await parseApiResponse(response);
        throw new Error(errorData.error || 'Failed to send inquiry');
      }
    } catch (err) {
      console.error('Contact Error:', err);
      alert(err.message || 'Could not send your inquiry. Please try again or contact via WhatsApp.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="contact" className="section-padding contact-section">
      <div className="container">
        <div className="contact-grid">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            viewport={{ once: true }}
          >
            <span className="section-eyebrow">Book Your Date</span>
            <h2 className="section-title">Get In Touch</h2>
            <p className="section-subtitle">
              Ready to add timeless henna elegance to your celebration? Reach out directly or
              send your event details using the booking form.
            </p>

            <div className="contact-info-list">
              <a
                href={`tel:${SITE_DATA.phone.replace(/[^+\d]/g, '')}`}
                className="contact-info-card"
              >
                <div className="contact-info-icon">
                  <Phone size={20} />
                </div>
                <div>
                  <div className="contact-info-label">Phone</div>
                  <div className="contact-info-value">{SITE_DATA.phone}</div>
                </div>
              </a>

              <a href={`mailto:${SITE_DATA.email}`} className="contact-info-card">
                <div className="contact-info-icon">
                  <Mail size={20} />
                </div>
                <div>
                  <div className="contact-info-label">Email</div>
                  <div className="contact-info-value">{SITE_DATA.email}</div>
                </div>
              </a>

              <div className="contact-info-card">
                <div className="contact-info-icon">
                  <MapPin size={20} />
                </div>
                <div>
                  <div className="contact-info-label">Location</div>
                  <div className="contact-info-value">{SITE_DATA.location}</div>
                </div>
              </div>
            </div>

            <div className="contact-social-row">
              <a
                href={`https://instagram.com/${SITE_DATA.socials.instagram.replace('@', '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="contact-social-pill"
              >
                <Camera size={16} /> @{SITE_DATA.socials.instagram}
              </a>
              <a
                href={`https://wa.me/${SITE_DATA.phone.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="contact-social-pill"
              >
                <MessageSquare size={16} /> WhatsApp Us
              </a>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            viewport={{ once: true }}
            className="contact-form"
          >
            {success ? (
              <div className="contact-success-box">
                <CheckCircle size={56} color="#15803d" style={{ margin: '0 auto 16px' }} />
                <h3 className="text-3xl font-serif font-bold mb-2">Inquiry Sent!</h3>
                <p style={{ color: 'var(--text-light)' }}>
                  Thank you for reaching out. We will get back to you shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setSuccess(false)}
                  className="btn btn-outline mt-6"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="contact-form-row">
                  <div className="form-group">
                    <label htmlFor="contact-name">Full Name</label>
                    <input
                      id="contact-name"
                      type="text"
                      className="form-input"
                      placeholder="Your Name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="contact-email">Email Address</label>
                    <input
                      id="contact-email"
                      type="email"
                      className="form-input"
                      placeholder="Your Email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="contact-form-row">
                  <div className="form-group">
                    <label htmlFor="contact-phone">Mobile Number</label>
                    <div className="flex gap-2">
                      <select
                        className="form-input"
                        style={{ width: '115px', padding: '12px 8px', flexShrink: 0 }}
                        value={formData.countryCode}
                        onChange={(e) => setFormData({ ...formData, countryCode: e.target.value })}
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code} ({c.name})
                          </option>
                        ))}
                      </select>
                      <input
                        id="contact-phone"
                        type="tel"
                        className="form-input"
                        style={{ minWidth: 0, flex: 1 }}
                        placeholder="Mobile Number"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label htmlFor="contact-date">Occasion Date</label>
                    <input
                      id="contact-date"
                      type="date"
                      className="form-input"
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="contact-message">Your Message</label>
                  <textarea
                    id="contact-message"
                    className="form-input"
                    rows="4"
                    placeholder="Tell us about your ceremony, location, and design preferences..."
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    required
                  />
                </div>

                <button type="submit" className="btn btn-primary w-full" disabled={loading}>
                  {loading ? <Loader2 className="animate-spin" size={18} /> : <Send size={18} />}
                  {loading ? 'Sending Inquiry...' : 'Send Inquiry'}
                </button>
              </form>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default Contact;

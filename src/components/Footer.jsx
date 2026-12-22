import { Link } from 'react-router-dom';
import { Camera, MessageSquare, MapPin, Mail, Phone, Crown } from 'lucide-react';
import { SITE_DATA } from '../data';
import { useOwnerDevice } from '../utils/ownerAccess';

const Footer = () => {
  const { isOwnerDevice } = useOwnerDevice();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          {/* Brand Column */}
          <div>
            <div className="footer-brand-row">
              <div className="footer-logo-ring">
                <img src="/logo.png" alt={`${SITE_DATA.name} Logo`} />
              </div>
              <div>
                <div
                  className="font-serif font-bold tracking-wider"
                  style={{ fontSize: '1.55rem', color: 'var(--secondary-light)' }}
                >
                  {SITE_DATA.name.toUpperCase()}
                </div>
                <div style={{ fontSize: '0.74rem', letterSpacing: '0.16em', opacity: 0.6 }}>
                  MEHANDI ARTISTRY • EST. 2023
                </div>
              </div>
            </div>
            <p style={{ color: 'rgba(255,255,255,0.68)', lineHeight: '1.8', maxWidth: '340px' }}>
              Redefining mehandi artistry with elegance, passion, and tradition. Exquisite bridal
              and occasion henna designs crafted with 100% natural ingredients.
            </p>
          </div>

          {/* Navigation Column */}
          <div>
            <h4 className="footer-heading">Quick Links</h4>
            <div className="footer-link-stack">
              <a href="#home" className="footer-nav-link">Home</a>
              <a href="#services" className="footer-nav-link">Services</a>
              <a href="#gallery" className="footer-nav-link">Gallery</a>
              <a href="#advance-booking" className="footer-nav-link">Advance Booking (₹1k / ₹2k)</a>
              <a href="#reviews" className="footer-nav-link">Client Reviews</a>
              <a href="#about" className="footer-nav-link">About</a>
              <a href="#contact" className="footer-nav-link">Book Appointment</a>
            </div>
          </div>

          {/* Connect Column */}
          <div>
            <h4 className="footer-heading">Connect With Us</h4>
            <div className="footer-link-stack">
              <a
                href={`https://instagram.com/${SITE_DATA.socials.instagram.replace('@', '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-card"
              >
                <div
                  style={{
                    background:
                      'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
                    padding: '9px',
                    borderRadius: '10px',
                    display: 'flex'
                  }}
                >
                  <Camera size={18} />
                </div>
                <div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 600 }}>Instagram</div>
                  <div style={{ fontSize: '0.78rem', opacity: 0.65 }}>@{SITE_DATA.socials.instagram}</div>
                </div>
              </a>

              <a
                href={`https://wa.me/${SITE_DATA.phone.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-card"
              >
                <div
                  style={{
                    background: '#25D366',
                    padding: '9px',
                    borderRadius: '10px',
                    display: 'flex'
                  }}
                >
                  <MessageSquare size={18} />
                </div>
                <div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 600 }}>WhatsApp</div>
                  <div style={{ fontSize: '0.78rem', opacity: 0.65 }}>Chat with Mohit</div>
                </div>
              </a>

              <div className="flex flex-col gap-1 mt-2" style={{ opacity: 0.78, fontSize: '0.88rem' }}>
                <div className="flex items-center gap-2">
                  <Phone size={15} color="#E8C776" /> {SITE_DATA.phone}
                </div>
                <div className="flex items-center gap-2">
                  <Mail size={15} color="#E8C776" /> {SITE_DATA.email}
                </div>
                <div className="flex items-center gap-2">
                  <MapPin size={15} color="#E8C776" /> {SITE_DATA.location}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <p style={{ opacity: 0.55, fontSize: '0.84rem' }}>
            &copy; {new Date().getFullYear()} {SITE_DATA.name}. All rights reserved.
          </p>
          {isOwnerDevice && (
            <Link
              to="/super-admin"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.82rem',
                color: 'var(--secondary-light)',
                padding: '6px 14px',
                borderRadius: '999px',
                border: '1px solid rgba(232, 199, 118, 0.25)',
                background: 'rgba(200, 155, 60, 0.08)'
              }}
            >
              <Crown size={14} /> Owner Super Admin
            </Link>
          )}
        </div>
      </div>
    </footer>
  );
};

export default Footer;

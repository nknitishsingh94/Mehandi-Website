import { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { SITE_DATA } from '../data';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { name: 'Home', href: '#home' },
    { name: 'Services', href: '#services' },
    { name: 'Gallery', href: '#gallery' },
    { name: 'Advance Pay', href: '#advance-booking' },
    { name: 'Reviews', href: '#reviews' },
    { name: 'About', href: '#about' },
    { name: 'Contact', href: '#contact' }
  ];

  return (
    <>
      <div className="navbar-wrapper">
        <nav className={`navbar ${scrolled ? 'nav-scrolled' : ''}`}>
          <div className="nav-inner">
            <a href="#home" className="nav-brand">
              <div className="nav-logo-ring">
                <img src="/logo.png" alt={`${SITE_DATA.name} Logo`} />
              </div>
              <div>
                <span className="nav-brand-name">{SITE_DATA.name}</span>
                <span className="nav-brand-tag">Mehandi Artistry</span>
              </div>
            </a>

            {/* Desktop Menu */}
            <div className="nav-links">
              {navLinks.map((link) => (
                <a key={link.name} href={link.href} className="nav-link">
                  {link.name}
                </a>
              ))}
              <a href="#advance-booking" className="btn btn-primary btn-sm">
                Book Now
              </a>
            </div>

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setIsOpen(true)}
              className="mobile-toggle-btn"
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
          </div>
        </nav>
      </div>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="mobile-overlay"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="mobile-sidebar"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="nav-brand">
                  <div className="nav-logo-ring" style={{ width: '38px', height: '38px' }}>
                    <img src="/logo.png" alt={`${SITE_DATA.name} Logo`} />
                  </div>
                  <div>
                    <span className="nav-brand-name" style={{ fontSize: '1.1rem' }}>
                      {SITE_DATA.name}
                    </span>
                    <span className="nav-brand-tag">Mehandi Artistry</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close menu"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-dark)',
                    cursor: 'pointer',
                    padding: '4px'
                  }}
                >
                  <X size={22} />
                </button>
              </div>

              <div className="flex flex-col">
                {navLinks.map((link) => (
                  <a
                    key={link.name}
                    href={link.href}
                    onClick={() => setIsOpen(false)}
                    className="mobile-nav-link"
                  >
                    {link.name}
                  </a>
                ))}
                <a
                  href="#advance-booking"
                  onClick={() => setIsOpen(false)}
                  className="btn btn-primary mt-6"
                >
                  Book Now
                </a>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;

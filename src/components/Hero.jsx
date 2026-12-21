import { motion } from 'framer-motion';
import { Calendar, Images, Leaf, Sparkles, Award } from 'lucide-react';
import { SITE_DATA } from '../data';

const Hero = () => {
  const highlight = SITE_DATA.hero.highlight;
  const titleParts = SITE_DATA.hero.title.split(highlight);

  return (
    <section
      id="home"
      className="hero-section"
      style={{ backgroundImage: 'url(/mehandi_hero.png)', backgroundColor: '#140c08' }}
    >
      <div className="hero-overlay" />
      <div className="container">
        <div className="hero-content">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="hero-logo-badge"
          >
            <div className="hero-logo-img-wrap">
              <img src="/logo.png" alt={`${SITE_DATA.name} Logo`} />
            </div>
            <span className="hero-eyebrow-text">Bridal &amp; Occasion Henna • Est. 2023</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15 }}
            className="hero-title"
          >
            {titleParts.length > 1 ? (
              <>
                {titleParts[0]}
                <span className="hero-title-highlight">{highlight}</span>
                {titleParts.slice(1).join(highlight)}
              </>
            ) : (
              SITE_DATA.hero.title
            )}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="hero-description"
          >
            {SITE_DATA.hero.description}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.45 }}
            className="hero-actions"
          >
            <a href="#advance-booking" className="btn btn-gold">
              <Calendar size={18} /> Book Advance Slot
            </a>
            <a href="#gallery" className="btn btn-glass">
              <Images size={18} /> View Gallery
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.9, delay: 0.6 }}
            className="hero-highlights"
          >
            <div className="hero-highlight-item">
              <Leaf size={16} color="#E8C776" /> 100% Organic Henna
            </div>
            <div className="hero-highlight-item">
              <Sparkles size={16} color="#E8C776" /> Custom Bridal Patterns
            </div>
            <div className="hero-highlight-item">
              <Award size={16} color="#E8C776" /> Rich Deep Stain
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default Hero;

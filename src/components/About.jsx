import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { SITE_DATA } from '../data';

const About = () => {
  const [happyBrides, setHappyBrides] = useState(null);

  useEffect(() => {
    let active = true;
    const fetchStats = async () => {
      try {
        const response = await fetch('/api/stats');
        const data = await response.json();
        if (active && typeof data.happyBrides === 'number' && data.happyBrides > 0) {
          setHappyBrides(`${data.happyBrides}+`);
        }
      } catch {
        // Fallback to SITE_DATA default stat
      }
    };
    fetchStats();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section id="about" className="section-padding about-section">
      <div className="container">
        <div className="about-grid">
          <motion.div
            initial={{ opacity: 0, x: -36 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.75 }}
            viewport={{ once: true }}
          >
            <div className="about-visual-wrap">
              <div className="about-frame-accent" />
              <div className="about-image-card">
                <img src="/mehandi_hero.png" alt="About Mohit" />
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 36 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.75 }}
            viewport={{ once: true }}
          >
            <span className="section-eyebrow">{SITE_DATA.about.subtitle}</span>
            <h2 className="section-title">{SITE_DATA.about.title}</h2>

            <div className="about-paragraphs">
              {SITE_DATA.about.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>

            <div className="about-stats-grid">
              {SITE_DATA.about.stats.map((stat) => {
                const displayValue =
                  stat.label === 'Happy Brides' && happyBrides ? happyBrides : stat.value;
                return (
                  <div key={stat.label} className="about-stat-card">
                    <h3 className="about-stat-value">{displayValue}</h3>
                    <p className="about-stat-label">{stat.label}</p>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default About;

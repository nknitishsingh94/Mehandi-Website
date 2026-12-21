import { motion } from 'framer-motion';
import { Heart, Sparkles, Star } from 'lucide-react';
import { SITE_DATA } from '../data';

const iconMap = {
  Heart: <Heart size={28} />,
  Sparkles: <Sparkles size={28} />,
  Star: <Star size={28} />
};

const Services = () => {
  return (
    <section id="services" className="section-padding services-section">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">What We Offer</span>
          <h2 className="section-title">Our Special Services</h2>
          <p className="section-subtitle">
            We offer bespoke Mehandi artistry tailored to your traditions, outfit styling, and
            celebration moments.
          </p>
          <div className="gold-divider" />
        </div>

        <div className="services-grid">
          {SITE_DATA.services.map((service, index) => (
            <motion.div
              key={service.title}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: index * 0.1 }}
              viewport={{ once: true }}
              className="service-card"
            >
              <div className="service-icon-wrap">
                {iconMap[service.icon] || <Star size={28} />}
              </div>
              <h3 className="service-card-title">{service.title}</h3>
              <p className="service-card-desc">{service.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Services;

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X, Loader2, Lock, Crown, Play } from 'lucide-react';
import { SITE_DATA } from '../data';

const API_URL = '/api';

const isVideoMedia = (item) => {
  if (item?.mediaType === 'video') return true;
  const src = String(item?.src || '');
  return /^data:video\//i.test(src) || /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(src);
};

const Gallery = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeItem, setActiveItem] = useState(null);

  useEffect(() => {
    let active = true;
    const loadDesigns = async () => {
      try {
        const response = await fetch(`${API_URL}/designs`);
        const data = await response.json();
        const dynamicItems = Array.isArray(data) ? data : [];
        if (active) setItems([...SITE_DATA.gallery, ...dynamicItems]);
      } catch (err) {
        console.error('Error fetching designs:', err);
        if (active) setItems(SITE_DATA.gallery);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDesigns();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!activeItem) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActiveItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeItem]);

  return (
    <section id="gallery" className="section-padding" style={{ backgroundColor: '#fff' }}>
      <div className="container">
        <div className="flex justify-between items-center mb-8" style={{ flexWrap: 'wrap', gap: '1rem' }}>
          <div className="text-left flex items-center gap-4" style={{ flexWrap: 'wrap' }}>
            <div>
              <h2 className="text-4xl font-serif font-bold mb-2">Our Masterpieces</h2>
              <p style={{ color: 'var(--text-light)', maxWidth: '600px' }}>
                A curated collection of our finest works.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {/* Admin Action Button */}
              <Link
                to="/admin"
                className="flex items-center justify-center"
                style={{
                  background: 'var(--white)',
                  border: '1px solid var(--primary)',
                  borderRadius: '50%',
                  width: '45px',
                  height: '45px',
                  cursor: 'pointer',
                  color: 'var(--primary)',
                  transition: 'all 0.3s ease',
                  position: 'relative',
                  zIndex: 10,
                  boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                title="Admin Login"
              >
                <Lock size={20} />
              </Link>

              {/* Owner-Only Super Admin Action Button */}
              <Link
                to="/super-admin"
                className="flex items-center gap-1"
                style={{
                  background: 'linear-gradient(135deg, #8b4513 0%, #d4af37 100%)',
                  border: '1px solid #d4af37',
                  borderRadius: '999px',
                  height: '45px',
                  padding: '0 16px',
                  cursor: 'pointer',
                  color: '#fff',
                  fontSize: '0.85rem',
                  fontWeight: '600',
                  position: 'relative',
                  zIndex: 10,
                  boxShadow: '0 4px 14px rgba(139, 69, 19, 0.25)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                title="Owner Super Admin (Add Images & Videos Only)"
              >
                <Crown size={17} />
                <span>Owner</span>
              </Link>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="animate-spin text-primary" size={40} />
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-4">
            {items.map((item, index) => {
              const isVideo = isVideoMedia(item);
              return (
                <div
                  key={item._id || index}
                  className="gallery-item"
                  onClick={() => setActiveItem(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveItem(item);
                    }
                  }}
                >
                  {isVideo ? (
                    <>
                      <video
                        src={item.src}
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
                        onMouseLeave={(e) => e.currentTarget.pause()}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          top: '14px',
                          right: '14px',
                          background: 'rgba(12, 10, 9, 0.78)',
                          color: '#d4af37',
                          border: '1px solid rgba(212, 175, 55, 0.45)',
                          borderRadius: '999px',
                          padding: '6px 12px',
                          fontSize: '0.78rem',
                          fontWeight: '600',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          zIndex: 5
                        }}
                      >
                        <Play size={13} fill="#d4af37" /> Video
                      </span>
                    </>
                  ) : (
                    <img src={item.src} alt={item.title} />
                  )}
                  <div className="gallery-overlay">
                    <h4 className="text-white font-serif text-2xl" style={{ fontSize: '1.2rem' }}>
                      {item.title}
                    </h4>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Lightbox Modal for Full Image / Video Playback */}
      {activeItem && (
        <div
          onClick={() => setActiveItem(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(12, 10, 9, 0.88)',
            backdropFilter: 'blur(6px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: '900px',
              width: '100%',
              background: '#1c1917',
              borderRadius: '20px',
              border: '1px solid rgba(212, 175, 55, 0.3)',
              padding: '16px',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.6)'
            }}
          >
            <button
              type="button"
              onClick={() => setActiveItem(null)}
              aria-label="Close preview"
              style={{
                position: 'absolute',
                top: '-14px',
                right: '-14px',
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                border: '1px solid #d4af37',
                background: '#0c0a09',
                color: '#d4af37',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                zIndex: 2
              }}
            >
              <X size={20} />
            </button>

            {isVideoMedia(activeItem) ? (
              <video
                src={activeItem.src}
                controls
                autoPlay
                playsInline
                style={{
                  width: '100%',
                  maxHeight: '75vh',
                  borderRadius: '14px',
                  background: '#000',
                  display: 'block'
                }}
              />
            ) : (
              <img
                src={activeItem.src}
                alt={activeItem.title}
                style={{
                  width: '100%',
                  maxHeight: '75vh',
                  objectFit: 'contain',
                  borderRadius: '14px',
                  background: '#000',
                  display: 'block'
                }}
              />
            )}

            <div style={{ padding: '14px 6px 4px', color: '#fafaf9', textAlign: 'center' }}>
              <h4 className="font-serif" style={{ fontSize: '1.25rem', color: '#d4af37' }}>
                {activeItem.title}
              </h4>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default Gallery;

import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  X,
  Loader2,
  Crown,
  Play,
  Image as ImageIcon,
  Video,
  ChevronLeft,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { SITE_DATA } from '../data';
import { useOwnerDevice } from '../utils/ownerAccess';

const API_URL = '/api';

const isVideoMedia = (item) => {
  if (item?.mediaType === 'video') return true;
  const src = String(item?.src || '');
  return /^data:video\//i.test(src) || /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(src);
};

const Gallery = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [activeIndex, setActiveIndex] = useState(-1);
  const { isOwnerDevice } = useOwnerDevice();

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

  const counts = useMemo(() => {
    let videos = 0;
    let images = 0;
    for (const item of items) {
      if (isVideoMedia(item)) videos += 1;
      else images += 1;
    }
    return { all: items.length, image: images, video: videos };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) =>
      filter === 'video' ? isVideoMedia(item) : !isVideoMedia(item)
    );
  }, [items, filter]);

  const activeItem = activeIndex >= 0 && activeIndex < filteredItems.length ? filteredItems[activeIndex] : null;

  useEffect(() => {
    if (!activeItem) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActiveIndex(-1);
      if (e.key === 'ArrowRight' && filteredItems.length > 1) {
        setActiveIndex((prev) => (prev + 1) % filteredItems.length);
      }
      if (e.key === 'ArrowLeft' && filteredItems.length > 1) {
        setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeItem, filteredItems.length]);

  return (
    <section id="gallery" className="section-padding gallery-section">
      <div className="container">
        <div className="gallery-header-row">
          <div>
            <span className="section-eyebrow">Portfolio</span>
            <h2 className="section-title" style={{ marginBottom: '8px' }}>
              Our Masterpieces
            </h2>
            <p className="section-subtitle" style={{ maxWidth: '560px' }}>
              Explore our signature bridal patterns, contemporary Arabic motifs, and henna reels.
            </p>
          </div>

          {isOwnerDevice && (
            <div className="gallery-portal-actions">
              <Link
                to="/super-admin"
                className="owner-portal-pill"
                title="Owner Super Admin (Add Images & Videos Only)"
              >
                <Crown size={16} />
                <span>Owner Studio</span>
              </Link>
            </div>
          )}
        </div>

        <div className="gallery-controls-row">
          <div className="gallery-filter-pills" role="tablist" aria-label="Filter gallery media">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
              className={`gallery-filter-btn ${filter === 'all' ? 'active' : ''}`}
              onClick={() => {
                setFilter('all');
                setActiveIndex(-1);
              }}
            >
              <Sparkles size={14} /> All ({counts.all})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'image'}
              className={`gallery-filter-btn ${filter === 'image' ? 'active' : ''}`}
              onClick={() => {
                setFilter('image');
                setActiveIndex(-1);
              }}
            >
              <ImageIcon size={14} /> Photos ({counts.image})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'video'}
              className={`gallery-filter-btn ${filter === 'video' ? 'active' : ''}`}
              onClick={() => {
                setFilter('video');
                setActiveIndex(-1);
              }}
            >
              <Video size={14} /> Videos ({counts.video})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="animate-spin text-primary" size={40} />
          </div>
        ) : filteredItems.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '56px 20px',
              background: 'var(--bg-creme)',
              borderRadius: '22px',
              border: '1px solid var(--border-soft)',
              color: 'var(--text-light)'
            }}
          >
            <p style={{ fontSize: '1.05rem', marginBottom: '12px' }}>
              No {filter === 'video' ? 'videos' : 'photos'} added yet in this category.
            </p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setFilter('all')}
            >
              Show All Works
            </button>
          </div>
        ) : (
          <div className="gallery-grid">
            {filteredItems.map((item, index) => {
              const isVideo = isVideoMedia(item);
              return (
                <motion.div
                  key={item._id || `${item.title}-${index}`}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: Math.min(index * 0.05, 0.25) }}
                  viewport={{ once: true }}
                  className="gallery-item"
                  onClick={() => setActiveIndex(index)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveIndex(index);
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
                      <span className="gallery-media-badge">
                        <Video size={12} /> Video
                      </span>
                      <span className="gallery-play-center">
                        <Play size={22} fill="currentColor" style={{ marginLeft: '2px' }} />
                      </span>
                    </>
                  ) : (
                    <img src={item.src} alt={item.title} loading="lazy" />
                  )}
                  <div className="gallery-overlay">
                    <h4 className="gallery-item-title">{item.title}</h4>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Lightbox Modal for Full Image / Video Playback */}
      {activeItem && (
        <div
          onClick={() => setActiveIndex(-1)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(14, 10, 8, 0.9)',
            backdropFilter: 'blur(8px)',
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
              maxWidth: '920px',
              width: '100%',
              background: '#1a1512',
              borderRadius: '22px',
              border: '1px solid rgba(232, 199, 118, 0.35)',
              padding: '16px',
              boxShadow: '0 28px 70px rgba(0, 0, 0, 0.65)'
            }}
          >
            <button
              type="button"
              onClick={() => setActiveIndex(-1)}
              aria-label="Close preview"
              style={{
                position: 'absolute',
                top: '-14px',
                right: '-14px',
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                border: '1px solid #d4af37',
                background: '#0c0a09',
                color: '#d4af37',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                zIndex: 3
              }}
            >
              <X size={20} />
            </button>

            {filteredItems.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous item"
                  onClick={() =>
                    setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length)
                  }
                  style={{
                    position: 'absolute',
                    left: '26px',
                    top: '45%',
                    transform: 'translateY(-50%)',
                    width: '42px',
                    height: '42px',
                    borderRadius: '50%',
                    border: '1px solid rgba(232, 199, 118, 0.4)',
                    background: 'rgba(14, 10, 8, 0.72)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    zIndex: 2
                  }}
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  aria-label="Next item"
                  onClick={() => setActiveIndex((prev) => (prev + 1) % filteredItems.length)}
                  style={{
                    position: 'absolute',
                    right: '26px',
                    top: '45%',
                    transform: 'translateY(-50%)',
                    width: '42px',
                    height: '42px',
                    borderRadius: '50%',
                    border: '1px solid rgba(232, 199, 118, 0.4)',
                    background: 'rgba(14, 10, 8, 0.72)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    zIndex: 2
                  }}
                >
                  <ChevronRight size={22} />
                </button>
              </>
            )}

            {isVideoMedia(activeItem) ? (
              <video
                key={activeItem.src}
                src={activeItem.src}
                controls
                autoPlay
                playsInline
                style={{
                  width: '100%',
                  maxHeight: '74vh',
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
                  maxHeight: '74vh',
                  objectFit: 'contain',
                  borderRadius: '14px',
                  background: '#000',
                  display: 'block'
                }}
              />
            )}

            <div
              style={{
                padding: '14px 8px 4px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px'
              }}
            >
              <h4 className="font-serif" style={{ fontSize: '1.25rem', color: '#E8C776' }}>
                {activeItem.title}
              </h4>
              <span style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.6)' }}>
                {activeIndex + 1} / {filteredItems.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default Gallery;

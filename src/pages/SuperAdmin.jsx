import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Crown,
  Image as ImageIcon,
  Video,
  Upload,
  Link2,
  CheckCircle,
  AlertCircle,
  LogOut,
  Loader2,
  Eye,
  EyeOff,
  ArrowLeft,
  Sparkles,
  X
} from 'lucide-react';

const TOKEN_STORAGE_KEY = 'superAdminToken';
const MAX_VIDEO_BYTES = 3.2 * 1024 * 1024;
const MAX_DATA_URL_LENGTH = 4.8 * 1024 * 1024;
const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/avif';
const VIDEO_ACCEPT = 'video/mp4,video/webm,video/quicktime,video/ogg';

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read the selected file.'));
    reader.readAsDataURL(file);
  });

const compressImageToDataUrl = async (file) => {
  const rawDataUrl = await readFileAsDataUrl(file);
  if (file.type === 'image/gif' || (file.size <= 900 * 1024 && rawDataUrl.length <= MAX_DATA_URL_LENGTH)) {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDimension = 1600;
      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const targetMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      let compressed = canvas.toDataURL(targetMime, 0.84);
      if (compressed.length > MAX_DATA_URL_LENGTH) {
        compressed = canvas.toDataURL('image/jpeg', 0.72);
      }
      resolve(compressed);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
};

function SuperAdmin() {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Strictly Image & Video adding state
  const [mediaType, setMediaType] = useState('image');
  const [inputMode, setInputMode] = useState('upload');
  const [title, setTitle] = useState('');
  const [mediaSrc, setMediaSrc] = useState('');
  const [fileLabel, setFileLabel] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [processingFile, setProcessingFile] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [sessionAdded, setSessionAdded] = useState([]);

  const fileInputRef = useRef(null);

  useEffect(() => {
    const verifyExistingSession = async () => {
      if (!token) {
        setVerifying(false);
        return;
      }
      try {
        const res = await fetch('/api/super-admin/verify', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          setIsAuthenticated(true);
        } else {
          sessionStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken('');
        }
      } catch {
        sessionStorage.removeItem(TOKEN_STORAGE_KEY);
        setToken('');
      } finally {
        setVerifying(false);
      }
    };

    verifyExistingSession();
  }, [token]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const res = await fetch('/api/super-admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        setLoginError(data.error || 'Incorrect owner password.');
        return;
      }
      sessionStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      setToken(data.token);
      setIsAuthenticated(true);
      setPassword('');
    } catch {
      setLoginError('Unable to reach server. Please ensure the backend is running.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
    setIsAuthenticated(false);
    setMediaSrc('');
    setFileLabel('');
    setTitle('');
    setFeedback({ type: '', message: '' });
  };

  const switchMediaType = (nextType) => {
    setMediaType(nextType);
    setMediaSrc('');
    setFileLabel('');
    setFeedback({ type: '', message: '' });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const switchInputMode = (nextMode) => {
    setInputMode(nextMode);
    setMediaSrc('');
    setFileLabel('');
    setFeedback({ type: '', message: '' });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSelectedFile = async (file) => {
    if (!file) return;
    setFeedback({ type: '', message: '' });

    const isImageFile = file.type.startsWith('image/');
    const isVideoFile = file.type.startsWith('video/');

    if (mediaType === 'image' && !isImageFile) {
      setFeedback({
        type: 'error',
        message: 'Only image files (JPG, PNG, WEBP, GIF) are allowed in the Add Image tab.'
      });
      return;
    }

    if (mediaType === 'video' && !isVideoFile) {
      setFeedback({
        type: 'error',
        message: 'Only video files (MP4, WEBM, MOV, OGG) are allowed in the Add Video tab.'
      });
      return;
    }

    if (mediaType === 'video' && file.size > MAX_VIDEO_BYTES) {
      setFeedback({
        type: 'error',
        message: 'Direct video upload supports clips up to 3.2 MB. For larger HD videos, use the Paste URL option.'
      });
      return;
    }

    setProcessingFile(true);
    try {
      const dataUrl =
        mediaType === 'image'
          ? await compressImageToDataUrl(file)
          : await readFileAsDataUrl(file);

      if (dataUrl.length > MAX_DATA_URL_LENGTH) {
        setFeedback({
          type: 'error',
          message: 'Processed file exceeds size limit. Please choose a smaller file or use a direct URL.'
        });
        return;
      }

      setMediaSrc(dataUrl);
      setFileLabel(file.name);
      if (!title.trim()) {
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
        if (cleanName) setTitle(cleanName.slice(0, 80));
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not process this file.' });
    } finally {
      setProcessingFile(false);
    }
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', message: '' });

    if (!title.trim()) {
      setFeedback({ type: 'error', message: 'Please enter a title for this design.' });
      return;
    }
    if (!mediaSrc.trim()) {
      setFeedback({
        type: 'error',
        message: `Please ${inputMode === 'upload' ? 'upload a file' : 'paste a direct URL'} first.`
      });
      return;
    }

    setPublishing(true);
    try {
      const res = await fetch('/api/super-admin/media', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: title.trim(),
          src: mediaSrc.trim(),
          mediaType
        })
      });

      const data = await res.json();
      if (res.status === 401) {
        handleLogout();
        setLoginError('Owner session expired. Please log in again.');
        return;
      }

      if (!res.ok) {
        setFeedback({ type: 'error', message: data.error || 'Failed to publish media.' });
        return;
      }

      setSessionAdded((prev) => [
        {
          id: data.design?._id || Date.now(),
          title: data.design?.title || title.trim(),
          src: data.design?.src || mediaSrc.trim(),
          mediaType: data.design?.mediaType || mediaType
        },
        ...prev
      ]);
      setTitle('');
      setMediaSrc('');
      setFileLabel('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFeedback({
        type: 'success',
        message: `${mediaType === 'video' ? 'Video' : 'Image'} added to Gallery successfully!`
      });
    } catch {
      setFeedback({ type: 'error', message: 'Network error while saving. Please try again.' });
    } finally {
      setPublishing(false);
    }
  };

  const styles = `
    .sa-page {
      min-height: 100vh;
      background: radial-gradient(circle at top right, #231810 0%, #0c0a09 55%);
      color: #fafaf9;
      font-family: 'Inter', sans-serif;
    }
    .sa-center-wrap {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .sa-login-card {
      width: 100%;
      max-width: 430px;
      background: #1c1917;
      border: 1px solid rgba(212, 175, 55, 0.28);
      border-radius: 24px;
      padding: 40px 32px;
      box-shadow: 0 25px 60px rgba(0, 0, 0, 0.6);
      text-align: center;
    }
    .sa-owner-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(212, 175, 55, 0.14);
      border: 1px solid rgba(212, 175, 55, 0.35);
      color: #e7c555;
      font-size: 0.78rem;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 16px;
    }
    .sa-login-title {
      font-family: 'Playfair Display', serif;
      font-size: 2rem;
      color: #d4af37;
      margin-bottom: 8px;
    }
    .sa-login-sub {
      color: #a8a29e;
      font-size: 0.92rem;
      margin-bottom: 28px;
    }
    .sa-field-group {
      text-align: left;
      margin-bottom: 18px;
    }
    .sa-label {
      display: block;
      color: #e7e5e4;
      font-size: 0.85rem;
      font-weight: 500;
      margin-bottom: 8px;
    }
    .sa-input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }
    .sa-input {
      width: 100%;
      background: #0c0a09;
      border: 1px solid #44403c;
      color: #fafaf9;
      padding: 13px 16px;
      border-radius: 12px;
      font-size: 0.98rem;
      font-family: inherit;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .sa-input:focus {
      outline: none;
      border-color: #d4af37;
      box-shadow: 0 0 0 3px rgba(212, 175, 55, 0.16);
    }
    .sa-eye-btn {
      position: absolute;
      right: 12px;
      background: none;
      border: none;
      color: #a8a29e;
      cursor: pointer;
      display: flex;
      padding: 4px;
    }
    .sa-eye-btn:hover { color: #d4af37; }
    .sa-btn-gold {
      width: 100%;
      background: linear-gradient(135deg, #8b4513 0%, #d4af37 100%);
      color: #ffffff;
      font-weight: 600;
      font-size: 1rem;
      padding: 14px 20px;
      border: none;
      border-radius: 12px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: opacity 0.2s, transform 0.15s;
    }
    .sa-btn-gold:hover:not(:disabled) {
      opacity: 0.94;
      transform: translateY(-1px);
    }
    .sa-btn-gold:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .sa-back-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: #a8a29e;
      font-size: 0.88rem;
      margin-top: 20px;
      transition: color 0.2s;
    }
    .sa-back-link:hover { color: #d4af37; }
    .sa-nav {
      background: rgba(28, 25, 23, 0.95);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid #2e2a24;
      padding: 16px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      position: sticky;
      top: 0;
      z-index: 50;
    }
    .sa-nav-brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .sa-nav-icon {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: linear-gradient(135deg, #8b4513 0%, #d4af37 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
    }
    .sa-nav-title {
      font-family: 'Playfair Display', serif;
      font-size: 1.35rem;
      color: #d4af37;
      margin: 0;
    }
    .sa-nav-sub {
      font-size: 0.78rem;
      color: #a8a29e;
    }
    .sa-nav-actions {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .sa-pill-link {
      padding: 8px 16px;
      border-radius: 999px;
      border: 1px solid #44403c;
      color: #e7e5e4;
      font-size: 0.86rem;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: border-color 0.2s, color 0.2s;
    }
    .sa-pill-link:hover {
      border-color: #d4af37;
      color: #d4af37;
    }
    .sa-logout-btn {
      background: none;
      border: none;
      color: #a8a29e;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.9rem;
    }
    .sa-logout-btn:hover { color: #ef4444; }
    .sa-main {
      max-width: 780px;
      margin: 0 auto;
      padding: 36px 20px 64px;
    }
    .sa-studio-card {
      background: #1c1917;
      border: 1px solid #2e2a24;
      border-radius: 24px;
      padding: 32px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.4);
    }
    .sa-studio-header {
      margin-bottom: 24px;
    }
    .sa-studio-header h2 {
      font-family: 'Playfair Display', serif;
      font-size: 1.75rem;
      color: #fafaf9;
      margin-bottom: 6px;
    }
    .sa-studio-header p {
      color: #a8a29e;
      font-size: 0.92rem;
    }
    .sa-type-tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 22px;
    }
    .sa-type-tab {
      background: #0c0a09;
      border: 1px solid #35302c;
      color: #a8a29e;
      padding: 14px 16px;
      border-radius: 14px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      font-weight: 600;
      font-size: 0.96rem;
      transition: all 0.2s;
    }
    .sa-type-tab.active {
      background: rgba(212, 175, 55, 0.14);
      border-color: #d4af37;
      color: #f3d26b;
      box-shadow: 0 0 0 1px rgba(212, 175, 55, 0.2);
    }
    .sa-mode-switch {
      display: inline-flex;
      background: #0c0a09;
      padding: 4px;
      border-radius: 12px;
      border: 1px solid #2e2a24;
      margin-bottom: 18px;
      gap: 4px;
    }
    .sa-mode-btn {
      background: transparent;
      border: none;
      color: #a8a29e;
      padding: 8px 16px;
      border-radius: 9px;
      cursor: pointer;
      font-size: 0.86rem;
      font-weight: 500;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all 0.2s;
    }
    .sa-mode-btn.active {
      background: #292524;
      color: #d4af37;
    }
    .sa-dropzone {
      border: 2px dashed #44403c;
      border-radius: 16px;
      padding: 30px 20px;
      text-align: center;
      background: rgba(12, 10, 9, 0.65);
      cursor: pointer;
      transition: border-color 0.2s, background 0.2s;
      margin-bottom: 18px;
    }
    .sa-dropzone.dragging, .sa-dropzone:hover {
      border-color: #d4af37;
      background: rgba(212, 175, 55, 0.06);
    }
    .sa-dropzone-icon {
      width: 48px;
      height: 48px;
      margin: 0 auto 10px;
      border-radius: 50%;
      background: rgba(212, 175, 55, 0.12);
      color: #d4af37;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .sa-hint {
      color: #a8a29e;
      font-size: 0.8rem;
      margin-top: 6px;
    }
    .sa-preview-box {
      position: relative;
      border-radius: 16px;
      overflow: hidden;
      border: 1px solid #44403c;
      background: #0c0a09;
      margin-bottom: 20px;
    }
    .sa-preview-media {
      width: 100%;
      max-height: 320px;
      object-fit: contain;
      display: block;
      background: #000;
    }
    .sa-preview-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 14px;
      background: #171412;
      border-top: 1px solid #2e2a24;
      font-size: 0.82rem;
      color: #d6d3d1;
    }
    .sa-clear-btn {
      background: none;
      border: none;
      color: #a8a29e;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.82rem;
    }
    .sa-clear-btn:hover { color: #ef4444; }
    .sa-alert {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px 14px;
      border-radius: 12px;
      font-size: 0.88rem;
      margin-bottom: 18px;
      text-align: left;
    }
    .sa-alert.error {
      background: rgba(239, 68, 68, 0.12);
      border: 1px solid rgba(239, 68, 68, 0.35);
      color: #fca5a5;
    }
    .sa-alert.success {
      background: rgba(34, 197, 94, 0.12);
      border: 1px solid rgba(34, 197, 94, 0.35);
      color: #86efac;
    }
    .sa-session-list {
      margin-top: 28px;
    }
    .sa-session-title {
      font-size: 0.9rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #a8a29e;
      margin-bottom: 14px;
    }
    .sa-session-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 14px;
    }
    .sa-session-card {
      background: #1c1917;
      border: 1px solid #2e2a24;
      border-radius: 14px;
      overflow: hidden;
    }
    .sa-session-thumb {
      width: 100%;
      height: 140px;
      object-fit: cover;
      display: block;
      background: #000;
    }
    .sa-session-meta {
      padding: 10px 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .sa-session-name {
      font-size: 0.85rem;
      color: #fafaf9;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .sa-type-pill {
      font-size: 0.7rem;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(212, 175, 55, 0.15);
      color: #e7c555;
      text-transform: uppercase;
      flex-shrink: 0;
    }
    @media (max-width: 600px) {
      .sa-studio-card { padding: 22px 18px; }
      .sa-type-tabs { grid-template-columns: 1fr; }
    }
  `;

  if (verifying) {
    return (
      <div className="sa-page">
        <style dangerouslySetInnerHTML={{ __html: styles }} />
        <div className="sa-center-wrap">
          <div style={{ textAlign: 'center', color: '#d4af37' }}>
            <Loader2 size={36} className="animate-spin" style={{ margin: '0 auto 12px' }} />
            <p>Verifying Owner Access...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="sa-page">
        <style dangerouslySetInnerHTML={{ __html: styles }} />
        <div className="sa-center-wrap">
          <div className="sa-login-card">
            <div className="sa-owner-badge">
              <Crown size={14} /> Owner Only Access
            </div>
            <h1 className="sa-login-title">Super Admin</h1>
            <p className="sa-login-sub">
              Restricted to Mohit Mehandi Owner • Upload Images &amp; Videos Only
            </p>

            {loginError && (
              <div className="sa-alert error">
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLogin}>
              <div className="sa-field-group">
                <label className="sa-label" htmlFor="owner-password">
                  Owner Password
                </label>
                <div className="sa-input-wrap">
                  <input
                    id="owner-password"
                    type={showPassword ? 'text' : 'password'}
                    className="sa-input"
                    style={{ paddingRight: '44px' }}
                    placeholder="Enter owner password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoFocus
                  />
                  <button
                    type="button"
                    className="sa-eye-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="sa-btn-gold" disabled={loginLoading}>
                {loginLoading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" /> Unlocking...
                  </>
                ) : (
                  <>
                    <Crown size={18} /> Enter Super Admin
                  </>
                )}
              </button>
            </form>

            <Link to="/" className="sa-back-link">
              <ArrowLeft size={16} /> Back to Mohit Mehandi
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="sa-page">
      <style dangerouslySetInnerHTML={{ __html: styles }} />

      <nav className="sa-nav">
        <div className="sa-nav-brand">
          <div className="sa-nav-icon">
            <Crown size={20} />
          </div>
          <div>
            <h1 className="sa-nav-title">Super Admin</h1>
            <div className="sa-nav-sub">Owner Only • Add Images &amp; Videos Only</div>
          </div>
        </div>

        <div className="sa-nav-actions">
          <Link to="/" className="sa-pill-link">
            <Sparkles size={15} /> View Website
          </Link>
          <button type="button" onClick={handleLogout} className="sa-logout-btn">
            <LogOut size={17} /> Logout
          </button>
        </div>
      </nav>

      <main className="sa-main">
        <section className="sa-studio-card">
          <div className="sa-studio-header">
            <div className="sa-owner-badge" style={{ marginBottom: '12px' }}>
              <Crown size={13} /> Owner Media Studio
            </div>
            <h2>Add Image or Video</h2>
            <p>
              Upload a Mehandi photo or video from your device, or paste a direct image/video link
              to publish it straight to the gallery.
            </p>
          </div>

          {/* Media Type Selector: Strictly Image or Video */}
          <div className="sa-type-tabs" role="tablist" aria-label="Media type">
            <button
              type="button"
              role="tab"
              aria-selected={mediaType === 'image'}
              className={`sa-type-tab ${mediaType === 'image' ? 'active' : ''}`}
              onClick={() => switchMediaType('image')}
            >
              <ImageIcon size={20} /> Add Image
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mediaType === 'video'}
              className={`sa-type-tab ${mediaType === 'video' ? 'active' : ''}`}
              onClick={() => switchMediaType('video')}
            >
              <Video size={20} /> Add Video
            </button>
          </div>

          {/* Source Mode Switch: Device Upload or URL Paste */}
          <div className="sa-mode-switch">
            <button
              type="button"
              className={`sa-mode-btn ${inputMode === 'upload' ? 'active' : ''}`}
              onClick={() => switchInputMode('upload')}
            >
              <Upload size={15} /> Upload from Device
            </button>
            <button
              type="button"
              className={`sa-mode-btn ${inputMode === 'url' ? 'active' : ''}`}
              onClick={() => switchInputMode('url')}
            >
              <Link2 size={15} /> Paste {mediaType === 'video' ? 'Video' : 'Image'} URL
            </button>
          </div>

          {feedback.message && (
            <div className={`sa-alert ${feedback.type === 'success' ? 'success' : 'error'}`}>
              {feedback.type === 'success' ? (
                <CheckCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              ) : (
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              )}
              <div>
                <span>{feedback.message}</span>
                {feedback.type === 'success' && (
                  <div style={{ marginTop: '6px' }}>
                    <Link to="/#gallery" style={{ color: '#d4af37', textDecoration: 'underline' }}>
                      Open Gallery on Website &rarr;
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handlePublish}>
            <div className="sa-field-group">
              <label className="sa-label" htmlFor="media-title">
                {mediaType === 'video' ? 'Video Title' : 'Image Title'}
              </label>
              <input
                id="media-title"
                type="text"
                className="sa-input"
                placeholder={
                  mediaType === 'video'
                    ? 'e.g. Royal Bridal Mehandi Reel'
                    : 'e.g. Intricate Bridal Hand Design'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                required
              />
            </div>

            {inputMode === 'upload' ? (
              <div className="sa-field-group">
                <label className="sa-label">
                  Select {mediaType === 'video' ? 'Video File' : 'Image File'}
                </label>
                <div
                  className={`sa-dropzone ${isDragging ? 'dragging' : ''}`}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const droppedFile = e.dataTransfer.files?.[0];
                    handleSelectedFile(droppedFile);
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={mediaType === 'image' ? IMAGE_ACCEPT : VIDEO_ACCEPT}
                    style={{ display: 'none' }}
                    onChange={(e) => handleSelectedFile(e.target.files?.[0])}
                  />
                  <div className="sa-dropzone-icon">
                    {processingFile ? (
                      <Loader2 size={22} className="animate-spin" />
                    ) : mediaType === 'video' ? (
                      <Video size={22} />
                    ) : (
                      <ImageIcon size={22} />
                    )}
                  </div>
                  <div style={{ fontWeight: 600, color: '#fafaf9' }}>
                    {processingFile
                      ? 'Preparing file...'
                      : `Click to browse or drop ${mediaType === 'video' ? 'a video' : 'an image'} here`}
                  </div>
                  <div className="sa-hint">
                    {mediaType === 'video'
                      ? 'MP4, WEBM, MOV up to 3.2 MB (use Paste URL for larger videos)'
                      : 'JPG, PNG, WEBP, GIF (auto-optimized for fast gallery loading)'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="sa-field-group">
                <label className="sa-label" htmlFor="media-url">
                  {mediaType === 'video' ? 'Direct Video URL' : 'Direct Image URL'}
                </label>
                <input
                  id="media-url"
                  type="url"
                  className="sa-input"
                  placeholder={
                    mediaType === 'video'
                      ? 'https://example.com/bridal-mehandi.mp4'
                      : 'https://i.ibb.co/.../mehandi-design.jpg'
                  }
                  value={mediaSrc}
                  onChange={(e) => {
                    setMediaSrc(e.target.value);
                    setFileLabel('');
                  }}
                  required
                />
                <div className="sa-hint">
                  {mediaType === 'video'
                    ? 'Paste a direct MP4 / WebM video link (e.g. Cloudinary or CDN video URL).'
                    : 'Paste a direct image link (e.g. ImgBB, Cloudinary, or Unsplash direct URL).'}
                </div>
              </div>
            )}

            {mediaSrc && (
              <div className="sa-preview-box">
                {mediaType === 'video' ? (
                  <video
                    src={mediaSrc}
                    controls
                    playsInline
                    preload="metadata"
                    className="sa-preview-media"
                    onError={() =>
                      setFeedback({
                        type: 'error',
                        message: 'Video preview failed to load. Please check that this is a direct playable video link.'
                      })
                    }
                  />
                ) : (
                  <img
                    src={mediaSrc}
                    alt={title || 'Preview'}
                    className="sa-preview-media"
                    onError={() =>
                      setFeedback({
                        type: 'error',
                        message: 'Image preview failed to load. Please check the image file or direct URL.'
                      })
                    }
                  />
                )}
                <div className="sa-preview-bar">
                  <span>{fileLabel || `Ready to publish (${mediaType})`}</span>
                  <button
                    type="button"
                    className="sa-clear-btn"
                    onClick={() => {
                      setMediaSrc('');
                      setFileLabel('');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                  >
                    <X size={15} /> Clear
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="sa-btn-gold"
              disabled={publishing || processingFile}
            >
              {publishing ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Publishing...
                </>
              ) : mediaType === 'video' ? (
                <>
                  <Video size={18} /> Publish Video to Gallery
                </>
              ) : (
                <>
                  <ImageIcon size={18} /> Publish Image to Gallery
                </>
              )}
            </button>
          </form>
        </section>

        {sessionAdded.length > 0 && (
          <section className="sa-session-list">
            <h3 className="sa-session-title">Added in This Session ({sessionAdded.length})</h3>
            <div className="sa-session-grid">
              {sessionAdded.map((item) => (
                <div key={item.id} className="sa-session-card">
                  {item.mediaType === 'video' ? (
                    <video
                      src={item.src}
                      muted
                      playsInline
                      preload="metadata"
                      className="sa-session-thumb"
                    />
                  ) : (
                    <img src={item.src} alt={item.title} className="sa-session-thumb" />
                  )}
                  <div className="sa-session-meta">
                    <span className="sa-session-name">{item.title}</span>
                    <span className="sa-type-pill">{item.mediaType}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default SuperAdmin;

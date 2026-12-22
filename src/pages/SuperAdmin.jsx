import { useState, useEffect, useRef } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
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
  X,
  ShieldCheck
} from 'lucide-react';
import { parseApiResponse } from '../utils/parseApiResponse';
import { useOwnerDevice, clearOwnerDeviceAccess } from '../utils/ownerAccess';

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
  if (
    file.type === 'image/gif' ||
    (file.size <= 900 * 1024 && rawDataUrl.length <= MAX_DATA_URL_LENGTH)
  ) {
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
  const navigate = useNavigate();
  const { checking: checkingDevice, isOwnerDevice, deviceToken } = useOwnerDevice();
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
        headers: {
          'Content-Type': 'application/json',
          'x-owner-device-token': deviceToken
        },
        body: JSON.stringify({ password })
      });
      const data = await parseApiResponse(res);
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
        message:
          'Direct video upload supports clips up to 3.2 MB. For larger HD videos, use the Paste Video URL option.'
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

      const data = await parseApiResponse(res);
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
        message: `${mediaType === 'video' ? 'Video' : 'Image'} published to Gallery successfully!`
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
      background: radial-gradient(circle at top right, #2a1b12 0%, #120d0a 52%, #0c0908 100%);
      color: #fafaf9;
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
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
      max-width: 440px;
      background: rgba(27, 21, 18, 0.94);
      border: 1px solid rgba(232, 199, 118, 0.28);
      border-radius: 26px;
      padding: 42px 34px;
      box-shadow: 0 30px 70px rgba(0, 0, 0, 0.65);
      text-align: center;
    }
    .sa-owner-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(200, 155, 60, 0.14);
      border: 1px solid rgba(232, 199, 118, 0.35);
      color: #e8c776;
      font-size: 0.76rem;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      margin-bottom: 16px;
    }
    .sa-login-title {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 2.15rem;
      color: #e8c776;
      margin-bottom: 8px;
    }
    .sa-login-sub {
      color: #b8aba2;
      font-size: 0.92rem;
      margin-bottom: 28px;
    }
    .sa-field-group {
      text-align: left;
      margin-bottom: 18px;
    }
    .sa-label {
      display: block;
      color: #e7ded7;
      font-size: 0.85rem;
      font-weight: 600;
      margin-bottom: 8px;
    }
    .sa-input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }
    .sa-input {
      width: 100%;
      background: #0e0a08;
      border: 1px solid #423731;
      color: #fafaf9;
      padding: 13px 16px;
      border-radius: 12px;
      font-size: 0.96rem;
      font-family: inherit;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .sa-input:focus {
      outline: none;
      border-color: #c89b3c;
      box-shadow: 0 0 0 3px rgba(200, 155, 60, 0.16);
    }
    .sa-eye-btn {
      position: absolute;
      right: 12px;
      background: none;
      border: none;
      color: #a8998f;
      cursor: pointer;
      display: flex;
      padding: 4px;
    }
    .sa-eye-btn:hover { color: #e8c776; }
    .sa-btn-gold {
      width: 100%;
      background: linear-gradient(135deg, #8b4513 0%, #c89b3c 100%);
      color: #ffffff;
      font-weight: 700;
      font-size: 0.98rem;
      padding: 14px 20px;
      border: none;
      border-radius: 12px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      box-shadow: 0 10px 25px rgba(139, 69, 19, 0.35);
      transition: opacity 0.2s, transform 0.15s;
    }
    .sa-btn-gold:hover:not(:disabled) {
      opacity: 0.95;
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
      color: #b8aba2;
      font-size: 0.88rem;
      margin-top: 22px;
      transition: color 0.2s;
    }
    .sa-back-link:hover { color: #e8c776; }
    .sa-nav {
      background: rgba(20, 16, 14, 0.92);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid rgba(232, 199, 118, 0.18);
      padding: 14px 28px;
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
      width: 42px;
      height: 42px;
      border-radius: 12px;
      background: linear-gradient(135deg, #8b4513 0%, #c89b3c 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      box-shadow: 0 6px 16px rgba(139, 69, 19, 0.3);
    }
    .sa-nav-title {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 1.35rem;
      color: #e8c776;
      margin: 0;
      line-height: 1.15;
    }
    .sa-nav-sub {
      font-size: 0.78rem;
      color: #b8aba2;
    }
    .sa-nav-actions {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .sa-pill-link {
      padding: 8px 16px;
      border-radius: 999px;
      border: 1px solid #423731;
      color: #efe8e2;
      font-size: 0.85rem;
      font-weight: 500;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: border-color 0.2s, color 0.2s;
    }
    .sa-pill-link:hover {
      border-color: #c89b3c;
      color: #e8c776;
    }
    .sa-logout-btn {
      background: rgba(239, 68, 68, 0.08);
      border: 1px solid rgba(239, 68, 68, 0.24);
      border-radius: 999px;
      padding: 8px 14px;
      color: #fca5a5;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.85rem;
      font-weight: 500;
      transition: background 0.2s;
    }
    .sa-logout-btn:hover { background: rgba(239, 68, 68, 0.18); }
    .sa-main {
      max-width: 1080px;
      margin: 0 auto;
      padding: 34px 22px 64px;
    }
    .sa-workspace-grid {
      display: grid;
      grid-template-columns: 1.18fr 0.82fr;
      gap: 26px;
      align-items: start;
    }
    .sa-studio-card {
      background: #1a1411;
      border: 1px solid rgba(232, 199, 118, 0.16);
      border-radius: 24px;
      padding: 30px;
      box-shadow: 0 22px 55px rgba(0, 0, 0, 0.45);
    }
    .sa-studio-header {
      margin-bottom: 22px;
    }
    .sa-studio-header h2 {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 1.72rem;
      color: #fafaf9;
      margin-bottom: 6px;
    }
    .sa-studio-header p {
      color: #b8aba2;
      font-size: 0.92rem;
    }
    .sa-type-tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 18px;
    }
    .sa-type-tab {
      background: #0e0a08;
      border: 1px solid #352c27;
      color: #b8aba2;
      padding: 13px 16px;
      border-radius: 14px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 9px;
      font-weight: 600;
      font-size: 0.95rem;
      transition: all 0.2s;
    }
    .sa-type-tab.active {
      background: rgba(200, 155, 60, 0.15);
      border-color: #c89b3c;
      color: #f3d68a;
      box-shadow: 0 0 0 1px rgba(200, 155, 60, 0.2);
    }
    .sa-mode-switch {
      display: inline-flex;
      background: #0e0a08;
      padding: 4px;
      border-radius: 12px;
      border: 1px solid #352c27;
      margin-bottom: 18px;
      gap: 4px;
    }
    .sa-mode-btn {
      background: transparent;
      border: none;
      color: #b8aba2;
      padding: 8px 15px;
      border-radius: 9px;
      cursor: pointer;
      font-size: 0.85rem;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all 0.2s;
    }
    .sa-mode-btn.active {
      background: #2b221d;
      color: #e8c776;
    }
    .sa-dropzone {
      border: 2px dashed #4a3d35;
      border-radius: 16px;
      padding: 28px 18px;
      text-align: center;
      background: rgba(14, 10, 8, 0.72);
      cursor: pointer;
      transition: border-color 0.2s, background 0.2s;
      margin-bottom: 18px;
    }
    .sa-dropzone.dragging, .sa-dropzone:hover {
      border-color: #c89b3c;
      background: rgba(200, 155, 60, 0.07);
    }
    .sa-dropzone-icon {
      width: 48px;
      height: 48px;
      margin: 0 auto 10px;
      border-radius: 50%;
      background: rgba(200, 155, 60, 0.14);
      color: #e8c776;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .sa-hint {
      color: #9e8f85;
      font-size: 0.8rem;
      margin-top: 6px;
    }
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
    .sa-preview-panel {
      background: #1a1411;
      border: 1px solid rgba(232, 199, 118, 0.16);
      border-radius: 24px;
      padding: 24px;
      box-shadow: 0 22px 55px rgba(0, 0, 0, 0.4);
    }
    .sa-preview-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 14px;
    }
    .sa-preview-head h3 {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 1.2rem;
      color: #e8c776;
    }
    .sa-card-mockup {
      position: relative;
      border-radius: 20px;
      overflow: hidden;
      aspect-ratio: 4 / 5;
      background: #0e0a08;
      border: 1px solid rgba(232, 199, 118, 0.22);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .sa-card-mockup img,
    .sa-card-mockup video {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .sa-card-mockup-overlay {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      padding: 24px 18px 16px;
      background: linear-gradient(to top, rgba(14, 10, 8, 0.9) 0%, transparent 100%);
      pointer-events: none;
    }
    .sa-card-mockup-title {
      font-family: 'Playfair Display', Georgia, serif;
      color: #ffffff;
      font-size: 1.15rem;
    }
    .sa-card-empty {
      text-align: center;
      padding: 28px;
      color: #8f8077;
    }
    .sa-preview-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 12px;
      font-size: 0.82rem;
      color: #b8aba2;
    }
    .sa-clear-btn {
      background: none;
      border: none;
      color: #fca5a5;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.82rem;
    }
    .sa-rules-note {
      margin-top: 16px;
      padding: 12px 14px;
      border-radius: 12px;
      background: rgba(200, 155, 60, 0.08);
      border: 1px solid rgba(200, 155, 60, 0.2);
      color: #d7c7b8;
      font-size: 0.8rem;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .sa-session-list {
      margin-top: 32px;
    }
    .sa-session-title {
      font-size: 0.86rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #b8aba2;
      margin-bottom: 14px;
    }
    .sa-session-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
      gap: 16px;
    }
    .sa-session-card {
      background: #1a1411;
      border: 1px solid rgba(232, 199, 118, 0.16);
      border-radius: 16px;
      overflow: hidden;
    }
    .sa-session-thumb {
      width: 100%;
      height: 150px;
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
      font-size: 0.68rem;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 999px;
      background: rgba(200, 155, 60, 0.16);
      color: #e8c776;
      text-transform: uppercase;
      flex-shrink: 0;
    }
    @media (max-width: 880px) {
      .sa-workspace-grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 600px) {
      .sa-studio-card, .sa-preview-panel { padding: 20px 16px; }
      .sa-type-tabs { grid-template-columns: 1fr; }
    }
  `;

  if (checkingDevice) {
    return (
      <div className="sa-page">
        <style dangerouslySetInnerHTML={{ __html: styles }} />
        <div className="sa-center-wrap">
          <Loader2 size={28} className="animate-spin" color="#8b7355" />
        </div>
      </div>
    );
  }

  if (!isOwnerDevice) {
    return <Navigate to="/" replace />;
  }

  if (verifying) {
    return (
      <div className="sa-page">
        <style dangerouslySetInnerHTML={{ __html: styles }} />
        <div className="sa-center-wrap">
          <div style={{ textAlign: 'center', color: '#e8c776' }}>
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
            <h1 className="sa-nav-title">Super Admin Studio</h1>
            <div className="sa-nav-sub">Owner Only • Add Images &amp; Videos Only</div>
          </div>
        </div>

        <div className="sa-nav-actions">
          <Link to="/#gallery" className="sa-pill-link">
            <Sparkles size={15} /> View Gallery
          </Link>
          <button
            type="button"
            onClick={() => {
              clearOwnerDeviceAccess();
              navigate('/', { replace: true });
            }}
            className="sa-pill-link"
            style={{ background: 'transparent', cursor: 'pointer' }}
            title="Hide Owner Studio from this browser"
          >
            <EyeOff size={15} /> Hide Device
          </button>
          <button type="button" onClick={handleLogout} className="sa-logout-btn">
            <LogOut size={16} /> Logout
          </button>
        </div>
      </nav>

      <main className="sa-main">
        <div className="sa-workspace-grid">
          <section className="sa-studio-card">
            <div className="sa-studio-header">
              <div className="sa-owner-badge" style={{ marginBottom: '12px' }}>
                <Crown size={13} /> Owner Media Uploader
              </div>
              <h2>Add Image or Video</h2>
              <p>
                Publish new Mehandi photos or reels directly to the public portfolio.
              </p>
            </div>

            <div className="sa-type-tabs" role="tablist" aria-label="Media type">
              <button
                type="button"
                role="tab"
                aria-selected={mediaType === 'image'}
                className={`sa-type-tab ${mediaType === 'image' ? 'active' : ''}`}
                onClick={() => switchMediaType('image')}
              >
                <ImageIcon size={19} /> Add Image
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mediaType === 'video'}
                className={`sa-type-tab ${mediaType === 'video' ? 'active' : ''}`}
                onClick={() => switchMediaType('video')}
              >
                <Video size={19} /> Add Video
              </button>
            </div>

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
                      <Link to="/#gallery" style={{ color: '#e8c776', textDecoration: 'underline' }}>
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
                        : 'JPG, PNG, WEBP, GIF (auto-optimized for crisp display)'}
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

          <aside className="sa-preview-panel">
            <div className="sa-preview-head">
              <h3>Live Gallery Preview</h3>
              <span className="sa-type-pill">{mediaType}</span>
            </div>

            <div className="sa-card-mockup">
              {mediaSrc ? (
                <>
                  {mediaType === 'video' ? (
                    <video
                      src={mediaSrc}
                      controls
                      playsInline
                      preload="metadata"
                      onError={() =>
                        setFeedback({
                          type: 'error',
                          message:
                            'Video preview failed to load. Please check that this is a direct playable video link.'
                        })
                      }
                    />
                  ) : (
                    <img
                      src={mediaSrc}
                      alt={title || 'Gallery preview'}
                      onError={() =>
                        setFeedback({
                          type: 'error',
                          message:
                            'Image preview failed to load. Please check the image file or direct URL.'
                        })
                      }
                    />
                  )}
                  <div className="sa-card-mockup-overlay">
                    <div className="sa-card-mockup-title">
                      {title.trim() || 'Your Design Title'}
                    </div>
                  </div>
                </>
              ) : (
                <div className="sa-card-empty">
                  {mediaType === 'video' ? (
                    <Video size={38} style={{ margin: '0 auto 10px', opacity: 0.55 }} />
                  ) : (
                    <ImageIcon size={38} style={{ margin: '0 auto 10px', opacity: 0.55 }} />
                  )}
                  <p style={{ fontSize: '0.9rem' }}>
                    Select or paste {mediaType === 'video' ? 'a video' : 'an image'} to preview how
                    it will look in the website gallery.
                  </p>
                </div>
              )}
            </div>

            {mediaSrc && (
              <div className="sa-preview-footer">
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {fileLabel || 'External URL ready'}
                </span>
                <button
                  type="button"
                  className="sa-clear-btn"
                  onClick={() => {
                    setMediaSrc('');
                    setFileLabel('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                >
                  <X size={14} /> Clear
                </button>
              </div>
            )}

            <div className="sa-rules-note">
              <ShieldCheck size={18} color="#e8c776" style={{ flexShrink: 0 }} />
              <span>
                Owner-only mode: strictly permits publishing images &amp; videos to the gallery.
              </span>
            </div>
          </aside>
        </div>

        {sessionAdded.length > 0 && (
          <section className="sa-session-list">
            <h3 className="sa-session-title">Published in This Session ({sessionAdded.length})</h3>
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

import { useState, useEffect } from 'react';
import { parseApiResponse } from './parseApiResponse';

const OWNER_DEVICE_STORAGE_KEY = 'mohitOwnerDeviceToken';
const OWNER_EVENT_NAME = 'mohit:owner-device-changed';

let cachedPromise = null;

export const getStoredOwnerDeviceToken = () => {
  try {
    return localStorage.getItem(OWNER_DEVICE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
};

export const clearOwnerDeviceAccess = () => {
  cachedPromise = null;
  try {
    localStorage.removeItem(OWNER_DEVICE_STORAGE_KEY);
    sessionStorage.removeItem('superAdminToken');
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(OWNER_EVENT_NAME));
};

const resolveOwnerDeviceInternal = async () => {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlKey = (params.get('owner') || params.get('key') || '').trim();

    if (urlKey) {
      params.delete('owner');
      params.delete('key');
      const nextSearch = params.toString();
      const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${
        window.location.hash || ''
      }`;
      window.history.replaceState({}, '', cleanUrl);

      const res = await fetch('/api/super-admin/authorize-device', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessKey: urlKey })
      });
      const data = await parseApiResponse(res);
      if (res.ok && data.authorized && data.deviceToken) {
        try {
          localStorage.setItem(OWNER_DEVICE_STORAGE_KEY, data.deviceToken);
        } catch {
          // Ignore storage write errors
        }
        window.dispatchEvent(new Event(OWNER_EVENT_NAME));
        return { isOwnerDevice: true, deviceToken: data.deviceToken };
      }
    }

    const storedToken = getStoredOwnerDeviceToken();
    if (!storedToken) {
      return { isOwnerDevice: false, deviceToken: '' };
    }

    const verifyRes = await fetch('/api/super-admin/verify-device', {
      headers: { 'x-owner-device-token': storedToken }
    });
    const verifyData = await parseApiResponse(verifyRes);
    if (verifyRes.ok && verifyData.authorized) {
      return { isOwnerDevice: true, deviceToken: storedToken };
    }

    try {
      localStorage.removeItem(OWNER_DEVICE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    return { isOwnerDevice: false, deviceToken: '' };
  } catch {
    return { isOwnerDevice: false, deviceToken: '' };
  }
};

const getOwnerDeviceStatus = () => {
  if (!cachedPromise) {
    cachedPromise = resolveOwnerDeviceInternal();
  }
  return cachedPromise;
};

export const useOwnerDevice = () => {
  const [state, setState] = useState({
    checking: true,
    isOwnerDevice: false,
    deviceToken: ''
  });

  useEffect(() => {
    let active = true;

    const refresh = async (forceReset = false) => {
      if (forceReset) cachedPromise = null;
      const result = await getOwnerDeviceStatus();
      if (active) {
        setState({
          checking: false,
          isOwnerDevice: result.isOwnerDevice,
          deviceToken: result.deviceToken
        });
      }
    };

    refresh(false);

    const onOwnerChanged = () => refresh(true);
    window.addEventListener(OWNER_EVENT_NAME, onOwnerChanged);
    window.addEventListener('storage', onOwnerChanged);

    return () => {
      active = false;
      window.removeEventListener(OWNER_EVENT_NAME, onOwnerChanged);
      window.removeEventListener('storage', onOwnerChanged);
    };
  }, []);

  return state;
};

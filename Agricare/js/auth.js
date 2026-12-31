/* AgriCare Supabase authentication and per-account browser-data sync. */
(function (global) {
  'use strict';

  const CONFIG = global.AGRICARE_SUPABASE_CONFIG || {};
  const SESSION_KEY = 'agricare_supabase_session_v1';
  const ACTIVE_USER_KEY = 'agricare_active_cloud_user_v1';
  const PENDING_SYNC_KEY = 'agricare_pending_cloud_sync_v1';
  const PENDING_SIGNUP_AVATAR_KEY = 'agricare_pending_signup_avatar_v1';
  const PENDING_SIGNUP_PROFILE_KEY = 'agricare_pending_signup_profile_v1';
  const LOGIN_PAGE = 'login.html';
  const DATA_TABLE = 'agricare_user_data';
  const USER_DATA_KEYS = [
    'agricare_v2_profile',
    'agricare_v2_scan_records',
    'agricare_v2_expenses',
    'agricare_v2_expenses_init',
    'agricare_v2_loan_docs',
    'agricare_v2_active_loans',
    'agricare_v2_voice_prefs'
  ];
  const IS_LOGIN_PAGE = /(?:^|\/)login\.html$/.test(global.location.pathname);
  const IS_RECOVERY_PAGE = /(?:^|\/)recover\.html$/.test(global.location.pathname);
  const IS_AUTH_PAGE = IS_LOGIN_PAGE || IS_RECOVERY_PAGE;
  let session = readSession();
  let syncTimer = null;
  let syncQueue = Promise.resolve();
  let signupAvatarDataUrl = '';
  let readyResolve;
  const ready = new Promise(resolve => { readyResolve = resolve; });

  if (!IS_AUTH_PAGE) document.documentElement.classList.add('auth-checking');

  function configReady() {
    return /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(String(CONFIG.url || '').trim()) &&
      typeof CONFIG.anonKey === 'string' && CONFIG.anonKey.trim().length > 20;
  }

  function apiBase() {
    return String(CONFIG.url).trim().replace(/\/+$/, '');
  }

  // Convert an already-validated image Data URL to a Blob without fetch(dataUrl).
  // fetch(dataUrl) is blocked by this app's strict Content Security Policy.
  function imageDataUrlToBlob(dataUrl) {
    if (typeof dataUrl !== 'string') throw new Error('ছবির ডেটা পাওয়া যায়নি');
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl);
    if (!match) throw new Error('ছবির ফরম্যাট সঠিক নয়');

    const mimeType = match[1].toLowerCase();
    const base64 = match[2].replace(/\s/g, '');
    let binary;
    try {
      binary = global.atob(base64);
    } catch (_) {
      throw new Error('ছবির ডেটা পড়া যাচ্ছে না');
    }

    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: mimeType });
    if (!blob.size) throw new Error('ছবিটি খালি');
    if (blob.size > 5 * 1024 * 1024) throw new Error('ছবির সাইজ ৫ MB-এর বেশি');
    return blob;
  }

  function readSession() {
    try {
      const stored = JSON.parse(global.localStorage.getItem(SESSION_KEY) || 'null');
      return stored && typeof stored.access_token === 'string' && stored.user?.id ? stored : null;
    } catch (_) {
      return null;
    }
  }

  function saveSession(value) {
    session = value;
    try {
      if (value) global.localStorage.setItem(SESSION_KEY, JSON.stringify(value));
      else global.localStorage.removeItem(SESSION_KEY);
    } catch (_) {
      throw new Error('লগইন সেশন এই ব্রাউজারে সংরক্ষণ করা যায়নি');
    }
  }

  async function request(path, { method = 'GET', body, token, prefer, signal } = {}) {
    if (!configReady()) throw new Error('Supabase সেটআপ করা হয়নি। js/supabase-config.js-এ Project URL ও anon key বসান।');
    if (token && session?.access_token === token && Number(session.expires_at || 0) * 1000 <= Date.now() + 60_000) {
      const currentRefreshToken = session.refresh_token;
      if (!currentRefreshToken) throw new Error('লগইন সেশন শেষ হয়েছে—আবার লগইন করুন');
      try {
        const refreshed = await authRequest('/auth/v1/token?grant_type=refresh_token', { refresh_token: currentRefreshToken });
        saveSession(refreshed);
        token = session.access_token;
      } catch (_) {
        saveSession(null);
        throw new Error('লগইন সেশন শেষ হয়েছে—আবার লগইন করুন');
      }
    }
    const headers = {
      apikey: CONFIG.anonKey.trim(),
      Accept: 'application/json'
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    if (prefer) headers.Prefer = prefer;
    let response;
    try {
      response = await global.fetch(`${apiBase()}${path}`, {
        method,
        headers,
        ...(signal ? { signal } : {}),
        ...(body !== undefined ? { body: JSON.stringify(body) } : {})
      });
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      throw new Error('Supabase-এ সংযোগ করা যায়নি। ইন্টারনেট এবং Supabase URL পরীক্ষা করুন।');
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = payload?.msg || payload?.message || payload?.error_description || payload?.error?.message || payload?.error || `HTTP ${response.status}`;
      const error = new Error(String(detail).slice(0, 360));
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  function authRequest(path, body) {
    return request(path, { method: 'POST', body });
  }

  function clearUserData() {
    USER_DATA_KEYS.forEach(key => global.localStorage.removeItem(key));
    global.localStorage.removeItem('agricare_gemini_api_key');
    global.localStorage.removeItem('agricare_gemini_consent');
    try { global.sessionStorage.removeItem('agricare_voice_chat_session_v1'); } catch (_) { /* Optional session-only history. */ }
  }

  function localUserData() {
    const data = {};
    USER_DATA_KEYS.forEach(key => {
      const value = global.localStorage.getItem(key);
      if (value !== null) data[key] = value;
    });
    return data;
  }

  function computeChecksum(value) {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16);
  }

  function prepareAvatarFile(file) {
    if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return Promise.reject(new Error('JPG, PNG অথবা WebP ছবি নির্বাচন করুন'));
    }
    if (file.size > 6 * 1024 * 1024) return Promise.reject(new Error('ছবির আকার ৬ MB-এর কম হতে হবে'));

    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('ছবিটি প্রক্রিয়া করা যায়নি'));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const avatarDataUrl = canvas.toDataURL('image/jpeg', 0.78);
        if (avatarDataUrl.length > 80000) {
          reject(new Error('ছবিটি ছোট করে সংরক্ষণ করা যাচ্ছে না; অন্য ছবি দিন'));
          return;
        }
        resolve(avatarDataUrl);
      };
      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('ছবিটি খোলা যায়নি'));
      };
      image.src = objectUrl;
    });
  }

  const BN_DIGITS = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
  const ALLOWED_FARMER_TYPES = ['নিজস্ব জমির কৃষক', 'বর্গাচাষী', 'লীজ/আধি চাষী', 'কৃষি উদ্যোক্তা'];

  function normalizeDigits(value) {
    return String(value ?? '').replace(/[০-৯]/g, ch => BN_DIGITS[ch] || ch).trim();
  }

  function normalizeBdPhone(value) {
    const clean = normalizeDigits(value).replace(/[\s-]/g, '').replace(/^\+?88/, '');
    return /^01[3-9]\d{8}$/.test(clean) ? clean : '';
  }

  function normalizeBdNid(value) {
    const clean = normalizeDigits(value).replace(/[\s-]/g, '');
    return /^(?:\d{10}|\d{13}|\d{17})$/.test(clean) ? clean : '';
  }

  async function applyPendingSignupProfile() {
    if (!session?.user?.email) return;
    const userEmail = session.user.email.trim().toLowerCase();
    let pendingProfile = null;
    try { pendingProfile = JSON.parse(global.localStorage.getItem(PENDING_SIGNUP_PROFILE_KEY) || 'null'); } catch (_) { pendingProfile = null; }
    let legacyAvatar = null;
    try { legacyAvatar = JSON.parse(global.localStorage.getItem(PENDING_SIGNUP_AVATAR_KEY) || 'null'); } catch (_) { legacyAvatar = null; }

    const matchesProfile = pendingProfile && String(pendingProfile.email || '').trim().toLowerCase() === userEmail;
    const matchesLegacy = legacyAvatar && String(legacyAvatar.email || '').trim().toLowerCase() === userEmail;
    if (!matchesProfile && !matchesLegacy) return;

    try {
      const profileKey = 'agricare_v2_profile';
      let envelope;
      try { envelope = JSON.parse(global.localStorage.getItem(profileKey) || 'null'); } catch (_) { envelope = null; }
      const existing = envelope?.data && typeof envelope.data === 'object' && !Array.isArray(envelope.data)
        ? envelope.data
        : {};
      const profile = {
        name: '', district: '', upazila: '', phone: '', nid: '',
        farmerType: '', hasKrishiCard: false, cropStage: '',
        farmArea: null, farmAreaUnit: 'শতাংশ', landType: '', soilType: '',
        irrigationSource: '', primaryCrops: [], avatarDataUrl: '',
        ...existing
      };

      if (matchesProfile) {
        if (pendingProfile.name) profile.name = String(pendingProfile.name).trim().slice(0, 80);
        const cleanPhone = normalizeBdPhone(pendingProfile.phone);
        if (cleanPhone) profile.phone = cleanPhone;
        const cleanNid = normalizeBdNid(pendingProfile.nid);
        if (cleanNid) profile.nid = cleanNid;
        if (pendingProfile.district) profile.district = String(pendingProfile.district).trim().slice(0, 40);
        if (pendingProfile.upazila) profile.upazila = String(pendingProfile.upazila).trim().slice(0, 60);
        if (ALLOWED_FARMER_TYPES.includes(pendingProfile.farmerType)) profile.farmerType = pendingProfile.farmerType;
        profile.hasKrishiCard = Boolean(pendingProfile.hasKrishiCard);
        if (typeof pendingProfile.avatarDataUrl === 'string' && pendingProfile.avatarDataUrl.length <= 80000 &&
            /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(pendingProfile.avatarDataUrl)) {
          profile.avatarDataUrl = pendingProfile.avatarDataUrl;
        }
      } else if (matchesLegacy) {
        const avatarDataUrl = legacyAvatar.avatarDataUrl;
        if (typeof avatarDataUrl === 'string' && avatarDataUrl.length <= 80000 &&
            /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(avatarDataUrl)) {
          profile.avatarDataUrl = avatarDataUrl;
        }
      }

      const serialized = JSON.stringify(profile);
      global.localStorage.setItem(profileKey, JSON.stringify({ v: 2, ts: Date.now(), sum: computeChecksum(serialized), data: profile }));
      await writeCloudData(cloudUserData());
      if (matchesProfile) global.localStorage.removeItem(PENDING_SIGNUP_PROFILE_KEY);
      if (matchesLegacy) global.localStorage.removeItem(PENDING_SIGNUP_AVATAR_KEY);
    } catch (error) {
      console.error('AgriCare pending signup profile sync failed:', error);
    }
  }

  function cloudUserData() {
    const data = localUserData();
    const recordsKey = 'agricare_v2_scan_records';
    if (!data[recordsKey]) return data;
    try {
      const envelope = JSON.parse(data[recordsKey]);
      if (!Array.isArray(envelope?.data)) return data;
      envelope.data = envelope.data.map(record => {
        if (!record || typeof record !== 'object') return record;
        const { imageDataUrl, ...metadata } = record;
        return { ...metadata, syncStatus: 'synced' };
      });
      envelope.sum = computeChecksum(JSON.stringify(envelope.data));
      data[recordsKey] = JSON.stringify(envelope);
    } catch (_) {
      // Keep local data intact; malformed record envelopes are handled by Storage validation.
    }
    return data;
  }

  function applyUserData(data) {
    let existingScanRecords = [];
    try {
      const localEnvelope = JSON.parse(global.localStorage.getItem('agricare_v2_scan_records') || 'null');
      if (Array.isArray(localEnvelope?.data)) existingScanRecords = localEnvelope.data;
    } catch (_) { existingScanRecords = []; }
    USER_DATA_KEYS.forEach(key => {
      let value = data && typeof data[key] === 'string' ? data[key] : null;
      if (key === 'agricare_v2_scan_records' && value) {
        try {
          const remoteEnvelope = JSON.parse(value);
          if (Array.isArray(remoteEnvelope?.data)) {
            const localImages = new Map(existingScanRecords
              .filter(record => record?.id && record.imageDataUrl)
              .map(record => [record.id, record.imageDataUrl]));
            remoteEnvelope.data = remoteEnvelope.data.map(record => ({
              ...record,
              ...(record?.id && localImages.has(record.id) ? { imageDataUrl: localImages.get(record.id) } : {})
            }));
            remoteEnvelope.sum = computeChecksum(JSON.stringify(remoteEnvelope.data));
            value = JSON.stringify(remoteEnvelope);
          }
        } catch (_) { /* Apply the server copy; Storage will validate its checksum. */ }
      }
      if (value === null) global.localStorage.removeItem(key);
      else global.localStorage.setItem(key, value);
    });
  }

  function cloudHeaders() {
    if (!session) throw new Error('লগইন সেশন শেষ হয়েছে—আবার লগইন করুন');
    return session.access_token;
  }

  async function readCloudData() {
    const userId = encodeURIComponent(session.user.id);
    const rows = await request(`/rest/v1/${DATA_TABLE}?select=data&user_id=eq.${userId}`, {
      token: cloudHeaders()
    });
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }

  async function writeCloudData(data = cloudUserData()) {
    const userId = session.user.id;
    let scanRecordIds = [];
    try {
      const envelope = JSON.parse(data?.agricare_v2_scan_records || 'null');
      if (Array.isArray(envelope?.data)) {
        scanRecordIds = envelope.data.map(record => record?.id).filter(id => typeof id === 'string');
      }
    } catch (_) { /* Invalid local records are ignored by Storage validation. */ }
    const detail = { at: Date.now(), scanRecordIds };
    global.dispatchEvent(new CustomEvent('agricare:cloud-sync-start', { detail }));
    try {
      await request(`/rest/v1/${DATA_TABLE}?on_conflict=user_id`, {
        method: 'POST',
        token: cloudHeaders(),
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: { user_id: userId, data, updated_at: new Date().toISOString() }
      });
    } catch (error) {
      global.dispatchEvent(new CustomEvent('agricare:cloud-sync-error', {
        detail: { ...detail, message: error.message }
      }));
      throw error;
    }
    global.dispatchEvent(new CustomEvent('agricare:cloud-sync-success', { detail }));
  }

  async function listMarketListings() {
    await ready;
    if (!session) throw new Error('বাজারের বিজ্ঞাপন দেখতে লগইন করুন');
    return request('/rest/v1/market_listings?select=*&status=eq.active&order=created_at.desc&limit=200', {
      token: cloudHeaders()
    });
  }

  async function getMarketListing(id) {
    await ready;
    if (!session) throw new Error('বিজ্ঞাপন দেখতে লগইন করুন');
    const rows = await request(`/rest/v1/market_listings?select=*&id=eq.${encodeURIComponent(id)}&limit=1`, {
      token: cloudHeaders()
    });
    return Array.isArray(rows) ? rows[0] || null : null;
  }

  async function createMarketListing(listing) {
    await ready;
    if (!session) throw new Error('বিজ্ঞাপন প্রকাশ করতে লগইন করুন');
    const body = {
      seller_id: session.user.id,
      listing_type: listing.type,
      crop: listing.crop,
      title: listing.title,
      price: listing.price,
      unit: listing.unit,
      quantity: listing.quantity,
      location: listing.location,
      contact_phone: listing.phone,
      seller_name: listing.seller,
      description: listing.description,
      image_url: listing.imageUrl || null
    };
    const rows = await request('/rest/v1/market_listings?select=*', {
      method: 'POST',
      token: cloudHeaders(),
      prefer: 'return=representation',
      body
    });
    return Array.isArray(rows) ? rows[0] || null : null;
  }

  async function deleteMarketListing(id) {
    await ready;
    if (!session) throw new Error('বিজ্ঞাপন মুছতে লগইন করুন');
    await request(`/rest/v1/market_listings?id=eq.${encodeURIComponent(id)}&seller_id=eq.${encodeURIComponent(session.user.id)}`, {
      method: 'DELETE',
      token: cloudHeaders(),
      prefer: 'return=minimal'
    });
  }

  async function updateMarketListingImage(id, imageUrl) {
    await ready;
    if (!session) throw new Error('বিজ্ঞাপন আপডেট করতে লগইন করুন');
    await request(`/rest/v1/market_listings?id=eq.${encodeURIComponent(id)}&seller_id=eq.${encodeURIComponent(session.user.id)}`, {
      method: 'PATCH',
      token: cloudHeaders(),
      prefer: 'return=minimal',
      body: { image_url: imageUrl }
    });
  }

  async function recordMarketListingInterest(id) {
    await ready;
    if (!session) throw new Error('আগ্রহ জানাতে লগইন করুন');
    return request('/rest/v1/rpc/record_market_listing_interest', {
      method: 'POST',
      token: cloudHeaders(),
      body: { p_listing_id: id }
    });
  }

  async function listMarketListingNotifications() {
    await ready;
    if (!session) throw new Error('নোটিফিকেশন দেখতে লগইন করুন');
    return request('/rest/v1/market_listing_interests?select=id,listing_id,listing_title,interested_user_name,created_at,read_at&order=created_at.desc&limit=100', {
      token: cloudHeaders()
    });
  }

  async function getMarketInterestedProfile(interestId) {
    await ready;
    if (!session) throw new Error('আগ্রহী ব্যক্তির প্রোফাইল দেখতে লগইন করুন');
    return request('/rest/v1/rpc/get_market_interested_profile', {
      method: 'POST',
      token: cloudHeaders(),
      body: { p_interest_id: interestId }
    });
  }

  async function markMarketListingNotificationsRead() {
    await ready;
    if (!session) throw new Error('নোটিফিকেশন আপডেট করতে লগইন করুন');
    return request('/rest/v1/rpc/mark_market_listing_notifications_read', {
      method: 'POST',
      token: cloudHeaders(),
      body: {}
    });
  }

  async function uploadMarketPhoto(dataUrl, listingId) {
    await ready;
    if (!(await ensureFreshSession())) throw new Error('ছবি আপলোড করতে লগইন করুন');
    const blob = imageDataUrlToBlob(dataUrl);
    const path = `${session.user.id}/${encodeURIComponent(listingId)}.jpg`;
    if (!configReady()) throw new Error('Supabase সেটআপ করা হয়নি');
    const response = await global.fetch(`${apiBase()}/storage/v1/object/market-listing-photos/${path}`, {
      method: 'POST',
      headers: {
        apikey: CONFIG.anonKey.trim(),
        Authorization: `Bearer ${cloudHeaders()}`,
        'Content-Type': 'image/jpeg',
        'x-upsert': 'false'
      },
      body: blob
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = payload?.message || payload?.error || `HTTP ${response.status}`;
      throw new Error(`ছবি আপলোড হয়নি: ${String(detail).slice(0, 200)}`);
    }
    return `${apiBase()}/storage/v1/object/public/market-listing-photos/${path}`;
  }

  async function syncOnLogin() {
    const userId = session.user.id;
    const priorUserId = global.localStorage.getItem(ACTIVE_USER_KEY);
    let pendingSync = null;
    try { pendingSync = JSON.parse(global.localStorage.getItem(PENDING_SYNC_KEY) || 'null'); } catch (_) { pendingSync = null; }
    const canMigrateCurrentBrowserData = !priorUserId;
    if (priorUserId && priorUserId !== userId) clearUserData();
    if (pendingSync?.userId && pendingSync.userId !== userId) global.localStorage.removeItem(PENDING_SYNC_KEY);

    let cloudData;
    try {
      cloudData = await readCloudData();
    } catch (error) {
      if (priorUserId !== userId) clearUserData();
      throw error;
    }

    if (pendingSync?.userId === userId && priorUserId === userId) {
      await writeCloudData(cloudUserData());
      global.localStorage.removeItem(PENDING_SYNC_KEY);
    } else if (cloudData?.data && typeof cloudData.data === 'object' && !Array.isArray(cloudData.data)) {
      applyUserData(cloudData.data);
    } else {
      const initialData = canMigrateCurrentBrowserData ? cloudUserData() : {};
      applyUserData(initialData);
      await writeCloudData(initialData);
    }
    global.localStorage.setItem(ACTIVE_USER_KEY, userId);
  }

  function queueSync(changedKey) {
    if (!session || !USER_DATA_KEYS.includes(changedKey)) return;
    const queuedAt = Date.now();
    try {
      global.localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify({ userId: session.user.id, queuedAt }));
    } catch (_) {
      // Sync still proceeds for this page session when local storage is full.
    }
    global.clearTimeout(syncTimer);
    syncTimer = global.setTimeout(() => {
      const snapshot = cloudUserData();
      const ownerId = session?.user?.id;
      syncQueue = syncQueue.then(async () => {
        if (!ownerId || session?.user?.id !== ownerId) return;
        await writeCloudData(snapshot);
        let pending = null;
        try { pending = JSON.parse(global.localStorage.getItem(PENDING_SYNC_KEY) || 'null'); } catch (_) { pending = null; }
        if (pending?.userId === ownerId && pending.queuedAt <= queuedAt) global.localStorage.removeItem(PENDING_SYNC_KEY);
      }).catch(error => {
        console.error('AgriCare cloud sync failed:', error);
      });
    }, 800);
  }

  async function flushSync() {
    const ownerId = session?.user?.id;
    if (!ownerId) throw new Error('ক্লাউড sync করতে আগে লগইন করুন');
    if (global.localStorage.getItem(ACTIVE_USER_KEY) !== ownerId) {
      throw new Error('এই অ্যাকাউন্টের স্থানীয় ডেটা প্রস্তুত নয়—পাতাটি refresh করে আবার চেষ্টা করুন');
    }
    if (syncTimer) {
      global.clearTimeout(syncTimer);
      syncTimer = null;
    }
    await syncQueue;
    const snapshot = cloudUserData();
    const queuedAt = Date.now();
    syncQueue = syncQueue.then(async () => {
      if (session?.user?.id !== ownerId) throw new Error('অ্যাকাউন্ট পরিবর্তিত হয়েছে—আবার sync করুন');
      await writeCloudData(snapshot);
      let pending = null;
      try { pending = JSON.parse(global.localStorage.getItem(PENDING_SYNC_KEY) || 'null'); } catch (_) { pending = null; }
      if (pending?.userId === ownerId && pending.queuedAt <= queuedAt) global.localStorage.removeItem(PENDING_SYNC_KEY);
    });
    await syncQueue;
  }

  function retryQueuedSync() {
    if (!session || global.localStorage.getItem(ACTIVE_USER_KEY) !== session.user.id) return;
    let pending = null;
    try { pending = JSON.parse(global.localStorage.getItem(PENDING_SYNC_KEY) || 'null'); } catch (_) { pending = null; }
    if (pending?.userId === session.user.id) queueSync(USER_DATA_KEYS[0]);
  }

  global.addEventListener('online', retryQueuedSync);
  global.addEventListener('focus', retryQueuedSync);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) retryQueuedSync();
  });

  function dataRequest(path, { method = 'GET', body, prefer } = {}) {
    if (!session?.access_token) throw new Error('এই কাজের জন্য লগইন করতে হবে');
    if (typeof path !== 'string' || !path.startsWith('/rest/v1/')) {
      throw new Error('অনুমোদিত Supabase data endpoint নয়');
    }
    return request(path, { method, body, prefer, token: session.access_token });
  }

  function invokeFunction(name, body, signal) {
    if (!session?.access_token) throw new Error('এই কাজের জন্য লগইন করতে হবে');
    if (typeof name !== 'string' || !/^[a-z0-9-]{2,64}$/.test(name)) {
      throw new Error('অনুমোদিত Supabase function নয়');
    }
    return request(`/functions/v1/${name}`, {
      method: 'POST',
      body,
      token: session.access_token,
      signal
    });
  }

  function validateCredentials(email, password) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('সঠিক ইমেইল ঠিকানা লিখুন');
    if (String(password || '').length < 8) throw new Error('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে');
    return cleanEmail;
  }

  function requireCloudConsent() {
    const checkbox = document.getElementById('cloudDataConsent');
    if (!checkbox?.checked) throw new Error('ক্লাউডে প্রোফাইল ও কৃষি রেকর্ড সংরক্ষণের সম্মতি দিন');
  }

  function nextPage() {
    const requested = new URLSearchParams(global.location.search).get('next') || 'index.html';
    const allowed = new Set([
      'index.html', 'calendar.html', 'diagnose.html', 'expenses.html', 'loans.html',
      'market.html', 'market-listing.html', 'offices-helpline.html', 'profile.html',
      'settings.html', 'admin.html', 'verifier.html', 'voice.html', 'weather-flood.html'
    ]);
    return allowed.has(requested) ? requested : 'index.html';
  }

  function loginUrl() {
    const current = global.location.pathname.split('/').pop();
    const safeNext = current && current !== LOGIN_PAGE ? current : 'index.html';
    return `${LOGIN_PAGE}?next=${encodeURIComponent(safeNext)}`;
  }

  function setStatus(message, type = '') {
    const status = document.getElementById('authStatus');
    if (!status) return;
    status.textContent = String(message || '');
    status.className = `auth-status${type ? ` ${type}` : ''}`;
  }

  async function ensureFreshSession() {
    if (!session) return false;
    const expiresAt = Number(session.expires_at || 0) * 1000;
    if (!expiresAt || expiresAt > Date.now() + 60_000) return true;
    if (!session.refresh_token) {
      saveSession(null);
      return false;
    }
    try {
      const refreshed = await authRequest('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh_token });
      saveSession(refreshed);
      return true;
    } catch (_) {
      saveSession(null);
      return false;
    }
  }

  async function signOut({ redirect = true } = {}) {
    if (syncTimer) {
      global.clearTimeout(syncTimer);
      syncTimer = null;
    }
    try {
      await syncQueue;
    } catch (error) {
      global.dispatchEvent(new CustomEvent('agricare:cloud-sync-error', { detail: { message: error.message || 'সাইন আউটের আগে sync সম্পন্ন হয়নি' } }));
    }
    if (session && global.localStorage.getItem(ACTIVE_USER_KEY) === session.user.id) {
      try {
        await writeCloudData(cloudUserData());
        global.localStorage.removeItem(PENDING_SYNC_KEY);
      } catch (error) {
        global.dispatchEvent(new CustomEvent('agricare:cloud-sync-error', { detail: { message: error.message } }));
      }
    }
    try {
      if (session?.access_token && configReady()) {
        await request('/auth/v1/logout', { method: 'POST', token: session.access_token });
      }
    } catch (_) {
      // A revoked or expired remote session should not prevent local sign-out.
    }
    saveSession(null);
    global.localStorage.removeItem('agricare_gemini_api_key');
    global.localStorage.removeItem('agricare_gemini_consent');
    try { global.sessionStorage.removeItem('agricare_voice_chat_session_v1'); } catch (_) { /* Optional session-only history. */ }
    if (redirect && !IS_LOGIN_PAGE) global.location.replace(LOGIN_PAGE);
  }

  async function handleLogin(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      requireCloudConsent();
      const email = validateCredentials(form.elements.email.value, form.elements.password.value);
      const result = await authRequest('/auth/v1/token?grant_type=password', {
        email,
        password: form.elements.password.value
      });
      if (!result.access_token || !result.user?.id) throw new Error('Supabase লগইন সেশন দেয়নি');
      saveSession(result);
      await syncOnLogin();
      await applyPendingSignupProfile();
      global.location.replace(nextPage());
    } catch (error) {
      saveSession(null);
      setStatus(error.message || 'লগইন করা যায়নি', 'error');
      if (submit) submit.disabled = false;
    }
  }

  function setFieldError(id, message) {
    const node = document.getElementById(id);
    if (!node) return;
    node.textContent = String(message || '');
    node.hidden = !message;
  }

  function validateSignupStep1(form) {
    const name = String(form.elements.fullName?.value || '').trim();
    const phoneRaw = form.elements.phone?.value || '';
    const phone = normalizeBdPhone(phoneRaw);
    const nidRaw = form.elements.nid?.value || '';
    const nid = normalizeBdNid(nidRaw);
    const email = String(form.elements.email?.value || '').trim().toLowerCase();
    const password = String(form.elements.password?.value || '');
    let ok = true;

    if (name.length < 2 || name.length > 80) {
      setFieldError('errSignupName', 'পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।');
      ok = false;
    } else setFieldError('errSignupName', '');

    if (!phone) {
      setFieldError('errSignupPhone', 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
      ok = false;
    } else {
      form.elements.phone.value = phone;
      setFieldError('errSignupPhone', '');
    }

    if (!nid) {
      setFieldError('errSignupNid', '১০ (স্মার্ট), ১৩ অথবা ১৭ সংখ্যার সঠিক NID নম্বর লিখুন।');
      ok = false;
    } else {
      form.elements.nid.value = nid;
      setFieldError('errSignupNid', '');
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError('errSignupEmail', 'সঠিক ইমেইল ঠিকানা লিখুন।');
      ok = false;
    } else setFieldError('errSignupEmail', '');

    if (password.length < 8) {
      setFieldError('errSignupPassword', 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।');
      ok = false;
    } else setFieldError('errSignupPassword', '');

    return ok ? { name, phone, nid, email, password } : null;
  }

  function validateSignupStep2(form) {
    const district = String(form.elements.district?.value || '').trim();
    const upazila = String(form.elements.upazila?.value || '').trim().slice(0, 60);
    const farmerType = String(form.elements.farmerType?.value || '').trim();
    const hasKrishiCard = Boolean(form.elements.hasKrishiCard?.checked);
    let ok = true;

    if (!district) {
      setFieldError('errSignupDistrict', 'আপনার জেলা নির্বাচন করুন।');
      ok = false;
    } else setFieldError('errSignupDistrict', '');

    if (upazila.length < 2) {
      setFieldError('errSignupUpazila', 'উপজেলা বা ইউনিয়নের নাম লিখুন।');
      ok = false;
    } else setFieldError('errSignupUpazila', '');

    if (!ALLOWED_FARMER_TYPES.includes(farmerType)) {
      setFieldError('errSignupFarmerType', 'কৃষকের ধরন নির্বাচন করুন।');
      ok = false;
    } else setFieldError('errSignupFarmerType', '');

    return ok ? { district, upazila, farmerType, hasKrishiCard } : null;
  }

  function showSignupStep(step) {
    const s1 = document.getElementById('signupStep1');
    const s2 = document.getElementById('signupStep2');
    const pill1 = document.getElementById('signupStepPill1');
    const pill2 = document.getElementById('signupStepPill2');
    const count = document.getElementById('signupStepCount');
    const isStep2 = step === 2;
    if (s1) s1.hidden = isStep2;
    if (s2) s2.hidden = !isStep2;
    if (pill1) {
      pill1.classList.toggle('active', !isStep2);
      pill1.classList.toggle('done', isStep2);
    }
    if (pill2) pill2.classList.toggle('active', isStep2);
    if (count) count.textContent = isStep2 ? 'ধাপ ২ / ২' : 'ধাপ ১ / ২';
  }

  async function handleSignup(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    let signupEmail = '';
    try {
      const step1 = validateSignupStep1(form);
      if (!step1) {
        showSignupStep(1);
        setStatus('ধাপ ১-এর প্রয়োজনীয় তথ্যগুলো সঠিকভাবে পূরণ করুন।', 'error');
        return;
      }
      const step2 = validateSignupStep2(form);
      if (!step2) {
        showSignupStep(2);
        setStatus('ধাপ ২-এর এলাকা ও খামারের তথ্যগুলো সঠিকভাবে পূরণ করুন।', 'error');
        return;
      }
      requireCloudConsent();
      if (submit) submit.disabled = true;
      signupEmail = step1.email;
      // Save full profile locally (keyed by lowercase email) — NEVER put raw NID in auth user_metadata.
      global.localStorage.setItem(PENDING_SIGNUP_PROFILE_KEY, JSON.stringify({
        email: signupEmail,
        name: step1.name,
        phone: step1.phone,
        nid: step1.nid,
        district: step2.district,
        upazila: step2.upazila,
        farmerType: step2.farmerType,
        hasKrishiCard: step2.hasKrishiCard,
        avatarDataUrl: signupAvatarDataUrl || ''
      }));
      global.localStorage.removeItem(PENDING_SIGNUP_AVATAR_KEY);

      const signupRedirect = new URL('login.html', global.location.href).href;
      const result = await authRequest(`/auth/v1/signup?redirect_to=${encodeURIComponent(signupRedirect)}`, {
        email: signupEmail,
        password: step1.password,
        data: { full_name: step1.name }
      });
      if (!result.access_token || !result.user?.id) {
        setStatus('অ্যাকাউন্ট তৈরি হয়েছে। ইমেইলে আসা verification link নিশ্চিত করে তারপর লগইন করুন।', 'success');
        if (submit) submit.disabled = false;
        return;
      }
      saveSession(result);
      await syncOnLogin();
      await applyPendingSignupProfile();
      global.location.replace(nextPage());
    } catch (error) {
      try {
        const pending = JSON.parse(global.localStorage.getItem(PENDING_SIGNUP_PROFILE_KEY) || 'null');
        if (pending?.email === signupEmail) global.localStorage.removeItem(PENDING_SIGNUP_PROFILE_KEY);
      } catch (_) { /* Ignore malformed optional pending data. */ }
      saveSession(null);
      setStatus(error.message || 'অ্যাকাউন্ট তৈরি করা যায়নি', 'error');
      if (submit) submit.disabled = false;
    }
  }

  async function handleRecovery(event) {
    event.preventDefault();
    const email = String(event.currentTarget.elements.email.value || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStatus('সঠিক ইমেইল ঠিকানা লিখুন', 'error');
      return;
    }
    try {
      await authRequest('/auth/v1/recover', { email, redirect_to: new URL('https://kalams-code.github.io/Agricare/reset-password.html', global.location.href).href });
      setStatus('পাসওয়ার্ড reset করার নির্দেশনা ইমেইলে পাঠানো হয়েছে।', 'success');
    } catch (error) {
      setStatus(error.message || 'Reset ইমেইল পাঠানো যায়নি', 'error');
    }
  }

  async function handlePasswordReset(event, recoveryToken) {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      const password = String(form.elements.password.value || '');
      if (password.length < 8) throw new Error('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে');
      await request('/auth/v1/user', { method: 'PUT', body: { password }, token: recoveryToken });
      global.history.replaceState(null, '', `${global.location.pathname}${global.location.search}`);
      document.getElementById('passwordResetPanel').hidden = true;
      document.querySelector('.auth-tabs').classList.remove('hidden');
      document.querySelector('.auth-forms').classList.remove('hidden');
      setStatus('পাসওয়ার্ড পরিবর্তিত হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।', 'success');
    } catch (error) {
      setStatus(error.message || 'পাসওয়ার্ড পরিবর্তন করা যায়নি', 'error');
      if (submit) submit.disabled = false;
    }
  }

  async function handleAuthCallback() {
    const hash = new URLSearchParams(global.location.hash.replace(/^#/, ''));
    const accessToken = hash.get('access_token');
    const recoveryToken = hash.get('type') === 'recovery' ? accessToken : '';
    if (!accessToken || recoveryToken) return false;
    const tokenType = hash.get('token_type') || 'bearer';
    const expiresIn = Number(hash.get('expires_in') || 3600);
    const user = await request('/auth/v1/user', { token: accessToken });
    if (!user?.id) throw new Error('ইমেইল যাচাই সম্পন্ন হয়েছে, কিন্তু অ্যাকাউন্ট পাওয়া যায়নি');
    saveSession({
      access_token: accessToken,
      refresh_token: hash.get('refresh_token') || '',
      token_type: tokenType,
      expires_in: expiresIn,
      expires_at: Math.floor(Date.now() / 1000) + expiresIn,
      user
    });
    await syncOnLogin();
    await applyPendingSignupProfile();
    global.history.replaceState(null, '', `${global.location.pathname}${global.location.search}`);
    global.location.replace(nextPage());
    return true;
  }

  function initLoginPage() {
    const configWarning = document.getElementById('authConfigWarning');
    if (!configReady()) {
      configWarning?.classList.remove('hidden');
      document.querySelectorAll('.auth-forms input, .auth-forms select, .auth-forms button').forEach(element => { element.disabled = true; });
    }
    const signupDistrict = document.getElementById('signupDistrict');
    if (signupDistrict && global.AgriData?.populateDistrictSelect) {
      global.AgriData.populateDistrictSelect(signupDistrict, { includeEmpty: true, emptyLabel: 'জেলা নির্বাচন করুন' });
    }
    const signupForm = document.getElementById('signupForm');
    document.getElementById('loginForm')?.addEventListener('submit', handleLogin);
    signupForm?.addEventListener('submit', handleSignup);
    document.getElementById('signupNextBtn')?.addEventListener('click', () => {
      if (!signupForm) return;
      if (validateSignupStep1(signupForm)) {
        showSignupStep(2);
        setStatus('');
      } else {
        setStatus('পরবর্তী ধাপে যেতে উপরের ভুল তথ্যগুলো ঠিক করুন।', 'error');
      }
    });
    document.getElementById('signupBackBtn')?.addEventListener('click', () => {
      showSignupStep(1);
      setStatus('');
    });
    showSignupStep(1);
    const avatarInput = document.getElementById('signupAvatarInput');
    const avatarImage = document.getElementById('signupAvatarImage');
    const avatarFallback = document.getElementById('signupAvatarFallback');
    const clearAvatarBtn = document.getElementById('clearSignupAvatarBtn');
    avatarInput?.addEventListener('change', async () => {
      const file = avatarInput.files?.[0];
      if (!file) return;
      try {
        signupAvatarDataUrl = await prepareAvatarFile(file);
        avatarImage.src = signupAvatarDataUrl;
        avatarImage.hidden = false;
        avatarFallback.hidden = true;
        clearAvatarBtn.hidden = false;
      } catch (error) {
        signupAvatarDataUrl = '';
        avatarInput.value = '';
        setStatus(error.message || 'ছবি প্রস্তুত করা যায়নি', 'error');
      }
    });
    clearAvatarBtn?.addEventListener('click', () => {
      signupAvatarDataUrl = '';
      avatarInput.value = '';
      avatarImage.removeAttribute('src');
      avatarImage.hidden = true;
      avatarFallback.hidden = false;
      clearAvatarBtn.hidden = true;
    });
    const hash = new URLSearchParams(global.location.hash.replace(/^#/, ''));
    const recoveryToken = hash.get('type') === 'recovery' ? hash.get('access_token') : '';
    if (recoveryToken) {
      document.getElementById('passwordResetPanel').hidden = false;
      document.querySelector('.auth-tabs').classList.add('hidden');
      document.querySelector('.auth-forms').classList.add('hidden');
      document.getElementById('passwordResetForm')?.addEventListener('submit', event => handlePasswordReset(event, recoveryToken));
      setStatus('নতুন পাসওয়ার্ড লিখুন।', '');
    }
    document.querySelectorAll('[data-auth-view]').forEach(button => {
      button.addEventListener('click', () => {
        document.querySelectorAll('.auth-panel').forEach(panel => panel.classList.toggle('active', panel.id === button.dataset.authView));
        document.querySelectorAll('[data-auth-view]').forEach(tab => tab.setAttribute('aria-selected', String(tab === button)));
        setStatus('');
      });
    });
    document.getElementById('cloudDataConsent').checked = false;
  }

  function initRecoveryPage() {
    const configWarning = document.getElementById('authConfigWarning');
    if (!configReady()) {
      configWarning?.classList.remove('hidden');
      document.querySelectorAll('#recoveryForm input, #recoveryForm button').forEach(element => { element.disabled = true; });
    }
    document.getElementById('recoveryForm')?.addEventListener('submit', handleRecovery);
  }

  async function bootstrap() {
    if (IS_LOGIN_PAGE) {
      const callbackHash = new URLSearchParams(global.location.hash.replace(/^#/, ''));
      const isPasswordRecovery = callbackHash.get('type') === 'recovery' && Boolean(callbackHash.get('access_token'));
      try {
        if (await handleAuthCallback()) {
          readyResolve(true);
          return;
        }
      } catch (error) {
        global.history.replaceState(null, '', `${global.location.pathname}${global.location.search}`);
        initLoginPage();
        setStatus(`ইমেইল যাচাই করা যায়নি: ${error.message}`, 'error');
        readyResolve(false);
        return;
      }
      if (isPasswordRecovery) {
        initLoginPage();
        readyResolve(false);
        return;
      }
      if (await ensureFreshSession()) {
        try {
          await syncOnLogin();
          await applyPendingSignupProfile();
          global.location.replace(nextPage());
          return;
        } catch (error) {
          setStatus(`ক্লাউড ডেটা লোড হয়নি: ${error.message}`, 'error');
          saveSession(null);
        }
      }
      initLoginPage();
      readyResolve(false);
      return;
    }
    if (IS_RECOVERY_PAGE) {
      initRecoveryPage();
      readyResolve(false);
      return;
    }

    if (!configReady()) {
      global.location.replace(loginUrl());
      readyResolve(false);
      return;
    }
    if (!(await ensureFreshSession())) {
      global.location.replace(loginUrl());
      readyResolve(false);
      return;
    }
    try {
      await syncOnLogin();
      readyResolve(true);
      document.documentElement.classList.remove('auth-checking');
      global.dispatchEvent(new CustomEvent('agricare:auth-ready', { detail: { user: session.user } }));
    } catch (error) {
      console.error('AgriCare authentication startup failed:', error);
      setTimeout(() => global.location.replace(LOGIN_PAGE), 0);
      readyResolve(false);
    }
  }

  document.addEventListener('DOMContentLoaded', () => { bootstrap(); }, { once: true });
  document.addEventListener('DOMContentLoaded', () => {
    if (IS_AUTH_PAGE) return;
    document.getElementById('signOutBtn')?.addEventListener('click', () => signOut());
    global.addEventListener('agricare:auth-ready', event => {
      const email = document.getElementById('cloudAccountEmail');
      if (email) email.textContent = event.detail?.user?.email || 'লগইন করা';
      const status = document.getElementById('cloudSyncStatus');
      if (status) status.textContent = 'ক্লাউডে সংযুক্ত · আপনার প্রোফাইল ও কৃষি রেকর্ড sync হচ্ছে।';
    });
    global.addEventListener('agricare:cloud-sync-success', () => {
      const status = document.getElementById('cloudSyncStatus');
      if (status) status.textContent = `সর্বশেষ sync: ${new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })}`;
    });
    global.addEventListener('agricare:cloud-sync-error', event => {
      const status = document.getElementById('cloudSyncStatus');
      if (status) status.textContent = `ক্লাউড sync ব্যর্থ: ${event.detail?.message || 'ইন্টারনেট সংযোগ পরীক্ষা করুন'}`;
    });
  }, { once: true });
  global.addEventListener('pagehide', () => {
    if (syncTimer) global.clearTimeout(syncTimer);
    if (session && global.localStorage.getItem(ACTIVE_USER_KEY) === session.user.id) {
      syncQueue = syncQueue.then(() => writeCloudData(cloudUserData())).catch(() => {});
    }
  });

  global.addEventListener('agricare:cloud-sync-error', event => {
    const message = event.detail?.message || 'ক্লাউড sync ব্যর্থ হয়েছে';
    global.AppShell?.toast(`ক্লাউডে sync হয়নি: ${message}`, 'error');
  });

  global.AgriAuth = {
    getSession: () => session,
    getUser: () => session?.user || null,
    getAccessToken: () => session?.access_token || '',
    isConfigured: configReady,
    ready,
    listMarketListings,
    getMarketListing,
    createMarketListing,
    deleteMarketListing,
    updateMarketListingImage,
    recordMarketListingInterest,
    listMarketListingNotifications,
    getMarketInterestedProfile,
    markMarketListingNotificationsRead,
    uploadMarketPhoto,
    imageDataUrlToBlob,
    signOut,
    queueSync,
    flushSync,
    dataRequest,
    invokeFunction
  };
})(window);

/* ==========================================================================
   AgriCare — Schema-Validated Storage, Checksums & Offline Sync Queue
   ========================================================================== */
(function (global) {
  'use strict';

  const KEYS = {
    PROFILE: 'agricare_v2_profile',
    LANG: 'agricare_v2_lang',
    SUNLIGHT: 'agricare_v2_sunlight',
    CONSENT: 'agricare_v2_consent',
    SCAN_RECORDS: 'agricare_v2_scan_records',
    EXPENSES: 'agricare_v2_expenses',
    LOAN_DOCS: 'agricare_v2_loan_docs',
    ACTIVE_LOANS: 'agricare_v2_active_loans',
    VOICE_PREFS: 'agricare_v2_voice_prefs',
    NEWS_CACHE: 'agri_news_cache_v4',
    ARTICLE_CACHE: 'agri_full_articles_v4',
    LIVE_MARKET_PRICES: 'agri_live_market_prices',
    WEATHER_CACHE: 'agricare_v2_weather_cache',
    RIVERS_CACHE: 'agricare_v2_rivers_cache',
    MARKET_LISTINGS: 'agricare_v2_market_listings',
    MARKET_OWNER: 'agricare_v2_market_owner',
    MARKET_SAVED: 'agricare_v2_market_saved',
    MARKET_ALERTS: 'agricare_v2_market_alerts'
  };

  function writeEnvelope(key, payload, queueCloudSync = true) {
    try {
      const serialized = JSON.stringify(payload);
      const envelope = {
        v: 2,
        ts: Date.now(),
        sum: global.Security.computeChecksum(serialized),
        data: payload
      };
      localStorage.setItem(key, JSON.stringify(envelope));
      if (queueCloudSync) global.AgriAuth?.queueSync(key);
      return true;
    } catch (_) {
      return false;
    }
  }

  function readEnvelope(key, validator, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !('data' in parsed) || typeof parsed.sum !== 'string') {
        return fallback;
      }
      const serialized = JSON.stringify(parsed.data);
      if (global.Security.computeChecksum(serialized) !== parsed.sum) {
        localStorage.removeItem(key);
        return fallback;
      }
      if (typeof validator === 'function' && !validator(parsed.data)) {
        return fallback;
      }
      return parsed.data;
    } catch (_) {
      return fallback;
    }
  }

  const BN_DIGIT_MAP = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
  const ALLOWED_CROPS = ['ধান', 'আলু', 'টমেটো', 'ভুট্টা', 'মরিচ', 'পেঁয়াজ', 'ডাল', 'সরিষা/তেলবীজ', 'মসলা', 'বেগুন', 'সবজি'];
  const ALLOWED_FARMER_TYPES = ['', 'নিজস্ব জমির কৃষক', 'বর্গাচাষী', 'লীজ/আধি চাষী', 'কৃষি উদ্যোক্তা'];
  const ALLOWED_CROP_STAGES = ['', 'বীজতলা', 'চারা রোপণ', 'কুশি/বাড়ন্ত', 'থোর/ফুল', 'দানা গঠন/পাকা', 'ফসল কাটা/জমি প্রস্তুতি'];

  function normalizeDigits(value) {
    return String(value ?? '').replace(/[০-৯]/g, ch => BN_DIGIT_MAP[ch] || ch).trim();
  }

  function isValidBdPhone(value) {
    const clean = normalizeDigits(value).replace(/[\s-]/g, '').replace(/^\+?88/, '');
    return /^01[3-9]\d{8}$/.test(clean);
  }

  function normalizeBdPhone(value) {
    const clean = normalizeDigits(value).replace(/[\s-]/g, '').replace(/^\+?88/, '');
    return /^01[3-9]\d{8}$/.test(clean) ? clean : '';
  }

  function isValidBdNid(value) {
    const clean = normalizeDigits(value).replace(/[\s-]/g, '');
    return /^(?:\d{10}|\d{13}|\d{17})$/.test(clean);
  }

  function normalizeBdNid(value) {
    const clean = normalizeDigits(value).replace(/[\s-]/g, '');
    return isValidBdNid(clean) ? clean : '';
  }

  function maskNid(value) {
    const clean = normalizeDigits(value).replace(/[\s-]/g, '');
    if (clean.length < 4) return clean ? '••••' : '';
    return `${'•'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
  }

  function getProfile() {
    const def = {
      name: '', district: '', upazila: '', address: '', phone: '', nid: '',
      farmerType: '', hasKrishiCard: false, cropStage: '',
      farmArea: null, farmAreaUnit: 'শতাংশ', landType: '', soilType: '',
      irrigationSource: '', primaryCrops: [], avatarDataUrl: '', marketProfilePublic: false
    };
    const stored = readEnvelope(
      KEYS.PROFILE,
      d => d && typeof d === 'object' && typeof d.name === 'string' && typeof d.district === 'string',
      def
    ) || def;
    const profile = { ...def, ...stored };
    if (profile.name === 'কৃষক ভাই') profile.name = '';
    profile.upazila = String(profile.upazila || '').trim().slice(0, 60);
    profile.address = String(profile.address || '').trim().slice(0, 160);
    profile.nid = normalizeBdNid(profile.nid);
    profile.farmerType = ALLOWED_FARMER_TYPES.includes(profile.farmerType) ? profile.farmerType : '';
    profile.hasKrishiCard = Boolean(profile.hasKrishiCard);
    profile.cropStage = ALLOWED_CROP_STAGES.includes(profile.cropStage) ? profile.cropStage : '';
    profile.primaryCrops = Array.isArray(profile.primaryCrops)
      ? [...new Set(profile.primaryCrops.filter(crop => ALLOWED_CROPS.includes(crop)))]
      : [];
    profile.marketProfilePublic = Boolean(profile.marketProfilePublic);
    return profile;
  }

  function saveProfile(profile) {
    const allowedAreaUnits = ['শতাংশ', 'বিঘা', 'একর'];
    const allowedLandTypes = ['উঁচু জমি', 'মাঝারি জমি', 'নিচু / হাওর জমি'];
    const allowedSoilTypes = ['', 'দোআঁশ', 'বেলে-দোআঁশ', 'এঁটেল', 'পলি/হাওর', 'জানি না'];
    const allowedIrrigation = ['', 'বৃষ্টিনির্ভর', 'নলকূপ/পাম্প', 'খাল/নদী', 'মিশ্র', 'জানি না'];
    const area = Number(normalizeDigits(profile?.farmArea ?? ''));
    const cleanPhoneRaw = normalizeDigits(profile?.phone || '').replace(/[\s-]/g, '').replace(/^\+?88/, '');
    const clean = {
      name: String(profile?.name || '').trim().slice(0, 80),
      district: String(profile?.district || '').trim().slice(0, 40),
      upazila: String(profile?.upazila || '').trim().slice(0, 60),
      address: String(profile?.address || '').trim().slice(0, 160),
      phone: isValidBdPhone(cleanPhoneRaw) ? cleanPhoneRaw : cleanPhoneRaw.slice(0, 20),
      nid: normalizeBdNid(profile?.nid || ''),
      farmerType: ALLOWED_FARMER_TYPES.includes(profile?.farmerType) ? profile.farmerType : '',
      hasKrishiCard: Boolean(profile?.hasKrishiCard),
      cropStage: ALLOWED_CROP_STAGES.includes(profile?.cropStage) ? profile.cropStage : '',
      farmArea: Number.isFinite(area) && area > 0 && area <= 100000 ? area : null,
      farmAreaUnit: allowedAreaUnits.includes(profile?.farmAreaUnit) ? profile.farmAreaUnit : 'শতাংশ',
      landType: allowedLandTypes.includes(profile?.landType) ? profile.landType : '',
      soilType: allowedSoilTypes.includes(profile?.soilType) ? profile.soilType : '',
      irrigationSource: allowedIrrigation.includes(profile?.irrigationSource) ? profile.irrigationSource : '',
      primaryCrops: Array.isArray(profile?.primaryCrops)
        ? [...new Set(profile.primaryCrops.filter(crop => ALLOWED_CROPS.includes(crop)))].slice(0, ALLOWED_CROPS.length)
        : [],
      marketProfilePublic: Boolean(profile?.marketProfilePublic),
      avatarDataUrl: typeof profile?.avatarDataUrl === 'string' && profile.avatarDataUrl.length <= 80000 &&
        /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(profile.avatarDataUrl)
        ? profile.avatarDataUrl
        : ''
    };
    writeEnvelope(KEYS.PROFILE, clean);
    return clean;
  }

  /* Strict PII-free agronomic context for Google Gemini AI prompts.
     NEVER includes name, nid, phone, email, or avatarDataUrl. */
  function getAiFarmContext() {
    const p = getProfile();
    const lines = [];
    if (p.district) {
      lines.push(`জেলা: ${p.district}${p.upazila ? `, উপজেলা/ইউনিয়ন: ${p.upazila}` : ''}`);
    } else if (p.upazila) {
      lines.push(`উপজেলা/ইউনিয়ন: ${p.upazila}`);
    }
    if (p.farmArea) lines.push(`জমির পরিমাণ: ${p.farmArea} ${p.farmAreaUnit || 'শতাংশ'}`);
    if (p.landType) lines.push(`জমির ধরন: ${p.landType}`);
    if (p.soilType && p.soilType !== 'জানি না') lines.push(`মাটির ধরন: ${p.soilType}`);
    if (p.irrigationSource && p.irrigationSource !== 'জানি না') lines.push(`সেচের উৎস: ${p.irrigationSource}`);
    if (p.primaryCrops.length) lines.push(`প্রধান ফসল: ${p.primaryCrops.join(', ')}`);
    if (p.cropStage) lines.push(`বর্তমান ফসলের ধাপ: ${p.cropStage}`);
    if (p.farmerType) lines.push(`কৃষকের ধরন: ${p.farmerType}`);
    lines.push(`কৃষি উপকরণ সহায়তা কার্ড: ${p.hasKrishiCard ? 'আছে' : 'নেই'}`);
    return lines.length > 1 ? lines.join(' | ') : '';
  }

  function getAiFarmContextTags() {
    const p = getProfile();
    const tags = [];
    if (p.district) tags.push(p.district);
    if (p.landType) tags.push(p.landType);
    if (p.soilType && p.soilType !== 'জানি না') tags.push(`${p.soilType} মাটি`);
    if (p.primaryCrops.length) tags.push(p.primaryCrops.slice(0, 2).join('·'));
    if (p.cropStage) tags.push(p.cropStage);
    return tags;
  }

  function prepareProfileAvatar(file) {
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
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        if (dataUrl.length > 80000) {
          reject(new Error('ছবিটি ছোট করে সংরক্ষণ করা যাচ্ছে না; অন্য ছবি দিন'));
          return;
        }
        resolve(dataUrl);
      };
      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('ছবিটি খোলা যায়নি'));
      };
      image.src = objectUrl;
    });
  }

  function getLang() {
    const val = localStorage.getItem(KEYS.LANG);
    return val === 'en' ? 'en' : 'bn';
  }

  function setLang(lang) {
    const safe = lang === 'en' ? 'en' : 'bn';
    localStorage.setItem(KEYS.LANG, safe);
    return safe;
  }

  function getSunlightMode() {
    return localStorage.getItem(KEYS.SUNLIGHT) === '1';
  }

  function setSunlightMode(enabled) {
    localStorage.setItem(KEYS.SUNLIGHT, enabled ? '1' : '0');
  }

  function isAppOnline() {
    return navigator.onLine !== false;
  }

  function getConsent() {
    return readEnvelope(
      KEYS.CONSENT,
      d => d && typeof d === 'object' && typeof d.accepted === 'boolean' && typeof d.timestamp === 'number',
      null
    );
  }

  function saveConsent() {
    const record = { accepted: true, timestamp: Date.now(), version: '2.0' };
    writeEnvelope(KEYS.CONSENT, record);
    global.dispatchEvent(new CustomEvent('agricare:consent-change'));
    return record;
  }

  function clearConsent() {
    localStorage.removeItem(KEYS.CONSENT);
    global.dispatchEvent(new CustomEvent('agricare:consent-change'));
  }

  function getScanRecords() {
    return readEnvelope(KEYS.SCAN_RECORDS, d => Array.isArray(d), []);
  }

  function addScanRecord(record) {
    const list = getScanRecords();
    const entry = {
      id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      crop: String(record.crop || ''),
      diseaseId: String(record.diseaseId || ''),
      bnName: String(record.bnName || ''),
      enName: String(record.enName || ''),
      activeIngredient: String(record.activeIngredient || ''),
      dosagePerLiter: String(record.dosagePerLiter || ''),
      confidence: Number(record.confidence) || 90,
      landSize: Number(record.landSize) || 33,
      landUnit: String(record.landUnit || 'decimal'),
      waterLiters: Number(record.waterLiters) || 0,
      medicineAmount: String(record.medicineAmount || ''),
      district: getProfile().district,
      farmerName: getProfile().name,
      imageDataUrl: typeof record.imageDataUrl === 'string' && record.imageDataUrl.startsWith('data:image/')
        ? record.imageDataUrl
        : '',
      exifStripped: true,
      createdAt: Date.now(),
      syncStatus: 'pending'
    };
    list.unshift(entry);
    writeEnvelope(KEYS.SCAN_RECORDS, list.slice(0, 30));
    return entry;
  }

  function updateScanSyncState(ids, status) {
    if (!Array.isArray(ids) || !ids.length) return;
    const idSet = new Set(ids);
    const records = getScanRecords();
    let changed = false;
    const updated = records.map(record => {
      if (!idSet.has(record.id)) return record;
      if (status === 'syncing' && record.syncStatus !== 'pending') return record;
      if (status === 'pending' && record.syncStatus !== 'syncing') return record;
      if (status === 'synced' && record.syncStatus === 'synced') return record;
      changed = true;
      return {
        ...record,
        syncStatus: status,
        ...(status === 'synced' ? { syncedAt: Date.now() } : {})
      };
    });
    if (changed) writeEnvelope(KEYS.SCAN_RECORDS, updated, false);
  }

  function deleteScanRecord(id) {
    const updated = getScanRecords().filter(r => r.id !== id);
    writeEnvelope(KEYS.SCAN_RECORDS, updated);
    return updated;
  }

  function getExpenses() {
    const data = readEnvelope(KEYS.EXPENSES, d => Array.isArray(d), null);
    if (!data) {
      localStorage.setItem(`${KEYS.EXPENSES}_init`, '1');
      return [];
    }
    const userEntries = data.filter(item => item && item.seed !== true && !/^exp-seed-\d+$/.test(item.id || ''));
    if (userEntries.length !== data.length) writeEnvelope(KEYS.EXPENSES, userEntries);
    return userEntries;
  }

  function addExpense(entry) {
    const list = getExpenses();
    const item = {
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: entry.type === 'income' ? 'income' : 'expense',
      crop: String(entry.crop || ''),
      category: String(entry.category || 'অন্যান্য'),
      amount: Math.max(0, Number(entry.amount) || 0),
      date: String(entry.date || new Date().toISOString().slice(0, 10)),
      note: String(entry.note || '').trim().slice(0, 120)
    };
    list.unshift(item);
    localStorage.setItem(`${KEYS.EXPENSES}_init`, '1');
    writeEnvelope(KEYS.EXPENSES, list);
    return list;
  }

  function updateExpense(id, patch) {
    const list = getExpenses().map(item => {
      if (item.id !== id) return item;
      return {
        ...item,
        type: patch.type === 'income' ? 'income' : 'expense',
        crop: String(patch.crop || item.crop),
        category: String(patch.category || item.category),
        amount: Math.max(0, Number(patch.amount) || 0),
        date: String(patch.date || item.date),
        note: String(patch.note ?? item.note).trim().slice(0, 120),
        seed: false
      };
    });
    localStorage.setItem(`${KEYS.EXPENSES}_init`, '1');
    writeEnvelope(KEYS.EXPENSES, list);
    return list;
  }

  function clearAllExpenses() {
    localStorage.setItem(`${KEYS.EXPENSES}_init`, '1');
    writeEnvelope(KEYS.EXPENSES, []);
    return [];
  }

  function deleteExpense(id) {
    const updated = getExpenses().filter(e => e.id !== id);
    localStorage.setItem(`${KEYS.EXPENSES}_init`, '1');
    writeEnvelope(KEYS.EXPENSES, updated);
    return updated;
  }

  function getLoanChecklist() {
    return readEnvelope(KEYS.LOAN_DOCS, d => d && typeof d === 'object', {});
  }

  function setLoanChecklistItem(docId, checked) {
    const current = getLoanChecklist();
    current[docId] = Boolean(checked);
    writeEnvelope(KEYS.LOAN_DOCS, current);
    return current;
  }

  function getActiveLoans() {
    return readEnvelope(KEYS.ACTIVE_LOANS, d => Array.isArray(d), []);
  }

  function saveActiveLoans(list) {
    const clean = Array.isArray(list) ? list.slice(0, 30) : [];
    writeEnvelope(KEYS.ACTIVE_LOANS, clean);
    return clean;
  }

  function addActiveLoan(loan) {
    const allowedBanks = ['বাংলাদেশ কৃষি ব্যাংক', 'রাকাব', 'সোনালী ব্যাংক', 'জনতা ব্যাংক', 'অগ্রণী ব্যাংক', 'রূপালী ব্যাংক', 'অন্যান্য'];
    const amount = Number(normalizeDigits(loan?.amount ?? ''));
    const rate = Number(normalizeDigits(loan?.rate ?? ''));
    const dueDate = String(loan?.dueDate || '').trim();
    if (!Number.isFinite(amount) || amount < 500 || amount > 50000000) {
      throw new Error('সঠিক ঋণের পরিমাণ লিখুন (৳৫০০ থেকে বেশি)');
    }
    if (!Number.isFinite(rate) || rate < 0 || rate > 30) {
      throw new Error('সঠিক সুদের হার লিখুন');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      throw new Error('পরিশোধের শেষ তারিখ নির্বাচন করুন');
    }
    const list = getActiveLoans();
    const entry = {
      id: `loan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      bank: allowedBanks.includes(loan?.bank) ? loan.bank : 'অন্যান্য',
      amount: Math.round(amount),
      rate: Number(rate.toFixed(2)),
      dueDate,
      createdAt: Date.now(),
      paid: false
    };
    list.unshift(entry);
    return saveActiveLoans(list);
  }

  function markActiveLoanPaid(id) {
    const updated = getActiveLoans().map(item => (
      item && item.id === id ? { ...item, paid: !item.paid, paidAt: !item.paid ? Date.now() : null } : item
    ));
    return saveActiveLoans(updated);
  }

  function deleteActiveLoan(id) {
    const updated = getActiveLoans().filter(item => item && item.id !== id);
    return saveActiveLoans(updated);
  }

  function getVoicePrefs() {
    const def = { voiceURI: '', rate: 0.94 };
    const stored = readEnvelope(
      KEYS.VOICE_PREFS,
      d => d && typeof d === 'object' && typeof d.voiceURI === 'string' && typeof d.rate === 'number',
      def
    ) || def;
    const rate = Number(stored.rate);
    return {
      voiceURI: String(stored.voiceURI || '').slice(0, 200),
      rate: Number.isFinite(rate) && rate >= 0.7 && rate <= 1.3 ? rate : 0.94
    };
  }

  function setVoicePrefs(prefs) {
    const current = getVoicePrefs();
    const nextRate = Number(prefs?.rate ?? current.rate);
    const clean = {
      voiceURI: typeof prefs?.voiceURI === 'string' ? prefs.voiceURI.slice(0, 200) : current.voiceURI,
      rate: Number.isFinite(nextRate) && nextRate >= 0.7 && nextRate <= 1.3 ? nextRate : 0.94
    };
    writeEnvelope(KEYS.VOICE_PREFS, clean);
    return clean;
  }

  function getNewsCache() {
    localStorage.removeItem('agricare_v2_news_cache');
    localStorage.removeItem('agri_news_cache');
    localStorage.removeItem('agri_news_cache_v3');
    localStorage.removeItem('agri_article_cache');
    localStorage.removeItem('agri_full_articles_v3');
    return readEnvelope(KEYS.NEWS_CACHE, d => d && Array.isArray(d.articles) && typeof d.fetchedAt === 'number', null);
  }

  function setNewsCache(articles) {
    writeEnvelope(KEYS.NEWS_CACHE, { fetchedAt: Date.now(), articles });
  }

  function getArticleCache(url) {
    const cache = readEnvelope(KEYS.ARTICLE_CACHE, d => d && typeof d === 'object', {});
    return cache[url] || null;
  }

  function setArticleCache(url, articleObj) {
    const cache = readEnvelope(KEYS.ARTICLE_CACHE, d => d && typeof d === 'object', {});
    const keys = Object.keys(cache);
    if (keys.length >= 25) delete cache[keys[0]];
    cache[url] = { fetchedAt: Date.now(), ...articleObj };
    writeEnvelope(KEYS.ARTICLE_CACHE, cache);
  }

  function getLiveMarketPricesCache() {
    const cache = readEnvelope(
      KEYS.LIVE_MARKET_PRICES,
      d => d && typeof d === 'object' && Array.isArray(d.items) && typeof d.fetchedAt === 'number',
      null
    );
    if (!cache) return null;
    const verifiedItems = cache.items
      .filter(item => item && item.liveDam === true)
      .map(item => ({
        ...item,
        wMin: Number.isFinite(item.wMin) ? item.wMin : null,
        wMax: Number.isFinite(item.wMax) ? item.wMax : null,
        change: item.change || '—'
      }));
    if (verifiedItems.length !== cache.items.length) {
      const cleanCache = { ...cache, items: verifiedItems };
      writeEnvelope(KEYS.LIVE_MARKET_PRICES, cleanCache);
      return cleanCache;
    }
    return { ...cache, items: verifiedItems };
  }

  function setLiveMarketPricesCache(payload) {
    writeEnvelope(KEYS.LIVE_MARKET_PRICES, { ...payload, fetchedAt: Date.now() });
  }

  function getRiversCache() {
    return readEnvelope(
      KEYS.RIVERS_CACHE,
      d => d && typeof d === 'object' && Array.isArray(d.stations) && typeof d.fetchedAt === 'number',
      null
    );
  }

  function setRiversCache(stations) {
    writeEnvelope(KEYS.RIVERS_CACHE, { fetchedAt: Date.now(), stations: Array.isArray(stations) ? stations : [] });
  }

  function getWeatherCache(district) {
    const cache = readEnvelope(KEYS.WEATHER_CACHE, d => d && typeof d === 'object', {});
    return cache[district] || null;
  }

  function setWeatherCache(district, data) {
    const cache = readEnvelope(KEYS.WEATHER_CACHE, d => d && typeof d === 'object', {});
    cache[district] = { fetchedAt: Date.now(), data };
    writeEnvelope(KEYS.WEATHER_CACHE, cache);
  }

  function getMarketOwnerId() {
    let id = localStorage.getItem(KEYS.MARKET_OWNER);
    if (!id) {
      id = `farmer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(KEYS.MARKET_OWNER, id);
    }
    return id;
  }

  function getMarketListings() {
    const saved = readEnvelope(KEYS.MARKET_LISTINGS, d => Array.isArray(d), []);
    const userListings = saved.filter(item => item && item.demo !== true && !String(item.id || '').startsWith('demo-'));
    if (userListings.length !== saved.length) writeEnvelope(KEYS.MARKET_LISTINGS, userListings);
    return userListings;
  }

  function saveMarketListings(list) {
    return writeEnvelope(KEYS.MARKET_LISTINGS, list);
  }

  function getMarketIdSet(type) {
    const key = type === 'alerts' ? KEYS.MARKET_ALERTS : KEYS.MARKET_SAVED;
    const ids = readEnvelope(key, d => Array.isArray(d), []);
    const userIds = ids.filter(id => !String(id).startsWith('demo-'));
    if (userIds.length !== ids.length) writeEnvelope(key, userIds);
    return userIds;
  }

  function toggleMarketId(type, id) {
    const key = type === 'alerts' ? KEYS.MARKET_ALERTS : KEYS.MARKET_SAVED;
    const set = getMarketIdSet(type);
    const exists = set.includes(id);
    const updated = exists ? set.filter(item => item !== id) : [...set, id];
    writeEnvelope(key, updated);
    return { active: !exists, list: updated };
  }

  function wipeAllData() {
    Object.values(KEYS).forEach(k => {
      localStorage.removeItem(k);
      localStorage.removeItem(`${k}_init`);
    });
    global.AgriAuth?.queueSync(KEYS.PROFILE);
  }

  global.Storage = {
    KEYS,
    ALLOWED_CROPS,
    ALLOWED_FARMER_TYPES,
    ALLOWED_CROP_STAGES,
    normalizeDigits,
    isValidBdPhone,
    normalizeBdPhone,
    isValidBdNid,
    normalizeBdNid,
    maskNid,
    getProfile,
    saveProfile,
    getAiFarmContext,
    getAiFarmContextTags,
    prepareProfileAvatar,
    getLang,
    setLang,
    getSunlightMode,
    setSunlightMode,
    isAppOnline,
    getConsent,
    saveConsent,
    clearConsent,
    getScanRecords,
    addScanRecord,
    deleteScanRecord,
    getExpenses,
    addExpense,
    updateExpense,
    clearAllExpenses,
    deleteExpense,
    getLoanChecklist,
    setLoanChecklistItem,
    getActiveLoans,
    saveActiveLoans,
    addActiveLoan,
    markActiveLoanPaid,
    deleteActiveLoan,
    getVoicePrefs,
    setVoicePrefs,
    getNewsCache,
    setNewsCache,
    getArticleCache,
    setArticleCache,
    getLiveMarketPricesCache,
    setLiveMarketPricesCache,
    getRiversCache,
    setRiversCache,
    getWeatherCache,
    setWeatherCache,
    getMarketOwnerId,
    getMarketListings,
    saveMarketListings,
    getMarketIdSet,
    toggleMarketId,
    wipeAllData
  };

  global.addEventListener('agricare:cloud-sync-start', event => {
    updateScanSyncState(event.detail?.scanRecordIds, 'syncing');
    global.dispatchEvent(new CustomEvent('agricare:scan-sync-state-change'));
  });
  global.addEventListener('agricare:cloud-sync-success', event => {
    updateScanSyncState(event.detail?.scanRecordIds, 'synced');
    global.dispatchEvent(new CustomEvent('agricare:scan-sync-state-change'));
  });
  global.addEventListener('agricare:cloud-sync-error', event => {
    updateScanSyncState(event.detail?.scanRecordIds, 'pending');
    global.dispatchEvent(new CustomEvent('agricare:scan-sync-state-change'));
  });
})(window);

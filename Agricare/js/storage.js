/* ==========================================================================
   AgriCare — Schema-Validated Storage, Checksums & Offline Sync Queue
   ========================================================================== */
(function (global) {
  'use strict';

  const KEYS = {
    PROFILE: 'agricare_v2_profile',
    LANG: 'agricare_v2_lang',
    SUNLIGHT: 'agricare_v2_sunlight',
    OFFLINE_SIM: 'agricare_v2_offline_sim',
    CONSENT: 'agricare_v2_consent',
    SCAN_RECORDS: 'agricare_v2_scan_records',
    EXPENSES: 'agricare_v2_expenses',
    LOAN_DOCS: 'agricare_v2_loan_docs',
    NEWS_CACHE: 'agri_news_cache_v4',
    ARTICLE_CACHE: 'agri_full_articles_v4',
    LIVE_MARKET_PRICES: 'agri_live_market_prices',
    WEATHER_CACHE: 'agricare_v2_weather_cache',
    MARKET_LISTINGS: 'agricare_v2_market_listings',
    MARKET_OWNER: 'agricare_v2_market_owner',
    MARKET_SAVED: 'agricare_v2_market_saved',
    MARKET_ALERTS: 'agricare_v2_market_alerts'
  };

  function writeEnvelope(key, payload) {
    try {
      const serialized = JSON.stringify(payload);
      const envelope = {
        v: 2,
        ts: Date.now(),
        sum: global.Security.computeChecksum(serialized),
        data: payload
      };
      localStorage.setItem(key, JSON.stringify(envelope));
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

  function getProfile() {
    const def = { name: 'কৃষক ভাই', district: 'সিলেট', phone: '' };
    return readEnvelope(
      KEYS.PROFILE,
      d => d && typeof d === 'object' && typeof d.name === 'string' && typeof d.district === 'string',
      def
    );
  }

  function saveProfile(profile) {
    const clean = {
      name: String(profile?.name || 'কৃষক ভাই').trim().slice(0, 60) || 'কৃষক ভাই',
      district: String(profile?.district || 'সিলেট').trim().slice(0, 40) || 'সিলেট',
      phone: String(profile?.phone || '').trim().slice(0, 20)
    };
    writeEnvelope(KEYS.PROFILE, clean);
    return clean;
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

  function getOfflineSim() {
    return localStorage.getItem(KEYS.OFFLINE_SIM) === '1';
  }

  function setOfflineSim(sim) {
    localStorage.setItem(KEYS.OFFLINE_SIM, sim ? '1' : '0');
  }

  function isAppOnline() {
    return navigator.onLine !== false && !getOfflineSim();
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
    return record;
  }

  function getScanRecords() {
    return readEnvelope(KEYS.SCAN_RECORDS, d => Array.isArray(d), []);
  }

  function addScanRecord(record) {
    const list = getScanRecords();
    const online = isAppOnline();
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
      syncStatus: online ? 'synced' : 'pending'
    };
    list.unshift(entry);
    writeEnvelope(KEYS.SCAN_RECORDS, list.slice(0, 30));
    return entry;
  }

  function syncPendingRecords() {
    if (!isAppOnline()) return { synced: 0, remaining: getScanRecords().filter(r => r.syncStatus === 'pending').length };
    const list = getScanRecords();
    let count = 0;
    const updated = list.map(rec => {
      if (rec.syncStatus === 'pending') {
        count++;
        return { ...rec, syncStatus: 'synced', syncedAt: Date.now() };
      }
      return rec;
    });
    writeEnvelope(KEYS.SCAN_RECORDS, updated);
    return { synced: count, remaining: 0 };
  }

  function deleteScanRecord(id) {
    const updated = getScanRecords().filter(r => r.id !== id);
    writeEnvelope(KEYS.SCAN_RECORDS, updated);
    return updated;
  }

  function getSeedExpenses() {
    const today = new Date().toISOString().slice(0, 10);
    return [
      {
        id: 'exp-seed-1',
        type: 'expense',
        crop: 'বোরো ধান',
        category: 'বীজ',
        amount: 1600,
        date: today,
        note: 'সিলেট বোরো ব্রি ধান৮৯ বীজ (নমুনা)',
        seed: true
      },
      {
        id: 'exp-seed-2',
        type: 'expense',
        crop: 'বোরো ধান',
        category: 'সার',
        amount: 3400,
        date: today,
        note: 'ইউরিয়া, টিএসপি ও পটাশ সার (নমুনা)',
        seed: true
      },
      {
        id: 'exp-seed-3',
        type: 'expense',
        crop: 'বোরো ধান',
        category: 'সেচ',
        amount: 2200,
        date: today,
        note: 'বিদ্যুৎ/ডিজেল পাম্প সেচ চার্জ (নমুনা)',
        seed: true
      },
      {
        id: 'exp-seed-4',
        type: 'income',
        crop: 'বোরো ধান',
        category: 'ফসল বিক্রি',
        amount: 19800,
        date: today,
        note: '১৫ মণ বোরো ধান বিক্রি @ ৳১,৩২০ (নমুনা)',
        seed: true
      }
    ];
  }

  function getExpenses() {
    const initialized = localStorage.getItem(`${KEYS.EXPENSES}_init`);
    const data = readEnvelope(KEYS.EXPENSES, d => Array.isArray(d), null);
    if (!data && !initialized) {
      const seed = getSeedExpenses();
      localStorage.setItem(`${KEYS.EXPENSES}_init`, '1');
      writeEnvelope(KEYS.EXPENSES, seed);
      return seed;
    }
    return data || [];
  }

  function addExpense(entry) {
    const list = getExpenses();
    const item = {
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: entry.type === 'income' ? 'income' : 'expense',
      crop: String(entry.crop || 'বোরো ধান'),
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
    return readEnvelope(
      KEYS.LIVE_MARKET_PRICES,
      d => d && typeof d === 'object' && Array.isArray(d.items) && typeof d.fetchedAt === 'number',
      null
    );
  }

  function setLiveMarketPricesCache(payload) {
    writeEnvelope(KEYS.LIVE_MARKET_PRICES, { ...payload, fetchedAt: Date.now() });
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

  function getMarketListings(defaultSeed) {
    const saved = readEnvelope(KEYS.MARKET_LISTINGS, d => Array.isArray(d), null);
    if (saved) return saved;
    writeEnvelope(KEYS.MARKET_LISTINGS, defaultSeed);
    return defaultSeed.slice();
  }

  function saveMarketListings(list) {
    return writeEnvelope(KEYS.MARKET_LISTINGS, list);
  }

  function getMarketIdSet(type) {
    const key = type === 'alerts' ? KEYS.MARKET_ALERTS : KEYS.MARKET_SAVED;
    return readEnvelope(key, d => Array.isArray(d), []);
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
  }

  global.Storage = {
    KEYS,
    getProfile,
    saveProfile,
    getLang,
    setLang,
    getSunlightMode,
    setSunlightMode,
    getOfflineSim,
    setOfflineSim,
    isAppOnline,
    getConsent,
    saveConsent,
    getScanRecords,
    addScanRecord,
    syncPendingRecords,
    deleteScanRecord,
    getExpenses,
    addExpense,
    updateExpense,
    clearAllExpenses,
    deleteExpense,
    getLoanChecklist,
    setLoanChecklistItem,
    getNewsCache,
    setNewsCache,
    getArticleCache,
    setArticleCache,
    getLiveMarketPricesCache,
    setLiveMarketPricesCache,
    getWeatherCache,
    setWeatherCache,
    getMarketOwnerId,
    getMarketListings,
    saveMarketListings,
    getMarketIdSet,
    toggleMarketId,
    wipeAllData
  };
})(window);

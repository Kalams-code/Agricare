/* ==========================================================================
   AgriCare — Live Market Price Engine (Proxy + DAM Live + HDX + 6h Cache)
   ========================================================================== */
(function (global) {
  'use strict';

  const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
  const LOCAL_PROXY_URL = 'http://localhost:3001/api/market-prices';
  const DAM_HOME_URL = 'https://market.dam.gov.bd/';
  const DAM_REPORT_URL = 'https://market.dam.gov.bd/market_daily_price_report';
  const TCB_DAILY_URL = 'https://tcb.gov.bd/pages/daily-rmps';
  const DAM_JINA_URL = 'https://r.jina.ai/https://market.dam.gov.bd/';
  const TCB_JINA_URL = 'https://r.jina.ai/https://tcb.gov.bd/pages/daily-rmps';
  const DAM_ALLORIGINS_URL = 'https://api.allorigins.win/raw?url=' + encodeURIComponent('https://market.dam.gov.bd/');

  const DAM_NAME_MAP = [
    { match: /aman.*fine|আমন চাল\s*[-–]\s*সরু/i, id: 'aman-fine', nameBn: 'আমন চাল (চিকন)', category: 'চাল ও ধান', unit: 'কেজি' },
    { match: /aman.*med|আমন চাল\s*[-–]\s*মাঝারি/i, id: 'aman-med', nameBn: 'আমন চাল (মাঝারি)', category: 'চাল ও ধান', unit: 'কেজি' },
    { match: /aman.*coarse|আমন চাল\s*[-–]\s*মোটা/i, id: 'aman-coarse', nameBn: 'আমন চাল (মোটা)', category: 'চাল ও ধান', unit: 'কেজি' },
    { match: /boro.*fine|বোরো চাল\s*[-–]\s*সরু/i, id: 'boro-fine', nameBn: 'বোরো চাল (চিকন)', category: 'চাল ও ধান', unit: 'কেজি' },
    { match: /boro.*med|বোরো চাল\s*[-–]\s*মাঝারি/i, id: 'boro-med', nameBn: 'বোরো চাল (মাঝারি)', category: 'চাল ও ধান', unit: 'কেজি' },
    { match: /boro.*coarse|বোরো চাল\s*[-–]\s*মোটা/i, id: 'boro-coarse', nameBn: 'বোরো চাল (মোটা)', category: 'চাল ও ধান', unit: 'কেজি' },
    { match: /ata|flour|আটা/i, id: 'ata-loose', nameBn: 'আটা (প্যাকেটজাত)', category: 'চাল ও ধান', unit: 'কেজি' },
    { match: /potato|আলু/i, id: 'potato-diamond', nameBn: 'আলু (ডায়মন্ড/দেশি)', category: 'আলু ও পেঁয়াজ', unit: 'কেজি' },
    { match: /onion.*local|deshi.*onion|পেঁয়াজ\s*[-–]\s*দেশ[ীি]/i, id: 'onion-local', nameBn: 'দেশি পেঁয়াজ', category: 'আলু ও পেঁয়াজ', unit: 'কেজি' },
    { match: /onion|পেঁয়াজ/i, id: 'onion-imp', nameBn: 'পেঁয়াজ (আমদানি)', category: 'আলু ও পেঁয়াজ', unit: 'কেজি' },
    { match: /tomato|টমেটো/i, id: 'tomato', nameBn: 'পাকা টমেটো', category: 'সবজি', unit: 'কেজি' },
    { match: /brinjal|eggplant|বেগুন/i, id: 'brinjal', nameBn: 'বেগুন', category: 'সবজি', unit: 'কেজি' },
    { match: /chilli|chili|কাঁচা মরিচ/i, id: 'green-chilli', nameBn: 'কাঁচা মরিচ', category: 'মসলা ও ডাল', unit: 'কেজি' },
    { match: /garlic.*imp|রসুন\s*[-–]\s*আমদানিকৃত/i, id: 'garlic-imp', nameBn: 'রসুন (আমদানি)', category: 'মসলা ও ডাল', unit: 'কেজি' },
    { match: /garlic|রসুন/i, id: 'garlic-local', nameBn: 'রসুন (দেশি)', category: 'মসলা ও ডাল', unit: 'কেজি' },
    { match: /ginger.*imp|আদা\s*[-–]\s*আমদানিকৃত/i, id: 'ginger-imp', nameBn: 'আদা (আমদানি)', category: 'মসলা ও ডাল', unit: 'কেজি' },
    { match: /ginger|আদা/i, id: 'ginger', nameBn: 'আদা (দেশি)', category: 'মসলা ও ডাল', unit: 'কেজি' },
    { match: /lentil|masur|মসুর ডাল/i, id: 'masur-fine', nameBn: 'মসুর ডাল', category: 'মসলা ও ডাল', unit: 'কেজি' },
    { match: /মুগ ডাল/i, id: 'mung-dal', nameBn: 'মুগ ডাল', category: 'মসলা ও ডাল', unit: 'কেজি' },
    { match: /ছোলা/i, id: 'chickpea', nameBn: 'ছোলা (গোটা)', category: 'মসলা ও ডাল', unit: 'কেজি' },
    { match: /soybean|সয়াবিন তেল/i, id: 'soybean-oil', nameBn: 'সয়াবিন তেল', category: 'তেল ও অন্যান্য', unit: 'লিটার' },
    { match: /চিনি/i, id: 'sugar-local', nameBn: 'চিনি (দেশি)', category: 'তেল ও অন্যান্য', unit: 'কেজি' },
    { match: /লবণ/i, id: 'salt-iodized', nameBn: 'আয়োডিনযুক্ত লবণ', category: 'তেল ও অন্যান্য', unit: 'কেজি' },
    { match: /egg|ডিম/i, id: 'farm-egg', nameBn: 'ফার্মের ডিম (লাল)', category: 'তেল ও অন্যান্য', unit: 'হালি' },
    { match: /chicken|broiler|খামারের মুরগ[ীি]/i, id: 'broiler-chicken', nameBn: 'ব্রয়লার মুরগি', category: 'তেল ও অন্যান্য', unit: 'কেজি' },
    { match: /beef|মাংস.*গরু/i, id: 'beef', nameBn: 'গরুর মাংস', category: 'তেল ও অন্যান্য', unit: 'কেজি' },
    { match: /mutton|খাস[ীি]/i, id: 'mutton', nameBn: 'খাসির মাংস', category: 'তেল ও অন্যান্য', unit: 'কেজি' }
  ];

  let remotePriceRules = null;
  let remotePriceRulesVersion = 'bundled-default';

  function normalizeMatchText(value) {
    return String(value || '').toLowerCase()
      .replace(/[()[\],:–—-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  async function refreshPriceRules() {
    if (!global.AgriAuth?.dataRequest) return;
    try {
      const rows = await global.AgriAuth.dataRequest(
        '/rest/v1/agricare_market_price_rules?select=product_id,product_name_bn,category,unit,match_terms,priority,is_active&is_active=eq.true&order=priority.asc,product_id.asc'
      );
      if (!Array.isArray(rows)) return;
      remotePriceRules = rows.filter(rule =>
        rule && /^[a-z0-9-]{2,50}$/.test(rule.product_id) &&
        typeof rule.product_name_bn === 'string' &&
        ['চাল ও ধান', 'আলু ও পেঁয়াজ', 'সবজি', 'মসলা ও ডাল', 'তেল ও অন্যান্য'].includes(rule.category) &&
        ['কেজি', 'লিটার', 'হালি'].includes(rule.unit) && Array.isArray(rule.match_terms) && rule.match_terms.length > 0
      );
      remotePriceRulesVersion = JSON.stringify(remotePriceRules.map(rule => [
        rule.product_id, rule.product_name_bn, rule.category, rule.unit, rule.match_terms, rule.priority
      ]));
    } catch (_) {
      // Use the bundled map and previously cached prices if the admin rules are unavailable.
      remotePriceRules = null;
      remotePriceRulesVersion = 'bundled-default';
    }
  }

  function translateCommodity(rawName) {
    const clean = String(rawName || '').trim();
    if (remotePriceRules) {
      const normalized = normalizeMatchText(clean);
      for (const rule of remotePriceRules) {
        const matches = rule.match_terms.some(pattern => {
          const words = normalizeMatchText(pattern).split(' ').filter(Boolean);
          return words.length > 0 && words.every(word => normalized.includes(word));
        });
        if (matches) {
          return {
            id: rule.product_id,
            nameBn: rule.product_name_bn,
            category: rule.category,
            unit: rule.unit
          };
        }
      }
      return null;
    }
    for (const rule of DAM_NAME_MAP) {
      if (rule.match.test(clean)) return rule;
    }
    return null;
  }

  function parsePriceRangeFromText(text) {
    const bnToEn = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
    const norm = String(text || '').replace(/[০-৯]/g, d => bnToEn[d]);
    const nums = norm.match(/\d+(?:\.\d+)?/g);
    if (!nums || !nums.length) return null;
    const vals = nums.map(Number).filter(n => Number.isFinite(n) && n > 2 && n < 5000);
    if (!vals.length) return null;
    const min = Math.round(vals[0]);
    const max = Math.round(vals[1] || vals[0]);
    const hasUp = /▲|↑|\+/.test(text);
    const hasDown = /▼|↓/.test(text);
    return {
      min: Math.min(min, max),
      max: Math.max(min, max),
      trend: hasUp ? 'up' : hasDown ? 'down' : 'flat',
      change: '—'
    };
  }

  function parseDamLiveText(rawText) {
    const text = String(rawText || '');
    const parsed = [];
    const seen = new Set();

    const addEntry = (rawName, rawPrice) => {
      const rule = translateCommodity(rawName);
      if (!rule || seen.has(rule.id)) return;
      const range = parsePriceRangeFromText(rawPrice);
      if (!range) return;
      seen.add(rule.id);
      parsed.push({
        id: rule.id,
        nameBn: rule.nameBn,
        category: rule.category,
        unit: rule.unit,
        rMin: range.min,
        rMax: range.max,
        wMin: null,
        wMax: null,
        trend: range.trend,
        change: range.change,
        liveDam: true
      });
    };

    // Jina Reader renders the DAM homepage ticker on a single line as [Name](url):min - max
    const mdTickerRegex = /\[([^\]]+)\]\([^\r\n]*?\)\s*:\s*([^[\r\n]+)/g;
    let mdMatch;
    while ((mdMatch = mdTickerRegex.exec(text)) !== null) {
      addEntry(mdMatch[1], mdMatch[2]);
    }

    // Also handle plain HTML table rows or "Item Name : 66 - 70" lines
    if (text.includes('<td') || text.includes('<TD')) {
      const tdRowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
      let trMatch;
      while ((trMatch = tdRowRegex.exec(text)) !== null) {
        const cleanCells = trMatch[1]
          .replace(/<\/t[dh]>/gi, '\t')
          .replace(/<[^>]+>/g, ' ')
          .split('\t')
          .map(s => s.replace(/\s+/g, ' ').trim())
          .filter(Boolean);
        if (cleanCells.length >= 2) {
          addEntry(cleanCells[0], cleanCells.slice(1).join(' '));
        }
      }
    }

    if (parsed.length < 3) {
      text.split(/\r?\n/).forEach(line => {
        const colonIdx = line.indexOf(':');
        if (colonIdx > 1) {
          addEntry(line.slice(0, colonIdx), line.slice(colonIdx + 1));
        } else {
          addEntry(line, line);
        }
      });
    }
    return parsed;
  }

  function parseDamHtmlTables(html) {
    const items = [];
    const byId = new Map();
    if (!html || typeof DOMParser !== 'function') return items;

    const doc = new DOMParser().parseFromString(String(html), 'text/html');

    const upsertItem = (rule, retailRange, wholesaleRange) => {
      if (!rule) return;
      const existing = byId.get(rule.id);
      if (existing) {
        if (retailRange && !Number.isFinite(existing.rMin)) {
          existing.rMin = retailRange.min;
          existing.rMax = retailRange.max;
        }
        if (wholesaleRange && !Number.isFinite(existing.wMin)) {
          existing.wMin = wholesaleRange.min;
          existing.wMax = wholesaleRange.max;
        }
        return;
      }
      const entry = {
        id: rule.id,
        nameBn: rule.nameBn,
        category: rule.category,
        unit: rule.unit,
        rMin: retailRange ? retailRange.min : null,
        rMax: retailRange ? retailRange.max : null,
        wMin: wholesaleRange ? wholesaleRange.min : null,
        wMax: wholesaleRange ? wholesaleRange.max : null,
        trend: (retailRange || wholesaleRange)?.trend || 'flat',
        change: (retailRange || wholesaleRange)?.change || '—',
        liveDam: true
      };
      if (Number.isFinite(entry.rMin) || Number.isFinite(entry.wMin)) {
        byId.set(rule.id, entry);
        items.push(entry);
      }
    };

    // Inspect HTML table rows (handles both DAM daily price report & TCB daily table)
    doc.querySelectorAll('table tr').forEach(tr => {
      const cells = [...tr.querySelectorAll('th, td')].map(c => c.textContent.replace(/\s+/g, ' ').trim());
      if (cells.length < 2) return;
      const nameCell = cells.find(c => translateCommodity(c));
      if (!nameCell) return;
      const rule = translateCommodity(nameCell);
      const priceCells = cells.filter(c => c !== nameCell).map(c => parsePriceRangeFromText(c)).filter(Boolean);
      if (!priceCells.length) return;
      if (priceCells.length >= 2) {
        // Usually wholesale is lower than retail in multi-column DAM/TCB tables
        const sorted = [...priceCells].sort((a, b) => a.min - b.min);
        upsertItem(rule, sorted[sorted.length - 1], sorted[0]);
      } else {
        upsertItem(rule, priceCells[0], null);
      }
    });

    // Also parse ticker links and visible text lines on DAM homepage
    doc.querySelectorAll('a, li, marquee, .ticker-item, span').forEach(el => {
      const txt = el.textContent.replace(/\s+/g, ' ').trim();
      if (!txt || txt.length > 140) return;
      const rule = translateCommodity(txt);
      const range = rule ? parsePriceRangeFromText(txt) : null;
      if (rule && range) upsertItem(rule, range, null);
    });

    if (!items.length) {
      return parseDamLiveText(doc.body?.textContent || '');
    }
    return items;
  }

  async function tryTierNativeApk() {
    if (!global.NativeBridge?.isNative?.() || !global.NativeBridge?.getPlugin?.('CapacitorHttp')) {
      throw new Error('CapacitorHttp unavailable');
    }

    // Source 1: Jina Reader on DAM homepage (trusted SSL cert, exact format working on PC)
    try {
      const res1 = await global.NativeBridge.httpGet(DAM_JINA_URL, { Accept: 'text/plain' }, 11000);
      if (res1.ok && res1.text) {
        const items1 = parseDamLiveText(res1.text);
        if (items1.length >= 3) {
          return { items: items1, sourceLabel: 'কৃষি বিপণন অধিদপ্তর (DAM) লাইভ', isLive: true };
        }
      }
    } catch (_) { /* continue to source 2 */ }

    // Source 2: AllOrigins proxy via CapacitorHttp
    try {
      const res2 = await global.NativeBridge.httpGet(DAM_ALLORIGINS_URL, { Accept: 'text/html,text/plain,*/*' }, 11000);
      if (res2.ok && res2.text) {
        const htmlItems = parseDamHtmlTables(res2.text);
        const items2 = htmlItems.length >= 3 ? htmlItems : parseDamLiveText(res2.text);
        if (items2.length >= 3) {
          return { items: items2, sourceLabel: 'কৃষি বিপণন অধিদপ্তর (DAM) লাইভ', isLive: true };
        }
      }
    } catch (_) { /* continue to source 3 */ }

    // Source 3: Direct DAM HTTPS homepage / daily report via CapacitorHttp
    const htmlHeaders = { Accept: 'text/html,application/xhtml+xml,*/*' };
    for (const url of [DAM_HOME_URL, DAM_REPORT_URL]) {
      try {
        const res3 = await global.NativeBridge.httpGet(url, htmlHeaders, 10000);
        if (res3.ok && res3.text) {
          const items3 = parseDamHtmlTables(res3.text);
          if (items3.length >= 3) {
            return { items: items3, sourceLabel: 'কৃষি বিপণন অধিদপ্তর (DAM) লাইভ', isLive: true };
          }
        }
      } catch (_) { /* continue to next direct endpoint */ }
    }

    // Source 4: Live TCB Dhaka Daily Retail via Jina + CapacitorHttp
    try {
      const res4 = await global.NativeBridge.httpGet(TCB_JINA_URL, { Accept: 'text/plain' }, 11000);
      if (res4.ok && res4.text) {
        const items4 = parseDamLiveText(res4.text);
        if (items4.length >= 3) {
          return { items: items4, sourceLabel: 'টিসিবি (TCB) দৈনিক বাজারদর', isLive: true };
        }
      }
    } catch (_) { /* fall through to browser fetch */ }

    // Source 5: WebView fetch() fallback
    return tryTier2DirectBrowser();
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 6500) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function tryTier1LocalProxy() {
    const res = await fetchWithTimeout(LOCAL_PROXY_URL, {}, 2500);
    if (!res.ok) throw new Error('Local proxy not running');
    const json = await res.json();
    const items = [];
    const seen = new Set();
    (json.national || []).forEach(row => {
      const rule = translateCommodity(row.rawName);
      const range = parsePriceRangeFromText(row.rawPrice);
      if (rule && range && !seen.has(rule.id)) {
        seen.add(rule.id);
        items.push({
          id: rule.id,
          nameBn: rule.nameBn,
          category: rule.category,
          unit: rule.unit,
          rMin: range.min,
          rMax: range.max,
          wMin: null,
          wMax: null,
          trend: range.trend,
          change: range.change,
          liveDam: true
        });
      }
    });
    if (!items.length) throw new Error('Proxy returned 0 matched items');
    return { items, sourceLabel: 'কৃষি বিপণন অধিদপ্তর (DAM) লাইভ প্রক্সি', isLive: true };
  }

  async function tryTier2DirectBrowser() {
    // 1. Try Jina Reader on DAM homepage, failover to AllOrigins
    let damItems = [];
    try {
      const res = await fetchWithTimeout(DAM_JINA_URL, { headers: { Accept: 'text/plain' } }, 7000);
      if (res.ok) {
        const txt = await res.text();
        damItems = parseDamLiveText(txt);
      }
    } catch (_) {}

    if (!damItems.length) {
      try {
        const res = await fetchWithTimeout(DAM_ALLORIGINS_URL, {}, 7500);
        if (res.ok) {
          const html = await res.text();
          const doc = new DOMParser().parseFromString(html, 'text/html');
          damItems = parseDamLiveText(doc.body?.textContent || '');
        }
      } catch (_) {}
    }

    if (damItems.length >= 3) {
      return {
        items: damItems,
        sourceLabel: 'কৃষি বিপণন অধিদপ্তর (DAM) লাইভ',
        isLive: true
      };
    }

    try {
      const tcbRes = await fetchWithTimeout(TCB_JINA_URL, { headers: { Accept: 'text/plain' } }, 7500);
      if (tcbRes.ok) {
        const tcbItems = parseDamLiveText(await tcbRes.text());
        if (tcbItems.length >= 3) {
          return {
            items: tcbItems,
            sourceLabel: 'টিসিবি (TCB) দৈনিক বাজারদর',
            isLive: true
          };
        }
      }
    } catch (_) {}

    throw new Error('Direct DAM live fetch returned insufficient rows');
  }

  async function loadMarketPrices({ forceRefresh = false } = {}) {
    await refreshPriceRules();
    const storedCache = global.Storage.getLiveMarketPricesCache();
    const cacheMatchesCriteria = !remotePriceRules || storedCache?.criteriaVersion === remotePriceRulesVersion;
    const cached = cacheMatchesCriteria ? storedCache : null;
    if (!forceRefresh && cached && (Date.now() - cached.fetchedAt) < CACHE_TTL_MS && cached.items.length) {
      return {
        items: cached.items,
        sourceLabel: cached.sourceLabel || 'ক্যাশকৃত DAM বাজারদর',
        fetchedAt: cached.fetchedAt,
        isLive: Boolean(cached.isLive)
      };
    }

    if (!global.Storage.isAppOnline()) {
      if (cached?.items?.length) {
        return {
          items: cached.items,
          sourceLabel: 'ক্যাশকৃত DAM বাজারদর — অফলাইন',
          fetchedAt: cached.fetchedAt,
          isLive: false
        };
      }
      return {
        items: [],
        sourceLabel: 'লাইভ বাজারদর পাওয়া যায়নি',
        fetchedAt: Date.now(),
        isLive: false
      };
    }

    try {
      const liveResult = global.NativeBridge?.isNative?.()
        ? await tryTierNativeApk()
        : await tryTier1LocalProxy();
      liveResult.criteriaVersion = remotePriceRules ? remotePriceRulesVersion : 'bundled-default';
      global.Storage.setLiveMarketPricesCache(liveResult);
      return { ...liveResult, fetchedAt: Date.now() };
    } catch (_) {
      try {
        const tier2 = await tryTier2DirectBrowser();
        tier2.criteriaVersion = remotePriceRules ? remotePriceRulesVersion : 'bundled-default';
        global.Storage.setLiveMarketPricesCache(tier2);
        return { ...tier2, fetchedAt: Date.now() };
      } catch (_) {
        if (cached?.items?.length) {
          return {
            items: cached.items,
            sourceLabel: 'ক্যাশকৃত DAM বাজারদর — অফলাইন',
            fetchedAt: cached.fetchedAt,
            isLive: false
          };
        }
        return {
          items: [],
          sourceLabel: 'লাইভ বাজারদর পাওয়া যায়নি',
          fetchedAt: Date.now(),
          isLive: false
        };
      }
    }
  }

  function findDivisionForDistrict(district) {
    const map = global.AgriData?.BD_DIVISIONS_DISTRICTS || {};
    for (const [div, list] of Object.entries(map)) {
      if (list.includes(district)) return div;
    }
    return 'সারা বাংলাদেশ';
  }

  function projectPriceForScope(item, division, district, priceType) {
    const baseMin = priceType === 'retail' ? item.rMin : item.wMin;
    const baseMax = priceType === 'retail' ? item.rMax : item.wMax;
    if (!Number.isFinite(baseMin) || !Number.isFinite(baseMax)) {
      return { min: null, max: null, label: 'তথ্য নেই' };
    }
    const minVal = Math.max(1, Math.round(baseMin));
    const maxVal = Math.max(minVal, Math.round(baseMax));
    return {
      min: minVal,
      max: maxVal,
      label: `৳ ${minVal.toLocaleString('bn-BD')}–${maxVal.toLocaleString('bn-BD')} / ${item.unit}`
    };
  }

  global.MarketPrices = {
    loadMarketPrices,
    findDivisionForDistrict,
    projectPriceForScope
  };
})(window);

// Run: node server/dam-proxy.js
// Zero-dependency Node.js local proxy for live DAM prices, Quintype/BD agri news, full articles, and images.
'use strict';

const http = require('http');
const https = require('https');
const zlib = require('zlib');
const { URL } = require('url');

const PORT = Number(process.env.PORT || 3001);
const PRICE_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const NEWS_CACHE_TTL_MS = 20 * 60 * 1000;  // 20 minutes

const ALLOWED_NEWS_HOSTS = new Set([
  'www.prothomalo.com', 'prothomalo.com',
  'www.banglatribune.com', 'banglatribune.com',
  'www.jagonews24.com', 'jagonews24.com',
  'www.kalerkantho.com', 'kalerkantho.com',
  'samakal.com', 'www.samakal.com',
  'www.jugantor.com', 'jugantor.com',
  'www.ittefaq.com.bd', 'ittefaq.com.bd',
  'www.somoynews.tv', 'somoynews.tv',
  'www.tbsnews.net', 'tbsnews.net',
  'www.bssnews.net', 'bssnews.net',
  'ais.gov.bd', 'www.ais.gov.bd',
  'dae.gov.bd', 'www.dae.gov.bd',
  'dam.gov.bd', 'www.dam.gov.bd',
  'moa.gov.bd', 'www.moa.gov.bd'
]);

const ALLOWED_IMG_HOSTS = new Set([
  'media.prothomalo.com', 'images.prothomalo.com',
  'cdn.banglatribune.net', 'www.banglatribune.com',
  'cdn.jagonews24.com', 'www.jagonews24.com',
  'www.bssnews.net', 'ais.gov.bd', 'www.ais.gov.bd',
  'dae.gov.bd', 'www.dae.gov.bd',
  'www.kalerkantho.com', 'cdn.kalerkantho.com',
  'www.tbsnews.net'
]);

const NEGATIVE_NEWS_BLOCKLIST = [
  'বিসিএস', 'শিক্ষাপ্রতিষ্ঠান', 'আইডিয়াল', 'মণিপুর', 'স্কুল', 'কলেজ', 'বিশ্ববিদ্যালয়',
  'ভর্তি', 'পরীক্ষা', 'হাদিস', 'তাফসির', 'আইফোন', 'স্মার্টফোন', 'বিমানবন্দর',
  'টেলিফিল্ম', 'বলিউড', 'সিনেমা', 'নাটক', 'অভিনেত্রী', 'অভিনেতা', 'কাপুর',
  'ক্রিকেট', 'ফুটবল', 'বিপিএল', 'গুলি', 'খুন', 'হত্যা', 'ধর্ষণ', 'গ্রেপ্তার',
  'পুলিশ', 'র‍্যাব', 'আদালত', 'মামলা', 'নির্বাচন', 'বিএনপি', 'আওয়ামী',
  'জামায়াত', 'মাদক', 'ইয়াবা', 'সোনা উদ্ধার', 'সড়ক দুর্ঘটনা', 'লাল-সবুজ আলো'
];

const POSITIVE_AGRI_ALLOWLIST = [
  'কৃষি', 'কৃষক', 'চাষ', 'চাষি', 'চাষাবাদ', 'ফসল', 'ধান', 'বোরো', 'আমন', 'আউশ',
  'চাল', 'আলু', 'পেঁয়াজ', 'রসুন', 'আদা', 'মরিচ', 'টমেটো', 'সবজি', 'ফলন', 'সার',
  'ইউরিয়া', 'বীজ', 'বীজতলা', 'সেচ', 'হাওর', 'কীটনাশক', 'বালাইনাশক', 'পোকা',
  'কৃষিপণ্য', 'বাজারদর', 'খামার', 'বাগান', 'কমলা', 'তরমুজ', 'আম', 'লিচু', 'কলা',
  'ভুট্টা', 'পাট', 'গম', 'সরিষা', 'তুলা', 'ডাল', 'ভ্যানিলা', 'প্যাশন ফল', 'ডাব',
  'শস্য', 'কৃষিঋণ', 'কৃষি অফিস', 'কৃষি বিভাগ', 'মৎস্য', 'মাছ চাষ', 'গবাদিপশু',
  'পোল্ট্রি', 'বর্গাচাষি', 'খাদ্যশস্য'
];

const BOILERPLATE_SUBSTRINGS = [
  'আরও পড়ুন', 'শেয়ার করুন', 'মন্তব্য করুন', 'লগইন', 'সাইন আপ', 'সাবস্ক্রাইব',
  'বিজ্ঞাপন', 'কপিরাইট', 'প্রাইভেসি পলিসি', 'ফলো করুন', 'নিউজলেটার'
];

let priceCache = { fetchedAt: 0, payload: null };
let newsCache = { fetchedAt: 0, payload: null };

function isCleanHeadline(title) {
  const t = String(title || '').trim();
  if (!t || t.length < 12) return false;
  if (/^!?\[|\]\(http|!\[Image|\bImage\s+\d+|https?:\/\//i.test(t)) return false;
  return true;
}

function isAgricultureNews(title, snippet = '') {
  if (!isCleanHeadline(title)) return false;
  const t = String(title || '').trim();
  const s = `${t} ${snippet || ''}`.trim();
  if (NEGATIVE_NEWS_BLOCKLIST.some(bad => t.includes(bad))) return false;
  return POSITIVE_AGRI_ALLOWLIST.some(good => t.includes(good) || s.includes(good));
}

function fetchBuffer(targetUrl, redirectsLeft = 5, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const lib = parsed.protocol === 'https:' ? https : http;
    const req = lib.get(parsed, {
      timeout: 11000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'Accept-Language': 'bn-BD,bn;q=0.9,en;q=0.8',
        ...extraHeaders
      }
    }, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirectsLeft > 0) {
        const nextUrl = new URL(res.headers.location, parsed).toString();
        res.resume();
        resolve(fetchBuffer(nextUrl, redirectsLeft - 1, extraHeaders));
        return;
      }
      if (res.statusCode < 200 || res.statusCode >= 400) {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }

      const encoding = String(res.headers['content-encoding'] || '').toLowerCase();
      let stream = res;
      if (encoding.includes('gzip')) {
        stream = res.pipe(zlib.createGunzip());
      } else if (encoding.includes('deflate')) {
        stream = res.pipe(zlib.createInflate());
      } else if (encoding.includes('br') && typeof zlib.createBrotliDecompress === 'function') {
        stream = res.pipe(zlib.createBrotliDecompress());
      }

      const chunks = [];
      let bytes = 0;
      stream.on('data', chunk => {
        bytes += chunk.length;
        if (bytes > 5 * 1024 * 1024) {
          req.destroy();
          stream.destroy();
          reject(new Error('Response too large'));
          return;
        }
        chunks.push(chunk);
      });
      stream.on('end', () => resolve({
        buffer: Buffer.concat(chunks),
        contentType: String(res.headers['content-type'] || '')
      }));
      stream.on('error', reject);
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
    req.on('error', reject);
  });
}

async function fetchText(targetUrl, extraHeaders = {}) {
  const { buffer } = await fetchBuffer(targetUrl, 5, extraHeaders);
  return buffer.toString('utf8');
}

function decodeEntities(str) {
  return String(str || '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)));
}

function stripHtml(html) {
  return decodeEntities(String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function inferCategory(title) {
  if (/ঋণ|ব্যাংক|ভর্তুকি|প্রণোদনা/.test(title)) return 'কৃষি ঋণ ও সহায়তা';
  if (/বৃষ্টি|বন্যা|আবহাওয়া|হাওর|ঢল|শৈত্য|কুয়াশা/.test(title)) return 'আবহাওয়া ও দুর্যোগ';
  if (/দাম|বাজার|পেঁয়াজ|আলু|মণ|কেজি/.test(title)) return 'বাজারদর';
  return 'কৃষি ও চাষাবাদ';
}

/* ==========================================================================
   MARKET PRICES (/api/market-prices)
   ========================================================================== */
function parseDamRows(html) {
  const rows = [];
  const stockboxRegex = /<span[^>]*class=["'][^"']*stockbox[^"']*["'][^>]*>([\s\S]*?)<\/span>\s*<\/span>/gi;
  let sMatch;
  while ((sMatch = stockboxRegex.exec(html)) !== null) {
    const text = stripHtml(sMatch[1]);
    const colonIdx = text.indexOf(':');
    if (colonIdx > 0) {
      const rawName = text.slice(0, colonIdx).trim();
      const rawPrice = text.slice(colonIdx + 1).trim();
      if (rawName && /\d|[\u09E6-\u09EF]/.test(rawPrice)) {
        rows.push({ rawName, rawPrice });
      }
    }
  }

  const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let match;
  while ((match = trRegex.exec(html)) !== null) {
    const cells = [];
    const tdRegex = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
    let cMatch;
    while ((cMatch = tdRegex.exec(match[1])) !== null) {
      cells.push(stripHtml(cMatch[1]));
    }
    if (cells.length >= 2 && /\d|[\u09E6-\u09EF]/.test(cells.join(' '))) {
      rows.push({ rawName: cells[0], rawPrice: cells.slice(1).join(' · ') });
    }
  }
  return rows.slice(0, 60);
}

async function handleMarketPrices(res) {
  if (priceCache.payload && Date.now() - priceCache.fetchedAt < PRICE_CACHE_TTL_MS) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(priceCache.payload));
    return;
  }
  try {
    const [homeHtml, reportHtml] = await Promise.allSettled([
      fetchText('https://market.dam.gov.bd/'),
      fetchText('https://market.dam.gov.bd/market_daily_price_report')
    ]);
    const combinedHtml = [
      homeHtml.status === 'fulfilled' ? homeHtml.value : '',
      reportHtml.status === 'fulfilled' ? reportHtml.value : ''
    ].join('\n');
    const parsedRows = parseDamRows(combinedHtml);
    if (!parsedRows.length) throw new Error('No DAM rows parsed');
    const payload = { source: 'DAM Live (Proxy)', updatedAt: new Date().toISOString(), national: parsedRows, districts: [] };
    priceCache = { fetchedAt: Date.now(), payload };
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(payload));
  } catch (err) {
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'DAM upstream unavailable', detail: err.message }));
  }
}

/* ==========================================================================
   AGRI NEWS FEED (/api/agri-news) — QUINTYPE JSON + DECOMPRESSED HTML
   ========================================================================== */
function buildProthomAloImage(s3Key, width = 720) {
  if (!s3Key) return '';
  const cleanKey = String(s3Key).replace(/^\/+/, '');
  return `https://media.prothomalo.com/${cleanKey}?auto=format,compress&w=${width}`;
}

function mapProthomAloStories(stories) {
  const items = [];
  for (const s of (stories || [])) {
    const story = s?.story || s;
    const title = stripHtml(story?.headline || '');
    const slug = String(story?.slug || '').replace(/^\/+/, '');
    if (!slug || !isAgricultureNews(title)) continue;
    const url = `https://www.prothomalo.com/${slug}`;
    const imgKey = story['hero-image-s3-key'] || story['hero-image']?.key || '';
    const pubMs = story['published-at'] || story['last-published-at'] || Date.now();
    items.push({
      id: Buffer.from(url).toString('base64').slice(0, 16),
      title,
      url,
      slug,
      source: 'প্রথম আলো',
      category: inferCategory(title),
      publishedAt: new Date(pubMs).toISOString(),
      image: buildProthomAloImage(imgKey, 720),
      tab: 'portal'
    });
  }
  return items;
}

async function fetchProthomAloAgriStories() {
  const endpoints = [
    'https://www.prothomalo.com/api/v1/advanced-search?q=%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%BF&limit=20&sort=latest-published',
    'https://www.prothomalo.com/api/v1/advanced-search?q=%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%95&limit=15&sort=latest-published',
    'https://www.prothomalo.com/route-data.json?path=/topic/%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%BF'
  ];
  const results = await Promise.allSettled(endpoints.map(u => fetchText(u, { Accept: 'application/json' })));
  const out = [];
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    try {
      const json = JSON.parse(r.value);
      const stories = json.items || json.data?.collection?.items || json.collection?.items || [];
      out.push(...mapProthomAloStories(stories));
    } catch (_) {}
  }
  return out;
}

function extractAnchorCardsWithThumbs(html, baseOrigin, sourceName, tab) {
  const items = [];
  const aRegex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = aRegex.exec(html)) !== null) {
    let href = m[1].trim();
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) continue;
    try {
      href = new URL(href, baseOrigin).toString();
    } catch (_) {
      continue;
    }
    if (!href.startsWith('https://')) continue;
    if (/\/topic\/|\/tag\/|\/author\/|\/archive|\/video|\/photo|\/login|facebook\.com|twitter\.com/i.test(href)) continue;

    const inner = m[2];
    const title = stripHtml(inner);
    if (!isAgricultureNews(title)) continue;

    let thumb = '';
    const imgMatch = inner.match(/<img[^>]+(?:data-src|src)=["']([^"']+)["']/i);
    if (imgMatch) {
      try {
        const resolved = new URL(imgMatch[1], baseOrigin).toString();
        if (resolved.startsWith('https://')) thumb = resolved;
      } catch (_) {}
    }

    items.push({
      id: Buffer.from(href).toString('base64').slice(0, 16),
      title,
      url: href,
      source: sourceName,
      category: inferCategory(title),
      publishedAt: new Date().toISOString(),
      image: thumb,
      tab
    });
  }
  return items;
}

async function handleAgriNews(res) {
  if (newsCache.payload && Date.now() - newsCache.fetchedAt < NEWS_CACHE_TTL_MS) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(newsCache.payload));
    return;
  }

  const otherSources = [
    { url: 'https://www.banglatribune.com/topic/%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%BF-%E0%A6%B8%E0%A6%82%E0%A6%AC%E0%A6%BE%E0%A6%A6', origin: 'https://www.banglatribune.com', name: 'বাংলা ট্রিবিউন', tab: 'portal' },
    { url: 'https://www.jagonews24.com/agriculture', origin: 'https://www.jagonews24.com', name: 'জাগো নিউজ২৪', tab: 'portal' },
    { url: 'https://www.bssnews.net/bangla/agriculture', origin: 'https://www.bssnews.net', name: 'বাসস (সরকারি সংবাদ)', tab: 'govt' },
    { url: 'https://ais.gov.bd/', origin: 'https://ais.gov.bd', name: 'কৃষি তথ্য সার্ভিস (AIS)', tab: 'govt' }
  ];

  const [pAloRes, ...otherRes] = await Promise.allSettled([
    fetchProthomAloAgriStories(),
    ...otherSources.map(async src => {
      const html = await fetchText(src.url);
      return extractAnchorCardsWithThumbs(html, src.origin, src.name, src.tab);
    })
  ]);

  const combined = [
    ...(pAloRes.status === 'fulfilled' ? pAloRes.value : []),
    ...otherRes.flatMap(r => (r.status === 'fulfilled' ? r.value : []))
  ];

  const seenUrls = new Set();
  const seenTitles = new Set();
  const items = [];
  for (const item of combined) {
    if (seenUrls.has(item.url) || seenTitles.has(item.title)) continue;
    if (!isAgricultureNews(item.title)) continue;
    seenUrls.add(item.url);
    seenTitles.add(item.title);
    items.push(item);
  }

  const payload = { ok: true, count: items.length, updatedAt: new Date().toISOString(), items: items.slice(0, 28) };
  if (items.length > 0) {
    newsCache = { fetchedAt: Date.now(), payload };
  }
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

/* ==========================================================================
   FULL ARTICLE + INLINE IMAGES EXTRACTOR (/api/article?url=...)
   ========================================================================== */
function isGoodParagraph(txt) {
  if (!txt || txt.length < 35) return false;
  if (BOILERPLATE_SUBSTRINGS.some(b => txt.includes(b))) return false;
  return /[\u0980-\u09FF]/.test(txt);
}

function extractMetaTag(html, prop) {
  const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i');
  const m = html.match(re1) || html.match(re2);
  return m ? decodeEntities(m[1]).trim() : '';
}

function parseProthomAloStoryJson(story) {
  const blocks = [];
  const paragraphs = [];
  const seenPara = new Set();

  for (const card of (story?.cards || [])) {
    for (const el of (card['story-elements'] || [])) {
      if (el.type === 'text' && el.text) {
        const clean = stripHtml(el.text);
        if (isGoodParagraph(clean) && !seenPara.has(clean)) {
          seenPara.add(clean);
          paragraphs.push(clean);
          blocks.push({ type: 'paragraph', text: clean });
        }
      } else if (el.type === 'image' && el['image-s3-key']) {
        const url = buildProthomAloImage(el['image-s3-key'], 800);
        const caption = stripHtml(el.title || el['image-attribution'] || '');
        blocks.push({ type: 'image', url, caption });
      }
    }
  }

  return {
    ok: paragraphs.length > 0,
    title: stripHtml(story.headline || ''),
    publisher: 'প্রথম আলো',
    publishedAt: story['published-at'] ? new Date(story['published-at']).toISOString() : '',
    byline: stripHtml(story['author-name'] || story.authors?.[0]?.name || ''),
    heroImage: buildProthomAloImage(story['hero-image-s3-key'], 900),
    heroCaption: stripHtml(story['hero-image-caption'] || story['hero-image-attribution'] || ''),
    blocks,
    paragraphs
  };
}

async function extractProthomAloArticle(pageUrl) {
  const parsed = new URL(pageUrl);
  const slug = parsed.pathname.replace(/^\/+|\/+$/g, '');
  if (!slug) throw new Error('Invalid Prothom Alo slug');

  try {
    const raw = await fetchText(`https://www.prothomalo.com/api/v1/stories-by-slug?slug=${encodeURIComponent(slug)}`, { Accept: 'application/json' });
    const json = JSON.parse(raw);
    if (json?.story) {
      const out = parseProthomAloStoryJson(json.story);
      if (out.ok) return out;
    }
  } catch (_) {}

  const routeRaw = await fetchText(`https://www.prothomalo.com/route-data.json?path=/${encodeURIComponent(slug)}`, { Accept: 'application/json' });
  const routeJson = JSON.parse(routeRaw);
  const story = routeJson?.data?.story || routeJson?.story;
  if (story) {
    const out = parseProthomAloStoryJson(story);
    if (out.ok) return out;
  }
  throw new Error('Prothom Alo JSON unavailable');
}

function extractGenericPortalArticle(html, pageUrl) {
  const origin = new URL(pageUrl).origin;
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  let title = extractMetaTag(html, 'og:title') || (titleMatch ? stripHtml(titleMatch[1]) : '');
  const heroImage = extractMetaTag(html, 'og:image') || extractMetaTag(html, 'twitter:image');
  let byline = extractMetaTag(html, 'author');
  let publishedAt = extractMetaTag(html, 'article:published_time');

  const blocks = [];
  const paragraphs = [];
  const seenPara = new Set();

  // Strategy 1: JSON-LD NewsArticle.articleBody
  const ldRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldMatch;
  while ((ldMatch = ldRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(ldMatch[1]);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (const obj of list) {
        if (!obj || typeof obj !== 'object') continue;
        if (obj.headline && !title) title = decodeEntities(obj.headline);
        if (obj.datePublished && !publishedAt) publishedAt = obj.datePublished;
        if (obj.author?.name && !byline) byline = obj.author.name;
        if (typeof obj.articleBody === 'string' && obj.articleBody.length > 120) {
          decodeEntities(obj.articleBody).split(/\n+/).map(p => p.trim()).forEach(p => {
            if (isGoodParagraph(p) && !seenPara.has(p)) {
              seenPara.add(p);
              paragraphs.push(p);
              blocks.push({ type: 'paragraph', text: p });
            }
          });
        }
      }
    } catch (_) {}
  }

  // Strategy 2: Strip chrome and parse ordered <p> and inline <img>
  if (paragraphs.length < 3) {
    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<header[\s\S]*?<\/header>/gi, ' ')
      .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
      .replace(/<aside[\s\S]*?<\/aside>/gi, ' ');

    const bodyBlocks = [];
    const bodyParas = [];
    const seen = new Set();
    const tokenRegex = /<(p|img)\b([^>]*)>([\s\S]*?<\/p>)?/gi;
    let tm;
    while ((tm = tokenRegex.exec(cleaned)) !== null) {
      const tag = tm[1].toLowerCase();
      if (tag === 'p') {
        const txt = stripHtml(tm[3] || '');
        if (isGoodParagraph(txt) && !seen.has(txt)) {
          seen.add(txt);
          bodyParas.push(txt);
          bodyBlocks.push({ type: 'paragraph', text: txt });
        }
      } else if (tag === 'img') {
        const attrs = tm[2] || '';
        const srcM = attrs.match(/(?:data-src|src)=["']([^"']+)["']/i);
        const altM = attrs.match(/alt=["']([^"']*)["']/i);
        if (srcM) {
          try {
            const abs = new URL(srcM[1], origin).toString();
            if (abs.startsWith('https://') && !/logo|icon|avatar|emoji|ads/i.test(abs) && abs !== heroImage) {
              bodyBlocks.push({ type: 'image', url: abs, caption: decodeEntities(altM?.[1] || '').trim() });
            }
          } catch (_) {}
        }
      }
    }
    if (bodyParas.length > paragraphs.length) {
      paragraphs.splice(0, paragraphs.length, ...bodyParas);
      blocks.splice(0, blocks.length, ...bodyBlocks);
    }
  }

  return {
    ok: paragraphs.length > 0,
    title: stripHtml(title),
    publisher: new URL(pageUrl).hostname.replace(/^www\./, ''),
    publishedAt,
    byline,
    heroImage: heroImage.startsWith('https://') ? heroImage : '',
    heroCaption: '',
    blocks,
    paragraphs
  };
}

async function handleArticleExtract(reqUrl, res) {
  const target = reqUrl.searchParams.get('url') || '';
  let parsed;
  try {
    parsed = new URL(target);
  } catch (_) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'Invalid URL' }));
    return;
  }

  if (parsed.protocol !== 'https:' || !ALLOWED_NEWS_HOSTS.has(parsed.hostname.toLowerCase())) {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'Domain not on approved news whitelist' }));
    return;
  }

  try {
    let extracted = null;
    if (parsed.hostname.includes('prothomalo.com')) {
      try {
        extracted = await extractProthomAloArticle(parsed.toString());
      } catch (_) {}
    }
    if (!extracted || !extracted.ok) {
      const html = await fetchText(parsed.toString());
      extracted = extractGenericPortalArticle(html, parsed.toString());
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(extracted));
  } catch (err) {
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'Article fetch failed', detail: err.message }));
  }
}

/* ==========================================================================
   SAFE IMAGE PROXY (/api/img?url=...)
   ========================================================================== */
async function handleImageProxy(reqUrl, res) {
  const target = reqUrl.searchParams.get('url') || '';
  let parsed;
  try {
    parsed = new URL(target);
  } catch (_) {
    res.writeHead(400);
    res.end('Invalid image URL');
    return;
  }

  if (parsed.protocol !== 'https:' || !ALLOWED_IMG_HOSTS.has(parsed.hostname.toLowerCase())) {
    res.writeHead(403);
    res.end('Image host not allowed');
    return;
  }

  try {
    const { buffer, contentType } = await fetchBuffer(parsed.toString(), 4, {
      Accept: 'image/webp,image/png,image/jpeg,*/*'
    });
    const safeType = /^image\/(jpeg|jpg|png|webp|gif)/i.test(contentType) ? contentType : 'image/jpeg';
    res.writeHead(200, {
      'Content-Type': safeType,
      'Cache-Control': 'public, max-age=86400'
    });
    res.end(buffer);
  } catch (_) {
    res.writeHead(502);
    res.end('Image fetch failed');
  }
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const reqUrl = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method === 'GET' && reqUrl.pathname === '/api/market-prices') {
    handleMarketPrices(res);
  } else if (req.method === 'GET' && reqUrl.pathname === '/api/agri-news') {
    handleAgriNews(res);
  } else if (req.method === 'GET' && reqUrl.pathname === '/api/article') {
    handleArticleExtract(reqUrl, res);
  } else if (req.method === 'GET' && reqUrl.pathname === '/api/img') {
    handleImageProxy(reqUrl, res);
  } else {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Not found' }));
  }
});

server.listen(PORT, () => {
  console.log(`AgriCare DAM, News & Image Proxy running at http://localhost:${PORT}`);
});

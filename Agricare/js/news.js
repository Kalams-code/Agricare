/* ==========================================================================
   AgriCare — Strict Agri-Only News, Clean Thumbnails & Full Article Reader
   ========================================================================== */
(function (global) {
  'use strict';

  const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours

  function getProxyOrigins() {
    const host = global.location?.hostname || 'localhost';
    const origins = [];
    if (host === '127.0.0.1' || host === 'localhost') {
      origins.push(`http://${host}:3001`);
    }
    if (!origins.includes('http://localhost:3001')) origins.push('http://localhost:3001');
    if (!origins.includes('http://127.0.0.1:3001')) origins.push('http://127.0.0.1:3001');
    return origins;
  }

  let activeProxyOrigin = getProxyOrigins()[0];

  const TOPIC_SOURCES = [
    {
      url: 'https://www.prothomalo.com/topic/%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%BF',
      origin: 'https://www.prothomalo.com',
      source: 'প্রথম আলো',
      kind: 'media'
    },
    {
      url: 'https://www.prothomalo.com/topic/%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%BF-%E0%A6%AA%E0%A6%A3%E0%A7%8D%E0%A6%AF',
      origin: 'https://www.prothomalo.com',
      source: 'প্রথম আলো',
      kind: 'media'
    },
    {
      url: 'https://www.banglatribune.com/topic/%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%BF-%E0%A6%B8%E0%A6%82%E0%A6%AC%E0%A6%BE%E0%A6%A6',
      origin: 'https://www.banglatribune.com',
      source: 'বাংলা ট্রিবিউন',
      kind: 'media'
    },
    {
      url: 'https://www.jagonews24.com/agriculture',
      origin: 'https://www.jagonews24.com',
      source: 'জাগো নিউজ২৪',
      kind: 'media'
    },
    {
      url: 'https://www.bssnews.net/bangla/agriculture',
      origin: 'https://www.bssnews.net',
      source: 'বাসস (সরকারি সংবাদ)',
      kind: 'govt'
    },
    {
      url: 'https://ais.gov.bd/',
      origin: 'https://ais.gov.bd',
      source: 'কৃষি তথ্য সার্ভিস (AIS)',
      kind: 'govt'
    }
  ];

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

  let activeFilter = 'all';
  let currentArticles = [];
  let readerFontSize = 15;
  let speechQueueCancelled = false;

  function cleanHeadline(raw) {
    const t = String(raw || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t || t.length < 12) return '';
    // Hard guard against Markdown image garbage like "![Image 2: ..." or "](http..."
    if (/^!?\[|\]\(http|!\[Image|\bImage\s+\d+|https?:\/\/|www\./i.test(t)) return '';
    return t;
  }

  function isAgricultureNews(title, snippet = '') {
    const t = cleanHeadline(title);
    if (!t) return false;
    const s = `${t} ${snippet || ''}`.trim();
    if (NEGATIVE_NEWS_BLOCKLIST.some(bad => t.includes(bad))) return false;
    return POSITIVE_AGRI_ALLOWLIST.some(good => t.includes(good) || s.includes(good));
  }

  function isApprovedDirectUrl(urlStr) {
    const safe = global.Security.sanitizeUrl(urlStr);
    if (!safe) return false;
    try {
      const parsed = new URL(safe);
      if (parsed.hostname.includes('news.google.com')) return false;
      if (/\/topic\/|\/tag\/|\/author\/|\/archive|\/video|\/photo|\/login/i.test(parsed.pathname)) return false;
      if (/\.(jpg|jpeg|png|webp|gif|svg)(\?|$)/i.test(parsed.pathname)) return false;
      return true;
    } catch (_) {
      return false;
    }
  }

  function inferCategory(title) {
    if (/ঋণ|ব্যাংক|ভর্তুকি|প্রণোদনা/.test(title)) return 'কৃষি ঋণ ও সহায়তা';
    if (/বৃষ্টি|বন্যা|আবহাওয়া|হাওর|ঢল|শৈত্য|কুয়াশা/.test(title)) return 'আবহাওয়া ও দুর্যোগ';
    if (/দাম|বাজার|পেঁয়াজ|আলু|মণ|কেজি/.test(title)) return 'বাজারদর';
    return 'কৃষি ও চাষাবাদ';
  }

  function formatRelativeBanglaTime(pubDateStr) {
    const ts = Date.parse(pubDateStr || '');
    if (!Number.isFinite(ts)) return 'সাম্প্রতিক';
    const diffMs = Math.max(0, Date.now() - ts);
    const mins = Math.floor(diffMs / 60000);
    if (mins < 60) return `${Math.max(1, mins).toLocaleString('bn-BD')} মিনিট আগে`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours.toLocaleString('bn-BD')} ঘণ্টা আগে`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'গতকাল';
    return new Date(ts).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 8500) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchProxyJson(pathAndQuery, timeoutMs = 4000) {
    for (const origin of getProxyOrigins()) {
      try {
        const res = await fetchWithTimeout(`${origin}${pathAndQuery}`, {}, timeoutMs);
        if (res.ok) {
          activeProxyOrigin = origin;
          return await res.json();
        }
      } catch (_) {}
    }
    throw new Error('Local proxy unreachable');
  }

  function createSafeNewsImage(rawImgUrl, altText, className, fallbackIconEl = null) {
    const safeImg = global.Security.sanitizeUrl(rawImgUrl);
    if (!safeImg) return null;

    const img = document.createElement('img');
    img.src = safeImg;
    img.alt = String(altText || '');
    img.className = className;
    img.loading = 'lazy';
    img.setAttribute('referrerpolicy', 'no-referrer');

    let triedProxy = false;
    img.addEventListener('error', () => {
      if (!triedProxy) {
        triedProxy = true;
        img.src = `${activeProxyOrigin}/api/img?url=${encodeURIComponent(safeImg)}`;
      } else {
        img.remove();
        if (fallbackIconEl) fallbackIconEl.hidden = false;
      }
    });
    return img;
  }

  /* ========================================================================
     STANDALONE TOPIC PARSER (WHEN PROXY IS OFF) — IMAGE-SAFE MARKDOWN
     ======================================================================== */
  function parseLinksFromMarkdown(mdText, srcMeta) {
    const items = [];
    const lines = String(mdText || '').split(/\r?\n/);
    let lastImage = '';

    for (const line of lines) {
      // Extract image URLs ONLY for pairing as thumbnail, never as title
      const imgMatch = line.match(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/);
      if (imgMatch && !/logo|icon|avatar/i.test(imgMatch[1])) {
        lastImage = imgMatch[1];
      }

      // Strip all Markdown images BEFORE matching article links so "![Image...]" is never matched
      const strippedLine = line.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
      const linkRegex = /\[([^\]]{12,220})\]\((https?:\/\/[^)\s]+)\)/g;
      let m;
      while ((m = linkRegex.exec(strippedLine)) !== null) {
        const title = cleanHeadline(m[1]);
        const url = m[2].trim();
        if (!title || !isApprovedDirectUrl(url) || !isAgricultureNews(title)) continue;
        items.push({
          id: global.Security.computeChecksum(url),
          title,
          url,
          source: srcMeta.source,
          kind: srcMeta.kind,
          category: inferCategory(title),
          date: 'সাম্প্রতিক',
          ts: Date.now(),
          image: global.Security.sanitizeUrl(lastImage)
        });
        lastImage = '';
      }
    }
    return items;
  }

  function parseLinksFromHtml(htmlText, srcMeta) {
    const doc = new DOMParser().parseFromString(htmlText, 'text/html');
    const items = [];
    doc.querySelectorAll('a[href]').forEach(a => {
      let href = a.getAttribute('href') || '';
      try { href = new URL(href, srcMeta.origin).toString(); } catch (_) { return; }
      const title = cleanHeadline(a.textContent);
      if (!title || !isApprovedDirectUrl(href) || !isAgricultureNews(title)) return;

      const imgNode = a.querySelector('img');
      let thumb = '';
      if (imgNode) {
        const rawSrc = imgNode.getAttribute('data-src') || imgNode.getAttribute('src') || '';
        try { thumb = global.Security.sanitizeUrl(new URL(rawSrc, srcMeta.origin).toString()); } catch (_) {}
      }

      items.push({
        id: global.Security.computeChecksum(href),
        title,
        url: href,
        source: srcMeta.source,
        kind: srcMeta.kind,
        category: inferCategory(title),
        date: 'সাম্প্রতিক',
        ts: Date.now(),
        image: thumb
      });
    });
    return items;
  }

  async function fetchTopicStandalone(srcMeta) {
    try {
      const jinaRes = await fetchWithTimeout(`https://r.jina.ai/${srcMeta.url}`, { headers: { Accept: 'text/plain' } }, 8500);
      if (jinaRes.ok) {
        const md = await jinaRes.text();
        const items = parseLinksFromMarkdown(md, srcMeta);
        if (items.length) return items;
      }
    } catch (_) {}

    try {
      const aoRes = await fetchWithTimeout(`https://api.allorigins.win/raw?url=${encodeURIComponent(srcMeta.url)}`, {}, 8500);
      if (aoRes.ok) {
        const html = await aoRes.text();
        return parseLinksFromHtml(html, srcMeta);
      }
    } catch (_) {}

    return [];
  }

  /* ========================================================================
     3-TIER FULL MULTI-PARAGRAPH + IMAGE EXTRACTOR
     ======================================================================== */
  function isGoodParagraph(txt) {
    if (!txt || txt.length < 35) return false;
    if (BOILERPLATE_SUBSTRINGS.some(b => txt.includes(b))) return false;
    return /[\u0980-\u09FF]/.test(txt);
  }

  function extractFromHtmlDocument(htmlText, articleUrl) {
    const doc = new DOMParser().parseFromString(htmlText, 'text/html');
    const origin = new URL(articleUrl).origin;
    const ogImage = doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || '';
    const byline = doc.querySelector('meta[name="author"]')?.getAttribute('content') || '';
    const publishedAt = doc.querySelector('meta[property="article:published_time"]')?.getAttribute('content') || '';

    const blocks = [];
    const paragraphs = [];
    const seenPara = new Set();

    doc.querySelectorAll('script[type="application/ld+json"]').forEach(sc => {
      try {
        const parsed = JSON.parse(sc.textContent);
        const list = Array.isArray(parsed) ? parsed : [parsed];
        list.forEach(obj => {
          if (typeof obj?.articleBody === 'string' && obj.articleBody.length > 120) {
            obj.articleBody.split(/\n+/).map(p => p.trim()).forEach(p => {
              if (isGoodParagraph(p) && !seenPara.has(p)) {
                seenPara.add(p);
                paragraphs.push(p);
                blocks.push({ type: 'paragraph', text: p });
              }
            });
          }
        });
      } catch (_) {}
    });

    if (paragraphs.length < 3) {
      doc.querySelectorAll('script, style, nav, header, footer, aside, .advertisement, .related-news').forEach(n => n.remove());
      const selectors = [
        '.story-element-text p', '.jw_article_body p', '[itemprop="articleBody"] p',
        '.content_detail p', '.content-details p', '.details-content p',
        '.news-content p', '.story-content p', '.dtl_content_block p', '#news-details p', 'article p', 'p'
      ];
      for (const sel of selectors) {
        const found = [...doc.querySelectorAll(sel)]
          .map(p => p.textContent.replace(/\s+/g, ' ').trim())
          .filter(isGoodParagraph);
        if (found.length > paragraphs.length) {
          paragraphs.length = 0;
          blocks.length = 0;
          [...new Set(found)].forEach(p => {
            paragraphs.push(p);
            blocks.push({ type: 'paragraph', text: p });
          });
        }
        if (paragraphs.length >= 4) break;
      }

      // Extract inline images cleanly
      doc.querySelectorAll('article img, .jw_article_body img, .content-details img').forEach(img => {
        const rawSrc = img.getAttribute('data-src') || img.getAttribute('src') || '';
        try {
          const abs = global.Security.sanitizeUrl(new URL(rawSrc, origin).toString());
          if (abs && abs !== ogImage && !/logo|icon|avatar/i.test(abs)) {
            blocks.push({ type: 'image', url: abs, caption: (img.getAttribute('alt') || '').trim() });
          }
        } catch (_) {}
      });
    }

    return {
      ok: paragraphs.length >= 2,
      heroImage: global.Security.sanitizeUrl(ogImage),
      heroCaption: '',
      byline: byline.trim(),
      publishedAt: publishedAt.trim(),
      blocks: blocks.slice(0, 35),
      paragraphs: paragraphs.slice(0, 30)
    };
  }

  function extractFromJinaMarkdown(mdText) {
    const markerIdx = mdText.indexOf('Markdown Content:');
    const body = markerIdx !== -1 ? mdText.slice(markerIdx + 17) : mdText;
    const lines = body.split(/\r?\n/);
    const paragraphs = [];
    const blocks = [];
    let heroImage = '';

    lines.forEach(rawLine => {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('Title:') || trimmed.startsWith('URL Source:')) return;
      const imgMatch = trimmed.match(/^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/);
      if (imgMatch) {
        const safeImg = global.Security.sanitizeUrl(imgMatch[2]);
        if (safeImg && !/logo|icon|avatar/i.test(safeImg)) {
          if (!heroImage) heroImage = safeImg;
          else blocks.push({ type: 'image', url: safeImg, caption: imgMatch[1].replace(/^Image\s+\d+:\s*/i, '').trim() });
        }
        return;
      }
      if (/^[*+-]\s*\[[^\]]+\]\([^)]+\)$/.test(trimmed)) return;
      const clean = trimmed
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^[#>*`|-]+\s*/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (clean.length > 45 && isGoodParagraph(clean) && !clean.includes('http')) {
        paragraphs.push(clean);
        blocks.push({ type: 'paragraph', text: clean });
      }
    });

    const uniqueParas = [...new Set(paragraphs)].slice(0, 30);
    return {
      ok: uniqueParas.length >= 2,
      heroImage,
      heroCaption: '',
      byline: '',
      publishedAt: '',
      blocks: blocks.slice(0, 35),
      paragraphs: uniqueParas
    };
  }

  async function fetchFullArticle(article, { bypassCache = false } = {}) {
    if (article.isFallbackItem && Array.isArray(article.fallbackParagraphs)) {
      return {
        ok: true,
        heroImage: '',
        heroCaption: '',
        byline: article.source,
        publishedAt: '',
        blocks: article.fallbackParagraphs.map(text => ({ type: 'paragraph', text })),
        paragraphs: article.fallbackParagraphs
      };
    }

    if (!bypassCache) {
      const cached = global.Storage.getArticleCache(article.url);
      if (cached && Array.isArray(cached.paragraphs) && cached.paragraphs.length >= 2) {
        return cached;
      }
    }

    if (!global.Storage.isAppOnline()) {
      throw new Error('অফলাইন মোড চালু থাকায় সম্পূর্ণ প্রতিবেদন আনা যায়নি।');
    }

    // Tier 1: Local Proxy (/api/article)
    try {
      const data = await fetchProxyJson(`/api/article?url=${encodeURIComponent(article.url)}`, 5500);
      if (data.ok && Array.isArray(data.paragraphs) && data.paragraphs.length >= 2) {
        global.Storage.setArticleCache(article.url, data);
        return data;
      }
    } catch (_) {}

    // Tier 2: Direct-URL HTML Parser via AllOrigins
    try {
      const aoRes = await fetchWithTimeout(`https://api.allorigins.win/raw?url=${encodeURIComponent(article.url)}`, {}, 9000);
      if (aoRes.ok) {
        const html = await aoRes.text();
        const parsed = extractFromHtmlDocument(html, article.url);
        if (parsed.ok) {
          global.Storage.setArticleCache(article.url, parsed);
          return parsed;
        }
      }
    } catch (_) {}

    // Tier 3: Direct-URL via Jina Reader
    try {
      const jRes = await fetchWithTimeout(`https://r.jina.ai/${article.url}`, { headers: { Accept: 'text/plain' } }, 9000);
      if (jRes.ok) {
        const md = await jRes.text();
        const parsed = extractFromJinaMarkdown(md);
        if (parsed.ok) {
          global.Storage.setArticleCache(article.url, parsed);
          return parsed;
        }
      }
    } catch (_) {}

    throw new Error('সম্পূর্ণ প্রতিবেদনটি এই মুহূর্তে লোড করা যায়নি।');
  }

  function speakFullArticleSequentially(title, paragraphs) {
    if (!('speechSynthesis' in global)) {
      global.AppShell?.toast('এই ব্রাউজারে অডিও পড়া (TTS) সমর্থিত নয়', 'error');
      return;
    }
    stopFullArticleSpeech();
    speechQueueCancelled = false;

    const chunks = [title, ...paragraphs];
    let index = 0;

    function speakNext() {
      if (speechQueueCancelled || index >= chunks.length) return;
      const text = String(chunks[index++] || '').trim();
      if (!text) { speakNext(); return; }
      const utt = new SpeechSynthesisUtterance(text);
      utt.lang = 'bn-BD';
      utt.rate = 0.96;
      const voices = global.speechSynthesis.getVoices();
      const bn = voices.find(v => v.lang && v.lang.toLowerCase().startsWith('bn'));
      if (bn) utt.voice = bn;
      utt.onend = speakNext;
      utt.onerror = () => { speechQueueCancelled = true; };
      global.speechSynthesis.speak(utt);
    }

    speakNext();
  }

  function stopFullArticleSpeech() {
    speechQueueCancelled = true;
    global.VoiceModule?.stopSpeaking();
  }

  async function openNewsReader(article, { bypassCache = false } = {}) {
    const modal = document.getElementById('newsReaderModal');
    const pubBadge = document.getElementById('readerPublisherBadge');
    const dateSpan = document.getElementById('readerDate');
    const body = document.getElementById('readerBody');
    const speakBtn = document.getElementById('readerSpeakBtn');
    const stopBtn = document.getElementById('readerStopBtn');
    if (!modal || !body) return;

    stopFullArticleSpeech();
    const { el, clearNode } = global.Security;
    if (pubBadge) pubBadge.textContent = article.source || 'কৃষি সংবাদ';
    if (dateSpan) dateSpan.textContent = article.date || 'সাম্প্রতিক';

    clearNode(body);
    body.appendChild(el('h2', { className: 'reader-title', text: article.title }));
    body.appendChild(el('div', { className: 'reader-skeleton' }, [
      el('div', { className: 'skeleton-line', style: 'width:95%;' }),
      el('div', { className: 'skeleton-line', style: 'width:88%;' }),
      el('div', { className: 'skeleton-line', style: 'width:92%;' }),
      el('div', { className: 'skeleton-line', style: 'width:82%;' }),
      el('div', { className: 'skeleton-line', style: 'width:68%;' })
    ]));

    modal.hidden = false;

    try {
      const full = await fetchFullArticle(article, { bypassCache });
      clearNode(body);

      body.appendChild(el('span', { className: 'tag', style: 'margin-bottom:8px;', text: article.category || 'কৃষি সংবাদ' }));
      body.appendChild(el('h2', { className: 'reader-title', text: full.title || article.title }));

      const metaLine = [full.byline, full.publishedAt ? formatRelativeBanglaTime(full.publishedAt) : article.date].filter(Boolean).join(' · ');
      if (metaLine) {
        body.appendChild(el('p', { className: 'muted', style: 'font-size:12px;margin-bottom:12px;', text: metaLine }));
      }

      const heroUrl = full.heroImage || full.image || article.image;
      const heroImgEl = createSafeNewsImage(heroUrl, article.title, 'reader-lead-img');
      if (heroImgEl) {
        const fig = el('figure', { className: 'reader-hero-figure' }, [
          heroImgEl,
          full.heroCaption ? el('figcaption', { text: full.heroCaption }) : null
        ]);
        body.appendChild(fig);
      }

      const paraWrap = el('div', {
        id: 'readerParagraphs',
        style: `font-size:${readerFontSize}px;line-height:1.85;`
      });

      const blocks = Array.isArray(full.blocks) && full.blocks.length
        ? full.blocks
        : (full.paragraphs || []).map(text => ({ type: 'paragraph', text }));

      blocks.forEach(blk => {
        if (blk.type === 'image' && blk.url && blk.url !== heroUrl) {
          const inlineImg = createSafeNewsImage(blk.url, blk.caption || article.title, 'reader-lead-img');
          if (inlineImg) {
            paraWrap.appendChild(el('figure', { className: 'reader-inline-figure' }, [
              inlineImg,
              blk.caption ? el('figcaption', { text: blk.caption }) : null
            ]));
          }
        } else if (blk.type === 'paragraph' && blk.text) {
          const pNode = document.createElement('p');
          pNode.className = 'reader-para';
          pNode.textContent = blk.text;
          paraWrap.appendChild(pNode);
        }
      });

      body.appendChild(paraWrap);

      const speechParas = full.paragraphs || blocks.filter(b => b.type === 'paragraph').map(b => b.text);
      if (speakBtn) {
        speakBtn.onclick = () => speakFullArticleSequentially(article.title, speechParas);
      }
      if (stopBtn) {
        stopBtn.onclick = stopFullArticleSpeech;
      }
    } catch (err) {
      clearNode(body);
      body.appendChild(el('h2', { className: 'reader-title', text: article.title }));
      body.appendChild(el('div', { className: 'alert danger', style: 'margin-top:12px;' }, [
        el('i', { className: 'fa-solid fa-triangle-exclamation', 'aria-hidden': 'true' }),
        el('div', { className: 'alert-body' }, [
          el('strong', { style: 'display:block;margin-bottom:6px;', text: err.message || 'সম্পূর্ণ প্রতিবেদন লোড করা যায়নি।' }),
          el('p', { style: 'font-size:12.5px;margin-bottom:10px;', text: 'ইন্টারনেট সংযোগ বা স্থানীয় প্রক্সি সার্ভার (node server/dam-proxy.js) চালু আছে কি না দেখে আবার চেষ্টা করুন।' }),
          el('button', {
            type: 'button',
            className: 'secondary-btn',
            onClick: () => openNewsReader(article, { bypassCache: true })
          }, [el('i', { className: 'fa-solid fa-arrows-rotate', 'aria-hidden': 'true' }), ' আবার চেষ্টা করুন'])
        ])
      ]));
    }
  }

  function renderPortalStrip() {
    const strip = document.getElementById('trustedPortalStrip');
    if (!strip) return;
    const { el, clearNode } = global.Security;
    clearNode(strip);

    (global.AgriData?.OFFICIAL_PORTALS || []).forEach(p => {
      strip.appendChild(el('button', {
        type: 'button',
        className: 'portal-chip',
        onClick: () => {
          const match = currentArticles.find(a => a.source.includes(p.name.split(' ')[0]) || a.kind === 'govt');
          if (match) {
            openNewsReader(match);
          } else {
            global.AppShell?.toast('এই পোর্টালের সাম্প্রতিক কৃষি সংবাদ উপরে তালিকাভুক্ত হবে');
          }
        }
      }, [
        el('i', { className: `fa-solid ${p.icon}`, 'aria-hidden': 'true' }),
        el('span', { text: p.name })
      ]));
    });
  }

  function renderNewsList(articles, { isLive, fetchedAt } = {}) {
    const list = document.getElementById('newsList');
    const tag = document.getElementById('newsSourceTag');
    const updatedEl = document.getElementById('newsUpdatedNote');
    if (!list) return;

    const verifiedAgri = (articles || []).filter(item =>
      item && isAgricultureNews(item.title, item.excerpt || '') && isApprovedDirectUrl(item.url)
    );
    currentArticles = verifiedAgri;

    if (tag) tag.textContent = isLive ? 'কৃষি যাচাইকৃত লাইভ' : 'অফলাইন কৃষি সংবাদ';
    if (updatedEl && fetchedAt) {
      const timeStr = new Date(fetchedAt).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
      updatedEl.textContent = `সর্বশেষ আপডেট: ${timeStr}`;
    }

    const filtered = verifiedAgri.filter(item => activeFilter === 'all' || item.kind === activeFilter);
    const { el, clearNode } = global.Security;
    clearNode(list);

    if (!filtered.length) {
      list.appendChild(el('p', { className: 'muted', style: 'text-align:center;padding:12px;', text: 'এই বিভাগে এই মুহূর্তে কোনো কৃষি সংবাদ নেই। "সব সংবাদ" দেখুন।' }));
      return;
    }

    filtered.slice(0, 10).forEach(item => {
      const isGovt = item.kind === 'govt';
      const fallbackIcon = el('div', { className: 'news-icon', 'aria-hidden': 'true' }, [
        el('i', { className: `fa-solid ${isGovt ? 'fa-building-columns' : 'fa-seedling'}` })
      ]);

      const thumbImg = createSafeNewsImage(item.image, item.title, 'news-thumb', fallbackIcon);
      if (thumbImg) fallbackIcon.hidden = true;

      const card = el('article', {
        className: 'news-card',
        style: 'cursor:pointer;',
        role: 'button',
        tabindex: '0',
        onClick: () => openNewsReader(item),
        onKeydown: e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openNewsReader(item);
          }
        }
      }, [
        thumbImg,
        fallbackIcon,
        el('div', { className: 'news-copy' }, [
          el('div', { className: 'news-meta' }, [
            el('span', { className: `news-publisher-badge${isGovt ? ' is-govt' : ''}`, text: item.source }),
            el('span', { className: 'news-category', text: item.category || 'কৃষি' }),
            el('span', { text: '•' }),
            el('span', { text: item.date || 'সাম্প্রতিক' })
          ]),
          el('h3', { text: item.title }),
          el('div', { className: 'news-card-footer' }, [
            el('button', {
              type: 'button',
              className: 'alert-speak-btn',
              style: 'margin-top:0;',
              onClick: e => {
                e.stopPropagation();
                global.VoiceModule?.speakBengali(`${item.source} থেকে সংবাদ: ${item.title}`);
              }
            }, [
              el('i', { className: 'fa-solid fa-volume-high', 'aria-hidden': 'true' }),
              ' শুনুন'
            ]),
            el('button', {
              type: 'button',
              className: 'news-link',
              style: 'margin-top:0;',
              onClick: e => {
                e.stopPropagation();
                openNewsReader(item);
              }
            }, [
              'বিস্তারিত পড়ুন ',
              el('i', { className: 'fa-solid fa-book-open-reader', 'aria-hidden': 'true' })
            ])
          ])
        ])
      ]);
      list.appendChild(card);
    });
  }

  async function loadNews({ forceRefresh = false } = {}) {
    const list = document.getElementById('newsList');
    if (!list) return;

    const cached = global.Storage.getNewsCache();
    const cleanCached = cached && Array.isArray(cached.articles)
      ? cached.articles.filter(a => a && isAgricultureNews(a.title) && isApprovedDirectUrl(a.url))
      : [];

    if (!forceRefresh && cleanCached.length && (Date.now() - cached.fetchedAt) < CACHE_TTL_MS) {
      renderNewsList(cleanCached, { isLive: true, fetchedAt: cached.fetchedAt });
      return;
    }

    if (!global.Storage.isAppOnline()) {
      renderNewsList(cleanCached.length ? cleanCached : global.AgriData.REAL_NEWS_FALLBACK, {
        isLive: Boolean(cleanCached.length),
        fetchedAt: cached?.fetchedAt
      });
      return;
    }

    // 1. Primary: Local Proxy (/api/agri-news on localhost or 127.0.0.1)
    try {
      const data = await fetchProxyJson('/api/agri-news', 4500);
      if (data.ok && Array.isArray(data.items) && data.items.length) {
        const normalized = data.items.map(it => ({
          id: it.id,
          title: cleanHeadline(it.title),
          url: it.url,
          source: it.source,
          kind: it.tab === 'govt' ? 'govt' : 'media',
          category: it.category || inferCategory(it.title),
          date: formatRelativeBanglaTime(it.publishedAt),
          ts: Date.parse(it.publishedAt || '') || Date.now(),
          image: global.Security.sanitizeUrl(it.image || '')
        })).filter(it => it.title && isAgricultureNews(it.title) && isApprovedDirectUrl(it.url));

        if (normalized.length) {
          global.Storage.setNewsCache(normalized);
          renderNewsList(normalized, { isLive: true, fetchedAt: Date.now() });
          return;
        }
      }
    } catch (_) {}

    // 2. Standalone Fallback: Direct Topic Pages via Jina / AllOrigins
    try {
      const settled = await Promise.allSettled(TOPIC_SOURCES.map(fetchTopicStandalone));
      const merged = settled.flatMap(r => (r.status === 'fulfilled' ? r.value : []));
      const seenUrls = new Set();
      const seenTitles = new Set();
      const unique = [];
      merged.forEach(item => {
        if (!seenUrls.has(item.url) && !seenTitles.has(item.title) && isAgricultureNews(item.title)) {
          seenUrls.add(item.url);
          seenTitles.add(item.title);
          unique.push(item);
        }
      });

      if (!unique.length) throw new Error('No standalone agri topic items');
      global.Storage.setNewsCache(unique);
      renderNewsList(unique, { isLive: true, fetchedAt: Date.now() });
    } catch (_) {
      renderNewsList(cleanCached.length ? cleanCached : global.AgriData.REAL_NEWS_FALLBACK, {
        isLive: Boolean(cleanCached.length),
        fetchedAt: cached?.fetchedAt
      });
    }
  }

  function wireReaderControls() {
    const modal = document.getElementById('newsReaderModal');
    const backBtn = document.getElementById('readerBackBtn');
    const fontMinus = document.getElementById('readerFontMinus');
    const fontPlus = document.getElementById('readerFontPlus');

    if (backBtn && modal) {
      backBtn.addEventListener('click', () => {
        stopFullArticleSpeech();
        modal.hidden = true;
      });
    }

    const updateFont = delta => {
      readerFontSize = Math.max(13, Math.min(22, readerFontSize + delta));
      const pWrap = document.getElementById('readerParagraphs');
      if (pWrap) pWrap.style.fontSize = `${readerFontSize}px`;
    };

    if (fontMinus) fontMinus.addEventListener('click', () => updateFont(-1));
    if (fontPlus) fontPlus.addEventListener('click', () => updateFont(1));
  }

  function initHomeNews() {
    wireReaderControls();
    renderPortalStrip();

    document.querySelectorAll('[data-news-filter]').forEach(pill => {
      pill.addEventListener('click', () => {
        activeFilter = pill.dataset.newsFilter;
        document.querySelectorAll('[data-news-filter]').forEach(p => p.classList.toggle('active', p === pill));
        renderNewsList(currentArticles.length ? currentArticles : global.AgriData.REAL_NEWS_FALLBACK, {
          isLive: currentArticles !== global.AgriData.REAL_NEWS_FALLBACK
        });
      });
    });

    const refreshBtn = document.getElementById('newsRefreshBtn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        if (!global.Security.rateLimit('news_refresh', 1200)) return;
        loadNews({ forceRefresh: true });
        global.AppShell?.toast('কৃষি পোর্টাল থেকে সর্বশেষ সংবাদ আনা হচ্ছে…');
      });
    }

    loadNews({ forceRefresh: false });
  }

  global.NewsModule = {
    cleanHeadline,
    isAgricultureNews,
    parseLinksFromMarkdown,
    loadNews,
    initHomeNews,
    openNewsReader
  };
})(window);

/* ==========================================================================
   AgriCare — Trusted Bangladesh Agriculture News (Dual-Feed + Multi-Proxy)
   ========================================================================== */
(function (global) {
  'use strict';

  const FEED_A_URL = 'https://news.google.com/rss/search?q=(site:prothomalo.com+OR+site:kalerkantho.com+OR+site:samakal.com+OR+site:jugantor.com+OR+site:ittefaq.com.bd+OR+site:somoynews.tv+OR+site:channelionline.com+OR+site:banglatribune.com+OR+site:jagonews24.com+OR+site:tbsnews.net)+(%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%BF+OR+%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%95+OR+%E0%A6%A7%E0%A6%BE%E0%A6%A8+OR+%E0%A6%AB%E0%A6%B8%E0%A6%B2+OR+%E0%A6%B8%E0%A6%BE%E0%A6%B0+OR+%E0%A6%AC%E0%A6%BE%E0%A6%9C%E0%A6%BE%E0%A6%B0%E0%A6%A6%E0%A6%B0)&hl=bn&gl=BD&ceid=BD:bn';
  const FEED_B_URL = 'https://news.google.com/rss/search?q=(site:ais.gov.bd+OR+site:dae.gov.bd+OR+site:dam.gov.bd+OR+site:moa.gov.bd+OR+site:bssnews.net)+(%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%BF+OR+%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%95+OR+%E0%A6%AB%E0%A6%B8%E0%A6%B2+OR+%E0%A6%8B%E0%A6%A3)&hl=bn&gl=BD&ceid=BD:bn';

  const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours

  const PUBLISHER_MAP = [
    { match: 'prothomalo.com', name: 'প্রথম আলো', aliases: ['prothom alo', 'প্রথম আলো'], kind: 'media' },
    { match: 'kalerkantho.com', name: 'কালের কণ্ঠ', aliases: ['kaler kantho', 'কালের কণ্ঠ'], kind: 'media' },
    { match: 'samakal.com', name: 'সমকাল', aliases: ['samakal', 'সমকাল'], kind: 'media' },
    { match: 'jugantor.com', name: 'যুগান্তর', aliases: ['jugantor', 'যুগান্তর'], kind: 'media' },
    { match: 'ittefaq.com.bd', name: 'দৈনিক ইত্তেফাক', aliases: ['ittefaq', 'ইত্তেফাক'], kind: 'media' },
    { match: 'somoynews.tv', name: 'সময় টিভি', aliases: ['somoy', 'সময়'], kind: 'media' },
    { match: 'channelionline.com', name: 'চ্যানেল আই', aliases: ['channel i', 'চ্যানেল আই'], kind: 'media' },
    { match: 'banglatribune.com', name: 'বাংলা ট্রিবিউন', aliases: ['bangla tribune', 'বাংলা ট্রিবিউন'], kind: 'media' },
    { match: 'jagonews24.com', name: 'জাগো নিউজ২৪', aliases: ['jagonews24', 'জাগো নিউজ'], kind: 'media' },
    { match: 'tbsnews.net', name: 'দ্য বিজনেস স্ট্যান্ডার্ড', aliases: ['business standard', 'tbs'], kind: 'media' },
    { match: 'bssnews.net', name: 'বাসস (সরকারি সংবাদ)', aliases: ['bss', 'বাসস'], kind: 'govt' },
    { match: 'ais.gov.bd', name: 'সরকারি কৃষি পোর্টাল', aliases: ['ais.gov.bd', 'কৃষি তথ্য'], kind: 'govt' },
    { match: 'dae.gov.bd', name: 'সরকারি কৃষি পোর্টাল', aliases: ['dae.gov.bd', 'কৃষি সম্প্রসারণ'], kind: 'govt' },
    { match: 'dam.gov.bd', name: 'সরকারি কৃষি পোর্টাল', aliases: ['dam.gov.bd', 'কৃষি বিপণন'], kind: 'govt' },
    { match: 'moa.gov.bd', name: 'সরকারি কৃষি পোর্টাল', aliases: ['moa.gov.bd', 'কৃষি মন্ত্রণালয়'], kind: 'govt' }
  ];

  let activeFilter = 'all';
  let currentArticles = [];

  function resolvePublisher(rawTitle, rawSource, rawLink) {
    const combined = `${rawSource || ''} ${rawLink || ''} ${rawTitle || ''}`.toLowerCase();
    for (const entry of PUBLISHER_MAP) {
      if (combined.includes(entry.match) || entry.aliases.some(a => combined.includes(a))) {
        return { name: entry.name, kind: entry.kind };
      }
    }
    return null; // Reject unrecognized domains or raw URLs
  }

  function cleanHeadline(rawTitle) {
    let txt = String(rawTitle || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    // Strip trailing " - Publisher" suffix added by Google News RSS
    const dashIdx = txt.lastIndexOf(' - ');
    if (dashIdx > 12) {
      txt = txt.slice(0, dashIdx).trim();
    }
    return txt;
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
    if (days <= 7) return `${days.toLocaleString('bn-BD')} দিন আগে`;
    return new Date(ts).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
  }

  function inferCategory(title) {
    const t = title.toLowerCase();
    if (t.includes('ঋণ') || t.includes('ব্যাংক') || t.includes('সুদ') || t.includes('ভর্তুকি')) return 'কৃষি ঋণ ও সহায়তা';
    if (t.includes('বৃষ্টি') || t.includes('বন্যা') || t.includes('আবহাওয়া') || t.includes('হাওর') || t.includes('ঢল')) return 'আবহাওয়া ও দুর্যোগ';
    if (t.includes('দাম') || t.includes('বাজার') || t.includes('মণ') || t.includes('কেজি')) return 'বাজারদর';
    if (t.includes('সার') || t.includes('বীজ') || t.includes('ধান') || t.includes('আলু')) return 'চাষাবাদ ও উপকরণ';
    return 'কৃষি সংবাদ';
  }

  function normalizeItem(rawTitle, rawLink, rawPubDate, rawSource, defaultKind) {
    const safeUrl = global.Security.sanitizeUrl(rawLink);
    if (!safeUrl) return null;

    const pub = resolvePublisher(rawTitle, rawSource, safeUrl);
    if (!pub) return null; // Filter out unrecognized / raw URL blogs

    // Reject if resolved name somehow still looks like a raw URL
    if (/^https?:\/\//i.test(pub.name)) return null;

    const title = cleanHeadline(rawTitle);
    if (!title || title.length < 10) return null;

    return {
      title,
      source: pub.name,
      kind: pub.kind || defaultKind,
      category: inferCategory(title),
      date: formatRelativeBanglaTime(rawPubDate),
      ts: Date.parse(rawPubDate || '') || Date.now(),
      url: safeUrl
    };
  }

  async function fetchRssViaJsonProxy(rssUrl) {
    const proxyUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(proxyUrl, { signal: controller.signal });
      if (!res.ok) throw new Error('rss2json error');
      const data = await res.json();
      if (data.status !== 'ok' || !Array.isArray(data.items)) throw new Error('rss2json invalid');
      return data.items.map(it => ({
        title: it.title,
        link: it.link,
        pubDate: it.pubDate,
        source: it.author || ''
      }));
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchRssViaAllOrigins(rssUrl) {
    const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(rssUrl)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(proxyUrl, { signal: controller.signal });
      if (!res.ok) throw new Error('allorigins error');
      const xmlText = await res.text();
      const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
      const nodes = [...doc.querySelectorAll('item')];
      if (!nodes.length) throw new Error('Empty RSS XML');
      return nodes.map(item => ({
        title: item.querySelector('title')?.textContent || '',
        link: item.querySelector('link')?.textContent || '',
        pubDate: item.querySelector('pubDate')?.textContent || '',
        source: item.querySelector('source')?.textContent || item.querySelector('source')?.getAttribute('url') || ''
      }));
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchFeedWithFailover(rssUrl, defaultKind) {
    let rawItems = [];
    try {
      rawItems = await fetchRssViaJsonProxy(rssUrl);
    } catch (_) {
      rawItems = await fetchRssViaAllOrigins(rssUrl);
    }
    return rawItems
      .map(it => normalizeItem(it.title, it.link, it.pubDate, it.source, defaultKind))
      .filter(Boolean);
  }

  function renderPortalStrip() {
    const strip = document.getElementById('trustedPortalStrip');
    if (!strip) return;
    const { el, clearNode, sanitizeUrl } = global.Security;
    clearNode(strip);

    (global.AgriData?.OFFICIAL_PORTALS || []).forEach(p => {
      const safe = sanitizeUrl(p.url);
      if (!safe) return;
      strip.appendChild(el('a', {
        className: 'portal-chip',
        href: safe,
        target: '_blank',
        rel: 'noopener noreferrer'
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

    currentArticles = articles;

    if (tag) {
      tag.textContent = isLive ? 'যাচাইকৃত লাইভ' : 'অফলাইন পোর্টাল';
    }
    if (updatedEl && fetchedAt) {
      const timeStr = new Date(fetchedAt).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
      updatedEl.textContent = `সর্বশেষ আপডেট: ${timeStr}`;
    }

    const filtered = articles.filter(item => activeFilter === 'all' || item.kind === activeFilter);
    const { el, clearNode, sanitizeUrl } = global.Security;
    clearNode(list);

    if (!filtered.length) {
      list.appendChild(el('p', { className: 'muted', style: 'text-align:center;padding:12px;', text: 'এই বিভাগে এই মুহূর্তে কোনো সংবাদ নেই। "সব সংবাদ" দেখুন।' }));
      return;
    }

    filtered.slice(0, 6).forEach(item => {
      const safeUrl = sanitizeUrl(item.url);
      const isGovt = item.kind === 'govt';
      const card = el('article', { className: 'news-card' }, [
        el('div', { className: 'news-icon', 'aria-hidden': 'true' }, [
          el('i', { className: `fa-solid ${isGovt ? 'fa-building-columns' : 'fa-newspaper'}` })
        ]),
        el('div', { className: 'news-copy' }, [
          el('div', { className: 'news-meta' }, [
            el('span', { className: `news-publisher-badge${isGovt ? ' is-govt' : ''}`, text: item.source }),
            el('span', { className: 'news-category', text: item.category || 'কৃষি' }),
            el('span', { text: '•' }),
            el('span', { text: item.date || 'আজ' })
          ]),
          el('h3', { text: item.title }),
          el('div', { className: 'news-card-footer' }, [
            el('button', {
              type: 'button',
              className: 'alert-speak-btn',
              style: 'margin-top:0;',
              onClick: () => global.VoiceModule?.speakBengali(`${item.source} থেকে সংবাদ: ${item.title}`)
            }, [
              el('i', { className: 'fa-solid fa-volume-high', 'aria-hidden': 'true' }),
              ' শুনুন'
            ]),
            safeUrl ? el('a', {
              className: 'news-link',
              style: 'margin-top:0;',
              href: safeUrl,
              target: '_blank',
              rel: 'noopener noreferrer'
            }, [
              'মূল সংবাদ পড়ুন ',
              el('i', { className: 'fa-solid fa-arrow-up-right-from-square', 'aria-hidden': 'true' })
            ]) : null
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
    if (!forceRefresh && cached && (Date.now() - cached.fetchedAt) < CACHE_TTL_MS && cached.articles.length) {
      renderNewsList(cached.articles, { isLive: true, fetchedAt: cached.fetchedAt });
      return;
    }

    if (!global.Storage.isAppOnline()) {
      if (cached?.articles?.length) {
        renderNewsList(cached.articles, { isLive: true, fetchedAt: cached.fetchedAt });
      } else {
        renderNewsList(global.AgriData.REAL_NEWS_FALLBACK, { isLive: false });
      }
      return;
    }

    try {
      const [mediaRes, govtRes] = await Promise.allSettled([
        fetchFeedWithFailover(FEED_A_URL, 'media'),
        fetchFeedWithFailover(FEED_B_URL, 'govt')
      ]);

      const merged = [
        ...(mediaRes.status === 'fulfilled' ? mediaRes.value : []),
        ...(govtRes.status === 'fulfilled' ? govtRes.value : [])
      ];

      // Deduplicate by normalized title
      const seen = new Set();
      const unique = [];
      merged.forEach(item => {
        const key = item.title.slice(0, 40);
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(item);
        }
      });
      unique.sort((a, b) => (b.ts || 0) - (a.ts || 0));

      if (!unique.length) throw new Error('No verified trusted articles returned');
      global.Storage.setNewsCache(unique);
      renderNewsList(unique, { isLive: true, fetchedAt: Date.now() });
    } catch (_) {
      if (cached?.articles?.length) {
        renderNewsList(cached.articles, { isLive: true, fetchedAt: cached.fetchedAt });
      } else {
        renderNewsList(global.AgriData.REAL_NEWS_FALLBACK, { isLive: false });
      }
    }
  }

  function initHomeNews() {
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
        global.AppShell?.toast('শীর্ষ পত্রিকা ও সরকারি পোর্টাল থেকে সংবাদ আনা হচ্ছে…');
      });
    }

    loadNews({ forceRefresh: false });
  }

  global.NewsModule = {
    loadNews,
    initHomeNews
  };
})(window);

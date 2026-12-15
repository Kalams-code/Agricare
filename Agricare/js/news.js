/* ==========================================================================
   AgriCare — Real Bangladesh Agriculture News (Live RSS + Verified Fallback)
   ========================================================================== */
(function (global) {
  'use strict';

  const RSS_TARGET = 'https://news.google.com/rss/search?q=%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%BF+%E0%A6%AC%E0%A6%BE%E0%A6%82%E0%A6%B2%E0%A6%BE%E0%A6%A6%E0%A7%87%E0%A6%B6+OR+%E0%A6%95%E0%A7%83%E0%A6%B7%E0%A6%95&hl=bn&gl=BD&ceid=BD:bn';
  const RSS_PROXY_URL = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(RSS_TARGET)}`;
  const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

  function stripTags(html) {
    const tmp = document.createElement('div');
    tmp.textContent = String(html || '').replace(/<[^>]*>/g, ' ');
    return tmp.textContent.replace(/\s+/g, ' ').trim();
  }

  function renderNewsList(articles, isLive) {
    const list = document.getElementById('newsList');
    const tag = document.getElementById('newsSourceTag');
    if (!list) return;

    if (tag) {
      tag.textContent = isLive ? 'লাইভ সংবাদ' : 'যাচাইকৃত পোর্টাল';
    }

    const { el, clearNode, sanitizeUrl } = global.Security;
    clearNode(list);

    const icons = ['fa-newspaper', 'fa-wheat-awn', 'fa-seedling', 'fa-cloud-sun-rain'];
    articles.slice(0, 4).forEach((item, idx) => {
      const safeUrl = sanitizeUrl(item.url);
      const card = el('article', { className: 'news-card' }, [
        el('div', { className: 'news-icon', 'aria-hidden': 'true' }, [
          el('i', { className: `fa-solid ${icons[idx % icons.length]}` })
        ]),
        el('div', { className: 'news-copy' }, [
          el('div', { className: 'news-meta' }, [
            el('span', { className: 'news-category', text: item.source || 'কৃষি সংবাদ' }),
            el('span', { text: '•' }),
            el('span', { text: item.date || 'সাম্প্রতিক' })
          ]),
          el('h3', { text: item.title }),
          el('p', { text: item.summary || 'বাংলাদেশ কৃষি সংক্রান্ত সর্বশেষ প্রতিবেদন পড়তে নিচের লিংকে ট্যাপ করুন।' }),
          safeUrl ? el('a', {
            className: 'news-link',
            href: safeUrl,
            target: '_blank',
            rel: 'noopener noreferrer'
          }, [
            'মূল সংবাদ পড়ুন ',
            el('i', { className: 'fa-solid fa-arrow-up-right-from-square', 'aria-hidden': 'true' })
          ]) : null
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
      renderNewsList(cached.articles, true);
      return;
    }

    if (!global.Storage.isAppOnline()) {
      if (cached?.articles?.length) {
        renderNewsList(cached.articles, true);
      } else {
        renderNewsList(global.AgriData.REAL_NEWS_FALLBACK, false);
      }
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(RSS_PROXY_URL, { signal: controller.signal });
      if (!res.ok) throw new Error('RSS fetch failed');
      const data = await res.json();
      if (data.status !== 'ok' || !Array.isArray(data.items) || !data.items.length) {
        throw new Error('Empty RSS feed');
      }

      const articles = data.items.slice(0, 4).map(item => {
        const cleanTitle = stripTags(item.title);
        const parts = cleanTitle.split(' - ');
        const source = parts.length > 1 ? parts.pop().trim() : 'Google News বাংলা';
        const title = parts.join(' - ').trim() || cleanTitle;
        const pubDate = item.pubDate
          ? new Date(item.pubDate).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' })
          : 'সাম্প্রতিক';
        const summary = stripTags(item.description).slice(0, 130);
        return {
          title,
          source,
          date: pubDate,
          summary: summary && summary !== title ? `${summary}…` : 'বাংলাদেশ কৃষি ও কৃষক বিষয়ক সাম্প্রতিক সংবাদ।',
          url: global.Security.sanitizeUrl(item.link)
        };
      }).filter(a => a.title && a.url);

      if (!articles.length) throw new Error('No valid articles');
      global.Storage.setNewsCache(articles);
      renderNewsList(articles, true);
    } catch (_) {
      if (cached?.articles?.length) {
        renderNewsList(cached.articles, true);
      } else {
        renderNewsList(global.AgriData.REAL_NEWS_FALLBACK, false);
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  function initHomeNews() {
    const refreshBtn = document.getElementById('newsRefreshBtn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        if (!global.Security.rateLimit('news_refresh', 1500)) return;
        loadNews({ forceRefresh: true });
        global.AppShell?.toast('সংবাদ হালনাগাদ করা হচ্ছে…');
      });
    }
    loadNews({ forceRefresh: false });
  }

  global.NewsModule = {
    loadNews,
    initHomeNews
  };
})(window);

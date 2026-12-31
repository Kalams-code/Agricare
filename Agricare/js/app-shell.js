/* ==========================================================================
   AgriCare — Shared App Shell, Consent Modal, Sunlight/Offline/Lang Toggles
   ========================================================================== */
(function (global) {
  'use strict';

  const BANGLA_MONTHS = ['বৈশাখ', 'জ্যৈষ্ঠ', 'আষাঢ়', 'শ্রাবণ', 'ভাদ্র', 'আশ্বিন', 'কার্তিক', 'অগ্রহায়ণ', 'পৌষ', 'মাঘ', 'ফাল্গুন', 'চৈত্র'];

  let toastTimer;

  function toast(msg, type = '') {
    let t = document.getElementById('toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast';
      t.className = 'toast';
      document.body.appendChild(t);
    }
    t.textContent = String(msg || '');
    t.className = 'toast show' + (type ? ` ${type}` : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function installAndroidBackNavigation() {
    if (global.NativeBridge?.setupBackGesture?.()) {
      return;
    }

    const sentinelKey = '__agricareBackSentinel';
    const pageUrl = new URL(global.location.href);
    let lastRootBackAt = 0;
    try {
      const currentState = global.history.state && typeof global.history.state === 'object'
        ? global.history.state
        : {};
      if (!currentState[sentinelKey]) {
        global.history.pushState({ ...currentState, [sentinelKey]: true }, '', global.location.href);
      }
    } catch (_) {
      return;
    }

    global.addEventListener('popstate', event => {
      if (global.NativeBridge?.closeTopmostOverlay?.()) {
        try { global.history.pushState({ [sentinelKey]: true }, '', global.location.href); } catch (_) {}
        return;
      }
      if (event.state?.[sentinelKey]) return;

      let cameFromAppPage = false;
      if (document.referrer) {
        try {
          const referrer = new URL(document.referrer);
          const appDirectory = pageUrl.pathname.slice(0, pageUrl.pathname.lastIndexOf('/') + 1);
          cameFromAppPage = referrer.origin === pageUrl.origin && referrer.pathname.startsWith(appDirectory);
        } catch (_) { /* A non-URL referrer is treated as an external entry. */ }
      }

      if (cameFromAppPage) {
        global.history.back();
        return;
      }

      const page = document.body.dataset.page || 'home';
      if (page !== 'home') {
        const fallback = page === 'market-listing' ? 'market.html' : page === 'settings' ? 'profile.html' : 'index.html';
        global.location.replace(fallback);
        return;
      }

      const now = Date.now();
      if (now - lastRootBackAt <= 2000) {
        lastRootBackAt = 0;
        global.history.back();
        return;
      }

      lastRootBackAt = now;
      toast('অ্যাপ বন্ধ করতে আবার ব্যাক চাপুন');
      try {
        global.history.pushState({ [sentinelKey]: true }, '', global.location.href);
      } catch (_) { /* Browser history protection is optional. */ }
    });
  }

  function setupMarketNotificationCenter() {
    const buttons = [...document.querySelectorAll('[data-market-notifications]')];
    if (!buttons.length || !global.AgriAuth?.listMarketListingNotifications) return;
    let refreshing = false;
    let schemaUnavailable = false;
    const refresh = async () => {
      if (refreshing || schemaUnavailable) return;
      refreshing = true;
      try {
        const rows = await global.AgriAuth.listMarketListingNotifications();
        const unread = (Array.isArray(rows) ? rows : []).filter(item => !item.read_at).length;
        buttons.forEach(button => {
          const badge = button.querySelector('[data-notification-count]');
          if (!badge) return;
          badge.hidden = unread === 0;
          badge.textContent = unread > 99 ? '99+' : String(unread);
        });
      } catch (error) {
        // The details page explains when the Supabase schema still needs updating.
        schemaUnavailable = /market_listing_interests|schema cache|interested_user_name/i.test(error?.message || '');
      } finally {
        refreshing = false;
      }
    };
    global.addEventListener('focus', () => { if (!document.hidden) refresh(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    refresh();
    global.setInterval(() => { if (!document.hidden) refresh(); }, 30_000);
  }

  function getBanglaMonthLengths(startYear) {
    const leapYear = new Date(Date.UTC(startYear + 1, 1, 29)).getUTCDate() === 29;
    return [31, 31, 31, 31, 31, 30, 30, 30, 30, 30, leapYear ? 31 : 30, 30];
  }

  function getBanglaDateParts(year, month, day) {
    const bengaliYearStart = (month > 4 || (month === 4 && day >= 14)) ? year : year - 1;
    const elapsedDays = Math.floor((Date.UTC(year, month - 1, day) - Date.UTC(bengaliYearStart, 3, 14)) / 86400000);
    const monthLengths = getBanglaMonthLengths(bengaliYearStart);
    let remainingDays = elapsedDays;
    let monthIndex = 0;
    while (monthIndex < monthLengths.length - 1 && remainingDays >= monthLengths[monthIndex]) {
      remainingDays -= monthLengths[monthIndex++];
    }
    return {
      year: bengaliYearStart - 593,
      month: monthIndex,
      day: remainingDays + 1,
      startYear: bengaliYearStart,
      monthLengths
    };
  }

  function banglaDateToGregorian(bengaliYear, monthIndex, day) {
    const startYear = bengaliYear + 593;
    const monthLengths = getBanglaMonthLengths(startYear);
    let offset = day - 1;
    for (let i = 0; i < monthIndex; i++) offset += monthLengths[i];
    return new Date(Date.UTC(startYear, 3, 14 + offset));
  }

  function updateHomeDates() {
    const bnEl = document.getElementById('banglaDate');
    const enEl = document.getElementById('englishDate');
    if (!bnEl && !enEl) return;

    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric'
    }).formatToParts(now);
    const dateParts = Object.fromEntries(parts.map(p => [p.type, p.value]));
    const year = Number(dateParts.year);
    const month = Number(dateParts.month);
    const day = Number(dateParts.day);
    const bangla = getBanglaDateParts(year, month, day);
    const bnDigits = v => Number(v).toLocaleString('bn-BD', { useGrouping: false });

    if (bnEl) bnEl.textContent = `${bnDigits(bangla.day)} ${BANGLA_MONTHS[bangla.month]} ${bnDigits(bangla.year)}`;
    if (enEl) enEl.textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', year: 'numeric' }).format(now);
  }

  function applyLanguage() {
    const lang = global.Storage.getLang();
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-bn]').forEach(node => {
      const val = node.dataset[lang];
      if (val) node.textContent = val;
    });
  }

  function applySunlightMode() {
    const active = global.Storage.getSunlightMode();
    document.body.classList.toggle('sunlight-mode', active);
    const btn = document.getElementById('sunlightBtn');
    if (btn) {
      btn.classList.toggle('is-sunlight', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  function syncProfileHeader() {
    const profile = global.Storage.getProfile();
    const nameEl = document.getElementById('displayName');
    const distEl = document.getElementById('displayDistrict');
    const avatar = document.getElementById('displayAvatar');
    const avatarFallback = document.getElementById('displayAvatarFallback');
    if (nameEl) nameEl.textContent = profile.name || 'প্রোফাইল সেট করুন';
    if (distEl) distEl.textContent = profile.district ? `${profile.district}, বাংলাদেশ` : 'জেলা নির্বাচন করুন';
    const avatarDataUrl = typeof profile.avatarDataUrl === 'string' &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(profile.avatarDataUrl) && profile.avatarDataUrl.length <= 80000
      ? profile.avatarDataUrl
      : '';
    if (avatar && avatarFallback) {
      avatar.hidden = !avatarDataUrl;
      avatarFallback.hidden = Boolean(avatarDataUrl);
      if (avatarDataUrl) avatar.src = avatarDataUrl;
      else avatar.removeAttribute('src');
    }
  }

  async function syncAdminAvatarIndicator() {
    const avatar = document.querySelector('.user-profile .avatar');
    const profileLink = avatar?.closest('.user-profile');
    const adminDashboardLink = document.getElementById('adminDashboardLink');

    avatar?.classList.remove('is-admin');
    profileLink?.setAttribute('aria-label', 'প্রোফাইল খুলুন');
    if (adminDashboardLink) adminDashboardLink.hidden = true;
    try {
      await global.AgriAuth.ready;
      const isAdmin = await global.AgriAuth.dataRequest('/rest/v1/rpc/is_agricare_admin', {
        method: 'POST',
        body: {}
      });
      if (isAdmin === true) {
        avatar?.classList.add('is-admin');
        profileLink?.setAttribute('aria-label', 'প্রোফাইল খুলুন · Admin');
        if (adminDashboardLink) adminDashboardLink.hidden = false;
      }
    } catch (error) {
      console.warn('AgriCare admin avatar status could not be checked:', error.message);
    }
  }

  const HOME_MARKET_TOPICS = [
    { key: 'paddy', words: ['ধান', 'paddy', 'আমন', 'বোরো'], ids: ['boro-paddy', 'aman-fine', 'aman-med', 'aman-coarse', 'boro-fine', 'boro-med', 'boro-coarse'] },
    { key: 'potato', words: ['আলু', 'potato'], ids: ['potato-diamond'] },
    { key: 'onion', words: ['পেঁয়াজ', 'পিয়াজ', 'onion'], ids: ['onion-local', 'onion-imp'] },
    { key: 'tomato', words: ['টমেটো', 'tomato'], ids: ['tomato'] },
    { key: 'brinjal', words: ['বেগুন', 'eggplant', 'brinjal'], ids: ['brinjal'] },
    { key: 'chilli', words: ['মরিচ', 'chilli', 'chili'], ids: ['green-chilli'] },
    { key: 'lentil', words: ['ডাল', 'মসুর', 'lentil'], ids: ['masur-fine'] },
    { key: 'garlic', words: ['রসুন', 'garlic'], ids: ['garlic-local'] },
    { key: 'ginger', words: ['আদা', 'ginger'], ids: ['ginger'] },
    { key: 'flour', words: ['আটা', 'ময়দা', 'flour'], ids: ['ata-loose'] },
    { key: 'oil', words: ['তেল', 'soybean', 'সয়াবিন'], ids: ['soybean-oil'] },
    { key: 'egg', words: ['ডিম', 'egg'], ids: ['farm-egg'] },
    { key: 'chicken', words: ['মুরগি', 'chicken', 'broiler'], ids: ['broiler-chicken'] },
    { key: 'beef', words: ['গরুর মাংস', 'beef'], ids: ['beef'] }
  ];
  const HOME_MARKET_INTEREST_KEY = 'agricare_home_market_interest';

  function rememberHomeMarketInterest(query) {
    const text = String(query || '').trim().toLowerCase();
    if (!text) return;
    const topic = HOME_MARKET_TOPICS.find(item => item.words.some(word => text.includes(word)));
    if (!topic) return;
    try {
      global.localStorage.setItem(HOME_MARKET_INTEREST_KEY, topic.key);
    } catch (_) {
      // Personalization is optional when browser storage is unavailable.
    }
  }

  function getHomeMarketInterest() {
    try {
      return global.localStorage.getItem(HOME_MARKET_INTEREST_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  async function loadHomePriceHighlight() {
    const banner = document.getElementById('homePriceHighlight');
    const labelEl = document.getElementById('homePriceLabel');
    const nameEl = document.getElementById('homePriceName');
    const rangeEl = document.getElementById('homePriceRange');
    const sourceEl = document.getElementById('homePriceSource');
    if (!banner || !labelEl || !nameEl || !rangeEl || !sourceEl || !global.MarketPrices) return;
    const setUnavailable = () => {
      labelEl.textContent = 'বাজার স্পটলাইট';
      nameEl.textContent = 'আজকের বাজারদর দেখুন';
      rangeEl.textContent = 'বাজারের পণ্য ও বিজ্ঞাপন দেখতে ট্যাপ করুন';
      sourceEl.textContent = 'লাইভ দর না থাকলে রেফারেন্স তালিকা দেখুন';
      banner.href = 'market.html#wholesaleTickerWrap';
    };

    let slides = [];
    let activeIndex = 0;
    let rotationTimer = null;
    let isPaused = false;
    let listenersWired = false;

    const stopRotation = () => {
      if (!rotationTimer) return;
      global.clearInterval(rotationTimer);
      rotationTimer = null;
    };
    const startRotation = () => {
      if (rotationTimer || isPaused || slides.length < 2 || document.hidden) return;
      rotationTimer = global.setInterval(() => {
        activeIndex = (activeIndex + 1) % slides.length;
        renderSlide(activeIndex);
      }, 6500);
    };
    const renderSlide = index => {
      const slide = slides[index];
      if (!slide) return;
      const item = slide.item;
      labelEl.textContent = slide.label;
      nameEl.textContent = item.nameBn;
      rangeEl.textContent = `৳ ${Number(item.rMin).toLocaleString('bn-BD')}–${Number(item.rMax).toLocaleString('bn-BD')} / ${item.unit}`;
      sourceEl.textContent = slide.source;
      banner.href = `market.html?price=${encodeURIComponent(item.id)}#wholesaleTickerWrap`;
      banner.setAttribute('aria-label', `${item.nameBn} বাজারদর দেখুন`);
      banner.dataset.spotlightIndex = String(index);
    };

    const renderSpotlights = market => {
      const items = (market.items || []).filter(item => Number(item.rMin) > 0 && Number(item.rMax) > 0);
      if (!items.length) {
        if (!slides.length) setUnavailable();
        return;
      }

      const nextSlides = [];
      const addedIds = new Set();
      const addTopicSlide = (topicKey, label, source) => {
        const topic = HOME_MARKET_TOPICS.find(entry => entry.key === topicKey);
        if (!topic) return;
        const topicItems = topic.ids.map(id => items.find(item => item.id === id)).filter(Boolean);
        const priceItem = topicItems.find(item => item.liveDam) || topicItems[0];
        if (!priceItem || addedIds.has(priceItem.id)) return;
        addedIds.add(priceItem.id);
        const freshness = market.sourceLabel || 'DAM লাইভ';
        nextSlides.push({ item: priceItem, label, source: `${source} · ${freshness}` });
      };

      const priorInterest = getHomeMarketInterest();
      if (priorInterest) addTopicSlide(priorInterest, 'আপনার আগ্রহ অনুযায়ী', 'আপনার সাম্প্রতিক অনুসন্ধান থেকে');

      const profile = global.Storage.getProfile();
      (profile.primaryCrops || []).forEach(crop => {
        const text = String(crop).toLowerCase();
        const topic = HOME_MARKET_TOPICS.find(entry => entry.words.some(word => text.includes(word)));
        if (topic) addTopicSlide(topic.key, 'আপনার ফসলের বাজারদর', 'প্রোফাইলে বাছাই করা ফসল');
      });

      items.filter(item => item.liveDam && item.trend === 'up').slice(0, 3).forEach(item => {
        if (addedIds.has(item.id)) return;
        addedIds.add(item.id);
        nextSlides.push({ item, label: 'DAM লাইভ · ঊর্ধ্বমুখী', source: market.sourceLabel || 'কৃষি বিপণন অধিদপ্তর (DAM)' });
      });

      items.forEach(item => {
        if (addedIds.has(item.id)) return;
        addedIds.add(item.id);
        nextSlides.push({ item, label: 'আজকের বাজার স্পটলাইট', source: market.sourceLabel || 'DAM লাইভ' });
      });

      stopRotation();
      slides = nextSlides;
      activeIndex = 0;
      renderSlide(activeIndex);
      if (!listenersWired) {
        banner.addEventListener('mouseenter', () => { isPaused = true; stopRotation(); });
        banner.addEventListener('mouseleave', () => { isPaused = false; startRotation(); });
        banner.addEventListener('focus', () => { isPaused = true; stopRotation(); });
        banner.addEventListener('blur', () => { isPaused = false; startRotation(); });
        document.addEventListener('visibilitychange', () => document.hidden ? stopRotation() : startRotation());
        listenersWired = true;
      }
      startRotation();
    };

    global.MarketPrices.loadMarketPrices()
      .then(renderSpotlights)
      .catch(() => { if (!slides.length) setUnavailable(); });
  }

  function highlightBottomNav(activeNavKey) {
    document.querySelectorAll('.bottom-nav .nav-item').forEach(item => {
      const isMatch = item.dataset.nav === activeNavKey;
      item.classList.toggle('active', isMatch);
      if (isMatch) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
  }

  function showConsentModalIfNeeded() {
    if (global.Storage.getConsent()) return;
    const { el } = global.Security;

    const backdrop = el('div', {
      id: 'consentModalBackdrop',
      className: 'modal-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'consentModalTitle'
    });

    const card = el('div', { className: 'modal-card' }, [
      el('div', { style: 'display:flex;align-items:center;gap:10px;margin-bottom:10px;' }, [
        el('span', { className: 'tag', text: '🔒 গোপনীয়তা ও সম্মতি' }),
        el('span', { className: 'tag info', text: 'Privacy Consent' })
      ]),
      el('h3', { id: 'consentModalTitle', style: 'font-size:17px;font-weight:800;color:var(--green-dark);margin-bottom:8px;', text: 'AgriCare-এ স্বাগতম · তথ্য ব্যবহারের সম্মতি' }),
      el('p', { style: 'font-size:13px;line-height:1.6;color:var(--ink-secondary);margin-bottom:10px;', text: '• AgriCare AI চালু করলে স্ক্যানের ছবি ও পাঠানো প্রশ্ন Google-এর AI সার্ভারে বিশ্লেষণের জন্য যায়। GPS শুধু কাছাকাছি সরকারি কৃষি অফিস খুঁজতে ব্যবহার হয়; Google-এ পাঠানো হয় না।' }),
      el('p', { style: 'font-size:13px;line-height:1.6;color:var(--ink-secondary);margin-bottom:10px;', text: '• প্রতিটি আপলোড করা ছবি থেকে EXIF ক্যামেরা তথ্য ও জিপিএস (GPS) স্থানাঙ্ক স্বয়ংক্রিয়ভাবে মুছে ফেলা হয়।' }),
      el('p', { style: 'font-size:12.5px;line-height:1.55;color:var(--muted);margin-bottom:14px;padding:10px;background:#f8fafc;border-radius:10px;border:1px solid #e2e8f0;', text: 'Privacy Notice: With your consent, AgriCare sends AI questions, chat context, and scan images through its shared AI service to Google for processing. GPS is used only for nearby DAE office lookup. Image EXIF/GPS tags are stripped locally. Manage AI consent and app data from Settings.' }),
      el('button', {
        type: 'button',
        className: 'primary-btn',
        text: 'বুঝেছি ও সম্মত আছি (Agree & Continue)',
        onClick: () => {
          global.Storage.saveConsent();
          backdrop.remove();
          toast('গোপনীয়তা সম্মতি সংরক্ষিত হয়েছে', 'success');
        }
      })
    ]);

    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
  }

  function wireTopPills() {
    const sunBtn = document.getElementById('sunlightBtn');
    if (sunBtn) {
      sunBtn.addEventListener('click', () => {
        const next = !global.Storage.getSunlightMode();
        global.Storage.setSunlightMode(next);
        applySunlightMode();
        toast(next ? 'রোদ মোড (High Contrast) চালু হয়েছে' : 'সাধারণ মোড চালু হয়েছে');
      });
    }
  }

  function initAppShell({ activeNav = 'home' } = {}) {
    applySunlightMode();
    applyLanguage();
    syncProfileHeader();
    highlightBottomNav(activeNav);
    wireTopPills();
    updateHomeDates();
    showConsentModalIfNeeded();
  }

  global.AppShell = {
    BANGLA_MONTHS,
    toast,
    rememberHomeMarketInterest,
    getBanglaMonthLengths,
    getBanglaDateParts,
    banglaDateToGregorian,
    updateHomeDates,
    applyLanguage,
    applySunlightMode,
    syncProfileHeader,
    showConsentModalIfNeeded,
    highlightBottomNav,
    initAppShell
  };

  document.addEventListener('DOMContentLoaded', () => {
    const startPage = () => {
      const page = document.body.dataset.page || 'home';
      const navMap = {
        home: 'home',
        voice: 'voice',
        diagnose: 'diagnose',
        market: 'market',
        'market-listing': 'market',
        profile: 'profile',
        'market-notifications': 'market',
        settings: 'profile',
        verifier: 'home',
        calendar: 'home',
        'weather-flood': 'home',
        expenses: 'home',
        loans: 'home',
        'offices-helpline': 'home'
      };
      installAndroidBackNavigation();
      initAppShell({ activeNav: navMap[page] || 'home' });
      setupMarketNotificationCenter();

      if (page === 'home') {
        syncAdminAvatarIndicator();
        global.HomeAds?.load();
        global.WeatherModule?.loadHomeWeather();
        global.NewsModule?.initHomeNews();
        document.addEventListener('agricare:connectivity-change', () => {
          global.WeatherModule?.loadHomeWeather();
          global.NewsModule?.loadNews({ forceRefresh: false });
        });
      } else if (page === 'diagnose') {
        global.DiagnosePage?.initDiagnosePage();
      } else if (page === 'voice') {
        global.VoiceModule?.initVoicePage();
      } else if (page === 'market') {
        global.MarketPage?.initMarketPage();
      } else if (page === 'market-listing') {
        global.MarketPage?.initMarketListingPage();
      } else if (page === 'verifier') {
        global.ToolsPage?.initVerifierPage();
      } else if (page === 'calendar') {
        global.ToolsPage?.initCalendarPage();
      } else if (page === 'weather-flood') {
        global.ToolsPage?.initWeatherFloodPage();
      } else if (page === 'expenses') {
        global.FinancePage?.initExpensesPage();
      } else if (page === 'loans') {
        global.FinancePage?.initLoansPage();
      } else if (page === 'offices-helpline') {
        global.DirectoryPage?.initDirectoryPage();
      } else if (page === 'profile') {
        global.DirectoryPage?.initProfilePage();
      } else if (page === 'market-notifications') {
        global.MarketNotifications?.init();
      } else if (page === 'settings') {
        global.SettingsPage?.initSettingsPage();
      }
    };

    if (global.AgriAuth?.ready) {
      global.AgriAuth.ready.then(isAuthorized => {
        if (isAuthorized) startPage();
      });
    } else {
      startPage();
    }
  });
})(window);

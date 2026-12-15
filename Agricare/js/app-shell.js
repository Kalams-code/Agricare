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
    const langBtn = document.getElementById('langBtn');
    if (langBtn) langBtn.textContent = lang === 'bn' ? 'EN' : 'বাংলা';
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

  function applyOnlineStatus() {
    const online = global.Storage.isAppOnline();
    const sim = global.Storage.getOfflineSim();
    const pill = document.getElementById('onlineStatusPill');
    if (!pill) return;
    pill.classList.toggle('is-offline', !online);
    const textNode = pill.querySelector('.status-text');
    if (textNode) {
      textNode.textContent = online ? 'অনলাইন' : (sim ? 'অফলাইন (সিম)' : 'অফলাইন');
    }
  }

  function syncProfileHeader() {
    const profile = global.Storage.getProfile();
    const nameEl = document.getElementById('displayName');
    const distEl = document.getElementById('displayDistrict');
    if (nameEl) nameEl.textContent = profile.name || 'কৃষক ভাই';
    if (distEl) distEl.textContent = `${profile.district || 'সিলেট'}, বাংলাদেশ`;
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
      el('p', { style: 'font-size:13px;line-height:1.6;color:var(--ink-secondary);margin-bottom:10px;', text: '• আপনার তোলা পাতার ছবি এবং ঐচ্ছিক অবস্থান (GPS) শুধুমাত্র ফসলের রোগ শনাক্তকরণ ও কাছাকাছি সরকারি কৃষি অফিস খোঁজার জন্য ব্যবহৃত হয়।' }),
      el('p', { style: 'font-size:13px;line-height:1.6;color:var(--ink-secondary);margin-bottom:10px;', text: '• প্রতিটি আপলোড করা ছবি থেকে EXIF ক্যামেরা তথ্য ও জিপিএস (GPS) স্থানাঙ্ক স্বয়ংক্রিয়ভাবে মুছে ফেলা হয়।' }),
      el('p', { style: 'font-size:12.5px;line-height:1.55;color:var(--muted);margin-bottom:14px;padding:10px;background:#f8fafc;border-radius:10px;border:1px solid #e2e8f0;', text: 'Privacy Notice: Leaf photos and optional GPS coordinates are used strictly for crop diagnosis and nearby DAE office lookup. EXIF/GPS tags are stripped locally via HTML5 Canvas. You can wipe all local data anytime from Profile.' }),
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
    const langBtn = document.getElementById('langBtn');
    if (langBtn) {
      langBtn.addEventListener('click', () => {
        const next = global.Storage.getLang() === 'bn' ? 'en' : 'bn';
        global.Storage.setLang(next);
        applyLanguage();
        toast(next === 'bn' ? 'ভাষা: বাংলা' : 'Language: English');
      });
    }

    const sunBtn = document.getElementById('sunlightBtn');
    if (sunBtn) {
      sunBtn.addEventListener('click', () => {
        const next = !global.Storage.getSunlightMode();
        global.Storage.setSunlightMode(next);
        applySunlightMode();
        toast(next ? 'রোদ মোড (High Contrast) চালু হয়েছে' : 'সাধারণ মোড চালু হয়েছে');
      });
    }

    const onlinePill = document.getElementById('onlineStatusPill');
    if (onlinePill) {
      onlinePill.addEventListener('click', () => {
        const nextSim = !global.Storage.getOfflineSim();
        global.Storage.setOfflineSim(nextSim);
        applyOnlineStatus();
        toast(nextSim ? 'অফলাইন সিমুলেশন মোড চালু (Offline Queue পরীক্ষামূলক)' : 'অনলাইন মোড পুনরায় চালু হয়েছে', nextSim ? '' : 'success');
        document.dispatchEvent(new CustomEvent('agricare:connectivity-change'));
      });
    }

    global.addEventListener('online', applyOnlineStatus);
    global.addEventListener('offline', applyOnlineStatus);
  }

  function initAppShell({ activeNav = 'home' } = {}) {
    applySunlightMode();
    applyLanguage();
    applyOnlineStatus();
    syncProfileHeader();
    highlightBottomNav(activeNav);
    wireTopPills();
    updateHomeDates();
    showConsentModalIfNeeded();
  }

  global.AppShell = {
    BANGLA_MONTHS,
    toast,
    getBanglaMonthLengths,
    getBanglaDateParts,
    banglaDateToGregorian,
    updateHomeDates,
    applyLanguage,
    applySunlightMode,
    applyOnlineStatus,
    syncProfileHeader,
    highlightBottomNav,
    initAppShell
  };

  document.addEventListener('DOMContentLoaded', () => {
    const page = document.body.dataset.page || 'home';
    const navMap = {
      home: 'home',
      voice: 'voice',
      diagnose: 'diagnose',
      market: 'market',
      profile: 'profile',
      verifier: 'home',
      calendar: 'home',
      'weather-flood': 'home',
      expenses: 'home',
      loans: 'home',
      'offices-helpline': 'home'
    };
    initAppShell({ activeNav: navMap[page] || 'home' });

    if (page === 'home') {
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
    }
  });
})(window);

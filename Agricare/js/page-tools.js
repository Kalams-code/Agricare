/* ==========================================================================
   AgriCare — Pesticide Verifier, Planting/Rotation & Weather/Flood Command
   ========================================================================== */
(function (global) {
  'use strict';

  /* ========================================================================
     1. PESTICIDE DAE AP-NUMBER VERIFIER (verifier.html)
     ======================================================================== */
  function initVerifierPage() {
    const input = document.getElementById('apSearchInput');
    const btn = document.getElementById('apVerifyBtn');
    const chipsWrap = document.getElementById('apQuickChips');
    const resultWrap = document.getElementById('apVerifyResult');
    if (!input || !resultWrap) return;

    const { el, clearNode } = global.Security;
    const quickNumbers = ['AP-1042', 'AP-2088', 'AP-3115', 'AP-4020', 'AP-5091', 'AP-9999'];

    function verifyAp(codeRaw) {
      const clean = String(codeRaw || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
      if (!clean) {
        global.AppShell?.toast('অনুগ্রহ করে AP-নম্বর লিখুন (যেমন: AP-1042)', 'error');
        return;
      }
      input.value = clean;
      const found = (global.AgriData.DAE_PESTICIDES || []).find(p => p.ap.toUpperCase() === clean);

      clearNode(resultWrap);
      if (found && found.status === 'authentic') {
        resultWrap.className = 'alert success';
        resultWrap.appendChild(el('i', { className: 'fa-solid fa-circle-check', 'aria-hidden': 'true' }));
        resultWrap.appendChild(el('div', { className: 'alert-body' }, [
          el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;' }, [
            el('strong', { style: 'font-size:15px;', text: `বৈধ DAE নিবন্ধিত পণ্য (${found.ap})` }),
            el('span', { className: 'tag', text: 'Authentic' })
          ]),
          el('div', { style: 'margin-bottom:4px;' }, [el('strong', { text: 'জেনেরিক উপাদান: ' }), document.createTextNode(found.generic)]),
          el('div', { style: 'margin-bottom:4px;' }, [el('strong', { text: 'প্রচলিত নাম: ' }), document.createTextNode(found.brand)]),
          el('div', { style: 'margin-bottom:4px;' }, [el('strong', { text: 'লক্ষ্য ফসল ও বালাই: ' }), document.createTextNode(found.target)]),
          el('div', { style: 'margin-bottom:4px;' }, [el('strong', { text: 'WHO বিষাক্ততা শ্রেণি: ' }), document.createTextNode(found.whoClass)]),
          el('div', { style: 'margin-bottom:6px;' }, [el('strong', { text: 'নিরাপদ বিরতি (PHI): ' }), document.createTextNode(`স্প্রে করার ${found.phi.toLocaleString('bn-BD')} দিন পর ফসল তুলুন`)]),
          el('small', { className: 'muted', text: found.note })
        ]));
      } else {
        const isBanned = found && found.status === 'banned';
        resultWrap.className = 'alert danger';
        resultWrap.appendChild(el('i', { className: 'fa-solid fa-triangle-exclamation', 'aria-hidden': 'true' }));
        resultWrap.appendChild(el('div', { className: 'alert-body' }, [
          el('strong', { style: 'font-size:15px;display:block;margin-bottom:6px;', text: isBanned ? `নিষিদ্ধ / ভেজাল সতর্কতা (${clean})` : `অনিবন্ধিত বা সন্দেহজনক নম্বর (${clean})` }),
          el('p', { style: 'margin-bottom:8px;', text: isBanned ? `${found.generic} — ${found.note} এই বালাইনাশক জমিতে প্রয়োগ করবেন না।` : 'DAE অনুমোদিত তালিকায় এই নিবন্ধন নম্বরটি পাওয়া যায়নি। এটি ভেজাল বা অবৈধ হতে পারে—জমিতে ব্যবহার করবেন না।' }),
          el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
            el('a', { className: 'secondary-btn', href: 'tel:16123' }, [el('i', { className: 'fa-solid fa-phone', 'aria-hidden': 'true' }), ' ১৬১২৩ নম্বরে অভিযোগ করুন']),
            el('a', { className: 'secondary-btn', href: 'offices-helpline.html#offices' }, [el('i', { className: 'fa-solid fa-building-columns', 'aria-hidden': 'true' }), ' স্থানীয় কৃষি অফিস'])
          ])
        ]));
      }
      resultWrap.hidden = false;
    }

    if (chipsWrap) {
      clearNode(chipsWrap);
      quickNumbers.forEach(num => {
        const isFake = num === 'AP-9999';
        chipsWrap.appendChild(el('button', {
          type: 'button',
          className: 'cat-chip',
          style: isFake ? 'border-color:#fecaca;background:#fef2f2;color:#b91c1c;' : '',
          text: isFake ? `${num} (ভেজাল টেস্ট)` : num,
          onClick: () => verifyAp(num)
        }));
      });
    }

    if (btn) btn.addEventListener('click', () => verifyAp(input.value));
    input.addEventListener('keypress', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        verifyAp(input.value);
      }
    });
  }

  /* ========================================================================
     2. PLANTING CALENDAR, CROP ROTATION & INTERACTIVE CALENDARS (calendar.html)
     ======================================================================== */
  function initCalendarPage() {
    const tabBtns = document.querySelectorAll('[data-cal-tab]');
    const panels = {
      planting: document.getElementById('calPlantingTab'),
      rotation: document.getElementById('calRotationTab'),
      calendars: document.getElementById('calInteractiveTab')
    };

    let calSubType = 'bn';
    const calState = { bnYear: 1433, bnMonth: 0, enYear: 2026, enMonth: 11 };

    function activateTab(tabKey) {
      tabBtns.forEach(b => b.classList.toggle('active', b.dataset.calTab === tabKey));
      Object.entries(panels).forEach(([k, p]) => {
        if (p) p.hidden = k !== tabKey;
      });
      if (tabKey === 'calendars') renderInteractiveCalendar();
    }

    tabBtns.forEach(b => b.addEventListener('click', () => activateTab(b.dataset.calTab)));

    const plantBtn = document.getElementById('plantAdviceBtn');
    const plantResult = document.getElementById('plantResult');
    if (plantBtn && plantResult) {
      plantBtn.addEventListener('click', () => {
        const crop = document.getElementById('crop').value;
        const dist = document.getElementById('district').value;
        const land = document.getElementById('land').value;
        const tip = global.AgriData.PLANT_TIPS[crop] || global.AgriData.PLANT_TIPS['বোরো ধান'];
        const { el, clearNode } = global.Security;
        clearNode(plantResult);
        plantResult.appendChild(el('h4', { style: 'margin-bottom:6px;color:var(--green-dark);', text: `${crop} · ${dist} (${land})` }));
        plantResult.appendChild(el('p', { style: 'margin-bottom:6px;' }, [el('strong', { text: 'সেরা বপন ও রোপণ সময়: ' }), document.createTextNode(tip.best)]));
        plantResult.appendChild(el('p', { style: 'margin-bottom:6px;' }, [el('strong', { text: 'উপযোগী BRRI/BARI জাত: ' }), document.createTextNode(tip.varieties)]));
        plantResult.appendChild(el('p', { style: 'margin-bottom:6px;' }, [el('strong', { text: 'মাঠ পরামর্শ: ' }), document.createTextNode(tip.note)]));
        plantResult.classList.add('show');
      });
    }

    const rotBtn = document.getElementById('rotationAdviceBtn');
    const rotResult = document.getElementById('rotationResult');
    if (rotBtn && rotResult) {
      rotBtn.addEventListener('click', () => {
        const harvested = document.getElementById('rotCrop').value;
        const soil = document.getElementById('rotSoil').value;
        const plan = global.AgriData.CROP_ROTATION_PLANS[harvested] || global.AgriData.CROP_ROTATION_PLANS['বোরো ধান'];
        const { el, clearNode } = global.Security;
        clearNode(rotResult);

        rotResult.appendChild(el('div', { className: 'alert success', style: 'margin-bottom:10px;' }, [
          el('i', { className: 'fa-solid fa-recycle', 'aria-hidden': 'true' }),
          el('div', { text: `${harvested} কাটার পর (${soil} মাটি) ৩-মৌসুমের ফসল পর্যায় পরিকল্পনা — পরবর্তী ধানে ২৫–৩০% ইউরিয়া সাশ্রয় ও রোগচক্র ধ্বংস:` })
        ]));

        const timeline = el('div', { className: 'rotation-timeline' });
        plan.seasons.forEach(s => {
          timeline.appendChild(el('div', { className: 'rotation-season-card' }, [
            el('span', { className: 'tag', text: s.season }),
            el('strong', { style: 'display:block;margin:6px 0 4px;font-size:14px;color:var(--green-dark);', text: s.crop }),
            el('p', { style: 'font-size:12.5px;color:var(--ink-secondary);line-height:1.5;', text: s.benefit })
          ]));
        });
        rotResult.appendChild(timeline);
        rotResult.hidden = false;
      });
    }

    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now);
    const dp = Object.fromEntries(parts.map(p => [p.type, Number(p.value)]));
    const bnToday = global.AppShell.getBanglaDateParts(dp.year, dp.month, dp.day);
    calState.bnYear = bnToday.year;
    calState.bnMonth = bnToday.month;
    calState.enYear = dp.year;
    calState.enMonth = dp.month - 1;

    const calToggleBn = document.getElementById('calSwitchBn');
    const calToggleEn = document.getElementById('calSwitchEn');
    const calPrev = document.getElementById('calPrevBtn');
    const calNext = document.getElementById('calNextBtn');

    function renderInteractiveCalendar() {
      const grid = document.getElementById('interactiveCalendarGrid');
      const heading = document.getElementById('interactiveCalendarMonth');
      if (!grid || !heading) return;

      if (calToggleBn) calToggleBn.classList.toggle('active', calSubType === 'bn');
      if (calToggleEn) calToggleEn.classList.toggle('active', calSubType === 'en');

      const bangla = calSubType === 'bn';
      const { el, clearNode } = global.Security;
      clearNode(grid);

      let year, monthIndex, firstDate, daysInMonth, weekdays;
      if (bangla) {
        year = calState.bnYear;
        monthIndex = calState.bnMonth;
        daysInMonth = global.AppShell.getBanglaMonthLengths(year + 593)[monthIndex];
        firstDate = global.AppShell.banglaDateToGregorian(year, monthIndex, 1);
        const bnDigits = v => Number(v).toLocaleString('bn-BD', { useGrouping: false });
        heading.textContent = `${global.AppShell.BANGLA_MONTHS[monthIndex]} ${bnDigits(year)} বঙ্গাব্দ`;
        weekdays = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
      } else {
        year = calState.enYear;
        monthIndex = calState.enMonth;
        firstDate = new Date(Date.UTC(year, monthIndex, 1));
        daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
        heading.textContent = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(firstDate);
        weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      }

      weekdays.forEach(w => grid.appendChild(el('span', { className: 'calendar-weekday', text: w })));
      for (let b = 0; b < firstDate.getUTCDay(); b++) {
        grid.appendChild(el('span', { className: 'calendar-day', 'aria-hidden': 'true' }));
      }

      for (let day = 1; day <= daysInMonth; day++) {
        const d = bangla
          ? global.AppShell.banglaDateToGregorian(year, monthIndex, day)
          : new Date(Date.UTC(year, monthIndex, day));
        const isToday = d.getUTCFullYear() === dp.year && (d.getUTCMonth() + 1) === dp.month && d.getUTCDate() === dp.day;
        const label = bangla ? day.toLocaleString('bn-BD', { useGrouping: false }) : String(day);
        const sub = bangla ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d) : '';
        grid.appendChild(el('span', { className: `calendar-day${isToday ? ' today' : ''}` }, [
          label,
          sub ? el('small', { text: sub }) : null
        ]));
      }
    }

    if (calToggleBn) calToggleBn.addEventListener('click', () => { calSubType = 'bn'; renderInteractiveCalendar(); });
    if (calToggleEn) calToggleEn.addEventListener('click', () => { calSubType = 'en'; renderInteractiveCalendar(); });
    if (calPrev) {
      calPrev.addEventListener('click', () => {
        if (calSubType === 'bn') {
          calState.bnMonth--;
          if (calState.bnMonth < 0) { calState.bnMonth = 11; calState.bnYear--; }
        } else {
          const d = new Date(Date.UTC(calState.enYear, calState.enMonth - 1, 1));
          calState.enYear = d.getUTCFullYear();
          calState.enMonth = d.getUTCMonth();
        }
        renderInteractiveCalendar();
      });
    }
    if (calNext) {
      calNext.addEventListener('click', () => {
        if (calSubType === 'bn') {
          calState.bnMonth++;
          if (calState.bnMonth > 11) { calState.bnMonth = 0; calState.bnYear++; }
        } else {
          const d = new Date(Date.UTC(calState.enYear, calState.enMonth + 1, 1));
          calState.enYear = d.getUTCFullYear();
          calState.enMonth = d.getUTCMonth();
        }
        renderInteractiveCalendar();
      });
    }

    const hash = global.location.hash;
    if (hash === '#bangla') {
      calSubType = 'bn';
      activateTab('calendars');
    } else if (hash === '#english') {
      calSubType = 'en';
      activateTab('calendars');
    } else if (hash === '#rotation') {
      activateTab('rotation');
    } else {
      activateTab('planting');
    }
  }

  /* ========================================================================
     3. WEATHER & FLOOD COMMAND CENTER (weather-flood.html)
     ======================================================================== */
  function initWeatherFloodPage() {
    const tabBtns = document.querySelectorAll('[data-wf-tab]');
    const forecastPanel = document.getElementById('wfForecastTab');
    const floodPanel = document.getElementById('wfFloodTab');

    let riskMap = null;
    let riskMarker = null;
    let riskWatchId = null;
    let selectedLoc = null;
    let lastRain3Day = 0;
    let lastFloodRisk = 'safe';
    let leafletPromise = null;

    function loadLeaflet() {
      if (global.L) return Promise.resolve();
      if (leafletPromise) return leafletPromise;
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(css);

      leafletPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
        s.onload = resolve;
        s.onerror = () => reject(new Error('Leaflet failed'));
        document.head.appendChild(s);
      });
      return leafletPromise;
    }

    function formatBanglaHour(isoStr) {
      const date = new Date(isoStr);
      if (Number.isNaN(date.getTime())) return '';
      const h = date.getHours();
      const period = h < 6 ? 'ভোর' : h < 12 ? 'সকাল' : h < 16 ? 'দুপুর' : h < 19 ? 'বিকাল' : 'রাত';
      const hr12 = (h % 12) || 12;
      return `${period} ${hr12.toLocaleString('bn-BD')}টা`;
    }

    function getDayTip(rainProb, maxTemp) {
      if (rainProb >= 60) return 'পানি নিষ্কাশন ও স্প্রে বিরতি';
      if (maxTemp >= 35) return 'বিকেলে হালকা সেচ দিন';
      return 'মাঠ ও ফসল পরিচর্যা অনুকূল';
    }

    async function renderForecastCommandTab() {
      const district = global.Storage.getProfile().district || 'সিলেট';
      const heroBanner = document.getElementById('weatherHeroBanner');
      const heroTemp = document.getElementById('weatherCurrentTemperature');
      const heroFeels = document.getElementById('weatherFeelsLike');
      const heroCond = document.getElementById('weatherCurrentCondition');
      const heroIcon = document.getElementById('weatherHeroIcon');
      const heroTime = document.getElementById('weatherHeroUpdated');
      const statHum = document.getElementById('statHumidity');
      const statWind = document.getElementById('statWind');
      const statRain = document.getElementById('statRainProb');
      const statMinMax = document.getElementById('statMinMax');
      const speakHeroBtn = document.getElementById('weatherHeroSpeakBtn');
      const sprayCard = document.getElementById('sprayWindowCard');
      const hourlyStrip = document.getElementById('hourlyForecastStrip');
      const listEl = document.getElementById('weatherForecastList');
      const locHeader = document.getElementById('weatherPageLocation');

      if (locHeader) locHeader.textContent = `${district}, বাংলাদেশ`;
      const { el, clearNode } = global.Security;

      try {
        const { data } = await global.WeatherModule.fetchDistrictWeather(district);
        const cur = data.current || {};
        const daily = data.daily || {};
        const hourly = data.hourly || {};
        const desc = global.WeatherModule.weatherDescription(cur.weather_code);
        const alertObj = global.WeatherModule.evaluateWeatherAlert(data, district);

        if (heroBanner) heroBanner.className = `weather-hero ${desc.theme}`;
        if (heroTemp) heroTemp.textContent = `${Math.round(cur.temperature_2m).toLocaleString('bn-BD')}°C`;
        if (heroFeels) heroFeels.textContent = `অনুভূত: ${Math.round(cur.apparent_temperature ?? cur.temperature_2m).toLocaleString('bn-BD')}°C`;
        if (heroCond) heroCond.textContent = desc.text;
        if (heroIcon) heroIcon.className = `fa-solid ${desc.icon}`;
        if (heroTime) heroTime.textContent = `${district} · হালনাগাদ ${new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })}`;

        const todayHigh = Math.round(daily.temperature_2m_max?.[0] ?? cur.temperature_2m);
        const todayLow = Math.round(daily.temperature_2m_min?.[0] ?? cur.temperature_2m);
        const todayRain = Math.round(daily.precipitation_probability_max?.[0] ?? 0);

        if (statHum) statHum.textContent = `${Math.round(cur.relative_humidity_2m ?? 0).toLocaleString('bn-BD')}%`;
        if (statWind) statWind.textContent = `${Math.round(cur.wind_speed_10m ?? 0).toLocaleString('bn-BD')} কিমি/ঘ.`;
        if (statRain) statRain.textContent = `${todayRain.toLocaleString('bn-BD')}%`;
        if (statMinMax) statMinMax.textContent = `${todayHigh.toLocaleString('bn-BD')}° / ${todayLow.toLocaleString('bn-BD')}°`;

        if (speakHeroBtn) {
          speakHeroBtn.onclick = () => global.VoiceModule?.speakBengali(alertObj.speak);
        }

        // Spray Suitability Card
        if (sprayCard) {
          const spray = global.WeatherModule.evaluateSprayWindow(hourly);
          clearNode(sprayCard);
          sprayCard.className = `alert ${spray.level}`;
          sprayCard.appendChild(el('i', { className: `fa-solid ${spray.icon}`, 'aria-hidden': 'true' }));
          sprayCard.appendChild(el('div', { className: 'alert-body' }, [
            el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;' }, [
              el('strong', { text: 'কীটনাশক স্প্রে করার উপযুক্ততা (আগামী ৬ ঘণ্টা)' }),
              el('span', { className: `tag ${spray.level === 'danger' ? 'danger' : spray.level === 'warning' ? 'warning' : ''}`, text: spray.badge })
            ]),
            el('p', { text: spray.text })
          ]));
        }

        // 24-Hour 3-Hour Swipe Strip
        if (hourlyStrip && Array.isArray(hourly.time)) {
          clearNode(hourlyStrip);
          for (let i = 0; i < Math.min(24, hourly.time.length); i += 3) {
            const hDesc = global.WeatherModule.weatherDescription(hourly.weather_code?.[i]);
            hourlyStrip.appendChild(el('div', { className: 'hourly-card' }, [
              el('span', { text: formatBanglaHour(hourly.time[i]) }),
              el('i', { className: `fa-solid ${hDesc.icon}`, style: 'font-size:18px;color:var(--green);', 'aria-hidden': 'true' }),
              el('strong', { text: `${Math.round(hourly.temperature_2m[i]).toLocaleString('bn-BD')}°C` }),
              el('small', { text: `${Math.round(hourly.precipitation_probability[i] || 0).toLocaleString('bn-BD')}%` })
            ]));
          }
        }

        // 7-Day List with range bar & farming tip tag
        if (listEl && Array.isArray(daily.time)) {
          clearNode(listEl);
          daily.time.forEach((dayStr, idx) => {
            const date = new Date(`${dayStr}T12:00:00Z`);
            const dDesc = global.WeatherModule.weatherDescription(daily.weather_code[idx]);
            const weekday = idx === 0 ? 'আজ' : new Intl.DateTimeFormat('bn-BD', { weekday: 'long', timeZone: 'UTC' }).format(date);
            const dayDate = new Intl.DateTimeFormat('bn-BD', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date);
            const highNum = Math.round(daily.temperature_2m_max[idx]);
            const lowNum = Math.round(daily.temperature_2m_min[idx]);
            const rainNum = Math.round(daily.precipitation_probability_max?.[idx] ?? 0);

            listEl.appendChild(el('div', { className: 'weather-day-row', style: 'grid-template-columns:1.3fr 30px 1.2fr 60px;' }, [
              el('div', {}, [
                el('strong', { style: 'font-size:13px;display:block;', text: `${weekday} (${dayDate})` }),
                el('span', { style: 'font-size:10.5px;color:var(--green-dark);font-weight:600;', text: getDayTip(rainNum, highNum) })
              ]),
              el('i', { className: `fa-solid ${dDesc.icon}`, style: 'text-align:center;color:var(--green);font-size:18px;', 'aria-hidden': 'true' }),
              el('div', { style: 'display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;font-weight:700;' }, [
                el('span', { style: 'color:var(--muted);', text: `${lowNum.toLocaleString('bn-BD')}°` }),
                el('span', { className: 'temp-range-bar', 'aria-hidden': 'true' }),
                el('span', { text: `${highNum.toLocaleString('bn-BD')}°` })
              ]),
              el('span', { style: 'display:flex;align-items:center;justify-content:flex-end;gap:4px;color:var(--blue);font-size:11px;font-weight:700;' }, [
                el('i', { className: 'fa-solid fa-droplet', 'aria-hidden': 'true' }),
                `${rainNum.toLocaleString('bn-BD')}%`
              ])
            ]));
          });
        }
      } catch (_) {
        if (heroCond) heroCond.textContent = 'অফলাইন বা সংযোগ ব্যর্থ';
        if (listEl) {
          clearNode(listEl);
          listEl.appendChild(el('p', { className: 'muted', text: 'ইন্টারনেট সংযোগ না থাকায় পূর্বাভাস লোড করা যায়নি।' }));
        }
      }
    }

    function updateHaorMeter() {
      const slider = document.getElementById('haorMaturitySlider');
      const pctText = document.getElementById('haorMaturityPct');
      const directive = document.getElementById('haorDirectiveBox');
      const panicleStop1 = document.getElementById('panicleStop1');
      const panicleStop2 = document.getElementById('panicleStop2');
      if (!slider || !pctText || !directive) return;

      const pct = Number(slider.value);
      pctText.textContent = `${pct.toLocaleString('bn-BD')}% পাকা`;

      const ratio = (pct - 40) / 60;
      const r = Math.round(22 + ratio * (234 - 22));
      const g = Math.round(163 + ratio * (179 - 163));
      const b = Math.round(74 + ratio * (8 - 74));
      if (panicleStop1) panicleStop1.setAttribute('stop-color', `rgb(${r},${g},${b})`);
      if (panicleStop2) panicleStop2.setAttribute('stop-color', pct >= 80 ? '#ca8a04' : '#15803d');

      const { el, clearNode } = global.Security;
      clearNode(directive);

      if (pct >= 80 && (lastRain3Day >= 25 || lastFloodRisk === 'danger')) {
        directive.className = 'alert danger';
        directive.appendChild(el('i', { className: 'fa-solid fa-triangle-exclamation', 'aria-hidden': 'true' }));
        directive.appendChild(el('div', {
          text: `ধান ৮০%+ পেকেছে (${pct.toLocaleString('bn-BD')}%) এবং আগামী ৩ দিনে ভারী বৃষ্টি (${lastRain3Day.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি) বা ঢলের ঝুঁকি আছে — দ্রুত কেটে উঁচু স্থানে তুলুন (BRRI/DAE নির্দেশনা)।`
        }));
      } else if (pct >= 80) {
        directive.className = 'alert success';
        directive.appendChild(el('i', { className: 'fa-solid fa-sun', 'aria-hidden': 'true' }));
        directive.appendChild(el('div', {
          text: `ধান ৮০%+ পেকেছে (${pct.toLocaleString('bn-BD')}%) এবং আগামী ৩ দিন আবহাওয়া শুষ্ক (${lastRain3Day.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি)। ভালো রোদে এখনই ধান কাটা ও মাড়াই করার সেরা সময়।`
        }));
      } else {
        directive.className = 'alert info';
        directive.appendChild(el('i', { className: 'fa-solid fa-seedling', 'aria-hidden': 'true' }));
        directive.appendChild(el('div', {
          text: `ধান বর্তমানে ${pct.toLocaleString('bn-BD')}% পেকেছে (আরও ${(80 - pct).toLocaleString('bn-BD')}% বাকি)। ${lastRain3Day >= 15 ? 'আগামী ৩ দিনে বৃষ্টির সম্ভাবনা থাকায় নিচু জমির নালা পরিষ্কার রাখুন।' : 'স্বাভাবিক পরিচর্যা ও পানি ব্যবস্থাপনা চালু রাখুন।'}`
        }));
      }
    }

    function renderFloodGauge(rain3Day, dischargeCur, dischargeMean) {
      const tSafe = document.getElementById('floodTierSafe');
      const tWarn = document.getElementById('floodTierWarn');
      const tDanger = document.getElementById('floodTierDanger');
      const summary = document.getElementById('floodGaugeSummary');
      if (!tSafe || !tWarn || !tDanger || !summary) return;

      const ratio = dischargeMean > 0 ? (dischargeCur / dischargeMean) : 1;
      let level = 'safe';
      if (rain3Day >= 50 || ratio >= 1.8) level = 'danger';
      else if (rain3Day >= 20 || ratio >= 1.3) level = 'warn';

      lastFloodRisk = level === 'danger' ? 'danger' : level === 'warn' ? 'warning' : 'safe';

      tSafe.classList.toggle('active', level === 'safe');
      tWarn.classList.toggle('active', level === 'warn');
      tDanger.classList.toggle('active', level === 'danger');

      const riverStr = Number.isFinite(dischargeCur)
        ? `নদীর প্রবাহ: ${dischargeCur.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} m³/s (গড় ${dischargeMean.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} m³/s)`
        : 'নদীর প্রবাহ ডেটা অনুপলব্ধ';

      summary.textContent = `${riverStr} · আগামী ৩ দিনের বৃষ্টি: ${rain3Day.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি`;
    }

    async function loadFloodCommandData() {
      if (!selectedLoc) return;
      const status = document.getElementById('riskWeatherStatus');
      const details = document.getElementById('riskWeatherDetails');
      if (!status || !details) return;

      status.textContent = `${selectedLoc.name} এলাকার বৃষ্টি ও নদীর প্রবাহ ডেটা লোড হচ্ছে…`;
      details.hidden = true;

      try {
        const rainParams = new URLSearchParams({
          latitude: String(selectedLoc.latitude),
          longitude: String(selectedLoc.longitude),
          current: 'temperature_2m,weather_code',
          daily: 'precipitation_sum,precipitation_probability_max',
          forecast_days: '3',
          timezone: 'Asia/Dhaka'
        });

        const [weatherRes, floodRes] = await Promise.allSettled([
          fetch(`https://api.open-meteo.com/v1/forecast?${rainParams}`).then(r => r.json()),
          global.WeatherModule.fetchFloodDischarge(selectedLoc.latitude, selectedLoc.longitude)
        ]);

        if (weatherRes.status !== 'fulfilled' || !weatherRes.value?.current) {
          throw new Error('Forecast failed');
        }

        const data = weatherRes.value;
        const rainTotal = (data.daily?.precipitation_sum || []).reduce((s, v) => s + (Number(v) || 0), 0);
        lastRain3Day = rainTotal;
        const rainChance = Math.max(...(data.daily?.precipitation_probability_max || [0]).map(Number));

        let curDischarge = NaN;
        let meanDischarge = NaN;
        if (floodRes.status === 'fulfilled' && floodRes.value?.daily) {
          const d = floodRes.value.daily;
          curDischarge = Number(d.river_discharge_max?.[0] ?? d.river_discharge?.[0]);
          meanDischarge = Number(d.river_discharge_mean?.[0] ?? curDischarge);
        }

        document.getElementById('riskTemperature').textContent = `${Math.round(data.current.temperature_2m).toLocaleString('bn-BD')}°C`;
        document.getElementById('riskCondition').textContent = global.WeatherModule.weatherDescription(data.current.weather_code).text;
        document.getElementById('riskRainfall').textContent = `${rainTotal.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি`;
        document.getElementById('riskRainChance').textContent = `${rainChance.toLocaleString('bn-BD')}%`;

        renderFloodGauge(rainTotal, curDischarge, meanDischarge);

        const assessment = document.getElementById('riskAssessment');
        assessment.className = `risk-assessment${lastFloodRisk === 'danger' ? ' danger' : lastFloodRisk === 'warning' ? ' warning' : ''}`;
        assessment.textContent = lastFloodRisk === 'danger'
          ? 'নদীর পানি ও বৃষ্টির চাপ বেশি — নিচু জমি ও হাওরের পাকা ফসল দ্রুত সরিয়ে নিন এবং FFWC সতর্কতা দেখুন।'
          : lastFloodRisk === 'warning'
            ? 'মাঝারি বৃষ্টি বা নদীর প্রবাহ বাড়ছে — জমির বাঁধ ও নালা পরীক্ষা করুন।'
            : 'আগামী ৩ দিনে বন্যা বা ভারী বৃষ্টির সংকেত কম; মাঠের কাজ স্বাভাবিক রাখা যাবে।';

        details.hidden = false;
        status.textContent = `${selectedLoc.name} · Open-Meteo ও GloFAS লাইভ`;
        updateHaorMeter();
      } catch (_) {
        status.textContent = 'ইন্টারনেট সংযোগ না থাকায় এই স্থানের আবহাওয়া ও নদীর প্রবাহ আনা যায়নি।';
        updateHaorMeter();
      }
    }

    async function initMap() {
      const distSel = document.getElementById('riskDistrict');
      const profileDist = global.Storage.getProfile().district || 'সিলেট';
      if (distSel && !distSel.dataset.bound) {
        distSel.value = global.AgriData.WEATHER_LOCATIONS[profileDist] ? profileDist : 'সিলেট';
        distSel.dataset.bound = '1';
      }
      const dist = distSel ? distSel.value : profileDist;
      const place = global.AgriData.WEATHER_LOCATIONS[dist] || global.AgriData.WEATHER_LOCATIONS['সিলেট'];
      if (!selectedLoc) selectedLoc = { ...place, name: `${dist}, বাংলাদেশ` };

      loadFloodCommandData();
      try {
        await loadLeaflet();
        const mapEl = document.getElementById('riskMap');
        if (!riskMap && mapEl) {
          riskMap = global.L.map(mapEl, { scrollWheelZoom: true, maxZoom: 18 }).setView([selectedLoc.latitude, selectedLoc.longitude], 12);
          global.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            maxZoom: 18,
            attribution: 'Tiles &copy; Esri'
          }).addTo(riskMap);
          riskMarker = global.L.marker([selectedLoc.latitude, selectedLoc.longitude]).addTo(riskMap).bindPopup(selectedLoc.name);
        } else if (riskMap) {
          requestAnimationFrame(() => riskMap.invalidateSize());
        }
      } catch (_) {
        const mapEl = document.getElementById('riskMap');
        if (mapEl) mapEl.textContent = 'মানচিত্র লোড করা যায়নি। জেলা নির্বাচন করে পূর্বাভাস দেখুন।';
      }
    }

    function setMapMode(mode) {
      document.querySelectorAll('[data-risk-map-mode]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.riskMapMode === mode);
      });
      const mapEl = document.getElementById('riskMap');
      const frame = document.getElementById('riskWindyFrame');
      if (mode === 'satellite') {
        if (frame) frame.hidden = true;
        if (mapEl) mapEl.hidden = false;
        requestAnimationFrame(() => riskMap?.invalidateSize());
      } else if (frame && selectedLoc) {
        if (mapEl) mapEl.hidden = true;
        const params = new URLSearchParams({
          type: 'map', location: 'coordinates', zoom: '7', overlay: 'clouds', product: 'ecmwf',
          level: 'surface', lat: String(selectedLoc.latitude), lon: String(selectedLoc.longitude), message: 'true'
        });
        frame.src = `https://embed.windy.com/embed.html?${params}`;
        frame.hidden = false;
      }
    }

    document.querySelectorAll('[data-risk-map-mode]').forEach(btn => {
      btn.addEventListener('click', () => setMapMode(btn.dataset.riskMapMode));
    });

    const distSel = document.getElementById('riskDistrict');
    if (distSel) {
      distSel.addEventListener('change', () => {
        const d = distSel.value;
        const p = global.AgriData.WEATHER_LOCATIONS[d] || global.AgriData.WEATHER_LOCATIONS['সিলেট'];
        selectedLoc = { ...p, name: `${d}, বাংলাদেশ` };
        if (riskMap && riskMarker) {
          riskMarker.setLatLng([p.latitude, p.longitude]).bindPopup(selectedLoc.name);
          riskMap.setView([p.latitude, p.longitude], 12);
        }
        loadFloodCommandData();
      });
    }

    const gpsBtn = document.getElementById('riskUseGpsBtn');
    if (gpsBtn) {
      gpsBtn.addEventListener('click', () => {
        if (!navigator.geolocation) {
          global.AppShell?.toast('ব্রাউজারে GPS সমর্থিত নয়', 'error');
          return;
        }
        global.AppShell?.toast('আপনার অবস্থান খোঁজা হচ্ছে…');
        if (riskWatchId !== null) navigator.geolocation.clearWatch(riskWatchId);
        riskWatchId = navigator.geolocation.watchPosition(
          pos => {
            const { latitude, longitude, accuracy } = pos.coords;
            selectedLoc = { latitude, longitude, name: 'আপনার বর্তমান অবস্থান' };
            if (riskMap && riskMarker) {
              riskMarker.setLatLng([latitude, longitude]).bindPopup('আপনার অবস্থান');
              riskMap.setView([latitude, longitude], 14);
            }
            const helpEl = document.getElementById('riskMapHelp');
            if (helpEl) {
              helpEl.textContent = accuracy > 1000
                ? `আনুমানিক নেটওয়ার্ক অবস্থান (±${Math.round(accuracy / 1000)} কিমি) · স্থানাঙ্ক: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
                : `GPS নির্ভুলতা: ±${Math.round(accuracy)} মিটার · স্থানাঙ্ক: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
            }
            loadFloodCommandData();
          },
          () => {
            global.AppShell?.toast('অবস্থানের অনুমতি পাওয়া যায়নি—জেলা তালিকা ব্যবহার করুন', 'error');
          },
          { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
        );
      });
    }

    const slider = document.getElementById('haorMaturitySlider');
    if (slider) slider.addEventListener('input', updateHaorMeter);
    updateHaorMeter();

    const refreshBtn = document.getElementById('weatherRefreshBtn');
    if (refreshBtn) refreshBtn.addEventListener('click', () => renderForecastCommandTab());

    function activateTab(tab) {
      tabBtns.forEach(b => b.classList.toggle('active', b.dataset.wfTab === tab));
      if (forecastPanel) forecastPanel.hidden = tab !== 'forecast';
      if (floodPanel) floodPanel.hidden = tab !== 'flood';
      if (tab === 'forecast') renderForecastCommandTab();
      if (tab === 'flood') initMap();
    }

    tabBtns.forEach(b => b.addEventListener('click', () => activateTab(b.dataset.wfTab)));
    activateTab(global.location.hash === '#flood' ? 'flood' : 'forecast');
  }

  global.ToolsPage = {
    initVerifierPage,
    initCalendarPage,
    initWeatherFloodPage
  };
})(window);

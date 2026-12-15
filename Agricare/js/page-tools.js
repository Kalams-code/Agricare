/* ==========================================================================
   AgriCare — Pesticide Verifier, Planting & Crop Rotation, Weather/Flood Map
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
            el('strong', { style: 'font-size:15px;', text: `✅ বৈধ DAE নিবন্ধিত পণ্য (${found.ap})` }),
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
          el('strong', { style: 'font-size:15px;display:block;margin-bottom:6px;', text: isBanned ? `🚫 নিষিদ্ধ / ভেজাল সতর্কতা (${clean})` : `⚠️ অনিবন্ধিত বা সন্দেহজনক নম্বর (${clean})` }),
          el('p', { style: 'margin-bottom:8px;', text: isBanned ? `${found.generic} — ${found.note} এই বালাইনাশক জমিতে প্রয়োগ করবেন না।` : 'DAE অনুমোদিত তালিকায় এই নিবন্ধন নম্বরটি পাওয়া যায়নি। এটি ভেজাল বা অবৈধ হতে পারে—জমিতে ব্যবহার করবেন না।' }),
          el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
            el('a', { className: 'secondary-btn', href: 'tel:16123', text: '📞 ১৬১২৩ নম্বরে অভিযোগ করুন' }),
            el('a', { className: 'secondary-btn', href: 'offices-helpline.html#offices', text: '🏢 স্থানীয় কৃষি অফিস' })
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
     2. PLANTING CALENDAR, CROP ROTATION & BANGLA/ENGLISH CALENDARS (calendar.html)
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

    // Planting tab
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
        plantResult.appendChild(el('h4', { style: 'margin-bottom:6px;color:var(--green-dark);', text: `🌱 ${crop} · ${dist} (${land})` }));
        plantResult.appendChild(el('p', { style: 'margin-bottom:6px;' }, [el('strong', { text: 'সেরা বপন ও রোপণ সময়: ' }), document.createTextNode(tip.best)]));
        plantResult.appendChild(el('p', { style: 'margin-bottom:6px;' }, [el('strong', { text: 'উপযোগী BRRI/BARI জাত: ' }), document.createTextNode(tip.varieties)]));
        plantResult.appendChild(el('p', { style: 'margin-bottom:6px;' }, [el('strong', { text: 'মাঠ পরামর্শ: ' }), document.createTextNode(tip.note)]));
        plantResult.classList.add('show');
      });
    }

    // Crop Rotation tab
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

    // Interactive Bangla & English calendars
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

    // Handle hash (#bangla, #english, #rotation)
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
     3. WEATHER & FLOOD MAP + HAOR HARVEST METER (weather-flood.html)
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

    function updateHaorMeter() {
      const slider = document.getElementById('haorMaturitySlider');
      const pctText = document.getElementById('haorMaturityPct');
      const directive = document.getElementById('haorDirectiveBox');
      const panicleStop1 = document.getElementById('panicleStop1');
      const panicleStop2 = document.getElementById('panicleStop2');
      if (!slider || !pctText || !directive) return;

      const pct = Number(slider.value);
      pctText.textContent = `${pct.toLocaleString('bn-BD')}% পাকা`;

      // Transition SVG rice panicle from green (#16a34a) to golden (#eab308)
      const ratio = (pct - 40) / 60;
      const r = Math.round(22 + ratio * (234 - 22));
      const g = Math.round(163 + ratio * (179 - 163));
      const b = Math.round(74 + ratio * (8 - 74));
      if (panicleStop1) panicleStop1.setAttribute('stop-color', `rgb(${r},${g},${b})`);
      if (panicleStop2) panicleStop2.setAttribute('stop-color', pct >= 80 ? '#ca8a04' : '#15803d');

      const { el, clearNode } = global.Security;
      clearNode(directive);

      if (pct >= 80) {
        directive.className = 'alert danger';
        directive.appendChild(el('i', { className: 'fa-solid fa-wheat-awn', 'aria-hidden': 'true' }));
        directive.appendChild(el('div', {
          text: `🚨 ধান ৮০% বা তার বেশি পেকেছে (${pct.toLocaleString('bn-BD')}%)! আগামী ৩ দিনে আনুমানিক ${lastRain3Day.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি বৃষ্টির পূর্বাভাস রয়েছে। পাহাড়ি ঢলের ঝুঁকি এড়াতে এখনই কেটে ফেলুন (BRRI/DAE নির্দেশনা)।`
        }));
      } else {
        directive.className = 'alert info';
        directive.appendChild(el('i', { className: 'fa-solid fa-seedling', 'aria-hidden': 'true' }));
        directive.appendChild(el('div', {
          text: `ধান বর্তমানে ${pct.toLocaleString('bn-BD')}% পেকেছে। অন্তত ৮০% সোনালি না হওয়া পর্যন্ত অপেক্ষা করুন এবং আবহাওয়া নজরদারিতে রাখুন।`
        }));
      }
    }

    async function loadFloodRiskWeather() {
      if (!selectedLoc) return;
      const status = document.getElementById('riskWeatherStatus');
      const details = document.getElementById('riskWeatherDetails');
      if (!status || !details) return;
      status.textContent = `${selectedLoc.name} এলাকার পূর্বাভাস লোড হচ্ছে…`;
      details.hidden = true;

      try {
        const params = new URLSearchParams({
          latitude: selectedLoc.latitude,
          longitude: selectedLoc.longitude,
          current: 'temperature_2m,weather_code',
          daily: 'precipitation_sum,precipitation_probability_max',
          forecast_days: '3',
          timezone: 'Asia/Dhaka'
        });
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
        if (!res.ok) throw new Error('Open-Meteo error');
        const data = await res.json();
        const rainTotal = (data.daily?.precipitation_sum || []).reduce((s, v) => s + (Number(v) || 0), 0);
        lastRain3Day = rainTotal;
        const rainChance = Math.max(...(data.daily?.precipitation_probability_max || [0]).map(Number));
        const risk = rainTotal >= 50 || rainChance >= 80 ? 'danger' : rainTotal >= 20 || rainChance >= 50 ? 'warning' : '';

        document.getElementById('riskTemperature').textContent = `${Math.round(data.current.temperature_2m).toLocaleString('bn-BD')}°C`;
        document.getElementById('riskCondition').textContent = global.WeatherModule.weatherDescription(data.current.weather_code).text;
        document.getElementById('riskRainfall').textContent = `${rainTotal.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি`;
        document.getElementById('riskRainChance').textContent = `${rainChance.toLocaleString('bn-BD')}%`;

        const assessment = document.getElementById('riskAssessment');
        assessment.className = `risk-assessment${risk ? ` ${risk}` : ''}`;
        assessment.textContent = risk === 'danger'
          ? 'ভারী বৃষ্টি ও ঢলের ঝুঁকি বেশি। নিচু জমির নালা পরিষ্কার রাখুন এবং পাকা ধান দ্রুত সংগ্রহ করুন।'
          : risk === 'warning'
            ? 'মাঝারি বৃষ্টির সম্ভাবনা। পানি নিষ্কাশন ব্যবস্থা পরীক্ষা করুন।'
            : 'আগামী ৩ দিনে ভারী বৃষ্টির সংকেত কম; তবে নিয়মিত আবহাওয়া দেখুন।';

        details.hidden = false;
        status.textContent = `${selectedLoc.name} · Open-Meteo লাইভ`;
        updateHaorMeter();
      } catch (_) {
        status.textContent = 'ইন্টারনেট সংযোগ না থাকায় এই স্থানের আবহাওয়া আনা যায়নি।';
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

      loadFloodRiskWeather();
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
        loadFloodRiskWeather();
      });
    }

    // Do NOT auto-start watchPosition; only trigger when user clicks "আমার অবস্থান"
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
              const accNote = accuracy > 1000
                ? `⚠️ আনুমানিক নেটওয়ার্ক অবস্থান (±${Math.round(accuracy / 1000)} কিমি) — সঠিক অবস্থানের জন্য ফোনের GPS চালু করুন`
                : `GPS নির্ভুলতা: ±${Math.round(accuracy)} মিটার`;
              helpEl.textContent = accNote;
            }
            loadFloodRiskWeather();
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
    if (refreshBtn) refreshBtn.addEventListener('click', () => global.WeatherModule.loadSevenDayWeather());

    function activateTab(tab) {
      tabBtns.forEach(b => b.classList.toggle('active', b.dataset.wfTab === tab));
      if (forecastPanel) forecastPanel.hidden = tab !== 'forecast';
      if (floodPanel) floodPanel.hidden = tab !== 'flood';
      if (tab === 'forecast') global.WeatherModule.loadSevenDayWeather();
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

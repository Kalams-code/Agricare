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
    const resultWrap = document.getElementById('apVerifyResult');
    if (!input || !resultWrap) return;

    const { el, clearNode } = global.Security;
    function verifyAp(codeRaw) {
      const clean = String(codeRaw || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
      if (!clean) {
        global.AppShell?.toast('অনুগ্রহ করে AP-নম্বর লিখুন (যেমন: AP-1042)', 'error');
        return;
      }
      input.value = clean;
      clearNode(resultWrap);
      resultWrap.className = 'alert info';
      resultWrap.appendChild(el('i', { className: 'fa-solid fa-circle-info', 'aria-hidden': 'true' }));
      resultWrap.appendChild(el('div', { className: 'alert-body' }, [
        el('strong', { style: 'font-size:15px;display:block;margin-bottom:6px;', text: `AP নম্বর: ${clean}` }),
        el('p', { style: 'margin-bottom:8px;', text: 'এই অ্যাপ DAE-এর সরকারি নিবন্ধন ডাটাবেসে সংযুক্ত নয়, তাই নম্বরটির সত্যতা যাচাই করা যাচ্ছে না। নম্বর না পাওয়া বা পাওয়া—কোনোটিই পণ্য আসল/নকল হওয়ার প্রমাণ নয়।' }),
        el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
          el('a', { className: 'secondary-btn', href: 'tel:16123' }, [el('i', { className: 'fa-solid fa-phone', 'aria-hidden': 'true' }), ' ১৬১২৩ নম্বরে যোগাযোগ করুন']),
          el('a', { className: 'secondary-btn', href: 'offices-helpline.html#offices' }, [el('i', { className: 'fa-solid fa-building-columns', 'aria-hidden': 'true' }), ' স্থানীয় কৃষি অফিস'])
        ])
      ]));
      resultWrap.hidden = false;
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

    initSeasonalRecommendation();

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

    function initSeasonalRecommendation() {
      const card = document.getElementById('seasonalRecommendation');
      const cropList = document.getElementById('seasonalCropList');
      const copyEl = document.getElementById('seasonalRecCopy');
      const districtText = document.getElementById('seasonalRecDistrict');
      const seasonText = document.getElementById('seasonalRecSeason');
      const weatherText = document.getElementById('seasonalRecWeather');
      const noteEl = document.getElementById('seasonalRecNote');
      const districtSelect = document.getElementById('district');
      const cropSelect = document.getElementById('crop');
      const landSelect = document.getElementById('land');
      if (!card || !cropList || !copyEl || !districtSelect || !cropSelect) return;

      const farmerProfile = global.Storage.getProfile();
      const profileDistrict = farmerProfile.district || 'সিলেট';
      if (global.AgriData?.populateDistrictSelect) {
        global.AgriData.populateDistrictSelect(districtSelect, { includeEmpty: false, selectedValue: profileDistrict });
      } else if (![...districtSelect.options].some(option => option.value === profileDistrict)) {
        districtSelect.add(new Option(profileDistrict, profileDistrict));
      }
      districtSelect.value = profileDistrict;
      if (landSelect && farmerProfile.landType && [...landSelect.options].some(option => option.value === farmerProfile.landType)) {
        landSelect.value = farmerProfile.landType;
      }
      if (cropSelect && Array.isArray(farmerProfile.primaryCrops) && farmerProfile.primaryCrops.length) {
        const firstCrop = farmerProfile.primaryCrops[0];
        const cropOption = [...cropSelect.options].find(o => o.value === firstCrop || (firstCrop === 'ধান' && o.value.includes('ধান')));
        if (cropOption) cropSelect.value = cropOption.value;
      }
      const rotCropEl = document.getElementById('rotCrop');
      if (rotCropEl && Array.isArray(farmerProfile.primaryCrops) && farmerProfile.primaryCrops.length) {
        const fc = farmerProfile.primaryCrops[0];
        const rotOpt = [...rotCropEl.options].find(o => o.value === fc || (fc === 'ধান' && o.value.includes('ধান')));
        if (rotOpt) rotCropEl.value = rotOpt.value;
      }
      const rotSoilEl = document.getElementById('rotSoil');
      if (rotSoilEl && farmerProfile.soilType && [...rotSoilEl.options].some(o => o.value === farmerProfile.soilType)) {
        rotSoilEl.value = farmerProfile.soilType;
      }

      let requestVersion = 0;
      let refreshTimer = null;

      function getSeason(month) {
        if ([11, 0, 1].includes(month)) return { name: 'রবি ও বোরো প্রস্তুতি', candidates: ['বোরো ধান', 'আলু', 'টমেটো', 'পেঁয়াজ'] };
        if ([2, 3, 4].includes(month)) return { name: 'খরিপ-১ · গ্রীষ্মকাল', candidates: ['ভুট্টা', 'মরিচ', 'পেঁয়াজ', 'আমন ধান'] };
        if ([5, 6, 7, 8].includes(month)) return { name: 'খরিপ-২ · বর্ষাকাল', candidates: ['আমন ধান', 'মরিচ', 'ভুট্টা', 'বোরো ধান'] };
        return { name: 'রবি মৌসুমের প্রস্তুতি', candidates: ['আলু', 'টমেটো', 'বোরো ধান', 'পেঁয়াজ'] };
      }

      function readWeather(data) {
        const current = data?.current || {};
        const daily = data?.daily || {};
        const rain = (daily.precipitation_sum || []).slice(0, 7).reduce((sum, value) => sum + (Number(value) || 0), 0);
        const rainProbability = Math.max(0, ...(daily.precipitation_probability_max || []).slice(0, 3).map(Number));
        const maxTemp = Math.max(0, ...(daily.temperature_2m_max || []).slice(0, 3).map(Number));
        const minTemp = Math.min(99, ...(daily.temperature_2m_min || []).slice(0, 3).map(Number));
        const temp = Number(current.temperature_2m);
        const code = Number(current.weather_code);
        const description = Number.isFinite(code) ? global.WeatherModule.weatherDescription(code).text : '';
        return {
          rain: Number.isFinite(rain) ? rain : 0,
          rainProbability,
          maxTemp: Number.isFinite(maxTemp) && maxTemp > 0 ? maxTemp : null,
          minTemp: Number.isFinite(minTemp) && minTemp < 99 ? minTemp : null,
          temp: Number.isFinite(temp) ? temp : null,
          description
        };
      }

      function getWeatherLabel(weather) {
        if (!weather) return 'লাইভ আবহাওয়া পাওয়া যায়নি';
        const parts = [];
        if (weather.temp !== null) parts.push(`${Math.round(weather.temp).toLocaleString('bn-BD')}°C`);
        if (weather.description) parts.push(weather.description);
        if (weather.rainProbability > 0) parts.push(`বৃষ্টির সম্ভাবনা ${Math.round(weather.rainProbability).toLocaleString('bn-BD')}%`);
        return parts.join(' · ') || 'সীমিত আবহাওয়া তথ্য';
      }

      async function refreshRecommendations() {
        const version = ++requestVersion;
        const district = districtSelect.value || profileDistrict;
        const land = landSelect?.value || 'মাঝারি জমি';
        const dateParts = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Dhaka', month: 'numeric', year: 'numeric'
        }).formatToParts(new Date());
        const month = Number(dateParts.find(part => part.type === 'month')?.value || 1) - 1;
        const year = Number(dateParts.find(part => part.type === 'year')?.value || new Date().getFullYear());
        const season = getSeason(month);
        if (districtText) districtText.textContent = `${district}, বাংলাদেশ`;
        if (seasonText) seasonText.textContent = season.name;
        if (weatherText) weatherText.textContent = 'আবহাওয়ার তথ্য আনা হচ্ছে…';
        if (copyEl) copyEl.textContent = 'মৌসুম ও এলাকার আবহাওয়ার সঙ্গে মানানসই ফসল বাছাই করা হচ্ছে…';
        if (noteEl) noteEl.textContent = 'আবহাওয়ার তথ্য Open-Meteo থেকে; চাষের আগে স্থানীয় কৃষি কর্মকর্তার পরামর্শ মিলিয়ে নিন।';
        global.Security.clearNode(cropList);

        let weather = null;
        try {
          const result = await global.WeatherModule.fetchDistrictWeather(district);
          weather = readWeather(result.data);
        } catch (_) {
          // Seasonal and location-based tips still work offline.
        }
        if (version !== requestVersion) return;

        if (weatherText) weatherText.textContent = getWeatherLabel(weather);
        const heavyRain = weather && (weather.rain >= 45 || weather.rainProbability >= 75);
        const extremeHeat = weather?.maxTemp !== null && weather?.maxTemp >= 36;
        let candidates = season.candidates
          .filter(crop => global.AgriData.PLANT_TIPS[crop])
          .map(crop => ({ crop, tip: global.AgriData.PLANT_TIPS[crop] }));
        if (heavyRain) {
          const saferInWetWeather = candidates.filter(item => !['আলু', 'টমেটো', 'পেঁয়াজ'].includes(item.crop));
          if (saferInWetWeather.length) candidates = saferInWetWeather;
        }
        const preferredCrops = farmerProfile.primaryCrops || [];
        if (preferredCrops.length) {
          candidates.sort((a, b) => {
            const aPreferred = preferredCrops.some(crop => a.crop === crop || (crop === 'ধান' && a.crop.includes('ধান')));
            const bPreferred = preferredCrops.some(crop => b.crop === crop || (crop === 'ধান' && b.crop.includes('ধান')));
            return Number(bPreferred) - Number(aPreferred);
          });
        }
        candidates = candidates.slice(0, 3);

        const weatherContext = weather
          ? `বর্তমান ${weather.temp ?? 'অজানা'}°C; আগামী ৭ দিনে আনুমানিক ${Math.round(weather.rain)} মিমি বৃষ্টি; আগামী ৩ দিনের বৃষ্টির সর্বোচ্চ সম্ভাবনা ${Math.round(weather.rainProbability)}%; আগামী ৩ দিনের সর্বোচ্চ তাপমাত্রা ${weather.maxTemp ?? 'অজানা'}°C।`
          : 'এই মুহূর্তে লাইভ আবহাওয়ার তথ্য পাওয়া যায়নি; মৌসুম ও অবস্থানভিত্তিক সাধারণ তথ্য ব্যবহার করুন।';
        const caveats = [];
        if (heavyRain) caveats.push('আগামী কয়েক দিনে বৃষ্টির ঝুঁকি বেশি; পানি নিষ্কাশনের ব্যবস্থা রাখুন।');
        if (extremeHeat) caveats.push('তাপমাত্রা বেশি; বপন/চারা রোপণের সময় স্থানীয় কৃষি অফিসের পরামর্শ নিন।');
        if (!weather) caveats.push('লাইভ আবহাওয়া না থাকায় এটি মৌসুমভিত্তিক প্রাথমিক পরামর্শ।');
        const seedText = `${district} জেলায় ${season.name} চলছে। জমির ধরন: ${land}. ${weatherContext} সম্ভাব্য ফসল: ${candidates.map(item => `${item.crop}—সময়সূচি ${item.tip.best}; মাঠ-নোট ${item.tip.note}`).join('। ')}. সতর্কতা: ${caveats.join(' ') || 'বপনের আগে স্থানীয় আবহাওয়া ও কৃষি অফিসের নির্দেশনা মিলিয়ে নিন।'}`;

        candidates.forEach((item, index) => {
          const button = global.Security.el('button', {
            type: 'button',
            className: 'seasonal-crop-option',
            'aria-label': `${item.crop} নির্বাচন করে বিস্তারিত দেখুন`,
            onClick: () => {
              cropSelect.value = item.crop;
              document.getElementById('plantAdviceBtn')?.click();
              document.getElementById('plantResult')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }, [
            global.Security.el('span', { className: 'seasonal-crop-rank', text: String(index + 1).toLocaleString('bn-BD') }),
            global.Security.el('span', { className: 'seasonal-crop-details' }, [
              global.Security.el('strong', { text: `${item.crop} · ${item.tip.best}` }),
              global.Security.el('small', { text: item.tip.note })
            ]),
            global.Security.el('i', { className: 'fa-solid fa-arrow-right seasonal-crop-arrow', 'aria-hidden': 'true' })
          ]);
          cropList.appendChild(button);
        });

        if (copyEl) copyEl.textContent = `${district} এলাকার ${season.name} ও ${land} বিবেচনায় নিচের ফসলগুলো ভাবতে পারেন। যেটি বেছে নেবেন, সেটির জাত ও বপন-সংক্রান্ত বিস্তারিত খুলে যাবে।`;
        const aiClient = global.AgriAI;
        if (!aiClient || !aiClient.hasConsent() || !global.AgriAuth?.getUser?.()) {
          if (noteEl) noteEl.textContent = 'AgriCare AI দিয়ে ভাষা পরিমার্জন করতে সেটিংসে shared AI service-এ তথ্য পাঠানোর সম্মতি দিন। নিচের মৌসুমী পরামর্শ এখনো দেখানো হচ্ছে।';
          return;
        }

        try {
          const refined = await aiClient.generateText(`নিচের যাচাইকৃত মৌসুম, আবহাওয়া ও ফসলের তথ্য অপরিবর্তিত রেখে বাংলাদেশের কৃষকের জন্য ২টি সংক্ষিপ্ত, স্বাভাবিক ও পরিষ্কার বাংলার বাক্যে সুন্দরভাবে লিখুন। নতুন ফসল, তারিখ, আবহাওয়া, জাত বা কৃষি-তথ্য যোগ করবেন না; নিশ্চিত ফলনের প্রতিশ্রুতি দেবেন না। দ্বিতীয় বাক্যে বাছাই করা ফসলের কার্ডে চাপ দিয়ে বিস্তারিত দেখার কথা বলুন। শুধু চূড়ান্ত বাক্য দিন। তথ্য: ${seedText}`);
          if (version !== requestVersion) return;
          if (refined.trim() && copyEl) copyEl.textContent = refined.trim().slice(0, 520);
          if (noteEl) noteEl.textContent = 'AgriCare AI আপনার এলাকার মৌসুম, বৃষ্টির পূর্বাভাস ও জমির ধরন অনুযায়ী পরামর্শের ভাষা সাজিয়েছে। মাঠে প্রয়োগের আগে স্থানীয় কৃষি অফিসের সঙ্গে মিলিয়ে নিন।';
        } catch (_) {
          if (version !== requestVersion) return;
          if (noteEl) noteEl.textContent = 'AgriCare AI এখন পাওয়া যাচ্ছে না—মৌসুম, এলাকার আবহাওয়া ও স্থানীয় কৃষি তথ্য দিয়ে পরামর্শ দেখানো হয়েছে।';
        }
      }

      function queueRefresh() {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(refreshRecommendations, 300);
      }

      districtSelect.addEventListener('change', queueRefresh);
      landSelect?.addEventListener('change', queueRefresh);
      refreshRecommendations();
    }

    const rotBtn = document.getElementById('rotationAdviceBtn');
    const rotResult = document.getElementById('rotationResult');
    if (rotBtn && rotResult) {
      rotBtn.addEventListener('click', async () => {
        const harvested = document.getElementById('rotCrop').value;
        const soil = document.getElementById('rotSoil').value;
        const plan = global.AgriData.CROP_ROTATION_PLANS[harvested] || global.AgriData.CROP_ROTATION_PLANS['বোরো ধান'];
        const { el, clearNode } = global.Security;
        const district = global.Storage.getProfile().district || 'সিলেট';
        const originalLabel = rotBtn.textContent;
        rotBtn.disabled = true;
        rotBtn.textContent = 'আবহাওয়া ও মৌসুম মিলিয়ে পরিকল্পনা তৈরি হচ্ছে…';
        clearNode(rotResult);
        rotResult.hidden = false;
        rotResult.appendChild(el('div', { className: 'alert info' }, [
          el('i', { className: 'fa-solid fa-cloud-arrow-down', 'aria-hidden': 'true' }),
          el('div', { text: `${district} এলাকার সর্বশেষ আবহাওয়া ও মৌসুমের তথ্য যাচাই করা হচ্ছে…` })
        ]));

        try {
          const dateParts = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Dhaka', year: 'numeric', month: 'numeric', day: 'numeric'
          }).formatToParts(new Date());
          const dateValues = Object.fromEntries(dateParts.map(part => [part.type, Number(part.value)]));
          const month = dateValues.month - 1;
          const season = [11, 0, 1].includes(month) ? 'রবি ও বোরো প্রস্তুতি'
            : [2, 3, 4].includes(month) ? 'খরিপ-১ (গ্রীষ্মকাল)'
              : [5, 6, 7, 8].includes(month) ? 'খরিপ-২ (বর্ষাকাল)'
                : 'রবি মৌসুমের প্রস্তুতি';

          let weather = null;
          try {
            const result = await global.WeatherModule.fetchDistrictWeather(district);
            const current = result.data?.current || {};
            const daily = result.data?.daily || {};
            weather = {
              source: result.fromCache ? 'Open-Meteo cached forecast' : 'Open-Meteo live forecast',
              temperatureC: Number.isFinite(Number(current.temperature_2m)) ? Number(current.temperature_2m) : null,
              rainfallNext7DaysMm: (daily.precipitation_sum || []).slice(0, 7).reduce((sum, value) => sum + (Number(value) || 0), 0),
              maxRainProbabilityNext3DaysPct: Math.max(0, ...(daily.precipitation_probability_max || []).slice(0, 3).map(Number)),
              maxTemperatureNext3DaysC: Math.max(0, ...(daily.temperature_2m_max || []).slice(0, 3).map(Number)),
              minTemperatureNext3DaysC: Math.min(99, ...(daily.temperature_2m_min || []).slice(0, 3).map(Number))
            };
          } catch (_) {
            // Still produce a seasonal plan from locally available knowledge if weather is offline.
          }

          const ai = global.AgriAI;
          if (ai && ai.hasConsent() && global.AgriAuth?.getUser?.()) {
            const prompt = `আপনি বাংলাদেশে কৃষি ফসল-চক্র পরিকল্পনায় সহায়ক। বর্তমান তারিখ ${dateValues.day}-${dateValues.month}-${dateValues.year}, মৌসুম ${season}; জেলা ${district}; মাটির ধরন ${soil}; সদ্য কাটা ফসল ${harvested}। আবহাওয়ার যাচাইকৃত ইনপুট: ${JSON.stringify(weather || { note: 'লাইভ আবহাওয়া পাওয়া যায়নি' })}। নিচের স্থানীয় কৃষি জ্ঞান-ভিত্তিক পরিকল্পনাটি রেফারেন্স হিসেবে ব্যবহার করুন: ${JSON.stringify(plan.seasons)}। এই তথ্য ও আবহাওয়ার ঝুঁকি বিবেচনা করে পরবর্তী তিনটি ফসল/সবুজ সার চক্রের ব্যবহারিক প্রস্তাব দিন। রেফারেন্সের সঙ্গে সামঞ্জস্য রাখুন; স্থানীয়ভাবে অপ্রাসঙ্গিক নতুন জাত/ফসল/তারিখ বা সার-কীটনাশকের মাত্রা বানাবেন না। আবহাওয়া না থাকলে তা স্পষ্ট বলুন। ফলন বা সার সাশ্রয়ের নিশ্চয়তা দেবেন না। আউটপুটে শুধু JSON দিন: {"summary":"২টি ছোট বাক্যে পরিকল্পনার সারাংশ","weatherNote":"আবহাওয়া থেকে করণীয় বা তথ্য না থাকলে সতর্কতা","steps":[{"season":"মৌসুম/সম্ভাব্য সময়","crop":"ফসল বা সবুজ সার","action":"কৃষকের করণীয়","reason":"কেন এই ধাপটি বিবেচনা করা যায়"}],"caution":"স্থানীয়ভাবে যাচাই করার বিষয়"}. steps-এ ৩টি আইটেম দিন। প্রতিটি লেখা সহজ বাংলায়, সংক্ষিপ্ত ও ব্যবহারিক হবে।`;
            const raw = await ai.generateText(prompt);
            const generated = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/gi, ''));
            const steps = Array.isArray(generated.steps)
              ? generated.steps.slice(0, 3).filter(step => step && typeof step === 'object')
              : [];
            if (steps.length !== 3) throw new Error('AI-এর পরিকল্পনা অসম্পূর্ণ');

            clearNode(rotResult);
            rotResult.appendChild(el('div', { className: 'alert success', style: 'margin-bottom:10px;' }, [
              el('i', { className: 'fa-solid fa-wand-magic-sparkles', 'aria-hidden': 'true' }),
              el('div', {}, [
                el('strong', { text: `${district} · ${season} · AgriCare AI পরিকল্পনা` }),
                el('p', { style: 'margin-top:5px;', text: String(generated.summary || `${harvested} ফসলের পরবর্তী ফসল-চক্রের জন্য প্রাথমিক পরামর্শ।`).slice(0, 420) })
              ])
            ]));
            const timeline = el('div', { className: 'rotation-timeline' });
            steps.forEach((step, index) => {
              timeline.appendChild(el('div', { className: 'rotation-season-card' }, [
                el('span', { className: 'tag', text: String(step.season || `ধাপ ${index + 1}`).slice(0, 80) }),
                el('strong', { style: 'display:block;margin:6px 0 4px;font-size:14px;color:var(--green-dark);', text: String(step.crop || 'স্থানীয় উপযোগী ফসল').slice(0, 140) }),
                el('p', { style: 'font-size:12.5px;color:var(--ink-secondary);line-height:1.5;', text: String(step.action || '').slice(0, 300) }),
                el('p', { style: 'font-size:11.5px;color:var(--muted);line-height:1.5;margin-top:5px;', text: `কেন বিবেচনা করবেন: ${String(step.reason || 'স্থানীয় কৃষি কর্মকর্তার সঙ্গে যাচাই করুন').slice(0, 220)}` })
              ]));
            });
            rotResult.appendChild(timeline);
            const weatherLine = weather
              ? `${weather.source} · ${weather.temperatureC ?? '—'}°C · আগামী ৭ দিনে ${Math.round(weather.rainfallNext7DaysMm)} মিমি বৃষ্টি · ৩ দিনের বৃষ্টির সম্ভাবনা সর্বোচ্চ ${weather.maxRainProbabilityNext3DaysPct}%`
              : 'লাইভ আবহাওয়া পাওয়া যায়নি; পরিকল্পনাটি বর্তমান মৌসুম ও স্থানীয় কৃষি রেফারেন্সের ভিত্তিতে।';
            rotResult.appendChild(el('p', { className: 'muted', style: 'font-size:11px;margin:8px 2px;', text: `আবহাওয়ার তথ্য: ${weatherLine}` }));
            rotResult.appendChild(el('div', { className: 'alert warning', style: 'margin-top:8px;' }, [
              el('i', { className: 'fa-solid fa-circle-info', 'aria-hidden': 'true' }),
              el('div', { text: String(generated.caution || 'AI-এর পরিকল্পনা প্রাথমিক; বীজ কেনা বা জমিতে প্রয়োগের আগে উপজেলা কৃষি অফিসে যাচাই করুন।').slice(0, 320) })
            ]));
          } else {
            clearNode(rotResult);
            rotResult.appendChild(el('div', { className: 'alert info', style: 'margin-bottom:10px;' }, [
              el('i', { className: 'fa-solid fa-circle-info', 'aria-hidden': 'true' }),
              el('div', { text: `AgriCare AI সক্রিয় নয়—${district} এলাকার ${season} মৌসুমের স্থানীয় রেফারেন্স পরিকল্পনা দেখানো হচ্ছে। Settings-এ shared AI service-এর সম্মতি দিলে AI আবহাওয়ার তথ্যসহ পরিকল্পনা তৈরি করবে।` })
            ]));
            const timeline = el('div', { className: 'rotation-timeline' });
            plan.seasons.forEach(step => {
              timeline.appendChild(el('div', { className: 'rotation-season-card' }, [
                el('span', { className: 'tag', text: step.season }),
                el('strong', { style: 'display:block;margin:6px 0 4px;font-size:14px;color:var(--green-dark);', text: step.crop }),
                el('p', { style: 'font-size:12.5px;color:var(--ink-secondary);line-height:1.5;', text: step.benefit })
              ]));
            });
            rotResult.appendChild(timeline);
            if (weather) {
              rotResult.appendChild(el('p', { className: 'muted', style: 'font-size:11px;margin:8px 2px;', text: `${weather.source}: ${weather.temperatureC ?? '—'}°C · আগামী ৭ দিনে ${Math.round(weather.rainfallNext7DaysMm)} মিমি বৃষ্টি` }));
            }
          }
        } catch (error) {
          clearNode(rotResult);
          rotResult.appendChild(el('div', { className: 'alert warning', style: 'margin-bottom:10px;' }, [
            el('i', { className: 'fa-solid fa-triangle-exclamation', 'aria-hidden': 'true' }),
            el('div', { text: `AI পরিকল্পনা তৈরি হয়নি (${String(error.message || 'সংযোগ সমস্যা').slice(0, 140)})। যাচাইকৃত স্থানীয় রেফারেন্স পরিকল্পনা দেখুন।` })
          ]));
          const timeline = el('div', { className: 'rotation-timeline' });
          plan.seasons.forEach(step => {
            timeline.appendChild(el('div', { className: 'rotation-season-card' }, [
              el('span', { className: 'tag', text: step.season }),
              el('strong', { style: 'display:block;margin:6px 0 4px;font-size:14px;color:var(--green-dark);', text: step.crop }),
              el('p', { style: 'font-size:12.5px;color:var(--ink-secondary);line-height:1.5;', text: step.benefit })
            ]));
          });
          rotResult.appendChild(timeline);
        } finally {
          rotBtn.disabled = false;
          rotBtn.textContent = originalLabel;
        }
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
    let baseTileLayer = null;
    let labelTileLayer = null;
    let roadTileLayer = null;
    let zoneOverlayLayer = null;
    let radarTileLayer = null;
    let riverMarkersLayer = null;
    let regionalWeatherLayer = null;
    let lastForecastData = null;
    let radarFrames = [];
    let radarHost = 'https://tilecache.rainviewer.com';
    let radarFrameIdx = 0;
    let radarAnimTimer = null;
    let radarPlaying = true;
    let currentMapMode = 'radar';
    let currentWindyOverlay = 'rain';
    let selectedLoc = null;
    let gpsOverride = null;
    let lastRain3Day = 0;
    let lastFloodRisk = 'safe';
    let leafletPromise = null;
    let cachedRivers = [];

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
      const profile = global.Storage.getProfile();
      const district = gpsOverride?.districtLabel || profile.district || 'সিলেট';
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
      const statDewPoint = document.getElementById('statDewPoint');
      const statWindGust = document.getElementById('statWindGust');
      const statSoilMoisture = document.getElementById('statSoilMoisture');
      const statEt0 = document.getElementById('statEt0');
      const statUvIndex = document.getElementById('statUvIndex');
      const statSunTimes = document.getElementById('statSunTimes');
      const precautionsList = document.getElementById('agriPrecautionsList');
      const precautionsSpeakBtn = document.getElementById('agriPrecautionsSpeakBtn');
      const speakHeroBtn = document.getElementById('weatherHeroSpeakBtn');
      const sprayCard = document.getElementById('sprayWindowCard');
      const hourlyStrip = document.getElementById('hourlyForecastStrip');
      const listEl = document.getElementById('weatherForecastList');
      const locHeader = document.getElementById('weatherPageLocation');

      if (locHeader) locHeader.textContent = `${district}, বাংলাদেশ`;
      const { el, clearNode } = global.Security;

      try {
        const { data } = await global.WeatherModule.fetchDistrictWeather(district, gpsOverride);
        lastForecastData = data;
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

        // Agronomic Telemetry Grid
        if (statDewPoint) statDewPoint.textContent = Number.isFinite(Number(cur.dew_point_2m)) ? `${Math.round(cur.dew_point_2m).toLocaleString('bn-BD')}°C` : '—';
        if (statWindGust) statWindGust.textContent = Number.isFinite(Number(cur.wind_gusts_10m)) ? `${Math.round(cur.wind_gusts_10m).toLocaleString('bn-BD')} কিমি/ঘ.` : '—';
        const soilVal = Number(hourly.soil_moisture_0_to_1cm?.[0]);
        if (statSoilMoisture) statSoilMoisture.textContent = Number.isFinite(soilVal) ? `${Math.round(soilVal * 100).toLocaleString('bn-BD')}%` : '—';
        const et0Val = Number(daily.et0_fao_evapotranspiration?.[0]);
        if (statEt0) statEt0.textContent = Number.isFinite(et0Val) ? `${et0Val.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি` : '—';
        const uvVal = Number(daily.uv_index_max?.[0] ?? hourly.uv_index?.[0]);
        if (statUvIndex) statUvIndex.textContent = Number.isFinite(uvVal) ? uvVal.toLocaleString('bn-BD', { maximumFractionDigits: 1 }) : '—';
        if (statSunTimes) {
          const sr = daily.sunrise?.[0] ? new Date(daily.sunrise[0]).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }) : '';
          const ss = daily.sunset?.[0] ? new Date(daily.sunset[0]).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }) : '';
          statSunTimes.textContent = sr && ss ? `${sr} / ${ss}` : '—';
        }

        // Crop-Specific Optimal Agri Precautions
        if (precautionsList) {
          const { cards, speakText } = global.WeatherModule.evaluateAgriPrecautions(data, profile);
          clearNode(precautionsList);
          cards.forEach(card => {
            precautionsList.appendChild(el('div', { className: `alert ${card.level}`, style: 'margin-bottom:8px;' }, [
              el('i', { className: `fa-solid ${card.icon}`, 'aria-hidden': 'true' }),
              el('div', { className: 'alert-body' }, [
                el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;' }, [
                  el('strong', { text: card.title }),
                  el('span', { className: `tag ${card.level === 'danger' ? 'danger' : card.level === 'warning' ? 'warning' : card.level === 'info' ? 'info' : ''}`, text: card.badge })
                ]),
                el('p', { style: 'font-size:12.5px;margin:0;', text: card.body })
              ])
            ]));
          });
          if (precautionsSpeakBtn) {
            precautionsSpeakBtn.onclick = () => global.VoiceModule?.speakBengali(speakText);
          }
        }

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

        // 7-Day Summary Strip
        const sumWrap = document.getElementById('weather7DaySummary');
        if (sumWrap && Array.isArray(daily.time) && daily.time.length) {
          const totalRain7d = (daily.precipitation_sum || []).reduce((s, v) => s + (Number(v) || 0), 0);
          const max7d = Math.max(...(daily.temperature_2m_max || [todayHigh]).map(Number));
          const min7d = Math.min(...(daily.temperature_2m_min || [todayLow]).map(Number));
          const maxEt0 = Math.max(...(daily.et0_fao_evapotranspiration || [0]).map(Number));
          const rEl = document.getElementById('sum7dRain');
          const tEl = document.getElementById('sum7dTempRange');
          const eEl = document.getElementById('sum7dEt0');
          if (rEl) rEl.textContent = `${totalRain7d.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি`;
          if (tEl) tEl.textContent = `${Math.round(min7d).toLocaleString('bn-BD')}° – ${Math.round(max7d).toLocaleString('bn-BD')}°C`;
          if (eEl) eEl.textContent = `${maxEt0.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি/দিন`;
          sumWrap.hidden = false;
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

      const isHaorLand = global.Storage?.getProfile?.().landType === 'নিচু / হাওর জমি';
      const haorPrefix = isHaorLand ? '★ আপনার প্রোফাইল: নিচু/হাওর জমি — অগ্রাধিকার সতর্কতা! ' : '';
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
          text: `${haorPrefix}ধান ৮০%+ পেকেছে (${pct.toLocaleString('bn-BD')}%) এবং আগামী ৩ দিনে ভারী বৃষ্টি (${lastRain3Day.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি) বা ঢলের ঝুঁকি আছে — দ্রুত কেটে উঁচু স্থানে তুলুন (BRRI/DAE নির্দেশনা)।`
        }));
      } else if (pct >= 80) {
        directive.className = isHaorLand ? 'alert warning' : 'alert success';
        directive.appendChild(el('i', { className: `fa-solid ${isHaorLand ? 'fa-water' : 'fa-sun'}`, 'aria-hidden': 'true' }));
        directive.appendChild(el('div', {
          text: `${haorPrefix}ধান ৮০%+ পেকেছে (${pct.toLocaleString('bn-BD')}%) এবং আগামী ৩ দিন আবহাওয়া শুষ্ক (${lastRain3Day.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি)। ভালো রোদে এখনই ধান কাটা ও মাড়াই করার সেরা সময়।`
        }));
      } else {
        directive.className = isHaorLand ? 'alert warning' : 'alert info';
        directive.appendChild(el('i', { className: `fa-solid ${isHaorLand ? 'fa-triangle-exclamation' : 'fa-seedling'}`, 'aria-hidden': 'true' }));
        directive.appendChild(el('div', {
          text: `${haorPrefix}ধান বর্তমানে ${pct.toLocaleString('bn-BD')}% পেকেছে (আরও ${(80 - pct).toLocaleString('bn-BD')}% বাকি)। ${lastRain3Day >= 15 ? 'আগামী ৩ দিনে বৃষ্টির সম্ভাবনা থাকায় নিচু জমির নালা পরিষ্কার রাখুন।' : 'স্বাভাবিক পরিচর্যা ও পানি ব্যবস্থাপনা চালু রাখুন।'}`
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

    function renderDischargeSparkline(dailyDischarge) {
      const wrap = document.getElementById('floodDischargeSparkline');
      if (!wrap) return;
      const { el, clearNode } = global.Security;
      clearNode(wrap);
      const arr = Array.isArray(dailyDischarge?.river_discharge) ? dailyDischarge.river_discharge.slice(0, 7).map(Number) : [];
      const times = Array.isArray(dailyDischarge?.time) ? dailyDischarge.time.slice(0, 7) : [];
      const validNums = arr.filter(Number.isFinite);
      if (!validNums.length) return;

      const minVal = Math.min(...validNums);
      const maxVal = Math.max(...validNums);
      const baseline = Math.max(0, minVal * 0.94);
      const span = Math.max(1, maxVal - baseline);
      const pctDelta = validNums[0] > 0
        ? (((validNums[validNums.length - 1] - validNums[0]) / validNums[0]) * 100)
        : 0;
      const deltaLabel = Math.abs(pctDelta) < 2
        ? 'প্রবাহ প্রায় স্থির'
        : pctDelta > 0
          ? `৭ দিনে +${pctDelta.toFixed(1)}% বাড়তে পারে`
          : `৭ দিনে ${pctDelta.toFixed(1)}% কমতে পারে`;

      wrap.appendChild(el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:6px;margin:8px 0 6px;flex-wrap:wrap;' }, [
        el('span', { style: 'font-size:11px;font-weight:700;color:var(--ink-secondary);', text: 'আগামী ৭ দিনের নদীর পানি প্রবাহ (m³/s · GloFAS):' }),
        el('span', { className: `tag ${pctDelta > 15 ? 'warning' : 'info'}`, text: deltaLabel })
      ]));
      const bars = el('div', { className: 'flood-spark-bars' });
      arr.forEach((val, idx) => {
        const safeVal = Number.isFinite(val) ? val : baseline;
        const pct = maxVal === minVal ? 55 : Math.max(22, Math.min(100, Math.round(((safeVal - baseline) / span) * 100)));
        const dayLbl = times[idx] ? new Date(`${times[idx]}T12:00:00Z`).toLocaleDateString('bn-BD', { weekday: 'short' }) : `${(idx + 1).toLocaleString('bn-BD')}`;
        const barColor = pctDelta > 20 && idx >= 4 ? 'linear-gradient(180deg, #f59e0b, #d97706)' : 'linear-gradient(180deg, #0284c7, #0369a1)';
        bars.appendChild(el('div', { className: 'flood-spark-col' }, [
          el('small', { className: 'flood-spark-val', text: safeVal >= 100 ? Math.round(safeVal).toLocaleString('bn-BD') : safeVal.toFixed(1) }),
          el('div', { className: 'flood-spark-track' }, [
            el('div', { className: 'flood-spark-bar', style: `height:${pct}%;background:${barColor};`, title: `${Math.round(safeVal)} m³/s` })
          ]),
          el('span', { text: dayLbl })
        ]));
      });
      wrap.appendChild(bars);
    }

    function renderZoneOverlaysOnMap() {
      if (!riskMap || !global.L || !zoneOverlayLayer || !selectedLoc) return;
      zoneOverlayLayer.clearLayers();
      const { latitude, longitude, name } = selectedLoc;

      if (currentMapMode === 'satellite') {
        // 10 km and 25 km agricultural monitoring radius rings
        global.L.circle([latitude, longitude], {
          radius: 10000,
          color: '#34d399',
          weight: 2,
          dashArray: '6 4',
          fillColor: '#10b981',
          fillOpacity: 0.08
        }).bindTooltip('১০ কিমি ফসল ও খামার এলাকা', { sticky: true }).addTo(zoneOverlayLayer);
        global.L.circle([latitude, longitude], {
          radius: 25000,
          color: '#facc15',
          weight: 1.5,
          dashArray: '4 4',
          fillOpacity: 0
        }).bindTooltip('২৫ কিমি আবহাওয়া ও নদী অববাহিকা', { sticky: true }).addTo(zoneOverlayLayer);
      } else {
        // Live weather status zone circle so map is rich even when dry
        const cur = lastForecastData?.current || {};
        const temp = Number.isFinite(Number(cur.temperature_2m)) ? `${Math.round(cur.temperature_2m).toLocaleString('bn-BD')}°C` : '—';
        const hum = Number.isFinite(Number(cur.relative_humidity_2m)) ? `${Math.round(cur.relative_humidity_2m).toLocaleString('bn-BD')}%` : '—';
        const descText = Number.isFinite(Number(cur.weather_code)) ? global.WeatherModule.weatherDescription(cur.weather_code).text : 'আবহাওয়া পর্যবেক্ষণ';
        const zoneColor = lastFloodRisk === 'danger' ? '#dc2626' : lastFloodRisk === 'warning' ? '#f59e0b' : '#0284c7';
        global.L.circle([latitude, longitude], {
          radius: 18000,
          color: zoneColor,
          weight: 2,
          fillColor: zoneColor,
          fillOpacity: 0.12
        }).bindPopup(`${name}<br>${descText} · তাপমাত্রা ${temp} · আর্দ্রতা ${hum}`).addTo(zoneOverlayLayer);
      }
    }

    function renderRiverMarkersOnMap(stations) {
      if (!riskMap || !global.L || !riverMarkersLayer) return;
      riverMarkersLayer.clearLayers();
      stations.forEach(st => {
        const color = st.status === 'flood' || st.status === 'severe'
          ? '#dc2626'
          : st.status === 'warning'
            ? '#f59e0b'
            : '#059669';
        const marker = global.L.circleMarker([st.lat, st.lon], {
          radius: 8,
          color: '#ffffff',
          weight: 2.5,
          fillColor: color,
          fillOpacity: 0.95
        });
        const metricLine = st.waterLevel !== null
          ? `পানির স্তর: ${st.waterLevel} mMSL${st.dangerLevel ? ` (বিপদসীমা: ${st.dangerLevel} m)` : ''}`
          : st.discharge !== null
            ? `নদীর প্রবাহ: ${st.discharge.toLocaleString('bn-BD')} m³/s${st.basinRain3d !== null ? ` · ৩ দিনের বৃষ্টি: ${st.basinRain3d} মিমি` : ''}`
            : `বিপদসীমা রেফারেন্স: ${st.dangerLevel || '—'} m`;
        const popupEl = global.Security.el('div', { style: 'font-size:12px;line-height:1.45;' }, [
          global.Security.el('strong', { text: `${st.name}${st.river ? ` (${st.river})` : ''}` }),
          global.Security.el('div', { text: metricLine })
        ]);
        marker.bindTooltip(`${st.name}`, { direction: 'top', offset: [0, -6] });
        marker.bindPopup(popupEl);
        riverMarkersLayer.addLayer(marker);
      });
    }

    function updateMapHud() {
      const hudEl = document.getElementById('mapLiveHud');
      if (!hudEl || !selectedLoc) return;
      const { el, clearNode } = global.Security;
      clearNode(hudEl);

      const cur = lastForecastData?.current || {};
      const tempTxt = Number.isFinite(Number(cur.temperature_2m))
        ? `${Math.round(cur.temperature_2m).toLocaleString('bn-BD')}°C`
        : '—';
      const condTxt = Number.isFinite(Number(cur.weather_code))
        ? global.WeatherModule.weatherDescription(cur.weather_code).text
        : 'আবহাওয়া';
      const rainProb = Number(lastForecastData?.daily?.precipitation_probability_max?.[0] ?? 0);

      hudEl.appendChild(el('span', { className: 'map-hud-chip' }, [
        el('i', { className: 'fa-solid fa-temperature-half', 'aria-hidden': 'true' }),
        ` ${selectedLoc.name.split(',')[0]}: ${tempTxt} · ${condTxt}`
      ]));

      const nearest = global.WeatherModule?.getNearestRivers?.(cachedRivers, selectedLoc.latitude, selectedLoc.longitude, 1)?.[0];
      if (nearest) {
        const stTxt = nearest.status === 'flood' || nearest.status === 'severe'
          ? 'বিপদসীমা!'
          : nearest.status === 'warning'
            ? 'পানি বাড়ছে'
            : 'স্বাভাবিক';
        const chipCls = nearest.status === 'flood' || nearest.status === 'severe' || nearest.status === 'warning'
          ? 'map-hud-chip is-warn'
          : 'map-hud-chip is-info';
        hudEl.appendChild(el('span', { className: chipCls }, [
          el('i', { className: 'fa-solid fa-water', 'aria-hidden': 'true' }),
          ` ${nearest.name}: ${stTxt}`
        ]));
      }

      const radarNote = currentMapMode === 'satellite'
        ? 'স্যটেলাইট + ১০/২৫ কিমি খামার বলয়'
        : lastRain3Day >= 5 || rainProb >= 40
          ? `বৃষ্টি সম্ভাবনা ${rainProb.toLocaleString('bn-BD')}%`
          : 'মেঘমুক্ত শুষ্ক আকাশ';
      hudEl.appendChild(el('span', { className: 'map-hud-chip is-info' }, [
        el('i', { className: `fa-solid ${currentMapMode === 'satellite' ? 'fa-satellite' : 'fa-cloud-rain'}`, 'aria-hidden': 'true' }),
        ` ${radarNote}`
      ]));

      hudEl.hidden = false;
    }

    async function renderRegionalWeatherPins() {
      if (!riskMap || !global.L || !regionalWeatherLayer || !global.WeatherModule?.fetchRegionalWeatherPins) return;
      try {
        const hubs = await global.WeatherModule.fetchRegionalWeatherPins();
        regionalWeatherLayer.clearLayers();
        hubs.forEach(hub => {
          const isRainy = hub.rainProb >= 40;
          const safeIcon = /^fa-[a-z0-9-]+$/i.test(hub.desc?.icon || '') ? hub.desc.icon : 'fa-cloud-sun';
          const icon = global.L.divIcon({
            className: 'map-weather-pill-wrap',
            html: `<div class="map-weather-pill${isRainy ? ' is-rain' : ''}"><i class="fa-solid ${safeIcon}" aria-hidden="true"></i><span>${global.Security.escapeHtml(hub.name)} ${hub.temp.toLocaleString('bn-BD')}°</span></div>`,
            iconSize: null
          });
          const marker = global.L.marker([hub.lat, hub.lon], { icon, keyboard: false });
          const popupEl = global.Security.el('div', { style: 'font-size:12px;line-height:1.5;' }, [
            global.Security.el('strong', { text: `${hub.name} — ${hub.desc.text}` }),
            global.Security.el('div', { text: `তাপমাত্রা: ${hub.temp.toLocaleString('bn-BD')}°C · বৃষ্টির সম্ভাবনা: ${hub.rainProb.toLocaleString('bn-BD')}%` }),
            hub.humidity !== null ? global.Security.el('div', { text: `আর্দ্রতা: ${hub.humidity.toLocaleString('bn-BD')}%${hub.wind !== null ? ` · বাতাস: ${hub.wind.toLocaleString('bn-BD')} কিমি/ঘ.` : ''}` }) : null
          ]);
          marker.bindPopup(popupEl);
          regionalWeatherLayer.addLayer(marker);
        });
      } catch (_) {
        // Keep river and zone layers active even if batched regional pins fail offline.
      }
    }

    async function loadAndRenderRivers(forceRefresh = false) {
      const listEl = document.getElementById('liveRiversList');
      const metaEl = document.getElementById('liveRiversMeta');
      if (!listEl || !metaEl || !selectedLoc) return;
      const { el, clearNode } = global.Security;
      metaEl.textContent = `${selectedLoc.name}-এর কাছাকাছি নদী ও হাওর স্টেশন লোড হচ্ছে…`;

      try {
        const { stations, fromCache, fetchedAt, sourceType } = await global.WeatherModule.fetchBangladeshRivers(
          forceRefresh,
          selectedLoc.latitude,
          selectedLoc.longitude
        );
        cachedRivers = stations;
        const nearest = global.WeatherModule.getNearestRivers(stations, selectedLoc.latitude, selectedLoc.longitude, 6);
        clearNode(listEl);

        if (!nearest.length) {
          metaEl.textContent = 'নিকটবর্তী নদী স্টেশন পাওয়া যায়নি।';
          return;
        }

        const timeLabel = new Date(fetchedAt).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
        const sourceName = sourceType === 'bwdb' ? 'BWDB / FFWC' : 'Open-Meteo GloFAS ও বেসিন বৃষ্টি';
        metaEl.textContent = `সূত্র: ${sourceName} · ${fromCache ? 'ক্যাশ' : 'লাইভ'} (${timeLabel}) · দূরত্ব অনুযায়ী`;

        nearest.forEach(st => {
          const isDanger = st.status === 'flood' || st.status === 'severe';
          const isWarn = st.status === 'warning';
          const statusCls = isDanger ? 'danger' : isWarn ? 'warning' : '';
          const statusLabel = st.status === 'severe'
            ? 'তীব্র বন্যা'
            : st.status === 'flood'
              ? 'বিপদসীমা / ঢলের চাপ'
              : st.status === 'warning'
                ? 'পানি বাড়ছে'
                : 'স্বাভাবিক';

          let primaryMetric = 'প্রবাহ: —';
          let secondaryMetric = st.dangerLevel ? `BWDB বিপদসীমা: ${st.dangerLevel.toLocaleString('bn-BD')} মি.` : '';
          let trendTxt = '— স্থির';
          let marginText = '';

          if (st.waterLevel !== null) {
            primaryMetric = `স্তর: ${st.waterLevel.toLocaleString('bn-BD')} ${st.unit}`;
            if (st.change24h !== null) {
              trendTxt = st.change24h > 0
                ? `↑ +${st.change24h.toLocaleString('bn-BD')} মি. বাড়ছে`
                : st.change24h < 0
                  ? `↓ ${st.change24h.toLocaleString('bn-BD')} মি. কমছে`
                  : '— স্থির';
            }
            if (st.dangerLevel !== null) {
              const diff = Number((st.dangerLevel - st.waterLevel).toFixed(2));
              marginText = diff >= 0
                ? `বিপদসীমার ${diff.toLocaleString('bn-BD')} মি. নিচে`
                : `বিপদসীমার ${Math.abs(diff).toLocaleString('bn-BD')} মি. উপরে!`;
            }
          } else if (st.discharge !== null) {
            primaryMetric = `নদীর প্রবাহ: ${st.discharge.toLocaleString('bn-BD')} m³/s`;
            if (st.basinRain3d !== null) {
              secondaryMetric = `৩ দিনের অববাহিকা বৃষ্টি: ${st.basinRain3d.toLocaleString('bn-BD')} মিমি`;
            }
            if (st.dischargeTrendPct !== null) {
              trendTxt = st.dischargeTrendPct > 1.5
                ? `↑ +${st.dischargeTrendPct.toLocaleString('bn-BD')}% বাড়ছে`
                : st.dischargeTrendPct < -1.5
                  ? `↓ ${st.dischargeTrendPct.toLocaleString('bn-BD')}% কমছে`
                  : '— স্থির প্রবাহ';
            }
            if (st.meanDischarge > 0) {
              const ratioPct = Math.round(((st.discharge - st.meanDischarge) / st.meanDischarge) * 100);
              marginText = Math.abs(ratioPct) < 5
                ? 'স্বাভাবিক মৌসুমি প্রবাহের কাছাকাছি'
                : ratioPct > 0
                  ? `৭ দিনের গড়ের চেয়ে ${ratioPct.toLocaleString('bn-BD')}% বেশি প্রবাহ`
                  : `৭ দিনের গড়ের চেয়ে ${Math.abs(ratioPct).toLocaleString('bn-BD')}% কম প্রবাহ`;
            }
          }

          listEl.appendChild(el('div', { className: `river-station-card${isDanger ? ' is-danger' : isWarn ? ' is-warning' : ''}` }, [
            el('div', { style: 'display:flex;justify-content:space-between;align-items:flex-start;gap:8px;' }, [
              el('div', { style: 'min-width:0;' }, [
                el('strong', { style: 'font-size:13.5px;color:var(--green-dark);display:block;', text: `${st.name}${st.river ? ` — ${st.river}` : ''}` }),
                el('span', { style: 'font-size:11px;color:var(--muted);', text: `${st.district ? `${st.district} · ` : ''}${Math.round(st.distanceKm).toLocaleString('bn-BD')} কিমি দূরে` })
              ]),
              el('span', { className: `tag ${statusCls}`, text: statusLabel })
            ]),
            el('div', { className: 'river-station-metrics' }, [
              el('span', { text: primaryMetric }),
              secondaryMetric ? el('span', { text: secondaryMetric }) : null,
              el('span', { className: (st.change24h > 0 || st.dischargeTrendPct > 1.5) ? 'trend-up' : (st.change24h < 0 || st.dischargeTrendPct < -1.5) ? 'trend-down' : 'trend-flat', text: trendTxt })
            ]),
            marginText ? el('p', { style: `font-size:11.5px;font-weight:700;margin:4px 0 0;color:${isDanger ? 'var(--red-dark)' : isWarn ? 'var(--orange-dark)' : 'var(--green-dark)'};`, text: marginText }) : null
          ]));
        });

        renderRiverMarkersOnMap(stations);
        renderZoneOverlaysOnMap();
        updateMapHud();
      } catch (_) {
        metaEl.textContent = 'নদী স্টেশন ডেটা লোড করা যায়নি—উপরের GloFAS নদীর প্রবাহ মিটার দেখুন।';
      }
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
          current: 'temperature_2m,weather_code,relative_humidity_2m,wind_speed_10m',
          daily: 'precipitation_sum,precipitation_probability_max',
          forecast_days: '3',
          timezone: 'Asia/Dhaka'
        });

        const [weatherRes, floodRes] = await Promise.allSettled([
          global.NativeBridge.httpGet(`https://api.open-meteo.com/v1/forecast?${rainParams}`, { Accept: 'application/json' }, 9500)
            .then(r => (typeof r.data === 'object' && r.data ? r.data : JSON.parse(r.text))),
          global.WeatherModule.fetchFloodDischarge(selectedLoc.latitude, selectedLoc.longitude)
        ]);

        if (weatherRes.status !== 'fulfilled' || !weatherRes.value?.current) {
          throw new Error('Forecast failed');
        }

        const data = weatherRes.value;
        lastForecastData = data;
        const rainTotal = (data.daily?.precipitation_sum || []).reduce((s, v) => s + (Number(v) || 0), 0);
        lastRain3Day = rainTotal;
        const rainChance = Math.max(...(data.daily?.precipitation_probability_max || [0]).map(Number));
        renderZoneOverlaysOnMap();
        updateMapHud();

        let curDischarge = NaN;
        let meanDischarge = NaN;
        if (floodRes.status === 'fulfilled' && floodRes.value?.daily) {
          const d = floodRes.value.daily;
          curDischarge = Number(d.river_discharge_max?.[0] ?? d.river_discharge?.[0]);
          meanDischarge = Number(d.river_discharge_mean?.[0] ?? curDischarge);
          renderDischargeSparkline(d);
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
        status.textContent = selectedLoc.name;
        updateHaorMeter();
      } catch (_) {
        status.textContent = 'ইন্টারনেট সংযোগ না থাকায় এই স্থানের আবহাওয়া ও নদীর প্রবাহ আনা যায়নি।';
        updateHaorMeter();
      }
    }

    function showRadarFrame(idx) {
      if (!riskMap || !global.L || !radarFrames.length) return;
      const frame = radarFrames[idx];
      if (!frame) return;
      const tileUrl = `${radarHost}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`;
      if (radarTileLayer) {
        radarTileLayer.setUrl(tileUrl);
      } else {
        radarTileLayer = global.L.tileLayer(tileUrl, { opacity: 0.62, maxZoom: 18 }).addTo(riskMap);
      }
      const timeLabel = document.getElementById('radarTimeLabel');
      if (timeLabel && frame.time) {
        const dt = new Date(frame.time * 1000).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
        timeLabel.textContent = `বৃষ্টি রাডার সময়: ${dt}`;
      }
    }

    function startRadarAnimation() {
      if (radarAnimTimer) global.clearInterval(radarAnimTimer);
      if (!radarFrames.length || !radarPlaying || currentMapMode !== 'radar') return;
      radarAnimTimer = global.setInterval(() => {
        radarFrameIdx = (radarFrameIdx + 1) % radarFrames.length;
        showRadarFrame(radarFrameIdx);
      }, 900);
    }

    async function loadRadarFrames() {
      try {
        const res = await global.WeatherModule.fetchRainViewerFrames();
        radarHost = res.host;
        radarFrames = res.frames;
        if (radarFrames.length) {
          radarFrameIdx = radarFrames.length - 1;
          if (currentMapMode === 'radar') {
            showRadarFrame(radarFrameIdx);
            startRadarAnimation();
          }
        }
      } catch (_) {
        const timeLabel = document.getElementById('radarTimeLabel');
        if (timeLabel) timeLabel.textContent = 'বৃষ্টি রাডার পাওয়া যায়নি (নদী মার্কার দেখুন)';
      }
    }

    function applyBaseTileLayer(mode) {
      if (!riskMap || !global.L) return;
      if (baseTileLayer) riskMap.removeLayer(baseTileLayer);
      if (labelTileLayer) {
        riskMap.removeLayer(labelTileLayer);
        labelTileLayer = null;
      }
      if (roadTileLayer) {
        riskMap.removeLayer(roadTileLayer);
        roadTileLayer = null;
      }
      if (mode === 'satellite') {
        baseTileLayer = global.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 18,
          attribution: 'Tiles &copy; Esri'
        }).addTo(riskMap);
        roadTileLayer = global.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 18,
          opacity: 0.72
        }).addTo(riskMap);
        labelTileLayer = global.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 18
        }).addTo(riskMap);
        if (radarTileLayer) {
          riskMap.removeLayer(radarTileLayer);
          radarTileLayer = null;
        }
      } else {
        // Esri World Street Map loads cleanly without API key or file:// 403 blocks
        baseTileLayer = global.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 18,
          attribution: 'Tiles &copy; Esri'
        }).addTo(riskMap);
        if (radarFrames.length) {
          showRadarFrame(radarFrameIdx);
          startRadarAnimation();
        }
      }
      renderZoneOverlaysOnMap();
      updateMapHud();
    }

    async function initMap() {
      const distSel = document.getElementById('riskDistrict');
      const profileDist = global.Storage.getProfile().district || 'সিলেট';
      if (distSel && !distSel.dataset.bound) {
        if (global.AgriData?.populateDistrictSelect) {
          global.AgriData.populateDistrictSelect(distSel, { includeEmpty: false, selectedValue: global.AgriData.WEATHER_LOCATIONS[profileDist] ? profileDist : 'সিলেট' });
        } else {
          distSel.value = global.AgriData.WEATHER_LOCATIONS[profileDist] ? profileDist : 'সিলেট';
        }
        distSel.dataset.bound = '1';
      }
      const dist = distSel ? distSel.value : profileDist;
      const place = global.AgriData.WEATHER_LOCATIONS[dist] || global.AgriData.WEATHER_LOCATIONS['সিলেট'];
      if (!selectedLoc) selectedLoc = { ...place, name: `${dist}, বাংলাদেশ` };

      loadFloodCommandData();
      loadAndRenderRivers(false);
      try {
        await loadLeaflet();
        const mapEl = document.getElementById('riskMap');
        if (!riskMap && mapEl) {
          riskMap = global.L.map(mapEl, { scrollWheelZoom: true, maxZoom: 18 }).setView([selectedLoc.latitude, selectedLoc.longitude], 8);
          zoneOverlayLayer = global.L.layerGroup().addTo(riskMap);
          riverMarkersLayer = global.L.layerGroup().addTo(riskMap);
          regionalWeatherLayer = global.L.layerGroup().addTo(riskMap);
          riskMarker = global.L.marker([selectedLoc.latitude, selectedLoc.longitude]).addTo(riskMap).bindPopup(selectedLoc.name);
          // Plot all 16 real Bangladesh river stations right away before async updates complete
          if (!cachedRivers.length && Array.isArray(global.WeatherModule?.BD_RIVER_STATIONS)) {
            cachedRivers = global.WeatherModule.BD_RIVER_STATIONS.map(st => ({
              ...st,
              waterLevel: null,
              discharge: null,
              basinRain3d: null,
              status: 'normal'
            }));
          }
          if (cachedRivers.length) renderRiverMarkersOnMap(cachedRivers);
          renderZoneOverlaysOnMap();
          renderRegionalWeatherPins();
          loadRadarFrames();
          updateMapHud();
        } else if (riskMap) {
          requestAnimationFrame(() => riskMap.invalidateSize());
        }
        setMapMode(currentMapMode);
      } catch (_) {
        const mapEl = document.getElementById('riskMap');
        if (mapEl) mapEl.textContent = 'মানচিত্র লোড করা যায়নি। জেলা নির্বাচন করে পূর্বাভাস দেখুন।';
      }
    }

    function updateWindyFrame() {
      const frame = document.getElementById('riskWindyFrame');
      if (!frame || !selectedLoc) return;
      const params = new URLSearchParams({
        type: 'map', location: 'coordinates', zoom: '7', overlay: currentWindyOverlay, product: 'ecmwf',
        level: 'surface', lat: String(selectedLoc.latitude), lon: String(selectedLoc.longitude), message: 'true'
      });
      frame.src = `https://embed.windy.com/embed.html?${params}`;
    }

    function setMapMode(mode) {
      currentMapMode = mode;
      document.querySelectorAll('[data-risk-map-mode]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.riskMapMode === mode);
      });
      const mapEl = document.getElementById('riskMap');
      const frame = document.getElementById('riskWindyFrame');
      const radarBar = document.getElementById('radarControlsBar');
      const windyBar = document.getElementById('windyOverlayBar');
      const legendBar = document.getElementById('mapLegendBar');

      if (mode === 'windy') {
        if (radarAnimTimer) global.clearInterval(radarAnimTimer);
        if (mapEl) mapEl.hidden = true;
        if (radarBar) radarBar.hidden = true;
        if (legendBar) legendBar.hidden = true;
        if (windyBar) windyBar.hidden = false;
        if (frame) {
          updateWindyFrame();
          frame.hidden = false;
        }
        updateMapHud();
        return;
      }

      if (frame) frame.hidden = true;
      if (windyBar) windyBar.hidden = true;
      if (legendBar) legendBar.hidden = false;
      if (mapEl) mapEl.hidden = false;
      if (radarBar) radarBar.hidden = mode !== 'radar';
      applyBaseTileLayer(mode);
      requestAnimationFrame(() => riskMap?.invalidateSize());
    }

    document.querySelectorAll('[data-risk-map-mode]').forEach(btn => {
      btn.addEventListener('click', () => setMapMode(btn.dataset.riskMapMode));
    });

    document.querySelectorAll('[data-windy-overlay]').forEach(btn => {
      btn.addEventListener('click', () => {
        currentWindyOverlay = btn.dataset.windyOverlay || 'rain';
        document.querySelectorAll('[data-windy-overlay]').forEach(b => b.classList.toggle('active', b === btn));
        updateWindyFrame();
      });
    });

    const radarPlayBtn = document.getElementById('radarPlayBtn');
    radarPlayBtn?.addEventListener('click', () => {
      radarPlaying = !radarPlaying;
      const { el, clearNode } = global.Security;
      clearNode(radarPlayBtn);
      radarPlayBtn.appendChild(el('i', { className: `fa-solid ${radarPlaying ? 'fa-pause' : 'fa-play'}`, 'aria-hidden': 'true' }));
      radarPlayBtn.appendChild(document.createTextNode(radarPlaying ? ' বিরতি' : ' চালু'));
      if (radarPlaying) startRadarAnimation();
      else if (radarAnimTimer) global.clearInterval(radarAnimTimer);
    });

    document.getElementById('refreshRiversBtn')?.addEventListener('click', () => {
      loadAndRenderRivers(true);
    });

    const distSel = document.getElementById('riskDistrict');
    if (distSel) {
      distSel.addEventListener('change', () => {
        const d = distSel.value;
        const p = global.AgriData.WEATHER_LOCATIONS[d] || global.AgriData.WEATHER_LOCATIONS['সিলেট'];
        gpsOverride = null;
        selectedLoc = { ...p, name: `${d}, বাংলাদেশ` };
        if (riskMap && riskMarker) {
          riskMarker.setLatLng([p.latitude, p.longitude]).bindPopup(selectedLoc.name);
          riskMap.setView([p.latitude, p.longitude], 10);
        }
        loadFloodCommandData();
        loadAndRenderRivers(false);
        if (currentMapMode === 'windy') updateWindyFrame();
      });
    }

    const gpsBtn = document.getElementById('riskUseGpsBtn');
    if (gpsBtn) {
      gpsBtn.addEventListener('click', async () => {
        global.AppShell?.toast('আপনার GPS অবস্থান খোঁজা হচ্ছে…');
        gpsBtn.disabled = true;
        try {
          const pos = await global.NativeBridge.getCurrentPosition();
          const { latitude, longitude, accuracy } = pos.coords;
          let areaLabel = 'আপনার বর্তমান অবস্থান';
          try {
            const geo = await global.WeatherModule.reverseGeocode(latitude, longitude);
            if (geo?.label) areaLabel = geo.label;
          } catch (_) { /* keep generic label offline */ }

          gpsOverride = { latitude, longitude, districtLabel: areaLabel };
          selectedLoc = { latitude, longitude, name: areaLabel };
          if (riskMap && riskMarker) {
            riskMarker.setLatLng([latitude, longitude]).bindPopup(areaLabel).openPopup();
            riskMap.setView([latitude, longitude], 12);
          }
          const locHeader = document.getElementById('weatherPageLocation');
          if (locHeader) locHeader.textContent = areaLabel;
          const helpEl = document.getElementById('riskMapHelp');
          if (helpEl) {
            helpEl.textContent = `${areaLabel} (±${Math.round(accuracy)} মিটার) · স্থানাঙ্ক: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
          }
          loadFloodCommandData();
          loadAndRenderRivers(false);
          renderForecastCommandTab();
          if (currentMapMode === 'windy') updateWindyFrame();
          global.AppShell?.toast(`অবস্থান পাওয়া গেছে: ${areaLabel}`, 'success');
        } catch (err) {
          global.AppShell?.toast(err?.message || 'অবস্থানের অনুমতি পাওয়া যায়নি—জেলা তালিকা ব্যবহার করুন', 'error');
        } finally {
          gpsBtn.disabled = false;
        }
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
    const isHaorProfile = global.Storage?.getProfile?.().landType === 'নিচু / হাওর জমি';
    if (isHaorProfile) {
      const haorBox = document.querySelector('.haor-meter-box');
      if (haorBox && haorBox.parentElement && !document.getElementById('haorElevatedNotice')) {
        const { el } = global.Security;
        const notice = el('div', { id: 'haorElevatedNotice', className: 'alert warning', style: 'margin-bottom:12px;' }, [
          el('i', { className: 'fa-solid fa-water', 'aria-hidden': 'true' }),
          el('div', { className: 'alert-body' }, [
            el('strong', { text: 'হাওর / নিচু জমির অগ্রাধিকার সতর্কতা' }),
            el('p', { style: 'margin-top:3px;font-size:12px;', text: 'আপনার প্রোফাইলে "নিচু / হাওর জমি" নির্বাচিত। ধান ৮০% পাকলেই আগাম কেটে উঁচু স্থানে রাখুন এবং পানি নিষ্কাশন নালা পরিষ্কার রাখুন।' })
          ])
        ]);
        const forecastTab = document.getElementById('wfForecastTab');
        if (forecastTab) forecastTab.insertBefore(notice, forecastTab.firstChild);
      }
    }
    activateTab(global.location.hash === '#flood' ? 'flood' : 'forecast');
  }

  global.ToolsPage = {
    initVerifierPage,
    initCalendarPage,
    initWeatherFloodPage
  };
})(window);

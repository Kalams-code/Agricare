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

/* ==========================================================================
   AgriCare — Real Open-Meteo Agronomic Weather, RainViewer, BWDB Rivers & GloFAS
   ========================================================================== */
(function (global) {
  'use strict';

  const RIVERS_CACHE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

  /* 16 Real Major Bangladesh River & Haor Gauge Stations (with official BWDB Danger Levels mMSL) */
  const BD_RIVER_STATIONS = [
    { id: 'surma-sylhet', name: 'সিলেট (সুরমা)', river: 'সুরমা নদী', district: 'সিলেট', lat: 24.8886, lon: 91.8697, dangerLevel: 10.80 },
    { id: 'surma-kanaighat', name: 'কানাইঘাট (সুরমা)', river: 'সুরমা নদী', district: 'সিলেট', lat: 25.0040, lon: 92.2660, dangerLevel: 12.75 },
    { id: 'surma-sunamganj', name: 'সুনামগঞ্জ (সুরমা)', river: 'সুরমা / হাওর অববাহিকা', district: 'সুনামগঞ্জ', lat: 25.0715, lon: 91.3990, dangerLevel: 7.80 },
    { id: 'jadukata-saktiarkhola', name: 'শক্তিয়ারখোলা (যাদুকাটা)', river: 'যাদুকাটা / টাঙ্গুয়ার হাওর', district: 'সুনামগঞ্জ', lat: 25.1460, lon: 91.2170, dangerLevel: 8.53 },
    { id: 'sarigowain-sarighat', name: 'সারিঘাট (সারিগোয়াইন)', river: 'সারিগোয়াইন নদী', district: 'সিলেট', lat: 25.0830, lon: 92.1160, dangerLevel: 12.35 },
    { id: 'kushiyara-sheola', name: 'শেওলা (কুশিয়ারা)', river: 'কুশিয়ারা নদী', district: 'সিলেট', lat: 24.8830, lon: 92.1830, dangerLevel: 13.05 },
    { id: 'kushiyara-sherpur', name: 'শেরপুর (কুশিয়ারা)', river: 'কুশিয়ারা / হাকালুকি', district: 'মৌলভীবাজার', lat: 24.6260, lon: 91.6820, dangerLevel: 8.55 },
    { id: 'manu-moulvibazar', name: 'মৌলভীবাজার (মনু)', river: 'মনু নদী', district: 'মৌলভীবাজার', lat: 24.4910, lon: 91.7710, dangerLevel: 11.75 },
    { id: 'khowai-habiganj', name: 'হবিগঞ্জ (খোয়াই)', river: 'খোয়াই নদী', district: 'হবিগঞ্জ', lat: 24.3830, lon: 91.4150, dangerLevel: 9.05 },
    { id: 'kangsha-jaria', name: 'জারিয়াজাঞ্জাইল (কংস)', river: 'কংস / হাওর অববাহিকা', district: 'নেত্রকোণা', lat: 25.0160, lon: 90.6500, dangerLevel: 11.00 },
    { id: 'brahmaputra-chilmari', name: 'চিলমারী (ব্রহ্মপুত্র)', river: 'ব্রহ্মপুত্র নদ', district: 'কুড়িগ্রাম', lat: 25.5540, lon: 89.6710, dangerLevel: 23.70 },
    { id: 'teesta-dalia', name: 'ডালিয়া (তিস্তা)', river: 'তিস্তা নদী', district: 'নীলফামারী', lat: 26.1740, lon: 89.0530, dangerLevel: 52.15 },
    { id: 'jamuna-bahadurabad', name: 'বাহাদুরাবাদ (যমুনা)', river: 'যমুনা নদী', district: 'জামালপুর', lat: 25.1840, lon: 89.6650, dangerLevel: 19.50 },
    { id: 'padma-rajshahi', name: 'রাজশাহী (পদ্মা)', river: 'পদ্মা নদী', district: 'রাজশাহী', lat: 24.3640, lon: 88.6000, dangerLevel: 18.05 },
    { id: 'meghna-bhairab', name: 'ভৈরব বাজার (মেঘনা)', river: 'মেঘনা নদী', district: 'কিশোরগঞ্জ', lat: 24.0480, lon: 90.9850, dangerLevel: 6.25 },
    { id: 'rupsa-khulna', name: 'খুলনা (রূপসা)', river: 'রূপসা-ভৈরব নদী', district: 'খুলনা', lat: 22.8090, lon: 89.5740, dangerLevel: 3.10 }
  ];

  function weatherDescription(code) {
    if (code === 0) return { text: 'পরিষ্কার আকাশ', icon: 'fa-sun', theme: 'theme-sunny' };
    if ([1, 2].includes(code)) return { text: 'আংশিক মেঘলা', icon: 'fa-cloud-sun', theme: 'theme-sunny' };
    if (code === 3) return { text: 'মেঘলা আকাশ', icon: 'fa-cloud', theme: 'theme-fog' };
    if ([45, 48].includes(code)) return { text: 'ঘন কুয়াশা', icon: 'fa-smog', theme: 'theme-fog' };
    if ([51, 53, 55, 56, 57].includes(code)) return { text: 'গুঁড়ি গুঁড়ি বৃষ্টি', icon: 'fa-cloud-rain', theme: 'theme-rain' };
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { text: 'বৃষ্টির সম্ভাবনা', icon: 'fa-cloud-showers-heavy', theme: 'theme-rain' };
    if ([95, 96, 99].includes(code)) return { text: 'বজ্রসহ ঝড়-বৃষ্টি', icon: 'fa-cloud-bolt', theme: 'theme-rain' };
    return { text: 'স্বাভাবিক আবহাওয়া', icon: 'fa-cloud-sun', theme: 'theme-sunny' };
  }

  function evaluateWeatherAlert(data, district) {
    const profile = global.Storage?.getProfile?.() || {};
    const isHaorLand = profile.landType === 'নিচু / হাওর জমি';
    const haorTip = isHaorLand
      ? ' [হাওর/নিচু জমি সতর্কতা: ধান ৮০% পাকামাত্রই দ্রুত কেটে উঁচু স্থানে তুলুন ও নালা পরিষ্কার রাখুন।]'
      : '';
    const haorSpeak = isHaorLand
      ? ' আপনার নিচু বা হাওর জমিতে ধান আশি শতাংশ পাকলেই দ্রুত কেটে নিন।'
      : '';

    const current = data.current || {};
    const daily = data.daily || {};
    const temp = Number(current.temperature_2m ?? 28);
    const humidity = Number(current.relative_humidity_2m ?? 70);
    const wind = Number(current.wind_speed_10m ?? 8);
    const currentCode = Number(current.weather_code ?? 1);

    const rain48h = (daily.precipitation_sum || []).slice(0, 2).reduce((s, v) => s + (Number(v) || 0), 0);
    const prob48h = Math.max(...(daily.precipitation_probability_max || [0]).slice(0, 2).map(v => Number(v) || 0));
    const maxTemp48h = Math.max(...(daily.temperature_2m_max || [temp]).slice(0, 2).map(v => Number(v) || temp));
    const minTemp48h = Math.min(...(daily.temperature_2m_min || [temp]).slice(0, 2).map(v => Number(v) || temp));
    const codes48h = [currentCode, ...(daily.weather_code || []).slice(0, 2).map(Number)];
    const hasThunder = codes48h.some(c => [95, 96, 99].includes(c));
    const hasFog = codes48h.some(c => [45, 48].includes(c));

    if (rain48h >= 35 || prob48h >= 75 || hasThunder) {
      return {
        level: 'danger',
        icon: 'fa-cloud-showers-heavy',
        title: `ভারী বৃষ্টি ও জলাবদ্ধতা সতর্কতা (${district})`,
        message: `আগামী ৪৮ ঘণ্টায় ${rain48h.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি বৃষ্টির সম্ভাবনা (${prob48h.toLocaleString('bn-BD')}%)। জমির পানি নিষ্কাশনের নালা পরিষ্কার করুন এবং ৮০% পাকা বোরো ধান দ্রুত কেটে ফেলুন।${haorTip}`,
        speak: `${district} জেলায় ভারী বৃষ্টি ও ঝড়ের আশঙ্কা রয়েছে। আগামী দুই দিনে প্রায় ${Math.round(rain48h)} মিলিমিটার বৃষ্টি হতে পারে। জমির পানি বের করে দিন এবং আশি শতাংশ পাকা ধান কেটে নিন।${haorSpeak}`
      };
    }

    if (prob48h >= 40 || rain48h >= 10) {
      return {
        level: 'warning',
        icon: 'fa-cloud-rain',
        title: `মাঝারি বৃষ্টি ও স্প্রে সতর্কতা (${district})`,
        message: `বৃষ্টির সম্ভাবনা ${prob48h.toLocaleString('bn-BD')}% (প্রায় ${rain48h.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি)। বৃষ্টির আগে জমিতে কোনো বালাইনাশক বা সার স্প্রে করবেন না—ওষুধ ধুয়ে নষ্ট হয়ে যাবে।${haorTip}`,
        speak: `${district} এলাকায় বৃষ্টির সম্ভাবনা রয়েছে। বৃষ্টির আগে জমিতে কোনো কীটনাশক বা ছত্রাকনাশক স্প্রে করবেন না।${haorSpeak}`
      };
    }

    if (maxTemp48h >= 36) {
      return {
        level: 'danger',
        icon: 'fa-temperature-high',
        title: `তাপদাহ সতর্কতা (${district})`,
        message: `সর্বোচ্চ তাপমাত্রা ${Math.round(maxTemp48h).toLocaleString('bn-BD')}°C ছাড়াতে পারে। চারা ও ফসল বাঁচাতে পড়ন্ত বিকেলে বা সন্ধ্যায় হালকা সেচ দিন এবং বীজতলায় ছায়ার ব্যবস্থা রাখুন।`,
        speak: `তাপমাত্রা ${Math.round(maxTemp48h)} ডিগ্রির বেশি হতে পারে। চারা গাছ রক্ষায় বিকেলে হালকা সেচ দিন।`
      };
    }

    if (minTemp48h <= 12 || hasFog) {
      return {
        level: 'info',
        icon: 'fa-snowflake',
        title: `শৈত্যপ্রবাহ ও ঘন কুয়াশা সতর্কতা (${district})`,
        message: `সর্বনিম্ন তাপমাত্রা ${Math.round(minTemp48h).toLocaleString('bn-BD')}°C ও কুয়াশার সম্ভাবনা। বোরো বীজতলা রাতে স্বচ্ছ পলিথিন দিয়ে ঢেকে রাখুন এবং আলু খেতে নাবী ধসা (মড়ক) রোগের নজরদারি বাড়ান।`,
        speak: `তাপমাত্রা কমে ${Math.round(minTemp48h)} ডিগ্রি ও ঘন কুয়াশা হতে পারে। রাতে বোরো বীজতলা পলিথিন দিয়ে ঢেকে রাখুন এবং আলুর মড়ক রোগ পরীক্ষা করুন।`
      };
    }

    return {
      level: isHaorLand ? 'warning' : 'success',
      icon: isHaorLand ? 'fa-water' : 'fa-sun',
      title: isHaorLand ? `হাওর ও নিচু জমি নজরদারি (${district})` : `মাঠের আবহাওয়া অনুকূল (${district})`,
      message: `বর্তমান তাপমাত্রা ${Math.round(temp).toLocaleString('bn-BD')}°C · আর্দ্রতা ${Math.round(humidity).toLocaleString('bn-BD')}% · বাতাস ${Math.round(wind).toLocaleString('bn-BD')} কিমি/ঘণ্টা। ফসল পরিচর্যা ও প্রয়োজনীয় স্প্রে করার জন্য আবহাওয়া নিরাপদ।${haorTip}`,
      speak: `${district} জেলার আবহাওয়া আজ অনুকূল। বর্তমান তাপমাত্রা ${Math.round(temp)} ডিগ্রি সেলসিয়াস। মাঠের কাজ ও স্প্রে করার জন্য আবহাওয়া নিরাপদ।${haorSpeak}`
    };
  }

  function evaluateSprayWindow(hourly) {
    const probs = (hourly?.precipitation_probability || []).slice(0, 6).map(v => Number(v) || 0);
    const winds = (hourly?.wind_speed_10m || []).slice(0, 6).map(v => Number(v) || 0);
    const maxRain = probs.length ? Math.max(...probs) : 0;
    const maxWind = winds.length ? Math.max(...winds) : 0;

    if (maxRain >= 60 || maxWind > 20) {
      return {
        level: 'danger',
        badge: 'স্থগিত করুন',
        icon: 'fa-ban',
        text: `এখন স্প্রে করবেন না! আগামী ৬ ঘণ্টায় বৃষ্টি (${maxRain.toLocaleString('bn-BD')}%) বা তীব্র বাতাস (${Math.round(maxWind).toLocaleString('bn-BD')} কিমি/ঘ.) থাকায় ঔষধ উড়ে বা ধুয়ে নষ্ট হবে।`
      };
    }
    if (maxRain >= 30 || maxWind >= 12) {
      return {
        level: 'warning',
        badge: 'সতর্কতা',
        icon: 'fa-triangle-exclamation',
        text: `মাঝারি বাতাস (${Math.round(maxWind).toLocaleString('bn-BD')} কিমি/ঘ.) বা বৃষ্টির ঝুঁকি (${maxRain.toLocaleString('bn-BD')}%) রয়েছে — বিকেলে বা শান্ত বাতাসে স্প্রে করুন।`
      };
    }
    return {
      level: 'success',
      badge: 'নিরাপদ',
      icon: 'fa-circle-check',
      text: `এখন জমিতে স্প্রে করা নিরাপদ (বৃষ্টি ${maxRain.toLocaleString('bn-BD')}%, বাতাস ${Math.round(maxWind).toLocaleString('bn-BD')} কিমি/ঘ.) — ঔষধ ধুয়ে যাবে না।`
    };
  }

  function formatHourLabelBn(isoStr) {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '';
    const h = d.getHours();
    const period = h < 6 ? 'ভোর' : h < 12 ? 'সকাল' : h < 16 ? 'দুপুর' : h < 19 ? 'বিকাল' : 'রাত';
    const hr12 = (h % 12) || 12;
    return `${period} ${hr12.toLocaleString('bn-BD')}টা`;
  }

  function evaluateAgriPrecautions(data, profile = {}) {
    const cur = data?.current || {};
    const hourly = data?.hourly || {};
    const daily = data?.daily || {};

    const crops = Array.isArray(profile?.primaryCrops) ? profile.primaryCrops : [];
    const isHaor = profile?.landType === 'নিচু / হাওর জমি';
    const hasPotatoOrTomato = crops.some(c => ['আলু', 'টমেটো'].includes(c));
    const hasRice = crops.includes('ধান') || !crops.length;

    const temp = Number(cur.temperature_2m ?? 26);
    const dewPoint = Number(cur.dew_point_2m ?? (temp - 4));
    const humidity = Number(cur.relative_humidity_2m ?? 75);
    const gusts = Number(cur.wind_gusts_10m ?? cur.wind_speed_10m ?? 10);
    const cloudCover = Number(cur.cloud_cover ?? 30);
    const minTempTonight = Number(daily.temperature_2m_min?.[0] ?? temp - 4);
    const rain48h = (daily.precipitation_sum || []).slice(0, 2).reduce((s, v) => s + (Number(v) || 0), 0);
    const rain24Prob = Number(daily.precipitation_probability_max?.[0] ?? 0);
    const et0 = Number(daily.et0_fao_evapotranspiration?.[0] ?? 3.5);
    const uvMax = Number(daily.uv_index_max?.[0] ?? 6);
    const soilRaw = Number(hourly.soil_moisture_0_to_1cm?.[0]);
    const soilPct = Number.isFinite(soilRaw) ? Math.round(soilRaw * 100) : null;

    // 1. Best 3-Hour Spray Slot across next 24h
    const times = hourly.time || [];
    const hRain = hourly.precipitation_probability || [];
    const hWind = hourly.wind_speed_10m || [];
    let bestStartIdx = -1;
    let bestScore = Infinity;
    for (let i = 0; i <= Math.min(times.length - 3, 21); i += 1) {
      const slotRain = Math.max(Number(hRain[i]) || 0, Number(hRain[i + 1]) || 0, Number(hRain[i + 2]) || 0);
      const slotWind = Math.max(Number(hWind[i]) || 0, Number(hWind[i + 1]) || 0, Number(hWind[i + 2]) || 0);
      if (slotRain <= 25 && slotWind <= 14) {
        const score = slotRain * 2 + slotWind * 3;
        if (score < bestScore) {
          bestScore = score;
          bestStartIdx = i;
        }
      }
    }
    const sprayCard = bestStartIdx >= 0
      ? {
        level: 'success',
        icon: 'fa-spray-can-sparkles',
        title: 'কীটনাশক স্প্রে সময়সূচি',
        badge: 'সেরা সময় পাওয়া গেছে',
        body: `আগামী ২৪ ঘণ্টায় ${formatHourLabelBn(times[bestStartIdx])} – ${formatHourLabelBn(times[bestStartIdx + 2])} স্প্রে করার সবচেয়ে নিরাপদ সময়। ঝড়ো হাওয়া (${Math.round(gusts).toLocaleString('bn-BD')} কিমি/ঘ.) এড়িয়ে পরিষ্কার পাতায় স্প্রে করুন।`
      }
      : {
        level: 'danger',
        icon: 'fa-ban',
        title: 'কীটনাশক স্প্রে সময়সূচি',
        badge: 'আজ বিরত থাকুন',
        body: `আগামী ২৪ ঘণ্টায় বৃষ্টির ঝুঁকি (${rain24Prob.toLocaleString('bn-BD')}%) বা দমকা বাতাস বেশি—আজ স্প্রে করলে ওষুধ ধুয়ে যাবে। আবহাওয়া শান্ত হওয়া পর্যন্ত অপেক্ষা করুন।`
      };

    // 2. Live Fungal / Blight Risk (Humidity + Dew-Point Spread + Night Temp)
    const dewSpread = temp - dewPoint;
    const highFungalRisk = humidity >= 85 && dewSpread <= 2.5 && minTempTonight >= 10 && minTempTonight <= 24;
    const modFungalRisk = !highFungalRisk && (humidity >= 78 || dewSpread <= 3.5);
    const cropWarningTarget = hasPotatoOrTomato
      ? 'আলু ও টমেটো খেতে নাবী ধসা (Late Blight)'
      : hasRice
        ? 'ধান খেতে ব্লাস্ট (Blast) ও খোলপোড়া'
        : 'ফসলে ছত্রাকজনিত পাতা দাগ';

    const fungalCard = highFungalRisk
      ? {
        level: 'danger',
        icon: 'fa-bacteria',
        title: 'রোগ ও ছত্রাকের ঝুঁকি',
        badge: 'উচ্চ ঝুঁকি',
        body: `আর্দ্রতা ${Math.round(humidity).toLocaleString('bn-BD')}% ও শিশিরাঙ্ক পার্থক্য মাত্র ${dewSpread.toFixed(1)}°C (রাতের তাপমাত্রা ${Math.round(minTempTonight).toLocaleString('bn-BD')}°C)। ${cropWarningTarget}-এর ঝুঁকি খুব বেশি—সকালবেলা ক্ষেত পরীক্ষা করুন এবং সেচ কমিয়ে দিন।`
      }
      : modFungalRisk
        ? {
          level: 'warning',
          icon: 'fa-shield-virus',
          title: 'রোগ ও ছত্রাকের ঝুঁকি',
          badge: 'মাঝারি ঝুঁকি',
          body: `বাতাসে আর্দ্রতা ${Math.round(humidity).toLocaleString('bn-BD')}% থাকায় পাতায় শিশির জমতে পারে। ${cropWarningTarget} এড়াতে জমির আগাছা পরিষ্কার ও আলো-বাতাস চলাচল নিশ্চিত করুন।`
        }
        : {
          level: 'success',
          icon: 'fa-leaf',
          title: 'রোগ ও ছত্রাকের ঝুঁকি',
          badge: 'কম ঝুঁকি',
          body: `আর্দ্রতা ও শিশিরাঙ্ক অনুকূল (${Math.round(humidity).toLocaleString('bn-BD')}%)—ছত্রাকজনিত রোগ ছড়ানোর প্রবণতা বর্তমানে কম।`
        };

    // 3. Smart Irrigation & Urea Top-Dressing Guide (ET0 + Soil Moisture + 48h Rain)
    let irrigationCard;
    if (rain48h >= 15) {
      irrigationCard = {
        level: 'info',
        icon: 'fa-droplet-slash',
        title: 'স্মার্ট সেচ ও সার প্রয়োগ',
        badge: 'সেচ বন্ধ রাখুন',
        body: `আগামী ৪৮ ঘণ্টায় প্রায় ${Math.round(rain48h).toLocaleString('bn-BD')} মিমি বৃষ্টির সম্ভাবনা আছে—আজ সেচ দেবেন না (ডিজেল/বিদ্যুৎ সাশ্রয় হবে) এবং বৃষ্টির আগে ইউরিয়া উপরি-প্রয়োগ স্থগিত রাখুন।`
      };
    } else if ((soilPct !== null && soilPct < 22) || et0 >= 4.2) {
      irrigationCard = {
        level: 'warning',
        icon: 'fa-faucet-drip',
        title: 'স্মার্ট সেচ ও সার প্রয়োগ',
        badge: 'সেচ প্রয়োজন',
        body: `দৈনিক বাষ্পীভবন বেশি (${et0.toFixed(1)} মিমি)${soilPct !== null ? ` ও উপরের মাটির আর্দ্রতা ${soilPct.toLocaleString('bn-BD')}%` : ''}—বিকেলে হালকা সেচ দিয়ে মাটিতে রস থাকলে সুষম ইউরিয়া/পটাশ প্রয়োগ করুন।`
      };
    } else {
      irrigationCard = {
        level: 'success',
        icon: 'fa-seedling',
        title: 'স্মার্ট সেচ ও সার প্রয়োগ',
        badge: 'মাটিতে রস আছে',
        body: `বাষ্পীভবন স্বাভাবিক (${et0.toFixed(1)} মিমি/দিন)${soilPct !== null ? ` ও মাটির আর্দ্রতা ${soilPct.toLocaleString('bn-BD')}%` : ''}। জমিতে ছিপছিপে রস থাকায় আজ অতিরিক্ত সেচের প্রয়োজন নেই; বিকেলে সার প্রয়োগ করা যাবে।`
      };
    }

    // 4. Harvest & Drying Advisory
    const goodDrying = cloudCover <= 45 && rain24Prob < 30 && humidity < 80;
    const harvestCard = goodDrying
      ? {
        level: 'success',
        icon: 'fa-sun',
        title: 'ফসল শুকানো ও সংগ্রহ',
        badge: 'রোদে শুকানো উপযোগী',
        body: `আকাশ পরিষ্কার (${Math.round(100 - cloudCover).toLocaleString('bn-BD')}% রোদ, UV ${uvMax.toFixed(0)}) ও বৃষ্টির ঝুঁকি কম—ধান, মরিচ বা বীজ শুকানো এবং ফসল কাটার জন্য চমৎকার দিন।${isHaor ? ' (হাওরের ৮০% পাকা ধান দ্রুত কাটুন)' : ''}`
      }
      : {
        level: rain24Prob >= 50 ? 'danger' : 'warning',
        icon: 'fa-cloud-sun-rain',
        title: 'ফসল শুকানো ও সংগ্রহ',
        badge: rain24Prob >= 50 ? 'ফসল ঢেকে রাখুন' : 'সতর্ক থাকুন',
        body: `মেঘলা আকাশ (${Math.round(cloudCover).toLocaleString('bn-BD')}%) বা বৃষ্টির সম্ভাবনা (${rain24Prob.toLocaleString('bn-BD')}%) রয়েছে। মাড়াইকৃত ধান ও ফসল পলিথিন/ত্রিপল দিয়ে নিরাপদে ঢেকে রাখুন।${isHaor ? ' নিচু/হাওর জমিতে ৮০% পাকা ধান ফেলে রাখবেন না।' : ''}`
      };

    const cards = [sprayCard, fungalCard, irrigationCard, harvestCard];
    const speakText = cards.map(c => `${c.title}: ${c.body}`).join(' ');
    return { cards, speakText };
  }

  function renderWeatherAlertCard(container, alertObj) {
    if (!container) return;
    const { el, clearNode } = global.Security;
    clearNode(container);
    container.className = `alert ${alertObj.level}`;

    const icon = el('i', { className: `fa-solid ${alertObj.icon}`, 'aria-hidden': 'true' });
    const body = el('div', { className: 'alert-body' }, [
      el('div', {}, [
        el('strong', { text: `${alertObj.title}: ` }),
        document.createTextNode(alertObj.message)
      ]),
      el('button', {
        type: 'button',
        className: 'alert-speak-btn',
        onClick: () => global.VoiceModule?.speakBengali(alertObj.speak)
      }, [
        el('i', { className: 'fa-solid fa-volume-high', 'aria-hidden': 'true' }),
        ' শুনুন'
      ])
    ]);

    container.appendChild(icon);
    container.appendChild(body);
  }

  async function fetchDistrictWeather(district, coordsOverride = null) {
    const place = coordsOverride && Number.isFinite(coordsOverride.latitude) && Number.isFinite(coordsOverride.longitude)
      ? coordsOverride
      : (global.AgriData.WEATHER_LOCATIONS[district] || global.AgriData.WEATHER_LOCATIONS['সিলেট']);
    const cacheKey = coordsOverride ? `${district}:${place.latitude.toFixed(2)},${place.longitude.toFixed(2)}` : district;

    if (!global.Storage.isAppOnline()) {
      const cached = global.Storage.getWeatherCache(cacheKey) || global.Storage.getWeatherCache(district);
      if (cached?.data) return { data: cached.data, fromCache: true };
      throw new Error('Offline mode');
    }

    const params = new URLSearchParams({
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,dew_point_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,cloud_cover,surface_pressure',
      hourly: 'temperature_2m,relative_humidity_2m,dew_point_2m,precipitation_probability,precipitation,wind_speed_10m,weather_code,uv_index,soil_moisture_0_to_1cm',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,uv_index_max,et0_fao_evapotranspiration,sunrise,sunset',
      forecast_hours: '24',
      forecast_days: '7',
      timezone: 'Asia/Dhaka'
    });
    const url = `https://api.open-meteo.com/v1/forecast?${params}`;
    try {
      const res = await global.NativeBridge.httpGet(url, { Accept: 'application/json' }, 9500);
      if (!res.ok) throw new Error('Open-Meteo HTTP error');
      const json = typeof res.data === 'object' && res.data ? res.data : JSON.parse(res.text);
      global.Storage.setWeatherCache(cacheKey, json);
      return { data: json, fromCache: false };
    } catch (err) {
      const cached = global.Storage.getWeatherCache(cacheKey) || global.Storage.getWeatherCache(district);
      if (cached?.data) return { data: cached.data, fromCache: true };
      throw err;
    }
  }

  async function fetchFloodDischarge(latitude, longitude) {
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      daily: 'river_discharge,river_discharge_mean,river_discharge_max',
      forecast_days: '7'
    });
    const url = `https://flood-api.open-meteo.com/v1/flood?${params}`;
    const res = await global.NativeBridge.httpGet(url, { Accept: 'application/json' }, 9500);
    if (!res.ok) throw new Error('GloFAS HTTP error');
    return typeof res.data === 'object' && res.data ? res.data : JSON.parse(res.text);
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const toRad = d => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function normalizeRiverStation(raw, idx) {
    if (!raw || typeof raw !== 'object') return null;
    const lat = Number(raw.lat ?? raw.latitude ?? raw.station_lat);
    const lon = Number(raw.lon ?? raw.lng ?? raw.longitude ?? raw.station_lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

    const wl = Number(raw.water_level ?? raw.current_level ?? raw.waterLevel ?? raw.wl ?? raw.latest_wl);
    const dl = Number(raw.danger_level ?? raw.dangerLevel ?? raw.dl);
    const prevWl = Number(raw.previous_level ?? raw.prev_wl ?? raw.wl_24h_ago);
    let change24h = Number(raw.change_24h ?? raw.change24h ?? raw.diff_24h ?? raw.water_level_change);
    if (!Number.isFinite(change24h) && Number.isFinite(wl) && Number.isFinite(prevWl)) {
      change24h = Number((wl - prevWl).toFixed(2));
    }

    let status = String(raw.status || raw.flood_status || '').toLowerCase();
    if (!status && Number.isFinite(wl) && Number.isFinite(dl) && dl > 0) {
      if (wl >= dl + 1.0) status = 'severe';
      else if (wl >= dl) status = 'flood';
      else if (wl >= dl - 0.5) status = 'warning';
      else status = 'normal';
    }
    if (!['normal', 'warning', 'flood', 'severe'].includes(status)) {
      status = /severe/i.test(status) ? 'severe'
        : /flood|danger|above/i.test(status) ? 'flood'
          : /warn|rising/i.test(status) ? 'warning'
            : 'normal';
    }

    return {
      id: String(raw.id ?? raw.station_id ?? `st-${idx}`),
      name: String(raw.name_bn || raw.station_name_bn || raw.name || raw.station_name || raw.station || 'নদী স্টেশন'),
      river: String(raw.river_bn || raw.river_name_bn || raw.river || raw.river_name || ''),
      district: String(raw.district_bn || raw.district || ''),
      lat,
      lon,
      waterLevel: Number.isFinite(wl) ? wl : null,
      dangerLevel: Number.isFinite(dl) && dl > 0 ? dl : null,
      change24h: Number.isFinite(change24h) ? change24h : null,
      status,
      unit: String(raw.unit || 'mMSL')
    };
  }

  async function fetchBangladeshRivers(forceRefresh = false, centerLat = 24.8949, centerLon = 91.8687) {
    const cached = global.Storage?.getRiversCache?.();
    if (!forceRefresh && cached && (Date.now() - cached.fetchedAt) < RIVERS_CACHE_TTL_MS && cached.stations.length) {
      return { stations: cached.stations, fromCache: true, fetchedAt: cached.fetchedAt, sourceType: cached.sourceType || 'glofas' };
    }

    // 1. Try BWDB/FFWC REST endpoint quickly (4s timeout)
    try {
      const res = await global.NativeBridge.httpGet('https://mcp.shohag.one/api/rivers', { Accept: 'application/json' }, 4000);
      if (res.ok) {
        const json = typeof res.data === 'object' && res.data ? res.data : JSON.parse(res.text);
        const list = Array.isArray(json)
          ? json
          : Array.isArray(json?.stations)
            ? json.stations
            : Array.isArray(json?.rivers)
              ? json.rivers
              : Array.isArray(json?.data)
                ? json.data
                : [];
        const normalized = list.map((s, idx) => normalizeRiverStation(s, idx)).filter(Boolean);
        if (normalized.length) {
          global.Storage?.setRiversCache?.(normalized);
          return { stations: normalized, fromCache: false, fetchedAt: Date.now(), sourceType: 'bwdb' };
        }
      }
    } catch (_) {
      // Fall through cleanly to multi-station live GloFAS + Open-Meteo river monitoring
    }

    // 2. Fallback: Live Open-Meteo GloFAS discharge + 3-day basin rain for nearest real BD river stations
    const nearestTargets = BD_RIVER_STATIONS
      .map(st => ({ ...st, distanceKm: haversineKm(centerLat, centerLon, st.lat, st.lon) }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 6);

    const enriched = await Promise.all(nearestTargets.map(async st => {
      try {
        const [floodRes, rainRes] = await Promise.allSettled([
          fetchFloodDischarge(st.lat, st.lon),
          global.NativeBridge.httpGet(
            `https://api.open-meteo.com/v1/forecast?latitude=${st.lat}&longitude=${st.lon}&daily=precipitation_sum&forecast_days=3&timezone=Asia%2FDhaka`,
            { Accept: 'application/json' },
            7000
          ).then(r => (typeof r.data === 'object' && r.data ? r.data : JSON.parse(r.text)))
        ]);

        let discharge = null;
        let meanDischarge = null;
        let dischargeTrendPct = null;
        if (floodRes.status === 'fulfilled' && floodRes.value?.daily) {
          const d = floodRes.value.daily;
          const cur = Number(d.river_discharge?.[0] ?? d.river_discharge_max?.[0]);
          const tomorrow = Number(d.river_discharge?.[1] ?? cur);
          const mean = Number(d.river_discharge_mean?.[0] ?? cur);
          if (Number.isFinite(cur)) {
            discharge = Number(cur.toFixed(1));
            meanDischarge = Number.isFinite(mean) && mean > 0 ? Number(mean.toFixed(1)) : discharge;
            if (Number.isFinite(tomorrow) && cur > 0) {
              dischargeTrendPct = Number((((tomorrow - cur) / cur) * 100).toFixed(1));
            }
          }
        }

        let basinRain3d = null;
        if (rainRes.status === 'fulfilled' && Array.isArray(rainRes.value?.daily?.precipitation_sum)) {
          basinRain3d = Number(rainRes.value.daily.precipitation_sum.reduce((s, v) => s + (Number(v) || 0), 0).toFixed(1));
        }

        const ratio = (discharge !== null && meanDischarge > 0) ? (discharge / meanDischarge) : 1;
        const status = (ratio >= 1.7 || (basinRain3d !== null && basinRain3d >= 60))
          ? 'flood'
          : (ratio >= 1.25 || (basinRain3d !== null && basinRain3d >= 25))
            ? 'warning'
            : 'normal';

        return {
          ...st,
          waterLevel: null,
          discharge,
          meanDischarge,
          dischargeTrendPct,
          basinRain3d,
          change24h: null,
          status,
          unit: 'm³/s'
        };
      } catch (_) {
        return { ...st, waterLevel: null, discharge: null, status: 'normal', unit: 'm³/s' };
      }
    }));

    const validEnriched = enriched.filter(s => s.discharge !== null || s.basinRain3d !== null);
    if (validEnriched.length) {
      global.Storage?.setRiversCache?.(validEnriched);
      return { stations: validEnriched, fromCache: false, fetchedAt: Date.now(), sourceType: 'glofas' };
    }
    if (cached?.stations?.length) {
      return { stations: cached.stations, fromCache: true, fetchedAt: cached.fetchedAt, sourceType: 'cache' };
    }
    return { stations: BD_RIVER_STATIONS.slice(0, 6), fromCache: false, fetchedAt: Date.now(), sourceType: 'reference' };
  }

  function getNearestRivers(stations, lat, lon, limit = 8) {
    if (!Array.isArray(stations) || !Number.isFinite(lat) || !Number.isFinite(lon)) return [];
    return stations
      .map(st => ({ ...st, distanceKm: haversineKm(lat, lon, st.lat, st.lon) }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, limit);
  }

  const BD_WEATHER_HUBS = [
    { name: 'ঢাকা', lat: 23.8103, lon: 90.4125 },
    { name: 'সিলেট', lat: 24.8949, lon: 91.8687 },
    { name: 'সুনামগঞ্জ', lat: 25.0658, lon: 91.3950 },
    { name: 'চট্টগ্রাম', lat: 22.3569, lon: 91.7832 },
    { name: 'রাজশাহী', lat: 24.3745, lon: 88.6042 },
    { name: 'রংপুর', lat: 25.7439, lon: 89.2752 },
    { name: 'খুলনা', lat: 22.8456, lon: 89.5403 },
    { name: 'বরিশাল', lat: 22.7010, lon: 90.3535 },
    { name: 'ময়মনসিংহ', lat: 24.7471, lon: 90.4203 },
    { name: 'কক্সবাজার', lat: 21.4272, lon: 92.0058 }
  ];

  async function fetchRegionalWeatherPins() {
    const lats = BD_WEATHER_HUBS.map(h => h.lat).join(',');
    const lons = BD_WEATHER_HUBS.map(h => h.lon).join(',');
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,weather_code,relative_humidity_2m,wind_speed_10m&daily=precipitation_probability_max&forecast_days=1&timezone=Asia%2FDhaka`;
    const res = await global.NativeBridge.httpGet(url, { Accept: 'application/json' }, 8500);
    if (!res.ok) throw new Error('Regional weather unavailable');
    const json = typeof res.data === 'object' && res.data ? res.data : JSON.parse(res.text);
    const arr = Array.isArray(json) ? json : [json];
    return BD_WEATHER_HUBS.map((hub, i) => {
      const item = arr[i] || {};
      const cur = item.current || {};
      const daily = item.daily || {};
      return {
        ...hub,
        temp: Number.isFinite(Number(cur.temperature_2m)) ? Math.round(cur.temperature_2m) : null,
        humidity: Number.isFinite(Number(cur.relative_humidity_2m)) ? Math.round(cur.relative_humidity_2m) : null,
        wind: Number.isFinite(Number(cur.wind_speed_10m)) ? Math.round(cur.wind_speed_10m) : null,
        rainProb: Number.isFinite(Number(daily.precipitation_probability_max?.[0])) ? Math.round(daily.precipitation_probability_max[0]) : 0,
        desc: weatherDescription(cur.weather_code)
      };
    }).filter(p => p.temp !== null);
  }

  async function fetchRainViewerFrames() {
    const res = await global.NativeBridge.httpGet('https://api.rainviewer.com/public/weather-maps.json', { Accept: 'application/json' }, 8000);
    if (!res.ok) throw new Error('RainViewer unavailable');
    const json = typeof res.data === 'object' && res.data ? res.data : JSON.parse(res.text);
    const host = json?.host || 'https://tilecache.rainviewer.com';
    const past = Array.isArray(json?.radar?.past) ? json.radar.past : [];
    return { host, frames: past };
  }

  async function reverseGeocode(latitude, longitude) {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(latitude)}&lon=${encodeURIComponent(longitude)}&accept-language=bn`;
    const res = await global.NativeBridge.httpGet(url, { Accept: 'application/json' }, 8000);
    if (!res.ok) throw new Error('Nominatim unavailable');
    const nom = typeof res.data === 'object' && res.data ? res.data : JSON.parse(res.text);
    const addr = nom?.address || {};
    const area = addr.suburb || addr.village || addr.town || addr.county || addr.state_district || '';
    const district = addr.state_district || addr.city || addr.state || '';
    const label = [area, district].filter((v, i, arr) => v && arr.indexOf(v) === i).join(', ');
    return {
      label: label || nom?.display_name?.split(',').slice(0, 2).join(', ') || 'আপনার বর্তমান অবস্থান',
      displayName: nom?.display_name || ''
    };
  }

  async function loadHomeWeather() {
    const profile = global.Storage.getProfile();
    const district = profile.district;
    const tempEl = document.getElementById('homeTemperature');
    const locEl = document.getElementById('homeWeatherLocation');
    const alertBox = document.getElementById('homeWeatherAlert');

    if (!district) {
      if (tempEl) tempEl.textContent = '—';
      if (locEl) locEl.textContent = 'প্রোফাইলে জেলা নির্বাচন করুন';
      if (alertBox) alertBox.hidden = true;
      return;
    }

    if (locEl) locEl.textContent = `${district} · Open-Meteo`;

    try {
      const { data, fromCache } = await fetchDistrictWeather(district);
      const val = data.current?.temperature_2m;
      if (tempEl && typeof val === 'number') {
        tempEl.textContent = Math.round(val).toLocaleString('bn-BD');
      }
      if (locEl) {
        locEl.textContent = fromCache ? `${district} · অফলাইন ক্যাশ` : `${district} · লাইভ`;
      }
      if (alertBox) {
        renderWeatherAlertCard(alertBox, evaluateWeatherAlert(data, district));
      }
    } catch (_) {
      if (tempEl) tempEl.textContent = '—';
      if (locEl) locEl.textContent = `${district} · অফলাইন`;
      if (alertBox) {
        renderWeatherAlertCard(alertBox, {
          level: 'info',
          icon: 'fa-wifi',
          title: `অফলাইন আবহাওয়া বার্তা (${district})`,
          message: 'ইন্টারনেট সংযোগ না থাকায় লাইভ Open-Meteo ডেটা আনা যায়নি। অনলাইন হলেই স্বয়ংক্রিয় সতর্কতা দেখানো হবে।',
          speak: 'ইন্টারনেট সংযোগ না থাকায় আবহাওয়া তথ্য আনা যায়নি। অনলাইনে এলে পুনরায় চেষ্টা করুন।'
        });
      }
    }
  }

  global.WeatherModule = {
    BD_RIVER_STATIONS,
    weatherDescription,
    evaluateWeatherAlert,
    evaluateSprayWindow,
    evaluateAgriPrecautions,
    fetchDistrictWeather,
    fetchFloodDischarge,
    fetchBangladeshRivers,
    getNearestRivers,
    fetchRegionalWeatherPins,
    fetchRainViewerFrames,
    reverseGeocode,
    loadHomeWeather
  };
})(window);

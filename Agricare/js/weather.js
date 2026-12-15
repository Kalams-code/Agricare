/* ==========================================================================
   AgriCare — Real Open-Meteo Weather & Dynamic Weather Alert Engine
   ========================================================================== */
(function (global) {
  'use strict';

  function weatherDescription(code) {
    if (code === 0) return { text: 'পরিষ্কার আকাশ', icon: 'fa-sun' };
    if ([1, 2].includes(code)) return { text: 'আংশিক মেঘলা', icon: 'fa-cloud-sun' };
    if (code === 3) return { text: 'মেঘলা আকাশ', icon: 'fa-cloud' };
    if ([45, 48].includes(code)) return { text: 'ঘন কুয়াশা', icon: 'fa-smog' };
    if ([51, 53, 55, 56, 57].includes(code)) return { text: 'গুঁড়ি গুঁড়ি বৃষ্টি', icon: 'fa-cloud-rain' };
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { text: 'বৃষ্টির সম্ভাবনা', icon: 'fa-cloud-showers-heavy' };
    if ([95, 96, 99].includes(code)) return { text: 'বজ্রসহ ঝড়-বৃষ্টি', icon: 'fa-cloud-bolt' };
    return { text: 'স্বাভাবিক আবহাওয়া', icon: 'fa-cloud-sun' };
  }

  function evaluateWeatherAlert(data, district) {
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
        message: `আগামী ৪৮ ঘণ্টায় ${rain48h.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি বৃষ্টির সম্ভাবনা (${prob48h.toLocaleString('bn-BD')}%)। জমির পানি নিষ্কাশনের নালা পরিষ্কার করুন এবং ৮০% পাকা বোরো ধান দ্রুত কেটে ফেলুন।`,
        speak: `${district} জেলায় ভারী বৃষ্টি ও ঝড়ের আশঙ্কা রয়েছে। আগামী দুই দিনে প্রায় ${Math.round(rain48h)} মিলিমিটার বৃষ্টি হতে পারে। জমির পানি বের করে দিন এবং আশি শতাংশ পাকা ধান কেটে নিন।`
      };
    }

    if (prob48h >= 40 || rain48h >= 10) {
      return {
        level: 'warning',
        icon: 'fa-cloud-rain',
        title: `মাঝারি বৃষ্টি ও স্প্রে সতর্কতা (${district})`,
        message: `বৃষ্টির সম্ভাবনা ${prob48h.toLocaleString('bn-BD')}% (প্রায় ${rain48h.toLocaleString('bn-BD', { maximumFractionDigits: 1 })} মিমি)। বৃষ্টির আগে জমিতে কোনো বালাইনাশক বা সার স্প্রে করবেন না—ওষুধ ধুয়ে নষ্ট হয়ে যাবে।`,
        speak: `${district} এলাকায় বৃষ্টির সম্ভাবনা রয়েছে। বৃষ্টির আগে জমিতে কোনো কীটনাশক বা ছত্রাকনাশক স্প্রে করবেন না।`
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
      level: 'success',
      icon: 'fa-sun',
      title: `মাঠের আবহাওয়া অনুকূল (${district})`,
      message: `বর্তমান তাপমাত্রা ${Math.round(temp).toLocaleString('bn-BD')}°C · আর্দ্রতা ${Math.round(humidity).toLocaleString('bn-BD')}% · বাতাস ${Math.round(wind).toLocaleString('bn-BD')} কিমি/ঘণ্টা। ফসল পরিচর্যা ও প্রয়োজনীয় স্প্রে করার জন্য আবহাওয়া নিরাপদ।`,
      speak: `${district} জেলার আবহাওয়া আজ অনুকূল। বর্তমান তাপমাত্রা ${Math.round(temp)} ডিগ্রি সেলসিয়াস। মাঠের কাজ ও স্প্রে করার জন্য আবহাওয়া নিরাপদ।`
    };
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
        ' 🔊 শুনুন'
      ])
    ]);

    container.appendChild(icon);
    container.appendChild(body);
  }

  async function fetchDistrictWeather(district) {
    const place = global.AgriData.WEATHER_LOCATIONS[district] || global.AgriData.WEATHER_LOCATIONS['সিলেট'];
    if (!global.Storage.isAppOnline()) {
      const cached = global.Storage.getWeatherCache(district);
      if (cached?.data) return { data: cached.data, fromCache: true };
      throw new Error('Offline mode');
    }
    const params = new URLSearchParams({
      latitude: place.latitude,
      longitude: place.longitude,
      current: 'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max',
      forecast_days: '7',
      timezone: 'Asia/Dhaka'
    });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: controller.signal });
      if (!res.ok) throw new Error('Open-Meteo HTTP error');
      const json = await res.json();
      global.Storage.setWeatherCache(district, json);
      return { data: json, fromCache: false };
    } catch (err) {
      const cached = global.Storage.getWeatherCache(district);
      if (cached?.data) return { data: cached.data, fromCache: true };
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function loadHomeWeather() {
    const profile = global.Storage.getProfile();
    const district = profile.district || 'সিলেট';
    const tempEl = document.getElementById('homeTemperature');
    const locEl = document.getElementById('homeWeatherLocation');
    const alertBox = document.getElementById('homeWeatherAlert');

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

  async function loadSevenDayWeather() {
    const profile = global.Storage.getProfile();
    const district = profile.district || 'সিলেট';
    const listEl = document.getElementById('weatherForecastList');
    const locHeader = document.getElementById('weatherPageLocation');
    const curTempEl = document.getElementById('weatherCurrentTemperature');
    const curCondEl = document.getElementById('weatherCurrentCondition');
    if (!listEl) return;

    if (locHeader) locHeader.textContent = `${district}, বাংলাদেশ`;
    const { el, clearNode } = global.Security;
    clearNode(listEl);
    listEl.appendChild(el('div', { className: 'muted', style: 'padding:20px;text-align:center;', text: 'আগামী ৭ দিনের পূর্বাভাস লোড হচ্ছে…' }));

    try {
      const { data } = await fetchDistrictWeather(district);
      const daily = data.daily;
      if (curTempEl) curTempEl.textContent = `${Math.round(data.current.temperature_2m).toLocaleString('bn-BD')}°C`;
      if (curCondEl) curCondEl.textContent = weatherDescription(data.current.weather_code).text;

      clearNode(listEl);
      daily.time.forEach((dayStr, index) => {
        const date = new Date(`${dayStr}T12:00:00Z`);
        const desc = weatherDescription(daily.weather_code[index]);
        const weekday = index === 0 ? 'আজ' : new Intl.DateTimeFormat('bn-BD', { weekday: 'long', timeZone: 'UTC' }).format(date);
        const dayDate = new Intl.DateTimeFormat('bn-BD', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date);
        const high = Math.round(daily.temperature_2m_max[index]).toLocaleString('bn-BD');
        const low = Math.round(daily.temperature_2m_min[index]).toLocaleString('bn-BD');
        const rain = daily.precipitation_probability_max?.[index];

        const row = el('div', { className: 'weather-day-row' }, [
          el('div', { style: 'font-size:13px;font-weight:700;' }, [
            weekday,
            el('span', { style: 'display:block;font-size:10.5px;font-weight:500;color:var(--muted);', text: `${dayDate} · ${desc.text}` })
          ]),
          el('i', { className: `fa-solid ${desc.icon}`, style: 'text-align:center;color:var(--green);font-size:19px;', 'aria-hidden': 'true' }),
          el('div', { style: 'display:flex;justify-content:center;gap:8px;font-size:13px;font-weight:700;' }, [
            el('span', { text: `${high}°` }),
            el('span', { style: 'color:var(--muted-light);font-weight:500;', text: `${low}°` })
          ]),
          el('span', { style: 'display:flex;align-items:center;justify-content:flex-end;gap:4px;color:var(--blue);font-size:11px;font-weight:700;' }, [
            el('i', { className: 'fa-solid fa-droplet', 'aria-hidden': 'true' }),
            typeof rain === 'number' ? `${rain.toLocaleString('bn-BD')}%` : '—'
          ])
        ]);
        listEl.appendChild(row);
      });
    } catch (_) {
      if (curTempEl) curTempEl.textContent = '—°C';
      if (curCondEl) curCondEl.textContent = 'আবহাওয়া লোড করা যায়নি';
      clearNode(listEl);
      listEl.appendChild(el('div', { className: 'alert danger', style: 'margin:0;' }, [
        el('i', { className: 'fa-solid fa-wifi', 'aria-hidden': 'true' }),
        el('div', {}, [
          'ইন্টারনেট সংযোগ না থাকায় পূর্বাভাস আনা যায়নি। ',
          el('button', { type: 'button', className: 'secondary-btn', style: 'margin-top:8px;', text: 'আবার চেষ্টা করুন', onClick: loadSevenDayWeather })
        ])
      ]));
    }
  }

  global.WeatherModule = {
    weatherDescription,
    evaluateWeatherAlert,
    fetchDistrictWeather,
    loadHomeWeather,
    loadSevenDayWeather
  };
})(window);

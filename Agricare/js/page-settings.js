/* AgriCare settings page: preferences, AI, account sync, and privacy controls. */
(function (global) {
  'use strict';

  function initSettingsPage() {
    const languageSelect = document.getElementById('settingsLanguage');
    const sunlightToggle = document.getElementById('settingsSunlightToggle');
    const aiConsentInput = document.getElementById('agricareAiConsent');
    const consentStatus = document.getElementById('privacyConsentStatus');
    const revokeConsentButton = document.getElementById('revokeConsentBtn');
    const wipeButton = document.getElementById('wipeAllDataBtn');
    const dataStatus = document.getElementById('settingsDataStatus');
    const voiceSelect = document.getElementById('voiceSelect');
    const voiceRateButtons = [...document.querySelectorAll('[data-voice-rate]')];
    const testVoiceBtn = document.getElementById('testVoiceBtn');
    const stopTestVoiceBtn = document.getElementById('stopTestVoiceBtn');
    const installVoicePackBtn = document.getElementById('installVoicePackBtn');
    const voiceStatusEl = document.getElementById('voiceSettingsStatus');

    async function populateVoiceSelector() {
      if (!voiceSelect || !global.VoiceModule?.getRankedBengaliVoicesAsync) return;
      const prefs = global.Storage.getVoicePrefs();
      const ranked = await global.VoiceModule.getRankedBengaliVoicesAsync();
      const { el, clearNode } = global.Security;
      clearNode(voiceSelect);
      voiceSelect.appendChild(el('option', { value: '', text: 'স্বয়ংক্রিয় সেরা বাংলা ভয়েস (প্রস্তাবিত)' }));
      ranked.forEach(({ voice, tierLabel }) => {
        voiceSelect.appendChild(el('option', {
          value: voice.voiceURI,
          text: `${voice.name} (${voice.lang}) · ${tierLabel}`
        }));
      });
      if (prefs.voiceURI && ranked.some(r => r.voice.voiceURI === prefs.voiceURI)) {
        voiceSelect.value = prefs.voiceURI;
      } else {
        voiceSelect.value = '';
      }
      const hasExplicitNativeBn = ranked.some(r => !r.isFallbackPreset);
      if (installVoicePackBtn) {
        installVoicePackBtn.hidden = !(global.NativeBridge?.isNative?.() && !hasExplicitNativeBn);
      }
      if (voiceStatusEl) {
        if (!ranked.length) {
          voiceStatusEl.textContent = 'এই ডিভাইসে আলাদা বাংলা ভয়েস পাওয়া যায়নি। প্রাকৃতিক বাংলা ভয়েসের জন্য Microsoft Edge বা Android Chrome ব্যবহার করুন।';
        } else if (global.NativeBridge?.isNative?.() && !hasExplicitNativeBn) {
          voiceStatusEl.textContent = 'ডিফল্ট বাংলা (bn-BD / bn-IN) অপশন সক্রিয় আছে। আরও স্পষ্ট কণ্ঠের জন্য "বাংলা ভয়েস প্যাক ইনস্টল করুন" চাপুন।';
        } else {
          const top = ranked[0].voice;
          voiceStatusEl.textContent = `${ranked.length.toLocaleString('bn-BD')}টি বাংলা ভয়েস পাওয়া গেছে · সেরা: ${top.name}`;
        }
      }
    }

    installVoicePackBtn?.addEventListener('click', async () => {
      try {
        await global.NativeBridge?.openTtsInstall?.();
      } catch (err) {
        global.AppShell?.toast(err?.message || 'ভয়েস ইনস্টল পাতা খোলা যায়নি', 'error');
      }
    });

    function syncVoiceRateUI() {
      const prefs = global.Storage.getVoicePrefs();
      voiceRateButtons.forEach(btn => {
        const rateVal = Number(btn.dataset.voiceRate);
        const active = Math.abs(rateVal - prefs.rate) < 0.03;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }

    if (voiceSelect) {
      voiceSelect.addEventListener('change', () => {
        global.Storage.setVoicePrefs({ voiceURI: voiceSelect.value });
        global.AppShell?.toast('পছন্দের বাংলা ভয়েস সংরক্ষিত হয়েছে', 'success');
      });
      populateVoiceSelector();
      if ('speechSynthesis' in global && typeof global.speechSynthesis.addEventListener === 'function') {
        global.speechSynthesis.addEventListener('voiceschanged', populateVoiceSelector);
      }
    }

    if (voiceRateButtons.length) {
      syncVoiceRateUI();
      voiceRateButtons.forEach(btn => {
        btn.addEventListener('click', () => {
          const rate = Number(btn.dataset.voiceRate) || 0.94;
          global.Storage.setVoicePrefs({ rate });
          syncVoiceRateUI();
          global.AppShell?.toast(`বলার গতি: ${rate.toLocaleString('bn-BD')}x`, 'success');
        });
      });
    }

    testVoiceBtn?.addEventListener('click', () => {
      const sample = 'আসসালামু আলাইকুম। আমি এগ্রিকেয়ার বাংলা কৃষি সহকারী। আপনার আজকের বোরো ধানের খরচ ১,৫০০ টাকা এবং ৪% সুদে কৃষি ঋণ পাওয়া যাচ্ছে।';
      global.VoiceModule?.speakBengali(sample);
    });

    stopTestVoiceBtn?.addEventListener('click', () => {
      global.VoiceModule?.stopSpeaking();
    });

    function updateSunlightToggle() {
      const enabled = global.Storage.getSunlightMode();
      const english = global.Storage.getLang() === 'en';
      sunlightToggle.textContent = english ? (enabled ? 'On' : 'Off') : (enabled ? 'চালু' : 'বন্ধ');
      sunlightToggle.setAttribute('aria-pressed', String(enabled));
    }

    function refreshAiSettings() {
      if (!global.AgriAI) return;
      if (aiConsentInput) aiConsentInput.checked = global.AgriAI.hasConsent();
    }

    function refreshConsentStatus() {
      if (!consentStatus) return;
      const consent = global.Storage.getConsent();
      consentStatus.textContent = consent
        ? `সম্মত (${new Date(consent.timestamp).toLocaleDateString('bn-BD')})`
        : 'অপেক্ষমাণ';
      consentStatus.classList.toggle('warning', !consent);
    }

    if (languageSelect) {
      languageSelect.value = global.Storage.getLang();
      languageSelect.addEventListener('change', () => {
        global.Storage.setLang(languageSelect.value);
        global.AppShell?.applyLanguage();
        updateSunlightToggle();
        global.AppShell?.toast(languageSelect.value === 'bn' ? 'ভাষা: বাংলা' : 'Language: English', 'success');
      });
    }

    if (sunlightToggle) {
      updateSunlightToggle();
      sunlightToggle.addEventListener('click', () => {
        const next = !global.Storage.getSunlightMode();
        global.Storage.setSunlightMode(next);
        global.AppShell?.applySunlightMode();
        updateSunlightToggle();
        global.AppShell?.toast(next ? 'উচ্চ কনট্রাস্ট মোড চালু হয়েছে' : 'উচ্চ কনট্রাস্ট মোড বন্ধ হয়েছে', 'success');
      });
    }

    if (aiConsentInput) {
      aiConsentInput.addEventListener('change', () => {
        try {
          global.AgriAI?.setConsent(aiConsentInput.checked);
          refreshAiSettings();
          global.AppShell?.toast(aiConsentInput.checked ? 'AgriCare AI সম্মতি সংরক্ষিত হয়েছে' : 'AgriCare AI সম্মতি সরানো হয়েছে', 'success');
        } catch (error) {
          aiConsentInput.checked = false;
          global.AppShell?.toast(error.message || 'AI সম্মতি সংরক্ষণ করা যায়নি', 'error');
        }
      });
    }

    refreshAiSettings();

    if (revokeConsentButton) {
      revokeConsentButton.addEventListener('click', () => {
        global.Storage.clearConsent();
        refreshConsentStatus();
        global.AppShell?.showConsentModalIfNeeded();
      });
    }

    if (wipeButton) {
      wipeButton.addEventListener('click', async () => {
        if (!global.confirm('আপনার প্রোফাইল, স্ক্যান, খরচ, ঋণ-তথ্য ও AI সেটিং মুছবেন? অনলাইনে থাকলে cloud copy-ও মুছে যাবে। Supabase account মুছবে না।')) return;
        wipeButton.disabled = true;
        try { global.AgriAI?.setConsent(false); } catch (_) { /* Continue clearing the remaining app data. */ }
        global.Storage.wipeAllData();
        refreshConsentStatus();
        try {
          await global.AgriAuth.flushSync();
          if (dataStatus) dataStatus.textContent = 'এই ডিভাইস ও cloud-এর AgriCare তথ্য মুছে ফেলা হয়েছে।';
          global.AppShell?.toast('AgriCare তথ্য মুছে ফেলা হয়েছে', 'success');
        } catch (error) {
          if (dataStatus) dataStatus.textContent = 'এই ডিভাইসের তথ্য মুছে গেছে; cloud sync বাকি আছে। ইন্টারনেট সংযোগ করে আবার sync করুন।';
          global.AppShell?.toast(error.message || 'Cloud copy এখনো মুছতে পারেনি', 'error');
        } finally {
          wipeButton.disabled = false;
        }
      });
    }

    refreshAiSettings();
    refreshConsentStatus();
    global.addEventListener('agricare:consent-change', refreshConsentStatus);
  }

  global.SettingsPage = { initSettingsPage };
})(window);

(function () {
  'use strict';
  if (!window.AndroidAgricare || window.__agriMobileAdapterInstalled) return;
  window.__agriMobileAdapterInstalled = true;

  const native = window.AndroidAgricare;
  const voiceInput = document.getElementById('voiceText');
  const voiceResult = document.getElementById('voiceResult');
  const voiceStatus = document.getElementById('voiceStatus');
  const analyzeButton = document.getElementById('analyzePestBtn');
  const diagnosisResult = document.getElementById('pestResult');
  const laser = document.getElementById('scanLaser');

  function displayText(container, heading, text) {
    if (!container) return;
    container.replaceChildren();
    const title = document.createElement('h4');
    title.textContent = heading;
    container.appendChild(title);
    const answer = document.createElement('p');
    answer.style.whiteSpace = 'pre-wrap';
    answer.textContent = text;
    container.appendChild(answer);
    container.classList.add('show');
  }

  function parseResponse(raw) {
    try { return JSON.parse(raw); } catch (_) { return { error: 'AI service থেকে উত্তর পড়া যায়নি' }; }
  }

  function ask(question) {
    const query = String(question || '').trim();
    if (!query) {
      displayText(voiceResult, 'প্রশ্ন লিখুন', 'আপনার কৃষি প্রশ্নটি লিখে আবার চেষ্টা করুন।');
      return;
    }
    if (voiceStatus) voiceStatus.textContent = 'AI উত্তর তৈরি করছে…';
    displayText(voiceResult, 'AgriCare Gemini', 'অনুগ্রহ করে অপেক্ষা করুন…');
    native.askAssistant(query);
  }

  window.AgriMobile = {
    onAssistantResult(raw) {
      const result = parseResponse(raw);
      const text = result.text || result.error || 'এখন উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।';
      displayText(voiceResult, result.text ? 'AgriCare Gemini' : 'সংযোগ সমস্যা', text);
      if (voiceStatus) voiceStatus.textContent = result.text ? 'উত্তর পাওয়া গেছে' : 'আবার চেষ্টা করুন';
      if (result.text && 'speechSynthesis' in window) {
        const speech = new SpeechSynthesisUtterance(text);
        speech.lang = 'bn-BD';
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(speech);
      }
    },
    onDiagnosisResult(raw) {
      const result = parseResponse(raw);
      displayText(diagnosisResult, result.text ? 'Gemini ছবির বিশ্লেষণ · সম্ভাব্য কারণ' : 'বিশ্লেষণ করা যায়নি',
        result.text || result.error || 'এখন বিশ্লেষণ পাওয়া যায়নি। আবার চেষ্টা করুন।');
      if (analyzeButton) analyzeButton.disabled = false;
      if (laser) laser.hidden = true;
    },
    onVoiceResult(transcript) {
      const text = String(transcript || '').trim();
      if (voiceInput && text) voiceInput.value = text;
      if (text) ask(text);
      else if (voiceStatus) voiceStatus.textContent = 'কথা বোঝা যায়নি, লিখে জিজ্ঞাসা করুন';
    }
  };

  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const askButton = target.closest('#voiceAskBtn');
    const chip = target.closest('#voiceChips .voice-chip');
    if (askButton || chip) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const query = chip ? chip.textContent : voiceInput?.value;
      if (voiceInput && chip) voiceInput.value = query.trim();
      ask(query);
      return;
    }

    if (target.closest('#micBtn')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (voiceStatus) voiceStatus.textContent = 'শুনছি… বাংলায় বলুন';
      native.startVoiceInput();
      return;
    }

    if (target.closest('#analyzePestBtn')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const preview = document.getElementById('preview');
      const dataUrl = preview?.src || '';
      const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
      if (!match) {
        displayText(diagnosisResult, 'ছবি প্রয়োজন', 'বিশ্লেষণের আগে পাতার ছবি তুলুন বা নমুনা নির্বাচন করুন।');
        return;
      }
      const crop = document.getElementById('pestCrop')?.value || '';
      if (analyzeButton) analyzeButton.disabled = true;
      if (laser) laser.hidden = false;
      displayText(diagnosisResult, 'Gemini ছবির বিশ্লেষণ', 'ছবি বিশ্লেষণ হচ্ছে…');
      native.diagnoseLeaf(match[2], match[1].toLowerCase(), crop);
    }
  }, true);

  if (voiceInput) {
    voiceInput.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      ask(voiceInput.value);
    }, true);
  }
})();
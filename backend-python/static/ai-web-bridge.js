(function () {
  'use strict';
  if (window.AndroidAgricare || window.__agriWebAiInstalled) return;
  window.__agriWebAiInstalled = true;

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

  async function post(path, payload) {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || result.error || result.detail || 'AI service অনুরোধটি সম্পন্ন করতে পারেনি');
    return result;
  }

  async function ask(question) {
    const query = String(question || '').trim();
    if (!query) {
      displayText(voiceResult, 'প্রশ্ন লিখুন', 'আপনার কৃষি প্রশ্নটি লিখে আবার চেষ্টা করুন।');
      return;
    }
    if (voiceStatus) voiceStatus.textContent = 'AI উত্তর তৈরি করছে…';
    displayText(voiceResult, 'AgriCare Gemini', 'অনুগ্রহ করে অপেক্ষা করুন…');
    try {
      const result = await post('/api/ai/assistant', { question: query });
      displayText(voiceResult, 'AgriCare Gemini', result.text || 'এখন উত্তর পাওয়া যায়নি।');
      if (voiceStatus) voiceStatus.textContent = 'উত্তর পাওয়া গেছে';
      if (result.text && 'speechSynthesis' in window) {
        const speech = new SpeechSynthesisUtterance(result.text);
        speech.lang = 'bn-BD';
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(speech);
      }
    } catch (error) {
      displayText(voiceResult, 'সংযোগ সমস্যা', error.message || 'আবার চেষ্টা করুন');
      if (voiceStatus) voiceStatus.textContent = 'আবার চেষ্টা করুন';
    }
  }

  async function diagnose() {
    const preview = document.getElementById('preview');
    const dataUrl = preview?.src || '';
    const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) {
      displayText(diagnosisResult, 'ছবি প্রয়োজন', 'বিশ্লেষণের আগে পাতার ছবি তুলুন বা নমুনা নির্বাচন করুন।');
      return;
    }
    if (analyzeButton) analyzeButton.disabled = true;
    if (laser) laser.hidden = false;
    displayText(diagnosisResult, 'Gemini ছবির বিশ্লেষণ', 'ছবি বিশ্লেষণ হচ্ছে…');
    try {
      const crop = document.getElementById('pestCrop')?.value || '';
      const result = await post('/api/ai/diagnose', {
        crop,
        mimeType: match[1].toLowerCase(),
        imageBase64: match[2]
      });
      displayText(diagnosisResult, 'Gemini ছবির বিশ্লেষণ · সম্ভাব্য কারণ', result.text || 'এখন বিশ্লেষণ পাওয়া যায়নি।');
    } catch (error) {
      displayText(diagnosisResult, 'বিশ্লেষণ করা যায়নি', error.message || 'আবার চেষ্টা করুন');
    } finally {
      if (analyzeButton) analyzeButton.disabled = false;
      if (laser) laser.hidden = true;
    }
  }

  function startSpeechRecognition() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      if (voiceStatus) voiceStatus.textContent = 'ভয়েস ইনপুট নেই—লিখে প্রশ্ন করুন';
      return;
    }
    const recognition = new Recognition();
    recognition.lang = 'bn-BD';
    recognition.interimResults = false;
    recognition.onresult = event => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (voiceInput) voiceInput.value = transcript;
      ask(transcript);
    };
    recognition.onerror = () => {
      if (voiceStatus) voiceStatus.textContent = 'শোনা যায়নি, লিখে প্রশ্ন করুন';
    };
    if (voiceStatus) voiceStatus.textContent = 'শুনছি… বাংলায় বলুন';
    try { recognition.start(); } catch (_) {
      if (voiceStatus) voiceStatus.textContent = 'ভয়েস চালু করা যায়নি';
    }
  }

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
    } else if (target.closest('#micBtn')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      startSpeechRecognition();
    } else if (target.closest('#analyzePestBtn')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      diagnose();
    }
  }, true);

  if (voiceInput) voiceInput.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    ask(voiceInput.value);
  }, true);
})();
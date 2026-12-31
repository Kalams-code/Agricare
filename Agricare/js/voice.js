/* ==========================================================================
   AgriCare — Bengali Voice Assistant (Native APK + Web STT + Neural TTS)
   ========================================================================== */
(function (global) {
  'use strict';

  const VOICE_CHIPS = [
    'ধানের পাতায় চোখের মতো দাগ',
    'আলুর পাতায় কালচে ধসা ও কুয়াশা',
    'টমেটোর পাতা কোঁকড়ে যাচ্ছে',
    'বেগুনের ডগা ও ফল ছিদ্র করছে',
    'ধানের গাছ খাটো ও কমলা পাতা',
    'কৃষি ঋণ ও আবহাওয়া পরামর্শ'
  ];
  const CHAT_STORAGE_KEY = 'agricare_voice_chat_session_v1';
  const MAX_STORED_MESSAGES = 24;
  const BASE_SYSTEM_INSTRUCTION = [
    'আপনি AgriCare-এর বাংলা কৃষি সহায়ক। ব্যবহারকারীর আগের কথোপকথনকে প্রাসঙ্গিক স্মৃতি হিসেবে ব্যবহার করুন, বিশেষ করে “এটা”, “ওটা”, “আগেরটা” বা সংক্ষিপ্ত অনুসরণী প্রশ্নের অর্থ বুঝতে। আগের উত্তরে ভুল বা অনিশ্চিত তথ্য থাকলে তা স্পষ্টভাবে সংশোধন করুন; আগের AI উত্তরকে যাচাইকৃত সত্য ধরে নেবেন না।',
    'সহজ, স্বাভাবিক বাংলায় উত্তর দিন। প্রথমে সরাসরি উত্তর, তারপর প্রয়োজন হলে ২–৪টি ছোট ধাপ বা বুলেট দিন। কৃষি-পরিভাষা এলে সহজ ব্যাখ্যা দিন। প্রয়োজনীয় তথ্য অনুপস্থিত হলে অনুমান না করে একটি সংক্ষিপ্ত স্পষ্টীকরণ প্রশ্ন করুন।',
    'নির্দিষ্ট কীটনাশক/সারের মাত্রা, রোগ শনাক্তকরণ, ঋণের নিয়ম, বর্তমান আবহাওয়া বা বাজারদর বানিয়ে বলবেন না। বর্তমান/পরিবর্তনশীল তথ্য বা প্রমাণ প্রয়োজন হলে Google Search grounding দিয়ে অনুসন্ধান করুন, সরকারি ও নির্ভরযোগ্য সূত্রকে অগ্রাধিকার দিন এবং পাওয়া সূত্রগুলো উল্লেখ করুন। অনুসন্ধানে নির্ভরযোগ্য তথ্য না পেলে তা স্পষ্ট বলুন; অনুসন্ধান না হলে যাচাই করেছেন বলে দাবি করবেন না।',
    'উত্তর সংক্ষিপ্ত, সম্মানজনক, ব্যবহারিক এবং নিরাপত্তাকে অগ্রাধিকার দিয়ে লিখুন।'
  ].join('\n');

  function buildSystemInstruction() {
    const farmContext = global.Storage?.getAiFarmContext?.() || '';
    if (!farmContext) return BASE_SYSTEM_INSTRUCTION;
    return `${BASE_SYSTEM_INSTRUCTION}\n\nকৃষকের খামারের প্রাসঙ্গিক তথ্য (ব্যক্তিগত পরিচয় ছাড়া): ${farmContext}\nপরামর্শ দেওয়ার সময় কৃষকের জেলা, জমির ধরন, মাটি, সেচের উৎস, প্রধান ফসল, বর্তমান ধাপ ও কৃষি কার্ডের তথ্য অনুযায়ী প্রাসঙ্গিক উত্তর দিন।`;
  }

  function readConversation() {
    try {
      const saved = JSON.parse(global.sessionStorage.getItem(CHAT_STORAGE_KEY) || '[]');
      if (!Array.isArray(saved)) return [];
      return saved.filter(message => message && ['user', 'model', 'error'].includes(message.role) && typeof message.text === 'string')
        .slice(-MAX_STORED_MESSAGES)
        .map(message => ({
          role: message.role,
          text: message.text.slice(0, 4000),
          title: String(message.title || '').slice(0, 120),
          category: String(message.category || '').slice(0, 120),
          status: Number.isInteger(message.status) ? message.status : 0,
          sources: Array.isArray(message.sources)
            ? message.sources.filter(source => source && typeof source.url === 'string' && typeof source.title === 'string').slice(0, 5)
            : []
        }));
    } catch (_) {
      return [];
    }
  }

  function writeConversation(messages) {
    try {
      global.sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-MAX_STORED_MESSAGES)));
    } catch (_) {
      // The active conversation still works if browser session storage is unavailable.
    }
  }

  function parseAnswerLines(answer) {
    return String(answer || '').split(/\r?\n+/)
      .map(line => line
        .replace(/^\s{0,3}(?:[-*•]|\d+[.)])\s*/, '')
        .replace(/^\s{0,3}#{1,6}\s*/, '')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/__(.*?)__/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .trim())
      .filter(Boolean)
      .slice(0, 8);
  }

  /* ========================================================================
     NATURAL BENGALI NEURAL/ONLINE VOICE RANKER & SPEECH PRE-PROCESSOR
     ======================================================================== */
  let activeUtterance = null;
  let speechQueueToken = 0;
  let speechStartTimer = null;
  let speechPauseTimer = null;
  let speechIsActive = false;
  let speechIsPaused = false;
  let currentVoiceLabel = '';
  let warnedNoBengaliVoice = false;
  let cachedNativeVoices = [];
  let pendingChunksForResume = [];
  let pendingResumeIndex = 0;
  let pendingVoiceEntry = null;

  function isNativeTtsAvailable() {
    return Boolean(global.NativeBridge?.isNative?.() && global.NativeBridge?.getPlugin?.('TextToSpeech'));
  }

  function scoreBengaliVoice(voice, preferredUri) {
    if (!voice) return -1;
    const lang = String(voice.lang || '').toLowerCase();
    const name = String(voice.name || '');
    const uri = String(voice.voiceURI || '');
    const isBengali = lang.startsWith('bn') || /bangla|bengali|বাংলা/i.test(name) || /bn[-_](bd|in)/i.test(uri);
    if (!isBengali) return -1;

    if (preferredUri && uri === preferredUri) {
      return 120;
    }
    if (/nabanita|pradeep|tanishaa|bashkar/i.test(name) && /natural|online|neural/i.test(name)) {
      return 100;
    }
    if (/google/i.test(name) && lang.startsWith('bn')) {
      return 85;
    }
    if ((voice.localService === false || /network|neural|natural/i.test(name)) && lang.startsWith('bn')) {
      return 85;
    }
    if (lang === 'bn-bd' || /bn[-_]bd/i.test(uri)) return 60;
    if (lang === 'bn-in' || lang.startsWith('bn')) return 45;
    return -1;
  }

  function tierLabelForScore(score) {
    if (score >= 120) return 'পছন্দের ভয়েস';
    if (score >= 100) return 'Neural/Natural (সেরা)';
    if (score >= 85) return 'উচ্চ মান (Online)';
    if (score >= 60) return 'বাংলাদেশ (bn-BD)';
    return 'বাংলা (bn)';
  }

  function rankVoiceArray(rawVoices, allowNativeFallbackPresets = false) {
    const preferredUri = global.Storage?.getVoicePrefs?.().voiceURI || '';
    const ranked = (Array.isArray(rawVoices) ? rawVoices : [])
      .map((voice, idx) => {
        const uri = String(voice?.voiceURI || voice?.name || `native-${idx}`);
        const normalized = {
          name: String(voice?.name || uri),
          lang: String(voice?.lang || ''),
          voiceURI: uri,
          localService: voice?.localService,
          nativeIndex: idx,
          rawVoice: voice
        };
        const score = scoreBengaliVoice(normalized, preferredUri);
        return { voice: normalized, score, tierLabel: tierLabelForScore(score), isFallbackPreset: false };
      })
      .filter(entry => entry.score >= 0)
      .sort((a, b) => b.score - a.score);

    if (!ranked.length && allowNativeFallbackPresets) {
      const presets = [
        {
          voice: { name: 'বাংলা (বাংলাদেশ · ডিফল্ট)', lang: 'bn-BD', voiceURI: 'native-preset:bn-BD', nativeIndex: -1 },
          score: preferredUri === 'native-preset:bn-BD' ? 120 : 60,
          tierLabel: 'বাংলাদেশ (bn-BD)',
          isFallbackPreset: true
        },
        {
          voice: { name: 'বাংলা (ভারত · বিকল্প)', lang: 'bn-IN', voiceURI: 'native-preset:bn-IN', nativeIndex: -1 },
          score: preferredUri === 'native-preset:bn-IN' ? 120 : 45,
          tierLabel: 'বাংলা (bn-IN)',
          isFallbackPreset: true
        }
      ];
      return presets.sort((a, b) => b.score - a.score);
    }
    return ranked;
  }

  function getRankedBengaliVoices() {
    if (isNativeTtsAvailable()) {
      return rankVoiceArray(cachedNativeVoices, true);
    }
    if (!('speechSynthesis' in global)) return [];
    return rankVoiceArray(global.speechSynthesis.getVoices() || [], false);
  }

  async function getRankedBengaliVoicesAsync(timeoutMs = 800) {
    if (isNativeTtsAvailable()) {
      cachedNativeVoices = await global.NativeBridge.getVoices();
      return rankVoiceArray(cachedNativeVoices, true);
    }
    if (!('speechSynthesis' in global)) return [];
    const immediate = getRankedBengaliVoices();
    if (immediate.length) return immediate;

    return new Promise(resolve => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        global.speechSynthesis.removeEventListener?.('voiceschanged', onChanged);
        resolve(getRankedBengaliVoices());
      };
      const onChanged = () => done();
      global.speechSynthesis.addEventListener?.('voiceschanged', onChanged);
      global.setTimeout(done, timeoutMs);
    });
  }

  function pickBengaliVoice() {
    const ranked = getRankedBengaliVoices();
    return ranked.length ? ranked[0].voice : null;
  }

  if ('speechSynthesis' in global && typeof global.speechSynthesis.addEventListener === 'function') {
    global.speechSynthesis.addEventListener('voiceschanged', () => {
      pickBengaliVoice();
    });
  }

  function formatForNaturalSpeech(rawText) {
    let text = String(rawText || '');
    text = text.replace(/https?:\/\/\S+/gi, '');
    text = text
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/__(.*?)__/g, '$1')
      .replace(/[*_`#>~]+/g, ' ')
      .replace(/^\s*[-•·]\s*/gm, '');
    try {
      text = text.replace(/\p{Extended_Pictographic}/gu, ' ');
    } catch (_) {
      text = text.replace(/[\uD83C-\uDBFF\uDC00-\uDFFF]+/g, ' ');
    }
    text = text
      .replace(/৳\s*([\d,০-৯.]+)/g, '$1 টাকা')
      .replace(/([\d,০-৯.]+)\s*%/g, '$1 শতাংশ')
      .replace(/°\s*C/gi, ' ডিগ্রি সেলসিয়াস')
      .replace(/°/g, ' ডিগ্রি সেলসিয়াস')
      .replace(/([\d০-৯]+)\s*[-–—]\s*([\d০-৯]+)/g, '$1 থেকে $2')
      .replace(/কিমি\s*\/\s*ঘ\.?|কিমি\s*\/\s*ঘণ্টা/g, 'কিলোমিটার প্রতি ঘণ্টা')
      .replace(/কিমি/g, 'কিলোমিটার')
      .replace(/মিমি/g, 'মিলিমিটার')
      .replace(/\/\s*লিটার/g, ' প্রতি লিটার')
      .replace(/\s+/g, ' ')
      .trim();
    return text;
  }

  function splitSpeechChunks(text, maxLen = 150) {
    const sentences = String(text || '').replace(/\s+/g, ' ').trim().split(/(?<=[।?!.])\s+/);
    const chunks = [];
    for (const sentence of sentences) {
      const s = sentence.trim();
      if (!s) continue;
      if (s.length <= maxLen) {
        chunks.push(s);
        continue;
      }
      const subParts = s.split(/(?<=[,;—])\s+/);
      let cur = '';
      for (const part of subParts) {
        if (cur && (cur.length + 1 + part.length) > maxLen) {
          chunks.push(cur);
          cur = part;
        } else {
          cur = cur ? `${cur} ${part}` : part;
        }
      }
      if (cur) chunks.push(cur);
    }
    return chunks;
  }

  function updateSpeakingIndicator() {
    const indicator = document.getElementById('voiceSpeakingIndicator');
    const label = document.getElementById('voiceSpeakingName');
    if (indicator) indicator.hidden = !speechIsActive;
    if (label && speechIsActive) {
      const voiceName = currentVoiceLabel || 'বাংলা ভয়েস';
      label.textContent = speechIsPaused ? `বিরতি: ${voiceName}` : `পড়ছে: ${voiceName}`;
    }
    global.dispatchEvent(new CustomEvent('agricare:speech-state', {
      detail: { speaking: speechIsActive, paused: speechIsPaused, voiceName: currentVoiceLabel }
    }));
  }

  async function runNativeChunkSequence(chunks, startIndex, voiceEntry, prefs, token) {
    for (let i = startIndex; i < chunks.length; i += 1) {
      if (token !== speechQueueToken) return;
      pendingResumeIndex = i;
      await global.NativeBridge.speak({
        text: chunks[i],
        lang: voiceEntry?.lang || 'bn-BD',
        rate: prefs.rate || 0.94,
        pitch: 1.0,
        volume: 1.0,
        voice: Number.isInteger(voiceEntry?.nativeIndex) && voiceEntry.nativeIndex >= 0 ? voiceEntry.nativeIndex : undefined,
        queueStrategy: 0
      });
      if (token !== speechQueueToken) return;
      if (i + 1 < chunks.length) {
        await new Promise(resolve => {
          speechPauseTimer = global.setTimeout(() => {
            speechPauseTimer = null;
            resolve();
          }, 120);
        });
      }
    }
    if (token === speechQueueToken) {
      speechIsActive = false;
      speechIsPaused = false;
      pendingChunksForResume = [];
      updateSpeakingIndicator();
    }
  }

  async function speakBengali(text) {
    const cleanText = formatForNaturalSpeech(text);
    if (!cleanText) return false;

    const nativeMode = isNativeTtsAvailable();
    if (!nativeMode && (!('speechSynthesis' in global) || typeof global.SpeechSynthesisUtterance !== 'function')) {
      global.AppShell?.toast('এই ব্রাউজারে অডিও পড়া (TTS) সমর্থিত নয়', 'error');
      return false;
    }

    const wasBusy = !nativeMode && (global.speechSynthesis.speaking || global.speechSynthesis.pending);
    await stopSpeaking();
    const token = ++speechQueueToken;

    const ranked = await getRankedBengaliVoicesAsync(800);
    if (token !== speechQueueToken) return false;

    const bnVoice = ranked.length ? ranked[0].voice : null;
    if (!bnVoice && !warnedNoBengaliVoice && !nativeMode) {
      warnedNoBengaliVoice = true;
      global.AppShell?.toast('উন্নত প্রাকৃতিক বাংলা ভয়েসের জন্য Microsoft Edge বা Android Chrome-এ বাংলা ভয়েস প্যাক চালু করুন', 'info');
    }

    const prefs = global.Storage?.getVoicePrefs?.() || { rate: 0.94 };
    const chunks = splitSpeechChunks(cleanText, 150);
    currentVoiceLabel = bnVoice
      ? bnVoice.name.replace(/^Microsoft\s+/i, '').replace(/\s*-\s*Bengali.*$/i, '').slice(0, 32)
      : 'বাংলা ভয়েস';
    speechIsActive = true;
    speechIsPaused = false;
    pendingChunksForResume = chunks;
    pendingResumeIndex = 0;
    pendingVoiceEntry = bnVoice;
    updateSpeakingIndicator();

    if (nativeMode) {
      try {
        await runNativeChunkSequence(chunks, 0, bnVoice, prefs, token);
        return true;
      } catch (err) {
        if (token === speechQueueToken) {
          speechIsActive = false;
          speechIsPaused = false;
          updateSpeakingIndicator();
          global.AppShell?.toast('বাংলা ভয়েস প্যাক পাওয়া যায়নি—সেটিংস থেকে ইনস্টল করুন', 'error');
        }
        return false;
      }
    }

    const speakNext = (index) => {
      if (token !== speechQueueToken || index >= chunks.length) {
        activeUtterance = null;
        speechIsActive = false;
        speechIsPaused = false;
        updateSpeakingIndicator();
        return;
      }
      const utterance = new global.SpeechSynthesisUtterance(chunks[index]);
      utterance.lang = bnVoice?.lang || 'bn-BD';
      utterance.rate = prefs.rate || 0.94;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      if (bnVoice?.rawVoice) utterance.voice = bnVoice.rawVoice;
      utterance.onend = () => {
        if (token !== speechQueueToken) return;
        if (index + 1 >= chunks.length) {
          activeUtterance = null;
          speechIsActive = false;
          speechIsPaused = false;
          updateSpeakingIndicator();
          return;
        }
        speechPauseTimer = global.setTimeout(() => {
          speechPauseTimer = null;
          speakNext(index + 1);
        }, 150);
      };
      utterance.onerror = (event) => {
        if (token !== speechQueueToken || event?.error === 'canceled' || event?.error === 'interrupted') return;
        activeUtterance = null;
        speechIsActive = false;
        speechIsPaused = false;
        speechQueueToken += 1;
        updateSpeakingIndicator();
        const msg = event?.error === 'not-allowed'
          ? 'অডিও শুনতে "আবার শুনুন" বোতামে ট্যাপ করুন'
          : 'এই ডিভাইসে বাংলা ভয়েস (TTS) চালু করা যায়নি';
        global.AppShell?.toast(msg, 'error');
      };
      activeUtterance = utterance;
      if (global.speechSynthesis.paused) global.speechSynthesis.resume();
      global.speechSynthesis.speak(utterance);
    };

    if (wasBusy) {
      speechStartTimer = global.setTimeout(() => {
        speechStartTimer = null;
        speakNext(0);
      }, 60);
    } else {
      speakNext(0);
    }
    return true;
  }

  async function pauseSpeaking() {
    if (!speechIsActive) return;
    if (isNativeTtsAvailable()) {
      speechQueueToken += 1;
      if (speechPauseTimer) {
        global.clearTimeout(speechPauseTimer);
        speechPauseTimer = null;
      }
      await global.NativeBridge.stopSpeak();
      speechIsPaused = true;
      updateSpeakingIndicator();
      return;
    }
    if ('speechSynthesis' in global && global.speechSynthesis.speaking && !global.speechSynthesis.paused) {
      global.speechSynthesis.pause();
      speechIsPaused = true;
      updateSpeakingIndicator();
    }
  }

  async function resumeSpeaking() {
    if (!speechIsActive || !speechIsPaused) return;
    if (isNativeTtsAvailable()) {
      const token = ++speechQueueToken;
      speechIsPaused = false;
      updateSpeakingIndicator();
      const prefs = global.Storage?.getVoicePrefs?.() || { rate: 0.94 };
      try {
        await runNativeChunkSequence(pendingChunksForResume, pendingResumeIndex, pendingVoiceEntry, prefs, token);
      } catch (_) {
        speechIsActive = false;
        speechIsPaused = false;
        updateSpeakingIndicator();
      }
      return;
    }
    if ('speechSynthesis' in global && global.speechSynthesis.paused) {
      global.speechSynthesis.resume();
      speechIsPaused = false;
      updateSpeakingIndicator();
    }
  }

  async function stopSpeaking() {
    speechQueueToken += 1;
    if (speechStartTimer) {
      global.clearTimeout(speechStartTimer);
      speechStartTimer = null;
    }
    if (speechPauseTimer) {
      global.clearTimeout(speechPauseTimer);
      speechPauseTimer = null;
    }
    if (isNativeTtsAvailable()) {
      await global.NativeBridge.stopSpeak();
    }
    if ('speechSynthesis' in global) {
      global.speechSynthesis.cancel();
    }
    activeUtterance = null;
    speechIsActive = false;
    speechIsPaused = false;
    pendingChunksForResume = [];
    pendingResumeIndex = 0;
    updateSpeakingIndicator();
  }

  /* ========================================================================
     UNIFIED ONE-SHOT SPEECH HELPER (FOR EXPENSES VOICE ENTRY ETC.)
     ======================================================================== */
  async function listenOnce({ lang = 'bn-BD', onPartial, onFinal, onError, onStatus } = {}) {
    if (global.NativeBridge?.isNative?.() && global.NativeBridge?.getPlugin?.('SpeechRecognition')) {
      onStatus?.('মাইক্রোফোন চালু হচ্ছে…');
      const res = await global.NativeBridge.startSpeechRecognition({
        lang,
        onPartial,
        onFinal,
        onState: state => {
          if (state === 'started') onStatus?.('শুনছি… বাংলায় বলুন');
        },
        onError: (code, msg) => onError?.(msg || code)
      });
      if (res.supported) return res;
    }

    const SR = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!SR) {
      onError?.('এই ব্রাউজারে ভয়েস এন্ট্রি সমর্থিত নয়');
      return { supported: false };
    }
    const rec = new SR();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    let done = false;
    rec.onstart = () => onStatus?.('শুনছি… বাংলায় বলুন');
    rec.onresult = event => {
      let text = '';
      for (let i = 0; i < event.results.length; i += 1) {
        text += event.results[i][0]?.transcript || '';
      }
      if (text.trim()) onPartial?.(text.trim());
      if (event.results[event.results.length - 1]?.isFinal && text.trim() && !done) {
        done = true;
        onFinal?.(text.trim());
      }
    };
    rec.onerror = event => {
      const code = event?.error || '';
      if (lang === 'bn-BD' && (code === 'language-not-supported' || code === 'service-not-allowed' || code === 'network' || code === 'no-speech')) {
        listenOnce({ lang: 'bn-IN', onPartial, onFinal, onError, onStatus });
        return;
      }
      onError?.(code || 'মাইক্রোফোন সমস্যা');
    };
    try {
      rec.start();
      return { supported: true, started: true };
    } catch (err) {
      onError?.(err?.message || 'মাইক্রোফোন চালু করা যায়নি');
      return { supported: true, started: false };
    }
  }

  /* ========================================================================
     OFFLINE 12-DISEASE KB MATCHING
     ======================================================================== */
  function matchVoiceQuery(rawQuery) {
    const q = String(rawQuery || '').trim().toLowerCase();
    if (!q) return null;

    const diseases = global.AgriData?.DISEASE_KB || [];
    let bestDisease = null;
    let bestScore = 0;

    diseases.forEach(d => {
      let score = 0;
      if (q.includes(d.crop.toLowerCase())) score += 2;
      d.keywords.forEach(kw => {
        if (q.includes(kw.toLowerCase())) score += 3;
      });
      if (score > bestScore) {
        bestScore = score;
        bestDisease = d;
      }
    });

    if (bestDisease && bestScore >= 3) {
      const chemLine = bestDisease.dosagePerLiter > 0
        ? `অনুমোদিত ওষুধ: ${bestDisease.activeIngredient} — প্রতি লিটার পানিতে ${bestDisease.dosagePerLiter.toLocaleString('bn-BD')} ${bestDisease.dosageUnit} মিশিয়ে স্প্রে করুন।`
        : 'কীটনাশকের প্রয়োজন নেই।';
      return {
        category: `${bestDisease.crop} · ${bestDisease.bnName}`,
        title: bestDisease.bnName,
        lines: [
          `লক্ষণ: ${bestDisease.symptoms}`,
          chemLine,
          `জৈব/পরিচর্যা: ${bestDisease.organicRemedy}`,
          `প্রতিরোধ: ${bestDisease.prevention}`
        ],
        speakText: `${bestDisease.bnName}। ${bestDisease.symptoms} ${chemLine} ${bestDisease.organicRemedy}`
      };
    }

    if (q.includes('সার') || q.includes('ইউরিয়া') || q.includes('মাটি')) {
      return {
        category: 'সার ও মাটি ব্যবস্থাপনা',
        title: 'সুষম সার প্রয়োগ পরামর্শ',
        lines: [
          'আগের মৌসুমে বোরো ধান কাটার পর জমিতে ধৈঞ্চা বা মুগ ডাল চাষ করলে পরবর্তী ধানে ২৫–৩০% ইউরিয়া সার কম লাগে।',
          'রোগাক্রান্ত গাছে (বিশেষত বিএলবি বা ব্লাস্ট) সাময়িকভাবে ইউরিয়া উপরি-প্রয়োগ বন্ধ রাখুন এবং পটাশ (এমওপি) দিন।'
        ],
        speakText: 'রোগাক্রান্ত গাছে সাময়িকভাবে ইউরিয়া সার বন্ধ রাখুন এবং সুষম পটাশ সার দিন। ডাল ফসল বা ধৈঞ্চা চাষ করলে ইউরিয়া খরচ ত্রিশ শতাংশ পর্যন্ত কমে।'
      };
    }

    if (q.includes('ঋণ') || q.includes('ব্যাংক') || q.includes('সুদ') || q.includes('টাকা')) {
      return {
        category: 'কৃষি ঋণ ও সহায়তা',
        title: 'বাংলাদেশ ব্যাংক ৪% ও ৭% কৃষি ঋণ',
        lines: [
          'ডাল, তেলবীজ, মসলা ও ভুট্টা চাষে মাত্র ৪% রেয়াতি সুদে কৃষি ঋণ পাওয়া যায়।',
          '২.৫০ লাখ টাকা পর্যন্ত স্বল্পমেয়াদি ফসল ঋণে কোনো CIB চার্জ বা জামানত লাগে না।'
        ],
        speakText: 'ডাল, সরিষা, মসলা ও ভুট্টা চাষে চার শতাংশ সরল সুদে কৃষি ঋণ পাওয়া যায়। আড়াই লাখ টাকা পর্যন্ত ঋণে কোনো প্রসেসিং ফি বা জামানত লাগে না।'
      };
    }

    if (q.includes('আবহাওয়া') || q.includes('বৃষ্টি') || q.includes('বন্যা') || q.includes('হাওর')) {
      return {
        category: 'আবহাওয়া ও হাওর সতর্কতা',
        title: 'বৃষ্টি ও ফসল সংগ্রহ নির্দেশনা',
        lines: [
          'বৃষ্টির আগে জমিতে কীটনাশক স্প্রে করবেন না—এতে ওষুধ ধুয়ে গিয়ে টাকা নষ্ট হয়।',
          'হাওর ও নিচু জমিতে ধান ৮০% পাকামাত্রই কেটে নিরাপদ স্থানে নিয়ে আসুন।'
        ],
        speakText: 'বৃষ্টির সম্ভাবনা থাকলে কীটনাশক স্প্রে করবেন না। হাওর এলাকায় ধান আশি শতাংশ পেকে গেলে দ্রুত কেটে ফেলুন।'
      };
    }

    return {
      category: 'AgriCare কৃষি সহায়তা',
      title: 'আপনার প্রশ্নের প্রাথমিক পরামর্শ',
      lines: [
        `আপনার প্রশ্ন: "${rawQuery}"`,
        'রোগ বা পোকার সঠিক শনাক্তকরণের জন্য "রোগ ও পোকা" পাতায় পাতার পরিষ্কার ছবি স্ক্যান করুন অথবা ১৬১২৩ নম্বরে কল করে কৃষি বিশেষজ্ঞের সাথে কথা বলুন।'
      ],
      speakText: 'সঠিক রোগ নির্ণয়ের জন্য পাতার ছবি স্ক্যান করুন অথবা কৃষি কল সেন্টার ১৬১২৩ নম্বরে যোগাযোগ করুন।'
    };
  }

  /* ========================================================================
     VOICE PAGE INITIALIZER (NATIVE APK + HARDENED WEB STT + MEDIARECORDER)
     ======================================================================== */
  function initVoicePage() {
    const chipsWrap = document.getElementById('voiceChips');
    const syncBar = document.getElementById('voiceProfileSyncBar');
    const input = document.getElementById('voiceText');
    const askBtn = document.getElementById('voiceAskBtn');
    const micBtn = document.getElementById('micBtn');
    const fallbackRecBtn = document.getElementById('voiceRecordFallbackBtn');
    const newChatBtn = document.getElementById('voiceNewChatBtn');
    const statusEl = document.getElementById('voiceStatus');
    const resultEl = document.getElementById('voiceResult');
    if (!input || !resultEl) return;

    const { el, clearNode } = global.Security;
    let activeRecognition = null;
    let nativeListening = false;
    let listeningTimeout = null;
    let finalHandled = false;
    let mediaRecorder = null;
    let mediaRecordStream = null;
    let recordTimer = null;
    let recordStopTimeout = null;
    let conversation = readConversation();

    if (syncBar) {
      const tags = global.Storage?.getAiFarmContextTags?.() || [];
      if (tags.length) {
        clearNode(syncBar);
        syncBar.appendChild(el('span', { className: 'voice-sync-chip' }, [
          el('i', { className: 'fa-solid fa-check-circle', 'aria-hidden': 'true' }),
          ' প্রোফাইল সিঙ্কড'
        ]));
        tags.forEach(t => syncBar.appendChild(el('span', { className: 'voice-sync-chip', text: t })));
        syncBar.hidden = false;
      } else {
        syncBar.hidden = true;
      }
    }

    function setListening(isListening) {
      micBtn?.classList.toggle('listening', isListening);
      micBtn?.setAttribute('aria-pressed', String(isListening));
      micBtn?.setAttribute('aria-label', isListening ? 'শোনা বন্ধ করুন' : 'কথা বলা শুরু করুন');
      if (listeningTimeout) {
        global.clearTimeout(listeningTimeout);
        listeningTimeout = null;
      }
    }

    async function stopListening() {
      if (nativeListening) {
        nativeListening = false;
        setListening(false);
        const lastText = await global.NativeBridge.stopSpeechRecognition();
        if (lastText && !input.value.trim()) input.value = lastText;
        if (input.value.trim()) handleAsk();
        return;
      }
      if (!activeRecognition) return;
      try {
        activeRecognition.stop();
      } catch (_) {
        // Recognition may already have stopped after a browser error.
      }
    }

    function showFallbackRecorder(highlight = false) {
      if (fallbackRecBtn && typeof global.MediaRecorder === 'function' && navigator.mediaDevices?.getUserMedia) {
        fallbackRecBtn.hidden = false;
        if (highlight) fallbackRecBtn.focus();
      }
    }

    if (chipsWrap) {
      clearNode(chipsWrap);
      VOICE_CHIPS.forEach(chipText => {
        chipsWrap.appendChild(el('button', {
          type: 'button',
          className: 'voice-chip',
          text: chipText,
          onClick: () => {
            input.value = chipText;
            handleAsk();
          }
        }));
      });
    }

    function scrollChatToLatest() {
      global.requestAnimationFrame(() => { resultEl.scrollTop = resultEl.scrollHeight; });
    }

    function renderReply(titleText, lines, category, speakText, message = null, shouldSpeak = true, sources = []) {
      const bubble = message || el('article', { className: 'chat-message assistant' });
      clearNode(bubble);
      bubble.className = 'chat-message assistant';
      bubble.appendChild(el('span', { className: 'chat-sender', text: category }));
      bubble.appendChild(el('h4', { className: 'chat-answer-title', text: titleText }));
      bubble.appendChild(el('ul', { className: 'chat-answer-lines' }, lines.map(line => el('li', { text: line }))));
      const safeSources = Array.isArray(sources) ? sources.filter(source => {
        const safeUrl = global.Security.sanitizeUrl(source?.url || '');
        return safeUrl.startsWith('https://');
      }).slice(0, 5) : [];
      if (safeSources.length) {
        bubble.appendChild(el('div', { className: 'chat-sources' }, [
          el('span', { className: 'chat-sources-label', text: 'তথ্যসূত্র' }),
          ...safeSources.map(source => el('a', {
            href: source.url,
            target: '_blank',
            rel: 'noopener noreferrer'
          }, [el('i', { className: 'fa-solid fa-arrow-up-right-from-square', 'aria-hidden': 'true' }), ` ${source.title}`]))
        ]));
      }

      const pauseBtn = el('button', {
        type: 'button',
        className: 'secondary-btn',
        onClick: () => {
          if (!speechIsActive) {
            speakBengali(speakText);
            return;
          }
          if (speechIsPaused) resumeSpeaking();
          else pauseSpeaking();
        }
      }, [el('i', { className: 'fa-solid fa-pause', 'aria-hidden': 'true' }), ' বিরতি']);

      const syncPauseLabel = (event) => {
        if (!pauseBtn.isConnected) {
          global.removeEventListener('agricare:speech-state', syncPauseLabel);
          return;
        }
        const paused = Boolean(event?.detail?.paused);
        clearNode(pauseBtn);
        pauseBtn.appendChild(el('i', { className: `fa-solid ${paused ? 'fa-play' : 'fa-pause'}`, 'aria-hidden': 'true' }));
        pauseBtn.appendChild(document.createTextNode(paused ? ' চালু' : ' বিরতি'));
      };
      global.addEventListener('agricare:speech-state', syncPauseLabel);

      bubble.appendChild(el('div', { className: 'tts-controls' }, [
        el('button', {
          type: 'button',
          className: 'secondary-btn',
          onClick: () => speakBengali(speakText)
        }, [el('i', { className: 'fa-solid fa-volume-high', 'aria-hidden': 'true' }), ' আবার শুনুন']),
        pauseBtn,
        el('button', {
          type: 'button',
          className: 'secondary-btn',
          onClick: () => stopSpeaking()
        }, [el('i', { className: 'fa-solid fa-stop', 'aria-hidden': 'true' }), ' থামান'])
      ]));

      if (!message) resultEl.appendChild(bubble);
      resultEl.classList.add('show');
      scrollChatToLatest();
      if (shouldSpeak) speakBengali(speakText);
      return bubble;
    }

    function renderApiFailure(errorText, message = null, status = 0) {
      const rawMessage = String(errorText || 'আবার চেষ্টা করুন').slice(0, 360);
      const quotaError = status === 429 || /quota|rate.?limit|billing|daily.*limit/i.test(rawMessage);
      const settingsError = /api key|consent|permission|unauthori[sz]ed|forbidden/i.test(rawMessage) || status === 401 || status === 403;
      const summary = quotaError
        ? 'AgriCare AI-এর দৈনিক বা provider ব্যবহারের সীমা শেষ হয়েছে। আগামী দিন আবার চেষ্টা করুন; সামগ্রিক quota/billing project owner পরীক্ষা করবেন।'
        : settingsError
          ? `AgriCare AI service বা সম্মতিতে সমস্যা: ${rawMessage}`
          : `AgriCare AI উত্তর দেয়নি: ${rawMessage}`;
      const bubble = message || el('article', { className: 'chat-message assistant chat-error' });
      clearNode(bubble);
      bubble.className = 'chat-message assistant chat-error';
      bubble.appendChild(el('span', { className: 'chat-sender', text: 'AgriCare AI · API সমস্যা' }));
      bubble.appendChild(el('p', { className: 'chat-error-text', text: summary }));
      if (settingsError) {
        bubble.appendChild(el('a', { className: 'chat-error-link', href: 'settings.html' }, 'সেটিংসে AI সম্মতি পরীক্ষা করুন'));
      }
      if (!message) resultEl.appendChild(bubble);
      resultEl.classList.add('show');
      scrollChatToLatest();
      return summary;
    }

    function restoreConversation() {
      if (!conversation.length) return;
      resultEl.closest('.voicebox')?.classList.add('chat-mode');
      document.body.classList.add('voice-chat-active');
      document.querySelector('.app')?.classList.add('voice-chat-active');
      conversation.forEach(message => {
        if (message.role === 'user') {
          resultEl.appendChild(el('article', { className: 'chat-message user' }, [
            el('span', { className: 'chat-sender', text: 'আপনি' }),
            el('p', { className: 'chat-user-text', text: message.text })
          ]));
          return;
        }
        if (message.role === 'error') {
          renderApiFailure(message.text, null, message.status);
          return;
        }
        renderReply(
          message.title || 'আপনার কৃষি প্রশ্নের উত্তর',
          parseAnswerLines(message.text),
          message.category || 'AgriCare AI',
          message.text,
          null,
          false,
          message.sources
        );
      });
      resultEl.classList.add('show');
      if (statusEl) statusEl.textContent = 'আগের কথোপকথন ফিরে এসেছে';
      scrollChatToLatest();
    }

    async function handleAsk() {
      if (askBtn?.disabled) return;
      if (!global.Security.rateLimit('voice_ask', 350)) return;
      const query = input.value.trim().slice(0, 1200);
      if (!query) {
        global.AppShell?.toast('আপনার প্রশ্ন লিখুন বা মাইক্রোফোনে বলুন', 'error');
        return;
      }
      global.AppShell?.rememberHomeMarketInterest(query);
      const userMessage = el('article', { className: 'chat-message user' }, [
        el('span', { className: 'chat-sender', text: 'আপনি' }),
        el('p', { className: 'chat-user-text', text: query })
      ]);
      resultEl.closest('.voicebox')?.classList.add('chat-mode');
      document.body.classList.add('voice-chat-active');
      document.querySelector('.app')?.classList.add('voice-chat-active');
      global.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      resultEl.appendChild(userMessage);
      conversation.push({ role: 'user', text: query });
      conversation = conversation.slice(-MAX_STORED_MESSAGES);
      writeConversation(conversation);
      const pendingMessage = el('article', { className: 'chat-message assistant chat-pending' }, [
        el('span', { className: 'chat-sender', text: 'AgriCare AI' }),
        el('p', { text: 'উত্তর তৈরি হচ্ছে…' })
      ]);
      resultEl.appendChild(pendingMessage);
      resultEl.classList.add('show');
      input.value = '';
      scrollChatToLatest();
      if (askBtn) askBtn.disabled = true;
      if (micBtn) micBtn.disabled = true;
      if (statusEl) statusEl.textContent = 'AgriCare AI-তে প্রশ্ন পাঠানো হচ্ছে…';
      try {
        const history = conversation.slice(-12).map(message => ({
          role: message.role,
          text: message.text
        }));
        const result = await global.AgriAI.generateChat(history, buildSystemInstruction());
        const answer = result.text;
        const cleanLines = parseAnswerLines(answer);
        if (!cleanLines.length) cleanLines.push(answer.slice(0, 1600));
        const answerCategory = result.searchUnavailable ? 'AgriCare AI · ওয়েব অনুসন্ধান ছাড়া' : 'AgriCare AI';
        renderReply('আপনার কৃষি প্রশ্নের উত্তর', cleanLines, answerCategory, cleanLines.join(' '), pendingMessage, true, result.sources);
        conversation.push({
          role: 'model',
          text: answer.slice(0, 4000),
          title: 'আপনার কৃষি প্রশ্নের উত্তর',
          category: answerCategory,
          sources: result.sources
        });
        conversation = conversation.slice(-MAX_STORED_MESSAGES);
        writeConversation(conversation);
        if (statusEl) statusEl.textContent = result.searchUnavailable
          ? 'AgriCare AI উত্তর প্রস্তুত · ওয়েব অনুসন্ধান অনুপলব্ধ'
          : 'AgriCare AI-এর উত্তর প্রস্তুত';
      } catch (error) {
        const errorText = error.message || 'নেটওয়ার্ক ও Settings-এর AI সম্মতি পরীক্ষা করে আবার চেষ্টা করুন';
        const summary = renderApiFailure(errorText, pendingMessage, error.status);
        conversation.push({ role: 'error', text: errorText.slice(0, 4000), status: error.status || 0 });
        conversation = conversation.slice(-MAX_STORED_MESSAGES);
        writeConversation(conversation);
        if (statusEl) statusEl.textContent = error.status === 429
          ? 'AgriCare AI-এর ব্যবহারের সীমা শেষ হয়েছে'
          : 'AgriCare AI থেকে উত্তর পাওয়া যায়নি';
        global.AppShell?.toast(summary, 'error');
      } finally {
        if (askBtn) askBtn.disabled = false;
        if (micBtn) micBtn.disabled = false;
      }
    }

    restoreConversation();

    const initialQuery = new URLSearchParams(global.location.search).get('q');
    if (initialQuery && initialQuery.trim()) {
      const sanitizedQuery = initialQuery.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 800);
      if (sanitizedQuery) {
        input.value = sanitizedQuery;
        global.history.replaceState(null, '', global.location.pathname);
        if (global.AgriAuth?.ready) {
          global.AgriAuth.ready.then(ok => { if (ok) handleAsk(); });
        } else {
          handleAsk();
        }
      }
    }

    newChatBtn?.addEventListener('click', () => {
      stopSpeaking();
      stopListening();
      conversation = [];
      try { global.sessionStorage.removeItem(CHAT_STORAGE_KEY); } catch (_) { /* ignore */ }
      clearNode(resultEl);
      resultEl.classList.remove('show');
      resultEl.closest('.voicebox')?.classList.remove('chat-mode');
      document.body.classList.remove('voice-chat-active');
      document.querySelector('.app')?.classList.remove('voice-chat-active');
      if (statusEl) statusEl.textContent = 'ট্যাপ করে কথা বলা শুরু করুন';
      input.value = '';
      global.scrollTo(0, 0);
    });

    if (askBtn) askBtn.addEventListener('click', handleAsk);
    input.addEventListener('keypress', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAsk();
      }
    });

    async function probeMicrophonePermission() {
      if (!navigator.mediaDevices?.getUserMedia) return true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(track => track.stop());
        return true;
      } catch (err) {
        const msg = err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError'
          ? 'কোনো মাইক্রোফোন পাওয়া যায়নি। ডিভাইসে মাইক্রোফোন সংযুক্ত আছে কিনা দেখুন।'
          : err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError'
            ? 'মাইক্রোফোনের অনুমতি বন্ধ। ব্রাউজারের address bar-এর তালা/সেটিংস থেকে Microphone "Allow" করুন।'
            : 'মাইক্রোফোন চালু করা যায়নি। অনুমতি ও ডিভাইস সেটিংস পরীক্ষা করুন।';
        if (statusEl) statusEl.textContent = msg;
        global.AppShell?.toast(msg, 'error');
        return false;
      }
    }

    function startRecognition(lang, allowFallback) {
      const SR = global.SpeechRecognition || global.webkitSpeechRecognition;
      let rec;
      try {
        rec = new SR();
        activeRecognition = rec;
        finalHandled = false;
        rec.lang = lang;
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        rec.onstart = () => {
          setListening(true);
          if (statusEl) {
            statusEl.textContent = lang.startsWith('bn') ? 'শুনছি… স্পষ্ট বাংলায় বলুন' : 'শুনছি… ইংরেজিতে বলুন';
          }
          listeningTimeout = global.setTimeout(stopListening, 15000);
        };
        rec.onaudioend = () => {
          if (statusEl && activeRecognition === rec) statusEl.textContent = 'কথা বুঝে নিচ্ছি…';
        };
        rec.onresult = event => {
          let interim = '';
          let finalText = '';
          for (let i = 0; i < event.results.length; i += 1) {
            const txt = event.results[i][0]?.transcript || '';
            if (event.results[i].isFinal) finalText += txt;
            else interim += txt;
          }
          const combined = `${finalText}${interim}`.trim();
          if (combined) input.value = combined;
          if (finalText.trim() && !finalHandled) {
            finalHandled = true;
            if (statusEl) statusEl.textContent = 'আপনার কথা শোনা হয়েছে';
            stopListening();
            handleAsk();
          }
        };
        rec.onnomatch = () => {
          if (statusEl) statusEl.textContent = 'কথা বোঝা যায়নি—মাইক্রোফোনের কাছে থেকে আবার বলুন';
        };
        rec.onerror = event => {
          if (activeRecognition !== rec) return;
          const code = event?.error || '';
          if (allowFallback && lang === 'bn-BD' && (code === 'language-not-supported' || code === 'service-not-allowed' || code === 'network' || code === 'no-speech')) {
            setListening(false);
            activeRecognition = null;
            if (statusEl) statusEl.textContent = 'bn-IN দিয়ে বাংলা ভয়েস চেষ্টা করছি…';
            startRecognition('bn-IN', false);
            return;
          }
          setListening(false);
          activeRecognition = null;
          if ((code === 'network' || code === 'service-not-allowed' || code === 'language-not-supported') &&
            typeof global.MediaRecorder === 'function' && navigator.mediaDevices?.getUserMedia) {
            showFallbackRecorder(true);
            if (statusEl) statusEl.textContent = 'সরাসরি বাংলা AI ভয়েস রেকর্ডার চালু হচ্ছে—বলুন…';
            startVoiceRecorderFallback();
            return;
          }
          const messages = {
            'not-allowed': 'মাইক্রোফোনের অনুমতি বন্ধ। ব্রাউজারের address bar থেকে Microphone "Allow" করুন।',
            'service-not-allowed': 'ভয়েস সেবা ব্লক করা হয়েছে। নিচের "বাংলা ভয়েস রেকর্ড করুন (AI)" বোতাম ব্যবহার করুন।',
            'audio-capture': 'মাইক্রোফোন পাওয়া যায়নি। সংযুক্ত মাইক্রোফোন ও system permission পরীক্ষা করুন।',
            'no-speech': 'বাংলা কথা শনাক্ত হয়নি—নিচের "বাংলা ভয়েস রেকর্ড করুন (AI)" বোতামে চাপ দিয়ে বলুন।',
            'network': 'ভয়েস শনাক্তকরণে নেটওয়ার্ক সমস্যা হয়েছে। নিচের "বাংলা ভয়েস রেকর্ড করুন (AI)" বোতাম ব্যবহার করুন।',
            'language-not-supported': 'এই ব্রাউজারে সরাসরি বাংলা STT নেই—নিচের "বাংলা ভয়েস রেকর্ড করুন (AI)" বোতাম ব্যবহার করুন।',
            'aborted': 'শোনা বন্ধ হয়েছে।'
          };
          if (code === 'no-speech') showFallbackRecorder(true);
          if (statusEl) statusEl.textContent = messages[code] || `ভয়েস সমস্যা (${code || 'unknown'})—নিচের "বাংলা ভয়েস রেকর্ড করুন (AI)" বোতাম ব্যবহার করুন।`;
          if (code !== 'aborted') global.AppShell?.toast(statusEl?.textContent || 'ভয়েস শনাক্ত করা যায়নি', 'error');
        };
        rec.onend = () => {
          if (activeRecognition !== rec) return;
          setListening(false);
          activeRecognition = null;
          if (!finalHandled && !input.value.trim()) {
            showFallbackRecorder(false);
            if (statusEl && statusEl.textContent.startsWith('শুনছি')) {
              statusEl.textContent = 'বাংলা কথা শনাক্ত হয়নি—নিচের "বাংলা ভয়েস রেকর্ড করুন (AI)" চেষ্টা করুন';
            }
          } else if (statusEl?.textContent === 'শোনা বন্ধ করা হচ্ছে…') {
            statusEl.textContent = 'শোনা বন্ধ হয়েছে';
          }
        };

        if (statusEl) statusEl.textContent = 'মাইক্রোফোন চালু হচ্ছে…';
        listeningTimeout = global.setTimeout(() => {
          if (activeRecognition !== rec || micBtn?.classList.contains('listening')) return;
          if (statusEl) statusEl.textContent = 'মাইক্রোফোন শুরু হয়নি। Permission prompt এলে Allow দিন; না এলে site settings-এ Microphone চালু করুন।';
          try { rec.abort(); } catch (_) { /* ignore */ }
          activeRecognition = null;
          setListening(false);
        }, 10000);

        rec.start();
      } catch (error) {
        setListening(false);
        activeRecognition = null;
        const message = error.name === 'NotAllowedError' || error.name === 'SecurityError'
          ? 'মাইক্রোফোনের অনুমতি নেই। ব্রাউজারের site settings-এ Microphone Allow করুন।'
          : error.name === 'InvalidStateError'
            ? 'ভয়েস শনাক্তকরণ ইতিমধ্যে চলছে—একটু অপেক্ষা করে আবার চেষ্টা করুন।'
            : 'মাইক্রোফোন চালু করা যায়নি। বিকল্প রেকর্ড বোতাম বা লিখে প্রশ্ন ব্যবহার করুন।';
        showFallbackRecorder();
        if (statusEl) statusEl.textContent = message;
        global.AppShell?.toast(message, 'error');
      }
    }

    if (micBtn) {
      micBtn.setAttribute('aria-pressed', 'false');
      micBtn.addEventListener('click', async () => {
        await stopSpeaking();
        if (activeRecognition || nativeListening) {
          if (statusEl) statusEl.textContent = 'শোনা বন্ধ করা হচ্ছে…';
          await stopListening();
          return;
        }

        const lang = global.Storage.getLang() === 'en' ? 'en-US' : 'bn-BD';

        // Native APK SpeechRecognition path
        if (global.NativeBridge?.isNative?.() && global.NativeBridge?.getPlugin?.('SpeechRecognition')) {
          if (statusEl) statusEl.textContent = 'মাইক্রোফোন চালু হচ্ছে…';
          nativeListening = true;
          setListening(true);
          const nativeRes = await global.NativeBridge.startSpeechRecognition({
            lang,
            onPartial: text => {
              input.value = text;
            },
            onFinal: text => {
              nativeListening = false;
              setListening(false);
              if (text) input.value = text;
              if (input.value.trim()) {
                if (statusEl) statusEl.textContent = 'আপনার কথা শোনা হয়েছে';
                handleAsk();
              } else if (statusEl) {
                statusEl.textContent = 'ট্যাপ করে কথা বলা শুরু করুন';
              }
            },
            onState: (state) => {
              if (state === 'started' && statusEl) {
                statusEl.textContent = lang.startsWith('bn') ? 'শুনছি… স্পষ্ট বাংলায় বলুন' : 'শুনছি… ইংরেজিতে বলুন';
              } else if (state === 'stopped') {
                nativeListening = false;
                setListening(false);
                if (statusEl && statusEl.textContent.startsWith('শুনছি')) {
                  statusEl.textContent = 'কথা শোনা শেষ—আবার ট্যাপ করে বলুন';
                }
              }
            },
            onError: (_code, message) => {
              nativeListening = false;
              setListening(false);
              if (typeof global.MediaRecorder === 'function' && navigator.mediaDevices?.getUserMedia &&
                !/permission|not-allowed/i.test(String(_code || ''))) {
                showFallbackRecorder(true);
                if (statusEl) statusEl.textContent = 'সরাসরি বাংলা AI ভয়েস রেকর্ডার চালু হচ্ছে—বলুন…';
                startVoiceRecorderFallback();
                return;
              }
              const friendly = message && /[^\x00-\x7F]/.test(message)
                ? message
                : 'ভয়েস শনাক্ত করা যায়নি। অ্যাপ সেটিংস থেকে Microphone অনুমতি নিশ্চিত করুন বা নিচের রেকর্ড বোতাম ব্যবহার করুন।';
              if (statusEl) statusEl.textContent = friendly;
              global.AppShell?.toast(friendly, 'error');
              showFallbackRecorder();
            }
          });
          if (!nativeRes.started) {
            nativeListening = false;
            setListening(false);
          }
          return;
        }

        // PC Web SpeechRecognition path
        if (global.location.protocol === 'file:') {
          if (statusEl) statusEl.textContent = 'ফাইল (file://) থেকে ব্রাউজার মাইক্রোফোন ব্লক করতে পারে—http://127.0.0.1:3000 দিয়ে খুলুন অথবা নিচের "বাংলা ভয়েস রেকর্ড করুন (AI)" চেষ্টা করুন।';
          showFallbackRecorder(true);
        }

        const SR = global.SpeechRecognition || global.webkitSpeechRecognition;
        if (!SR) {
          if (statusEl) statusEl.textContent = 'এই ব্রাউজারে লাইভ ভয়েস শনাক্তকরণ নেই। নিচের "বাংলা ভয়েস রেকর্ড করুন (AI)" বোতাম ব্যবহার করুন।';
          showFallbackRecorder(true);
          return;
        }

        const allowed = await probeMicrophonePermission();
        if (!allowed) return;

        startRecognition(lang, lang === 'bn-BD');
      });
    }

    function cleanupRecorder() {
      if (recordTimer) { global.clearInterval(recordTimer); recordTimer = null; }
      if (recordStopTimeout) { global.clearTimeout(recordStopTimeout); recordStopTimeout = null; }
      if (mediaRecordStream) {
        mediaRecordStream.getTracks().forEach(t => t.stop());
        mediaRecordStream = null;
      }
      mediaRecorder = null;
      if (fallbackRecBtn) {
        fallbackRecBtn.classList.remove('recording');
        clearNode(fallbackRecBtn);
        fallbackRecBtn.appendChild(el('i', { className: 'fa-solid fa-circle-dot', 'aria-hidden': 'true' }));
        fallbackRecBtn.appendChild(document.createTextNode(' বাংলা ভয়েস রেকর্ড করুন (AI)'));
      }
    }

    async function startVoiceRecorderFallback() {
      await stopSpeaking();
      if (mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia || typeof global.MediaRecorder !== 'function') {
        const msg = global.location.protocol === 'file:'
          ? 'ফাইল (file://) মোডে ব্রাউজার মাইক্রোফোন ব্লক করে—http://127.0.0.1:3000 বা Android APK ব্যবহার করুন।'
          : 'এই ব্রাউজারে অডিও রেকর্ড করা যায় না।';
        if (statusEl) statusEl.textContent = msg;
        global.AppShell?.toast(msg, 'error');
        return;
      }
      if (global.AgriAI && !global.AgriAI.hasConsent()) {
        const msg = 'বাংলা AI ভয়েস ব্যবহার করতে আগে সেটিংসে AI সম্মতি দিন।';
        if (statusEl) statusEl.textContent = msg;
        global.AppShell?.toast(msg, 'error');
        return;
      }
      try {
        mediaRecordStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mimeType = global.MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus'
          : global.MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm'
            : global.MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '';
        const recOptions = { audioBitsPerSecond: 24000, ...(mimeType ? { mimeType } : {}) };
        const chunks = [];
        try {
          mediaRecorder = new global.MediaRecorder(mediaRecordStream, recOptions);
        } catch (_) {
          mediaRecorder = mimeType ? new global.MediaRecorder(mediaRecordStream, { mimeType }) : new global.MediaRecorder(mediaRecordStream);
        }
        const actualMime = mediaRecorder.mimeType || mimeType || 'audio/webm';

        let secsLeft = 15;
        if (fallbackRecBtn) {
          fallbackRecBtn.hidden = false;
          fallbackRecBtn.classList.add('recording');
          const renderRecBtn = () => {
            clearNode(fallbackRecBtn);
            fallbackRecBtn.appendChild(el('i', { className: 'fa-solid fa-stop', 'aria-hidden': 'true' }));
            fallbackRecBtn.appendChild(document.createTextNode(` থামান (${secsLeft.toLocaleString('bn-BD')} সে.)`));
          };
          renderRecBtn();
          recordTimer = global.setInterval(() => {
            secsLeft -= 1;
            if (secsLeft >= 0) renderRecBtn();
          }, 1000);
        }
        if (statusEl) statusEl.textContent = 'বাংলা ভয়েস রেকর্ড হচ্ছে… কথা শেষে "থামান" চাপুন';

        recordStopTimeout = global.setTimeout(() => {
          if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop();
        }, 15000);

        mediaRecorder.ondataavailable = ev => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        mediaRecorder.onstop = async () => {
          cleanupRecorder();
          const blob = new Blob(chunks, { type: actualMime });
          if (blob.size < 200) {
            if (statusEl) statusEl.textContent = 'রেকর্ডিং খুব ছোট—আবার চেষ্টা করুন।';
            return;
          }
          if (statusEl) statusEl.textContent = 'রেকর্ড করা বাংলা অডিও AI-তে পাঠানো হচ্ছে…';
          try {
            const base64 = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => {
                const res = String(reader.result || '');
                const idx = res.indexOf(',');
                resolve(idx >= 0 ? res.slice(idx + 1) : res);
              };
              reader.onerror = () => reject(new Error('অডিও পড়া যায়নি'));
              reader.readAsDataURL(blob);
            });
            const rawAudioResp = await global.AgriAI.transcribeAndAnswerAudio(base64, actualMime, buildSystemInstruction());
            let parsedTranscript = '';
            let answer = String(rawAudioResp || '');
            try {
              const parsed = JSON.parse(answer.replace(/^```(?:json)?\s*|\s*```$/gi, ''));
              if (parsed && typeof parsed.answer === 'string' && parsed.answer.trim()) {
                parsedTranscript = String(parsed.transcript || '').trim();
                answer = parsed.answer.trim();
              }
            } catch (_) { /* use raw text if non-JSON */ }

            resultEl.closest('.voicebox')?.classList.add('chat-mode');
            document.body.classList.add('voice-chat-active');
            document.querySelector('.app')?.classList.add('voice-chat-active');
            if (parsedTranscript) {
              resultEl.appendChild(el('article', { className: 'chat-message user' }, [
                el('span', { className: 'chat-sender', text: 'আপনি (ভয়েস)' }),
                el('p', { className: 'chat-user-text', text: parsedTranscript })
              ]));
              conversation.push({ role: 'user', text: parsedTranscript.slice(0, 4000) });
            }
            const cleanLines = parseAnswerLines(answer);
            const finalLines = cleanLines.length ? cleanLines : [answer];
            renderReply('আপনার কৃষি প্রশ্নের উত্তর', finalLines, 'AgriCare AI · বাংলা অডিও', finalLines.join(' '), null, true, []);
            conversation.push({
              role: 'model',
              text: answer.slice(0, 4000),
              title: 'আপনার কৃষি প্রশ্নের উত্তর',
              category: 'AgriCare AI · বাংলা অডিও',
              sources: []
            });
            conversation = conversation.slice(-MAX_STORED_MESSAGES);
            writeConversation(conversation);
            if (statusEl) statusEl.textContent = 'ভয়েস মেসেজের উত্তর প্রস্তুত';
          } catch (audioErr) {
            const rawMsg = String(audioErr?.message || '');
            const msg = rawMsg
              ? `ভয়েস AI সমস্যা: ${rawMsg.slice(0, 180)}`
              : 'এই মুহূর্তে সরাসরি অডিও বার্তা সার্ভারে সমর্থিত নয়। লিখে প্রশ্ন করুন।';
            if (statusEl) statusEl.textContent = msg;
            global.AppShell?.toast(msg, 'error');
          }
        };
        mediaRecorder.start();
      } catch (_) {
        cleanupRecorder();
        global.AppShell?.toast('অডিও রেকর্ডের জন্য মাইক্রোফোনের অনুমতি দিন', 'error');
      }
    }

    fallbackRecBtn?.addEventListener('click', startVoiceRecorderFallback);
  }

  global.VoiceModule = {
    getRankedBengaliVoices,
    getRankedBengaliVoicesAsync,
    pickBengaliVoice,
    formatForNaturalSpeech,
    speakBengali,
    pauseSpeaking,
    resumeSpeaking,
    stopSpeaking,
    listenOnce,
    matchVoiceQuery,
    initVoicePage
  };
})(window);

/* ==========================================================================
   AgriCare — Bengali Voice Assistant (STT + TTS + 12-Disease KB Matching)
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

  let activeUtterance = null;

  function speakBengali(text) {
    if (!('speechSynthesis' in global)) {
      global.AppShell?.toast('এই ব্রাউজারে অডিও পড়া (TTS) সমর্থিত নয়', 'error');
      return false;
    }
    stopSpeaking();
    const cleanText = String(text || '').replace(/\s+/g, ' ').trim();
    if (!cleanText) return false;
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'bn-BD';
    utterance.rate = 0.96;
    const voices = global.speechSynthesis.getVoices();
    const bnVoice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith('bn'));
    if (bnVoice) utterance.voice = bnVoice;
    activeUtterance = utterance;
    global.speechSynthesis.speak(utterance);
    return true;
  }

  function stopSpeaking() {
    if ('speechSynthesis' in global) {
      global.speechSynthesis.cancel();
    }
    activeUtterance = null;
  }

  function matchVoiceQuery(rawQuery) {
    const q = String(rawQuery || '').trim().toLowerCase();
    if (!q) return null;

    // 1. Match against 12-class pathology KB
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

    // 2. Match fertilizer / soil / loan / weather / helpline topics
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

  function initVoicePage() {
    const chipsWrap = document.getElementById('voiceChips');
    const input = document.getElementById('voiceText');
    const askBtn = document.getElementById('voiceAskBtn');
    const micBtn = document.getElementById('micBtn');
    const statusEl = document.getElementById('voiceStatus');
    const resultEl = document.getElementById('voiceResult');
    if (!input || !resultEl) return;

    const { el, clearNode } = global.Security;

    if (chipsWrap) {
      clearNode(chipsWrap);
      VOICE_CHIPS.forEach(chipText => {
        const btn = el('button', {
          type: 'button',
          className: 'voice-chip',
          text: chipText,
          onClick: () => {
            input.value = chipText;
            handleAsk();
          }
        });
        chipsWrap.appendChild(btn);
      });
    }

    function renderAnswer(queryText) {
      const match = matchVoiceQuery(queryText);
      if (!match) {
        global.AppShell?.toast('আপনার প্রশ্ন লিখুন বা মাইক্রোফোনে বলুন', 'error');
        return;
      }
      clearNode(resultEl);

      const header = el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;' }, [
        el('span', { className: 'tag', text: match.category })
      ]);

      const title = el('h4', { style: 'font-size:15px;font-weight:800;margin-bottom:8px;color:var(--green-dark);', text: match.title });
      const list = el('ul', { style: 'padding-left:18px;margin:0;display:grid;gap:6px;text-align:left;' },
        match.lines.map(line => el('li', { text: line }))
      );

      const controls = el('div', { className: 'tts-controls' }, [
        el('button', {
          type: 'button',
          className: 'secondary-btn',
          onClick: () => speakBengali(match.speakText)
        }, [el('i', { className: 'fa-solid fa-volume-high', 'aria-hidden': 'true' }), ' আবার শুনুন']),
        el('button', {
          type: 'button',
          className: 'secondary-btn',
          onClick: () => stopSpeaking()
        }, [el('i', { className: 'fa-solid fa-stop', 'aria-hidden': 'true' }), ' থামান'])
      ]);

      resultEl.appendChild(header);
      resultEl.appendChild(title);
      resultEl.appendChild(list);
      resultEl.appendChild(controls);
      resultEl.classList.add('show');

      // Automatic Bengali TTS read-out
      speakBengali(match.speakText);
    }

    function handleAsk() {
      if (!global.Security.rateLimit('voice_ask', 350)) return;
      renderAnswer(input.value);
    }

    if (askBtn) askBtn.addEventListener('click', handleAsk);
    input.addEventListener('keypress', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAsk();
      }
    });

    if (micBtn) {
      micBtn.addEventListener('click', () => {
        const SR = global.SpeechRecognition || global.webkitSpeechRecognition;
        if (!SR) {
          global.AppShell?.toast('এই ব্রাউজারে সরাসরি ভয়েস রেকর্ড সমর্থিত নয়—নিচে লিখে জিজ্ঞাসা করুন', 'error');
          return;
        }
        const rec = new SR();
        rec.lang = global.Storage.getLang() === 'en' ? 'en-US' : 'bn-BD';
        rec.interimResults = false;
        micBtn.classList.add('listening');
        if (statusEl) statusEl.textContent = 'শুনছি... বাংলায় বলুন';

        rec.onresult = event => {
          const transcript = event.results?.[0]?.[0]?.transcript || '';
          input.value = transcript;
          if (statusEl) statusEl.textContent = 'আপনার কথা শোনা হয়েছে';
          micBtn.classList.remove('listening');
          if (transcript.trim()) renderAnswer(transcript);
        };
        rec.onerror = () => {
          micBtn.classList.remove('listening');
          if (statusEl) statusEl.textContent = 'শোনা যায়নি, আবার ট্যাপ করে বলুন';
        };
        rec.onend = () => {
          micBtn.classList.remove('listening');
        };
        try {
          rec.start();
        } catch (_) {
          micBtn.classList.remove('listening');
          global.AppShell?.toast('ভয়েস চালু করা যায়নি', 'error');
        }
      });
    }
  }

  global.VoiceModule = {
    speakBengali,
    stopSpeaking,
    matchVoiceQuery,
    initVoicePage
  };
})(window);

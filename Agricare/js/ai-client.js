/* AgriCare AI client. Provider credentials remain in the Supabase Edge Function. */
(function (global) {
  'use strict';

  const MODEL = 'gemini-3.5-flash-lite';
  const FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite'];
  const CONSENT_STORAGE = 'agricare_gemini_consent_v1';

  function userStorageKey(base) {
    const userId = global.AgriAuth?.getUser?.()?.id;
    return userId ? `${base}:${String(userId)}` : '';
  }

  function removeLegacyKey() {
    const storageKey = userStorageKey('agricare_gemini_api_key_v1');
    try {
      if (storageKey) global.localStorage.removeItem(storageKey);
      global.localStorage.removeItem('agricare_gemini_api_key');
    } catch (_) {
      // Storage may be disabled; nothing else to clear.
    }
  }

  function hasConsent() {
    const storageKey = userStorageKey(CONSENT_STORAGE);
    if (!storageKey) return false;
    try {
      return global.localStorage.getItem(storageKey) === 'yes';
    } catch (_) {
      return false;
    }
  }

  function setConsent(accepted) {
    const storageKey = userStorageKey(CONSENT_STORAGE);
    if (!storageKey) throw new Error('AI সম্মতি সংরক্ষণ করতে আগে লগইন করুন');
    try {
      if (accepted) global.localStorage.setItem(storageKey, 'yes');
      else global.localStorage.removeItem(storageKey);
    } catch (_) {
      throw new Error('গোপনীয়তা সেটিং সংরক্ষণ করা যায়নি');
    }
  }

  function requireReady() {
    if (!hasConsent()) {
      throw new Error('AgriCare AI ব্যবহার করতে আগে সেটিংসে AI service-এ ডেটা পাঠানোর সম্মতি দিন');
    }
    if (!global.AgriAuth?.getUser?.()) throw new Error('AgriCare AI ব্যবহার করতে লগইন করুন');
  }

  async function requestModel(modelName, parts, options) {
    const config = global.AGRICARE_SUPABASE_CONFIG || {};
    const base = String(config.url || '').replace(/\/+$/, '');
    if (!base) throw new Error('AgriCare shared AI service configure করা হয়নি');
    const controller = new AbortController();
    const timeout = global.setTimeout(() => controller.abort(), 45000);
    try {
      const request = {
        contents: options.contents || [{ role: 'user', parts }],
        ...(options.systemInstruction
          ? { systemInstruction: { parts: [{ text: String(options.systemInstruction) }] } }
          : {}),
        ...(options.tools ? { tools: options.tools } : {}),
        generationConfig: {
          temperature: options.temperature ?? 0.3,
          maxOutputTokens: options.maxOutputTokens ?? 700,
          ...(options.json ? { responseMimeType: 'application/json' } : {})
        }
      };
      return await global.AgriAuth.invokeFunction('agricare-ai', { model: modelName, request }, controller.signal);
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('AgriCare AI উত্তর দিতে বেশি সময় নিচ্ছে—আবার চেষ্টা করুন');
      throw error;
    } finally {
      global.clearTimeout(timeout);
    }
  }

  function isOwnDailyQuotaError(error) {
    return /daily agricare ai limit/i.test(String(error?.message || ''));
  }

  async function generateContent(parts, options = {}) {
    requireReady();
    let payload;
    let lastError;
    for (const modelName of FALLBACK_MODELS) {
      try {
        payload = await requestModel(modelName, parts, options);
        break;
      } catch (error) {
        lastError = error;
        if (isOwnDailyQuotaError(error) || error.status === 401 || error.status === 403) {
          throw error;
        }
        // If Google Search grounding tools are attached, fail fast so generateChat drops tools cleanly.
        if (options.tools) {
          throw error;
        }
        const retryable = error.status === 404 || error.status === 429 || error.status === 502 || error.status === 503 ||
          /not found|not supported|no longer available|quota|resource_exhausted|rate.?limit|overloaded|unavailable/i.test(error.message || '');
        if (!retryable) throw error;
      }
    }
    if (!payload) throw lastError || new Error('AgriCare AI মডেল পাওয়া যায়নি');
    const candidate = payload.candidates?.[0];
    const text = candidate?.content?.parts
      ?.map(part => part.text || '')
      .join('')
      .trim();
    if (!text) throw new Error('AgriCare AI কোনো পাঠযোগ্য উত্তর দেয়নি');
    if (options.includeGrounding) {
      const sourceMap = new Map();
      (candidate.groundingMetadata?.groundingChunks || []).forEach(chunk => {
        const source = chunk.web;
        if (source?.uri && /^https?:\/\//i.test(source.uri)) {
          try {
            sourceMap.set(source.uri, {
              title: String(source.title || new URL(source.uri).hostname).slice(0, 180),
              url: source.uri
            });
          } catch (_) {
            // Ignore malformed URLs in optional grounding metadata.
          }
        }
      });
      return { text, sources: [...sourceMap.values()].slice(0, 5) };
    }
    return text;
  }

  function generateText(prompt) {
    return generateContent([{ text: String(prompt) }], { temperature: 0.4, maxOutputTokens: 700 });
  }

  function generateChat(messages, systemInstruction) {
    const contents = [];
    (Array.isArray(messages) ? messages : []).forEach(message => {
      if (!message || (message.role !== 'user' && message.role !== 'model')) return;
      const text = String(message.text || '').slice(0, 4000).trim();
      if (!text) return;
      const previous = contents[contents.length - 1];
      if (previous?.role === message.role) {
        previous.parts[0].text += `\n${text}`;
      } else {
        contents.push({ role: message.role, parts: [{ text }] });
      }
    });
    while (contents[0]?.role === 'model') contents.shift();
    if (!contents.length || contents[contents.length - 1].role !== 'user') {
      return Promise.reject(new Error('কথোপকথনের সর্বশেষ প্রশ্নটি পাওয়া যায়নি'));
    }
    const latestQuery = contents[contents.length - 1]?.parts?.[0]?.text || '';
    const needsLiveSearch = /আজকের\s*(?:বাজারদর|দাম|খবর|সংবাদ)|সর্বশেষ\s*(?:বাজারদর|দাম|খবর)|বাজারদর\s*কত/i.test(latestQuery);

    const request = (enableSearch) => generateContent([], {
      contents,
      systemInstruction: enableSearch
        ? systemInstruction
        : `${systemInstruction}\nএই অনুরোধে ওয়েব অনুসন্ধান সুবিধা পাওয়া যায়নি। বর্তমান তথ্য নিশ্চিত করবেন না, অনুসন্ধান করেছেন বলবেন না, এবং কোনো সূত্র তৈরি করবেন না।`,
      ...(enableSearch ? { tools: [{ googleSearch: {} }] } : {}),
      includeGrounding: true,
      temperature: 0.35,
      maxOutputTokens: 900
    });

    if (!needsLiveSearch) {
      return request(false);
    }

    return request(true).catch(error => {
      if (isOwnDailyQuotaError(error) || error.status === 401 || error.status === 403) {
        throw error;
      }
      return request(false).then(result => ({ ...result, searchUnavailable: true }));
    });
  }

  function generateJson(prompt) {
    return generateContent([{ text: String(prompt) }], {
      json: true,
      temperature: 0.2,
      maxOutputTokens: 500
    });
  }

  function analyzeLeaf(dataUrl, prompt) {
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(String(dataUrl || ''));
    if (!match) return Promise.reject(new Error('বিশ্লেষণের জন্য বৈধ ছবি পাওয়া যায়নি'));
    return generateContent([
      { text: String(prompt) },
      { inline_data: { mime_type: match[1].toLowerCase(), data: match[2] } }
    ], { json: true, temperature: 0.1, maxOutputTokens: 300 });
  }

  function transcribeAndAnswerAudio(base64Audio, mimeType, systemInstruction) {
    const cleanMime = String(mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    const cleanData = String(base64Audio || '').trim();
    if (!cleanData) return Promise.reject(new Error('রেকর্ড করা অডিও পাওয়া যায়নি'));
    return generateContent([
      { text: 'এই অডিওতে একজন বাংলাদেশি কৃষক বাংলায় (বা আঞ্চলিক বাংলায়) প্রশ্ন করেছেন। অডিওটি মনোযোগ দিয়ে শুনে শুধু এই JSON দিন: {"transcript":"কৃষকের বলা কথাটি বাংলায় লিখুন","answer":"সহজ বাংলায় ব্যবহারিক কৃষি পরামর্শ"}।' },
      { inline_data: { mime_type: cleanMime, data: cleanData } }
    ], {
      systemInstruction: systemInstruction || undefined,
      json: true,
      temperature: 0.3,
      maxOutputTokens: 900
    });
  }

  // Silently remove any legacy client-side keys; provider credentials live server-side only.
  removeLegacyKey();

  global.AgriAI = {
    MODEL,
    hasConsent,
    setConsent,
    generateText,
    generateChat,
    generateJson,
    analyzeLeaf,
    transcribeAndAnswerAudio
  };
})(window);

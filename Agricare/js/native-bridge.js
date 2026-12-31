/* ==========================================================================
   AgriCare — Capacitor 9 Native Bridge with Graceful PC Web Fallbacks
   ========================================================================== */
(function (global) {
  'use strict';

  function isNative() {
    return Boolean(global.Capacitor?.isNativePlatform?.());
  }

  function getPlugin(name) {
    return global.Capacitor?.Plugins?.[name] || null;
  }

  async function httpGet(url, headers = {}, timeoutMs = 10000) {
    const capHttp = isNative() ? getPlugin('CapacitorHttp') : null;
    if (capHttp && typeof capHttp.get === 'function') {
      const effectiveTimeout = Math.max(Number(timeoutMs) || 10000, 12000);
      let timer;
      const reqPromise = capHttp.get({
        url: String(url),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36',
          ...(headers || {})
        },
        responseType: 'text',
        connectTimeout: Math.min(effectiveTimeout, 10000),
        readTimeout: effectiveTimeout
      });
      const timeoutPromise = new Promise((_, reject) => {
        timer = global.setTimeout(() => reject(new Error('নেটওয়ার্ক অনুরোধে বেশি সময় লাগছে')), effectiveTimeout + 1000);
      });
      try {
        const res = await Promise.race([reqPromise, timeoutPromise]);
        const status = Number(res?.status) || 0;
        const rawData = res?.data;
        const text = typeof rawData === 'string'
          ? rawData
          : rawData !== undefined && rawData !== null
            ? JSON.stringify(rawData)
            : '';
        return {
          ok: status >= 200 && status < 300,
          status,
          data: rawData,
          text
        };
      } finally {
        global.clearTimeout(timer);
      }
    }

    const controller = new AbortController();
    const timer = global.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(String(url), { headers: headers || {}, signal: controller.signal });
      const text = await res.text();
      let data = text;
      const ctype = (res.headers.get('content-type') || '').toLowerCase();
      if (ctype.includes('application/json') || /^[\s]*[\[{]/.test(text)) {
        try { data = JSON.parse(text); } catch (_) { /* keep text */ }
      }
      return { ok: res.ok, status: res.status, data, text };
    } finally {
      global.clearTimeout(timer);
    }
  }

  /* ---- Text-to-Speech ---- */
  async function getVoices() {
    if (isNative()) {
      const tts = getPlugin('TextToSpeech');
      if (tts && typeof tts.getSupportedVoices === 'function') {
        try {
          const res = await tts.getSupportedVoices();
          return Array.isArray(res?.voices) ? res.voices : [];
        } catch (_) {
          return [];
        }
      }
    }
    if ('speechSynthesis' in global) {
      return global.speechSynthesis.getVoices() || [];
    }
    return [];
  }

  async function speak(options) {
    const tts = isNative() ? getPlugin('TextToSpeech') : null;
    if (!tts || typeof tts.speak !== 'function') {
      throw new Error('Native TextToSpeech plugin unavailable');
    }
    return tts.speak({
      text: String(options?.text || ''),
      lang: options?.lang || 'bn-BD',
      rate: Number(options?.rate) || 0.94,
      pitch: Number(options?.pitch) || 1.0,
      volume: Number(options?.volume) || 1.0,
      ...(Number.isInteger(options?.voice) && options.voice >= 0 ? { voice: options.voice } : {}),
      queueStrategy: options?.queueStrategy ?? 0
    });
  }

  async function stopSpeak() {
    const tts = isNative() ? getPlugin('TextToSpeech') : null;
    if (tts && typeof tts.stop === 'function') {
      try { await tts.stop(); } catch (_) { /* ignore */ }
    }
  }

  async function openTtsInstall() {
    const tts = isNative() ? getPlugin('TextToSpeech') : null;
    if (tts && typeof tts.openInstall === 'function') {
      return tts.openInstall();
    }
    throw new Error('TTS install helper only available on Android');
  }

  /* ---- Speech Recognition (STT) ---- */
  let sttHandles = [];
  let sttActive = false;

  async function cleanupSttListeners() {
    const handles = sttHandles.splice(0, sttHandles.length);
    await Promise.all(handles.map(h => h?.remove?.().catch(() => {})));
  }

  async function startSpeechRecognition({ lang = 'bn-BD', onPartial, onFinal, onState, onError } = {}) {
    const sr = isNative() ? getPlugin('SpeechRecognition') : null;
    if (!sr) return { supported: false };

    try {
      const perm = await sr.requestPermissions();
      if (perm?.speechRecognition && perm.speechRecognition !== 'granted') {
        onError?.('not-allowed', 'মাইক্রোফোনের অনুমতি দেওয়া হয়নি। অ্যাপ সেটিংস থেকে Microphone অনুমতি দিন।');
        return { supported: true, started: false };
      }
      const avail = await sr.available();
      if (!avail?.available) {
        onError?.('service-not-allowed', 'এই ডিভাইসে Google Voice Typing / Speech Recognition চালু নেই।');
        return { supported: true, started: false };
      }

      const attempts = String(lang).startsWith('bn')
        ? [
          { language: 'bn-BD', popup: false },
          { language: 'bn-IN', popup: false },
          { language: 'bn-BD', popup: true },
          { language: 'bn-IN', popup: true }
        ]
        : [
          { language: lang, popup: false },
          { language: lang, popup: true }
        ];

      let attemptIdx = 0;
      let latestText = '';
      let emittedFinal = false;
      let transitioning = false;
      let readyResolve = null;

      await cleanupSttListeners();
      sttActive = true;

      const emitFinalOnce = (txt) => {
        if (emittedFinal) return;
        const clean = String(txt || latestText || '').trim();
        emittedFinal = true;
        sttActive = false;
        cleanupSttListeners();
        if (clean) onFinal?.(clean);
        else onState?.('stopped', '');
      };

      const failAndStop = (code, msg) => {
        if (emittedFinal) return;
        emittedFinal = true;
        sttActive = false;
        cleanupSttListeners();
        onError?.(code, msg || '');
      };

      const waitNextSessionReady = () => new Promise(resolve => {
        let settled = false;
        const finishWait = () => {
          if (settled) return;
          settled = true;
          readyResolve = null;
          resolve();
        };
        readyResolve = finishWait;
        global.setTimeout(finishWait, 260);
      });

      const runAttempt = async (idx) => {
        if (!sttActive || emittedFinal) return;
        attemptIdx = idx;
        const cfg = attempts[idx];
        latestText = '';
        transitioning = false;
        if (cfg.popup) {
          onState?.('started', 'popup');
        }
        try {
          const res = await sr.start({
            language: cfg.language,
            maxResults: 1,
            partialResults: !cfg.popup,
            popup: cfg.popup,
            prompt: cfg.popup ? 'বাংলায় বলুন…' : undefined
          });
          if (cfg.popup && sttActive && !emittedFinal) {
            const picked = Array.isArray(res?.matches) && res.matches[0] ? String(res.matches[0]).trim() : '';
            if (picked) emitFinalOnce(picked);
            else emitFinalOnce('');
          } else if (!cfg.popup && Array.isArray(res?.matches) && res.matches[0] && sttActive && !emittedFinal) {
            emitFinalOnce(res.matches[0]);
          }
        } catch (startErr) {
          if (!sttActive || emittedFinal) return;
          const nextIdx = attemptIdx + 1;
          if (nextIdx < attempts.length && !latestText) {
            transitioning = true;
            await waitNextSessionReady();
            if (sttActive && !emittedFinal) runAttempt(nextIdx);
            return;
          }
          failAndStop(startErr?.code || 'start-failed', startErr?.message || 'ভয়েস চালু করা যায়নি');
        }
      };

      const hPartial = await sr.addListener('partialResults', ev => {
        const txt = Array.isArray(ev?.matches) && ev.matches[0]
          ? String(ev.matches[0])
          : String(ev?.accumulatedText || ev?.accumulated || '');
        if (txt.trim()) {
          latestText = txt.trim();
          onPartial?.(latestText);
        }
      });
      const hReady = await sr.addListener('readyForNextSession', () => {
        readyResolve?.();
      });
      const hState = await sr.addListener('listeningState', ev => {
        const state = ev?.state || ev?.status || (ev?.listening ? 'started' : 'stopped');
        if (state === 'started') {
          onState?.('started');
        } else if (state === 'stopped' && sttActive && !transitioning) {
          if (latestText) {
            emitFinalOnce(latestText);
          } else if (ev?.reason === 'silence' || ev?.reason === 'error') {
            // Let hErr / retry cascade decide if more attempts remain
          } else {
            emitFinalOnce('');
          }
        }
      });
      const hErr = await sr.addListener('error', async ev => {
        if (!sttActive || emittedFinal) return;
        const code = String(ev?.code || 'unknown');
        const msg = String(ev?.message || '');
        const fatalPermission = /permission|not-allowed/i.test(code) || /missing permission/i.test(msg);
        if (latestText) {
          emitFinalOnce(latestText);
          return;
        }
        const nextIdx = attemptIdx + 1;
        if (!fatalPermission && nextIdx < attempts.length) {
          transitioning = true;
          await waitNextSessionReady();
          if (sttActive && !emittedFinal) runAttempt(nextIdx);
          return;
        }
        failAndStop(code, msg);
      });
      sttHandles.push(hPartial, hReady, hState, hErr);

      await runAttempt(0);
      return { supported: true, started: true };
    } catch (err) {
      sttActive = false;
      await cleanupSttListeners();
      onError?.(err?.code || 'start-failed', err?.message || 'ভয়েস চালু করা যায়নি');
      return { supported: true, started: false };
    }
  }

  async function stopSpeechRecognition() {
    const sr = isNative() ? getPlugin('SpeechRecognition') : null;
    if (!sr) return;
    try {
      const last = await sr.getLastPartialResult?.().catch(() => null);
      await sr.stop();
      if (last?.available && last.text) return last.text;
    } catch (_) {
      try { await sr.forceStop?.(); } catch (__) { /* ignore */ }
    } finally {
      sttActive = false;
      await cleanupSttListeners();
    }
    return '';
  }

  /* ---- Pure-JS Base64 & DataURL Decoder (ZERO fetch() calls) ---- */
  function dataUrlToFile(dataUrl, filename = 'leaf.jpg') {
    const match = /^data:([^;,]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(String(dataUrl || '').trim());
    if (!match) {
      throw new Error('অবৈধ ছবির ডেটা');
    }
    const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    const cleanB64 = match[2].replace(/\s+/g, '');
    const binStr = global.atob(cleanB64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i += 1) {
      bytes[i] = binStr.charCodeAt(i);
    }
    const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpeg';
    const safeName = String(filename || `agricare-${Date.now()}.${ext}`).replace(/[^a-zA-Z0-9._-]/g, '_');
    return new File([bytes], safeName, { type: mime });
  }

  function renderWebPathToDataUrl(webPath, maxSize = 1024, quality = 0.80) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const nw = Math.max(1, img.naturalWidth || img.width || 1);
          const nh = Math.max(1, img.naturalHeight || img.height || 1);
          const scale = Math.min(1, maxSize / Math.max(nw, nh));
          const w = Math.max(1, Math.round(nw * scale));
          const h = Math.max(1, Math.round(nh * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch (_) {
          reject(new Error('ছবি পড়া যায়নি'));
        }
      };
      img.onerror = () => reject(new Error('ছবি লোড করা যায়নি'));
      img.src = String(webPath);
    });
  }

  async function extractDataUrlFromCameraItem(item) {
    if (!item || typeof item !== 'object') return '';
    const rawFmt = String(item.format || item.metadata?.format || 'jpeg').toLowerCase();
    const mimeSub = rawFmt === 'png' ? 'png' : rawFmt === 'webp' ? 'webp' : 'jpeg';

    // Case 1: legacy base64String
    if (item.base64String && String(item.base64String).trim().length > 20) {
      const clean = String(item.base64String).replace(/^data:image\/[a-z0-9+.-]+;base64,/i, '').replace(/\s+/g, '');
      return `data:image/${mimeSub};base64,${clean}`;
    }

    // Case 2: dataUrl
    if (typeof item.dataUrl === 'string' && /^data:image\//i.test(item.dataUrl.trim())) {
      return item.dataUrl.trim();
    }

    // Case 3: webPath rendered directly via Image + Canvas (same-origin, zero fetch(), strips EXIF/GPS)
    if (item.webPath) {
      try {
        return await renderWebPathToDataUrl(item.webPath, 1024, 0.80);
      } catch (_) {
        // Fall through to Filesystem.readFile / thumbnail
      }
    }

    // Case 4: Capacitor 9 uri or legacy path via Filesystem.readFile (zero fetch())
    const uriOrPath = item.uri || item.path;
    const fsPlugin = getPlugin('Filesystem');
    if (uriOrPath && fsPlugin && typeof fsPlugin.readFile === 'function') {
      const rawStr = String(uriOrPath);
      const pathCandidates = [rawStr];
      if (rawStr.startsWith('/')) pathCandidates.push(`file://${rawStr}`);
      else if (rawStr.startsWith('file://')) pathCandidates.push(rawStr.slice(7));

      for (const candidate of pathCandidates) {
        try {
          const fileRes = await fsPlugin.readFile({ path: candidate });
          if (fileRes?.data && String(fileRes.data).trim().length > 20) {
            const rawB64 = String(fileRes.data).replace(/^data:image\/[a-z0-9+.-]+;base64,/i, '').replace(/\s+/g, '');
            const detectedMime = candidate.toLowerCase().endsWith('.png')
              ? 'png'
              : candidate.toLowerCase().endsWith('.webp')
                ? 'webp'
                : mimeSub;
            return `data:image/${detectedMime};base64,${rawB64}`;
          }
        } catch (_) { /* try next path candidate or thumbnail fallback */ }
      }
    }

    // Case 5: Capacitor 9 thumbnail base64 fallback
    if (item.thumbnail && String(item.thumbnail).trim().length > 20) {
      const thumb = String(item.thumbnail).trim();
      return /^data:image\//i.test(thumb)
        ? thumb
        : `data:image/jpeg;base64,${thumb.replace(/\s+/g, '')}`;
    }

    return '';
  }

  /* ---- Camera / Gallery Picker (Capacitor 9 + v8 fallback, ZERO fetch()) ---- */
  async function pickPhoto(source = 'camera') {
    const cam = isNative() ? getPlugin('Camera') : null;
    if (!cam) return null;

    const wantCamera = source === 'camera';
    if (wantCamera) {
      try {
        await cam.requestPermissions?.({ permissions: ['camera'] });
      } catch (_) { /* continue to camera plugin which handles prompt if needed */ }
    }

    const isCancelError = err => /cancel|dismiss|back|user.*abort|no.*image|empty/i.test(
      `${err?.message || ''} ${err?.code || ''}`
    );

    let pickedItem = null;
    try {
      if (wantCamera) {
        if (typeof cam.takePhoto === 'function') {
          pickedItem = await cam.takePhoto({
            quality: 88,
            cameraDirection: 'REAR',
            correctOrientation: true,
            includeMetadata: true
          });
        } else if (typeof cam.getPhoto === 'function') {
          pickedItem = await cam.getPhoto({
            quality: 88,
            allowEditing: false,
            resultType: 'base64',
            source: 'CAMERA',
            direction: 'REAR',
            correctOrientation: true
          });
        }
      } else {
        if (typeof cam.chooseFromGallery === 'function') {
          const galleryRes = await cam.chooseFromGallery({
            quality: 88,
            allowMultipleSelection: false,
            limit: 1
          });
          pickedItem = galleryRes?.results?.[0] || galleryRes?.photos?.[0] || null;
        } else if (typeof cam.getPhoto === 'function') {
          pickedItem = await cam.getPhoto({
            quality: 88,
            allowEditing: false,
            resultType: 'uri',
            source: 'PHOTOS'
          });
        }
      }
    } catch (err) {
      if (isCancelError(err)) return null;
      // Fallback to legacy getPhoto if v9 takePhoto/chooseFromGallery failed unexpectedly
      if (typeof cam.getPhoto === 'function') {
        try {
          pickedItem = await cam.getPhoto(wantCamera
            ? {
              quality: 88,
              allowEditing: false,
              resultType: 'base64',
              source: 'CAMERA',
              direction: 'REAR',
              correctOrientation: true
            }
            : {
              quality: 88,
              allowEditing: false,
              resultType: 'uri',
              source: 'PHOTOS'
            });
        } catch (fallbackErr) {
          if (isCancelError(fallbackErr)) return null;
          throw fallbackErr;
        }
      } else {
        throw err;
      }
    }

    if (!pickedItem) return null;

    const extractedDataUrl = await extractDataUrlFromCameraItem(pickedItem);
    if (!extractedDataUrl) {
      throw new Error('ছবি পড়া যায়নি—আবার চেষ্টা করুন');
    }
    return dataUrlToFile(extractedDataUrl, `agricare-${Date.now()}.jpeg`);
  }

  /* ---- Geolocation ---- */
  async function getCurrentPosition() {
    const geo = isNative() ? getPlugin('Geolocation') : null;
    if (geo && typeof geo.getCurrentPosition === 'function') {
      const perm = await geo.requestPermissions();
      if (perm?.location === 'denied' && perm?.coarseLocation === 'denied') {
        throw new Error('GPS অবস্থানের অনুমতি দেওয়া হয়নি');
      }
      return geo.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
    }
    if (!navigator.geolocation) {
      throw new Error('এই ব্রাউজারে GPS সমর্থিত নয়');
    }
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 30000
      });
    });
  }

  /* ---- Save & Share Binary/Text Files (PDF / CSV) ---- */
  async function saveAndShareFile(filename, base64Data, mimeType = 'application/pdf', title = 'AgriCare ডকুমেন্ট') {
    const safeName = String(filename || `agricare-${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, '_');
    const fsPlugin = isNative() ? getPlugin('Filesystem') : null;
    const sharePlugin = isNative() ? getPlugin('Share') : null;

    if (isNative() && fsPlugin && sharePlugin) {
      await fsPlugin.writeFile({
        path: safeName,
        data: base64Data,
        directory: 'CACHE'
      });
      const uriRes = await fsPlugin.getUri({
        path: safeName,
        directory: 'CACHE'
      });
      await sharePlugin.share({
        title: String(title || safeName),
        url: uriRes.uri,
        dialogTitle: String(title || safeName)
      });
      return { shared: true, uri: uriRes.uri };
    }

    // PC Web download fallback
    const binStr = global.atob(base64Data);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i += 1) bytes[i] = binStr.charCodeAt(i);
    const blob = new Blob([bytes], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    global.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { downloaded: true };
  }

  /* ---- Android Back Button & Gesture Handler ---- */
  let backHandlerInstalled = false;
  let lastRootBackAt = 0;

  function closeTopmostOverlay() {
    const candidates = [
      document.querySelector('.image-source-dialog')?.closest('.modal-backdrop'),
      document.getElementById('bankSlipModal'),
      document.getElementById('dealerProofModal'),
      document.getElementById('prescriptionModal'),
      document.getElementById('consentModalBackdrop'),
      document.getElementById('newsReaderModal'),
      document.getElementById('marketCreateModal'),
      ...document.querySelectorAll('.modal-backdrop')
    ].filter(Boolean);

    for (const el of candidates) {
      if (el.hidden) continue;
      if (el.id === 'newsReaderModal' || el.id === 'marketCreateModal') {
        el.hidden = true;
        return true;
      }
      el.remove();
      return true;
    }
    return false;
  }

  function setupBackGesture() {
    if (backHandlerInstalled) return false;
    const appPlugin = isNative() ? getPlugin('App') : null;
    if (!appPlugin || typeof appPlugin.addListener !== 'function') return false;
    backHandlerInstalled = true;

    appPlugin.addListener('backButton', ({ canGoBack }) => {
      if (closeTopmostOverlay()) return;

      const page = document.body?.dataset?.page || 'home';
      if (page !== 'home' && page !== 'login') {
        if (canGoBack && global.history.length > 1) {
          global.history.back();
        } else {
          const fallback = page === 'market-listing'
            ? 'market.html'
            : page === 'settings'
              ? 'profile.html'
              : 'index.html';
          global.location.replace(fallback);
        }
        return;
      }

      const now = Date.now();
      if (now - lastRootBackAt <= 2000) {
        lastRootBackAt = 0;
        appPlugin.exitApp?.();
        return;
      }
      lastRootBackAt = now;
      global.AppShell?.toast('অ্যাপ বন্ধ করতে আবার ব্যাক করুন');
    });
    return true;
  }

  document.addEventListener('DOMContentLoaded', () => {
    setupBackGesture();
  }, { once: true });

  global.NativeBridge = {
    isNative,
    getPlugin,
    httpGet,
    dataUrlToFile,
    getVoices,
    speak,
    stopSpeak,
    openTtsInstall,
    startSpeechRecognition,
    stopSpeechRecognition,
    pickPhoto,
    getCurrentPosition,
    saveAndShareFile,
    closeTopmostOverlay,
    setupBackGesture
  };
})(window);

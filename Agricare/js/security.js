/* ==========================================================================
   AgriCare — Client-Side Security, Sanitization & Privacy Guard
   ========================================================================== */
(function (global) {
  'use strict';

  const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB strict limit
  const rateTimestamps = new Map();

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"'`]/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
      '`': '&#96;'
    })[ch]);
  }

  function sanitizeUrl(url, { allowDataImage = false } = {}) {
    if (typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (allowDataImage && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
      return trimmed;
    }
    try {
      const parsed = new URL(trimmed, 'https://agricare.local');
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch (_) {
      return '';
    }
    return '';
  }

  function sanitizeTel(phone) {
    const cleaned = String(phone ?? '').replace(/[^\d+]/g, '');
    return /^[+\d]\d{2,15}$/.test(cleaned) ? cleaned : '';
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    if (attrs && typeof attrs === 'object') {
      Object.entries(attrs).forEach(([key, val]) => {
        if (val === null || val === undefined || val === false) return;
        if (key === 'className') {
          node.className = String(val);
        } else if (key === 'text') {
          node.textContent = String(val);
        } else if (key === 'dataset' && typeof val === 'object') {
          Object.entries(val).forEach(([dk, dv]) => {
            node.dataset[dk] = String(dv);
          });
        } else if (key.startsWith('on') && typeof val === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), val);
        } else if (key === 'href') {
          const safe = val.startsWith('tel:')
            ? (sanitizeTel(val.slice(4)) ? `tel:${sanitizeTel(val.slice(4))}` : '#')
            : (val.endsWith('.html') || val.includes('.html#') ? val : sanitizeUrl(val));
          node.setAttribute('href', safe || '#');
        } else {
          node.setAttribute(key, String(val));
        }
      });
    }
    const list = Array.isArray(children) ? children : [children];
    list.forEach(child => {
      if (child === null || child === undefined || child === false) return;
      if (child instanceof Node) {
        node.appendChild(child);
      } else {
        node.appendChild(document.createTextNode(String(child)));
      }
    });
    return node;
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function readMagicBytes(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (!(reader.result instanceof ArrayBuffer)) {
          reject(new Error('Invalid file buffer'));
          return;
        }
        resolve(new Uint8Array(reader.result));
      };
      reader.onerror = () => reject(new Error('ফাইল পড়া যায়নি'));
      reader.readAsArrayBuffer(file.slice(0, 12));
    });
  }

  async function validateImageMagicBytes(file) {
    if (!(file instanceof File)) {
      throw new Error('সঠিক ছবি ফাইল নির্বাচন করুন');
    }
    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      throw new Error('ছবির আকার সর্বোচ্চ ৫ MB হতে পারবে');
    }
    const bytes = await readMagicBytes(file);
    if (bytes.length < 12) {
      throw new Error('অবৈধ বা ক্ষতিগ্রস্ত ছবি ফাইল');
    }

    const isJpeg = bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF;
    const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47;
    const isWebp =
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;

    if (!isJpeg && !isPng && !isWebp) {
      throw new Error('শুধু আসল JPEG, PNG বা WebP ছবি অনুমোদিত (Magic-Byte যাচাই ব্যর্থ)');
    }
    return isJpeg ? 'image/jpeg' : isPng ? 'image/png' : 'image/webp';
  }

  async function stripExifAndCompress(file, maxWidth = 960, maxHeight = 760, quality = 0.8) {
    await validateImageMagicBytes(file);
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, maxWidth / (img.naturalWidth || img.width || 1), maxHeight / (img.naturalHeight || img.height || 1));
          const width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
          const height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          URL.revokeObjectURL(objectUrl);
          // Re-encoding via Canvas drops all EXIF, camera serials, and GPS tags
          const cleanDataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve({
            dataUrl: cleanDataUrl,
            width,
            height,
            exifStripped: true
          });
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('ছবি প্রক্রিয়াকরণে সমস্যা হয়েছে'));
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('ছবিটি লোড করা যায়নি'));
      };
      img.src = objectUrl;
    });
  }

  function rateLimit(actionKey, cooldownMs = 800) {
    const now = Date.now();
    const last = rateTimestamps.get(actionKey) || 0;
    if (now - last < cooldownMs) return false;
    rateTimestamps.set(actionKey, now);
    return true;
  }

  function debounce(fn, delayMs = 250) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delayMs);
    };
  }

  function computeChecksum(str) {
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16);
  }

  global.Security = {
    MAX_IMAGE_BYTES,
    escapeHtml,
    sanitizeUrl,
    sanitizeTel,
    el,
    clearNode,
    validateImageMagicBytes,
    stripExifAndCompress,
    rateLimit,
    debounce,
    computeChecksum
  };
})(window);

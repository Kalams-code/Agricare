/* Privileged admin UI. All authorization is enforced again by Supabase RLS. */
(function (global) {
  'use strict';

  const AD_TABLE = 'agricare_ad_campaigns';
  const RULE_TABLE = 'agricare_market_price_rules';
  const CATEGORIES = ['চাল ও ধান', 'আলু ও পেঁয়াজ', 'সবজি', 'মসলা ও ডাল', 'তেল ও অন্যান্য'];
  const UNITS = ['কেজি', 'লিটার', 'হালি'];
  let ads = [];
  let rules = [];
  let marketAds = [];
  let uploadedMarketAdPhoto = '';
  let uploadedAdPhoto = '';
  let currentAdPhotoUrl = '';
  let aiUserPage = 1;
  const AI_USERS_PER_PAGE = 50;

  function byId(id) { return document.getElementById(id); }

  function setStatus(id, message, isError = false) {
    const node = byId(id);
    if (!node) return;
    node.textContent = message || '';
    node.classList.toggle('error', isError);
  }

  async function api(path, options) {
    return global.AgriAuth.dataRequest(path, options);
  }

  async function adminAiRequest(body) {
    return global.AgriAuth.invokeFunction('agricare-admin-ai', body);
  }

  function adminAiErrorMessage(error, fallback) {
    const message = String(error?.message || '');
    if (/requested function.*not found|\b404\b/i.test(message)) {
      return 'Admin AI নিয়ন্ত্রণ চালু করতে Supabase schema আপডেট করুন এবং agricare-admin-ai ও agricare-ai Edge Function deploy করুন।';
    }
    return message || fallback;
  }

  async function loadAdminAiSettings() {
    const status = await adminAiRequest({ action: 'status' });
    byId('adminAiEnabled').checked = status.ai_enabled === true;
    setStatus('sharedAiStatus', `${status.key_configured ? 'API key server-এ সংরক্ষিত আছে' : 'API key এখনো সেট করা হয়নি'} · সব ব্যবহারকারীর AI ${status.ai_enabled ? 'চালু' : 'বন্ধ'}.`);
  }

  function renderAiUsers(users) {
    const list = byId('aiUserList');
    const { el, clearNode } = global.Security;
    clearNode(list);
    if (!users.length) {
      list.appendChild(el('p', { className: 'admin-card', text: 'এই পাতায় কোনো ব্যবহারকারী নেই।' }));
      return;
    }
    users.forEach(user => {
      list.appendChild(el('article', { className: 'admin-card admin-ai-user-card' }, [
        el('div', { className: 'admin-ai-user-copy' }, [
          el('strong', { text: user.email }),
          el('small', { text: `আজকের AI request: ${Number(user.requests_today || 0).toLocaleString('bn-BD')}` })
        ]),
        el('button', {
          type: 'button',
          className: `admin-ai-access-btn${user.ai_allowed ? ' is-enabled' : ' is-disabled'}`,
          text: user.ai_allowed ? 'AI চালু' : 'AI বন্ধ',
          'aria-label': `${user.email}: AI ${user.ai_allowed ? 'বন্ধ করুন' : 'চালু করুন'}`,
          onClick: () => setAiUserAccess(user, !user.ai_allowed)
        })
      ]));
    });
  }

  async function loadAiUsers(page = aiUserPage) {
    aiUserPage = Math.max(1, page);
    setStatus('aiUsersStatus', 'ব্যবহারকারী ও AI usage লোড হচ্ছে…');
    const result = await adminAiRequest({ action: 'users', page: aiUserPage, per_page: AI_USERS_PER_PAGE });
    renderAiUsers(Array.isArray(result.users) ? result.users : []);
    byId('aiUsersPageLabel').textContent = `পৃষ্ঠা ${aiUserPage}`;
    byId('aiUsersPrevBtn').disabled = aiUserPage <= 1;
    byId('aiUsersNextBtn').disabled = result.has_more !== true;
    setStatus('aiUsersStatus', 'প্রতি ব্যবহারকারীর AI access এখান থেকে চালু বা বন্ধ করতে পারবেন।');
  }

  async function setAiUserAccess(user, aiAllowed) {
    const buttons = [...byId('aiUserList').querySelectorAll('button')];
    buttons.forEach(button => { button.disabled = true; });
    try {
      await adminAiRequest({ action: 'set-user-access', user_id: user.id, ai_allowed: aiAllowed });
      await loadAiUsers(aiUserPage);
    } catch (error) {
      setStatus('aiUsersStatus', adminAiErrorMessage(error, 'ব্যবহারকারীর AI access বদলানো যায়নি'), true);
      buttons.forEach(button => { button.disabled = false; });
    }
  }

  async function saveAdminAiSettings(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const apiKeyInput = byId('adminGeminiApiKey');
    const apiKey = apiKeyInput.value.trim();
    if (apiKey && (apiKey.length < 20 || apiKey.length > 512 || /\s/.test(apiKey))) {
      setStatus('sharedAiStatus', 'সঠিক Gemini API key দিন (২০–৫১২ অক্ষর, কোনো space নয়)।', true);
      return;
    }
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    setStatus('sharedAiStatus', 'AI settings নিরাপদে সংরক্ষণ হচ্ছে…');
    try {
      const result = await adminAiRequest({ action: 'configure', api_key: apiKey, ai_enabled: byId('adminAiEnabled').checked });
      apiKeyInput.value = '';
      setStatus('sharedAiStatus', `সেটিংস সংরক্ষিত। API key ${result.key_configured ? 'server-এ সুরক্ষিত' : 'সেট করা নেই'}; সব ব্যবহারকারীর AI ${result.ai_enabled ? 'চালু' : 'বন্ধ'}.`);
    } catch (error) {
      setStatus('sharedAiStatus', adminAiErrorMessage(error, 'AI settings সংরক্ষণ হয়নি'), true);
    } finally {
      submit.disabled = false;
    }
  }

  function adPath(id) {
    return `/rest/v1/${AD_TABLE}?id=eq.${encodeURIComponent(id)}`;
  }

  function rulePath(id) {
    return `/rest/v1/${RULE_TABLE}?product_id=eq.${encodeURIComponent(id)}`;
  }

  function marketAdPath(id) {
    return `/rest/v1/market_listings?id=eq.${encodeURIComponent(id)}`;
  }

  async function loadMarketAds() {
    marketAds = [];
    for (let offset = 0; ; offset += 1000) {
      const page = await api(`/rest/v1/market_listings?select=*&order=created_at.desc&limit=1000&offset=${offset}`);
      marketAds.push(...page);
      if (page.length < 1000) break;
    }
    renderMarketAds();
  }

  function renderMarketAds() {
    const list = byId('marketAdList');
    const { el, clearNode } = global.Security;
    clearNode(list);
    byId('marketAdTotalCount').textContent = String(marketAds.length);
    byId('marketAdActiveCount').textContent = String(marketAds.filter(ad => ad.status === 'active' && !ad.admin_hidden).length);
    byId('marketAdBlockedCount').textContent = String(marketAds.filter(ad => ad.admin_hidden).length);
    const query = byId('marketAdSearch').value.trim().toLocaleLowerCase();
    const status = byId('marketAdStatusFilter').value;
    const filteredAds = marketAds.filter(ad => {
      const matchesQuery = !query || [ad.title, ad.crop, ad.location, ad.seller_name, ad.contact_phone]
        .some(value => String(value || '').toLocaleLowerCase().includes(query));
      const matchesStatus = status === 'all' ||
        (status === 'blocked' && ad.admin_hidden) ||
        (status === 'active' && ad.status === 'active' && !ad.admin_hidden) ||
        (status === 'closed' && ad.status !== 'active' && !ad.admin_hidden);
      return matchesQuery && matchesStatus;
    });
    if (!filteredAds.length) {
      list.appendChild(el('p', { className: 'admin-card', text: marketAds.length ? 'এই খোঁজ বা filter-এর সঙ্গে কোনো বিজ্ঞাপন মেলেনি।' : 'এখনো কোনো বাজারের বিজ্ঞাপন নেই। এই ফর্মে নতুন বিজ্ঞাপন যোগ করুন।' }));
      return;
    }
    filteredAds.forEach(ad => {
      const state = ad.admin_hidden ? 'Admin ব্লক করেছে' : ad.status === 'active' ? 'প্রকাশিত' : 'বন্ধ';
      const row = el('article', { className: 'admin-card admin-market-card' }, [
        ad.image_url ? el('img', { className: 'admin-market-thumb', src: ad.image_url, alt: ad.title, onError: event => { event.currentTarget.hidden = true; } }) : null,
        el('div', { className: 'admin-market-copy' }, [
          el('div', { className: 'admin-market-title' }, [
            el('h3', { text: ad.title }),
            el('span', { className: `tag${ad.admin_hidden || ad.status !== 'active' ? ' warning' : ''}`, text: state })
          ]),
          el('p', { text: `${ad.listing_type === 'buy' ? 'কিনতে চাই' : 'বিক্রি'} · ${ad.crop} · ৳${Number(ad.price).toLocaleString('bn-BD')} / ${ad.unit} · ${ad.location}` }),
          el('small', { text: `${ad.seller_name} · ${ad.contact_phone} · ${new Date(ad.created_at).toLocaleDateString('bn-BD')}` }),
          el('div', { className: 'admin-card-actions' }, [
            el('button', { type: 'button', text: 'পরিবর্তন', onClick: () => editMarketAd(ad) }),
            el('button', { type: 'button', text: ad.admin_hidden ? 'আনব্লক' : 'ব্লক', onClick: () => toggleMarketAdBlock(ad) }),
            el('button', { type: 'button', className: 'admin-danger-action', text: 'মুছুন', onClick: () => deleteMarketAd(ad) })
          ])
        ])
      ]);
      list.appendChild(row);
    });
  }

  function editMarketAd(ad) {
    const form = byId('marketAdForm');
    ['id', 'listing_type', 'crop', 'title', 'price', 'unit', 'quantity', 'location', 'contact_phone', 'seller_name', 'description'].forEach(name => {
      form.elements[name].value = ad[name] ?? '';
    });
    form.elements.status_active.checked = ad.status === 'active';
    uploadedMarketAdPhoto = '';
    const preview = byId('marketAdImagePreview');
    if (ad.image_url) {
      preview.src = ad.image_url;
      preview.hidden = false;
    } else {
      preview.removeAttribute('src');
      preview.hidden = true;
    }
    byId('marketAdImage').value = '';
    byId('cancelMarketAdEditBtn').hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function resetMarketAdForm() {
    const form = byId('marketAdForm');
    form.reset();
    form.elements.id.value = '';
    form.elements.status_active.checked = true;
    uploadedMarketAdPhoto = '';
    const preview = byId('marketAdImagePreview');
    preview.removeAttribute('src');
    preview.hidden = true;
    byId('cancelMarketAdEditBtn').hidden = true;
  }

  async function uploadAdminMarketPhoto(dataUrl) {
    const authorized = await api('/rest/v1/rpc/is_agricare_admin', { method: 'POST', body: {} });
    if (authorized !== true) throw new Error('ছবি আপলোডের জন্য Admin access যাচাই হয়নি');
    const config = global.AGRICARE_SUPABASE_CONFIG || {};
    const base = String(config.url || '').replace(/\/+$/, '');
    const userId = global.AgriAuth.getUser()?.id;
    const token = global.AgriAuth.getAccessToken();
    if (!base || !userId || !token) throw new Error('Supabase admin session পাওয়া যায়নি');
    const objectName = `${userId}/${global.crypto.randomUUID()}.jpg`;
    const blob = await (await fetch(dataUrl)).blob();
    const response = await global.fetch(`${base}/storage/v1/object/market-listing-photos/${objectName}`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'image/jpeg',
        'x-upsert': 'false'
      },
      body: blob
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(`ছবি আপলোড হয়নি: ${String(result.message || result.error || `HTTP ${response.status}`).slice(0, 180)}`);
    }
    return `${base}/storage/v1/object/public/market-listing-photos/${objectName}`;
  }

  async function deleteMarketPhoto(imageUrl) {
    if (!imageUrl) return;
    const config = global.AGRICARE_SUPABASE_CONFIG || {};
    const base = String(config.url || '').replace(/\/+$/, '');
    const prefix = '/storage/v1/object/public/market-listing-photos/';
    let url;
    let baseOrigin;
    try { url = new URL(imageUrl); baseOrigin = new URL(base).origin; } catch { return; }
    if (url.origin !== baseOrigin || !url.pathname.startsWith(prefix)) return;
    const objectPath = url.pathname.slice(prefix.length);
    const response = await global.fetch(`${base}/storage/v1/object/market-listing-photos/${objectPath}`, {
      method: 'DELETE',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${global.AgriAuth.getAccessToken()}`
      }
    });
    if (!response.ok && response.status !== 404) throw new Error('পুরোনো ছবি Storage থেকে মুছতে পারেনি');
  }

  async function saveMarketAd(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const id = String(form.elements.id.value || '').trim();
    const safePhone = global.Security.sanitizeTel(form.elements.contact_phone.value);
    if (!safePhone) throw new Error('সঠিক যোগাযোগ নম্বর লিখুন');
    const payload = {
      listing_type: form.elements.listing_type.value,
      crop: form.elements.crop.value.trim(),
      title: form.elements.title.value.trim(),
      price: Number(form.elements.price.value),
      unit: form.elements.unit.value,
      quantity: Number(form.elements.quantity.value),
      location: form.elements.location.value.trim(),
      contact_phone: safePhone,
      seller_name: form.elements.seller_name.value.trim(),
      description: form.elements.description.value.trim(),
      status: form.elements.status_active.checked ? 'active' : 'closed',
      updated_at: new Date().toISOString()
    };
    if (!Number.isFinite(payload.price) || payload.price < 0 || !Number.isFinite(payload.quantity) || payload.quantity <= 0) {
      throw new Error('দাম ও পরিমাণ সঠিকভাবে লিখুন');
    }
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const oldImage = id ? marketAds.find(ad => ad.id === id)?.image_url : '';
      if (uploadedMarketAdPhoto) payload.image_url = await uploadAdminMarketPhoto(uploadedMarketAdPhoto);
      if (id) {
        await api(marketAdPath(id), { method: 'PATCH', body: payload, prefer: 'return=minimal' });
      } else {
        payload.seller_id = global.AgriAuth.getUser()?.id;
        if (!payload.seller_id) throw new Error('Admin account যাচাই করা যায়নি');
        await api('/rest/v1/market_listings', { method: 'POST', body: payload, prefer: 'return=minimal' });
      }
      let cleanupWarning = '';
      if (payload.image_url && oldImage && oldImage !== payload.image_url) {
        try { await deleteMarketPhoto(oldImage); } catch (_) { cleanupWarning = 'পুরোনো ছবিটি Storage-এ থেকে যেতে পারে।'; }
      }
      resetMarketAdForm();
      await loadMarketAds();
      setStatus('marketAdFormStatus', cleanupWarning || 'বাজারের বিজ্ঞাপন সংরক্ষিত হয়েছে।', Boolean(cleanupWarning));
    } finally {
      submit.disabled = false;
    }
  }

  async function toggleMarketAdBlock(ad) {
    try {
      await api(marketAdPath(ad.id), {
        method: 'PATCH',
        body: { admin_hidden: !ad.admin_hidden, updated_at: new Date().toISOString() },
        prefer: 'return=minimal'
      });
      await loadMarketAds();
    } catch (error) {
      global.alert(error.message || 'বিজ্ঞাপনের block অবস্থা বদলানো যায়নি');
    }
  }

  async function deleteMarketAd(ad) {
    if (!global.confirm(`“${ad.title}” বিজ্ঞাপনটি স্থায়ীভাবে মুছবেন?`)) return;
    try {
      await api(marketAdPath(ad.id), { method: 'DELETE', prefer: 'return=minimal' });
      let cleanupWarning = '';
      try { await deleteMarketPhoto(ad.image_url); } catch (_) { cleanupWarning = 'বিজ্ঞাপন মুছে গেছে, তবে ছবিটি Storage-এ থেকে যেতে পারে।'; }
      await loadMarketAds();
      if (cleanupWarning) setStatus('marketAdFormStatus', cleanupWarning, true);
    } catch (error) {
      global.alert(error.message || 'বিজ্ঞাপন মুছতে পারেনি');
    }
  }

  function displayDate(value) {
    if (!value) return 'নির্ধারিত নয়';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'অবৈধ তারিখ' : date.toLocaleString('bn-BD', { dateStyle: 'medium', timeStyle: 'short' });
  }

  function toDateTimeLocal(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 16);
  }

  async function loadAds() {
    ads = await api(`/rest/v1/${AD_TABLE}?select=*&order=sort_order.asc,created_at.desc`);
    renderAds();
  }

  function renderAds() {
    const list = byId('adList');
    const { el, clearNode } = global.Security;
    clearNode(list);
    if (!ads.length) {
      list.appendChild(el('p', { className: 'admin-card', text: 'এখনো কোনো campaign নেই। উপরের ফর্ম থেকে প্রথম বিজ্ঞাপন যোগ করুন।' }));
      return;
    }

    ads.forEach(ad => {
      const state = ad.is_active ? 'সক্রিয়' : 'বন্ধ';
      const imageUrl = global.Security.sanitizeUrl(ad.image_url);
      const row = el('article', { className: 'admin-card admin-campaign-card' }, [
        imageUrl ? el('img', { className: 'admin-campaign-thumb', src: imageUrl, alt: ad.title_bn, onError: event => { event.currentTarget.hidden = true; } }) : null,
        el('div', { className: 'admin-campaign-copy' }, [
          el('div', { className: 'admin-card-head' }, [
            el('div', {}, [
              el('h3', { text: ad.title_bn }),
              el('small', { text: ad.title_en }),
              el('p', { text: `${ad.body_bn} · ${ad.target_path} · ক্রম ${ad.sort_order}` }),
              el('small', { text: `সময়: ${displayDate(ad.starts_at)} — ${displayDate(ad.ends_at)}` })
            ]),
            el('div', { className: 'admin-card-actions' }, [
              el('span', { className: `tag${ad.is_active ? '' : ' warning'}`, text: state }),
              el('button', { type: 'button', text: 'সম্পাদনা', onClick: () => editAd(ad) }),
              el('button', { type: 'button', text: 'মুছুন', onClick: () => deleteAd(ad) })
            ])
          ])
        ])
      ]);
      list.appendChild(row);
    });
  }

  function editAd(ad) {
    const form = byId('adForm');
    ['id', 'title_bn', 'title_en', 'body_bn', 'body_en', 'cta_bn', 'cta_en', 'target_path', 'sort_order'].forEach(name => {
      form.elements[name].value = ad[name] ?? '';
    });
    form.elements.starts_at.value = toDateTimeLocal(ad.starts_at);
    form.elements.ends_at.value = toDateTimeLocal(ad.ends_at);
    form.elements.is_active.checked = Boolean(ad.is_active);
    uploadedAdPhoto = '';
    currentAdPhotoUrl = global.Security.sanitizeUrl(ad.image_url);
    byId('adImageFile').value = '';
    const preview = byId('adImagePreview');
    if (currentAdPhotoUrl) {
      preview.src = currentAdPhotoUrl;
      preview.hidden = false;
    } else {
      preview.removeAttribute('src');
      preview.hidden = true;
    }
    byId('cancelAdEditBtn').hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function resetAdForm() {
    const form = byId('adForm');
    form.reset();
    form.elements.id.value = '';
    form.elements.target_path.value = 'market.html';
    form.elements.sort_order.value = '100';
    form.elements.cta_bn.value = 'বাজার দেখুন';
    form.elements.cta_en.value = 'Visit market';
    uploadedAdPhoto = '';
    currentAdPhotoUrl = '';
    byId('adImageFile').value = '';
    const preview = byId('adImagePreview');
    preview.removeAttribute('src');
    preview.hidden = true;
    byId('cancelAdEditBtn').hidden = true;
  }

  function nullableIso(value) {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new Error('বিজ্ঞাপনের তারিখ সঠিক নয়');
    return date.toISOString();
  }

  async function saveAd(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const values = new FormData(form);
    const id = String(values.get('id') || '').trim();
    const payload = {
      title_bn: String(values.get('title_bn') || '').trim(),
      title_en: String(values.get('title_en') || '').trim(),
      body_bn: String(values.get('body_bn') || '').trim(),
      body_en: String(values.get('body_en') || '').trim(),
      cta_bn: String(values.get('cta_bn') || '').trim(),
      cta_en: String(values.get('cta_en') || '').trim(),
      target_path: String(values.get('target_path') || ''),
      sort_order: Number(values.get('sort_order')),
      starts_at: nullableIso(values.get('starts_at')),
      ends_at: nullableIso(values.get('ends_at')),
      is_active: form.elements.is_active.checked,
      updated_at: new Date().toISOString()
    };
    const oldImageUrl = id ? ads.find(ad => ad.id === id)?.image_url : '';
    let newImageUrl = '';
    if (uploadedAdPhoto) {
      newImageUrl = await uploadAdminMarketPhoto(uploadedAdPhoto);
      payload.image_url = newImageUrl;
    }
    try {
      if (id) {
        await api(adPath(id), { method: 'PATCH', body: payload, prefer: 'return=minimal' });
      } else {
        payload.created_by = global.AgriAuth.getUser()?.id || null;
        await api(`/rest/v1/${AD_TABLE}`, { method: 'POST', body: payload, prefer: 'return=minimal' });
      }
    } catch (error) {
      if (newImageUrl) {
        try { await deleteMarketPhoto(newImageUrl); } catch (_) { /* Keep the original save error. */ }
      }
      throw error;
    }
    let cleanupWarning = '';
    if (newImageUrl && oldImageUrl && oldImageUrl !== newImageUrl) {
      try { await deleteMarketPhoto(oldImageUrl); } catch (_) { cleanupWarning = 'বিজ্ঞাপন আপডেট হয়েছে, তবে পুরোনো ছবিটি Storage-এ থেকে যেতে পারে।'; }
    }
    resetAdForm();
    await loadAds();
    setStatus('adFormStatus', cleanupWarning || 'বিজ্ঞাপন সংরক্ষিত হয়েছে।', Boolean(cleanupWarning));
  }

  async function deleteAd(ad) {
    if (!global.confirm(`“${ad.title_bn}” বিজ্ঞাপনটি মুছবেন?`)) return;
    try {
      await api(adPath(ad.id), { method: 'DELETE', prefer: 'return=minimal' });
      let cleanupWarning = '';
      try { await deleteMarketPhoto(ad.image_url); } catch (_) { cleanupWarning = 'বিজ্ঞাপন মুছে গেছে, তবে ছবিটি Storage-এ থেকে যেতে পারে।'; }
      await loadAds();
      if (cleanupWarning) setStatus('adFormStatus', cleanupWarning, true);
    } catch (error) {
      global.alert(error.message || 'বিজ্ঞাপন মুছতে পারেনি');
    }
  }

  async function loadRules() {
    rules = await api(`/rest/v1/${RULE_TABLE}?select=*&order=priority.asc,product_id.asc`);
    renderRules();
  }

  function renderRules() {
    const list = byId('ruleList');
    const { el, clearNode } = global.Security;
    clearNode(list);
    if (!rules.length) {
      list.appendChild(el('p', { className: 'admin-card', text: 'কোনো criteria নেই। schema.sql-এর প্রাথমিক rules যোগ হয়েছে কি না নিশ্চিত করুন।' }));
      return;
    }

    rules.forEach(rule => {
      const row = el('article', { className: 'admin-card' }, [
        el('div', { className: 'admin-card-head' }, [
          el('div', {}, [
            el('h3', { text: `${rule.product_name_bn} · ${rule.product_id}` }),
            el('p', { text: `${rule.category} · ${rule.unit} · priority ${rule.priority}` }),
            el('small', { text: `Terms: ${(rule.match_terms || []).join(', ')}` })
          ]),
          el('div', { className: 'admin-card-actions' }, [
            el('span', { className: `tag${rule.is_active ? '' : ' warning'}`, text: rule.is_active ? 'সক্রিয়' : 'বন্ধ' }),
            el('button', { type: 'button', text: 'সম্পাদনা', onClick: () => editRule(rule) }),
            el('button', { type: 'button', text: 'মুছুন', onClick: () => deleteRule(rule) })
          ])
        ])
      ]);
      list.appendChild(row);
    });
  }

  function editRule(rule) {
    const form = byId('ruleForm');
    form.elements.product_id.value = rule.product_id;
    form.elements.product_id.disabled = true;
    form.elements.product_name_bn.value = rule.product_name_bn;
    form.elements.category.value = rule.category;
    form.elements.unit.value = rule.unit;
    form.elements.match_terms.value = (rule.match_terms || []).join(', ');
    form.elements.priority.value = rule.priority;
    form.elements.is_active.checked = Boolean(rule.is_active);
    byId('cancelRuleEditBtn').hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function resetRuleForm() {
    const form = byId('ruleForm');
    form.reset();
    form.elements.product_id.disabled = false;
    form.elements.category.value = CATEGORIES[0];
    form.elements.unit.value = UNITS[0];
    form.elements.priority.value = '100';
    form.elements.is_active.checked = true;
    byId('cancelRuleEditBtn').hidden = true;
  }

  function parseMatchTerms(value) {
    const terms = String(value || '').split(',').map(term => term.trim()).filter(Boolean);
    if (!terms.length || terms.length > 15 || terms.some(term => term.length < 2 || term.length > 80)) {
      throw new Error('১–১৫টি alias দিন; প্রতিটি ২ থেকে ৮০ অক্ষর হতে হবে।');
    }
    return [...new Set(terms)];
  }

  async function saveRule(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const payload = {
      product_id: form.elements.product_id.value.trim(),
      product_name_bn: form.elements.product_name_bn.value.trim(),
      category: form.elements.category.value,
      unit: form.elements.unit.value,
      match_terms: parseMatchTerms(form.elements.match_terms.value),
      priority: Number(form.elements.priority.value),
      is_active: form.elements.is_active.checked,
      updated_at: new Date().toISOString()
    };
    if (!/^[a-z0-9-]{2,50}$/.test(payload.product_id)) throw new Error('Product ID-তে শুধু ছোট ইংরেজি অক্ষর, সংখ্যা ও hyphen ব্যবহার করুন।');
    if (!CATEGORIES.includes(payload.category) || !UNITS.includes(payload.unit)) throw new Error('অনুমোদিত category বা unit নির্বাচন করুন।');
    await api(`/rest/v1/${RULE_TABLE}?on_conflict=product_id`, {
      method: 'POST',
      body: payload,
      prefer: 'resolution=merge-duplicates,return=minimal'
    });
    resetRuleForm();
    await loadRules();
    setStatus('ruleFormStatus', 'বাজারদরের matching criteria সংরক্ষিত হয়েছে।');
  }

  async function deleteRule(rule) {
    if (!global.confirm(`“${rule.product_name_bn}” matching rule মুছবেন?`)) return;
    try {
      await api(rulePath(rule.product_id), { method: 'DELETE', prefer: 'return=minimal' });
      await loadRules();
    } catch (error) {
      global.alert(error.message || 'Criteria মুছতে পারেনি');
    }
  }

  function syncAdminSectionFromHash(scrollToTarget = false) {
    const sections = [...document.querySelectorAll('#adminConsole > .admin-section')];
    if (!sections.length) return;
    const hashId = decodeURIComponent(global.location.hash.slice(1));
    const destination = hashId ? byId(hashId) : null;
    const activeSection = destination?.closest('.admin-section') ||
      sections.find(section => section.id === hashId) || sections[0];

    sections.forEach(section => { section.hidden = section !== activeSection; });
    document.querySelectorAll('.admin-nav a[href^="#"]').forEach(link => {
      const active = link.hash === `#${activeSection.id}`;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    if (scrollToTarget && hashId) {
      global.requestAnimationFrame(() => (destination || activeSection).scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }

  function initializeAdminSectionNavigation() {
    const console = byId('adminConsole');
    if (!console || console.dataset.sectionNavigationReady === 'true') return;
    console.dataset.sectionNavigationReady = 'true';
    console.addEventListener('click', event => {
      const link = event.target.closest?.('a[href^="#"]');
      if (!link) return;
      const hashId = link.hash.slice(1);
      const destination = byId(hashId);
      const section = destination?.closest('.admin-section');
      if (!destination || !section) return;

      event.preventDefault();
      if (global.location.hash !== `#${hashId}`) global.history.pushState(null, '', `#${hashId}`);
      syncAdminSectionFromHash(true);
    });
    global.addEventListener('hashchange', () => syncAdminSectionFromHash(true));
    syncAdminSectionFromHash(false);
  }

  async function startAdmin() {
    const gate = byId('adminGate');
    const user = global.AgriAuth.getUser();
    try {
      const authorized = await api('/rest/v1/rpc/is_agricare_admin', { method: 'POST', body: {} });
      if (authorized !== true) {
        const identity = user?.email ? `${user.email} · ${user.id}` : (user?.id || 'অজানা');
        gate.textContent = `এই account-এ Admin access নেই। বর্তমান account: ${identity}. Supabase SQL Editor-এ public.agricare_admin_users টেবিলের user_id-তে এই account-এর auth.users.id UUID থাকতে হবে। একই Supabase project ব্যবহার হচ্ছে কি না এবং সঠিক account দিয়ে লগইন করেছেন কি না যাচাই করুন।`;
        gate.classList.add('error');
        return;
      }
      gate.hidden = true;
      byId('adminConsole').hidden = false;
      initializeAdminSectionNavigation();
      await Promise.all([loadMarketAds(), loadAds(), loadRules()]);
      syncAdminSectionFromHash(Boolean(global.location.hash));
      loadAdminAiSettings().catch(error => setStatus('sharedAiStatus', adminAiErrorMessage(error, 'Admin AI endpoint চালু হয়নি; updated Edge Functions deploy করুন।'), true));
      loadAiUsers(1).catch(error => setStatus('aiUsersStatus', adminAiErrorMessage(error, 'Admin AI endpoint চালু হয়নি; updated Edge Functions deploy করুন।'), true));
    } catch (error) {
      gate.textContent = `Admin যাচাই বা ডেটা লোড করা যায়নি: ${error.message}`;
      gate.classList.add('error');
      gate.hidden = false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    byId('adminSignOutBtn')?.addEventListener('click', () => global.AgriAuth.signOut());
    byId('marketAdForm')?.addEventListener('submit', event => {
      saveMarketAd(event).catch(error => setStatus('marketAdFormStatus', error.message || 'বিজ্ঞাপন সংরক্ষণ হয়নি', true));
    });
    byId('marketAdImage')?.addEventListener('change', async event => {
      const input = event.currentTarget;
      const file = input.files?.[0];
      if (!file) return;
      try {
        const clean = await global.Security.stripExifAndCompress(file, 1200, 900, 0.82);
        uploadedMarketAdPhoto = clean.dataUrl;
        const preview = byId('marketAdImagePreview');
        preview.src = uploadedMarketAdPhoto;
        preview.hidden = false;
      } catch (error) {
        input.value = '';
        uploadedMarketAdPhoto = '';
        setStatus('marketAdFormStatus', error.message || 'ছবি গ্রহণযোগ্য নয়', true);
      }
    });
    byId('cancelMarketAdEditBtn')?.addEventListener('click', resetMarketAdForm);
    byId('marketAdSearch')?.addEventListener('input', renderMarketAds);
    byId('marketAdStatusFilter')?.addEventListener('change', renderMarketAds);
    byId('adForm')?.addEventListener('submit', event => {
      saveAd(event).catch(error => setStatus('adFormStatus', error.message || 'বিজ্ঞাপন সংরক্ষণ হয়নি', true));
    });
    byId('ruleForm')?.addEventListener('submit', event => {
      saveRule(event).catch(error => setStatus('ruleFormStatus', error.message || 'Criteria সংরক্ষণ হয়নি', true));
    });
    byId('cancelAdEditBtn')?.addEventListener('click', resetAdForm);
    byId('adImageFile')?.addEventListener('change', async event => {
      const input = event.currentTarget;
      const file = input.files?.[0];
      if (!file) return;
      try {
        const clean = await global.Security.stripExifAndCompress(file, 1200, 900, 0.82);
        uploadedAdPhoto = clean.dataUrl;
        const preview = byId('adImagePreview');
        preview.src = uploadedAdPhoto;
        preview.hidden = false;
        setStatus('adFormStatus', 'ছবি প্রস্তুত। বিজ্ঞাপন সংরক্ষণ করলে আপলোড হবে।');
      } catch (error) {
        input.value = '';
        uploadedAdPhoto = '';
        const preview = byId('adImagePreview');
        if (currentAdPhotoUrl) preview.src = currentAdPhotoUrl;
        else preview.removeAttribute('src');
        preview.hidden = !currentAdPhotoUrl;
        setStatus('adFormStatus', error.message || 'ছবি গ্রহণযোগ্য নয়', true);
      }
    });
    byId('cancelRuleEditBtn')?.addEventListener('click', resetRuleForm);
    byId('adminAiSettingsForm')?.addEventListener('submit', event => {
      saveAdminAiSettings(event).catch(error => setStatus('sharedAiStatus', error.message || 'AI settings সংরক্ষণ হয়নি', true));
    });
    byId('refreshAiUsersBtn')?.addEventListener('click', () => {
      loadAdminAiSettings().catch(error => setStatus('sharedAiStatus', adminAiErrorMessage(error, 'AI settings লোড হয়নি'), true));
      loadAiUsers(aiUserPage).catch(error => setStatus('aiUsersStatus', adminAiErrorMessage(error, 'ব্যবহারকারী তালিকা লোড হয়নি'), true));
    });
    byId('aiUsersPrevBtn')?.addEventListener('click', () => loadAiUsers(aiUserPage - 1).catch(error => setStatus('aiUsersStatus', adminAiErrorMessage(error, 'ব্যবহারকারী তালিকা লোড হয়নি'), true)));
    byId('aiUsersNextBtn')?.addEventListener('click', () => loadAiUsers(aiUserPage + 1).catch(error => setStatus('aiUsersStatus', adminAiErrorMessage(error, 'ব্যবহারকারী তালিকা লোড হয়নি'), true)));
    global.AgriAuth.ready.then(authorized => {
      if (!authorized) return;
      startAdmin();
    });
  }, { once: true });
})(window);

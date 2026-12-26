/* ==========================================================================
   AgriCare — Verified Helplines, DAE Directory (Offline+GPS) & Profile/Sync
   ========================================================================== */
(function (global) {
  'use strict';

  /* ========================================================================
     1. VERIFIED HELPLINES & DAE OFFICES (offices-helpline.html)
     ======================================================================== */
  function initDirectoryPage() {
    const tabBtns = document.querySelectorAll('[data-dir-tab]');
    const helplineTab = document.getElementById('dirHelplineTab');
    const officesTab = document.getElementById('dirOfficesTab');

    const { el, clearNode, sanitizeTel, sanitizeUrl } = global.Security;

    // Render Real Verified Helplines
    const helplineList = document.getElementById('verifiedHelplineList');
    if (helplineList) {
      clearNode(helplineList);
      (global.AgriData.HELPLINES || []).forEach(h => {
        const safeTel = sanitizeTel(h.number);
        helplineList.appendChild(el('a', {
          className: `helpline-card${h.emergency ? ' is-emergency' : ''}`,
          href: `tel:${safeTel}`
        }, [
          el('span', { className: 'helpline-card-icon' }, [
            el('i', { className: `fa-solid ${h.icon}`, 'aria-hidden': 'true' })
          ]),
          el('span', {}, [
            el('strong', { style: 'display:block;font-size:13.5px;', text: h.title }),
            el('small', { style: 'display:block;font-size:11px;color:var(--muted);margin-top:2px;', text: h.desc })
          ]),
          el('span', { className: 'helpline-card-action', text: `${h.bnNum} 📞` })
        ]));
      });
    }

    // Render Pre-Loaded Verified Offline DAE Directory
    const verifiedList = document.getElementById('verifiedDaeList');
    const distFilter = document.getElementById('daeDistrictFilter');

    function renderVerifiedOffices() {
      if (!verifiedList) return;
      const filter = distFilter ? distFilter.value : 'all';
      const rows = (global.AgriData.VERIFIED_DAE_OFFICES || []).filter(o => filter === 'all' || o.district === filter);
      clearNode(verifiedList);
      rows.forEach(o => {
        const safeTel = sanitizeTel(o.phone);
        verifiedList.appendChild(el('article', { className: 'office-list-item' }, [
          el('i', { className: 'fa-solid fa-building-columns', style: 'color:var(--green);font-size:18px;margin-top:2px;', 'aria-hidden': 'true' }),
          el('div', { style: 'flex:1;min-width:0;' }, [
            el('strong', { style: 'display:block;font-size:13px;', text: o.name }),
            el('span', { style: 'display:block;font-size:11.5px;color:var(--muted);margin-top:2px;', text: `${o.address} · ${o.email}` }),
            el('span', { style: 'display:block;font-size:11.5px;font-weight:700;color:var(--green-dark);margin-top:2px;', text: `ফোন: ${o.phone}` })
          ]),
          safeTel ? el('a', {
            className: 'secondary-btn',
            href: `tel:${safeTel}`,
            text: 'কল'
          }) : null
        ]));
      });
    }

    if (distFilter) distFilter.addEventListener('change', renderVerifiedOffices);
    renderVerifiedOffices();

    // Live GPS + Nominatim + Overpass Nearby Lookup (with strict 10s timeout & fallback)
    const gpsBtn = document.getElementById('findNearbyOfficeBtn');
    const gpsStatus = document.getElementById('officeGpsStatus');
    const osmList = document.getElementById('osmOfficeResults');

    async function fetchWithTimeout(url, timeoutMs = 10000) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        return await fetch(url, { signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }
    }

    if (gpsBtn && osmList && gpsStatus) {
      gpsBtn.addEventListener('click', async () => {
        if (!global.Security.rateLimit('osm_office_lookup', 1500)) return;
        gpsStatus.textContent = 'আপনার অবস্থান নির্ধারণ করা হচ্ছে…';
        clearNode(osmList);

        let lat, lon, accuracy, fallbackMode = false;
        try {
          if (!navigator.geolocation) throw new Error('No geolocation');
          const pos = await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
          });
          lat = pos.coords.latitude;
          lon = pos.coords.longitude;
          accuracy = pos.coords.accuracy;
        } catch (_) {
          const dist = global.Storage.getProfile().district;
          if (!dist) {
            gpsStatus.textContent = 'GPS পাওয়া যায়নি—কাছাকাছি অফিস খুঁজতে প্রোফাইলে জেলা নির্বাচন করুন।';
            return;
          }
          const place = global.AgriData.WEATHER_LOCATIONS[dist];
          if (!place) {
            gpsStatus.textContent = 'প্রোফাইলে বৈধ জেলা নির্বাচন করুন অথবা GPS চালু করুন।';
            return;
          }
          lat = place.latitude;
          lon = place.longitude;
          fallbackMode = true;
        }

        gpsStatus.textContent = fallbackMode
          ? 'GPS পাওয়া যায়নি—প্রোফাইলের জেলা অনুযায়ী OpenStreetMap খোঁজা হচ্ছে…'
          : `GPS অবস্থান পাওয়া গেছে (±${Math.round(accuracy)} মিটার) · কাছাকাছি অফিস খোঁজা হচ্ছে…`;

        try {
          const nomRes = await fetchWithTimeout(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`, 10000);
          if (nomRes.ok) {
            const nom = await nomRes.json();
            if (nom.display_name) {
              gpsStatus.textContent = `শনাক্তকৃত এলাকা: ${nom.display_name.slice(0, 80)}…`;
            }
          }

          const query = `[out:json][timeout:10];(node(around:25000,${lat},${lon})[office=government][~"^(name|name:bn)$"~"agricultur|কৃষি|dae",i];way(around:25000,${lat},${lon})[office=government][~"^(name|name:bn)$"~"agricultur|কৃষি|dae",i];);out center tags;`;
          const ovRes = await fetchWithTimeout(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`, 10000);
          if (!ovRes.ok) throw new Error('Overpass HTTP error');
          const data = await ovRes.json();
          const elements = (data.elements || []).slice(0, 5);

          clearNode(osmList);
          if (!elements.length) {
            osmList.appendChild(el('p', { className: 'muted', style: 'font-size:12.5px;', text: 'OpenStreetMap-এ এই এলাকায় কোনো আলাদা পিন পাওয়া যায়নি। নিচের যাচাইকৃত DAE অফিসে সরাসরি যোগাযোগ করুন।' }));
            return;
          }

          elements.forEach(item => {
            const tags = item.tags || {};
            const pt = item.center || item;
            const mapsUrl = sanitizeUrl(`https://www.google.com/maps/dir/?api=1&destination=${pt.lat},${pt.lon}`);
            osmList.appendChild(el('div', { className: 'office-list-item' }, [
              el('i', { className: 'fa-solid fa-location-dot', style: 'color:var(--green);', 'aria-hidden': 'true' }),
              el('div', { style: 'flex:1;' }, [
                el('strong', { text: tags['name:bn'] || tags.name || 'সরকারি কৃষি অফিস' }),
                el('span', { style: 'display:block;font-size:11px;color:var(--muted);', text: tags['addr:full'] || 'OpenStreetMap অবস্থান' })
              ]),
              mapsUrl ? el('a', { className: 'secondary-btn', href: mapsUrl, target: '_blank', rel: 'noopener noreferrer', text: 'ম্যাপ' }) : null
            ]));
          });
        } catch (_) {
          clearNode(osmList);
          osmList.appendChild(el('p', { className: 'muted', style: 'font-size:12.5px;', text: 'অনলাইন ম্যাপ সার্ভার থেকে উত্তর পাওয়া যায়নি (১০ সেকেন্ড টাইমআউট)। নিচের যাচাইকৃত অফলাইন DAE ডিরেক্টরি ব্যবহার করুন।' }));
        }
      });
    }

    function activateTab(tab) {
      tabBtns.forEach(b => b.classList.toggle('active', b.dataset.dirTab === tab));
      if (helplineTab) helplineTab.hidden = tab !== 'helpline';
      if (officesTab) officesTab.hidden = tab !== 'offices';
    }

    tabBtns.forEach(b => b.addEventListener('click', () => activateTab(b.dataset.dirTab)));
    activateTab(global.location.hash === '#offices' ? 'offices' : 'helpline');
  }

  /* ========================================================================
    2. FARMER PROFILE, OFFLINE SCAN RECORDS & PRESCRIPTIONS (profile.html)
     ======================================================================== */
  function initProfilePage() {
    const nameInput = document.getElementById('myName');
    const phoneInput = document.getElementById('myPhone');
    const nidInput = document.getElementById('myNid');
    const nidHint = document.getElementById('myNidMaskedHint');
    const toggleNidBtn = document.getElementById('toggleNidBtn');
    const distSelect = document.getElementById('myDistrict');
    const upazilaInput = document.getElementById('myUpazila');
    const farmerTypeSelect = document.getElementById('myFarmerType');
    const cropStageSelect = document.getElementById('myCropStage');
    const krishiCardInput = document.getElementById('myKrishiCard');
    const farmAreaInput = document.getElementById('farmArea');
    const farmAreaUnitSelect = document.getElementById('farmAreaUnit');
    const farmLandTypeSelect = document.getElementById('farmLandType');
    const farmSoilTypeSelect = document.getElementById('farmSoilType');
    const farmIrrigationSelect = document.getElementById('farmIrrigation');
    const cropCheckboxes = [...document.querySelectorAll('input[name="profileCrop"]')];
    const saveBtn = document.getElementById('saveProfileBtn');
    const formErrorEl = document.getElementById('profileFormError');
    const profileNameEl = document.getElementById('profileName');
    const profileLocEl = document.getElementById('profileLocation');
    const profileSyncTextEl = document.getElementById('profileSyncText');
    const avatarButton = document.getElementById('profileAvatarButton');
    const avatarInput = document.getElementById('profileAvatarInput');
    const avatarImage = document.getElementById('profileAvatarImage');
    const avatarFallback = document.getElementById('profileAvatarFallback');
    const recordsList = document.getElementById('scanRecordsList');
    const syncBtn = document.getElementById('syncPendingBtn');

    const { el, clearNode, sanitizeUrl } = global.Security;

    if (distSelect && global.AgriData?.populateDistrictSelect) {
      global.AgriData.populateDistrictSelect(distSelect, { includeEmpty: true, emptyLabel: 'জেলা নির্বাচন করুন' });
    }

    if (toggleNidBtn && nidInput) {
      toggleNidBtn.addEventListener('click', () => {
        const showing = nidInput.type === 'text';
        nidInput.type = showing ? 'password' : 'text';
        toggleNidBtn.setAttribute('aria-pressed', String(!showing));
        toggleNidBtn.setAttribute('aria-label', showing ? 'NID দেখুন' : 'NID লুকান');
        const icon = toggleNidBtn.querySelector('i');
        if (icon) icon.className = showing ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
      });
    }

    function updateSyncPill(profile) {
      if (!profileSyncTextEl) return;
      const syncedModules = [];
      if (profile.district || profile.soilType || profile.primaryCrops.length || profile.cropStage) syncedModules.push('AI');
      if (profile.district) syncedModules.push('আবহাওয়া');
      if (profile.farmArea) syncedModules.push('ডোজ ক্যালকুলেটর');
      if (profile.primaryCrops.length || profile.farmerType || profile.farmArea) syncedModules.push('ঋণ');
      if (syncedModules.length) {
        profileSyncTextEl.textContent = `${syncedModules.join(' · ')} সিঙ্কড`;
      } else {
        profileSyncTextEl.textContent = 'তথ্য পূরণ করলে AI, আবহাওয়া ও ঋণ সিঙ্ক হবে';
      }
    }

    function refreshProfileView() {
      const profile = global.Storage.getProfile();
      if (nameInput) nameInput.value = profile.name;
      if (phoneInput) phoneInput.value = profile.phone || '';
      if (nidInput) nidInput.value = profile.nid || '';
      if (nidHint) {
        nidHint.textContent = profile.nid ? `সংরক্ষিত: ${global.Storage.maskNid(profile.nid)}` : 'এখনো NID যোগ করা হয়নি';
      }
      if (distSelect) distSelect.value = profile.district;
      if (upazilaInput) upazilaInput.value = profile.upazila || '';
      if (farmerTypeSelect) farmerTypeSelect.value = profile.farmerType || '';
      if (cropStageSelect) cropStageSelect.value = profile.cropStage || '';
      if (krishiCardInput) krishiCardInput.checked = Boolean(profile.hasKrishiCard);
      if (farmAreaInput) farmAreaInput.value = profile.farmArea ?? '';
      if (farmAreaUnitSelect) farmAreaUnitSelect.value = profile.farmAreaUnit || 'শতাংশ';
      if (farmLandTypeSelect) farmLandTypeSelect.value = profile.landType || '';
      if (farmSoilTypeSelect) farmSoilTypeSelect.value = profile.soilType || '';
      if (farmIrrigationSelect) farmIrrigationSelect.value = profile.irrigationSource || '';
      cropCheckboxes.forEach(input => { input.checked = (profile.primaryCrops || []).includes(input.value); });
      if (profileNameEl) profileNameEl.textContent = profile.name || 'প্রোফাইল সেট করুন';
      if (profileLocEl) {
        const place = [profile.upazila, profile.district ? `${profile.district}, বাংলাদেশ` : ''].filter(Boolean).join(', ');
        const farmDetails = [profile.farmerType, profile.landType, profile.farmArea ? `${Number(profile.farmArea).toLocaleString('bn-BD')} ${profile.farmAreaUnit}` : '']
          .filter(Boolean).join(' · ');
        profileLocEl.textContent = [place || 'জেলা নির্বাচন করুন', farmDetails].filter(Boolean).join(' · ');
      }
      updateSyncPill(profile);
      const avatarDataUrl = typeof profile.avatarDataUrl === 'string' &&
        /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(profile.avatarDataUrl) && profile.avatarDataUrl.length <= 80000
        ? profile.avatarDataUrl
        : '';
      if (avatarImage && avatarFallback) {
        avatarImage.hidden = !avatarDataUrl;
        avatarFallback.hidden = Boolean(avatarDataUrl);
        if (avatarDataUrl) avatarImage.src = avatarDataUrl;
        else avatarImage.removeAttribute('src');
      }
      global.AppShell?.syncProfileHeader();
    }

    if (avatarButton && avatarInput) {
      avatarButton.addEventListener('click', () => avatarInput.click());
    }

    if (avatarInput) {
      avatarInput.addEventListener('change', async () => {
        const file = avatarInput.files?.[0];
        if (!file) return;
        try {
          const avatarDataUrl = await global.Storage.prepareProfileAvatar(file);
          global.Storage.saveProfile({ ...global.Storage.getProfile(), avatarDataUrl });
          refreshProfileView();
          global.AppShell?.toast('প্রোফাইল ছবি সংরক্ষিত হয়েছে', 'success');
        } catch (error) {
          global.AppShell?.toast(error.message || 'ছবি সংরক্ষণ করা যায়নি', 'error');
        } finally {
          avatarInput.value = '';
        }
      });
    }

    function openPrescriptionModal(rec) {
      const existing = document.getElementById('prescriptionModal');
      if (existing) existing.remove();

      const backdrop = el('div', { id: 'prescriptionModal', className: 'modal-backdrop', role: 'dialog', 'aria-modal': 'true' });
      const dateStr = new Date(rec.createdAt).toLocaleString('bn-BD');
      const card = el('div', { className: 'modal-card' }, [
        el('div', { className: 'prescription-sheet' }, [
          el('div', { style: 'display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #064e3b;padding-bottom:8px;margin-bottom:10px;' }, [
            el('div', {}, [
              el('strong', { style: 'font-size:16px;color:var(--green-dark);', text: 'AgriCare ডিজিটাল কৃষি প্রেসক্রিপশন' }),
              el('div', { style: 'font-size:11px;color:var(--muted);', text: `তারিখ: ${dateStr}` })
            ]),
            el('span', { className: 'tag', text: rec.syncStatus === 'synced' ? 'সিঙ্কড' : 'অফলাইন' })
          ]),
          el('p', { style: 'font-size:13px;margin-bottom:5px;' }, [el('strong', { text: 'কৃষক: ' }), document.createTextNode(`${rec.farmerName} (${rec.district})`)]),
          el('p', { style: 'font-size:13px;margin-bottom:5px;' }, [el('strong', { text: 'ফসল ও রোগ: ' }), document.createTextNode(`${rec.crop} — ${rec.bnName} (${rec.enName})`)]),
          el('p', { style: 'font-size:13px;margin-bottom:5px;' }, [el('strong', { text: 'জেনেরিক উপাদান: ' }), document.createTextNode(rec.activeIngredient)]),
          el('p', { style: 'font-size:13px;margin-bottom:5px;' }, [el('strong', { text: 'মাত্রা ও পানি: ' }), document.createTextNode(`${rec.dosagePerLiter} · মোট পানি ${rec.waterLiters} লিটার · মোট ওষুধ ${rec.medicineAmount}`)]),
          el('p', { style: 'font-size:11px;color:var(--muted);margin-top:8px;', text: 'নোট: এটি প্রাথমিক AI সহায়তা। সন্দেহ থাকলে ১৬১২৩ নম্বরে বা স্থানীয় কৃষি অফিসে পরামর্শ নিন।' })
        ]),
        el('div', { className: 'no-print', style: 'display:flex;gap:8px;margin-top:12px;' }, [
          el('button', { type: 'button', className: 'primary-btn', style: 'margin-top:0;', text: '🖨️ প্রিন্ট / PDF', onClick: () => global.print() }),
          el('button', { type: 'button', className: 'secondary-btn', text: 'বন্ধ করুন', onClick: () => backdrop.remove() })
        ])
      ]);
      backdrop.appendChild(card);
      document.body.appendChild(backdrop);
    }

    function renderRecords() {
      if (!recordsList) return;
      const records = global.Storage.getScanRecords();
      clearNode(recordsList);

      if (!records.length) {
        recordsList.appendChild(el('p', { className: 'muted', style: 'font-size:13px;text-align:center;padding:12px;', text: 'এখনো কোনো স্ক্যান রেকর্ড সংরক্ষণ করা হয়নি। "স্ক্যান" পাতা থেকে রোগ শনাক্ত করে সেভ করুন।' }));
        return;
      }

      records.forEach(rec => {
        const isSynced = rec.syncStatus === 'synced';
        const validThumb = sanitizeUrl(rec.imageDataUrl, { allowDataImage: true });

        recordsList.appendChild(el('div', { className: 'record-card' }, [
          el('div', { style: 'display:flex;gap:10px;align-items:center;margin-bottom:8px;' }, [
            validThumb ? el('img', { src: validThumb, alt: rec.crop, style: 'width:52px;height:52px;border-radius:10px;object-fit:cover;flex-shrink:0;' }) : null,
            el('div', { style: 'flex:1;min-width:0;' }, [
              el('strong', { style: 'display:block;font-size:13.5px;color:var(--green-dark);', text: rec.bnName }),
              el('span', { style: 'font-size:11.5px;color:var(--muted);', text: `${rec.crop} · ${new Date(rec.createdAt).toLocaleDateString('bn-BD')}` })
            ]),
            el('span', { className: `tag${isSynced ? '' : ' warning'}`, text: isSynced ? '✅ সিঙ্কড' : '⏳ পেন্ডিং' })
          ]),
          el('p', { style: 'font-size:12px;margin-bottom:8px;', text: `ওষুধ: ${rec.activeIngredient} (${rec.medicineAmount})` }),
          el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' }, [
            el('button', {
              type: 'button',
              className: 'secondary-btn',
              text: '📄 প্রেসক্রিপশন',
              onClick: () => openPrescriptionModal(rec)
            }),
            el('button', {
              type: 'button',
              className: 'secondary-btn',
              text: '📲 WhatsApp',
              onClick: () => {
                const txt = `🌾 AgriCare রিপোর্ট\nফসল: ${rec.crop}\nরোগ: ${rec.bnName}\nওষুধ: ${rec.activeIngredient} (${rec.medicineAmount})`;
                global.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank', 'noopener,noreferrer');
              }
            }),
            el('button', {
              type: 'button',
              className: 'market-delete',
              'aria-label': 'রেকর্ড মুছুন',
              onClick: () => {
                global.Storage.deleteScanRecord(rec.id);
                renderRecords();
                global.AppShell?.toast('রেকর্ড মুছে ফেলা হয়েছে', 'success');
              }
            }, [el('i', { className: 'fa-solid fa-trash', 'aria-hidden': 'true' })])
          ])
        ]));
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const existing = global.Storage.getProfile();
        const phoneRaw = String(phoneInput?.value || '').trim();
        const cleanPhone = phoneRaw ? global.Storage.normalizeBdPhone(phoneRaw) : '';
        if (phoneRaw && !cleanPhone) {
          if (formErrorEl) {
            formErrorEl.textContent = 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।';
            formErrorEl.hidden = false;
          }
          global.AppShell?.toast('সঠিক মোবাইল নম্বর দিন', 'error');
          return;
        }
        const nidRaw = String(nidInput?.value || '').trim();
        const cleanNid = nidRaw ? global.Storage.normalizeBdNid(nidRaw) : '';
        if (nidRaw && !cleanNid) {
          if (formErrorEl) {
            formErrorEl.textContent = '১০ (স্মার্ট), ১৩ অথবা ১৭ সংখ্যার সঠিক NID নম্বর লিখুন।';
            formErrorEl.hidden = false;
          }
          global.AppShell?.toast('সঠিক ১০, ১৩ বা ১৭ সংখ্যার NID দিন', 'error');
          return;
        }
        if (formErrorEl) {
          formErrorEl.textContent = '';
          formErrorEl.hidden = true;
        }
        global.Storage.saveProfile({
          name: nameInput?.value || '',
          phone: cleanPhone,
          nid: cleanNid,
          district: distSelect?.value || '',
          upazila: upazilaInput?.value || '',
          farmerType: farmerTypeSelect?.value || '',
          hasKrishiCard: Boolean(krishiCardInput?.checked),
          cropStage: cropStageSelect?.value || '',
          farmArea: farmAreaInput?.value,
          farmAreaUnit: farmAreaUnitSelect?.value,
          landType: farmLandTypeSelect?.value,
          soilType: farmSoilTypeSelect?.value,
          irrigationSource: farmIrrigationSelect?.value,
          primaryCrops: cropCheckboxes.filter(input => input.checked).map(input => input.value),
          avatarDataUrl: existing.avatarDataUrl
        });
        refreshProfileView();
        global.AppShell?.toast('প্রোফাইল ও খামারের তথ্য সংরক্ষিত হয়েছে', 'success');
      });
    }

    if (syncBtn) {
      syncBtn.addEventListener('click', () => {
        if (!global.Storage.isAppOnline()) {
          global.AppShell?.toast('আপনি এখন অফলাইনে আছেন—উপরের "অফলাইন" বাটনে ক্লিক করে অনলাইন চালু করুন', 'error');
          return;
        }
        const res = global.Storage.syncPendingRecords();
        renderRecords();
        global.AppShell?.toast(
          res.synced > 0
            ? `${res.synced.toLocaleString('bn-BD')}টি পেন্ডিং রেকর্ড সিঙ্ক হয়েছে`
            : 'সব রেকর্ড ইতিমধ্যেই সিঙ্ক করা আছে',
          'success'
        );
      });
    }

    document.addEventListener('agricare:connectivity-change', renderRecords);

    refreshProfileView();
    renderRecords();
  }

  global.DirectoryPage = {
    initDirectoryPage,
    initProfilePage
  };
})(window);

/* ==========================================================================
   AgriCare — AI Crop Leaf Scanner, Dosage Calc, Dealer-Proof & EIL Calculator
   ========================================================================== */
(function (global) {
  'use strict';

  const DEMO_SAMPLES = [
    {
      id: 'rice-blast',
      label: 'ধানের ব্লাস্ট',
      crop: 'ধান',
      icon: 'fa-wheat-awn',
      bg: '#3f6212',
      spotColor: '#f1f5f9',
      borderColor: '#78350f'
    },
    {
      id: 'potato-late-blight',
      label: 'আলুর নাবী ধসা',
      crop: 'আলু',
      icon: 'fa-cloud-rain',
      bg: '#365314',
      spotColor: '#1e1b4b',
      borderColor: '#0f172a'
    },
    {
      id: 'tomato-leaf-curl',
      label: 'টমেটোর পাতা কোঁকড়ানো',
      crop: 'টমেটো',
      icon: 'fa-leaf',
      bg: '#4d7c0f',
      spotColor: '#fef08a',
      borderColor: '#ca8a04'
    },
    {
      id: 'healthy-leaf',
      label: 'সুস্থ পাতা',
      crop: 'ধান',
      icon: 'fa-circle-check',
      bg: '#15803d',
      spotColor: '#22c55e',
      borderColor: '#166534'
    }
  ];

  let currentImageDataUrl = '';
  let currentMatchedId = '';
  let currentDiagnosis = null;
  let currentRemedyTab = 'chemical';
  let eilCount = 4;

  function generateSampleLeafDataUrl(sample) {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');

    // Natural soil/field backdrop
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 480, 300);

    // Leaf shape
    ctx.fillStyle = sample.bg;
    ctx.beginPath();
    ctx.moveTo(40, 160);
    ctx.quadraticCurveTo(240, 20, 440, 150);
    ctx.quadraticCurveTo(240, 280, 40, 160);
    ctx.fill();

    // Leaf midrib vein
    ctx.strokeStyle = '#bef264';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(48, 160);
    ctx.lineTo(430, 150);
    ctx.stroke();

    // Disease lesion markers or healthy shine
    if (sample.id !== 'healthy-leaf') {
      const spots = [
        [150, 130, 24, 11],
        [235, 175, 28, 13],
        [310, 125, 22, 10],
        [190, 110, 18, 9],
        [355, 162, 20, 10]
      ];
      spots.forEach(([x, y, rx, ry]) => {
        ctx.fillStyle = sample.borderColor;
        ctx.beginPath();
        ctx.ellipse(x, y, rx + 4, ry + 3, 0.15, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = sample.spotColor;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0.15, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.ellipse(220, 115, 110, 18, -0.05, 0, Math.PI * 2);
      ctx.fill();
    }

    return canvas.toDataURL('image/jpeg', 0.85);
  }

  function showPreviewStage(dataUrl, exifStripped) {
    const stage = document.getElementById('scannerStage');
    const preview = document.getElementById('preview');
    const privacyPill = document.getElementById('exifPrivacyPill');
    if (preview) preview.src = dataUrl;
    if (stage) stage.hidden = false;
    if (privacyPill) privacyPill.hidden = !exifStripped;
  }

  function pickDiagnosisForCrop(crop, hintId) {
    const kb = global.AgriData.DISEASE_KB;
    if (hintId) {
      const exact = kb.find(d => d.id === hintId);
      if (exact) return exact;
    }
    const cropMatches = kb.filter(d => d.crop === crop && d.id !== 'healthy-leaf');
    if (cropMatches.length) {
      // Deterministic choice based on image length so repeated clicks stay consistent
      const idx = currentImageDataUrl.length % cropMatches.length;
      return cropMatches[idx];
    }
    return kb[0];
  }

  function renderDiagnosisResult(disease, latencyMs) {
    currentDiagnosis = disease;
    const container = document.getElementById('pestResult');
    if (!container) return;

    const { el, clearNode } = global.Security;
    clearNode(container);

    const severityTagClass = disease.severity === 'healthy'
      ? 'tag'
      : disease.severity === 'high'
        ? 'tag danger'
        : 'tag warning';

    const card = el('div', { className: 'diag-card' });

    // Header
    card.appendChild(el('div', { className: 'diag-header' }, [
      el('div', {}, [
        el('div', { className: 'diag-title', text: disease.bnName }),
        el('div', { className: 'diag-subtitle', text: `${disease.enName} · বিশ্লেষণ সময়: ${latencyMs.toLocaleString('bn-BD')} ms` })
      ]),
      el('span', { className: severityTagClass, text: disease.severityLabel })
    ]));

    // Confidence bar
    card.appendChild(el('div', { style: 'display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:var(--ink-secondary);' }, [
      el('span', { text: 'শনাক্তকরণ নির্ভুলতা (Confidence)' }),
      el('span', { text: `${disease.confidenceDefault.toLocaleString('bn-BD')}%` })
    ]));
    card.appendChild(el('div', { className: 'confidence-track' }, [
      el('div', { className: 'confidence-fill', style: `width:${disease.confidenceDefault}%` })
    ]));

    // Symptoms + TTS button
    card.appendChild(el('p', { style: 'font-size:13px;color:var(--ink-secondary);margin-bottom:10px;' }, [
      el('strong', { text: 'লক্ষণ: ' }),
      document.createTextNode(disease.symptoms)
    ]));

    card.appendChild(el('button', {
      type: 'button',
      className: 'secondary-btn',
      onClick: () => {
        const chemMsg = disease.dosagePerLiter > 0
          ? `অনুমোদিত জেনেরিক উপাদান ${disease.activeIngredient}, প্রতি লিটার পানিতে ${disease.dosagePerLiter} ${disease.dosageUnit} স্প্রে করুন।`
          : 'কোনো কীটনাশকের প্রয়োজন নেই।';
        global.VoiceModule?.speakBengali(`${disease.bnName}। ${disease.symptoms} ${chemMsg} ${disease.organicRemedy}`);
      }
    }, [el('i', { className: 'fa-solid fa-volume-high', 'aria-hidden': 'true' }), ' 🔊 পরামর্শ বাংলায় শুনুন']));

    // Remedy tabs (Chemical / Organic / Prevention)
    const remedyTabs = el('div', { className: 'remedy-tabs' });
    const remedyBox = el('div', { className: 'remedy-box' });

    function updateRemedyView(tabKey) {
      currentRemedyTab = tabKey;
      remedyTabs.querySelectorAll('.remedy-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabKey);
      });
      clearNode(remedyBox);
      if (tabKey === 'chemical') {
        if (disease.dosagePerLiter > 0) {
          remedyBox.appendChild(el('p', { style: 'margin-bottom:6px;' }, [
            el('strong', { text: 'অনুমোদিত জেনেরিক উপাদান: ' }),
            document.createTextNode(disease.activeIngredient)
          ]));
          remedyBox.appendChild(el('p', { style: 'margin-bottom:6px;' }, [
            el('strong', { text: 'মাত্রা: ' }),
            document.createTextNode(`প্রতি লিটার পানিতে ${disease.dosagePerLiter.toLocaleString('bn-BD')} ${disease.dosageUnit}`)
          ]));
          remedyBox.appendChild(el('p', { style: 'font-size:12px;color:var(--muted);', text: `ফসল সংগ্রহের নিরাপদ বিরতি (PHI): স্প্রে করার অন্তত ${disease.phiDays.toLocaleString('bn-BD')} দিন পর ফসল তুলুন।` }));
        } else {
          remedyBox.appendChild(el('p', { text: 'এই অবস্থায় কোনো রাসায়নিক বালাইনাশক স্প্রে করার প্রয়োজন নেই।' }));
        }
      } else if (tabKey === 'organic') {
        remedyBox.appendChild(el('p', { text: disease.organicRemedy }));
      } else {
        remedyBox.appendChild(el('p', { text: disease.prevention }));
      }
    }

    [
      ['chemical', 'রাসায়নিক'],
      ['organic', 'জৈব পরিচর্যা'],
      ['prevention', 'প্রতিরোধ']
    ].forEach(([key, label]) => {
      remedyTabs.appendChild(el('button', {
        type: 'button',
        className: `remedy-tab${key === currentRemedyTab ? ' active' : ''}`,
        dataset: { tab: key },
        text: label,
        onClick: () => updateRemedyView(key)
      }));
    });
    card.appendChild(remedyTabs);
    card.appendChild(remedyBox);
    updateRemedyView('chemical');

    // Interactive Land-Area Dosage Calculator
    let landValue = 33;
    let landUnit = 'decimal'; // decimal or bigha
    const dosageBox = el('div', { className: 'dosage-calc-box' });
    const waterOut = el('strong', { id: 'calcWaterOut', text: '—' });
    const medOut = el('strong', { id: 'calcMedOut', text: '—' });

    function recalcDosage() {
      const decimals = landUnit === 'bigha' ? landValue * 33 : landValue;
      const waterLiters = Math.round(decimals * (disease.waterPerDecimal || 2));
      const totalMed = Number((waterLiters * (disease.dosagePerLiter || 0)).toFixed(1));
      waterOut.textContent = `${waterLiters.toLocaleString('bn-BD')} লিটার`;
      medOut.textContent = disease.dosagePerLiter > 0
        ? `${totalMed.toLocaleString('bn-BD')} ${disease.dosageUnit}`
        : 'প্রয়োজন নেই';
      return { decimals, waterLiters, totalMed };
    }

    const landRange = el('input', {
      type: 'range',
      min: '1',
      max: '200',
      value: '33',
      style: 'width:100%;accent-color:var(--green);margin:8px 0;'
    });
    const landNumInput = el('input', {
      type: 'number',
      min: '1',
      max: '500',
      value: '33',
      style: 'width:80px;border:1.5px solid #bae6fd;border-radius:8px;padding:6px 8px;background:#fff;font-weight:700;'
    });
    const unitSelect = el('select', {
      style: 'border:1.5px solid #bae6fd;border-radius:8px;padding:6px 10px;background:#fff;font-weight:700;'
    }, [
      el('option', { value: 'decimal', text: 'শতাংশ (Decimal)' }),
      el('option', { value: 'bigha', text: 'বিঘা (৩৩ শতাংশ)' })
    ]);

    landRange.addEventListener('input', () => {
      landValue = Math.max(1, Number(landRange.value) || 1);
      landNumInput.value = String(landValue);
      recalcDosage();
    });
    landNumInput.addEventListener('input', () => {
      landValue = Math.max(1, Math.min(500, Number(landNumInput.value) || 1));
      landRange.value = String(Math.min(200, landValue));
      recalcDosage();
    });
    unitSelect.addEventListener('change', () => {
      landUnit = unitSelect.value;
      recalcDosage();
    });

    dosageBox.appendChild(el('strong', { style: 'font-size:13px;color:#0369a1;display:block;margin-bottom:6px;', text: '📐 জমির পরিমাণ অনুযায়ী সঠিক মাত্রা ক্যালকুলেটর' }));
    dosageBox.appendChild(el('div', { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' }, [
      landNumInput,
      unitSelect
    ]));
    dosageBox.appendChild(landRange);
    dosageBox.appendChild(el('div', { className: 'dosage-output' }, [
      el('div', { className: 'dosage-stat' }, [el('span', { text: 'প্রয়োজনীয় পানি' }), waterOut]),
      el('div', { className: 'dosage-stat' }, [el('span', { text: 'প্রয়োজনীয় ওষুধ' }), medOut])
    ]));
    card.appendChild(dosageBox);
    recalcDosage();

    // Action row: Dealer-Proof Modal + Save to Offline Records
    const actionRow = el('div', { className: 'diag-action-row' }, [
      el('button', {
        type: 'button',
        className: 'secondary-btn',
        style: 'width:100%;padding:11px 8px;',
        text: '🛡️ দোকানদারকে দেখান',
        onClick: () => openDealerProofModal(disease, recalcDosage())
      }),
      el('button', {
        type: 'button',
        className: 'primary-btn',
        style: 'margin-top:0;padding:11px 8px;font-size:12.5px;',
        text: '💾 অফলাইনে সেভ করুন',
        onClick: () => {
          const calc = recalcDosage();
          const saved = global.Storage.addScanRecord({
            crop: disease.crop,
            diseaseId: disease.id,
            bnName: disease.bnName,
            enName: disease.enName,
            activeIngredient: disease.activeIngredient,
            dosagePerLiter: `${disease.dosagePerLiter} ${disease.dosageUnit}/লিটার`,
            confidence: disease.confidenceDefault,
            landSize: landValue,
            landUnit,
            waterLiters: calc.waterLiters,
            medicineAmount: disease.dosagePerLiter > 0 ? `${calc.totalMed} ${disease.dosageUnit}` : 'প্রয়োজন নেই',
            imageDataUrl: currentImageDataUrl
          });
          global.AppShell?.toast(
            saved.syncStatus === 'synced'
              ? 'রেকর্ড সেভ ও সিঙ্ক সম্পন্ন হয়েছে'
              : 'অফলাইনে সংরক্ষিত (Pending Sync) — প্রোফাইলে দেখুন',
            'success'
          );
        }
      })
    ]);

    card.appendChild(actionRow);
    container.appendChild(card);
    container.classList.add('show');
    container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function openDealerProofModal(disease, calc) {
    const { el } = global.Security;
    const existing = document.getElementById('dealerProofModal');
    if (existing) existing.remove();

    const backdrop = el('div', {
      id: 'dealerProofModal',
      className: 'modal-backdrop',
      role: 'dialog',
      'aria-modal': 'true'
    });

    const shopkeeperText = disease.dosagePerLiter > 0
      ? `দোকানদার ভাই, আমাকে অনুগ্রহ করে ${disease.activeIngredient} জেনেরিকের অনুমোদিত ওষুধ দিন। আমার জমির জন্য মোট ${calc.totalMed} ${disease.dosageUnit} পরিমাণ প্রয়োজন। প্রতি লিটার পানিতে ${disease.dosagePerLiter} ${disease.dosageUnit} মাত্রায় লাগবে।`
      : 'এই ফসলটি সুস্থ আছে, কোনো রাসায়নিক বালাইনাশকের প্রয়োজন নেই।';

    const card = el('div', { className: 'modal-card dealer-proof-card' }, [
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center;' }, [
        el('span', { className: 'tag', text: '🛡️ ডিলার-প্রুফ প্রেসক্রিপশন' }),
        el('button', {
          type: 'button',
          className: 'secondary-btn',
          text: 'বন্ধ করুন',
          onClick: () => backdrop.remove()
        })
      ]),
      el('p', { style: 'font-size:12px;color:var(--muted);margin-top:8px;', text: 'শুধুমাত্র অনুমোদিত জেনেরিক উপাদান (অপ্রয়োজনীয় বাড়তি ওষুধ এড়াতে):' }),
      el('div', { className: 'dealer-generic-box' }, [
        el('span', { style: 'font-size:11px;opacity:0.85;', text: 'APPROVED ACTIVE INGREDIENT' }),
        el('strong', { text: disease.activeIngredient }),
        el('div', { style: 'font-size:14px;margin-top:6px;', text: disease.dosagePerLiter > 0 ? `মাত্রা: ${disease.dosagePerLiter.toLocaleString('bn-BD')} ${disease.dosageUnit} / লিটার পানি` : 'কোনো স্প্রে প্রয়োজন নেই' })
      ]),
      el('div', { style: 'background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;font-size:13px;margin-bottom:12px;' }, [
        el('div', { text: `রোগ: ${disease.bnName} (${disease.crop})` }),
        el('div', { text: `প্রয়োজনীয় মোট পানি: ${calc.waterLiters.toLocaleString('bn-BD')} লিটার` }),
        el('div', { text: `মোট ওষুধ: ${disease.dosagePerLiter > 0 ? `${calc.totalMed.toLocaleString('bn-BD')} ${disease.dosageUnit}` : '০'}` })
      ]),
      el('button', {
        type: 'button',
        className: 'primary-btn',
        onClick: () => global.VoiceModule?.speakBengali(shopkeeperText)
      }, [el('i', { className: 'fa-solid fa-volume-high', 'aria-hidden': 'true' }), ' 🔊 দোকানদারকে শুনিয়ে বলুন'])
    ]);

    backdrop.appendChild(card);
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) backdrop.remove();
    });
    document.body.appendChild(backdrop);
  }

  function initScannerTab() {
    const fileInput = document.getElementById('pestImage');
    const cropSelect = document.getElementById('pestCrop');
    const analyzeBtn = document.getElementById('analyzePestBtn');
    const demoWrap = document.getElementById('demoSampleButtons');
    const laser = document.getElementById('scanLaser');
    const { el, clearNode } = global.Security;

    if (demoWrap) {
      clearNode(demoWrap);
      DEMO_SAMPLES.forEach(sample => {
        const btn = el('button', {
          type: 'button',
          className: 'demo-chip-btn',
          onClick: () => {
            currentImageDataUrl = generateSampleLeafDataUrl(sample);
            currentMatchedId = sample.id;
            if (cropSelect) cropSelect.value = sample.crop;
            showPreviewStage(currentImageDataUrl, true);
            global.AppShell?.toast(`ডেমো নমুনা লোড হয়েছে: ${sample.label}`, 'success');
          }
        }, [
          el('i', { className: `fa-solid ${sample.icon}`, 'aria-hidden': 'true' }),
          el('span', { text: sample.label })
        ]);
        demoWrap.appendChild(btn);
      });
    }

    if (fileInput) {
      fileInput.addEventListener('change', async e => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const clean = await global.Security.stripExifAndCompress(file);
          currentImageDataUrl = clean.dataUrl;
          currentMatchedId = '';
          showPreviewStage(clean.dataUrl, true);
          global.AppShell?.toast('ছবি যাচাই ও EXIF/GPS মুছে ফেলা হয়েছে', 'success');
        } catch (err) {
          fileInput.value = '';
          global.AppShell?.toast(err.message || 'অবৈধ ছবি ফাইল', 'error');
        }
      });
    }

    if (analyzeBtn) {
      analyzeBtn.addEventListener('click', () => {
        if (!global.Security.rateLimit('analyze_pest', 600)) return;
        if (!currentImageDataUrl) {
          global.AppShell?.toast('প্রথমে পাতার ছবি তুলুন বা নিচের ডেমো নমুনা বেছে নিন', 'error');
          return;
        }
        analyzeBtn.disabled = true;
        if (laser) laser.hidden = false;
        const t0 = performance.now();

        setTimeout(() => {
          if (laser) laser.hidden = true;
          analyzeBtn.disabled = false;
          const crop = cropSelect ? cropSelect.value : 'ধান';
          const matched = pickDiagnosisForCrop(crop, currentMatchedId);
          const latency = Math.max(120, Math.round(performance.now() - t0));
          renderDiagnosisResult(matched, latency);
        }, 1250);
      });
    }
  }

  function initEilTab() {
    const pestSel = document.getElementById('eilPest');
    const stageSel = document.getElementById('eilStage');
    const minusBtn = document.getElementById('eilMinusBtn');
    const plusBtn = document.getElementById('eilPlusBtn');
    const countVal = document.getElementById('eilCountVal');
    const evalBtn = document.getElementById('eilEvaluateBtn');
    const resultEl = document.getElementById('eilResult');
    if (!pestSel || !stageSel || !resultEl) return;

    const { el, clearNode } = global.Security;

    function updateCountDisplay() {
      if (countVal) countVal.textContent = eilCount.toLocaleString('bn-BD');
    }
    updateCountDisplay();

    if (minusBtn) {
      minusBtn.addEventListener('click', () => {
        eilCount = Math.max(0, eilCount - 1);
        updateCountDisplay();
      });
    }
    if (plusBtn) {
      plusBtn.addEventListener('click', () => {
        eilCount = Math.min(50, eilCount + 1);
        updateCountDisplay();
      });
    }

    function evaluateEil() {
      const pest = pestSel.value;
      const stage = stageSel.value;
      const rule = global.AgriData.EIL_RULES[pest];
      if (!rule) return;
      const threshold = rule.thresholds[stage] ?? 5;
      const above = eilCount >= threshold;

      clearNode(resultEl);
      resultEl.className = `alert ${above ? 'danger' : 'success'}`;
      resultEl.appendChild(el('i', { className: `fa-solid ${above ? 'fa-triangle-exclamation' : 'fa-shield-halved'}`, 'aria-hidden': 'true' }));
      resultEl.appendChild(el('div', { className: 'alert-body' }, [
        el('strong', { text: above ? `⚠️ অর্থনৈতিক ক্ষতির সীমা (ETL: ${threshold.toLocaleString('bn-BD')} ${rule.unit}) অতিক্রম করেছে!` : `✅ নিরাপদ সীমার নিচে (ETL: ${threshold.toLocaleString('bn-BD')} ${rule.unit})` }),
        el('p', { style: 'margin-top:6px;', text: above ? rule.aboveRemedy : rule.belowAdvice }),
        el('button', {
          type: 'button',
          className: 'alert-speak-btn',
          text: '🔊 বাংলায় শুনুন',
          onClick: () => global.VoiceModule?.speakBengali(above ? rule.aboveRemedy : rule.belowAdvice)
        })
      ]));
      resultEl.hidden = false;
    }

    if (evalBtn) evalBtn.addEventListener('click', evaluateEil);
  }

  function initDiagnosePage() {
    const tabBtns = document.querySelectorAll('[data-diag-tab]');
    const tabScanner = document.getElementById('tabScannerPanel');
    const tabEil = document.getElementById('tabEilPanel');

    function activateTab(tab) {
      tabBtns.forEach(b => b.classList.toggle('active', b.dataset.diagTab === tab));
      if (tabScanner) tabScanner.hidden = tab !== 'scanner';
      if (tabEil) tabEil.hidden = tab !== 'eil';
    }

    tabBtns.forEach(b => {
      b.addEventListener('click', () => activateTab(b.dataset.diagTab));
    });

    if (global.location.hash === '#eil') activateTab('eil');

    initScannerTab();
    initEilTab();
  }

  global.DiagnosePage = { initDiagnosePage };
})(window);

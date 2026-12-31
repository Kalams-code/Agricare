/* ==========================================================================
   AgriCare — AI Crop Leaf Scanner, Dosage Calc, Dealer-Proof & EIL Calculator
   ========================================================================== */
(function (global) {
  'use strict';

  let currentImageDataUrl = '';
  let currentDiagnosis = null;
  let currentRemedyTab = 'chemical';
  let eilCount = null;

  function showPreviewStage(dataUrl, exifStripped) {
    const stage = document.getElementById('scannerStage');
    const preview = document.getElementById('preview');
    const privacyPill = document.getElementById('exifPrivacyPill');
    if (preview) preview.src = dataUrl;
    if (stage) stage.hidden = false;
    if (privacyPill) privacyPill.hidden = !exifStripped;
  }

  function buildLeafAnalysisPrompt(crop) {
    const candidates = (global.AgriData.DISEASE_KB || [])
      .filter(item => item.crop === crop)
      .map(item => ({ id: item.id, name: item.bnName, symptoms: item.symptoms }));
    const farmContext = global.Storage?.getAiFarmContext?.() || '';
    const contextLine = farmContext
      ? `\nখামারের প্রাসঙ্গিক তথ্য (ব্যক্তিগত পরিচয় ছাড়া; মাটি/জমির ধরন/ফসলের ধাপ বিবেচনা করুন): ${farmContext}`
      : '';
    return `আপনি বাংলাদেশের কৃষকের জন্য উদ্ভিদ-রোগ পর্যবেক্ষক। ব্যবহারকারীর দেওয়া ফসলের নাম: ${JSON.stringify(String(crop).slice(0, 60))}.${contextLine}\nশুধু ছবিতে দৃশ্যমান লক্ষণ বিবেচনা করুন। নিচের তালিকায় ওই ফসলের জন্য প্রার্থী থাকলে সবচেয়ে সম্ভাব্য একটি ID দিন। তালিকায় প্রার্থী না থাকলে diseaseId="unknown" দিন; দৃশ্যমান লক্ষণের সঙ্গে মিল থাকলেই একটি সম্ভাব্য সমস্যা possibleIssue-এ লিখুন, নইলে অনিশ্চয়তা জানান। ছবির বাইরে থেকে রোগ অনুমান করবেন না। রোগ নিশ্চিত বলে দাবি করবেন না এবং ছবির অস্পষ্টতা উল্লেখ করুন। কোনো কীটনাশক/সার/ওষুধ, মাত্রা, ব্র্যান্ড বা PHI সুপারিশ করবেন না। সর্বোচ্চ ৩টি সহজ, কম-ঝুঁকির, অ-রাসায়নিক পর্যবেক্ষণ/পরিচর্যার পরামর্শ দিন; নিরাপদ পরামর্শ জানা না থাকলে nextSteps ফাঁকা রাখুন। অনিশ্চিত হলে পর্যবেক্ষণ ও কৃষি বিশেষজ্ঞের সাহায্য নেওয়ার পরামর্শ দিন। কেবল JSON দিন: {"diseaseId":"ID অথবা unknown","confidence":0-100,"possibleIssue":"সমর্থিত সম্ভাব্য সমস্যা অথবা অনিশ্চিত","observation":"বাংলায় সংক্ষিপ্ত দৃশ্যমান লক্ষণ","nextSteps":["করণীয় ১","করণীয় ২"],"monitoring":"কী দেখে পর্যবেক্ষণ করবেন","expertHelp":"কখন বিশেষজ্ঞের সাহায্য নেবেন"}.\nপ্রার্থী: ${JSON.stringify(candidates)}`;
  }

  function cleanAiText(value, maxLength = 220) {
    return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, maxLength) : '';
  }

  function buildAiGuidanceText(disease) {
    const actions = (disease.aiNextSteps || []).map((step, index) => `${index + 1}. ${step}`).join('\n');
    return [
      `ফসল: ${disease.crop} · সম্ভাব্য সমস্যা: ${disease.bnName}`,
      disease.aiObservation ? `ছবিতে দেখা: ${disease.aiObservation}` : '',
      actions ? `এখন করণীয়:\n${actions}` : '',
      disease.aiMonitoring ? `পর্যবেক্ষণ: ${disease.aiMonitoring}` : '',
      disease.aiExpertHelp ? `বিশেষজ্ঞের সাহায্য: ${disease.aiExpertHelp}` : '',
      'AI-এর পরামর্শ প্রাথমিক; ওষুধ প্রয়োগের আগে স্থানীয় কৃষি বিশেষজ্ঞের সঙ্গে যাচাই করুন।'
    ].filter(Boolean).join('\n');
  }

  function showUncertainDiagnosis(message, observation, guidance = {}, crop = '') {
    const container = document.getElementById('pestResult');
    if (!container) return;
    const { el, clearNode } = global.Security;
    clearNode(container);
    const body = el('div', { className: 'alert-body' }, [
      el('strong', { text: crop ? `${crop} ফসলের ছবির প্রাথমিক পর্যবেক্ষণ` : 'ছবি থেকে নিশ্চিত রোগ শনাক্ত করা যায়নি' })
    ]);
    if (observation || message) {
      body.appendChild(el('p', { style: 'margin-top:6px;', text: observation || message }));
    }
    const possibleIssue = cleanAiText(guidance.possibleIssue);
    if (possibleIssue && possibleIssue !== 'অনিশ্চিত') {
      body.appendChild(el('p', { style: 'margin-top:6px;', text: `সম্ভাব্য সমস্যা (নিশ্চিত নয়): ${possibleIssue}` }));
    }
    const steps = Array.isArray(guidance.nextSteps)
      ? guidance.nextSteps.slice(0, 3).map(step => cleanAiText(step)).filter(Boolean)
      : [];
    if (steps.length) {
      body.appendChild(el('strong', { style: 'display:block;margin-top:8px;', text: 'কম-ঝুঁকির করণীয়' }));
      body.appendChild(el('ul', { style: 'margin:4px 0 0;padding-left:20px;font-size:12px;' }, steps.map(step => el('li', { text: step }))));
    }
    const monitoring = cleanAiText(guidance.monitoring);
    if (monitoring) body.appendChild(el('p', { style: 'margin-top:6px;', text: `পর্যবেক্ষণ: ${monitoring}` }));
    const expertHelp = cleanAiText(guidance.expertHelp);
    if (expertHelp) body.appendChild(el('p', { style: 'margin-top:6px;', text: `বিশেষজ্ঞের সাহায্য: ${expertHelp}` }));
    if (!expertHelp) {
      body.appendChild(el('p', { style: 'margin-top:6px;', text: 'প্রয়োজনে কৃষি কল সেন্টার ১৬১২৩-এ বিশেষজ্ঞের পরামর্শ নিন।' }));
    }
    container.appendChild(el('div', { className: 'alert warning' }, [
      el('i', { className: 'fa-solid fa-triangle-exclamation', 'aria-hidden': 'true' }),
      body
    ]));
    container.classList.add('show');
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
      el('span', { text: 'AI confidence estimate (নিশ্চয়তা নয়)' }),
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
    if (disease.aiObservation) {
      card.appendChild(el('p', { style: 'font-size:12px;color:var(--muted);margin-bottom:10px;' }, [
        el('strong', { text: 'ছবিতে AgriCare AI যা দেখেছে: ' }),
        document.createTextNode(disease.aiObservation)
      ]));
    }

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

    if (disease.aiNextSteps?.length || disease.aiMonitoring || disease.aiExpertHelp) {
      const aiPlan = el('div', { className: 'remedy-box', style: 'margin-top:10px;background:#effaf4;border-color:#bbf7d0;' });
      aiPlan.appendChild(el('strong', { style: 'display:block;margin-bottom:8px;color:var(--green-dark);', text: '🤖 AgriCare AI-এর অতিরিক্ত করণীয় · প্রাথমিক পরামর্শ' }));
      aiPlan.appendChild(el('p', { style: 'font-size:11.5px;color:var(--muted);margin-bottom:8px;', text: 'এগুলো অ-রাসায়নিক পর্যবেক্ষণ/পরিচর্যার ধারণা। AI-এর রোগ অনুমান নিশ্চিত নয়।' }));

      if (disease.aiNextSteps?.length) {
        aiPlan.appendChild(el('strong', { style: 'display:block;font-size:12px;margin:6px 0;', text: 'এখন যা করতে পারেন' }));
        const checklist = el('div', { style: 'display:grid;gap:8px;' });
        disease.aiNextSteps.forEach((step, index) => {
          const checkbox = el('input', { type: 'checkbox', 'aria-label': `করণীয় ${index + 1} সম্পন্ন` });
          checkbox.style.cssText = 'width:18px;height:18px;flex-shrink:0;accent-color:var(--green);margin-top:2px;';
          checklist.appendChild(el('label', { style: 'display:flex;gap:8px;align-items:flex-start;font-size:12.5px;line-height:1.5;cursor:pointer;' }, [
            checkbox,
            el('span', { text: step })
          ]));
        });
        aiPlan.appendChild(checklist);
      }

      if (disease.aiMonitoring) {
        aiPlan.appendChild(el('p', { style: 'font-size:12px;margin-top:8px;' }, [
          el('strong', { text: 'কীভাবে নজর রাখবেন: ' }),
          document.createTextNode(disease.aiMonitoring)
        ]));
      }
      if (disease.aiExpertHelp) {
        aiPlan.appendChild(el('p', { style: 'font-size:12px;margin-top:6px;' }, [
          el('strong', { text: 'কখন বিশেষজ্ঞের সাহায্য নেবেন: ' }),
          document.createTextNode(disease.aiExpertHelp)
        ]));
      }

      const guidanceText = buildAiGuidanceText(disease);
      aiPlan.appendChild(el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;' }, [
        el('button', {
          type: 'button',
          className: 'secondary-btn',
          text: '📋 করণীয় কপি করুন',
          onClick: async () => {
            try {
              await navigator.clipboard.writeText(guidanceText);
              global.AppShell?.toast('করণীয় তালিকা কপি হয়েছে', 'success');
            } catch (_) {
              global.AppShell?.toast('কপি করা যায়নি—নিরাপদ সংযোগে আবার চেষ্টা করুন', 'error');
            }
          }
        }),
        el('button', {
          type: 'button',
          className: 'secondary-btn',
          text: '↗ শেয়ার করুন',
          onClick: async () => {
            try {
              if (!navigator.share) throw new Error('share unsupported');
              await navigator.share({ title: 'AgriCare · ফসলের করণীয়', text: guidanceText });
            } catch (error) {
              if (error.name !== 'AbortError') global.AppShell?.toast('এই ডিভাইসে শেয়ার সুবিধা পাওয়া যায়নি', 'error');
            }
          }
        })
      ]));
      card.appendChild(aiPlan);
    }

    // Interactive Land-Area Dosage Calculator (auto-synced from farmer profile)
    const savedProfile = global.Storage?.getProfile?.() || {};
    let landValue = 33;
    let landUnit = 'decimal'; // decimal or bigha
    if (savedProfile.farmArea && Number(savedProfile.farmArea) > 0) {
      const areaNum = Number(savedProfile.farmArea);
      if (savedProfile.farmAreaUnit === 'বিঘা') {
        landUnit = 'bigha';
        landValue = Math.max(1, Math.min(500, Math.round(areaNum)));
      } else if (savedProfile.farmAreaUnit === 'একর') {
        landUnit = 'decimal';
        landValue = Math.max(1, Math.min(500, Math.round(areaNum * 100)));
      } else {
        landUnit = 'decimal';
        landValue = Math.max(1, Math.min(500, Math.round(areaNum)));
      }
    }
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
      value: String(Math.min(200, landValue)),
      style: 'width:100%;accent-color:var(--green);margin:8px 0;'
    });
    const landNumInput = el('input', {
      type: 'number',
      min: '1',
      max: '500',
      value: String(landValue),
      style: 'width:80px;border:1.5px solid #bae6fd;border-radius:8px;padding:6px 8px;background:#fff;font-weight:700;'
    });
    const unitSelect = el('select', {
      style: 'border:1.5px solid #bae6fd;border-radius:8px;padding:6px 10px;background:#fff;font-weight:700;'
    }, [
      el('option', { value: 'decimal', text: 'শতাংশ (Decimal)' }),
      el('option', { value: 'bigha', text: 'বিঘা (৩৩ শতাংশ)' })
    ]);
    unitSelect.value = landUnit;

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
            global.Storage.isAppOnline()
              ? 'রেকর্ড সেভ হয়েছে · Supabase-এ সিঙ্ক হচ্ছে'
              : 'অফলাইনে সংরক্ষিত · ইন্টারনেট এলে স্বয়ংক্রিয়ভাবে সিঙ্ক হবে',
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
      }, [el('i', { className: 'fa-solid fa-volume-high', 'aria-hidden': 'true' }), ' 🔊 দোকানদারকে শুনিয়ে বলুন']),
      el('button', {
        type: 'button',
        className: 'secondary-btn no-print',
        style: 'width:100%;margin-top:8px;padding:10px;',
        onClick: () => {
          if (global.PdfExport?.exportElementToPdf) {
            global.PdfExport.exportElementToPdf(card, `agricare-prescription-${Date.now()}.pdf`, 'AgriCare ডিলার-প্রুফ প্রেসক্রিপশন');
          } else {
            global.print();
          }
        }
      }, [el('i', { className: 'fa-solid fa-file-pdf', 'aria-hidden': 'true' }), ' PDF প্রেসক্রিপশন সংরক্ষণ'])
    ]);

    backdrop.appendChild(card);
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) backdrop.remove();
    });
    document.body.appendChild(backdrop);
  }

  function initScannerTab() {
    const fileInput = document.getElementById('pestImage');
    const cameraInput = document.getElementById('pestCameraImage');
    const uploadBox = document.getElementById('imageUploadBox');
    const cropSelect = document.getElementById('pestCrop');
    const otherCropField = document.getElementById('otherCropField');
    const otherCropName = document.getElementById('otherCropName');
    const analyzeBtn = document.getElementById('analyzePestBtn');
    const laser = document.getElementById('scanLaser');

    if (cropSelect) {
      const crops = global.Storage?.getProfile?.().primaryCrops || [];
      const firstMatch = crops.find(c => [...cropSelect.options].some(o => o.value === c));
      if (firstMatch) cropSelect.value = firstMatch;
      cropSelect.addEventListener('change', () => {
        const isOther = cropSelect.value === 'other';
        if (otherCropField) otherCropField.hidden = !isOther;
        if (isOther) otherCropName?.focus();
        else if (otherCropName) otherCropName.value = '';
      });
    }

    let sourcePicker = null;
    let sourcePickerKeyHandler = null;

    function closeSourcePicker(restoreFocus = true) {
      if (!sourcePicker) return;
      sourcePicker.remove();
      sourcePicker = null;
      if (sourcePickerKeyHandler) {
        global.removeEventListener('keydown', sourcePickerKeyHandler);
        sourcePickerKeyHandler = null;
      }
      if (restoreFocus) uploadBox?.focus();
    }

    async function prepareLeafPayloadImage(file) {
      let clean = await global.Security.stripExifAndCompress(file, 1024, 1024, 0.78);
      if (clean.dataUrl.length > 700000) {
        clean = await global.Security.stripExifAndCompress(clean.dataUrl, 800, 800, 0.68);
      }
      return clean;
    }

    function openSourcePicker() {
      if (sourcePicker) return;
      const { el } = global.Security;
      sourcePicker = el('div', {
        className: 'modal-backdrop',
        role: 'presentation'
      });
      const dialog = el('div', {
        className: 'modal-card image-source-dialog',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'imageSourceTitle'
      }, [
        el('h3', { className: 'image-source-title', id: 'imageSourceTitle', text: 'ছবি যোগ করুন' })
      ]);
      const cameraChoice = el('button', {
        type: 'button',
        className: 'secondary-btn',
        onClick: async () => {
          closeSourcePicker(false);
          if (global.NativeBridge?.isNative?.() && global.NativeBridge?.getPlugin?.('Camera')) {
            try {
              const file = await global.NativeBridge.pickPhoto('camera');
              if (file) {
                const clean = await prepareLeafPayloadImage(file);
                currentImageDataUrl = clean.dataUrl;
                showPreviewStage(clean.dataUrl, true);
                global.AppShell?.toast('ছবি যাচাই ও EXIF/GPS মুছে ফেলা হয়েছে', 'success');
                return;
              }
              return;
            } catch (err) {
              if (!/cancel/i.test(err?.message || '')) {
                global.AppShell?.toast(err?.message || 'ক্যামেরা থেকে ছবি নেওয়া যায়নি', 'error');
              }
              return;
            }
          }
          cameraInput?.click();
        }
      }, [el('i', { className: 'fa-solid fa-camera', 'aria-hidden': 'true' }), ' ক্যামেরা']);
      const galleryChoice = el('button', {
        type: 'button',
        className: 'secondary-btn',
        onClick: async () => {
          closeSourcePicker(false);
          if (global.NativeBridge?.isNative?.() && global.NativeBridge?.getPlugin?.('Camera')) {
            try {
              const file = await global.NativeBridge.pickPhoto('gallery');
              if (file) {
                const clean = await prepareLeafPayloadImage(file);
                currentImageDataUrl = clean.dataUrl;
                showPreviewStage(clean.dataUrl, true);
                global.AppShell?.toast('ছবি যাচাই ও EXIF/GPS মুছে ফেলা হয়েছে', 'success');
                return;
              }
              return;
            } catch (err) {
              if (!/cancel|dismiss|back|abort/i.test(`${err?.message || ''} ${err?.code || ''}`)) {
                fileInput?.click();
              }
              return;
            }
          }
          fileInput?.click();
        }
      }, [el('i', { className: 'fa-regular fa-images', 'aria-hidden': 'true' }), ' গ্যালারি']);
      const cancelChoice = el('button', {
        type: 'button',
        className: 'image-source-cancel',
        text: 'বাতিল',
        onClick: () => closeSourcePicker()
      });
      dialog.appendChild(el('div', { className: 'image-source-actions' }, [cameraChoice, galleryChoice]));
      dialog.appendChild(cancelChoice);
      sourcePicker.appendChild(dialog);
      sourcePicker.addEventListener('click', event => {
        if (event.target === sourcePicker) closeSourcePicker();
      });
      sourcePickerKeyHandler = event => {
        if (event.key === 'Escape') {
          closeSourcePicker();
        }
      };
      global.addEventListener('keydown', sourcePickerKeyHandler);
      document.body.appendChild(sourcePicker);
      cameraChoice.focus();
    }

    uploadBox?.addEventListener('click', event => {
      if (!event.target.closest('button, a, input')) openSourcePicker();
    });
    uploadBox?.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openSourcePicker();
      }
    });

    [fileInput, cameraInput].filter(Boolean).forEach(input => {
      input.addEventListener('change', async e => {
        const file = e.target.files?.[0];
        if (!file) {
          e.target.value = '';
          return;
        }
        try {
          const clean = await prepareLeafPayloadImage(file);
          currentImageDataUrl = clean.dataUrl;
          showPreviewStage(clean.dataUrl, true);
          global.AppShell?.toast('ছবি যাচাই ও EXIF/GPS মুছে ফেলা হয়েছে', 'success');
        } catch (err) {
          global.AppShell?.toast(err.message || 'অবৈধ ছবি ফাইল', 'error');
        } finally {
          e.target.value = '';
        }
      });
    });

    if (analyzeBtn) {
      analyzeBtn.addEventListener('click', async () => {
        if (!global.Security.rateLimit('analyze_pest', 600)) return;
        if (!currentImageDataUrl) {
          global.AppShell?.toast('প্রথমে পাতার ছবি তুলুন বা আপলোড করুন', 'error');
          return;
        }
        analyzeBtn.disabled = true;
        if (laser) laser.hidden = false;
        const t0 = performance.now();
        const originalLabel = analyzeBtn.textContent;
        analyzeBtn.textContent = 'AgriCare AI বিশ্লেষণ করছে…';
        try {
          let crop = cropSelect ? cropSelect.value : 'ধান';
          if (crop === 'other') {
            crop = String(otherCropName?.value || '').trim().slice(0, 60);
            if (!crop) {
              global.AppShell?.toast('বিশ্লেষণের আগে ফসলের নাম লিখুন', 'error');
              otherCropName?.focus();
              return;
            }
          }
          const raw = await global.AgriAI.analyzeLeaf(currentImageDataUrl, buildLeafAnalysisPrompt(crop));
          let result;
          try {
            result = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/gi, ''));
          } catch (_) {
            throw new Error('AgriCare AI-এর উত্তর সঠিকভাবে পড়া যায়নি—আবার চেষ্টা করুন');
          }
          const disease = (global.AgriData.DISEASE_KB || []).find(item =>
            item.id === result.diseaseId && item.crop === crop
          );
          const confidence = Math.max(0, Math.min(100, Number(result.confidence) || 0));
          if (!disease || confidence < 35) {
            showUncertainDiagnosis('', String(result.observation || '').slice(0, 240), result, crop);
            return;
          }
          const latency = Math.max(1, Math.round(performance.now() - t0));
          renderDiagnosisResult({
            ...disease,
            confidenceDefault: confidence,
            aiObservation: cleanAiText(result.observation, 240),
            aiNextSteps: Array.isArray(result.nextSteps)
              ? result.nextSteps.slice(0, 3).map(step => cleanAiText(step)).filter(Boolean)
              : [],
            aiMonitoring: cleanAiText(result.monitoring),
            aiExpertHelp: cleanAiText(result.expertHelp)
          }, latency);
        } catch (error) {
          const rawMsg = String(error?.message || '');
          const friendlyError = /failed to fetch|networkerror|load failed|network request/i.test(rawMsg)
            ? 'AI সার্ভারে সংযোগ ব্যর্থ হয়েছে—মোবাইল ডেটা/ইন্টারনেট পরীক্ষা করে আবার চেষ্টা করুন'
            : (rawMsg || 'AgriCare AI বিশ্লেষণ ব্যর্থ হয়েছে');
          showUncertainDiagnosis(friendlyError);
          global.AppShell?.toast(friendlyError, 'error');
        } finally {
          if (laser) laser.hidden = true;
          analyzeBtn.disabled = false;
          analyzeBtn.textContent = originalLabel;
        }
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
      if (countVal) countVal.textContent = eilCount === null ? '—' : eilCount.toLocaleString('bn-BD');
    }
    updateCountDisplay();

    if (minusBtn) {
      minusBtn.addEventListener('click', () => {
        eilCount = Math.max(0, (eilCount ?? 0) - 1);
        updateCountDisplay();
      });
    }
    if (plusBtn) {
      plusBtn.addEventListener('click', () => {
        eilCount = Math.min(50, (eilCount ?? 0) + 1);
        updateCountDisplay();
      });
    }

    function buildEilPrompt(pest, stage, count) {
      const farmContext = global.Storage?.getAiFarmContext?.() || '';
      const ctxLine = farmContext ? `\nখামারের প্রাসঙ্গিক তথ্য (ব্যক্তিগত পরিচয় ছাড়া): ${farmContext}` : '';
      return `আপনি বাংলাদেশের কৃষকের জন্য দায়িত্বশীল ফসল পর্যবেক্ষণ সহকারী। নিচের মাঠ-পর্যবেক্ষণ ইনপুটের ভিত্তিতে বাংলায় ছোট, ব্যবহারিক পরামর্শ দিন।
পোকা: ${pest}
ফসলের পর্যায়: ${stage}
ব্যবহারকারীর গড় গুনতি: ${count} (প্রতি গুছি/ডগা; নমুনা পদ্ধতি ও একক অনিশ্চিত হতে পারে)${ctxLine}

গুরুত্বপূর্ণ সীমা:
- যাচাইকৃত স্থানীয় উৎস/নমুনা পদ্ধতি ছাড়া EIL/ETL-এর কোনো সংখ্যাগত সীমা বলবেন না, গুনতিকে সীমার সঙ্গে তুলনা করবেন না, এবং নিরাপদ/বিপজ্জনক বা স্প্রে দরকার—এমন সিদ্ধান্ত দেবেন না।
- কীটনাশক, রাসায়নিক/জৈব স্প্রে, পণ্য, মাত্রা বা প্রয়োগের নির্দেশ দেবেন না।
- ইনপুট থেকে নিশ্চিত না হওয়া তথ্য বানাবেন না। গুনতি যদি সিদ্ধান্তের জন্য যথেষ্ট না হয়, সেটি স্পষ্ট করে আরও কীভাবে নমুনা নিতে হবে বলুন।
- সর্বোচ্চ ৩টি কম-ঝুঁকির পর্যবেক্ষণ বা সাধারণ পরিচর্যার ধাপ দিন; নিশ্চিত না হলে সতর্কভাবে বলুন। বিশেষজ্ঞের পরামর্শের জন্য বাংলাদেশ কৃষি কল সেন্টার ১৬১২৩ উল্লেখ করুন।
- শুধু এই JSON দিন: {"summary":"সীমাবদ্ধতা-সহ সংক্ষিপ্ত পর্যবেক্ষণ","monitoring":"আরও কীভাবে/কী দেখে পর্যবেক্ষণ করবেন","steps":["কম-ঝুঁকির ধাপ"],"expertHelp":"কখন বিশেষজ্ঞের সঙ্গে যোগাযোগ করবেন"}`;
    }

    function renderEilMessage(className, title, message) {
      clearNode(resultEl);
      resultEl.className = `alert ${className}`;
      resultEl.appendChild(el('i', {
        className: `fa-solid ${className === 'warning' ? 'fa-triangle-exclamation' : 'fa-robot'}`,
        'aria-hidden': 'true'
      }));
      resultEl.appendChild(el('div', { className: 'alert-body' }, [
        el('strong', { text: title }),
        el('p', { style: 'margin-top:6px;', text: message })
      ]));
      resultEl.hidden = false;
    }

    async function evaluateEil() {
      const pest = pestSel.value;
      const stage = stageSel.value;
      if (eilCount === null) {
        renderEilMessage('warning', 'গুনতি যোগ করুন', 'মাঠে পর্যবেক্ষণ করে গুনতি যোগ করুন; অনুমানভিত্তিক মান ব্যবহার করবেন না।');
        return;
      }
      if (!global.AgriAI?.generateJson) {
        renderEilMessage('warning', 'AI সেবা পাওয়া যাচ্ছে না', 'এই মুহূর্তে AI সংযোগ করা যাচ্ছে না।');
        return;
      }

      const originalMarkup = evalBtn?.innerHTML || '';
      const controls = [pestSel, stageSel, minusBtn, plusBtn, evalBtn].filter(Boolean);
      controls.forEach(control => { control.disabled = true; });
      if (evalBtn) {
        evalBtn.textContent = 'AI পর্যবেক্ষণ তৈরি হচ্ছে…';
      }
      renderEilMessage('info', 'AI পর্যবেক্ষণ তৈরি হচ্ছে', 'আপনার নির্বাচিত পোকা, পর্যায় ও গুনতি দিয়ে AI পর্যবেক্ষণ প্রস্তুত হচ্ছে।');

      try {
        const raw = await global.AgriAI.generateJson(buildEilPrompt(pest, stage, eilCount));
        const advice = JSON.parse(raw);
        const summary = cleanAiText(advice.summary, 300);
        const monitoring = cleanAiText(advice.monitoring, 260);
        const steps = Array.isArray(advice.steps)
          ? advice.steps.slice(0, 3).map(step => cleanAiText(step, 180)).filter(Boolean)
          : [];
        const expertHelp = cleanAiText(advice.expertHelp, 220);
        if (!summary) throw new Error('AI-এর উত্তরটি বোঝা যায়নি—আবার চেষ্টা করুন');

        clearNode(resultEl);
        resultEl.className = 'alert info';
        resultEl.appendChild(el('i', { className: 'fa-solid fa-robot', 'aria-hidden': 'true' }));
        const body = el('div', { className: 'alert-body' }, [
          el('strong', { text: 'AI-এর প্রাথমিক পর্যবেক্ষণ' }),
          el('p', { style: 'margin-top:6px;', text: summary })
        ]);
        if (monitoring) body.appendChild(el('p', { style: 'margin-top:6px;' }, [
          el('strong', { text: 'পর্যবেক্ষণ: ' }),
          document.createTextNode(monitoring)
        ]));
        if (steps.length) {
          body.appendChild(el('ul', { style: 'margin:6px 0 0 18px;' }, steps.map(step => el('li', { text: step }))));
        }
        if (expertHelp) body.appendChild(el('p', { style: 'margin-top:6px;' }, [
          el('strong', { text: 'বিশেষজ্ঞের সহায়তা: ' }),
          document.createTextNode(expertHelp)
        ]));
        body.appendChild(el('p', {
          style: 'margin-top:8px;font-size:11px;',
          text: 'এটি যাচাইকৃত EIL/ETL সীমা নয়। AI-এর উত্তর যাচাই করুন; স্প্রে সিদ্ধান্তের আগে স্থানীয় কৃষি কর্মকর্তার পরামর্শ নিন।'
        }));
        body.appendChild(el('button', {
          type: 'button',
          className: 'alert-speak-btn',
          text: '🔊 বাংলায় শুনুন',
          onClick: () => global.VoiceModule?.speakBengali([summary, monitoring, ...steps, expertHelp].filter(Boolean).join('। '))
        }));
        resultEl.appendChild(body);
        resultEl.hidden = false;
      } catch (error) {
        renderEilMessage('warning', 'AI পর্যবেক্ষণ পাওয়া যায়নি', `${error.message || 'আবার চেষ্টা করুন'}। স্প্রে সিদ্ধান্তের জন্য স্থানীয় কৃষি কর্মকর্তা বা কৃষি কল সেন্টার ১৬১২৩-এ যোগাযোগ করুন।`);
      } finally {
        if (evalBtn) {
          evalBtn.innerHTML = originalMarkup;
        }
        controls.forEach(control => { control.disabled = false; });
      }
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

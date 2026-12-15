/* ==========================================================================
   AgriCare — Farm Expenses Command Ledger & Farmers' Welfare / Loan Hub
   ========================================================================== */
(function (global) {
  'use strict';

  /* ========================================================================
     1. FARM INCOME, EXPENSE & PROFIT LEDGER (expenses.html)
     ======================================================================== */
  function initExpensesPage() {
    const form = document.getElementById('expenseForm');
    const typeBtns = document.querySelectorAll('[data-exp-type]');
    const catWrap = document.getElementById('expenseCategoryChips');
    const quickAmtWrap = document.getElementById('quickAmountChips');
    const amountInput = document.getElementById('expenseAmount');
    const cropInput = document.getElementById('expenseCrop');
    const dateInput = document.getElementById('expenseDate');
    const noteInput = document.getElementById('expenseNote');
    const submitBtn = document.getElementById('expenseSubmitBtn');
    const cancelEditBtn = document.getElementById('cancelExpenseEditBtn');
    const voiceEntryBtn = document.getElementById('voiceExpenseBtn');

    const filterSel = document.getElementById('expenseCropFilter');
    const timeSel = document.getElementById('expenseTimeFilter');
    const searchInput = document.getElementById('expenseSearchInput');
    const yieldInput = document.getElementById('expectedYieldMaund');
    const breakEvenOut = document.getElementById('breakEvenAdvice');
    const chartWrap = document.getElementById('expenseChartWrap');
    const listWrap = document.getElementById('expenseList');
    const clearSampleBtn = document.getElementById('clearSampleLedgerBtn');
    const printBtn = document.getElementById('printLedgerBtn');
    const csvBtn = document.getElementById('csvLedgerBtn');
    const shareBtn = document.getElementById('shareLedgerBtn');
    if (!form || !listWrap) return;

    const EXPENSE_CATS = [
      { label: 'বীজ', icon: 'fa-seedling' },
      { label: 'সার', icon: 'fa-flask' },
      { label: 'বালাইনাশক', icon: 'fa-spray-can' },
      { label: 'সেচ', icon: 'fa-droplet' },
      { label: 'শ্রমিক', icon: 'fa-people-carry-box' },
      { label: 'চাষ/ট্রাক্টর', icon: 'fa-tractor' },
      { label: 'পরিবহন', icon: 'fa-truck' },
      { label: 'অন্যান্য', icon: 'fa-box' }
    ];

    const INCOME_CATS = [
      { label: 'ফসল বিক্রি', icon: 'fa-wheat-awn' },
      { label: 'খড়/উপজাত বিক্রি', icon: 'fa-layer-group' },
      { label: 'সরকারি ভর্তুকি', icon: 'fa-landmark' },
      { label: 'অন্যান্য আয়', icon: 'fa-coins' }
    ];

    let entryType = 'expense';
    let selectedCategory = 'সার';
    let editingId = null;

    const { el, clearNode } = global.Security;

    function getActiveCatList() {
      return entryType === 'income' ? INCOME_CATS : EXPENSE_CATS;
    }

    function renderCategoryChips() {
      if (!catWrap) return;
      clearNode(catWrap);
      getActiveCatList().forEach(cat => {
        catWrap.appendChild(el('button', {
          type: 'button',
          className: `cat-chip${cat.label === selectedCategory ? ' active' : ''}`,
          onClick: () => {
            selectedCategory = cat.label;
            renderCategoryChips();
          }
        }, [
          el('i', { className: `fa-solid ${cat.icon}`, 'aria-hidden': 'true' }),
          ` ${cat.label}`
        ]));
      });
    }

    function setEntryType(type) {
      entryType = type === 'income' ? 'income' : 'expense';
      typeBtns.forEach(btn => {
        const isThis = btn.dataset.expType === entryType;
        btn.classList.toggle('active', isThis);
        btn.classList.toggle('is-expense-active', isThis && entryType === 'expense');
        btn.classList.toggle('is-income-active', isThis && entryType === 'income');
      });
      const validLabels = getActiveCatList().map(c => c.label);
      if (!validLabels.includes(selectedCategory)) {
        selectedCategory = validLabels[0];
      }
      renderCategoryChips();
    }

    typeBtns.forEach(b => b.addEventListener('click', () => setEntryType(b.dataset.expType)));
    setEntryType('expense');

    if (quickAmtWrap && amountInput) {
      clearNode(quickAmtWrap);
      [100, 500, 1000, 5000].forEach(addVal => {
        quickAmtWrap.appendChild(el('button', {
          type: 'button',
          className: 'quick-amt-chip',
          text: `+৳${addVal.toLocaleString('bn-BD')}`,
          onClick: () => {
            const cur = Number(amountInput.value) || 0;
            amountInput.value = String(cur + addVal);
          }
        }));
      });
    }

    // Bengali Voice Entry (e.g., "সার ১৫০০ টাকা")
    if (voiceEntryBtn) {
      voiceEntryBtn.addEventListener('click', () => {
        const SR = global.SpeechRecognition || global.webkitSpeechRecognition;
        if (!SR) {
          global.AppShell?.toast('এই ব্রাউজারে ভয়েস এন্ট্রি সমর্থিত নয়', 'error');
          return;
        }
        const rec = new SR();
        rec.lang = 'bn-BD';
        global.AppShell?.toast('বলুন, যেমন: "সার ১৫০০ টাকা"');
        rec.onresult = event => {
          const spoken = (event.results?.[0]?.[0]?.transcript || '').trim();
          // Convert Bengali digits to ASCII digits
          const bnDigits = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
          const normalized = spoken.replace(/[০-৯]/g, d => bnDigits[d]);
          const numMatch = normalized.match(/\d+/);
          if (numMatch && amountInput) {
            amountInput.value = numMatch[0];
          }
          const allCats = [...EXPENSE_CATS, ...INCOME_CATS];
          const matchedCat = allCats.find(c => spoken.includes(c.label.split('/')[0]));
          if (matchedCat) {
            const isInc = INCOME_CATS.some(ic => ic.label === matchedCat.label);
            setEntryType(isInc ? 'income' : 'expense');
            selectedCategory = matchedCat.label;
            renderCategoryChips();
          }
          if (noteInput && spoken) noteInput.value = spoken.slice(0, 80);
          global.AppShell?.toast(`ভয়েস শনাক্ত: "${spoken}"`, 'success');
        };
        try { rec.start(); } catch (_) { global.AppShell?.toast('মাইক্রোফোন চালু করা যায়নি', 'error'); }
      });
    }

    function filterByTimeframe(items) {
      const tf = timeSel ? timeSel.value : 'all';
      if (tf === 'all') return items;
      const now = Date.now();
      const windowDays = tf === 'week' ? 7 : 30;
      const cutoff = now - windowDays * 86400000;
      return items.filter(it => {
        const ts = Date.parse(it.date || '');
        return Number.isFinite(ts) ? ts >= cutoff : true;
      });
    }

    function getFilteredEntries() {
      const cropFilter = filterSel ? filterSel.value : 'all';
      const q = (searchInput?.value || '').trim().toLowerCase();
      let list = global.Storage.getExpenses();
      if (cropFilter !== 'all') list = list.filter(e => e.crop === cropFilter);
      list = filterByTimeframe(list);
      if (q) {
        list = list.filter(e => `${e.crop} ${e.category} ${e.note}`.toLowerCase().includes(q));
      }
      return list;
    }

    function renderCategoryBreakdown(entries, totalExpense) {
      if (!chartWrap) return;
      clearNode(chartWrap);
      const expenseOnly = entries.filter(e => e.type !== 'income');
      if (!expenseOnly.length || totalExpense <= 0) {
        chartWrap.appendChild(el('p', { className: 'muted', style: 'font-size:12px;', text: 'খরচের খাতভিত্তিক চিত্র দেখতে অন্তত একটি খরচ যোগ করুন।' }));
        return;
      }
      const totals = {};
      expenseOnly.forEach(e => {
        totals[e.category] = (totals[e.category] || 0) + (Number(e.amount) || 0);
      });
      Object.entries(totals)
        .sort((a, b) => b[1] - a[1])
        .forEach(([cat, amt]) => {
          const pct = Math.round((amt / totalExpense) * 100);
          chartWrap.appendChild(el('div', { className: 'cat-bar-row' }, [
            el('div', { className: 'cat-bar-head' }, [
              el('span', { text: `${cat} (${pct.toLocaleString('bn-BD')}%)` }),
              el('span', { text: `৳ ${amt.toLocaleString('bn-BD')}` })
            ]),
            el('div', { className: 'cat-bar-track' }, [
              el('div', { className: 'cat-bar-fill', style: `width:${pct}%` })
            ])
          ]));
        });
    }

    function updateBreakEvenHelper(totalExpense) {
      if (!yieldInput || !breakEvenOut) return;
      const maund = Number(yieldInput.value);
      if (!maund || maund <= 0 || totalExpense <= 0) {
        breakEvenOut.textContent = 'আনুমানিক ফলন (মণ) লিখলে প্রতি মণ উৎপাদন খরচ হিসাব হবে।';
        return;
      }
      const perMaund = Math.round(totalExpense / maund);
      breakEvenOut.textContent = `প্রতি মণ উৎপাদনে আপনার খরচ ৳ ${perMaund.toLocaleString('bn-BD')} — এর চেয়ে বেশি দামে বিক্রি করলে নিট লাভ হবে!`;
    }

    function computeAndRender() {
      const filtered = getFilteredEntries();
      let totalExpense = 0;
      let totalIncome = 0;
      filtered.forEach(item => {
        if (item.type === 'income') totalIncome += Number(item.amount) || 0;
        else totalExpense += Number(item.amount) || 0;
      });
      const net = totalIncome - totalExpense;

      const heroCard = document.getElementById('ledgerHeroCard');
      const netEl = document.getElementById('netProfitVal');
      const expEl = document.getElementById('totalExpenseVal');
      const incEl = document.getElementById('totalIncomeVal');
      const barEl = document.getElementById('profitRatioBar');

      if (heroCard) heroCard.classList.toggle('is-loss', net < 0);
      if (netEl) netEl.textContent = `${net < 0 ? '-' : '+'}৳ ${Math.abs(net).toLocaleString('bn-BD')}`;
      if (expEl) expEl.textContent = `৳ ${totalExpense.toLocaleString('bn-BD')}`;
      if (incEl) incEl.textContent = `৳ ${totalIncome.toLocaleString('bn-BD')}`;
      if (barEl) {
        const sum = totalIncome + totalExpense;
        barEl.style.width = `${sum > 0 ? Math.round((totalIncome / sum) * 100) : 50}%`;
      }

      updateBreakEvenHelper(totalExpense);
      renderCategoryBreakdown(filtered, totalExpense);

      clearNode(listWrap);
      if (!filtered.length) {
        listWrap.appendChild(el('p', { className: 'muted', style: 'text-align:center;padding:18px;', text: 'কোনো হিসাব পাওয়া যায়নি। উপর থেকে নতুন আয় বা খরচ যোগ করুন।' }));
        return;
      }

      filtered.forEach(item => {
        const isInc = item.type === 'income';
        listWrap.appendChild(el('div', { className: 'ledger-entry' }, [
          el('div', { style: 'min-width:0;flex:1;' }, [
            el('div', { style: 'display:flex;align-items:center;gap:6px;margin-bottom:3px;flex-wrap:wrap;' }, [
              el('span', { className: `tag${isInc ? '' : ' danger'}`, text: isInc ? 'আয়' : 'খরচ' }),
              el('strong', { style: 'font-size:13.5px;', text: `${item.crop} · ${item.category}` })
            ]),
            el('div', { style: 'font-size:11.5px;color:var(--muted);', text: `${item.date}${item.note ? ` · ${item.note}` : ''}` })
          ]),
          el('div', { style: 'display:flex;align-items:center;gap:6px;flex-shrink:0;' }, [
            el('strong', {
              style: `font-size:14px;color:${isInc ? 'var(--green-dark)' : 'var(--red-dark)'};`,
              text: `${isInc ? '+' : '-'}৳${Number(item.amount).toLocaleString('bn-BD')}`
            }),
            el('button', {
              type: 'button',
              className: 'secondary-btn',
              style: 'padding:6px 8px;',
              'aria-label': 'সম্পাদনা',
              onClick: () => {
                editingId = item.id;
                setEntryType(item.type);
                selectedCategory = item.category;
                renderCategoryChips();
                if (cropInput) cropInput.value = item.crop;
                if (dateInput) dateInput.value = item.date;
                if (amountInput) amountInput.value = String(item.amount);
                if (noteInput) noteInput.value = item.note || '';
                if (submitBtn) submitBtn.textContent = 'হিসাব আপডেট করুন';
                if (cancelEditBtn) cancelEditBtn.hidden = false;
                form.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            }, [el('i', { className: 'fa-solid fa-pen', 'aria-hidden': 'true' })]),
            el('button', {
              type: 'button',
              className: 'market-delete',
              'aria-label': 'হিসাব মুছুন',
              onClick: () => {
                if (!confirm('এই হিসাবটি মুছে ফেলবেন?')) return;
                global.Storage.deleteExpense(item.id);
                computeAndRender();
                global.AppShell?.toast('হিসাব মুছে ফেলা হয়েছে', 'success');
              }
            }, [el('i', { className: 'fa-solid fa-trash', 'aria-hidden': 'true' })])
          ])
        ]));
      });
    }

    if (dateInput && !dateInput.value) {
      dateInput.value = new Date().toISOString().slice(0, 10);
    }

    if (cancelEditBtn) {
      cancelEditBtn.addEventListener('click', () => {
        editingId = null;
        form.reset();
        if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);
        if (submitBtn) submitBtn.textContent = 'হিসাব সংরক্ষণ করুন';
        cancelEditBtn.hidden = true;
      });
    }

    form.addEventListener('submit', e => {
      e.preventDefault();
      const amount = Number(amountInput.value);
      if (!amount || amount <= 0) {
        global.AppShell?.toast('সঠিক টাকার পরিমাণ লিখুন', 'error');
        return;
      }
      const payload = {
        type: entryType,
        crop: cropInput.value,
        category: selectedCategory,
        amount,
        date: dateInput.value,
        note: noteInput.value
      };

      if (editingId) {
        global.Storage.updateExpense(editingId, payload);
        editingId = null;
        if (submitBtn) submitBtn.textContent = 'হিসাব সংরক্ষণ করুন';
        if (cancelEditBtn) cancelEditBtn.hidden = true;
        global.AppShell?.toast('হিসাব আপডেট হয়েছে', 'success');
      } else {
        global.Storage.addExpense(payload);
        global.AppShell?.toast('নতুন হিসাব যুক্ত হয়েছে', 'success');
      }

      amountInput.value = '';
      noteInput.value = '';
      computeAndRender();
    });

    if (filterSel) filterSel.addEventListener('change', computeAndRender);
    if (timeSel) timeSel.addEventListener('change', computeAndRender);
    if (searchInput) searchInput.addEventListener('input', global.Security.debounce(computeAndRender, 180));
    if (yieldInput) yieldInput.addEventListener('input', computeAndRender);

    if (clearSampleBtn) {
      clearSampleBtn.addEventListener('click', () => {
        if (!confirm('নমুনাসহ সব বর্তমান হিসাব মুছে নতুন খাতা শুরু করবেন?')) return;
        global.Storage.clearAllExpenses();
        computeAndRender();
        global.AppShell?.toast('নতুন খালি খাতা প্রস্তুত হয়েছে', 'success');
      });
    }

    if (printBtn) {
      printBtn.addEventListener('click', () => global.print());
    }

    if (csvBtn) {
      csvBtn.addEventListener('click', () => {
        const rows = getFilteredEntries();
        const header = 'Date,Type,Crop,Category,Amount,Note\n';
        const body = rows.map(r => `${r.date},${r.type},"${r.crop}","${r.category}",${r.amount},"${(r.note || '').replace(/"/g, '""')}"`).join('\n');
        const blob = new Blob(['\uFEFF' + header + body], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `agricare-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        global.AppShell?.toast('CSV ফাইল ডাউনলোড হয়েছে', 'success');
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', async () => {
        const items = getFilteredEntries();
        const inc = items.filter(i => i.type === 'income').reduce((s, i) => s + i.amount, 0);
        const exp = items.filter(i => i.type !== 'income').reduce((s, i) => s + i.amount, 0);
        const net = inc - exp;
        const text = `AgriCare খামার হিসাব\nমোট আয়: ৳${inc.toLocaleString('bn-BD')}\nমোট খরচ: ৳${exp.toLocaleString('bn-BD')}\nনিট ${net >= 0 ? 'লাভ' : 'ক্ষতি'}: ৳${Math.abs(net).toLocaleString('bn-BD')}`;
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(text);
          global.AppShell?.toast('হিসাবের সারসংক্ষেপ কপি হয়েছে', 'success');
        }
        global.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
      });
    }

    computeAndRender();
  }

  /* ========================================================================
     2. FARMERS' WELFARE & LOAN PROCESS HUB (loans.html)
     ======================================================================== */
  function initLoansPage() {
    const tabBtns = document.querySelectorAll('[data-loan-tab]');
    const panels = {
      schemes: document.getElementById('loanTabSchemes'),
      welfare: document.getElementById('loanTabWelfare'),
      calculator: document.getElementById('loanTabCalculator')
    };

    const { el, clearNode } = global.Security;

    function activateTab(tabKey) {
      tabBtns.forEach(b => b.classList.toggle('active', b.dataset.loanTab === tabKey));
      Object.entries(panels).forEach(([k, p]) => {
        if (p) p.hidden = k !== tabKey;
      });
    }

    tabBtns.forEach(b => b.addEventListener('click', () => activateTab(b.dataset.loanTab)));

    // Tab 1: Accordion Schemes + 6-Step Visual Timeline
    const schemesWrap = document.getElementById('loanSchemesList');
    if (schemesWrap) {
      clearNode(schemesWrap);
      (global.AgriData.LOAN_SCHEMES || []).forEach((s, idx) => {
        const body = el('div', { className: 'accordion-body', hidden: idx !== 0 }, [
          el('p', { style: 'margin:8px 0 4px;' }, [el('strong', { text: 'ফসল: ' }), document.createTextNode(s.crops)]),
          el('p', { style: 'margin-bottom:4px;' }, [el('strong', { text: 'ব্যাংক: ' }), document.createTextNode(s.banks)]),
          el('p', { style: 'font-size:12px;color:var(--orange-dark);margin-bottom:8px;', text: s.warning }),
          el('button', {
            type: 'button',
            className: 'secondary-btn',
            onClick: () => global.VoiceModule?.speakBengali(s.speakText)
          }, [el('i', { className: 'fa-solid fa-volume-high', 'aria-hidden': 'true' }), ' বাংলায় শুনুন'])
        ]);

        const trigger = el('button', {
          type: 'button',
          className: 'accordion-trigger',
          'aria-expanded': String(idx === 0),
          onClick: () => {
            const nextHidden = !body.hidden;
            body.hidden = nextHidden;
            trigger.setAttribute('aria-expanded', String(!nextHidden));
          }
        }, [
          el('span', { text: s.title }),
          el('span', { className: 'tag', text: s.rate })
        ]);

        schemesWrap.appendChild(el('div', { className: 'accordion-card' }, [trigger, body]));
      });
    }

    const stepsWrap = document.getElementById('loanStepsTimeline');
    if (stepsWrap) {
      clearNode(stepsWrap);
      (global.AgriData.LOAN_STEPS || []).forEach(st => {
        stepsWrap.appendChild(el('div', { className: 'step-item' }, [
          el('span', { className: 'step-badge', text: st.step }),
          el('div', {}, [
            el('strong', { style: 'display:block;font-size:13.5px;color:var(--green-dark);margin-bottom:3px;', text: st.title }),
            el('p', { style: 'font-size:12.5px;color:var(--ink-secondary);line-height:1.55;', text: st.detail })
          ])
        ]));
      });
    }

    // Tab 2: Farmers' Welfare & Subsidy Guides
    const welfareWrap = document.getElementById('welfareGuidesList');
    if (welfareWrap) {
      clearNode(welfareWrap);
      (global.AgriData.WELFARE_GUIDES || []).forEach(w => {
        welfareWrap.appendChild(el('div', { className: 'panel' }, [
          el('h3', {}, [el('i', { className: `fa-solid ${w.icon}`, 'aria-hidden': 'true' }), document.createTextNode(` ${w.title}`)]),
          el('ul', { style: 'padding-left:18px;display:grid;gap:6px;font-size:13px;color:var(--ink-secondary);line-height:1.6;' },
            w.points.map(pt => el('li', { text: pt }))
          )
        ]));
      });
    }

    // Tab 3: Smart Loan Calculator + CIB Badge + Progress-Tracked Document Checklist
    const amountInput = document.getElementById('loanAmount');
    const quickLoanWrap = document.getElementById('quickLoanAmountChips');
    const rateSelect = document.getElementById('loanRatePreset');
    const tenureSelect = document.getElementById('loanTenureMonths');
    const calcBtn = document.getElementById('calcLoanBtn');
    const resultWrap = document.getElementById('loanCalcResult');
    const checklistWrap = document.getElementById('loanChecklistWrap');
    const checklistProgText = document.getElementById('loanChecklistProgressText');
    const checklistProgBar = document.getElementById('loanChecklistProgressBar');

    if (quickLoanWrap && amountInput) {
      clearNode(quickLoanWrap);
      [20000, 50000, 100000, 250000].forEach(val => {
        quickLoanWrap.appendChild(el('button', {
          type: 'button',
          className: 'quick-amt-chip',
          text: `৳${val.toLocaleString('bn-BD')}`,
          onClick: () => {
            amountInput.value = String(val);
            calculateLoan();
          }
        }));
      });
    }

    function calculateLoan() {
      if (!amountInput || !rateSelect || !tenureSelect || !resultWrap) return;
      const principal = Math.max(1000, Number(amountInput.value) || 50000);
      const rate = Number(rateSelect.value) || 4;
      const months = Number(tenureSelect.value) || 12;

      const simpleInterest = Math.round((principal * rate * (months / 12)) / 100);
      const totalPayable = principal + simpleInterest;
      const monthlyInstallment = Math.round(totalPayable / months);
      const isNoCib = principal <= 250000;

      clearNode(resultWrap);
      resultWrap.appendChild(el('div', { className: 'dosage-output', style: 'margin-top:0;' }, [
        el('div', { className: 'dosage-stat' }, [
          el('span', { text: `মোট সরল সুদ (${rate.toLocaleString('bn-BD')}%)` }),
          el('strong', { text: `৳ ${simpleInterest.toLocaleString('bn-BD')}` })
        ]),
        el('div', { className: 'dosage-stat' }, [
          el('span', { text: 'মোট পরিশোধযোগ্য' }),
          el('strong', { text: `৳ ${totalPayable.toLocaleString('bn-BD')}` })
        ])
      ]));
      resultWrap.appendChild(el('div', { className: 'alert success', style: 'margin-top:10px;margin-bottom:8px;' }, [
        el('i', { className: 'fa-solid fa-calculator', 'aria-hidden': 'true' }),
        el('div', { text: `মাসিক হিসাব (${months.toLocaleString('bn-BD')} মাস): প্রায় ৳ ${monthlyInstallment.toLocaleString('bn-BD')} · অথবা ফসল কাটার পর এককালীন পরিশোধযোগ্য।` })
      ]));
      resultWrap.appendChild(el('div', { className: `alert ${isNoCib ? 'success' : 'info'}`, style: 'margin-bottom:0;' }, [
        el('i', { className: `fa-solid ${isNoCib ? 'fa-circle-check' : 'fa-circle-info'}`, 'aria-hidden': 'true' }),
        el('div', {
          text: isNoCib
            ? '✓ CIB রিপোর্ট লাগবে না এবং জামানতবিহীন ফসল ঋণের আওতাভুক্ত (৳২.৫০ লাখ পর্যন্ত)।'
            : '৳২.৫০ লাখের বেশি ঋণের ক্ষেত্রে ব্যাংকের স্বাভাবিক CIB যাচাই ও কাগজপত্র প্রযোজ্য হবে।'
        })
      ]));
      resultWrap.classList.add('show');
    }

    if (calcBtn) calcBtn.addEventListener('click', calculateLoan);
    calculateLoan();

    function updateChecklistProgress() {
      const docs = global.AgriData.LOAN_DOCS || [];
      const saved = global.Storage.getLoanChecklist();
      const done = docs.filter(d => saved[d.id]).length;
      if (checklistProgText) {
        checklistProgText.textContent = `${done.toLocaleString('bn-BD')}/${docs.length.toLocaleString('bn-BD')}টি কাগজপত্র প্রস্তুত`;
      }
      if (checklistProgBar) {
        checklistProgBar.style.width = `${Math.round((done / Math.max(1, docs.length)) * 100)}%`;
      }
    }

    if (checklistWrap) {
      const savedChecks = global.Storage.getLoanChecklist();
      clearNode(checklistWrap);
      (global.AgriData.LOAN_DOCS || []).forEach(doc => {
        const cb = el('input', { type: 'checkbox' });
        cb.checked = Boolean(savedChecks[doc.id]);
        cb.addEventListener('change', () => {
          global.Storage.setLoanChecklistItem(doc.id, cb.checked);
          updateChecklistProgress();
        });
        checklistWrap.appendChild(el('label', { className: 'checklist-item' }, [
          cb,
          el('span', { style: 'font-size:13px;font-weight:600;', text: doc.label })
        ]));
      });
      updateChecklistProgress();
    }
  }

  global.FinancePage = {
    initExpensesPage,
    initLoansPage
  };
})(window);

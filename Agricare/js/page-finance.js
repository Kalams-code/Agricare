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
    const clearLedgerBtn = document.getElementById('clearLedgerBtn');
    const printBtn = document.getElementById('printLedgerBtn');
    const csvBtn = document.getElementById('csvLedgerBtn');
    const shareBtn = document.getElementById('shareLedgerBtn');
    if (!form || !listWrap) return;

    // Auto-select farmer's first primary crop in expense form
    if (cropInput) {
      const crops = global.Storage?.getProfile?.().primaryCrops || [];
      if (crops.length) {
        const match = [...cropInput.options].find(o => o.value === crops[0] || (crops[0] === 'ধান' && o.value.includes('ধান')));
        if (match) cropInput.value = match.value;
      }
    }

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

    // Bengali Voice Entry (e.g., "সার ১৫০০ টাকা") — works on both Android APK & PC Web
    if (voiceEntryBtn) {
      voiceEntryBtn.addEventListener('click', () => {
        const handleSpoken = (spokenRaw) => {
          const spoken = String(spokenRaw || '').trim();
          if (!spoken) return;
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
          if (noteInput) noteInput.value = spoken.slice(0, 80);
          global.AppShell?.toast(`ভয়েস শনাক্ত: "${spoken}"`, 'success');
        };

        if (global.VoiceModule?.listenOnce) {
          global.VoiceModule.listenOnce({
            lang: 'bn-BD',
            onStatus: msg => global.AppShell?.toast(msg),
            onPartial: text => { if (noteInput) noteInput.value = text.slice(0, 80); },
            onFinal: handleSpoken,
            onError: errMsg => global.AppShell?.toast(errMsg || 'মাইক্রোফোন চালু করা যায়নি', 'error')
          });
          return;
        }
        global.AppShell?.toast('এই ব্রাউজারে ভয়েস এন্ট্রি সমর্থিত নয়', 'error');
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

    if (clearLedgerBtn) {
      clearLedgerBtn.addEventListener('click', () => {
        if (!confirm('সব সংরক্ষিত হিসাব মুছে নতুন খাতা শুরু করবেন?')) return;
        global.Storage.clearAllExpenses();
        computeAndRender();
        global.AppShell?.toast('নতুন খালি খাতা প্রস্তুত হয়েছে', 'success');
      });
    }

    if (printBtn) {
      printBtn.addEventListener('click', () => {
        const rows = getFilteredEntries();
        if (!rows.length) {
          global.AppShell?.toast('প্রতিবেদন তৈরির জন্য অন্তত একটি হিসাব যোগ করুন', 'error');
          return;
        }
        const prof = global.Storage.getProfile();
        const inc = rows.filter(i => i.type === 'income').reduce((s, i) => s + (Number(i.amount) || 0), 0);
        const exp = rows.filter(i => i.type !== 'income').reduce((s, i) => s + (Number(i.amount) || 0), 0);
        const net = inc - exp;
        const dates = rows.map(r => r.date).filter(Boolean).sort();
        const rangeLabel = dates.length ? `${dates[0]} থেকে ${dates[dates.length - 1]}` : 'সকল সময়';
        const catTotals = {};
        rows.filter(r => r.type !== 'income').forEach(r => {
          catTotals[r.category] = (catTotals[r.category] || 0) + (Number(r.amount) || 0);
        });

        const reportEl = el('div', { style: 'display:grid;gap:14px;' }, [
          el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px;border:1px solid #d1fae5;border-radius:10px;background:#f0fdf4;font-size:13px;' }, [
            el('div', {}, [el('strong', { text: 'কৃষক: ' }), document.createTextNode(prof.name || 'উল্লেখ নেই')]),
            el('div', {}, [el('strong', { text: 'জেলা: ' }), document.createTextNode([prof.upazila, prof.district].filter(Boolean).join(', ') || 'উল্লেখ নেই')]),
            el('div', {}, [el('strong', { text: 'সময়কাল: ' }), document.createTextNode(rangeLabel)]),
            el('div', {}, [el('strong', { text: 'মোট এন্ট্রি: ' }), document.createTextNode(`${rows.length.toLocaleString('bn-BD')}টি`)])
          ]),
          el('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:10px;font-size:13px;' }, [
            el('div', { style: 'padding:10px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;' }, [
              el('div', { style: 'font-size:11px;color:#065f46;', text: 'মোট আয় (+)' }),
              el('strong', { style: 'font-size:16px;color:#047857;', text: `৳ ${inc.toLocaleString('bn-BD')}` })
            ]),
            el('div', { style: 'padding:10px;border-radius:10px;background:#fef2f2;border:1px solid #fecaca;' }, [
              el('div', { style: 'font-size:11px;color:#991b1b;', text: 'মোট খরচ (−)' }),
              el('strong', { style: 'font-size:16px;color:#b91c1c;', text: `৳ ${exp.toLocaleString('bn-BD')}` })
            ]),
            el('div', { style: `padding:10px;border-radius:10px;background:${net >= 0 ? '#f0fdf4' : '#fef2f2'};border:1px solid ${net >= 0 ? '#86efac' : '#fca5a5'};` }, [
              el('div', { style: 'font-size:11px;color:#334155;', text: net >= 0 ? 'নিট লাভ' : 'নিট ক্ষতি' }),
              el('strong', { style: `font-size:16px;color:${net >= 0 ? '#064e3b' : '#b91c1c'};`, text: `${net < 0 ? '-' : '+'}৳ ${Math.abs(net).toLocaleString('bn-BD')}` })
            ])
          ]),
          Object.keys(catTotals).length ? el('div', { style: 'font-size:12.5px;' }, [
            el('strong', { style: 'display:block;margin-bottom:6px;color:#064e3b;', text: 'খাতভিত্তিক খরচের সারসংক্ষেপ' }),
            el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;' },
              Object.entries(catTotals).sort((a, b) => b[1] - a[1]).map(([cat, amt]) =>
                el('span', { style: 'padding:4px 10px;border-radius:999px;background:#f8fafc;border:1px solid #cbd5e1;', text: `${cat}: ৳${amt.toLocaleString('bn-BD')}` })
              )
            )
          ]) : null,
          el('table', { style: 'width:100%;border-collapse:collapse;font-size:12px;' }, [
            el('thead', {}, [
              el('tr', { style: 'background:#064e3b;color:#ffffff;text-align:left;' }, [
                el('th', { style: 'padding:7px 8px;', text: 'তারিখ' }),
                el('th', { style: 'padding:7px 8px;', text: 'ধরন' }),
                el('th', { style: 'padding:7px 8px;', text: 'ফসল ও খাত' }),
                el('th', { style: 'padding:7px 8px;', text: 'নোট' }),
                el('th', { style: 'padding:7px 8px;text-align:right;', text: 'টাকা (৳)' })
              ])
            ]),
            el('tbody', {}, rows.map((r, idx) =>
              el('tr', { style: `background:${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};border-bottom:1px solid #e2e8f0;` }, [
                el('td', { style: 'padding:6px 8px;', text: r.date || '—' }),
                el('td', { style: 'padding:6px 8px;', text: r.type === 'income' ? 'আয়' : 'খরচ' }),
                el('td', { style: 'padding:6px 8px;', text: `${r.crop} · ${r.category}` }),
                el('td', { style: 'padding:6px 8px;', text: r.note || '—' }),
                el('td', { style: `padding:6px 8px;text-align:right;font-weight:700;color:${r.type === 'income' ? '#047857' : '#b91c1c'};`, text: `${r.type === 'income' ? '+' : '-'}৳${Number(r.amount).toLocaleString('bn-BD')}` })
              ])
            ))
          ])
        ]);

        if (global.PdfExport?.exportElementToPdf) {
          global.PdfExport.exportElementToPdf(reportEl, `agricare-ledger-${new Date().toISOString().slice(0, 10)}.pdf`, 'AgriCare খামার আয়-ব্যয় ও লাভের খাতা');
        } else {
          global.print();
        }
      });
    }

    if (csvBtn) {
      csvBtn.addEventListener('click', () => {
        const rows = getFilteredEntries();
        const header = 'Date,Type,Crop,Category,Amount,Note\n';
        const body = rows.map(r => `${r.date},${r.type},"${r.crop}","${r.category}",${r.amount},"${(r.note || '').replace(/"/g, '""')}"`).join('\n');
        const filename = `agricare-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
        if (global.PdfExport?.exportCsvFile) {
          global.PdfExport.exportCsvFile(filename, '\uFEFF' + header + body, 'AgriCare খামার হিসাব (CSV)');
        } else {
          const blob = new Blob(['\uFEFF' + header + body], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          a.click();
          URL.revokeObjectURL(url);
          global.AppShell?.toast('CSV ফাইল ডাউনলোড হয়েছে', 'success');
        }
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
    const CONCESSIONAL_CROPS = ['ডাল', 'সরিষা/তেলবীজ', 'মসলা', 'পেঁয়াজ', 'মরিচ', 'ভুট্টা'];
    const HILL_DISTRICTS = ['রাঙ্গামাটি', 'খাগড়াছড়ি', 'বান্দরবান'];
    const NORTH_DISTRICTS = [...(global.AgriData?.BD_DIVISIONS_DISTRICTS?.['রাজশাহী'] || []), ...(global.AgriData?.BD_DIVISIONS_DISTRICTS?.['রংপুর'] || [])];
    const MONTH_NAMES_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];

    function areaInAcres(profile) {
      const area = Number(profile?.farmArea);
      if (!Number.isFinite(area) || area <= 0) return null;
      if (profile.farmAreaUnit === 'একর') return area;
      if (profile.farmAreaUnit === 'বিঘা') return area / 3;
      return area / 100;
    }

    function activateTab(tabKey) {
      tabBtns.forEach(b => b.classList.toggle('active', b.dataset.loanTab === tabKey));
      Object.entries(panels).forEach(([k, p]) => {
        if (p) p.hidden = k !== tabKey;
      });
    }

    tabBtns.forEach(b => b.addEventListener('click', () => activateTab(b.dataset.loanTab)));

    // Tab 1A: Profile-Synced Eligibility Verdict Card
    const eligBody = document.getElementById('loanEligibilityBody');
    const eligBadge = document.getElementById('loanEligibilityBadge');
    const askAiBtn = document.getElementById('loanAskAiBtn');
    const profile = global.Storage.getProfile();
    const acres = areaInAcres(profile);
    const hasConcessionalCrop = (profile.primaryCrops || []).some(c => CONCESSIONAL_CROPS.includes(c));
    const isHillDistrict = HILL_DISTRICTS.includes(profile.district);
    const isChattogram = profile.district === 'চট্টগ্রাম';
    const isNorth = NORTH_DISTRICTS.includes(profile.district);

    if (eligBody) {
      clearNode(eligBody);
      const rateBadgeText = hasConcessionalCrop
        ? '৪% রেয়াতি সুদ'
        : isHillDistrict
          ? '৫% বিশেষ সুদ (পার্বত্য)'
          : isNorth
            ? '৭% পুনঃঅর্থায়ন তহবিল'
            : '৭%–৮% ফসল ঋণ';
      const rateDetail = hasConcessionalCrop
        ? `আপনার ফসলে (${profile.primaryCrops.filter(c => CONCESSIONAL_CROPS.includes(c)).join(', ')}) ৪% সরল সুদে রেয়াতি ঋণ প্রযোজ্য।`
        : isHillDistrict || isChattogram
          ? 'পার্বত্য তিন জেলায় ৫% বিশেষ সুদ ও চট্টগ্রামের সাধারণ ফসলে ৭%–৮% কৃষি পুনঃঅর্থায়ন ঋণ প্রযোজ্য।'
          : 'ধান, আলু ও সাধারণ ফসলে ৭%–৮% কৃষি পুনঃঅর্থায়ন ও ফসল ঋণ প্রযোজ্য (রাজশাহী/রংপুর বিভাগে সর্বোচ্চ ৭%)।';

      if (eligBadge) {
        eligBadge.textContent = (profile.district || profile.primaryCrops.length || profile.farmArea)
          ? 'প্রোফাইল সিঙ্কড'
          : 'সাধারণ নির্দেশনা';
      }

      const badgesRow = el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;' }, [
        el('span', { className: 'tag', text: rateBadgeText }),
        acres !== null
          ? el('span', { className: 'tag info', text: `জমি: ${acres.toFixed(2).replace(/\.00$/, '')} একর` })
          : null,
        profile.farmerType ? el('span', { className: 'tag warning', text: profile.farmerType }) : null
      ]);
      eligBody.appendChild(badgesRow);
      eligBody.appendChild(el('p', { style: 'font-size:13px;line-height:1.55;margin-bottom:8px;color:var(--ink-secondary);', text: rateDetail }));

      const cibBox = el('div', { className: `alert ${acres === null || acres <= 5 ? 'success' : 'info'}`, style: 'margin-bottom:8px;padding:10px 12px;font-size:12.5px;' }, [
        el('i', { className: `fa-solid ${acres === null || acres <= 5 ? 'fa-circle-check' : 'fa-circle-info'}`, 'aria-hidden': 'true' }),
        el('div', {
          text: acres === null || acres <= 5
            ? '✓ ৫ একর পর্যন্ত জমিতে ফসল দায়বদ্ধতার বিপরীতে জামানত ছাড়াই ঋণ এবং ৳২.৫০ লাখ পর্যন্ত কোনো CIB চার্জ/রিপোর্ট লাগে না।'
            : `আপনার জমি ৫ একরের বেশি (${acres.toFixed(2)} একর); ৳২.৫০ লাখ পর্যন্ত CIB ছাড় থাকলেও ৫ একরের অতিরিক্ত ঋণে ব্যাংকের স্বাভাবিক জামানত নিয়ম প্রযোজ্য হতে পারে।`
        })
      ]);
      eligBody.appendChild(cibBox);

      if (profile.farmerType === 'বর্গাচাষী') {
        eligBody.appendChild(el('div', { className: 'alert warning', style: 'margin-bottom:8px;padding:10px 12px;font-size:12.5px;' }, [
          el('i', { className: 'fa-solid fa-handshake', 'aria-hidden': 'true' }),
          el('div', {
            text: 'বর্গাচাষী নির্দেশনা: ব্যক্তিগত/গ্রুপ গ্যারান্টি, বর্গা চুক্তিপত্র ও ইউপি চেয়ারম্যান বা উপসহকারী কৃষি কর্মকর্তার (SAAO) প্রত্যয়ন দিয়ে ঋণ নিতে পারবেন। ২০২৬–২৭ নীতিমালায় বাধ্যতামূলক পাসবই বাতিল করা হয়েছে (কৃষি কার্ড বা SAAO প্রত্যয়নই যথেষ্ট)।'
          })
        ]));
      } else {
        eligBody.appendChild(el('p', { style: 'font-size:12px;color:var(--muted);margin-bottom:6px;', text: '২০২৬–২৭ নীতিমালা: বাধ্যতামূলক পাসবই বাতিল করা হয়েছে; কৃষি কার্ড অথবা SAAO প্রত্যয়নপত্রই যথেষ্ট।' }));
      }

      if (!profile.hasKrishiCard) {
        eligBody.appendChild(el('div', { className: 'alert info', style: 'margin-bottom:0;padding:10px 12px;font-size:12px;' }, [
          el('i', { className: 'fa-solid fa-id-card', 'aria-hidden': 'true' }),
          el('div', { text: 'টিপ: আপনার প্রোফাইলে কৃষি কার্ড "নেই" দেওয়া আছে। দ্রুত ঋণ ও সার-বীজ ভর্তুকির জন্য উপজেলা কৃষি অফিস বা SAAO-র কাছ থেকে কৃষি উপকরণ সহায়তা কার্ড সংগ্রহ করুন।' })
        ]));
      }
    }

    if (askAiBtn) {
      // Strictly PII-free question (no name, NID, phone, or email)
      const cropStr = profile.primaryCrops.length ? profile.primaryCrops.join(', ') : 'ধান ও মৌসুমি ফসল';
      const areaStr = acres !== null ? `প্রায় ${acres.toFixed(2)} একর (${profile.farmArea} ${profile.farmAreaUnit})` : 'ছোট/মাঝারি';
      const distStr = profile.district ? `${profile.district} জেলায়` : 'বাংলাদেশে';
      const typeStr = profile.farmerType || 'কৃষক';
      const cardStr = profile.hasKrishiCard ? 'কৃষি কার্ড আছে' : 'কৃষি কার্ড এখনো নেই';
      const q = `${distStr} আমি একজন ${typeStr}, জমির পরিমাণ ${areaStr}, প্রধান ফসল ${cropStr} (${cardStr})। বাংলাদেশ ব্যাংক ২০২৬–২৭ নীতিমালা অনুযায়ী আমার জন্য সবচেয়ে কম সুদের সেরা কৃষি ঋণ স্কিম ও প্রয়োজনীয় কাগজপত্র কী হবে?`;
      askAiBtn.href = `voice.html?q=${encodeURIComponent(q)}`;
    }

    // Tab 1B: Interactive Crop-Season Repayment Timeline
    const repayCropSel = document.getElementById('repayCropSelect');
    const repayMonthSel = document.getElementById('repayMonthSelect');
    const repayOut = document.getElementById('repayTimelineResult');
    if (repayMonthSel) repayMonthSel.value = String(new Date().getMonth());
    if (repayCropSel && profile.primaryCrops.length) {
      if (profile.primaryCrops.some(c => ['ডাল', 'সরিষা/তেলবীজ'].includes(c))) repayCropSel.value = 'ডাল/সরিষা';
      else if (profile.primaryCrops.some(c => ['মসলা', 'পেঁয়াজ', 'মরিচ'].includes(c))) repayCropSel.value = 'মসলা/পেঁয়াজ';
      else if (profile.primaryCrops.includes('ভুট্টা')) repayCropSel.value = 'ভুট্টা';
      else if (profile.primaryCrops.includes('আলু')) repayCropSel.value = 'আলু';
    }

    function renderRepayTimeline() {
      if (!repayCropSel || !repayMonthSel || !repayOut) return;
      const info = global.AgriData.CROP_REPAYMENT_TIMELINES?.[repayCropSel.value];
      if (!info) return;
      const startMonth = Number(repayMonthSel.value) || 0;
      const harvestMonth = (startMonth + info.durationMonths) % 12;
      const dueMonth = (startMonth + info.durationMonths + info.graceMonths) % 12;
      const totalMonths = info.durationMonths + info.graceMonths;
      clearNode(repayOut);
      repayOut.appendChild(el('div', { className: 'repay-steps' }, [
        el('div', { className: 'repay-step' }, [
          el('span', { text: 'ঋণ গ্রহণ' }),
          el('strong', { text: MONTH_NAMES_BN[startMonth] })
        ]),
        el('i', { className: 'fa-solid fa-arrow-right', 'aria-hidden': 'true' }),
        el('div', { className: 'repay-step' }, [
          el('span', { text: 'সম্ভাব্য ফসল কাটা' }),
          el('strong', { text: MONTH_NAMES_BN[harvestMonth] })
        ]),
        el('i', { className: 'fa-solid fa-arrow-right', 'aria-hidden': 'true' }),
        el('div', { className: 'repay-step is-due' }, [
          el('span', { text: 'আদর্শ পরিশোধ' }),
          el('strong', { text: MONTH_NAMES_BN[dueMonth] })
        ])
      ]));
      repayOut.appendChild(el('p', { style: 'font-size:12px;color:var(--green-dark);font-weight:700;margin:8px 0 3px;', text: `প্রযোজ্য সুদ: ${info.rateHint} · আনুমানিক মেয়াদ: ${totalMonths.toLocaleString('bn-BD')} মাস` }));
      repayOut.appendChild(el('p', { style: 'font-size:12px;color:var(--ink-secondary);line-height:1.5;margin:0;', text: info.harvestNote }));
    }

    repayCropSel?.addEventListener('change', renderRepayTimeline);
    repayMonthSel?.addEventListener('change', renderRepayTimeline);
    renderRepayTimeline();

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

    // Tab 2: Farmers' Welfare & Subsidy Guides (with TTS + Insurance Actions)
    const welfareWrap = document.getElementById('welfareGuidesList');
    if (welfareWrap) {
      clearNode(welfareWrap);
      (global.AgriData.WELFARE_GUIDES || []).forEach(w => {
        const panel = el('div', { className: 'panel' }, [
          el('div', { style: 'display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px;' }, [
            el('h3', { style: 'margin:0;' }, [el('i', { className: `fa-solid ${w.icon}`, 'aria-hidden': 'true' }), document.createTextNode(` ${w.title}`)]),
            w.speakText ? el('button', {
              type: 'button',
              className: 'secondary-btn',
              style: 'flex-shrink:0;padding:5px 10px;font-size:11.5px;',
              onClick: () => global.VoiceModule?.speakBengali(w.speakText)
            }, [el('i', { className: 'fa-solid fa-volume-high', 'aria-hidden': 'true' }), ' শুনুন']) : null
          ]),
          el('ul', { style: 'padding-left:18px;display:grid;gap:6px;font-size:13px;color:var(--ink-secondary);line-height:1.6;' },
            w.points.map(pt => el('li', { text: pt }))
          )
        ]);
        if (w.isInsurance) {
          panel.appendChild(el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;' }, [
            el('a', { className: 'secondary-btn', href: 'diagnose.html' }, [el('i', { className: 'fa-solid fa-camera', 'aria-hidden': 'true' }), ' ক্ষতির প্রমাণ ছবি তুলুন (স্ক্যান)']),
            el('a', { className: 'secondary-btn', href: 'profile.html' }, [el('i', { className: 'fa-solid fa-folder-open', 'aria-hidden': 'true' }), ' সংরক্ষিত রেকর্ড দেখুন']),
            el('a', { className: 'secondary-btn', href: 'offices-helpline.html#offices' }, [el('i', { className: 'fa-solid fa-phone', 'aria-hidden': 'true' }), ' কৃষি অফিস খুঁজুন'])
          ]));
        }
        welfareWrap.appendChild(panel);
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

    if (rateSelect) {
      if (hasConcessionalCrop) rateSelect.value = '4';
      else if (isHillDistrict) rateSelect.value = '5';
      else if (isNorth) rateSelect.value = '7';
    }

    let lastCalc = { principal: 50000, rate: Number(rateSelect?.value) || 4, months: 12, simpleInterest: 0, totalPayable: 50000, monthlyInstallment: 0 };

    function calculateLoan() {
      if (!amountInput || !rateSelect || !tenureSelect || !resultWrap) return;
      const principal = Math.max(1000, Number(amountInput.value) || 50000);
      const rate = Number(rateSelect.value) || 4;
      const months = Number(tenureSelect.value) || 12;

      const simpleInterest = Math.round((principal * rate * (months / 12)) / 100);
      const totalPayable = principal + simpleInterest;
      const monthlyInstallment = Math.round(totalPayable / months);
      const isNoCib = principal <= 250000;
      lastCalc = { principal, rate, months, simpleInterest, totalPayable, monthlyInstallment };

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

    // Printable / WhatsApp Bank Readiness Slip Modal
    const openSlipBtn = document.getElementById('openBankSlipBtn');
    function openBankReadinessSlip() {
      calculateLoan();
      const p = global.Storage.getProfile();
      const docs = global.AgriData.LOAN_DOCS || [];
      const saved = global.Storage.getLoanChecklist();
      const readyDocs = docs.filter(d => saved[d.id]).map(d => d.label);
      const pendingDocs = docs.filter(d => !saved[d.id]).map(d => d.label);
      const existing = document.getElementById('bankSlipModal');
      if (existing) existing.remove();

      const backdrop = el('div', { id: 'bankSlipModal', className: 'modal-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'bankSlipTitle' });
      const nidValueNode = el('span', { text: p.nid ? global.Storage.maskNid(p.nid) : 'দেওয়া হয়নি' });
      const showFullNidCb = el('input', { type: 'checkbox' });
      showFullNidCb.addEventListener('change', () => {
        nidValueNode.textContent = !p.nid
          ? 'দেওয়া হয়নি'
          : showFullNidCb.checked ? p.nid : global.Storage.maskNid(p.nid);
      });

      const dateStr = new Date().toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
      const farmLabel = [
        p.farmArea ? `${Number(p.farmArea).toLocaleString('bn-BD')} ${p.farmAreaUnit}` : 'উল্লেখ নেই',
        p.landType || ''
      ].filter(Boolean).join(' · ');

      const sheet = el('div', { className: 'prescription-sheet bank-slip-sheet' }, [
        el('div', { style: 'display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #064e3b;padding-bottom:8px;margin-bottom:10px;gap:8px;' }, [
          el('div', {}, [
            el('strong', { id: 'bankSlipTitle', style: 'font-size:15.5px;color:var(--green-dark);display:block;', text: 'AgriCare · কৃষি ঋণ প্রস্তুতি স্লিপ' }),
            el('span', { style: 'font-size:11px;color:var(--muted);', text: `তারিখ: ${dateStr} · FY 2026–27 নীতিমালা` })
          ]),
          el('span', { className: 'tag', text: `${lastCalc.rate.toLocaleString('bn-BD')}% সুদ` })
        ]),
        el('div', { className: 'bank-slip-grid' }, [
          el('div', {}, [el('strong', { text: 'কৃষকের নাম: ' }), document.createTextNode(p.name || 'উল্লেখ নেই')]),
          el('div', {}, [el('strong', { text: 'NID নম্বর: ' }), nidValueNode]),
          el('div', {}, [el('strong', { text: 'মোবাইল: ' }), document.createTextNode(p.phone || 'উল্লেখ নেই')]),
          el('div', {}, [el('strong', { text: 'এলাকা: ' }), document.createTextNode([p.upazila, p.district].filter(Boolean).join(', ') || 'উল্লেখ নেই')]),
          el('div', {}, [el('strong', { text: 'কৃষকের ধরন: ' }), document.createTextNode(p.farmerType || 'উল্লেখ নেই')]),
          el('div', {}, [el('strong', { text: 'কৃষি কার্ড: ' }), document.createTextNode(p.hasKrishiCard ? 'আছে' : 'নেই')]),
          el('div', {}, [el('strong', { text: 'জমি: ' }), document.createTextNode(farmLabel)]),
          el('div', {}, [el('strong', { text: 'প্রধান ফসল: ' }), document.createTextNode(p.primaryCrops.length ? p.primaryCrops.join(', ') : 'উল্লেখ নেই')])
        ]),
        el('div', { style: 'margin:10px 0;padding:10px;border-radius:10px;background:#f0fdf4;border:1px solid #bbf7d0;font-size:12.5px;display:grid;gap:3px;' }, [
          el('strong', { style: 'color:var(--green-dark);', text: 'প্রস্তাবিত ঋণের হিসাব' }),
          el('span', { text: `আসল ঋণ: ৳ ${lastCalc.principal.toLocaleString('bn-BD')} · মেয়াদ: ${lastCalc.months.toLocaleString('bn-BD')} মাস` }),
          el('span', { text: `মোট সরল সুদ (${lastCalc.rate.toLocaleString('bn-BD')}%): ৳ ${lastCalc.simpleInterest.toLocaleString('bn-BD')}` }),
          el('span', { style: 'font-weight:700;', text: `মোট পরিশোধযোগ্য: ৳ ${lastCalc.totalPayable.toLocaleString('bn-BD')}` })
        ]),
        el('div', { style: 'font-size:12px;line-height:1.55;' }, [
          el('strong', { style: 'color:var(--green-dark);display:block;margin-bottom:3px;', text: `✓ প্রস্তুত কাগজপত্র (${readyDocs.length.toLocaleString('bn-BD')}টি):` }),
          el('p', { style: 'margin:0 0 6px;color:var(--ink-secondary);', text: readyDocs.length ? readyDocs.join(' · ') : 'কোনোটি এখনো চিহ্নিত হয়নি' }),
          el('strong', { style: 'color:#92400e;display:block;margin-bottom:3px;', text: `⏳ বাকি কাগজপত্র (${pendingDocs.length.toLocaleString('bn-BD')}টি):` }),
          el('p', { style: 'margin:0;color:var(--ink-secondary);', text: pendingDocs.length ? pendingDocs.join(' · ') : 'সব কাগজপত্র প্রস্তুত!' })
        ]),
        el('p', { style: 'font-size:10.5px;color:var(--muted);margin:10px 0 0;', text: 'নোট: এটি ব্যাংক আবেদন প্রস্তুতির খসড়া স্লিপ; ঋণ অনুমোদন ব্যাংকের যাচাই সাপেক্ষে। অভিযোগ: ১৬২৩৬ (বাংলাদেশ ব্যাংক)।' })
      ]);

      const card = el('div', { className: 'modal-card' }, [
        sheet,
        el('label', { className: 'market-contact-consent no-print', style: 'margin-top:10px;' }, [
          showFullNidCb,
          el('span', { text: 'প্রিন্টে পূর্ণ এনআইডি দেখান (শুধু নিজে প্রিন্ট করার সময় টিক দিন)' })
        ]),
        el('div', { className: 'no-print', style: 'display:grid;gap:8px;margin-top:10px;' }, [
          el('button', {
            type: 'button',
            className: 'primary-btn',
            style: 'margin-top:0;',
            text: '📄 PDF সংরক্ষণ / শেয়ার',
            onClick: () => {
              if (global.PdfExport?.exportElementToPdf) {
                global.PdfExport.exportElementToPdf(sheet, `agricare-loan-slip-${new Date().toISOString().slice(0, 10)}.pdf`, 'AgriCare কৃষি ঋণ প্রস্তুতি স্লিপ');
              } else {
                global.print();
              }
            }
          }),
          el('button', {
            type: 'button',
            className: 'secondary-btn',
            style: 'width:100%;padding:10px;',
            text: '📲 WhatsApp শেয়ার (এনআইডি ছাড়া)',
            onClick: () => {
              // Strictly excludes raw NID when sharing on WhatsApp.
              const msg = [
                '🌾 AgriCare কৃষি ঋণ প্রস্তুতি স্লিপ',
                `তারিখ: ${dateStr}`,
                `নাম: ${p.name || 'উল্লেখ নেই'}`,
                `মোবাইল: ${p.phone || 'উল্লেখ নেই'}`,
                `এলাকা: ${[p.upazila, p.district].filter(Boolean).join(', ') || 'উল্লেখ নেই'}`,
                `জমি: ${farmLabel}`,
                `ফসল: ${p.primaryCrops.length ? p.primaryCrops.join(', ') : 'উল্লেখ নেই'}`,
                `ঋণ: ৳${lastCalc.principal.toLocaleString('bn-BD')} (${lastCalc.rate}% সুদে ${lastCalc.months} মাস)`,
                `মোট পরিশোধযোগ্য: ৳${lastCalc.totalPayable.toLocaleString('bn-BD')}`,
                `প্রস্তুত কাগজপত্র: ${readyDocs.length}/${docs.length}টি`,
                'নিরাপত্তার জন্য WhatsApp বার্তায় NID নম্বর বাদ দেওয়া হয়েছে।'
              ].join('\n');
              global.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
            }
          }),
          el('button', { type: 'button', className: 'secondary-btn', style: 'width:100%;', text: 'বন্ধ করুন', onClick: () => backdrop.remove() })
        ])
      ]);
      backdrop.appendChild(card);
      backdrop.addEventListener('click', e => {
        if (e.target === backdrop) backdrop.remove();
      });
      document.body.appendChild(backdrop);
    }

    openSlipBtn?.addEventListener('click', openBankReadinessSlip);

    // Active Loan & Due-Date Tracker (auto-synced to Supabase JSONB)
    const activeLoanForm = document.getElementById('activeLoanForm');
    const activeLoansList = document.getElementById('activeLoansList');
    const activeLoanRateInput = document.getElementById('activeLoanRate');
    if (activeLoanRateInput && hasConcessionalCrop) activeLoanRateInput.value = '4';

    function daysUntil(dateStr) {
      const target = Date.parse(`${dateStr}T00:00:00`);
      if (!Number.isFinite(target)) return 0;
      const now = new Date();
      const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
      const due = Date.UTC(new Date(target).getFullYear(), new Date(target).getMonth(), new Date(target).getDate());
      return Math.round((due - today) / 86400000);
    }

    function renderActiveLoans() {
      if (!activeLoansList) return;
      const list = global.Storage.getActiveLoans();
      clearNode(activeLoansList);
      if (!list.length) {
        activeLoansList.appendChild(el('p', { className: 'muted', style: 'font-size:12.5px;text-align:center;padding:8px;', text: 'এখনো কোনো চলমান কৃষি ঋণ যুক্ত করা হয়নি।' }));
        return;
      }
      list.forEach(loan => {
        const diffDays = daysUntil(loan.dueDate);
        const estInterest = Math.round((Number(loan.amount) * Number(loan.rate)) / 100);
        const estTotal = Number(loan.amount) + estInterest;
        const isOverdue = !loan.paid && diffDays < 0;
        const isUrgent = !loan.paid && diffDays >= 0 && diffDays <= 30;
        const statusTag = loan.paid
          ? el('span', { className: 'tag', text: '✓ পরিশোধিত' })
          : isOverdue
            ? el('span', { className: 'tag danger', text: `${Math.abs(diffDays).toLocaleString('bn-BD')} দিন উত্তীর্ণ` })
            : isUrgent
              ? el('span', { className: 'tag warning', text: `${diffDays.toLocaleString('bn-BD')} দিন বাকি` })
              : el('span', { className: 'tag info', text: `${diffDays.toLocaleString('bn-BD')} দিন বাকি` });

        const card = el('div', { className: `record-card${isOverdue ? ' loan-overdue' : isUrgent ? ' loan-urgent' : ''}` }, [
          el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;' }, [
            el('strong', { style: 'font-size:13.5px;color:var(--green-dark);', text: loan.bank }),
            statusTag
          ]),
          el('p', { style: 'font-size:12.5px;margin:0 0 3px;', text: `আসল: ৳${Number(loan.amount).toLocaleString('bn-BD')} · সুদ: ${Number(loan.rate).toLocaleString('bn-BD')}% · সম্ভাব্য পরিশোধযোগ্য: ৳${estTotal.toLocaleString('bn-BD')}` }),
          el('p', { style: 'font-size:11.5px;color:var(--muted);margin:0 0 8px;', text: `পরিশোধের শেষ তারিখ: ${loan.dueDate}` }),
          (isOverdue || isUrgent) ? el('div', { className: `alert ${isOverdue ? 'danger' : 'warning'}`, style: 'padding:8px 10px;font-size:11.5px;margin-bottom:8px;' }, [
            el('i', { className: 'fa-solid fa-triangle-exclamation', 'aria-hidden': 'true' }),
            el('div', { text: '⚠️ মেয়াদ উত্তীর্ণ হলে ৪% ভর্তুকি সুদ বাতিল হয়ে সাধারণ সুদ ও সর্বোচ্চ ১.৫% দণ্ডসুদ আরোপ হতে পারে — সময়মতো ব্যাংক শাখায় যোগাযোগ করুন' })
          ]) : null,
          el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
            el('button', {
              type: 'button',
              className: 'secondary-btn',
              style: 'font-size:11.5px;padding:6px 10px;',
              text: loan.paid ? 'পুনরায় চলমান করুন' : '✓ পরিশোধিত চিহ্ন দিন',
              onClick: () => {
                global.Storage.markActiveLoanPaid(loan.id);
                renderActiveLoans();
              }
            }),
            el('button', {
              type: 'button',
              className: 'market-delete',
              'aria-label': 'ঋণ মুছুন',
              onClick: () => {
                if (!confirm('এই ঋণের এন্ট্রিটি মুছে ফেলবেন?')) return;
                global.Storage.deleteActiveLoan(loan.id);
                renderActiveLoans();
                global.AppShell?.toast('ঋণ রেকর্ড মুছে ফেলা হয়েছে', 'success');
              }
            }, [el('i', { className: 'fa-solid fa-trash', 'aria-hidden': 'true' })])
          ])
        ]);
        activeLoansList.appendChild(card);
      });
    }

    activeLoanForm?.addEventListener('submit', e => {
      e.preventDefault();
      try {
        global.Storage.addActiveLoan({
          bank: document.getElementById('activeLoanBank')?.value,
          amount: document.getElementById('activeLoanAmount')?.value,
          rate: document.getElementById('activeLoanRate')?.value,
          dueDate: document.getElementById('activeLoanDueDate')?.value
        });
        activeLoanForm.reset();
        if (activeLoanRateInput) activeLoanRateInput.value = hasConcessionalCrop ? '4' : '7';
        renderActiveLoans();
        global.AppShell?.toast('চলমান কৃষি ঋণ সংরক্ষিত হয়েছে', 'success');
      } catch (err) {
        global.AppShell?.toast(err.message || 'ঋণের তথ্য সঠিক নয়', 'error');
      }
    });

    renderActiveLoans();
  }

  global.FinancePage = {
    initExpensesPage,
    initLoansPage
  };
})(window);

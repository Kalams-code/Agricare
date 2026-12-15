/* ==========================================================================
   AgriCare — Farm Expenses & Profit Ledger + Bangladesh Bank Agri Loans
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
    const filterSel = document.getElementById('expenseCropFilter');
    const listWrap = document.getElementById('expenseList');
    const shareBtn = document.getElementById('shareLedgerBtn');
    if (!form || !listWrap) return;

    const CATEGORIES = ['বীজ', 'সার', 'বালাইনাশক', 'সেচ', 'শ্রমিক', 'ফসল বিক্রি'];
    let entryType = 'expense';
    let selectedCategory = 'সার';

    const { el, clearNode } = global.Security;

    function renderCategoryChips() {
      if (!catWrap) return;
      clearNode(catWrap);
      CATEGORIES.forEach(cat => {
        catWrap.appendChild(el('button', {
          type: 'button',
          className: `cat-chip${cat === selectedCategory ? ' active' : ''}`,
          text: cat,
          onClick: () => {
            selectedCategory = cat;
            renderCategoryChips();
          }
        }));
      });
    }

    typeBtns.forEach(b => {
      b.addEventListener('click', () => {
        entryType = b.dataset.expType;
        typeBtns.forEach(btn => btn.classList.toggle('active', btn === b));
        if (entryType === 'income') selectedCategory = 'ফসল বিক্রি';
        else if (selectedCategory === 'ফসল বিক্রি') selectedCategory = 'সার';
        renderCategoryChips();
      });
    });

    function computeAndRender() {
      const cropFilter = filterSel ? filterSel.value : 'all';
      const all = global.Storage.getExpenses();
      const filtered = cropFilter === 'all' ? all : all.filter(e => e.crop === cropFilter);

      let totalExpense = 0;
      let totalIncome = 0;
      filtered.forEach(item => {
        if (item.type === 'income') totalIncome += Number(item.amount) || 0;
        else totalExpense += Number(item.amount) || 0;
      });
      const net = totalIncome - totalExpense;

      const expEl = document.getElementById('totalExpenseVal');
      const incEl = document.getElementById('totalIncomeVal');
      const netEl = document.getElementById('netProfitVal');
      const barEl = document.getElementById('profitRatioBar');

      if (expEl) expEl.textContent = `৳ ${totalExpense.toLocaleString('bn-BD')}`;
      if (incEl) incEl.textContent = `৳ ${totalIncome.toLocaleString('bn-BD')}`;
      if (netEl) {
        netEl.textContent = `${net < 0 ? '-' : ''}৳ ${Math.abs(net).toLocaleString('bn-BD')}`;
        netEl.style.color = net >= 0 ? 'var(--green-dark)' : 'var(--red-dark)';
      }
      if (barEl) {
        const total = totalIncome + totalExpense;
        const pct = total > 0 ? Math.round((totalIncome / total) * 100) : 50;
        barEl.style.width = `${pct}%`;
      }

      clearNode(listWrap);
      if (!filtered.length) {
        listWrap.appendChild(el('p', { className: 'muted', style: 'text-align:center;padding:18px;', text: 'এই ফসলের কোনো হিসাব এখনো যোগ করা হয়নি।' }));
        return;
      }

      filtered.forEach(item => {
        const isInc = item.type === 'income';
        const row = el('div', { className: 'ledger-entry' }, [
          el('div', {}, [
            el('div', { style: 'display:flex;align-items:center;gap:6px;margin-bottom:3px;' }, [
              el('span', { className: `tag${isInc ? '' : ' warning'}`, text: isInc ? 'আয়' : 'খরচ' }),
              el('strong', { style: 'font-size:13.5px;', text: `${item.crop} · ${item.category}` })
            ]),
            el('div', { style: 'font-size:11.5px;color:var(--muted);', text: `${item.date}${item.note ? ` · ${item.note}` : ''}` })
          ]),
          el('div', { style: 'display:flex;align-items:center;gap:10px;' }, [
            el('strong', {
              style: `font-size:14px;color:${isInc ? 'var(--green-dark)' : 'var(--red-dark)'};`,
              text: `${isInc ? '+' : '-'}৳${Number(item.amount).toLocaleString('bn-BD')}`
            }),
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
        ]);
        listWrap.appendChild(row);
      });
    }

    const dateInput = document.getElementById('expenseDate');
    if (dateInput && !dateInput.value) {
      dateInput.value = new Date().toISOString().slice(0, 10);
    }

    form.addEventListener('submit', e => {
      e.preventDefault();
      const amount = Number(document.getElementById('expenseAmount').value);
      if (!amount || amount <= 0) {
        global.AppShell?.toast('সঠিক টাকার পরিমাণ লিখুন', 'error');
        return;
      }
      global.Storage.addExpense({
        type: entryType,
        crop: document.getElementById('expenseCrop').value,
        category: selectedCategory,
        amount,
        date: document.getElementById('expenseDate').value,
        note: document.getElementById('expenseNote').value
      });
      document.getElementById('expenseAmount').value = '';
      document.getElementById('expenseNote').value = '';
      computeAndRender();
      global.AppShell?.toast('হিসাব সফলভাবে যুক্ত হয়েছে', 'success');
    });

    if (filterSel) filterSel.addEventListener('change', computeAndRender);

    if (shareBtn) {
      shareBtn.addEventListener('click', async () => {
        const cropFilter = filterSel ? filterSel.value : 'all';
        const items = global.Storage.getExpenses().filter(e => cropFilter === 'all' || e.crop === cropFilter);
        const inc = items.filter(i => i.type === 'income').reduce((s, i) => s + i.amount, 0);
        const exp = items.filter(i => i.type !== 'income').reduce((s, i) => s + i.amount, 0);
        const net = inc - exp;
        const text = `🌾 AgriCare খামার হিসাব (${cropFilter === 'all' ? 'সব ফসল' : cropFilter})\nমোট আয়: ৳${inc.toLocaleString('bn-BD')}\nমোট খরচ: ৳${exp.toLocaleString('bn-BD')}\nনিট ${net >= 0 ? 'লাভ' : 'ক্ষতি'}: ৳${Math.abs(net).toLocaleString('bn-BD')}`;
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(text);
          global.AppShell?.toast('আর্থিক সারসংক্ষেপ কপি হয়েছে (WhatsApp/SMS-এ পেস্ট করুন)', 'success');
        }
        const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
        global.open(waUrl, '_blank', 'noopener,noreferrer');
      });
    }

    renderCategoryChips();
    computeAndRender();
  }

  /* ========================================================================
     2. BANGLADESH BANK REAL AGRI LOANS, EMI CALC & CHECKLIST (loans.html)
     ======================================================================== */
  function initLoansPage() {
    const schemesWrap = document.getElementById('loanSchemesList');
    const checklistWrap = document.getElementById('loanChecklistWrap');
    const calcBtn = document.getElementById('calcLoanBtn');
    const amountInput = document.getElementById('loanAmount');
    const rateSelect = document.getElementById('loanRatePreset');
    const customRateWrap = document.getElementById('customRateWrap');
    const customRateInput = document.getElementById('loanCustomRate');
    const tenureSelect = document.getElementById('loanTenureMonths');
    const resultWrap = document.getElementById('loanCalcResult');

    const { el, clearNode } = global.Security;

    if (schemesWrap) {
      clearNode(schemesWrap);
      (global.AgriData.LOAN_SCHEMES || []).forEach(s => {
        schemesWrap.appendChild(el('div', { className: 'record-card' }, [
          el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;' }, [
            el('strong', { style: 'font-size:14px;color:var(--green-dark);', text: s.title }),
            el('span', { className: 'tag', text: s.rate })
          ]),
          el('p', { style: 'font-size:12.5px;margin-bottom:4px;' }, [el('strong', { text: 'আওতাভুক্ত ফসল: ' }), document.createTextNode(s.crops)]),
          el('p', { style: 'font-size:12px;color:var(--muted);' }, [el('strong', { text: 'ব্যাংক: ' }), document.createTextNode(s.banks)])
        ]));
      });
    }

    if (rateSelect && customRateWrap) {
      rateSelect.addEventListener('change', () => {
        customRateWrap.hidden = rateSelect.value !== 'custom';
      });
    }

    function calculateLoan() {
      if (!amountInput || !rateSelect || !tenureSelect || !resultWrap) return;
      const principal = Math.max(1000, Number(amountInput.value) || 50000);
      const rate = rateSelect.value === 'custom'
        ? Math.max(0, Number(customRateInput?.value) || 4)
        : Number(rateSelect.value);
      const months = Number(tenureSelect.value) || 12;

      const simpleInterest = Math.round((principal * rate * (months / 12)) / 100);
      const totalPayable = principal + simpleInterest;
      const monthlyInstallment = Math.round(totalPayable / months);

      clearNode(resultWrap);
      resultWrap.appendChild(el('div', { className: 'dosage-output', style: 'margin-top:0;' }, [
        el('div', { className: 'dosage-stat' }, [
          el('span', { text: `মোট সুদ (${rate.toLocaleString('bn-BD')}%)` }),
          el('strong', { text: `৳ ${simpleInterest.toLocaleString('bn-BD')}` })
        ]),
        el('div', { className: 'dosage-stat' }, [
          el('span', { text: 'মোট পরিশোধযোগ্য' }),
          el('strong', { text: `৳ ${totalPayable.toLocaleString('bn-BD')}` })
        ])
      ]));
      resultWrap.appendChild(el('div', { className: 'alert success', style: 'margin-top:10px;margin-bottom:0;' }, [
        el('i', { className: 'fa-solid fa-calculator', 'aria-hidden': 'true' }),
        el('div', { text: `মাসিক কিস্তি (${months.toLocaleString('bn-BD')} মাস): প্রায় ৳ ${monthlyInstallment.toLocaleString('bn-BD')} · অথবা ফসল কাটার পর এককালীন পরিশোধযোগ্য।` })
      ]));
      resultWrap.classList.add('show');
    }

    if (calcBtn) calcBtn.addEventListener('click', calculateLoan);
    calculateLoan();

    if (checklistWrap) {
      const savedChecks = global.Storage.getLoanChecklist();
      clearNode(checklistWrap);
      (global.AgriData.LOAN_DOCS || []).forEach(doc => {
        const cb = el('input', {
          type: 'checkbox',
          checked: savedChecks[doc.id] ? 'checked' : null
        });
        cb.checked = Boolean(savedChecks[doc.id]);
        cb.addEventListener('change', () => {
          global.Storage.setLoanChecklistItem(doc.id, cb.checked);
        });
        checklistWrap.appendChild(el('label', { className: 'checklist-item' }, [
          cb,
          el('span', { style: 'font-size:13px;font-weight:600;', text: doc.label })
        ]));
      });
    }
  }

  global.FinancePage = {
    initExpensesPage,
    initLoansPage
  };
})(window);

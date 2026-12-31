/* ========================================================================== 
  AgriCare — Farmer Marketplace + On-Demand Online DAM Price Explorer
   ========================================================================== */
(function (global) {
  'use strict';

  const QUICK_DISTRICTS = ['all', 'সিলেট', 'সুনামগঞ্জ', 'বগুড়া', 'ঢাকা', 'রংপুর', 'রাজশাহী', 'চট্টগ্রাম'];
  const CATEGORIES = ['সব পণ্য', 'চাল ও ধান', 'আলু ও পেঁয়াজ', 'সবজি', 'মসলা ও ডাল', 'তেল ও অন্যান্য'];

  let activeFilter = 'all';
  let uploadedCleanPhoto = '';
  let activeListings = [];
  let listingLoadError = '';
  let listingRefreshTimer = null;

  // Live Wholesale/Retail Price Engine State
  let livePriceResult = { items: [], sourceLabel: 'লোড হচ্ছে…', fetchedAt: Date.now(), isLive: false };
  let priceType = 'wholesale'; // wholesale | retail
  let selectedDivision = 'all';
  let selectedDistrict = 'all';
  let selectedCategory = 'সব পণ্য';
  let searchQuery = '';

  function populateDivisionAndDistrictSelects() {
    const divSel = document.getElementById('wholesaleDivisionSelect');
    const distSel = document.getElementById('wholesaleDistrictSelect');
    const map = global.AgriData?.BD_DIVISIONS_DISTRICTS || {};
    const { el, clearNode } = global.Security;

    if (divSel && !divSel.dataset.populated) {
      clearNode(divSel);
      divSel.appendChild(el('option', { value: 'all', text: 'সারা বাংলাদেশ (জাতীয়)' }));
      Object.keys(map).forEach(div => {
        divSel.appendChild(el('option', { value: div, text: `${div} বিভাগ` }));
      });
      divSel.dataset.populated = '1';
      divSel.addEventListener('change', () => {
        selectedDivision = divSel.value;
        populateDistrictOptions();
        syncTickerAndTable();
      });
    }

    function populateDistrictOptions() {
      if (!distSel) return;
      clearNode(distSel);
      distSel.appendChild(el('option', { value: 'all', text: selectedDivision === 'all' ? 'সব জেলা (জাতীয় গড়)' : `${selectedDivision} বিভাগের সব জেলা` }));
      const districts = selectedDivision === 'all'
        ? Object.values(map).flat()
        : (map[selectedDivision] || []);
      districts.forEach(d => {
        distSel.appendChild(el('option', { value: d, text: d }));
      });
      const profileDist = global.Storage.getProfile().district;
      if (selectedDivision !== 'all' && districts.includes(profileDist)) {
        selectedDistrict = profileDist;
        distSel.value = profileDist;
      } else if (!districts.includes(selectedDistrict)) {
        selectedDistrict = 'all';
        distSel.value = 'all';
      }
    }

    if (distSel && !distSel.dataset.populated) {
      populateDistrictOptions();
      distSel.dataset.populated = '1';
      distSel.addEventListener('change', () => {
        selectedDistrict = distSel.value;
        syncTickerAndTable();
      });
    }
  }

  function renderTableFilters() {
    const quickRow = document.getElementById('wholesaleQuickDistricts');
    const catRow = document.getElementById('wholesaleCategoryChips');
    const { el, clearNode } = global.Security;

    if (quickRow) {
      clearNode(quickRow);
      QUICK_DISTRICTS.forEach(d => {
        const active = (d === 'all' && selectedDistrict === 'all' && selectedDivision === 'all') || selectedDistrict === d;
        quickRow.appendChild(el('button', {
          type: 'button',
          className: `news-filter-pill${active ? ' active' : ''}`,
          text: d === 'all' ? 'সারা বাংলাদেশ' : d,
          onClick: () => {
            if (d === 'all') {
              selectedDivision = 'all';
              selectedDistrict = 'all';
            } else {
              selectedDivision = global.MarketPrices.findDivisionForDistrict(d);
              selectedDistrict = d;
            }
            const divSel = document.getElementById('wholesaleDivisionSelect');
            const distSel = document.getElementById('wholesaleDistrictSelect');
            if (divSel) {
              divSel.value = selectedDivision;
              divSel.dispatchEvent(new Event('change'));
            }
            if (distSel) distSel.value = selectedDistrict;
            syncTickerAndTable();
          }
        }));
      });
    }

    if (catRow) {
      clearNode(catRow);
      CATEGORIES.forEach(cat => {
        catRow.appendChild(el('button', {
          type: 'button',
          className: `news-filter-pill${selectedCategory === cat ? ' active' : ''}`,
          text: cat,
          onClick: () => {
            selectedCategory = cat;
            syncTickerAndTable();
          }
        }));
      });
    }
  }

  function renderWholesaleTable() {
    const tbody = document.getElementById('wholesaleTableBody');
    const sourceEl = document.getElementById('wholesaleSourceMeta');
    const statusBadge = document.getElementById('wholesaleLiveBadge');
    const speakBtn = document.getElementById('wholesaleSpeakBtn');
    if (!tbody) return;

    const { el, clearNode } = global.Security;
    if (statusBadge) {
      statusBadge.textContent = livePriceResult.isLive
        ? 'লাইভ DAM'
        : livePriceResult.items.length ? 'অফলাইন ক্যাশ' : 'উপলভ্য নয়';
      statusBadge.className = `tag${livePriceResult.isLive ? '' : ' warning'}`;
    }
    if (sourceEl) {
      const timeStr = new Date(livePriceResult.fetchedAt || Date.now()).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
      const hasWholesale = (livePriceResult.items || []).some(i => Number.isFinite(i.wMin) && Number.isFinite(i.wMax));
      const scopeHint = !hasWholesale && livePriceResult.items.length
        ? ' · DAM দৈনিক খুচরা দর প্রদর্শিত হচ্ছে (পাইকারি প্রতিবেদন জেলাভিত্তিক আপডেট হয়)'
        : '';
      sourceEl.textContent = `সূত্র: ${livePriceResult.sourceLabel} · আপডেট: ${timeStr}${scopeHint}`;
    }

    const marketLabel = selectedDistrict !== 'all'
      ? selectedDistrict
      : selectedDivision !== 'all'
        ? `${selectedDivision} বিভাগ`
        : 'সারা বাংলাদেশ';

    const filtered = (livePriceResult.items || []).filter(item => {
      const matchCat = selectedCategory === 'সব পণ্য' || item.category === selectedCategory;
      const matchSearch = !searchQuery || item.nameBn.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });

    clearNode(tbody);
    if (!filtered.length) {
      tbody.appendChild(el('tr', {}, [
        el('td', { colspan: '4', style: 'text-align:center;color:var(--muted);padding:14px;', text: 'কোনো পণ্যের তথ্য পাওয়া যায়নি।' })
      ]));
      return;
    }

    const spokenSummary = [];
    filtered.forEach(item => {
      let proj = global.MarketPrices.projectPriceForScope(item, selectedDivision, selectedDistrict, priceType);
      if (priceType === 'wholesale' && proj.min === null && Number.isFinite(item.rMin) && Number.isFinite(item.rMax)) {
        proj = {
          ...global.MarketPrices.projectPriceForScope(item, selectedDivision, selectedDistrict, 'retail'),
          label: `খুচরা: ৳ ${Math.round(item.rMin).toLocaleString('bn-BD')}–${Math.round(item.rMax).toLocaleString('bn-BD')} / ${item.unit}`
        };
      }
      const trendCls = item.trend === 'up' ? 'trend-up' : item.trend === 'down' ? 'trend-down' : 'trend-flat';
      const trendSymbol = item.trend === 'up' ? '↑ বাড়তি' : item.trend === 'down' ? '↓ কমতি' : '— স্থির';
      if (spokenSummary.length < 4) {
        spokenSummary.push(`${item.nameBn} ${proj.label}`);
      }

      tbody.appendChild(el('tr', {}, [
        el('td', {}, [
          el('strong', { style: 'display:block;font-size:12.5px;', text: item.nameBn }),
          el('small', { style: 'font-size:10.5px;color:var(--muted);', text: item.category })
        ]),
        el('td', { style: 'font-size:11.5px;', text: marketLabel }),
        el('td', { style: 'font-weight:700;color:var(--green-dark);', text: proj.label }),
        el('td', { className: trendCls, text: item.change && item.change !== '০.০০%' ? `${trendSymbol} (${item.change})` : trendSymbol })
      ]));
    });

    if (speakBtn) {
      speakBtn.onclick = () => {
        const modeWord = priceType === 'retail' ? 'খুচরা' : 'পাইকারি';
        global.VoiceModule?.speakBengali(`${marketLabel} অঞ্চলের আজকের ${modeWord} বাজারদর: ${spokenSummary.join(', ')}`);
      };
    }
  }

  function syncTickerAndTable() {
    renderTableFilters();
    const tablePanel = document.getElementById('wholesaleTablePanel');
    if (tablePanel && !tablePanel.hidden) {
      renderWholesaleTable();
    }
  }

  async function initLiveWholesaleSection({ forceRefresh = false } = {}) {
    populateDivisionAndDistrictSelects();
    try {
      livePriceResult = await global.MarketPrices.loadMarketPrices({ forceRefresh });
      if (livePriceResult.items.length && livePriceResult.items.every(item => !Number.isFinite(item.wMin) || !Number.isFinite(item.wMax))) {
        priceType = 'retail';
        document.querySelectorAll('[data-price-type]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.priceType === 'retail');
        });
      }
      const requestedPriceId = new URLSearchParams(global.location.search).get('price');
      if (requestedPriceId) {
        const requestedItem = livePriceResult.items.find(item => item.id === requestedPriceId);
        const searchInput = document.getElementById('wholesaleSearchInput');
        const panel = document.getElementById('wholesaleTablePanel');
        const expandBtn = document.getElementById('wholesaleExpandBtn');
        if (requestedItem && searchInput && panel) {
          selectedCategory = 'সব পণ্য';
          searchQuery = requestedItem.nameBn;
          searchInput.value = requestedItem.nameBn;
          panel.hidden = false;
          expandBtn?.setAttribute('aria-expanded', 'true');
          if (expandBtn) expandBtn.textContent = 'তালিকা লুকান';
        }
      }
    } catch (_) {
      livePriceResult = {
        items: [],
        sourceLabel: 'বাজারদর আনা যায়নি — আবার চেষ্টা করুন',
        fetchedAt: Date.now(),
        isLive: false
      };
    } finally {
      syncTickerAndTable();
      const tablePanel = document.getElementById('wholesaleTablePanel');
      if (tablePanel && tablePanel.hidden) {
        const sourceEl = document.getElementById('wholesaleSourceMeta');
        const badgeEl = document.getElementById('wholesaleLiveBadge');
        if (sourceEl && livePriceResult?.sourceLabel) {
          sourceEl.textContent = `সূত্র: ${livePriceResult.sourceLabel}`;
        }
        if (badgeEl) {
          badgeEl.textContent = livePriceResult.isLive ? 'লাইভ DAM' : livePriceResult.items.length ? 'অফলাইন ক্যাশ' : 'উপলভ্য নয়';
          badgeEl.className = `tag${livePriceResult.isLive ? '' : ' warning'}`;
        }
      }
    }
  }

  function wireWholesaleControls() {
    populateDivisionAndDistrictSelects();
    renderTableFilters();

    const toggleBtn = document.getElementById('wholesaleExpandBtn');
    const tablePanel = document.getElementById('wholesaleTablePanel');
    const refreshBtn = document.getElementById('wholesaleRefreshBtn');
    const searchInput = document.getElementById('wholesaleSearchInput');

    if (toggleBtn && tablePanel) {
      const setExpanded = async (expanded, forceRefresh = true) => {
        tablePanel.hidden = !expanded;
        const marketContent = document.querySelector('main.market-content');
        if (marketContent) marketContent.hidden = expanded;
        toggleBtn.setAttribute('aria-expanded', String(expanded));
        toggleBtn.textContent = expanded ? 'দর লুকান' : 'দৈনিক দর দেখুন';
        if (!expanded) return;

        populateDivisionAndDistrictSelects();
        renderTableFilters();

        const statusBadge = document.getElementById('wholesaleLiveBadge');
        const sourceMeta = document.getElementById('wholesaleSourceMeta');
        if (statusBadge) {
          statusBadge.textContent = 'অনলাইনে খোঁজা হচ্ছে';
          statusBadge.className = 'tag warning';
        }
        if (sourceMeta) sourceMeta.textContent = 'DAM-এর অনলাইন বাজারদর আনা হচ্ছে…';
        const tbody = document.getElementById('wholesaleTableBody');
        if (tbody) {
          const { el, clearNode } = global.Security;
          clearNode(tbody);
          tbody.appendChild(el('tr', {}, [
            el('td', { colspan: '4', style: 'text-align:center;color:var(--muted);padding:14px;', text: 'অনলাইন বাজারদর আনা হচ্ছে…' })
          ]));
        }
        try {
          await initLiveWholesaleSection({ forceRefresh });
        } catch (_) {
          if (sourceMeta) sourceMeta.textContent = 'বাজারদর লোড ব্যর্থ — "আপডেট" বোতামে চাপুন';
          if (statusBadge) {
            statusBadge.textContent = 'উপলভ্য নয়';
            statusBadge.className = 'tag warning';
          }
        }
      };

      toggleBtn.addEventListener('click', () => {
        const nextOpen = tablePanel.hidden;
        setExpanded(nextOpen, nextOpen);
      });

      if (new URLSearchParams(global.location.search).get('showPrices') === '1') {
        setExpanded(true, true);
      }
    }

    document.querySelectorAll('[data-price-type]').forEach(btn => {
      btn.addEventListener('click', () => {
        priceType = btn.dataset.priceType;
        document.querySelectorAll('[data-price-type]').forEach(b => b.classList.toggle('active', b === btn));
        syncTickerAndTable();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', global.Security.debounce(() => {
        searchQuery = searchInput.value.trim();
        global.AppShell?.rememberHomeMarketInterest(searchQuery);
        renderWholesaleTable();
      }, 180));
    }

    if (refreshBtn) {
      refreshBtn.addEventListener('click', async () => {
        if (!global.Security.rateLimit('dam_refresh', 1500)) return;
        refreshBtn.disabled = true;
        global.AppShell?.toast('কৃষি বিপণন অধিদপ্তর (DAM) থেকে লাইভ দর আনা হচ্ছে…');
        try {
          await initLiveWholesaleSection({ forceRefresh: true });
          global.AppShell?.toast(livePriceResult.items.length ? 'বাজারদর হালনাগাদ হয়েছে' : 'অনলাইন বাজারদর পাওয়া যায়নি', livePriceResult.items.length ? 'success' : 'error');
        } finally {
          refreshBtn.disabled = false;
        }
      });
    }
  }

  /* ========================================================================
     FARMER MARKETPLACE LISTINGS (Explore / Local / Sell / Buy / Mine)
     ======================================================================== */
  function getListings() {
    return activeListings;
  }

  function fromRemoteListing(row) {
    return {
      id: row.id,
      ownerId: row.seller_id,
      type: row.listing_type,
      crop: row.crop,
      title: row.title,
      price: Number(row.price),
      unit: row.unit,
      quantity: Number(row.quantity),
      location: row.location,
      phone: row.contact_phone,
      seller: row.seller_name,
      description: row.description || '',
      image: row.image_url || '',
      createdAt: new Date(row.created_at).getTime()
    };
  }

  async function loadMarketplaceListings({ silent = false } = {}) {
    const container = document.getElementById('marketListings');
    const countEl = document.getElementById('marketCount');
    try {
      await global.AgriAuth.ready;
      const rows = await global.AgriAuth.listMarketListings();
      activeListings = (Array.isArray(rows) ? rows : []).map(fromRemoteListing);
      listingLoadError = '';
      renderListings();
      startListingRefresh();
      return true;
    } catch (error) {
      const missingTable = error.status === 404 && /market_listings/i.test(error.message || '');
      listingLoadError = missingTable
        ? 'শেয়ার করা বাজার চালু করতে Supabase SQL Editor-এ supabase/schema.sql চালান।'
        : error.message || 'বাজারের বিজ্ঞাপন আনা যায়নি';
      if (container && !silent) {
        const { el, clearNode } = global.Security;
        clearNode(container);
        container.appendChild(el('div', { className: 'panel', style: 'grid-column:1/-1;text-align:center;padding:24px;' }, [
          el('i', { className: 'fa-solid fa-cloud-arrow-down', style: 'font-size:26px;color:var(--muted);margin-bottom:8px;display:block;' }),
          el('p', { className: 'muted', text: listingLoadError }),
          el('button', { type: 'button', className: 'secondary-btn', style: 'margin:10px auto 0;', text: 'আবার চেষ্টা করুন', onClick: () => loadMarketplaceListings() })
        ]));
      }
      if (countEl) countEl.textContent = 'সংযোগ পাওয়া যায়নি';
      if (missingTable && listingRefreshTimer) {
        clearInterval(listingRefreshTimer);
        listingRefreshTimer = null;
      }
      return false;
    }
  }

  function startListingRefresh() {
    if (listingRefreshTimer) return;
    listingRefreshTimer = setInterval(() => loadMarketplaceListings({ silent: true }), 30000);
  }

  function renderListings() {
    const container = document.getElementById('marketListings');
    const countEl = document.getElementById('marketCount');
    const searchInput = document.getElementById('marketSearch');
    if (!container) return;

    const ownerId = global.AgriAuth.getUser()?.id;
    const district = global.Storage.getProfile().district;
    const q = (searchInput?.value || '').trim().toLowerCase();

    const filtered = getListings().filter(item => {
      const matchType =
        activeFilter === 'all' ||
        (activeFilter === 'mine'
          ? Boolean(ownerId) && item.ownerId === ownerId
          : activeFilter === 'local'
            ? item.location === district
            : item.type === activeFilter);
      const text = [item.title, item.crop, item.location, item.seller, item.description].join(' ').toLowerCase();
      return matchType && (!q || text.includes(q));
    }).sort((a, b) => b.createdAt - a.createdAt);

    if (countEl) countEl.textContent = `${filtered.length.toLocaleString('bn-BD')}টি বিজ্ঞাপন`;

    const { el, clearNode, sanitizeUrl, sanitizeTel } = global.Security;
    clearNode(container);

    if (!filtered.length) {
      container.appendChild(el('div', { className: 'panel', style: 'grid-column:1/-1;text-align:center;padding:28px;' }, [
        el('i', { className: 'fa-solid fa-magnifying-glass', style: 'font-size:28px;color:var(--muted);margin-bottom:8px;display:block;' }),
        el('p', { className: 'muted', text: listingLoadError || (activeFilter === 'mine' ? 'আপনার কোনো সক্রিয় বিজ্ঞাপন নেই।' : 'এখনো কোনো বিজ্ঞাপন নেই। প্রথম বিজ্ঞাপনটি প্রকাশ করুন।') })
      ]));
      return;
    }

    filtered.forEach(item => {
      const isMine = item.ownerId === ownerId;
      const isBuy = item.type === 'buy';
      const validImg = sanitizeUrl(item.image, { allowDataImage: true });
      const dateStr = new Date(item.createdAt).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
      const priceStr = Number(item.price) === 0
        ? 'আলোচনা সাপেক্ষে'
        : `৳ ${Number(item.price).toLocaleString('bn-BD')} / ${item.unit}`;

      const photoBox = el('div', {
        className: 'market-photo',
        role: 'button',
        tabindex: '0',
        onClick: () => openListingDetail(item.id),
        onKeydown: e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openListingDetail(item.id);
          }
        }
      }, [
        el('div', { className: 'market-placeholder' }, [
          el('i', { className: 'fa-solid fa-seedling', 'aria-hidden': 'true' }),
          el('span', { text: item.crop })
        ]),
        validImg ? el('img', {
          src: validImg,
          alt: item.crop,
          loading: 'lazy',
          onError: e => e.currentTarget.remove()
        }) : null,
        el('span', {
          className: `market-kind${isBuy ? ' buy' : ''}`,
          text: isBuy ? 'কিনতে চাই' : 'বিক্রি'
        })
      ]);

      const safePhone = sanitizeTel(item.phone);
      const contactBtn = isMine
        ? el('span', { className: 'market-contact', text: 'আপনার বিজ্ঞাপন' })
        : safePhone
          ? el('a', { className: 'market-contact', href: `tel:${safePhone}` }, [
            el('i', { className: 'fa-solid fa-phone', 'aria-hidden': 'true' }),
            ' কল করুন'
          ])
          : el('button', {
            type: 'button',
            className: 'market-contact',
            onClick: () => openListingDetail(item.id)
          }, [
            el('i', { className: 'fa-solid fa-eye', 'aria-hidden': 'true' }),
            ' বিস্তারিত'
          ]);

      const deleteBtn = isMine
        ? el('button', {
          type: 'button',
          className: 'market-delete',
          'aria-label': 'মুছুন',
          onClick: () => {
            if (!confirm('এই বিজ্ঞাপনটি সবার বাজার থেকে মুছে ফেলবেন?')) return;
            global.AgriAuth.deleteMarketListing(item.id)
              .then(() => loadMarketplaceListings())
              .then(() => global.AppShell?.toast('বিজ্ঞাপন মুছে ফেলা হয়েছে', 'success'))
              .catch(error => global.AppShell?.toast(error.message || 'বিজ্ঞাপন মুছতে পারেনি', 'error'));
          }
        }, [el('i', { className: 'fa-solid fa-trash', 'aria-hidden': 'true' })])
        : null;
      const interestBtn = !isMine
        ? el('button', {
          type: 'button',
          className: 'market-interest-btn',
          onClick: event => recordListingInterest(item.id, event.currentTarget)
        }, [el('i', { className: 'fa-regular fa-heart', 'aria-hidden': 'true' }), ' আগ্রহী'])
        : null;

      container.appendChild(el('article', { className: 'market-card' }, [
        photoBox,
        el('div', { className: 'market-card-body' }, [
          el('p', { className: 'market-card-price', text: priceStr }),
          el('h4', {
            className: 'market-card-title',
            text: item.title,
            onClick: () => openListingDetail(item.id)
          }),
          el('div', { className: 'market-card-meta' }, [
            el('span', {}, [el('i', { className: 'fa-solid fa-box', 'aria-hidden': 'true' }), `${Number(item.quantity).toLocaleString('bn-BD')} ${item.unit}`]),
            el('span', {}, [el('i', { className: 'fa-solid fa-location-dot', 'aria-hidden': 'true' }), `${item.location} · ${dateStr}`]),
            el('span', {}, [el('i', { className: 'fa-solid fa-user', 'aria-hidden': 'true' }), item.seller])
          ]),
          el('div', { className: 'market-card-actions' }, [contactBtn, interestBtn, deleteBtn])
        ])
      ]));
    });
  }

  function openListingDetail(id) {
    global.location.href = `market-listing.html?id=${encodeURIComponent(id)}`;
  }

  async function recordListingInterest(id, button) {
    if (button) button.disabled = true;
    try {
      const recorded = await global.AgriAuth.recordMarketListingInterest(id);
      global.AppShell?.toast(recorded ? 'আপনার আগ্রহ বিজ্ঞাপনদাতাকে জানানো হয়েছে' : 'আপনি আগে থেকেই এই বিজ্ঞাপনে আগ্রহ জানিয়েছেন', recorded ? 'success' : '');
    } catch (error) {
      global.AppShell?.toast(error.message || 'আগ্রহ জানানো যায়নি', 'error');
    } finally {
      if (button) button.disabled = false;
    }
  }

  async function initMarketListingPage() {
    const container = document.getElementById('marketListingDetail');
    if (!container) return;

    const id = new URLSearchParams(global.location.search).get('id');
    let listing;
    try {
      await global.AgriAuth.ready;
      const row = await global.AgriAuth.getMarketListing(id);
      listing = row ? fromRemoteListing(row) : null;
    } catch (error) {
      listingLoadError = error.message || 'বিজ্ঞাপন লোড করা যায়নি';
    }
    const { el, clearNode, sanitizeUrl, sanitizeTel } = global.Security;
    clearNode(container);

    if (!listing) {
      container.appendChild(el('section', { className: 'panel market-detail-not-found' }, [
        el('i', { className: 'fa-solid fa-circle-exclamation', 'aria-hidden': 'true' }),
        el('h2', { text: 'বিজ্ঞাপনটি পাওয়া যায়নি' }),
        el('p', { className: 'muted', text: listingLoadError || 'বিজ্ঞাপনটি সরানো হয়েছে অথবা লিংকটি সঠিক নয়।' }),
        el('a', { className: 'primary-btn', href: 'market.html', text: 'বাজারে ফিরে যান' })
      ]));
      return;
    }

    const validImg = sanitizeUrl(listing.image, { allowDataImage: true });
    const safePhone = sanitizeTel(listing.phone);
    const isBuy = listing.type === 'buy';
    const priceText = Number(listing.price) === 0
      ? 'দাম আলোচনা সাপেক্ষে'
      : `৳ ${Number(listing.price).toLocaleString('bn-BD')} / ${listing.unit}`;
    const createdText = new Date(listing.createdAt).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${listing.location}, Bangladesh`)}`;
    const saved = global.Storage.getMarketIdSet('saved').includes(listing.id);
    const alertActive = global.Storage.getMarketIdSet('alerts').includes(listing.id);
    const isMine = listing.ownerId === global.AgriAuth.getUser()?.id;

    const media = el('div', { className: 'market-detail-media' }, [
      el('div', { className: 'market-placeholder' }, [
        el('i', { className: 'fa-solid fa-seedling', 'aria-hidden': 'true' }),
        el('span', { text: listing.crop })
      ]),
      validImg ? el('img', { src: validImg, alt: listing.crop, onError: e => e.currentTarget.remove() }) : null,
      el('span', { className: `market-kind${isBuy ? ' buy' : ''}`, text: isBuy ? 'কিনতে চাই' : 'বিক্রির জন্য' })
    ]);

    const details = el('section', { className: 'market-detail-panel panel' }, [
      el('span', { className: `market-kind-label${isBuy ? ' buy' : ''}`, text: isBuy ? 'কিনতে চাই' : 'বিক্রি · কৃষি বাজার' }),
      el('p', { className: 'market-detail-price', text: priceText }),
      el('h2', { className: 'market-detail-title', text: listing.title }),
      el('p', { className: 'market-detail-description', text: listing.description || 'অতিরিক্ত বিবরণ দেওয়া হয়নি।' }),
      el('div', { className: 'market-detail-facts' }, [
        el('div', {}, [el('i', { className: 'fa-solid fa-box', 'aria-hidden': 'true' }), el('span', { text: 'পরিমাণ' }), el('strong', { text: `${Number(listing.quantity).toLocaleString('bn-BD')} ${listing.unit}` })]),
        el('div', {}, [el('i', { className: 'fa-solid fa-seedling', 'aria-hidden': 'true' }), el('span', { text: 'পণ্য' }), el('strong', { text: listing.crop })]),
        el('div', {}, [el('i', { className: 'fa-regular fa-calendar', 'aria-hidden': 'true' }), el('span', { text: 'প্রকাশিত' }), el('strong', { text: createdText })])
      ]),
      el('div', { className: 'market-seller-card' }, [
        el('span', { className: 'market-seller-avatar' }, [el('i', { className: 'fa-solid fa-user', 'aria-hidden': 'true' })]),
        el('div', {}, [el('span', { className: 'muted', text: 'বিক্রেতা' }), el('strong', { text: listing.seller || 'কৃষক' })])
      ]),
      el('section', { className: 'market-location-card' }, [
        el('div', { className: 'market-location-icon' }, [el('i', { className: 'fa-solid fa-location-dot', 'aria-hidden': 'true' })]),
        el('div', { className: 'market-location-copy' }, [
          el('h3', { text: 'বিক্রেতার এলাকা' }),
          el('p', { text: `${listing.location}, বাংলাদেশ` }),
          el('small', { text: 'বিজ্ঞাপনে শুধু জেলার তথ্য দেওয়া হয়েছে; সুনির্দিষ্ট ঠিকানা দেখানো হচ্ছে না।' }),
          el('a', { href: mapUrl, target: '_blank', rel: 'noopener noreferrer', className: 'market-map-link' }, [el('i', { className: 'fa-solid fa-map', 'aria-hidden': 'true' }), ' মানচিত্রে এলাকা দেখুন'])
        ])
      ])
    ]);

    const contactActions = el('div', { className: 'market-detail-contact' }, safePhone
      ? [
        el('a', { className: 'primary-btn', href: `tel:${safePhone}` }, [el('i', { className: 'fa-solid fa-phone', 'aria-hidden': 'true' }), ' কল করুন']),
        el('a', {
          className: 'secondary-btn',
          href: `https://wa.me/${safePhone.replace(/\D/g, '').replace(/^0/, '88')}?text=${encodeURIComponent(listing.title)}`,
          target: '_blank',
          rel: 'noopener noreferrer'
        }, [el('i', { className: 'fa-brands fa-whatsapp', 'aria-hidden': 'true' }), ' WhatsApp'])
      ]
      : [el('p', { className: 'market-contact-note', text: 'বিজ্ঞাপনদাতা যোগাযোগের নম্বর দেননি।' })]);

    const actions = el('div', { className: 'market-detail-actions' }, [
      !isMine ? el('button', { type: 'button', className: 'secondary-btn market-interest-action', onClick: event => recordListingInterest(listing.id, event.currentTarget) }, [el('i', { className: 'fa-regular fa-heart', 'aria-hidden': 'true' }), ' আগ্রহী']) : null,
      el('button', { type: 'button', className: 'secondary-btn', onClick: () => {
        const result = global.Storage.toggleMarketId('saved', listing.id);
        global.AppShell?.toast(result.active ? 'সংরক্ষণ করা হয়েছে' : 'সরিয়ে ফেলা হয়েছে', 'success');
        initMarketListingPage();
      } }, [el('i', { className: 'fa-solid fa-bookmark', 'aria-hidden': 'true' }), saved ? ' সংরক্ষিত' : ' সেভ করুন']),
      el('button', { type: 'button', className: 'secondary-btn', onClick: () => {
        const result = global.Storage.toggleMarketId('alerts', listing.id);
        global.AppShell?.toast(result.active ? 'অ্যালার্ট চালু হয়েছে' : 'অ্যালার্ট বন্ধ হয়েছে', 'success');
        initMarketListingPage();
      } }, [el('i', { className: 'fa-solid fa-bell', 'aria-hidden': 'true' }), alertActive ? ' অ্যালার্ট চালু' : ' দর অ্যালার্ট']),
      el('button', { type: 'button', className: 'secondary-btn', onClick: async () => {
        try {
          await navigator.clipboard.writeText(global.location.href);
          global.AppShell?.toast('লিংক কপি হয়েছে', 'success');
        } catch {
          global.AppShell?.toast('এই ব্রাউজারে লিংক কপি করা যায়নি', 'error');
        }
      } }, [el('i', { className: 'fa-solid fa-share-nodes', 'aria-hidden': 'true' }), ' শেয়ার'])
    ]);

    container.appendChild(el('article', { className: 'market-detail-layout' }, [media, el('div', { className: 'market-detail-content' }, [details, contactActions, actions])]));
  }

  function initMarketPage() {
    wireWholesaleControls();

    const filterBtns = document.querySelectorAll('[data-market-filter]');
    const moreMenu = document.getElementById('marketMoreMenu');
    const moreBtn = document.getElementById('marketMoreBtn');
    const searchBtn = document.getElementById('marketSearchToggle');
    const searchWrap = document.getElementById('marketSearchWrap');
    const searchInput = document.getElementById('marketSearch');

    filterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.marketFilter;
        filterBtns.forEach(b => b.classList.toggle('active', b === btn));
        renderListings();
      });
    });

    if (moreBtn && moreMenu) {
      moreBtn.addEventListener('click', () => { moreMenu.hidden = !moreMenu.hidden; });
    }
    if (searchBtn && searchWrap) {
      searchBtn.addEventListener('click', () => {
        searchWrap.hidden = !searchWrap.hidden;
        if (!searchWrap.hidden) searchInput?.focus();
      });
    }
    if (searchInput) {
      searchInput.addEventListener('input', global.Security.debounce(() => {
        global.AppShell?.rememberHomeMarketInterest(searchInput.value);
        renderListings();
      }, 200));
    }

    const openCreateBtn = document.getElementById('openCreateListingBtn');
    const createModal = document.getElementById('marketCreateModal');
    const closeCreateBtn = document.getElementById('closeCreateModalBtn');
    const photoInput = document.getElementById('listingPhoto');
    const photoPreview = document.getElementById('marketPhotoPreview');
    const listingForm = document.getElementById('marketListingForm');

    if (openCreateBtn && createModal) {
      const distSel = document.getElementById('listingDistrict');
      if (distSel && global.AgriData?.populateDistrictSelect) {
        global.AgriData.populateDistrictSelect(distSel, { includeEmpty: true, emptyLabel: 'জেলা নির্বাচন করুন', emptyDisabled: true });
      }
      openCreateBtn.addEventListener('click', () => {
        const profile = global.Storage.getProfile();
        if (distSel && profile.district) distSel.value = profile.district;
        const sellerInput = document.getElementById('listingSellerName');
        if (sellerInput && profile.name && !sellerInput.value.trim()) sellerInput.value = profile.name;
        const phoneInput = document.getElementById('listingPhone');
        if (phoneInput && profile.phone && !phoneInput.value.trim()) phoneInput.value = profile.phone;
        createModal.hidden = false;
      });
    }
    if (closeCreateBtn && createModal) closeCreateBtn.addEventListener('click', () => { createModal.hidden = true; });
    if (photoInput) {
      let bypassNativePhotoPicker = false;
      photoInput.addEventListener('click', async e => {
        if (bypassNativePhotoPicker) {
          bypassNativePhotoPicker = false;
          return;
        }
        if (global.NativeBridge?.isNative?.() && global.NativeBridge?.getPlugin?.('Camera')) {
          e.preventDefault();
          try {
            const file = await global.NativeBridge.pickPhoto('gallery');
            if (!file) return;
            const clean = await global.Security.stripExifAndCompress(file, 800, 600, 0.78);
            uploadedCleanPhoto = clean.dataUrl;
            if (photoPreview) {
              photoPreview.src = uploadedCleanPhoto;
              photoPreview.hidden = false;
            }
            global.AppShell?.toast('ছবি যাচাই ও EXIF/GPS মুছে ফেলা হয়েছে', 'success');
          } catch (err) {
            if (!/cancel|dismiss|back|abort/i.test(`${err?.message || ''} ${err?.code || ''}`)) {
              bypassNativePhotoPicker = true;
              photoInput.click();
            }
          }
        }
      });
      photoInput.addEventListener('change', async e => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const clean = await global.Security.stripExifAndCompress(file, 800, 600, 0.78);
          uploadedCleanPhoto = clean.dataUrl;
          if (photoPreview) {
            photoPreview.src = uploadedCleanPhoto;
            photoPreview.hidden = false;
          }
          global.AppShell?.toast('ছবি যাচাই ও EXIF/GPS মুছে ফেলা হয়েছে', 'success');
        } catch (err) {
          photoInput.value = '';
          uploadedCleanPhoto = '';
          global.AppShell?.toast(err.message || 'ছবি গ্রহণযোগ্য নয়', 'error');
        }
      });
    }

    if (listingForm) {
      listingForm.addEventListener('submit', async e => {
        e.preventDefault();
        if (!global.Security.rateLimit('create_listing', 800)) return;
        const phone = document.getElementById('listingPhone').value.trim();
        if (!global.Security.sanitizeTel(phone)) {
          global.AppShell?.toast('সঠিক ১১ সংখ্যার মোবাইল নম্বর লিখুন', 'error');
          return;
        }
        if (!document.getElementById('listingContactConsent')?.checked) {
          global.AppShell?.toast('নম্বর শেয়ারের সম্মতি দিন অথবা বিজ্ঞাপন প্রকাশ বাতিল করুন', 'error');
          return;
        }
        const submitBtn = listingForm.querySelector('[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        try {
          const entry = {
            type: document.getElementById('listingType').value,
            crop: document.getElementById('listingCrop').value,
            title: document.getElementById('listingTitle').value.trim(),
            price: Number(document.getElementById('listingPrice').value) || 0,
            unit: document.getElementById('listingUnit').value,
            quantity: Number(document.getElementById('listingQuantity').value) || 1,
            location: document.getElementById('listingDistrict').value,
            phone,
            seller: document.getElementById('listingSellerName')?.value.trim() || global.Storage.getProfile().name || 'কৃষক',
            description: document.getElementById('listingDescription').value.trim()
          };
          const createdRow = await global.AgriAuth.createMarketListing(entry);
          if (!createdRow) throw new Error('বিজ্ঞাপন সংরক্ষণের উত্তর পাওয়া যায়নি');
          let photoWarning = '';
          if (uploadedCleanPhoto) {
            try {
              const imageUrl = await global.AgriAuth.uploadMarketPhoto(uploadedCleanPhoto, createdRow.id);
              await global.AgriAuth.updateMarketListingImage(createdRow.id, imageUrl);
            } catch (imageError) {
              photoWarning = imageError.message || 'ছবি আপলোড হয়নি; বিজ্ঞাপনটি ছবি ছাড়া প্রকাশিত হয়েছে';
            }
          }
          listingForm.reset();
          uploadedCleanPhoto = '';
          if (photoPreview) {
            photoPreview.removeAttribute('src');
            photoPreview.hidden = true;
          }
          createModal.hidden = true;
          await loadMarketplaceListings();
          global.AppShell?.toast(photoWarning || 'বিজ্ঞাপনটি সবার বাজারে প্রকাশিত হয়েছে', photoWarning ? 'error' : 'success');
        } catch (error) {
          global.AppShell?.toast(error.message || 'বিজ্ঞাপন প্রকাশ করা যায়নি', 'error');
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }

    loadMarketplaceListings();
  }

  global.MarketPage = { initMarketPage, initMarketListingPage };
})(window);

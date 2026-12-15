/* ==========================================================================
   AgriCare — Farmer Marketplace (Overflow-Safe Wholesale Ticker + Expandable Table)
   ========================================================================== */
(function (global) {
  'use strict';

  const DEMO_MARKET_LISTINGS = [
    {
      id: 'demo-rice',
      type: 'sell',
      crop: 'ধান',
      title: 'তাজা আমন ধান বিক্রি হবে',
      price: 1350,
      unit: 'মণ',
      quantity: 30,
      location: 'সিলেট',
      seller: 'রহিম উদ্দিন',
      phone: '',
      description: 'সদ্য কাটা, পরিষ্কার ও শুকনো ধান।',
      image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=700&q=80',
      createdAt: Date.now() - 3600000,
      demo: true
    },
    {
      id: 'demo-tomato',
      type: 'sell',
      crop: 'টমেটো',
      title: 'খেতের টাটকা দেশি টমেটো',
      price: 45,
      unit: 'কেজি',
      quantity: 80,
      location: 'রাজশাহী',
      seller: 'মর্জিনা বেগম',
      phone: '',
      description: 'আজ সকালে সংগ্রহ করা হয়েছে। পাইকারি নিলে দাম আলোচনা করা যাবে।',
      image: 'https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=700&q=80',
      createdAt: Date.now() - 7200000,
      demo: true
    },
    {
      id: 'demo-potato',
      type: 'buy',
      crop: 'আলু',
      title: 'বীজ আলু কিনতে চাই',
      price: 38,
      unit: 'কেজি',
      quantity: 100,
      location: 'রংপুর',
      seller: 'করিম মিয়া',
      phone: '',
      description: 'ভালো মানের রোগমুক্ত বীজ আলু প্রয়োজন।',
      image: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=700&q=80',
      createdAt: Date.now() - 10800000,
      demo: true
    },
    {
      id: 'demo-corn',
      type: 'sell',
      crop: 'ভুট্টা',
      title: 'তাজা ভুট্টা সরাসরি খামার থেকে',
      price: 28,
      unit: 'কেজি',
      quantity: 150,
      location: 'কুড়িগ্রাম',
      seller: 'জাহিদুল ইসলাম',
      phone: '',
      description: 'নতুন মৌসুমের ভুট্টা, বাল্ক অর্ডার নেওয়া হয়।',
      image: 'https://images.unsplash.com/photo-1551754655-cd27e38d2076?auto=format&fit=crop&w=700&q=80',
      createdAt: Date.now() - 14400000,
      demo: true
    }
  ];

  let activeFilter = 'all';
  let activeWholesaleDistrict = 'all';
  let uploadedCleanPhoto = '';
  let marqueeTimer = null;
  let marqueePaused = false;

  function renderWholesaleTicker() {
    const track = document.getElementById('marketTickerTrack');
    const toggleBtn = document.getElementById('wholesaleExpandBtn');
    const tablePanel = document.getElementById('wholesaleTablePanel');
    const prevBtn = document.getElementById('tickerPrevBtn');
    const nextBtn = document.getElementById('tickerNextBtn');
    if (!track) return;

    const rates = global.AgriData?.WHOLESALE_RATES || [];
    const { el, clearNode } = global.Security;
    clearNode(track);

    rates.forEach(r => {
      const trendIcon = r.trend === 'up' ? '↑' : r.trend === 'down' ? '↓' : '•';
      track.appendChild(el('span', { className: 'wholesale-pill' }, [
        el('strong', { style: 'color:#fde047;', text: r.district }),
        el('span', { text: `${r.crop}:` }),
        el('strong', { text: r.price }),
        el('span', { style: 'opacity:0.9;', text: trendIcon })
      ]));
    });

    // Gentle auto-scroll marquee that pauses immediately on hover/touch
    const pauseMarquee = () => { marqueePaused = true; };
    const resumeMarquee = () => { marqueePaused = false; };
    track.addEventListener('mouseenter', pauseMarquee);
    track.addEventListener('mouseleave', resumeMarquee);
    track.addEventListener('touchstart', pauseMarquee, { passive: true });
    track.addEventListener('touchend', () => setTimeout(resumeMarquee, 2500), { passive: true });

    if (marqueeTimer) clearInterval(marqueeTimer);
    marqueeTimer = setInterval(() => {
      if (marqueePaused || !document.body.contains(track)) return;
      if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 4) {
        track.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        track.scrollBy({ left: 1, behavior: 'auto' });
      }
    }, 35);

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        pauseMarquee();
        track.scrollBy({ left: -180, behavior: 'smooth' });
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        pauseMarquee();
        track.scrollBy({ left: 180, behavior: 'smooth' });
      });
    }

    if (toggleBtn && tablePanel) {
      toggleBtn.addEventListener('click', () => {
        const nextOpen = tablePanel.hidden;
        tablePanel.hidden = !nextOpen;
        toggleBtn.setAttribute('aria-expanded', String(nextOpen));
        toggleBtn.textContent = nextOpen ? 'তালিকা লুকান' : 'সব দর দেখুন';
        if (nextOpen) renderWholesaleTable();
      });
    }
  }

  function renderWholesaleTable() {
    const filterRow = document.getElementById('wholesaleDistrictFilters');
    const tbody = document.getElementById('wholesaleTableBody');
    if (!tbody || !filterRow) return;

    const rates = global.AgriData?.WHOLESALE_RATES || [];
    const districts = ['all', 'সিলেট', 'বগুড়া', 'ঢাকা', 'রংপুর', 'রাজশাহী'];
    const { el, clearNode } = global.Security;

    clearNode(filterRow);
    districts.forEach(d => {
      filterRow.appendChild(el('button', {
        type: 'button',
        className: `news-filter-pill${activeWholesaleDistrict === d ? ' active' : ''}`,
        text: d === 'all' ? 'সব বাজার' : d,
        onClick: () => {
          activeWholesaleDistrict = d;
          renderWholesaleTable();
        }
      }));
    });

    clearNode(tbody);
    const filtered = rates.filter(r => activeWholesaleDistrict === 'all' || r.district === activeWholesaleDistrict);
    filtered.forEach(r => {
      const trendCls = r.trend === 'up' ? 'trend-up' : r.trend === 'down' ? 'trend-down' : 'trend-flat';
      tbody.appendChild(el('tr', {}, [
        el('td', { style: 'font-weight:700;', text: r.crop }),
        el('td', { text: r.market }),
        el('td', { style: 'font-weight:700;color:var(--green-dark);', text: r.price }),
        el('td', { className: trendCls, text: r.trendLabel })
      ]));
    });
  }

  function getListings() {
    return global.Storage.getMarketListings(DEMO_MARKET_LISTINGS);
  }

  function renderListings() {
    const container = document.getElementById('marketListings');
    const countEl = document.getElementById('marketCount');
    const searchInput = document.getElementById('marketSearch');
    if (!container) return;

    const ownerId = global.Storage.getMarketOwnerId();
    const district = global.Storage.getProfile().district || 'সিলেট';
    const q = (searchInput?.value || '').trim().toLowerCase();

    const filtered = getListings().filter(item => {
      const matchType =
        activeFilter === 'all' ||
        (activeFilter === 'mine'
          ? item.ownerId === ownerId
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
        el('p', { className: 'muted', text: 'এই বিভাগে কোনো বিজ্ঞাপন পাওয়া যায়নি। নতুন বিজ্ঞাপন যোগ করুন।' })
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
        onClick: () => openListingDetail(item.id)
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
          text: `${isBuy ? 'কিনতে চাই' : 'বিক্রি'}${item.demo ? ' · ডেমো' : ''}`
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
            if (!confirm('এই বিজ্ঞাপনটি মুছে ফেলবেন?')) return;
            const updated = getListings().filter(l => !(l.id === item.id && l.ownerId === ownerId));
            global.Storage.saveMarketListings(updated);
            renderListings();
            global.AppShell?.toast('বিজ্ঞাপন মুছে ফেলা হয়েছে', 'success');
          }
        }, [el('i', { className: 'fa-solid fa-trash', 'aria-hidden': 'true' })])
        : null;

      const card = el('article', { className: 'market-card' }, [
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
          el('div', { className: 'market-card-actions' }, [contactBtn, deleteBtn])
        ])
      ]);

      container.appendChild(card);
    });
  }

  function openListingDetail(id) {
    const listing = getListings().find(l => l.id === id);
    if (!listing) return;

    const modal = document.getElementById('marketDetailModal');
    const body = document.getElementById('marketDetailBody');
    if (!modal || !body) return;

    const { el, clearNode, sanitizeUrl, sanitizeTel } = global.Security;
    clearNode(body);

    const validImg = sanitizeUrl(listing.image, { allowDataImage: true });
    const isBuy = listing.type === 'buy';
    const savedSet = global.Storage.getMarketIdSet('saved');
    const alertSet = global.Storage.getMarketIdSet('alerts');
    const isSaved = savedSet.includes(listing.id);
    const isAlert = alertSet.includes(listing.id);
    const safePhone = sanitizeTel(listing.phone);

    const media = el('div', { className: 'market-photo', style: 'height:200px;border-radius:14px;margin-bottom:12px;' }, [
      el('div', { className: 'market-placeholder' }, [
        el('i', { className: 'fa-solid fa-seedling', 'aria-hidden': 'true' }),
        el('span', { text: listing.crop })
      ]),
      validImg ? el('img', { src: validImg, alt: listing.crop, onError: e => e.currentTarget.remove() }) : null,
      el('span', { className: `market-kind${isBuy ? ' buy' : ''}`, text: isBuy ? 'কিনতে চাই' : 'বিক্রির জন্য' })
    ]);

    const msgInput = el('input', {
      type: 'text',
      placeholder: 'বিক্রেতাকে বার্তা লিখুন (যেমন: দাম কত?)',
      style: 'flex:1;border:1.5px solid #e2e8f0;border-radius:10px;padding:9px 12px;font-size:13px;background:#f8fafc;'
    });

    const msgForm = el('form', {
      style: 'display:flex;gap:8px;margin:10px 0;',
      onSubmit: e => {
        e.preventDefault();
        if (!safePhone) {
          global.AppShell?.toast('এটি নমুনা বিজ্ঞাপন — নিজস্ব বিজ্ঞাপনে WhatsApp নম্বর যুক্ত থাকবে', 'error');
          return;
        }
        let num = safePhone.replace(/\D/g, '');
        if (num.startsWith('0')) num = `88${num}`;
        const url = `https://wa.me/${num}?text=${encodeURIComponent(msgInput.value.trim() || listing.title)}`;
        global.open(url, '_blank', 'noopener,noreferrer');
      }
    }, [
      msgInput,
      el('button', { type: 'submit', className: 'secondary-btn', text: 'WhatsApp' })
    ]);

    const actions = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;' }, [
      el('button', {
        type: 'button',
        className: 'secondary-btn',
        onClick: () => {
          const res = global.Storage.toggleMarketId('saved', listing.id);
          global.AppShell?.toast(res.active ? 'সংরক্ষণ করা হয়েছে' : 'সরিয়ে ফেলা হয়েছে', 'success');
          openListingDetail(listing.id);
        }
      }, [el('i', { className: 'fa-solid fa-bookmark', 'aria-hidden': 'true' }), isSaved ? ' সংরক্ষিত' : ' সেভ করুন']),
      el('button', {
        type: 'button',
        className: 'secondary-btn',
        onClick: () => {
          const res = global.Storage.toggleMarketId('alerts', listing.id);
          global.AppShell?.toast(res.active ? 'অ্যালার্ট চালু হয়েছে' : 'অ্যালার্ট বন্ধ হয়েছে', 'success');
          openListingDetail(listing.id);
        }
      }, [el('i', { className: 'fa-solid fa-bell', 'aria-hidden': 'true' }), isAlert ? ' অ্যালার্ট চালু' : ' দর অ্যালার্ট']),
      el('button', {
        type: 'button',
        className: 'secondary-btn',
        onClick: async () => {
          const txt = `${listing.title} — ৳${listing.price}/${listing.unit} (${listing.location})`;
          if (navigator.clipboard) {
            await navigator.clipboard.writeText(txt);
            global.AppShell?.toast('তথ্য কপি হয়েছে', 'success');
          }
        }
      }, [el('i', { className: 'fa-solid fa-share-nodes', 'aria-hidden': 'true' }), ' শেয়ার'])
    ]);

    body.appendChild(media);
    body.appendChild(el('div', { style: 'font-size:20px;font-weight:800;color:var(--green-dark);', text: Number(listing.price) === 0 ? 'দাম আলোচনা সাপেক্ষে' : `৳ ${Number(listing.price).toLocaleString('bn-BD')} / ${listing.unit}` }));
    body.appendChild(el('h3', { style: 'font-size:16px;margin:4px 0 8px;', text: listing.title }));
    body.appendChild(el('p', { style: 'font-size:12.5px;color:var(--muted);margin-bottom:8px;', text: `বিক্রেতা: ${listing.seller} · এলাকা: ${listing.location} · পরিমাণ: ${Number(listing.quantity).toLocaleString('bn-BD')} ${listing.unit}` }));
    body.appendChild(el('p', { style: 'font-size:13px;line-height:1.55;margin-bottom:8px;', text: listing.description || 'অতিরিক্ত বিবরণ নেই।' }));
    body.appendChild(msgForm);
    body.appendChild(actions);

    modal.hidden = false;
  }

  function initMarketPage() {
    renderWholesaleTicker();
    renderListings();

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
      moreBtn.addEventListener('click', () => {
        moreMenu.hidden = !moreMenu.hidden;
      });
    }

    if (searchBtn && searchWrap) {
      searchBtn.addEventListener('click', () => {
        searchWrap.hidden = !searchWrap.hidden;
        if (!searchWrap.hidden) searchInput?.focus();
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', global.Security.debounce(renderListings, 200));
    }

    const openCreateBtn = document.getElementById('openCreateListingBtn');
    const createModal = document.getElementById('marketCreateModal');
    const closeCreateBtn = document.getElementById('closeCreateModalBtn');
    const closeDetailBtn = document.getElementById('closeDetailModalBtn');
    const detailModal = document.getElementById('marketDetailModal');
    const photoInput = document.getElementById('listingPhoto');
    const photoPreview = document.getElementById('marketPhotoPreview');
    const listingForm = document.getElementById('marketListingForm');

    if (openCreateBtn && createModal) {
      openCreateBtn.addEventListener('click', () => {
        const distSel = document.getElementById('listingDistrict');
        if (distSel) distSel.value = global.Storage.getProfile().district || 'সিলেট';
        createModal.hidden = false;
      });
    }

    if (closeCreateBtn && createModal) closeCreateBtn.addEventListener('click', () => { createModal.hidden = true; });
    if (closeDetailBtn && detailModal) closeDetailBtn.addEventListener('click', () => { detailModal.hidden = true; });

    if (photoInput) {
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
      listingForm.addEventListener('submit', e => {
        e.preventDefault();
        if (!global.Security.rateLimit('create_listing', 800)) return;
        const phone = document.getElementById('listingPhone').value.trim();
        if (!global.Security.sanitizeTel(phone)) {
          global.AppShell?.toast('সঠিক ১১ সংখ্যার মোবাইল নম্বর লিখুন', 'error');
          return;
        }
        const entry = {
          id: `listing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          ownerId: global.Storage.getMarketOwnerId(),
          type: document.getElementById('listingType').value,
          crop: document.getElementById('listingCrop').value,
          title: document.getElementById('listingTitle').value.trim(),
          price: Number(document.getElementById('listingPrice').value) || 0,
          unit: document.getElementById('listingUnit').value,
          quantity: Number(document.getElementById('listingQuantity').value) || 1,
          location: document.getElementById('listingDistrict').value,
          phone,
          seller: global.Storage.getProfile().name || 'কৃষক',
          description: document.getElementById('listingDescription').value.trim(),
          image: uploadedCleanPhoto,
          createdAt: Date.now(),
          demo: false
        };

        const list = getListings();
        list.unshift(entry);
        global.Storage.saveMarketListings(list);
        listingForm.reset();
        uploadedCleanPhoto = '';
        if (photoPreview) {
          photoPreview.removeAttribute('src');
          photoPreview.hidden = true;
        }
        createModal.hidden = true;
        renderListings();
        global.AppShell?.toast('আপনার বিজ্ঞাপন প্রকাশিত হয়েছে', 'success');
      });
    }
  }

  global.MarketPage = { initMarketPage };
})(window);

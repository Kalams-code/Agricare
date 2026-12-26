/* Loads RLS-filtered active admin campaigns into the home ad placement. */
(function (global) {
  'use strict';

  const ALLOWED_TARGETS = new Set([
    'index.html', 'market.html', 'calendar.html', 'weather-flood.html', 'offices-helpline.html'
  ]);
  let campaigns = [];
  let activeIndex = 0;
  let rotationTimer = null;

  function renderCampaign(campaign) {
    const banner = document.querySelector('.home-ad-banner');
    if (!banner || !campaign) return;
    const english = global.Storage.getLang() === 'en';
    const title = english ? campaign.title_en : campaign.title_bn;
    const body = english ? campaign.body_en : campaign.body_bn;
    const cta = english ? campaign.cta_en : campaign.cta_bn;
    const target = ALLOWED_TARGETS.has(campaign.target_path) ? campaign.target_path : 'market.html';
    const { el, clearNode } = global.Security;
    const imageUrl = global.Security.sanitizeUrl(campaign.image_url);

    clearNode(banner);
    banner.classList.toggle('has-image', Boolean(imageUrl));
    banner.style.backgroundImage = imageUrl
      ? `linear-gradient(90deg, rgba(236, 253, 245, 0.76) 0%, rgba(247, 254, 231, 0.62) 58%, rgba(254, 252, 232, 0.48) 100%), url("${imageUrl}")`
      : '';
    banner.style.backgroundSize = imageUrl ? 'cover' : '';
    banner.style.backgroundPosition = imageUrl ? 'center' : '';
    banner.href = target;
    banner.setAttribute('aria-label', `${english ? 'Advertisement' : 'বিজ্ঞাপন'}: ${title}. ${cta}`);
    banner.appendChild(el('span', { className: 'home-ad-label', text: english ? 'ADVERTISEMENT' : 'বিজ্ঞাপন' }));
    banner.appendChild(el('div', { className: 'home-ad-content' }, [
      el('span', { className: 'home-ad-icon', 'aria-hidden': 'true' }, [
        el('i', { className: 'fa-solid fa-seedling', 'aria-hidden': 'true' })
      ]),
      el('div', {}, [
        el('strong', { text: title }),
        el('p', {}, [
          document.createTextNode(`${body} · ${cta} `),
          el('i', { className: 'fa-solid fa-arrow-right', 'aria-hidden': 'true' })
        ])
      ])
    ]));
  }

  function rotateCampaign() {
    if (!campaigns.length) return;
    activeIndex = (activeIndex + 1) % campaigns.length;
    renderCampaign(campaigns[activeIndex]);
  }

  async function load() {
    const banner = document.querySelector('.home-ad-banner');
    if (!banner || !global.AgriAuth?.dataRequest) return;
    global.clearInterval(rotationTimer);
    rotationTimer = null;
    try {
      campaigns = await global.AgriAuth.dataRequest(
        '/rest/v1/agricare_ad_campaigns?select=title_bn,title_en,body_bn,body_en,cta_bn,cta_en,target_path,image_url&is_active=eq.true&order=sort_order.asc,created_at.desc&limit=20'
      );
      campaigns = (Array.isArray(campaigns) ? campaigns : []).filter(campaign =>
        campaign && typeof campaign.title_bn === 'string' && typeof campaign.title_en === 'string' &&
        typeof campaign.body_bn === 'string' && typeof campaign.body_en === 'string' &&
        typeof campaign.cta_bn === 'string' && typeof campaign.cta_en === 'string'
      );
      if (!campaigns.length) return;
      activeIndex = 0;
      renderCampaign(campaigns[activeIndex]);
      if (campaigns.length > 1) {
        rotationTimer = global.setInterval(rotateCampaign, 9000);
      }
    } catch (error) {
      console.warn('AgriCare ads unavailable; showing the built-in demo ad:', error.message);
    }
  }

  global.HomeAds = { load, refresh: load };
})(window);

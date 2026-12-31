/* Read-only, owner-authorized marketplace profile view for an interested account. */
(function (global) {
  'use strict';

  function renderMessage(container, message, isError = false) {
    container.replaceChildren(global.Security.el('p', {
      className: `muted notifications-message${isError ? ' is-error' : ''}`,
      text: message
    }));
  }

  function renderProfile(container, profile) {
    const { el, clearNode } = global.Security;
    clearNode(container);
    if (!profile?.available) {
      renderMessage(container, 'এই কৃষক এখনো বাজারে নিজের প্রোফাইল শেয়ার করেননি।');
      return;
    }

    const name = String(profile.name || 'AgriCare কৃষক').trim().slice(0, 80);
    const card = el('div', { className: 'market-user-profile-card' }, [
      el('span', { className: 'market-user-profile-avatar' }, [
        el('i', { className: 'fa-solid fa-user', 'aria-hidden': 'true' })
      ]),
      el('h2', { className: 'market-user-profile-name', text: name }),
      el('p', { className: 'muted', text: 'AgriCare বাজারের আগ্রহী কৃষক' })
    ]);
    const fields = [
      ['মোবাইল', profile.phone],
      ['জেলা', profile.district],
      ['উপজেলা / ইউনিয়ন', profile.upazila],
      ['কৃষকের ধরন', profile.farmerType],
      ['ঠিকানা', profile.address]
    ].filter(([, value]) => String(value || '').trim());
    if (fields.length) {
      card.appendChild(el('dl', { className: 'market-user-profile-fields' }, fields.flatMap(([label, value]) => [
        el('dt', { text: label }),
        el('dd', { text: String(value).trim().slice(0, label === 'ঠিকানা' ? 160 : 60) })
      ])));
    }

    const phone = global.Storage.normalizeBdPhone(profile.phone || '');
    if (phone) {
      const internationalPhone = `88${phone}`;
      card.appendChild(el('div', { className: 'market-user-profile-actions' }, [
        el('a', { className: 'primary-btn', href: `tel:+${internationalPhone}` }, [
          el('i', { className: 'fa-solid fa-phone', 'aria-hidden': 'true' }), ' কল করুন'
        ]),
        el('a', {
          className: 'secondary-btn',
          href: `https://wa.me/${internationalPhone}`,
          target: '_blank',
          rel: 'noopener noreferrer'
        }, [el('i', { className: 'fa-brands fa-whatsapp', 'aria-hidden': 'true' }), ' WhatsApp'])
      ]));
    }
    container.appendChild(card);
  }

  async function init() {
    const container = document.getElementById('marketUserProfileContent');
    if (!container) return;
    const interestId = new URLSearchParams(global.location.search).get('interestId') || '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(interestId)) {
      renderMessage(container, 'প্রোফাইলের লিংকটি সঠিক নয়। নোটিফিকেশন থেকে আবার খুলুন।', true);
      return;
    }
    try {
      await global.AgriAuth.ready;
      const profile = await global.AgriAuth.getMarketInterestedProfile(interestId);
      renderProfile(container, profile);
    } catch (error) {
      const message = /get_market_interested_profile|schema cache|function/i.test(error?.message || '')
        ? 'এই প্রোফাইল সুবিধা চালু করতে Supabase-এ হালনাগাদ schema.sql চালাতে হবে।'
        : error?.message || 'প্রোফাইল লোড করা যায়নি। আবার চেষ্টা করুন।';
      renderMessage(container, message, true);
    }
  }

  global.MarketUserProfile = { init };
  document.addEventListener('DOMContentLoaded', init, { once: true });
})(window);

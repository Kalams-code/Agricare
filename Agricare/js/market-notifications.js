/* Owner-only marketplace interest notifications and expandable interest details. */
(function (global) {
  'use strict';

  function createElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function showMessage(container, message, isError = false) {
    container.replaceChildren(createElement('p', `panel notifications-message${isError ? ' is-error' : ''}`, message));
  }

  function notificationErrorMessage(error) {
    if (/market_listing_interests|schema cache|interested_user_name/i.test(error?.message || '')) {
      return 'নোটিফিকেশন চালু করতে Supabase-এ আপডেট করা schema.sql চালান।';
    }
    return error?.message || 'নোটিফিকেশন লোড করা যায়নি। আবার চেষ্টা করুন।';
  }

  function renderNotifications(container, notifications) {
    container.replaceChildren();
    if (!notifications.length) {
      showMessage(container, 'আপনার বিজ্ঞাপনে এখনো কেউ আগ্রহ দেখাননি।');
      return;
    }

    notifications.forEach((notification, index) => {
      const article = createElement('article', `market-notification-card${notification.read_at ? '' : ' is-unread'}`);
      const detailsId = `market-notification-details-${index + 1}`;
      const trigger = createElement('button', 'market-notification-trigger');
      trigger.type = 'button';
      trigger.setAttribute('aria-expanded', 'false');
      trigger.setAttribute('aria-controls', detailsId);

      const iconWrap = createElement('span', 'market-notification-card-icon');
      const icon = createElement('i', 'fa-solid fa-heart');
      icon.setAttribute('aria-hidden', 'true');
      iconWrap.appendChild(icon);

      const copy = createElement('span', 'market-notification-card-copy');
      const message = createElement('strong', '', 'আপনার বিজ্ঞাপনে আগ্রহ দেখানো হয়েছে');
      const listing = createElement('span', 'market-notification-listing-title', notification.listing_title || 'আপনার বিজ্ঞাপন');
      const date = createElement('time', 'market-notification-date');
      date.dateTime = notification.created_at || '';
      const parsedDate = new Date(notification.created_at);
      date.textContent = Number.isNaN(parsedDate.getTime())
        ? ''
        : parsedDate.toLocaleString('bn-BD', { dateStyle: 'medium', timeStyle: 'short' });
      copy.append(message, listing, date);

      const chevron = createElement('i', 'fa-solid fa-chevron-down market-notification-chevron');
      chevron.setAttribute('aria-hidden', 'true');
      trigger.append(iconWrap, copy, chevron);

      const details = createElement('div', 'market-notification-details');
      details.id = detailsId;
      details.hidden = true;
      const interestedBy = createElement('p', 'market-notification-person');
      interestedBy.append(
        createElement('span', '', 'আগ্রহ দেখিয়েছেন'),
        createElement('strong', '', notification.interested_user_name || 'AgriCare ব্যবহারকারী')
      );
      const profileLink = createElement('a', 'market-notification-view-link', 'প্রোফাইল দেখুন');
      profileLink.href = `market-user-profile.html?interestId=${encodeURIComponent(notification.id)}`;
      const profileIcon = createElement('i', 'fa-solid fa-user');
      profileIcon.setAttribute('aria-hidden', 'true');
      profileLink.prepend(profileIcon);
      const listingLink = createElement('a', 'market-notification-view-link', 'বিজ্ঞাপনটি দেখুন');
      listingLink.href = `market-listing.html?id=${encodeURIComponent(notification.listing_id)}`;
      const linkIcon = createElement('i', 'fa-solid fa-arrow-up-right-from-square');
      linkIcon.setAttribute('aria-hidden', 'true');
      listingLink.prepend(linkIcon);
      details.append(interestedBy, profileLink, listingLink);

      trigger.addEventListener('click', () => {
        const expanded = trigger.getAttribute('aria-expanded') === 'true';
        trigger.setAttribute('aria-expanded', String(!expanded));
        details.hidden = expanded;
        article.classList.toggle('is-expanded', !expanded);
      });

      article.append(trigger, details);
      container.appendChild(article);
    });
  }

  async function init() {
    const container = document.getElementById('marketNotificationsList');
    if (!container) return;
    try {
      await global.AgriAuth.ready;
      const notifications = await global.AgriAuth.listMarketListingNotifications();
      renderNotifications(container, Array.isArray(notifications) ? notifications : []);
      if (notifications.some(item => !item.read_at)) {
        await global.AgriAuth.markMarketListingNotificationsRead();
        container.querySelectorAll('.market-notification-card.is-unread').forEach(card => card.classList.remove('is-unread'));
      }
    } catch (error) {
      showMessage(container, notificationErrorMessage(error), true);
    }
  }

  global.MarketNotifications = { init };
})(window);

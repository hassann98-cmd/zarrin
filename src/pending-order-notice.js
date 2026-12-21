(() => {
  "use strict";
  const boot = () => {
const mount = document.querySelector("[data-jluxe-pending-global-notice]");
const body = document.body;
const faDigits = (value) => String(value).replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);

function updateAccountBadges(count) {
  document.querySelectorAll('header a[href*="account"], nav a[href*="account"], .mobile-bar a[href*="account"], [data-jluxe-mobile-bar] a[href*="account"]').forEach((anchor) => {
    if (mount?.contains(anchor)) return;
    let badge = anchor.querySelector("[data-jluxe-pending-order-badge]");
    if (count < 1) {
      badge?.remove();
      anchor.classList.remove("jluxe-has-pending-order-badge");
      return;
    }
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "jluxe-pending-order-badge";
      badge.dataset.jluxePendingOrderBadge = "";
      anchor.append(badge);
    }
    badge.textContent = faDigits(count);
    badge.setAttribute("aria-label", `${faDigits(count)} سفارش پرداخت‌نشده`);
    anchor.classList.add("jluxe-has-pending-order-badge");
  });
}

// Account pages own their recovery UI; cart/checkout suppress this banner only
// when a richer unpaid-order card is actually present (expired orders may not be).
const dedicatedRecoveryCard = document.querySelector(
  "[data-jluxe-pending-order], [data-jluxe-preserve-checkout], [data-jluxe-pay-order], .jluxe-pending-thankyou",
);
if (
  !mount ||
  !body ||
  body.classList.contains("woocommerce-account") ||
  dedicatedRecoveryCard
) {
  // No-op: private state remains on the customer-specific WooCommerce routes.
} else {
  if (window.fetch) {
    const dismiss = mount.querySelector("[data-jluxe-pending-global-dismiss]");
    const noticeLink = mount.querySelector(".jluxe-pending-global-notice__link");
    const defaultOrdersUrl = noticeLink?.href || "";
    let latestKey = "";
    let currentBadgeCount = 0;
    let badgeObserver = null;
    let badgeObserverTimeout = 0;
    const stopBadgeObserver = () => {
      if (badgeObserver) badgeObserver.disconnect();
      badgeObserver = null;
      if (badgeObserverTimeout) window.clearTimeout(badgeObserverTimeout);
      badgeObserverTimeout = 0;
    };
    const refreshBadges = (count) => {
      currentBadgeCount = count;
      updateAccountBadges(count);
      const links = document.querySelectorAll('header a[href*="account"], nav a[href*="account"], .mobile-bar a[href*="account"], [data-jluxe-mobile-bar] a[href*="account"]');
      if (links.length) stopBadgeObserver();
    };
    const watchLateNavigation = () => {
      if (!window.MutationObserver || !document.body) return;
      badgeObserver = new MutationObserver(() => {
        const links = document.querySelectorAll('header a[href*="account"], nav a[href*="account"], .mobile-bar a[href*="account"], [data-jluxe-mobile-bar] a[href*="account"]');
        if (!links.length) return;
        updateAccountBadges(currentBadgeCount);
        stopBadgeObserver();
      });
      badgeObserver.observe(document.body, { childList: true, subtree: true });
      badgeObserverTimeout = window.setTimeout(stopBadgeObserver, 10000);
      if (document.querySelector('header a[href*="account"], nav a[href*="account"], .mobile-bar a[href*="account"], [data-jluxe-mobile-bar] a[href*="account"]')) stopBadgeObserver();
    };
    watchLateNavigation();
    noticeLink?.addEventListener("click", stopBadgeObserver, { once: true });
    dismiss?.addEventListener("click", () => {
      mount.hidden = true;
      if (!latestKey) return;
      try { window.sessionStorage.setItem(`jluxePendingGlobalNoticeDismissed:${latestKey}`, "1"); } catch { /* storage optional */ }
    });

    const data = new URLSearchParams({ action: "jluxe_pending_global_notice" });
    fetch(mount.dataset.ajaxUrl, {
      method: "POST",
      body: data,
      credentials: "same-origin",
      cache: "no-store",
      headers: { "X-Requested-With": "XMLHttpRequest" },
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (!payload?.success) return;
        if (!payload.data?.has_pending) { refreshBadges(0); return; }
        const count = Math.max(1, Number(payload.data.count) || 1);
        refreshBadges(count);
        latestKey = `${payload.data.latest?.order_id || ""}:${count}`;
        try { if (window.sessionStorage.getItem(`jluxePendingGlobalNoticeDismissed:${latestKey}`) === "1") return; } catch { /* storage optional */ }
        const title = mount.querySelector("[data-jluxe-pending-global-title]");
        const detail = mount.querySelector("[data-jluxe-pending-global-detail]");
        if (title) title.textContent = count === 1 ? "سفارش‌تان هنوز منتظر پرداخت است" : `${faDigits(count)} سفارش‌تان هنوز منتظر پرداخت هستند`;
        if (detail) detail.textContent = "هر وقت فرصت داشتید، جزئیات سفارش را ببینید و ادامه دهید.";
        if (noticeLink) {
          const guestSession = payload.data.guest_session === true;
          noticeLink.textContent = count === 1 ? "پرداخت سفارش" : guestSession ? "پرداخت سفارش بعدی" : "مشاهده سفارش‌ها";
          noticeLink.href = (count === 1 || guestSession) && payload.data.latest?.url ? payload.data.latest.url : defaultOrdersUrl;
        }
        const timer = mount.querySelector("[data-jluxe-pending-global-timer]");
        const expires = Number(payload.data.latest?.expires_timestamp || 0);
        mount.hidden = false;
        if (timer && expires > 0) {
          timer.hidden = false;
          const paint = () => {
            const left = Math.max(0, expires - Math.floor(Date.now() / 1000));
            timer.textContent = left > 0 ? `مهلت پرداخت: ${faDigits(`${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`)}` : "مهلت پرداخت به پایان رسیده";
            if (left < 1) mount.hidden = true;
          };
          paint();
          window.setInterval(paint, 1000);
        }
      })
      .catch(() => {
        // This is a convenience signal; failure must never affect normal browsing.
      });
  }
}

  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();

(() => {
  "use strict";
  const boot = () => {
const mount = document.querySelector("[data-jluxe-pending-global-notice]");
const body = document.body;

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
    let latestKey = "";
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
        if (!payload?.success || !payload.data?.has_pending) return;
        const count = Math.max(1, Number(payload.data.count) || 1);
        latestKey = `${payload.data.latest?.order_id || ""}:${count}`;
        try { if (window.sessionStorage.getItem(`jluxePendingGlobalNoticeDismissed:${latestKey}`) === "1") return; } catch { /* storage optional */ }
        const title = mount.querySelector("[data-jluxe-pending-global-title]");
        const detail = mount.querySelector("[data-jluxe-pending-global-detail]");
        if (title) title.textContent = count === 1 ? "سفارش‌تان هنوز منتظر پرداخت است" : `${count} سفارش‌تان هنوز منتظر پرداخت هستند`;
        if (detail) detail.textContent = "هر وقت فرصت داشتید، جزئیات سفارش را ببینید و ادامه دهید.";
        const link = mount.querySelector(".jluxe-pending-global-notice__link");
        if (link && payload.data.latest?.url) link.href = payload.data.latest.url;
        const timer = mount.querySelector("[data-jluxe-pending-global-timer]");
        const expires = Number(payload.data.latest?.expires_timestamp || 0);
        mount.hidden = false;
        if (timer && expires > 0) {
          timer.hidden = false;
          const paint = () => {
            const left = Math.max(0, expires - Math.floor(Date.now() / 1000));
            timer.textContent = left > 0 ? `مهلت پرداخت: ${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}` : "مهلت پرداخت به پایان رسیده";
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

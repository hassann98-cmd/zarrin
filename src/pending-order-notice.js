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
  const dismissedKey = "jluxePendingGlobalNoticeDismissed";
  let dismissed = false;
  try {
    dismissed = window.sessionStorage.getItem(dismissedKey) === "1";
  } catch {
    // Storage can be disabled; keep the dismiss button usable for this page.
  }

  if (!dismissed && window.fetch) {
    const dismiss = mount.querySelector("[data-jluxe-pending-global-dismiss]");
    dismiss?.addEventListener("click", () => {
      mount.hidden = true;
      try {
        window.sessionStorage.setItem(dismissedKey, "1");
      } catch {
        // Hiding the current notice still works when session storage is blocked.
      }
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
        const title = mount.querySelector("[data-jluxe-pending-global-title]");
        const detail = mount.querySelector("[data-jluxe-pending-global-detail]");
        if (title) title.textContent = count === 1 ? "سفارش‌تان هنوز منتظر پرداخت است" : `${count} سفارش‌تان هنوز منتظر پرداخت هستند`;
        if (detail) detail.textContent = "هر وقت فرصت داشتید، جزئیات سفارش را ببینید و ادامه دهید.";
        mount.hidden = false;
      })
      .catch(() => {
        // This is a convenience signal; failure must never affect normal browsing.
      });
  }
}

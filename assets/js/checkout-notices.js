/* Deduplicate checkout notices; coupon entry is handled on the cart, not checkout. */
(function () {
  "use strict";

  var body = document.body;
  if (!body || !body.classList.contains("woocommerce-checkout")) return;

  var $ = window.jQuery || null;


  function suppressDuplicateCheckoutNotices() {
    var notices = document.querySelectorAll(".woocommerce-info");
    for (var j = 0; j < notices.length; j++) {
      var content = String(notices[j].textContent || "").replace(/\s+/g, " ");
      if (content.indexOf("بازپرداخت") !== -1 && content.indexOf("کش‌بک") !== -1 && content.indexOf("کیف پول") !== -1) {
        // اعلان کش‌بک در مرحلهٔ قبلی نمایش داده شده؛ کاملاً از DOM حذف شود.
        notices[j].remove();
      }
    }
  }

  if ($) $(body).on("updated_checkout.jluxeCheckoutNotices", suppressDuplicateCheckoutNotices);
  suppressDuplicateCheckoutNotices();
})();

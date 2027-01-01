/* Deduplicate checkout notices; coupon entry is handled on the cart, not checkout. */
(function () {
  "use strict";

  var body = document.body;
  if (!body || !body.classList.contains("woocommerce-checkout")) return;

  var $ = window.jQuery || null;


  function suppressDuplicateCheckoutNotices() {
    var notices = document.querySelectorAll(".woocommerce-info");
    var keptCashbackNotice = false;
    for (var j = 0; j < notices.length; j++) {
      var content = String(notices[j].textContent || "").replace(/\s+/g, " ");
      var isCashbackNotice = content.indexOf("بازپرداخت") !== -1 && (content.indexOf("نقدی") !== -1 || content.indexOf("کش‌بک") !== -1 || content.indexOf("کیف پول") !== -1);
      if (!isCashbackNotice) continue;
      if (keptCashbackNotice || content.indexOf("وارد شوید") === -1) {
        notices[j].remove();
        continue;
      }
      keptCashbackNotice = true;
      if (!notices[j].querySelector("[data-jluxe-checkout-cashback-login]")) {
        var settings = window.JLuxeCheckoutNoticeData || {};
        if (typeof settings.loginUrl === "string" && settings.loginUrl) {
          var link = document.createElement("a");
          link.href = settings.loginUrl;
          link.className = "jluxe-checkout-cashback-login";
          link.setAttribute("data-jluxe-checkout-cashback-login", "");
          link.textContent = "ورود به حساب";
          link.style.cssText = "display:inline-flex;margin-inline-start:.5rem;padding:.15rem .55rem;border-radius:.5rem;background:hsl(var(--primary));color:hsl(var(--primary-foreground));font-weight:700;text-decoration:none";
          notices[j].appendChild(link);
        }
      }
    }
  }

  if ($) $(body).on("updated_checkout.jluxeCheckoutNotices", suppressDuplicateCheckoutNotices);
  suppressDuplicateCheckoutNotices();
})();

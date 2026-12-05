/* Shared checkout notice suppression; coupon entry remains on the cart page. */
(function () {
  "use strict";

  var body = document.body;
  if (!body || !body.classList.contains("woocommerce-checkout")) return;

  var $ = window.jQuery || null;

  function hideRepeatedCheckoutNotice(element) {
    if (!element) return;
    element.classList.add("jluxe-checkout-suppressed-notice");
    element.hidden = true;
    element.setAttribute("aria-hidden", "true");
  }

  function suppressDuplicateCheckoutNotices() {
    var couponToggles = document.querySelectorAll(".woocommerce-form-coupon-toggle");
    for (var i = 0; i < couponToggles.length; i++) hideRepeatedCheckoutNotice(couponToggles[i]);

    var notices = document.querySelectorAll(".woocommerce-info");
    for (var j = 0; j < notices.length; j++) {
      var content = String(notices[j].textContent || "").replace(/\s+/g, " ");
      if (content.indexOf("بازپرداخت") !== -1 && content.indexOf("کش‌بک") !== -1 && content.indexOf("کیف پول") !== -1) {
        var settings = window.JLUXE_CHECKOUT_NOTICES || {};
        if (settings.isLoggedIn) {
          // برای مشتری واردشده این یادآوری در سبد خرید نمایش داده شده است.
          notices[j].remove();
        } else if (settings.loginUrl && !notices[j].querySelector(".jluxe-checkout-cashback-login")) {
          var login = document.createElement("a");
          login.className = "jluxe-checkout-cashback-login";
          login.href = settings.loginUrl;
          login.textContent = "ورود برای دریافت کش‌بک";
          login.setAttribute("aria-label", "ورود به حساب کاربری برای دریافت کش‌بک کیف پول");
          notices[j].appendChild(login);
        }
      }
    }
  }

  if ($) $(body).on("updated_checkout.jluxeCheckoutNotices", suppressDuplicateCheckoutNotices);
  suppressDuplicateCheckoutNotices();
})();

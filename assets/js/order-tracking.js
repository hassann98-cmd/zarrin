(function () {
  "use strict";

  var CONTAINER_ID = "jluxe-track-order-app";
  var config = window.JLuxeOrderTracking || {};
  var API_ENDPOINT = config.endpoint;
  var STORE_URL = config.storeUrl || "./";
  var requestVersion = 0;

  var CARRIERS = {
    پست: { url: "https://tracking.post.ir/?id=%CODE%", color: "#fcba24" },
    تیپاکس: { url: "https://tipaxco.com/en/tracking", color: "#0ea5e9" },
    چاپار: { url: "https://www.chaparnet.com/track/%CODE%", color: "#16a34a" },
    ماهکس: { url: "https://mahax.com/tracking", color: "#475569" },
    دکاپست: { url: "https://dekapost.com/", color: "#334155" },
  };

  function init() {
    var container = document.getElementById(CONTAINER_ID);
    if (!container) {
      return;
    }
    if (container.getAttribute("data-jto-init") === "1") {
      return;
    }
    container.setAttribute("data-jto-init", "1");
    // Remove the pre-1.55.2 persistent history; do not store order/phone data.
    try {
      window.localStorage.removeItem("jluxe_track_last_order_number");
    } catch (error) {}
    renderSearchView(container);
    window.addEventListener("pagehide", function () {
      requestVersion += 1;
      renderSearchView(container);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  function toPersianDigits(input) {
    var fa = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
    return String(input).replace(/[0-9]/g, function (d) {
      return fa[d];
    });
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) {
      return "";
    }
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function qs(root, selector) {
    return root.querySelector(selector);
  }

  function qsa(root, selector) {
    return Array.prototype.slice.call(root.querySelectorAll(selector));
  }

  function renderSearchView(container) {
    container.innerHTML =
      '<div id="jto-search-wrap">' +
      '  <div class="jto-outer-card jto-animate-in w-full bg-white dark:bg-gray-900 shadow-lg dark:shadow-gray-900/50 rounded-lg p-6">' +
      '    <p class="text-sm text-gray-600 dark:text-gray-300 mb-3">شماره سفارش و شماره موبایل ثبت‌شده در سفارش را وارد کنید</p>' +
      '    <form id="jto-search-form" novalidate>' +
      '      <div class="mb-3 bg-[#f7f8fa] dark:bg-gray-800 p-3 rounded-xl jto-field-box">' +
      '        <label for="jto-order-number" class="jto-field-label text-sm text-gray-600 dark:text-gray-300">' +
      '          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2M9 12h6M9 16h6"/></svg>' +
      "          شماره سفارش" +
      "        </label>" +
      '        <input class="jto-input jto-input-numeric w-full bg-transparent mt-1 font-bold" type="text" inputmode="numeric" dir="ltr" id="jto-order-number" placeholder="مثلاً 1024" autocomplete="off" maxlength="100" required />' +
      "      </div>" +
      '      <div class="mb-3 bg-[#f7f8fa] dark:bg-gray-800 p-3 rounded-xl jto-field-box">' +
      '        <label for="jto-phone" class="jto-field-label text-sm text-gray-600 dark:text-gray-300">' +
      '          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.362 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0122 16.92z"/></svg>' +
      "          شماره موبایل" +
      "        </label>" +
      '        <input class="jto-input jto-input-numeric w-full bg-transparent mt-1 font-bold" type="tel" inputmode="numeric" dir="ltr" id="jto-phone" maxlength="64" placeholder="09xxxxxxxxx" autocomplete="tel" required />' +
      "      </div>" +
      '      <div id="jto-field-error" role="alert" class="jto-field-error mb-3" style="display:none;"></div>' +
      '      <button type="submit" class="w-full bg-primary text-white rounded-xl p-3 font-bold flex items-center justify-center gap-2" id="jto-submit-btn">' +
      "        <span>پیگیری سفارش</span>" +
      "      </button>" +
      "    </form>" +
      "  </div>" +
      "</div>" +
      '<div id="jto-result-area" aria-live="polite" class="mt-3"></div>';

    qs(container, "#jto-search-form").addEventListener("submit", function (e) {
      e.preventDefault();
      handleSearchSubmit(container);
    });


  }

  function handleSearchSubmit(container) {
    var orderNumberInput = qs(container, "#jto-order-number");
    var phoneInput = qs(container, "#jto-phone");
    var submitBtn = qs(container, "#jto-submit-btn");
    if (submitBtn.disabled) return;
    var resultArea = qs(container, "#jto-result-area");
    var fieldError = qs(container, "#jto-field-error");

    var orderNumber = JLuxeStorefrontUtils.normalizeDigits(
      orderNumberInput.value || "",
    ).trim();
    var phone = JLuxeStorefrontUtils.normalizePhone(phoneInput.value || "");

    if (fieldError) {
      fieldError.style.display = "none";
      fieldError.innerHTML = "";
    }

    if (!orderNumber) {
      showFieldError(fieldError, "لطفاً شماره سفارش را وارد کنید.");
      orderNumberInput.focus();
      return;
    }
    if (!phone) {
      showFieldError(
        fieldError,
        "شماره موبایل واردشده معتبر نیست؛ لطفاً دوباره بررسی کنید.",
      );
      phoneInput.focus();
      return;
    }

    setButtonLoading(submitBtn, true);
    renderSkeletonLoader(resultArea);

    var version = ++requestVersion;
    var url = new URL(API_ENDPOINT, window.location.href);

    // Fetch a fresh nonce instead of embedding a customer's identity in cached HTML.
    JLuxeStorefrontUtils.requestJson(config.sessionUrl, {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      body: new URLSearchParams({ action: "jluxe_session" }),
    })
      .then(function (result) {
        if (!result.response.ok) throw new Error("Session unavailable");
        return result.data;
      })
      .then(function (session) {
        if (version !== requestVersion || !session || session.success !== true)
          throw new Error("Session unavailable");
        var headers = {
          Accept: "application/json",
          "Content-Type": "application/json",
        };
        if (session.data && session.data.restNonce)
          headers["X-WP-Nonce"] = session.data.restNonce;
        return JLuxeStorefrontUtils.requestJson(url.toString(), {
          method: "POST",
          cache: "no-store",
          credentials: "same-origin",
          headers: headers,
          body: JSON.stringify({ order_number: orderNumber, phone: phone }),
        });
      })
      .then(function (result) {
        return { ok: result.response.ok, status: result.response.status, body: result.data };
      })
      .then(function (result) {
        if (version !== requestVersion) return;
        setButtonLoading(submitBtn, false);

        if (!result.ok || !result.body || result.body.success !== true) {
          var message =
            (result.body && result.body.message) ||
            "سفارشی با این مشخصات یافت نشد. لطفاً اطلاعات وارد شده را بررسی کنید.";
          var type =
            result.status === 429
              ? "ratelimit"
              : result.status === 404
                ? "notfound"
                : "generic";
          renderErrorMessage(resultArea, message, type, container);
          return;
        }

        renderOrderResult(container, result.body.data);
      })
      .catch(function () {
        if (version !== requestVersion) return;
        setButtonLoading(submitBtn, false);
        renderErrorMessage(
          resultArea,
          "خطا در برقراری ارتباط با سرور. لطفاً اتصال اینترنت خود را بررسی و دوباره تلاش کنید.",
          "network",
          container,
        );
      });
  }

  function showFieldError(fieldErrorEl, message) {
    if (!fieldErrorEl) {
      return;
    }
    fieldErrorEl.innerHTML =
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>' +
      "<span>" +
      escapeHtml(message) +
      "</span>";
    fieldErrorEl.style.display = "flex";
  }

  function setButtonLoading(btn, isLoading) {
    if (isLoading) {
      btn.disabled = true;
      btn.innerHTML =
        '<span class="jto-spinner"></span><span>در حال جست‌وجو...</span>';
    } else {
      btn.disabled = false;
      btn.innerHTML = "<span>پیگیری سفارش</span>";
    }
  }

  function renderSkeletonLoader(resultArea) {
    resultArea.innerHTML =
      '<div class="mb-3 bg-[#f7f8fa] dark:bg-gray-800 p-3 rounded-xl">' +
      '  <div class="jto-skel h-4 w-2/5 mb-2"></div>' +
      '  <div class="jto-skel h-3 w-3/5"></div>' +
      "</div>" +
      '<div class="mb-3 bg-[#f7f8fa] dark:bg-gray-800 p-3 rounded-xl">' +
      '  <div class="jto-skel h-4 w-1/3"></div>' +
      "</div>";
  }

  function renderErrorMessage(resultArea, message, type, container) {
    var icons = {
      notfound: "🔍",
      ratelimit: "⏳",
      network: "📡",
      generic: "⚠️",
    };
    var icon = icons[type] || icons.generic;
    var circleClass = "jto-alert-icon-circle jto-alert-" + (type || "generic");

    resultArea.innerHTML =
      '<div class="jto-animate-in bg-[#f7f8fa] dark:bg-gray-800 p-6 rounded-xl text-center">' +
      '  <div class="' +
      circleClass +
      '">' +
      icon +
      "</div>" +
      '  <p class="text-sm text-gray-600 dark:text-gray-300 mb-4">' +
      escapeHtml(message) +
      "</p>" +
      '  <div class="flex items-center justify-center gap-5">' +
      (container
        ? '    <button type="button" id="jto-retry-btn" class="text-sm text-primary font-bold">تلاش مجدد</button>'
        : "") +
      '    <a href="' +
      escapeHtml(STORE_URL) +
      '" class="text-sm text-gray-500 dark:text-gray-400">بازگشت به فروشگاه</a>' +
      "  </div>" +
      "</div>";

    if (container) {
      var retryBtn = qs(resultArea, "#jto-retry-btn");
      if (retryBtn) {
        retryBtn.addEventListener("click", function () {
          var phoneField = qs(container, "#jto-phone");
          resultArea.innerHTML = "";
          if (phoneField) {
            phoneField.focus();
          }
        });
      }
    }
  }

  function renderOrderResult(container, data) {
    var order = data.order || {};
    var hasDetails = data.access === "owner";
    var customer = hasDetails ? data.customer || {} : {};
    var shipping = data.shipping || {};
    var items = hasDetails ? data.items || [] : [];
    var timeline = data.timeline || {
      steps: [],
      is_cancelled: false,
      current_step: 0,
      step_count: 4,
    };

    var jalaliDate = (order.created_date && order.created_date.jalali) || "";
    var totalFormatted = (order.total && order.total.formatted) || "";
    var stepCount = Math.max(1, Number(timeline.step_count || (timeline.steps || []).length || 4));
    var percent = timeline.current_step > 0
      ? Math.round((timeline.current_step / stepCount) * 100)
      : 0;
    var isCancelled = !!timeline.is_cancelled;

    var html =
      '<div class="jto-outer-card jto-animate-in w-full bg-white dark:bg-gray-900 shadow-lg dark:shadow-gray-900/50 rounded-lg p-6">';

    html +=
      '<button type="button" id="jto-back-to-search" class="mb-4 text-sm text-primary">بازگشت</button>';
    html +=
      '<h2 class="font-bold text-xl mb-3">سفارش #' +
      escapeHtml(toPersianDigits(order.order_number || "")) +
      "</h2>";

    html += '<div class="mb-3 bg-[#f7f8fa] dark:bg-gray-800 p-3 rounded-xl">';
    html += '  <div class="flex flex-col gap-2 w-full">';
    html += '    <div class="jto-row-wrap">';
    html +=
      '      <span class="text-medium' + (isCancelled ? ' jto-status-terminal' : '') + '">' +
      escapeHtml(
        isCancelled
          ? timeline.cancel_label || order.status_label
          : order.status_label,
      ) +
      "</span>";
    html +=
      '      <span class="text-sm text-gray-600 dark:text-gray-300">' +
      escapeHtml(toPersianDigits(jalaliDate)) +
      "</span>";
    html += "    </div>";
    if (!isCancelled && timeline.current_step > 0) {
      html +=
        '    <div class="bg-default-300/50 overflow-hidden h-3 rounded-full">';
      html +=
        '      <div class="h-full bg-primary rounded-full" style="width:' +
        percent +
        '%;transition:width .5s;"></div>';
      html += "    </div>";
    }
    html += "  </div>";
    html += "</div>";

    if (isCancelled) {
      html +=
        '<div class="jto-terminal-status jto-terminal-status--cancelled" role="status">' +
        "برای این وضعیت، مراحل معمول سفارش نمایش داده نمی‌شود." +
        "</div>";
    } else if (timeline.current_step > 0 && timeline.steps && timeline.steps.length) {
      html += '<ol class="jto-timeline" aria-label="مراحل سفارش">';
      timeline.steps.forEach(function (step) {
        var state = step.done ? "is-done" : step.active ? "is-active" : "is-upcoming";
        html +=
          '<li class="jto-timeline__step ' + state + '"' +
          (step.active ? ' aria-current="step"' : "") +
          '><span class="jto-timeline__marker" aria-hidden="true">' +
          (step.done ? "✓" : escapeHtml(toPersianDigits(step.step))) +
          '</span><span class="jto-timeline__label">' +
          escapeHtml(step.label) +
          "</span></li>";
      });
      html += "</ol>";
    } else {
      html += '<p class="jto-unknown-status">وضعیت سفارش پس از به‌روزرسانی ووکامرس در این بخش نمایش داده می‌شود.</p>';
    }

    if (hasDetails && order.can_pay && order.pay_url) {
      html += '<section class="jto-pay-again mb-3 rounded-xl border border-primary/20 bg-primary/5 p-4" role="region" aria-label="پرداخت مجدد">' +
        '<h3 class="mb-2 font-bold">ادامه پرداخت سفارش</h3><p class="mb-2">این سفارش هنوز در مهلت پرداخت قرار دارد.</p>' +
        '<p class="mb-3 font-medium" data-jto-pay-timer data-expires="' + escapeHtml(order.expires_timestamp) + '"></p>' +
        '<a class="jto-pay-again__button inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 font-bold text-white" href="' + escapeHtml(order.pay_url) + '">پرداخت مجدد</a></section>';
    }

    if (!hasDetails) {
      html +=
        '<div class="mb-3 bg-[#f7f8fa] dark:bg-gray-800 p-3 rounded-xl">' +
        (order.can_pay_after_login
          ? "<p>این سفارش هنوز در مهلت پرداخت است. برای ادامهٔ امن پرداخت، با حسابی که سفارش به آن متصل است وارد شوید.</p>"
          : "<p>فقط وضعیت و اطلاعات ارسال نمایش داده می‌شود؛ اطلاعات هویتی، نشانی، مبلغ، روش پرداخت و محصولات برای حفظ حریم خصوصی پنهان هستند.</p>") +
        '<a class="text-primary font-bold" href="' +
        escapeHtml((function () {
          try {
            var login = new URL(config.loginUrl || config.accountUrl || STORE_URL, window.location.href);
            var current = new URL(window.location.href);
            if (login.origin === current.origin) login.searchParams.set("redirect_to", current.href);
            return login.href;
          } catch (error) { return config.loginUrl || config.accountUrl || STORE_URL; }
        })()) +
        '">ورود به حساب کاربری</a></div>';
    }
    if (hasDetails) {
      html +=
        '<div class="mb-3 bg-[#f7f8fa] dark:bg-gray-800 p-3 rounded-xl">مبلغ کل: <span class="font-bold">' +
        escapeHtml(totalFormatted) +
        "</span></div>";

      if (order.payment_method) {
        html +=
          '<div class="mb-3 bg-[#f7f8fa] dark:bg-gray-800 p-3 rounded-xl">روش پرداخت: ' +
          escapeHtml(toPersianDigits(order.payment_method)) +
          "</div>";
      }
    }

    if (shipping.shipping_method || shipping.tracking_code || shipping.shipping_note) {
      html += '<section class="jto-shipping-card" aria-label="ارسال و پیگیری مرسوله">';
      html += '<h3>ارسال و پیگیری مرسوله</h3>';
      if (shipping.shipping_method) {
        html += '<p class="jto-shipping-method">روش ارسال ثبت‌شده: <strong>' +
          escapeHtml(shipping.shipping_method) +
          "</strong></p>";
      }
      if (shipping.tracking_code) {
        html += '<div class="jto-tracking-code">' +
          '<span class="jto-tracking-code-text">کد پیگیری' +
          (shipping.shipping_company ? ' — ' + escapeHtml(shipping.shipping_company) : "") +
          ': <bdi dir="ltr">' + escapeHtml(toPersianDigits(shipping.tracking_code)) + "</bdi></span>" +
          '<button type="button" data-copy="' + escapeHtml(shipping.tracking_code) + '">کپی کد</button>' +
          "</div>";
        var carrier = getCarrierInfo(shipping.shipping_company, shipping.tracking_code);
        var rawTrackingUrl = shipping.tracking_url ? String(shipping.tracking_url).trim() : "";
        if (/^https?:\/\//i.test(rawTrackingUrl)) {
          carrier = {
            url: rawTrackingUrl,
            color: (carrier && carrier.color) || "#7c3aed",
          };
        }
        if (carrier) {
          html += '<a class="jto-carrier-link" href="' +
            escapeHtml(carrier.url) +
            '" target="_blank" rel="noopener noreferrer">پیگیری در سایت ' +
            escapeHtml(shipping.shipping_company || "شرکت حمل") +
            "</a>";
        } else {
          html += '<p class="jto-shipping-help">کد را در سامانهٔ رسمی شرکت حمل‌ونقل وارد کنید.</p>';
        }
        if (shipping.requires_captcha) {
          html += '<p class="jto-captcha-note">لینک بالا کد مرسوله را در سامانهٔ پست باز می‌کند. اگر کپچا نمایش داده شد، آن را تکمیل کنید؛ اگر لینک مستقیم خطا داد، <a href="https://tracking.post.ir/" target="_blank" rel="noopener noreferrer">صفحهٔ اصلی پست</a> را باز کنید و کد بالا را وارد کنید.</p>';
        }
      } else if (shipping.shipping_method) {
        html += '<p class="jto-shipping-help">کد رهگیری پس از تحویل مرسوله و ثبت آن توسط فروشگاه در این بخش نمایش داده می‌شود.</p>';
      }
      if (shipping.shipping_note) {
        html += '<div class="jto-shipping-note"><strong>یادداشت فروشگاه</strong><p>' +
          escapeHtml(shipping.shipping_note).replace(/\r?\n/g, "<br>") +
          "</p></div>";
      }
      html += "</section>";
    }

    if (hasDetails) {
      html +=
        '<div class="mb-3 bg-[#f7f8fa] dark:bg-gray-800 p-3 rounded-xl">نام: ' +
        escapeHtml(customer.full_name || "-") +
        "</div>";
      if (customer.address) {
        html +=
          '<div class="mb-3 bg-[#f7f8fa] dark:bg-gray-800 p-3 rounded-xl">آدرس: ' +
          escapeHtml(toPersianDigits(customer.address)) +
          "</div>";
      }
      if (customer.phone) {
        html +=
          '<div class="mb-3 bg-[#f7f8fa] dark:bg-gray-800 p-3 rounded-xl">تلفن: <a href="tel:' +
          escapeHtml(customer.phone) +
          '" class="text-primary font-bold">' +
          escapeHtml(toPersianDigits(customer.phone)) +
          "</a></div>";
      }
    }

    if (items.length) {
      html += '<h3 class="font-bold mt-4 mb-3">محصولات سفارش</h3>';
      html += '<ul class="space-y-2">';
      items.forEach(function (item) {
        var thumbUrl = (item.image && item.image.thumbnail) || "";
        var itemSubtotal = (item.subtotal && item.subtotal.formatted) || "";
        var attrsText = "";
        if (item.attributes && item.attributes.length) {
          attrsText = item.attributes
            .map(function (a) {
              return toPersianDigits(a.name) + ": " + toPersianDigits(a.value);
            })
            .join(" | ");
        }

        html +=
          '<li class="border dark:border-gray-700 rounded-2xl bg-gray-50 dark:bg-gray-800 p-5">';
        html += '  <div class="flex gap-3 mb-3">';
        if (thumbUrl) {
          html +=
            '    <img src="' +
            escapeHtml(thumbUrl) +
            '" alt="' +
            escapeHtml(item.product_name) +
            '" class="jto-item-image" style="width:56px;height:56px;border-radius:12px;object-fit:cover;flex-shrink:0;" />';
        }
        html += '    <div class="flex-1">';
        html +=
          '      <span class="text-sm text-gray-600 dark:text-gray-300">نام محصول: </span>';
        html +=
          '      <div class="font-bold text-base mt-1">' +
          escapeHtml(toPersianDigits(item.product_name)) +
          "</div>";
        if (attrsText) {
          html +=
            '      <div class="jto-chip mt-1">' +
            escapeHtml(attrsText) +
            "</div>";
        }
        html += "    </div>";
        html += "  </div>";
        html += '  <div class="jto-row-wrap text-sm">';
        html +=
          '    <span>تعداد: <span class="font-medium">' +
          escapeHtml(toPersianDigits(item.quantity)) +
          "</span></span>";
        html +=
          '    <span>قیمت: <span class="font-bold text-primary">' +
          escapeHtml(itemSubtotal) +
          "</span></span>";
        html += "  </div>";
        html += "</li>";
      });
      html += "</ul>";
    }

    html += "</div>";

    var resultArea = qs(container, "#jto-result-area");
    resultArea.innerHTML = html;
    var payTimer = qs(resultArea, "[data-jto-pay-timer]");
    if (payTimer) {
      var expiresAt = Number(payTimer.dataset.expires || 0);
      var payButton = qs(resultArea, ".jto-pay-again__button");
      var paintPayTimer = function () {
        var left = Math.max(0, expiresAt - Math.floor(Date.now() / 1000));
        payTimer.textContent = left > 0
          ? "مهلت باقی‌مانده: " + toPersianDigits(String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0"))
          : "مهلت پرداخت به پایان رسیده است";
        if (left < 1 && payButton) payButton.hidden = true;
      };
      paintPayTimer();
      var payTimerInterval = window.setInterval(function () {
        if (!document.documentElement.contains(payTimer)) { window.clearInterval(payTimerInterval); return; }
        paintPayTimer();
        if (expiresAt <= Math.floor(Date.now() / 1000)) window.clearInterval(payTimerInterval);
      }, 1000);
    }

    var searchWrap = qs(container, "#jto-search-wrap");
    if (searchWrap) {
      searchWrap.style.display = "none";
    }

    qs(resultArea, "#jto-back-to-search").addEventListener(
      "click",
      function () {
        resultArea.innerHTML = "";
        if (searchWrap) {
          searchWrap.style.display = "";
        }
      },
    );

    bindResultEvents(resultArea);
  }

  function getCarrierInfo(companyName, trackingCode) {
    if (!companyName || !trackingCode) {
      return null;
    }
    var name = companyName.trim();
    var carrier = CARRIERS[name];
    if (!carrier && (name.indexOf("پست") !== -1 || /\bpost\b/i.test(name))) {
      carrier = CARRIERS["پست"];
    }
    if (!carrier) {
      return null;
    }
    return {
      url: carrier.url.replace("%CODE%", encodeURIComponent(trackingCode)),
      color: carrier.color || "#7c3aed",
    };
  }

  function bindResultEvents(resultArea) {
    qsa(resultArea, ".jto-item-image").forEach(function (img) {
      img.addEventListener("error", function () {
        img.style.display = "none";
      });
    });

    qsa(resultArea, "[data-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var text = btn.getAttribute("data-copy");
        copyToClipboard(text)
          .then(function () {
            var original = btn.textContent;
            btn.textContent = "کپی شد ✓";
            setTimeout(function () {
              btn.textContent = original;
            }, 1800);
          })
          .catch(function () {});
      });
    });
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  }
})();

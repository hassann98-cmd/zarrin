/* تسویه‌حساب اصلی: انتخاب/ویرایش آدرس‌های ذخیره‌شده و فرم modal برای افزودن آدرس.
   استان و شهر به‌صورت لیست انتخابی با جستجو (سبک iPhone) هستند؛ شهر بعد از
   انتخاب استان لود می‌شود. مشخصات (نام/نام خانوادگی/تلفن) از حساب خوانده شده
   و در صورت نیاز قابل ویرایش است؛ اولویت با شمارهٔ واردشده در OTP است.
   بدون جاوااسکریپت، فرم تسویه‌حساب از قبل با آدرس ذخیره‌شده پر است. */
(function () {
  "use strict";

  // Prevent silent default-address hydration from scheduling a second checkout
  // refresh alongside WooCommerce's own initial update_order_review request.
  var suppressInitialAddressCheckoutRefresh = false;

  function field(id) {
    return document.getElementById(id);
  }

  function asciiPhoneDigits(value) {
    return String(value == null ? "" : value).replace(/[۰-۹٠-٩]/g, function (digit) {
      return String("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩".indexOf(digit) % 10);
    });
  }

  function normalizeMobile(value) {
    var normalized = asciiPhoneDigits(value).replace(/[\s()\-]+/g, "");
    if (/^09[0-9]{9}$/.test(normalized)) return normalized;
    if (/^\+989[0-9]{9}$/.test(normalized)) return "0" + normalized.slice(3);
    return "";
  }

  function normalizeEnteredPostcode(field) {
    if (!field) return;
    var value = String(field.value || "");
    var compact = value.replace(/[\s\-‌]+/g, "");
    if (compact !== value) field.value = compact;
  }

  function splitFullName(value) {
    var normalized = String(value == null ? "" : value).replace(/\s+/g, " ").trim();
    var splitAt = normalized.indexOf(" ");
    return splitAt < 0 ? [normalized, ""] : [normalized.slice(0, splitAt), normalized.slice(splitAt + 1).trim()];
  }

  function syncFullNameControl(input) {
    if (!input) return;
    var parts = splitFullName(input.value);
    var modal = input.getAttribute("data-jluxe-full-name") === "modal";
    var scope = modal ? input.closest("[data-jluxe-identity-wrapper]") : document;
    var first = modal && scope ? scope.querySelector('[data-jluxe-identity-field="first_name"]') : field("billing_first_name");
    var last = modal && scope ? scope.querySelector('[data-jluxe-identity-field="last_name"]') : field("billing_last_name");
    if (first) first.value = parts[0];
    if (last) last.value = parts[1];
    var billingFirst = field("billing_first_name");
    var billingLast = field("billing_last_name");
    if (billingFirst && billingFirst !== first) billingFirst.value = parts[0];
    if (billingLast && billingLast !== last) billingLast.value = parts[1];
  }

  function setCombinedName(scope, firstName, lastName) {
    if (!scope) return;
    var input = scope.querySelector('[data-jluxe-full-name="modal"], [data-jluxe-full-name="checkout"]');
    if (input) input.value = [firstName, lastName].map(function (part) { return String(part || "").trim(); }).filter(Boolean).join(" ");
  }

  function setCheckoutFullName(firstName, lastName) {
    var input = field("jluxe_billing_full_name") || document.querySelector('[data-jluxe-full-name="checkout"]');
    if (!input) return;
    input.value = [firstName, lastName].map(function (part) { return String(part || "").trim(); }).filter(Boolean).join(" ");
  }

  function updateCheckoutDisclosureLabel(button, expanded) {
    if (!button) return;
    if (!button.dataset.jluxeDisclosureClosedLabel) {
      var current = String(button.textContent || "").trim().replace(/^[+＋−-]\s*/, "").replace(/^بستن\s*/, "").replace(/^[+＋−-]\s*/, "").trim();
      button.dataset.jluxeDisclosureClosedLabel = current.indexOf("افزودن ") === 0 ? "+ " + current : "+ افزودن " + current;
    }
    var closed = button.dataset.jluxeDisclosureClosedLabel;
    var subject = closed.replace(/^[+＋−-]\s*/, "").replace(/^افزودن\s*/, "").replace(/\s*\(اختیاری\)$/, "").trim();
    button.textContent = expanded ? "− بستن " + subject : closed;
  }

  function revealOptionalGroupFor(input) {
    var group = input && input.closest("[data-jluxe-optional-group]");
    if (!group) return;
    var button = document.querySelector('[data-jluxe-optional-toggle][aria-controls="' + group.id + '"]');
    if (!button) return;
    group.hidden = false;
    button.setAttribute("aria-expanded", "true");
    updateCheckoutDisclosureLabel(button, true);
  }

  function mobileInputHasImmediateError(value) {
    var compact = asciiPhoneDigits(value).replace(/[\s()\-]+/g, "");
    return /[^0-9+]/.test(compact) || compact.length > 13 || compact.indexOf("+") > 0 || (compact.match(/\+/g) || []).length > 1;
  }

  function mobileErrorElement(input, messageText) {
    var row = input.closest(".form-row") || input.parentElement;
    var error = row && row.querySelector("[data-jluxe-phone-error]");
    if (!error && row) {
      error = document.createElement("span");
      error.setAttribute("data-jluxe-phone-error", "");
      error.className = "jluxe-phone-error";
      error.hidden = true;
      row.appendChild(error);
    }
    if (error) {
      error.textContent = messageText || "تلفن معتبر نیست";
      error.setAttribute("role", "alert");
    }
    return error;
  }

  function setMobileError(input, invalid, messageText) {
    var error = mobileErrorElement(input, messageText);
    if (error) error.hidden = !invalid;
    input.setAttribute("aria-invalid", invalid ? "true" : "false");
  }

  function handleMobileInput(input) {
    if (!input) return;
    var asciiValue = asciiPhoneDigits(input.value);
    if (input.value !== asciiValue) input.value = asciiValue;
    var normalized = normalizeMobile(asciiValue);
    if (normalized) {
      input.value = normalized;
      setMobileError(input, false);
    } else {
      setMobileError(input, mobileInputHasImmediateError(asciiValue));
    }
  }

  function validateMobileField(input, messageText) {
    if (!input) return true;
    var raw = asciiPhoneDigits(input.value).trim();
    var normalized = normalizeMobile(raw);
    var valid = !raw || !!normalized;
    if (normalized) input.value = normalized;
    setMobileError(input, !valid, messageText);
    return valid;
  }

  function setField(id, value) {
    var el = field(id);
    if (!el) return;
    var nextValue = value == null ? "" : String(value);
    if (id === "billing_phone") nextValue = normalizeMobile(nextValue) || nextValue;
    if (String(el.value || "") === nextValue) return;
    el.value = nextValue;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /* هماهنگی فوریِ استان/شهر برای مواردی که کاربر صراحتاً ویرایش می‌کند.
     انتخاب‌گر محلیِ woocommerce.js هم‌زمان و synchronous گزینه‌های شهر را
     بازسازی می‌کند؛ polling/timeout قدیمی باعث رویدادهای تکراری و انتخاب
     دیرهنگامِ شهرِ نامرتبط می‌شد. خطای Select2 نباید cascade بومی را متوقف کند. */
  function normalizeLocationName(value) {
    return String(value == null ? "" : value)
      .replace(/[يى]/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/[\u200c\u200f\u200e\s]+/g, " ")
      .trim()
      .toLowerCase();
  }

  function optionValueForLocation(select, value, label) {
    if (!select) return "";
    var candidates = [value, label].map(normalizeLocationName).filter(Boolean);
    if (!candidates.length) return "";
    var options = Array.prototype.slice.call(select.options || []);
    var byValue = options.find(function (option) {
      return candidates.indexOf(normalizeLocationName(option.value)) !== -1;
    });
    if (byValue) return byValue.value;
    var byLabel = options.find(function (option) {
      return candidates.indexOf(normalizeLocationName(option.textContent)) !== -1;
    });
    return byLabel ? byLabel.value : "";
  }

  function applyStateCity(state, city, stateName, cityName) {
    if (window.jluxeLocationPicker && typeof window.jluxeLocationPicker.setSavedLocation === "function") {
      return window.jluxeLocationPicker.setSavedLocation({ state: state, stateName: stateName, city: city, cityName: cityName });
    }
    var stateEl = field("billing_state");
    var cityEl = field("billing_city");
    if (!stateEl) return;
    var previousStateValue = String(stateEl.value || "");
    var stateValue = optionValueForLocation(stateEl, state, stateName);
    stateEl.value = stateValue;
    try { if (window.jQuery) window.jQuery(stateEl).trigger("change.select2"); } catch (e) { /* optional SelectWoo */ }
    // Tell the checkout cascade this change came from an explicitly selected
    // saved address, not silent browser autofill that should be rejected.
    if (stateValue) {
      stateEl.dispatchEvent(new CustomEvent("jluxe:apply-saved-location", {
        bubbles: true,
        detail: { city: city, cityName: cityName },
      }));
    }
    try {
      if (window.jQuery) window.jQuery(stateEl).trigger("select2:select");
    } catch (e) { /* پلاگین اختیاری است؛ جریان native را ادامه می‌دهیم. */ }
    if (previousStateValue !== String(stateEl.value || "")) {
      try {
        stateEl.dispatchEvent(new Event("change", { bubbles: true }));
      } catch (e) { /* مقدار استان حفظ شود، حتی اگر افزونه خطا بدهد. */ }
    }
    if (!cityEl) return;
    var previousCityValue = String(cityEl.value || "");
    var cityValue = optionValueForLocation(cityEl, city, cityName);
    if (!cityValue) {
      // Older/custom city datasets can store an ID that is no longer present
      // in the province's current option list. Keep the saved human-readable
      // city as a valid select option instead of silently blanking checkout.
      var savedCityName = String(cityName == null ? "" : cityName).trim();
      var storedCityValue = String(city == null ? "" : city).trim();
      var savedCityValue = savedCityName || (/^\d+$/.test(storedCityValue) ? "" : storedCityValue);
      if (savedCityValue) {
        var savedCityOption = document.createElement("option");
        savedCityOption.value = savedCityValue;
        savedCityOption.textContent = savedCityName || savedCityValue;
        savedCityOption.setAttribute("data-jluxe-saved-location", "");
        cityEl.appendChild(savedCityOption);
        cityValue = savedCityOption.value;
      }
    }
    cityEl.value = cityValue;
    if (cityValue && stateEl.value) cityEl.disabled = false;
    try { if (window.jQuery) window.jQuery(cityEl).trigger("change.select2"); } catch (e) { /* optional SelectWoo */ }
    if (previousCityValue !== String(cityEl.value || "")) {
      try {
        cityEl.dispatchEvent(new Event("change", { bubbles: true }));
      } catch (e) { /* یکپارچگی فرم نباید به افزونه وابسته باشد. */ }
    }
  }

  function normalizeLegacyPostcode(address) {
    if (!address) return address;
    var normalized = Object.assign({}, address);
    if (String(normalized.postcode == null ? "" : normalized.postcode).trim() === "1111111111") {
      normalized.postcode = "";
    }
    return normalized;
  }

  function applyAddress(address, prefix) {
    if (!address) return;
    address = normalizeLegacyPostcode(address);
    // Country must be settled before the province/city transaction. WooCommerce
    // resets both location fields when country changes; an unchanged IR value
    // must not emit a redundant change event.
    var countryField = field(prefix + "_country");
    var countryValue = String(address.country || "IR");
    if (countryField && String(countryField.value || "") !== countryValue) {
      countryField.value = countryValue;
      countryField.dispatchEvent(new Event("change", { bubbles: true }));
    }
    setField(prefix + "_first_name", address.first_name);
    setField(prefix + "_last_name", address.last_name);
    if (prefix === "billing") setCheckoutFullName(address.first_name, address.last_name);
    setField(prefix + "_company", address.company);
    setField(prefix + "_address_1", address.address_1);
    setField(prefix + "_address_2", address.address_2);
    // انتخاب آدرس ذخیره‌شده باید استان و شهر همان نشانی را هم در فیلدهای
    // checkout اعمال کند؛ cascade شهر به‌صورت synchronous پس از انتخاب استان
    // فهرست شهرهای همان استان را می‌سازد.
    if (prefix === "billing") {
      applyStateCity(address.state, address.city, address.state_name, address.city_name);
    }
    var postcodeInput = field(prefix + "_postcode");
    setField(prefix + "_postcode", address.postcode);
    if (prefix === "billing") {
      setField("billing_phone", address.phone);
      setField("billing_landline", address.landline);
    }
  }

  function installCheckoutAddressThrottle() {
    var form = document.querySelector("form.checkout");
    if (!form || form.dataset.jluxeAddressThrottle === "1") return;
    form.dataset.jluxeAddressThrottle = "1";

    // Coalesce text-entry changes only. Province/city select changes must
    // bubble immediately so shipping plugins can observe province→city.
    var inputSelector = [
      'form.checkout :is(input, textarea)[name="billing_postcode"]',
      'form.checkout :is(input, textarea)[name="shipping_postcode"]',
      'form.checkout :is(input, textarea)[name="billing_address_1"]',
      'form.checkout :is(input, textarea)[name="shipping_address_1"]',
    ].join(", ");
    var delay = 250;
    var pending = new Map();
    var lastSent = new WeakMap();
    var timer = null;
    var replaying = false;

    function bindTextFieldStops() {
      form.querySelectorAll(inputSelector).forEach(function (input) {
        if (input.dataset.jluxeNoTotalsRefresh === "1") return;
        input.dataset.jluxeNoTotalsRefresh = "1";
        input.addEventListener("change", function (event) {
          // Let validation and field-level listeners run, but keep WooCommerce's
          // delegated checkout updater from treating address/postcode text as shipping input.
          event.stopPropagation();
        });
      });
    }

    function queueChange(target, wait) {
      pending.set(target, true);
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(flushChanges, typeof wait === "number" ? wait : delay);
    }

    function flushChanges() {
      timer = null;
      var targets = Array.from(pending.keys()).filter(function (target) {
        return target.isConnected && form.contains(target);
      });
      pending.clear();
      // Replay a trailing change for local field validation only. Bound inputs
      // stop it at the control before it can reach WooCommerce's form handler.
      replaying = true;
      targets.forEach(function (target) {
        lastSent.set(target, String(target.value || ""));
        target.dispatchEvent(new Event("change", { bubbles: true }));
      });
      replaying = false;
    }

    document.addEventListener("input", function (event) {
      if (!event.target || !event.target.matches || !event.target.matches(inputSelector)) return;
      queueChange(event.target);
    }, true);

    form.addEventListener("change", function (event) {
      var target = event.target;
      if (!target || !target.matches || !target.matches(inputSelector)) return;
      if (suppressInitialAddressCheckoutRefresh) {
        // Target listeners (including province→city reconstruction) have
        // already run; stop only the bubbling duplicate checkout refresh.
        event.stopImmediatePropagation();
        event.stopPropagation();
        return;
      }
      if (replaying) {
        // Fallback for a dynamically replaced input that has not yet been rebound.
        event.stopPropagation();
        return;
      }
      var value = String(target.value || "");
      if (!pending.has(target) && lastSent.has(target) && lastSent.get(target) === value) {
        event.stopImmediatePropagation();
        event.stopPropagation();
        return;
      }
      // Let the user/plugin update the control immediately, but defer all
      // change listeners (including WooCommerce's update_checkout handler).
      event.stopImmediatePropagation();
      event.stopPropagation();
      // Debounce only typed text fields. Select changes bypass this throttle
      // entirely so province/city and transport-plugin listeners run immediately.
      queueChange(target, delay);
    }, false);
    bindTextFieldStops();
    if (window.jQuery) window.jQuery(document.body).on("updated_checkout.jluxeAddressNoRefresh", bindTextFieldStops);
  }

  function normalizeCheckoutMobileInput(input) {
    if (!input) return;
    var asciiValue = asciiPhoneDigits(input.value);
    var normalized = normalizeMobile(asciiValue);
    input.value = normalized || asciiValue;
  }

  function installCheckoutNameAndPhoneInputs() {
    document.querySelectorAll('[data-jluxe-full-name]').forEach(syncFullNameControl);
    document.querySelectorAll("form.checkout #billing_phone").forEach(normalizeCheckoutMobileInput);
    document.addEventListener("input", function (event) {
      var target = event.target;
      if (target && target.matches && target.matches("[data-jluxe-full-name]")) syncFullNameControl(target);
      if (target && target.id === "billing_phone") normalizeCheckoutMobileInput(target);
    });
    document.addEventListener("change", function (event) {
      var target = event.target;
      if (target && target.matches && target.matches("[data-jluxe-full-name]")) syncFullNameControl(target);
      if (target && target.id === "billing_phone") normalizeCheckoutMobileInput(target);
    });
    document.addEventListener("submit", function (event) {
      var formElement = event.target;
      if (!formElement || !formElement.matches || !formElement.matches("form.checkout")) return;
      if (formElement.querySelector('[data-jluxe-address-option]:checked')) return;
      formElement.querySelectorAll('[data-jluxe-full-name="checkout"]').forEach(function (input) {
        if (input.hidden || input.closest("[hidden]")) return;
        var style = window.getComputedStyle ? window.getComputedStyle(input) : null;
        if (style && (style.display === "none" || style.visibility === "hidden")) return;
        syncFullNameControl(input);
      });
    }, true);
  }

  function installOptionalCheckoutFields() {
    document.querySelectorAll("[data-jluxe-optional-group]").forEach(function (group) {
      var button = document.querySelector('[data-jluxe-optional-toggle][aria-controls="' + group.id + '"]');
      if (!button || button.dataset.jluxeOptionalBound === "1") return;
      var hasValue = Array.prototype.some.call(group.querySelectorAll("input, textarea, select"), function (input) {
        return String(input.value || "").trim() !== "";
      });
      var expanded = button.getAttribute("aria-expanded") === "true" || hasValue;
      group.hidden = !expanded;
      button.setAttribute("aria-expanded", expanded ? "true" : "false");
      updateCheckoutDisclosureLabel(button, expanded);
      button.dataset.jluxeOptionalBound = "1";
      button.addEventListener("click", function () {
        var open = group.hidden;
        group.hidden = !open;
        button.setAttribute("aria-expanded", open ? "true" : "false");
        updateCheckoutDisclosureLabel(button, open);
      });
      group.addEventListener("input", function (event) {
        if (!String((event.target || {}).value || "").trim()) return;
        group.hidden = false;
        button.setAttribute("aria-expanded", "true");
        updateCheckoutDisclosureLabel(button, true);
      });
    });
  }

  function installCheckoutPostcodeDisclosure() {
    var row = document.getElementById("billing_postcode_field");
    if (!row || row.dataset.jluxePostcodeBound === "1") return;
    row.dataset.jluxePostcodeBound = "1";
    var input = row.querySelector("input");
    var toggleRow = document.createElement("p");
    toggleRow.className = "form-row form-row-wide jluxe-checkout-postcode-toggle-row";
    toggleRow.setAttribute("data-priority", "39");
    var button = document.createElement("button");
    button.type = "button";
    button.className = "jluxe-checkout-postcode-toggle";
    button.textContent = "+ افزودن کد پستی (اختیاری)";
    button.setAttribute("aria-expanded", "false");
    toggleRow.appendChild(button);
    var manuallyOpened = false;
    var manuallyCollapsed = false;

    function currentPostcodeRow() {
      var current = document.getElementById("billing_postcode_field");
      if (current) {
        row = current;
        input = row.querySelector("input");
      }
      return row;
    }
    function placeToggleRow() {
      var postcodeRow = currentPostcodeRow();
      if (postcodeRow && postcodeRow.parentNode && (toggleRow.parentNode !== postcodeRow.parentNode || toggleRow.nextElementSibling !== postcodeRow)) {
        postcodeRow.parentNode.insertBefore(toggleRow, postcodeRow);
      }
    }
    function refresh() {
      var postcodeRow = currentPostcodeRow();
      placeToggleRow();
      normalizeEnteredPostcode(input);
      var hasValue = !!(input && String(input.value || "").trim());
      var expanded = manuallyOpened || (!manuallyCollapsed && hasValue);
      postcodeRow.hidden = !expanded;
      toggleRow.hidden = false;
      button.hidden = false;
      button.setAttribute("aria-expanded", expanded ? "true" : "false");
      updateCheckoutDisclosureLabel(button, expanded);
    }
    button.addEventListener("click", function () {
      var postcodeRow = currentPostcodeRow();
      if (!postcodeRow) return;
      if (postcodeRow.hidden) {
        manuallyOpened = true;
        manuallyCollapsed = false;
      } else {
        manuallyOpened = false;
        manuallyCollapsed = true;
      }
      refresh();
      postcodeRow = currentPostcodeRow();
      if (postcodeRow && !postcodeRow.hidden && input) input.focus();
    });
    document.addEventListener("input", function (event) {
      var postcodeRow = currentPostcodeRow();
      if (!postcodeRow || !input || event.target !== input || !postcodeRow.contains(input)) return;
      normalizeEnteredPostcode(input);
      manuallyCollapsed = false;
      refresh();
    });
    if (window.jQuery) {
      var $body = window.jQuery(document.body);
      $body.on("country_to_state_changing.jluxePostcodeDisclosure", function () {
        placeToggleRow();
        window.setTimeout(placeToggleRow, 0);
      });
      $body.on("updated_checkout.jluxePostcodeDisclosure", refresh);
    }
    refresh();
  }

  function init() {
    installCheckoutAddressThrottle();
    installCheckoutNameAndPhoneInputs();
    installOptionalCheckoutFields();
    installCheckoutPostcodeDisclosure();
    var selector = document.querySelector("[data-jluxe-address-selector]");
    if (!selector) return;

    var list = selector.querySelector("[data-jluxe-address-list]");
    var toggle = selector.querySelector("[data-jluxe-address-toggle]");
    var selectionStatus = selector.querySelector("[data-jluxe-address-selection-status]");
    var form = selector.querySelector("[data-jluxe-address-form]");
    var modal = selector.querySelector("[data-jluxe-address-modal]");
    var closeBtn = selector.querySelector("[data-jluxe-address-close]");
    var formTitle = selector.querySelector("[data-jluxe-address-form-title]");
    var saveBtn = selector.querySelector("[data-jluxe-address-save]");
    var status = selector.querySelector("[data-jluxe-address-status]");
    var inlineFields = selector.querySelector("[data-jluxe-inline-address-fields]");
    var hasSavedCardsAtLoad = selector.querySelectorAll("[data-jluxe-address-card]").length > 0;
    if (!hasSavedCardsAtLoad && inlineFields) {
      var billingFieldWrapper = document.querySelector("#customer_details .woocommerce-billing-fields__field-wrapper");
      if (billingFieldWrapper) inlineFields.appendChild(billingFieldWrapper);
      selector.classList.add("is-inline-address-entry");
      if (toggle) toggle.hidden = true;
    }
    var config = window.JLUXE_CHECKOUT_ADDRESS || {};

    /* ---------- همگام‌سازی هویت (نام/نام خانوادگی/تلفن) با فرم تسویه‌حساب ---------- */
    selector.querySelectorAll("[data-jluxe-identity-field]").forEach(function (input) {
      var name = input.getAttribute("data-jluxe-identity-field");
      var targetId =
        name === "first_name"
          ? "billing_first_name"
          : name === "last_name"
            ? "billing_last_name"
            : "billing_phone";
      if (name === "phone") {
        input.addEventListener("input", function () {
          handleMobileInput(input);
          setField(targetId, normalizeMobile(input.value) || asciiPhoneDigits(input.value));
        });
        input.addEventListener("blur", function () {
          validateMobileField(input);
          if (normalizeMobile(input.value)) setField(targetId, normalizeMobile(input.value));
        });
      } else {
        input.addEventListener("input", function () {
          setField(targetId, input.value);
        });
      }
    });

    /* ---------- استان/شهر: همان فیلدهای واقعی ووکامرس ----------
       cascade و همگام‌سازی SelectWoo را woocommerce.js مدیریت می‌کند؛ این ماژول
       مقادیر معتبر POST، session، Autofill یا انتخاب دستی را پاک نمی‌کند. */

    /* ---------- انتخاب آدرس ذخیره‌شده ---------- */
    function cards() {
      return Array.prototype.slice.call(selector.querySelectorAll("[data-jluxe-address-card]"));
    }

    function syncCardSelectionState() {
      cards().forEach(function (card) {
        var input = card.querySelector("[data-jluxe-address-option]");
        card.classList.toggle("is-selected", !!(input && input.checked));
      });
    }

    function select(card) {
      cards().forEach(function (c) {
        c.classList.toggle("is-selected", c === card);
      });
      var input = card.querySelector("[data-jluxe-address-option]");
      var addressType = input
        ? input.getAttribute("data-jluxe-address-type") || input.value
        : "";
      var dataEl = card.querySelector("[data-jluxe-address-data]");
      if (!dataEl) return;
      var address;
      try {
        address = JSON.parse(dataEl.textContent || "{}");
      } catch (e) {
        return;
      }
      if (selectionStatus) {
        selectionStatus.hidden = true;
        selectionStatus.textContent = "";
        selectionStatus.classList.remove("is-error");
      }
      address = syncSelectedIdentity(address);
      if (addressType === "billing") {
        applyAddress(address, "billing");
        var shipDifferent = field("ship-to-different-address-checkbox");
        if (!shipDifferent || !shipDifferent.checked) {
          applyAddress(address, "shipping");
        }
      } else if (addressType === "shipping") {
        // ship-to-different همیشه غیرفعال است (فیلتر woocommerce_ship_to_different_address_checkbox_enabled)،
        // پس ووکامرس برای ارسال از آدرس صورتحساب استفاده می‌کند. برای اینکه آدرس
        // انتخاب‌شده واقعاً روی سفارش اثر بگذارد، باید روی billing هم اعمال شود.
        applyAddress(address, "shipping");
        applyAddress(address, "billing");
        var shipCheckbox = field("ship-to-different-address-checkbox");
        if (shipCheckbox && !shipCheckbox.checked) {
          shipCheckbox.checked = true;
          shipCheckbox.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
    }

    // شناسهٔ آدرسی که در حال ویرایش است (null = آدرس جدید).
    var editingAddressId = null;
    var locationBeforeModal = null;
    var modalOpener = null;

    function captureManualLocation() {
      var stateEl = field("billing_state");
      var cityEl = field("billing_city");
      locationBeforeModal = {
        state: stateEl ? String(stateEl.value || "") : "",
        city: cityEl ? String(cityEl.value || "") : "",
      };
    }

    function restoreManualLocation() {
      if (!locationBeforeModal) return;
      applyStateCity(locationBeforeModal.state, locationBeforeModal.city);
      locationBeforeModal = null;
    }

    function getCardAddress(card) {
      var dataEl = card.querySelector("[data-jluxe-address-data]");
      if (!dataEl) return null;
      try {
        return normalizeLegacyPostcode(JSON.parse(dataEl.textContent || "{}"));
      } catch (e) {
        return null;
      }
    }

    function fillFormForEdit(address) {
      if (!address) return;
      address = normalizeLegacyPostcode(address);
      var fn = identityField("first_name");
      var fallbackFirstName = String((field("billing_first_name") || {}).value || (fn && fn.value) || "");
      if (fn) fn.value = String(address.first_name || "").trim() || fallbackFirstName;
      var ln = identityField("last_name");
      var fallbackLastName = String((field("billing_last_name") || {}).value || (ln && ln.value) || "");
      if (ln) ln.value = String(address.last_name || "").trim() || fallbackLastName;
      var ph = identityField("phone");
      var fallbackPhone = String((field("billing_phone") || {}).value || (ph && ph.value) || "");
      if (ph) ph.value = String(address.phone || "").trim() || fallbackPhone;
      setCombinedName(selector, fn ? fn.value : address.first_name, ln ? ln.value : address.last_name);
      var a1 = newField("address_1");
      if (a1) a1.value = address.address_1 || "";
      var pc = newField("postcode");
      if (pc) {
        pc.value = address.postcode || "";
      }
      var ll = newField("landline");
      if (ll) {
        ll.value = address.landline || "";
        if (String(ll.value || "").trim()) revealOptionalGroupFor(ll);
      }
      // Editing any saved address must load that record's own location, even
      // when a different card is currently selected. The province cascade runs
      // synchronously before the saved city is resolved against its options.
      applyStateCity(address.state, address.city, address.state_name, address.city_name);
      // همگام‌سازی هویت با فرم تسویه‌حساب.
      setField("billing_first_name", fn ? fn.value : address.first_name);
      setField("billing_last_name", ln ? ln.value : address.last_name);
      setField("billing_phone", ph ? ph.value : address.phone);
    }

    function bindCards() {
      cards().forEach(function (card) {
        var input = card.querySelector("[data-jluxe-address-option]");
        if (input && !input.dataset.jluxeBound) {
          input.dataset.jluxeBound = "1";
          input.addEventListener("change", function () {
            select(card);
          });
        }
        if (!card.dataset.jluxeBound) {
          card.dataset.jluxeBound = "1";
          card.addEventListener("click", function (event) {
            if (event.target.closest("input")) return;
            if (event.target.closest("[data-jluxe-address-edit], [data-jluxe-address-delete]")) return;
            var opt = card.querySelector("[data-jluxe-address-option]");
            if (opt && !opt.checked) {
              opt.checked = true;
              opt.dispatchEvent(new Event("change", { bubbles: true }));
            }
          });
        }
        var editBtn = card.querySelector("[data-jluxe-address-edit]");
        if (editBtn && !editBtn.dataset.jluxeBound) {
          editBtn.dataset.jluxeBound = "1";
          editBtn.addEventListener("click", function (event) {
            event.preventDefault();
            event.stopPropagation();
            var address = getCardAddress(card);
            if (!address) return;
            editingAddressId = address.id || null;
            captureManualLocation();
            fillFormForEdit(address);
            if (saveBtn) saveBtn.textContent = "ذخیره تغییرات";
            if (formTitle) formTitle.textContent = "ویرایش آدرس";
            setFormOpen(true);
            showStatus("", false);
          });
        }
        var deleteBtn = card.querySelector("[data-jluxe-address-delete]");
        if (deleteBtn && !deleteBtn.dataset.jluxeBound) {
          deleteBtn.dataset.jluxeBound = "1";
          // Keep destructive actions separate from radio activation and allow
          // native button focus so pointer and keyboard users get the same path.
          deleteBtn.addEventListener("click", function (event) {
            event.preventDefault();
            event.stopPropagation();
            var address = getCardAddress(card);
            if (!address || !address.id) return;
            // کلیک روی سطل زباله همان لحظه حذف را اجرا می‌کند؛ تأیید دوکلیکی
            // قبلی باعث می‌شد کاربر تصور کند دکمه کار نمی‌کند.
            // اگر ویرایشِ آدرس دیگری باز است، اول آن را ببند تا حذف در حالتِ
            // تمیز انجام شود (لیست بازسازی می‌شود و فرمِ ویرایش کهنه می‌ماند).
            if (editingAddressId) {
              editingAddressId = null;
              if (saveBtn) saveBtn.textContent = "ذخیره آدرس";
              setFormOpen(false);
            }
            deleteAddress(address.id);
          });
        }
      });
    }

    function showStatus(message, isError) {
      if (!status) return;
      status.textContent = message;
      status.hidden = !message;
      status.classList.toggle("is-error", !!isError);
    }

    function focusAddressError(message) {
      var text = String(message || "");
      var target = /استان/.test(text) ? field("billing_state")
        : /شهر/.test(text) ? field("billing_city")
        : /کد\s*پستی/.test(text) ? newField("postcode")
        : /تلفن|موبایل/.test(text) ? identityField("phone")
        : /نام/.test(text) ? selector.querySelector('[data-jluxe-full-name="modal"]')
        : /آدرس/.test(text) ? newField("address_1") : null;
      if (target && target.focus) target.focus();
    }

    function prefillNewRecipient() {
      [
        { key: "first_name", target: "billing_first_name" },
        { key: "last_name", target: "billing_last_name" },
        { key: "phone", target: "billing_phone" },
      ].forEach(function (entry) {
        var input = identityField(entry.key);
        var current = field(entry.target);
        if (input && current && String(current.value || "").trim()) input.value = current.value;
      });
      var first = identityField("first_name");
      var last = identityField("last_name");
      setCombinedName(selector, first && first.value, last && last.value);
    }

    function clearNewForm(keepLocation) {
      keepLocation = true === keepLocation;
      if (!form) return;
      form.querySelectorAll("[data-jluxe-new-field]").forEach(function (el) {
        el.value = "";
      });
      // New forms start empty, but a successful save must preserve the
      // just-selected billing province/city applied from its saved card.
      if (!keepLocation) {
        applyStateCity("", "");
      }
    }

    function setFormOpen(open) {
      if (!form || !toggle) return;
      var currentlyOpen = modal ? !modal.hidden : !form.hidden;
      if (currentlyOpen === open) {
        // The server hides the modal wrapper but intentionally leaves the
        // inner form visible for the no-JavaScript fallback. Always synchronize
        // both hidden states even when the wrapper already matches.
        form.hidden = !open;
        if (modal) modal.hidden = !open;
        if (document.body) document.body.classList.toggle("jluxe-address-dialog-open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        return;
      }
      if (open) modalOpener = document.activeElement && document.activeElement !== document.body ? document.activeElement : toggle;
      form.hidden = !open;
      if (modal) modal.hidden = !open;
      if (document.body) document.body.classList.toggle("jluxe-address-dialog-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        var fullNameInput = form.querySelector('[data-jluxe-full-name="modal"]');
        var modalPhone = identityField("phone");
        var stateTrigger = selector.querySelector('[data-jluxe-location-trigger="state"]');
        var emptyVisibleField = Array.prototype.slice.call(form.querySelectorAll('input:not([disabled]):not([type="hidden"]), select:not([disabled]):not([tabindex="-1"]), textarea:not([disabled])')).find(function (input) {
          return !input.hidden && !input.closest('[hidden]') && !input.closest('[aria-hidden="true"]') && !String(input.value || "").trim();
        });
        var focusTarget = fullNameInput && !String(fullNameInput.value || "").trim() ? fullNameInput
          : modalPhone && !String(modalPhone.value || "").trim() ? modalPhone
          : stateTrigger || emptyVisibleField || form.querySelector('button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]), a[href]');
        if (focusTarget && typeof focusTarget.focus === "function") focusTarget.focus();
      } else {
        var returnFocus = modalOpener && modalOpener.isConnected ? modalOpener : toggle;
        modalOpener = null;
        if (returnFocus && typeof returnFocus.focus === "function") returnFocus.focus();
      }
    }

    function activateInlineAddressEditor() {
      if (!inlineFields) return;
      var billingWrapper = document.querySelector("#customer_details .woocommerce-billing-fields__field-wrapper");
      var stateRow = form && form.querySelector("#billing_state_field");
      var cityRow = form && form.querySelector("#billing_city_field");
      if (billingWrapper) {
        if (stateRow) billingWrapper.insertBefore(stateRow, billingWrapper.querySelector("#billing_address_1_field") || null);
        if (cityRow) billingWrapper.insertBefore(cityRow, billingWrapper.querySelector("#billing_address_1_field") || null);
        inlineFields.appendChild(billingWrapper);
      }
      inlineFields.hidden = false;
      if (form) form.hidden = true;
      if (modal) modal.hidden = true;
      if (toggle) toggle.hidden = true;
      if (document.body) {
        document.body.classList.remove("jluxe-address-dialog-open");
        document.body.classList.add("jluxe-checkout-no-saved-addresses");
      }
      selector.classList.add("is-inline-address-entry");
    }

    function closeAddressModal() {
      editingAddressId = null;
      if (saveBtn) saveBtn.textContent = "ذخیره آدرس";
      if (formTitle) formTitle.textContent = "افزودن آدرس جدید";
      setFormOpen(false);
      if (selector.querySelector("[data-jluxe-address-option]:checked")) {
        restoreSelectedAddress();
        locationBeforeModal = null;
      } else {
        restoreManualLocation();
      }
    }

    function restoreSelectedAddress() {
      var checkedInput = selector.querySelector("[data-jluxe-address-option]:checked");
      if (checkedInput) {
        var checkedCard = checkedInput.closest("[data-jluxe-address-card]");
        if (checkedCard) select(checkedCard);
        return;
      }
      // If no saved address was deliberately chosen, closing/canceling the
      // editor must not leave its province, city, or address in checkout fields.
      [
        "billing_address_1", "billing_address_2", "billing_postcode",
        "shipping_address_1", "shipping_address_2", "shipping_postcode",
      ].forEach(function (id) {
        setField(id, "");
      });
    }

    // آکاردئون به‌صورت پیش‌فرض بسته است؛ بدون JS فرم باز می‌ماند تا
    // فیلدهای استان/شهر در دسترس باشند (پشتیبانی پیش‌رونده).
    setFormOpen(false);

    if (toggle) {
      toggle.addEventListener("click", function () {
        var isOpen = modal ? !modal.hidden : !form.hidden;
        if (!isOpen) {
          // Opening a new address starts blank and exits any previous edit.
          editingAddressId = null;
          if (selectionStatus) {
            selectionStatus.hidden = true;
            selectionStatus.textContent = "";
            selectionStatus.classList.remove("is-error");
          }
          if (saveBtn) saveBtn.textContent = "ذخیره آدرس";
          if (formTitle) formTitle.textContent = "افزودن آدرس جدید";
          captureManualLocation();
          clearNewForm();
          prefillNewRecipient();
          showStatus("", false);
          setFormOpen(true);
        } else {
          // Closing via the toggle is equivalent to the explicit close button.
          closeAddressModal();
        }
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener("click", closeAddressModal);
    }
    if (modal) {
      modal.addEventListener("click", function (event) {
        if (event.target === modal) closeAddressModal();
      });
      document.addEventListener("keydown", function (event) {
        if (modal.hidden) return;
        if (event.key === "Escape") {
          closeAddressModal();
          return;
        }
        if (event.key !== "Tab") return;
        var activeSelect2 = document.activeElement && document.activeElement.closest && document.activeElement.closest(".select2-container--open");
        if (activeSelect2) return;
        var focusable = Array.prototype.slice.call(form.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).filter(function (element) {
          return !element.closest("[hidden]") && element.getAttribute("aria-hidden") !== "true";
        });
        if (!focusable.length) {
          event.preventDefault();
          form.focus();
          return;
        }
        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || !form.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !form.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }, true);
    }

    function newField(name) {
      return selector.querySelector('[data-jluxe-new-field="' + name + '"]');
    }

    function identityField(name) {
      return selector.querySelector('[data-jluxe-identity-field="' + name + '"]');
    }

    // Keep the visible recipient identity and WooCommerce's submitted fields
    // aligned when a saved address is selected. Legacy addresses without a
    // recipient name/phone inherit the current visible account identity.
    function syncSelectedIdentity(address) {
      var selected = normalizeLegacyPostcode(address || {});
      [
        { key: "first_name", target: "billing_first_name" },
        { key: "last_name", target: "billing_last_name" },
        { key: "phone", target: "billing_phone" },
      ].forEach(function (entry) {
        var input = identityField(entry.key);
        var savedValue = String(selected[entry.key] || "").trim();
        if (input && savedValue) input.value = savedValue;
        var value = savedValue || (input ? String(input.value || "").trim() : "");
        selected[entry.key] = value;
        setField(entry.target, value);
      });
      setCombinedName(selector, selected.first_name, selected.last_name);
      setCheckoutFullName(selected.first_name, selected.last_name);
      return selected;
    }

    // نام نمایشی استان/شهر از روی گزینهٔ انتخاب‌شده (مقدارها ID عددی‌اند).
    function selectedOptionText(selectEl) {
      if (!selectEl || selectEl.selectedIndex < 0) return "";
      var opt = selectEl.options[selectEl.selectedIndex];
      return opt ? (opt.text || "").trim() : "";
    }

    function optionTextByValue(selectEl, value) {
      if (!selectEl || value == null || value === "") return "";
      for (var i = 0; i < selectEl.options.length; i++) {
        if (selectEl.options[i].value === String(value)) {
          return (selectEl.options[i].text || "").trim();
        }
      }
      return "";
    }

    // ارقام فارسی/عربی به لاتین تبدیل می‌شوند؛ وگرنه سرور آن‌ها را به‌عنوان
    // کاراکتر غیرعددی حذف می‌کند و کد پستی/تلفن خالی یا نامعتبر می‌شود.
    function toLatinDigits(value) {
      return String(value == null ? "" : value)
        .replace(/[۰-۹]/g, function (ch) {
          return String("۰۱۲۳۴۵۶۷۸۹".indexOf(ch));
        })
        .replace(/[٠-٩]/g, function (ch) {
          return String("٠١٢٣٤٥٦٧٨٩".indexOf(ch));
        });
    }

    function collectNewAddress() {
      var data = {};
      var fullNameInput = selector.querySelector('[data-jluxe-full-name="modal"]');
      if (fullNameInput) syncFullNameControl(fullNameInput);
      data.full_name = fullNameInput ? fullNameInput.value.trim() : "";
      // استان/شهر همان فیلدهای واقعی ووکامرس‌اند.
      var stateEl = field("billing_state");
      data.state = stateEl ? stateEl.value.trim() : "";
      data.state_name = selectedOptionText(stateEl);
      var cityEl = field("billing_city");
      data.city = cityEl ? cityEl.value.trim() : "";
      data.city_name = selectedOptionText(cityEl);
      ["address_1", "postcode", "landline"].forEach(function (name) {
        var el = newField(name);
        data[name] = el ? toLatinDigits(el.value.trim()) : "";
      });
      if (data.postcode === "1111111111") data.postcode = "";
      var fn = identityField("first_name");
      data.first_name = fn ? fn.value.trim() : "";
      var ln = identityField("last_name");
      data.last_name = ln ? ln.value.trim() : "";
      var ph = identityField("phone");
      data.phone = ph ? toLatinDigits(ph.value.trim()) : "";
      return data;
    }

    // ساخت خط نمایشی آدرس با اسم استان/شهر (نه ID عددی).
    function isNumericId(value) {
      return /^\d+$/.test(String(value || "").trim());
    }

    function buildAddressLine(address) {
      if (!address) return "";
      address = normalizeLegacyPostcode(address);
      var stateName = (address.state_name || "").trim();
      if (!stateName) {
        stateName = optionTextByValue(field("billing_state"), address.state);
      }
      var cityName = (address.city_name || "").trim();
      if (!cityName) {
        cityName = optionTextByValue(field("billing_city"), address.city);
      }
      var parts = [];
      // Legacy addresses (saved before city_name storage) may carry numeric
      // IDs like "1973". Showing the raw ID is worse than omitting it — the
      // name resolves once the user selects/edits the address and the city
      // select loads the right province's options.
      if (stateName) parts.push(stateName);
      else if (address.state && !isNumericId(address.state)) parts.push(String(address.state));
      if (cityName) parts.push(cityName);
      else if (address.city && !isNumericId(address.city)) parts.push(String(address.city));
      if (address.address_1) parts.push(String(address.address_1));
      if (address.address_2) parts.push(String(address.address_2));
      var line = parts.join("، ");
      if (address.postcode) {
        line += (line ? " — کد پستی " : "کد پستی ") + String(address.postcode);
      }
      return line;
    }

    function ensureList() {
      if (list && document.contains(list)) return list;
      // اگر لیست در DOM نیست (HTML قدیمی/کش)، آن را قبل از دکمهٔ آدرس جدید بساز.
      list = document.createElement("div");
      list.className = "jluxe-checkout-addresses__list";
      list.setAttribute("role", "radiogroup");
      list.setAttribute("aria-label", "انتخاب آدرس تحویل");
      list.setAttribute("data-jluxe-address-list", "");
      if (toggle && toggle.parentNode) {
        toggle.parentNode.insertBefore(list, toggle);
      } else {
        selector.appendChild(list);
      }
      return list;
    }

    function appendAddress(entry, selectIt, applySelectedAddress) {
      entry = Object.assign({}, entry || {}, { address: normalizeLegacyPostcode(entry && entry.address || {}) });
      var targetList = ensureList();
      var card = document.createElement("div");
      card.className = "jluxe-checkout-addresses__card" + (selectIt ? " is-selected" : "");
      card.setAttribute("data-jluxe-address-card", "");
      var input = document.createElement("input");
      input.type = "radio";
      input.name = "jluxe_saved_address";
      input.value = "address-" + String((entry.address && entry.address.id) || entry.type);
      input.id = "jluxe-saved-address-" + String((entry.address && entry.address.id) || entry.type);
      input.setAttribute("data-jluxe-address-type", entry.type);
      input.setAttribute("data-jluxe-address-option", "");
      if (selectIt) input.checked = true;
      var choice = document.createElement("label");
      choice.className = "jluxe-checkout-addresses__choice";
      choice.htmlFor = input.id;
      var radio = document.createElement("span");
      radio.className = "jluxe-checkout-addresses__radio";
      radio.setAttribute("aria-hidden", "true");
      var body = document.createElement("span");
      body.className = "jluxe-checkout-addresses__card-body";
      var label = document.createElement("span");
      label.className = "jluxe-checkout-addresses__card-label";
      label.textContent = entry.label;
      var line = document.createElement("span");
      line.className = "jluxe-checkout-addresses__card-line";
      line.textContent = buildAddressLine(entry.address) || entry.line;
      body.appendChild(label);
      body.appendChild(line);
      if (entry.phone) {
        var phone = document.createElement("span");
        phone.className = "jluxe-checkout-addresses__card-phone";
        phone.setAttribute("dir", "ltr");
        phone.textContent = entry.phone;
        body.appendChild(phone);
      }
      var actions = document.createElement("span");
      actions.className = "jluxe-checkout-addresses__actions";
      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "jluxe-checkout-addresses__action";
      editBtn.setAttribute("data-jluxe-address-edit", "");
      editBtn.setAttribute("aria-label", "ویرایش آدرس");
      editBtn.title = "ویرایش آدرس";
      editBtn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>';
      var deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className =
        "jluxe-checkout-addresses__action jluxe-checkout-addresses__action--danger";
      deleteBtn.setAttribute("data-jluxe-address-delete", "");
      deleteBtn.setAttribute("aria-label", "حذف آدرس");
      deleteBtn.title = "حذف آدرس";
      deleteBtn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
      actions.appendChild(editBtn);
      actions.appendChild(deleteBtn);
      var data = document.createElement("span");
      data.className = "jluxe-checkout-addresses__data";
      data.setAttribute("data-jluxe-address-data", "");
      data.hidden = true;
      data.textContent = JSON.stringify(entry.address);
      choice.appendChild(radio);
      choice.appendChild(body);
      card.appendChild(input);
      card.appendChild(choice);
      card.appendChild(actions);
      card.appendChild(data);
      targetList.appendChild(card);
      bindCards();
      if (selectIt && applySelectedAddress !== false) select(card);
    }

    function resolveAjaxUrl() {
      var ajaxUrl = config.ajaxUrl || "/wp-admin/admin-ajax.php";
      try {
        var parsed = new URL(ajaxUrl, window.location.href);
        if (parsed.protocol !== window.location.protocol) {
          parsed.protocol = window.location.protocol;
          ajaxUrl = parsed.toString();
        }
      } catch (e) {
        ajaxUrl = "/wp-admin/admin-ajax.php";
      }
      return ajaxUrl;
    }

    function resolveNonce() {
      return selector.getAttribute("data-jluxe-address-nonce") || config.nonce || "";
    }

    function parseAddressResponse(ok, status, text) {
      var json = null;
      try {
        json = JSON.parse(text);
      } catch (e) {
        json = null;
      }
      return { ok: ok, status: status, json: json, text: text };
    }

    function requestAddressAjax(ajaxUrl, params, callback) {
      function send(body, done) {
        if (window.fetch) {
          fetch(ajaxUrl, {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: body.toString(),
          })
            .then(function (res) {
              return res.text().then(function (text) {
                done(parseAddressResponse(res.ok, res.status, text));
              });
            })
            .catch(function () {
              // پاسخ شبکه مبهم است؛ عملیات تغییردهنده را از مسیر دیگری تکرار نکن.
              done(null);
            });
          return;
        }
        var xhr = new XMLHttpRequest();
        xhr.open("POST", ajaxUrl, true);
        xhr.setRequestHeader("Content-Type", "application/x-www-form-urlencoded");
        xhr.onload = function () {
          done(parseAddressResponse(xhr.status >= 200 && xhr.status < 300, xhr.status, xhr.responseText || ""));
        };
        xhr.onerror = function () {
          done(null);
        };
        xhr.send(body.toString());
      }

      function retryAfterNonceRefresh(expiredResponse) {
        var errorData = expiredResponse && expiredResponse.json && expiredResponse.json.data;
        if (!expiredResponse || expiredResponse.status !== 403 || !errorData || errorData.code !== "nonce_expired") {
          callback(expiredResponse);
          return;
        }
        var refreshParams = new URLSearchParams();
        refreshParams.set("action", "jluxe_refresh_checkout_address_nonce");
        send(refreshParams, function (refreshResponse) {
          var refreshData = refreshResponse && refreshResponse.json && refreshResponse.json.data;
          if (!refreshResponse || !refreshResponse.ok || !refreshResponse.json || !refreshResponse.json.success || !refreshData || !refreshData.nonce) {
            callback(expiredResponse);
            return;
          }
          var retryParams = new URLSearchParams(params.toString());
          retryParams.set("nonce", refreshData.nonce);
          selector.setAttribute("data-jluxe-address-nonce", refreshData.nonce);
          config.nonce = refreshData.nonce;
          // فقط یک بار retry می‌شود؛ پاسخ دوم مستقیم به caller می‌رود.
          send(retryParams, callback);
        });
      }

      send(new URLSearchParams(params.toString()), retryAfterNonceRefresh);
    }

    function deleteAddress(addressId) {
      var checkedBeforeDelete = selector.querySelector("[data-jluxe-address-option]:checked");
      var selectedCardBeforeDelete = checkedBeforeDelete && checkedBeforeDelete.closest("[data-jluxe-address-card]");
      var selectedAddressBeforeDelete = selectedCardBeforeDelete && getCardAddress(selectedCardBeforeDelete);
      var selectedAddressIdBeforeDelete = selectedAddressBeforeDelete && selectedAddressBeforeDelete.id
        ? String(selectedAddressBeforeDelete.id)
        : "";
      var body = new URLSearchParams();
      body.set("action", "jluxe_delete_checkout_address");
      body.set("nonce", resolveNonce());
      body.set("address_id", addressId);
      var ajaxUrl = resolveAjaxUrl();

      function onResult(result) {
        var json = result.json;
        if (json && json.success && json.data && Array.isArray(json.data.addresses)) {
          if (list) list.innerHTML = "";
          var selectedStillExists = selectedAddressIdBeforeDelete && selectedAddressIdBeforeDelete !== String(addressId)
            ? json.data.addresses.findIndex(function (entry) {
                return entry.address && String(entry.address.id || "") === selectedAddressIdBeforeDelete;
              })
            : -1;
          json.data.addresses.forEach(function (entry, index) {
            // Rebuild the radio list without reapplying saved data: deleting an
            // unrelated card must not overwrite the customer's live checkout
            // edits or silently refill province/city.
            appendAddress(entry, index === selectedStillExists, false);
          });
          if (selectedStillExists >= 0 && selectionStatus) {
            selectionStatus.hidden = true;
            selectionStatus.textContent = "";
            selectionStatus.classList.remove("is-error");
          }
          if (selectedStillExists === -1) {
            [
              "billing_address_1", "billing_address_2", "billing_postcode",
              "shipping_address_1", "shipping_address_2", "shipping_postcode",
            ].forEach(function (id) {
              setField(id, "");
            });
            applyStateCity("", "");
            if (json.data.addresses.length > 0 && selectionStatus) {
              selectionStatus.textContent = "آدرس انتخاب‌شده حذف شد؛ لطفاً یک نشانی باقی‌مانده را انتخاب کنید.";
              selectionStatus.hidden = false;
              selectionStatus.classList.add("is-error");
            }
          }
          if (json.data.addresses.length === 0) {
            clearNewForm(false);
            activateInlineAddressEditor();
          }
          showStatus("آدرس حذف شد.", false);
        } else if (json && json.data && json.data.message) {
          showStatus(json.data.message, true);
        } else {
          showStatus("حذف آدرس ناموفق بود؛ دوباره تلاش کنید.", true);
        }
      }

      requestAddressAjax(ajaxUrl, body, function (result) {
        if (!result) {
          showStatus("ارتباط با سرور ناموفق بود؛ وضعیت درخواست مشخص نیست. برای جلوگیری از حذف تکراری، دوباره خودکار تلاش نشد.", true);
          return;
        }
        onResult(result);
      });
    }

    var modalPostcode = selector.querySelector('[data-jluxe-new-field="postcode"]');
    if (modalPostcode) modalPostcode.addEventListener("input", function () { normalizeEnteredPostcode(modalPostcode); });
    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        var data = collectNewAddress();
        // اعتبارسنجی سمت کلاینت: نام، نام خانوادگی، استان، شهر، موبایل و آدرس دقیق الزامی‌اند.
        if (!data.first_name || !data.last_name) {
          showStatus("لطفاً نام و نام خانوادگی کامل را وارد کنید.", true);
          var fullNameInput = selector.querySelector('[data-jluxe-full-name="modal"]');
          if (fullNameInput) fullNameInput.focus();
          return;
        }
        if (!data.state) {
          showStatus("ابتدا استان را انتخاب کنید.", true);
          var stateTrigger = selector.querySelector('[data-jluxe-location-trigger="state"]');
          var stateField = selector.querySelector("#billing_state");
          var stateFocusTarget = stateTrigger || stateField;
          if (stateFocusTarget && stateFocusTarget.focus) stateFocusTarget.focus();
          return;
        }
        if (!data.city) {
          showStatus("لطفاً شهر را انتخاب کنید.", true);
          var cityTrigger = selector.querySelector('[data-jluxe-location-trigger="city"]');
          var cityField = selector.querySelector("#billing_city");
          var cityFocusTarget = cityTrigger || cityField;
          if (cityFocusTarget && cityFocusTarget.focus) cityFocusTarget.focus();
          return;
        }
        var phoneInput = identityField("phone");
        var normalizedPhone = normalizeMobile(data.phone);
        if (!normalizedPhone) {
          if (phoneInput) {
            setMobileError(phoneInput, true);
            phoneInput.focus();
            showStatus("", false);
          } else {
            showStatus("تلفن معتبر نیست", true);
          }
          return;
        }
        data.phone = normalizedPhone;
        if (phoneInput) {
          phoneInput.value = normalizedPhone;
          validateMobileField(phoneInput);
        }
        if (!data.address_1) {
          showStatus("وارد کردن آدرس الزامی است.", true);
          var addrEl = newField("address_1");
          if (addrEl) addrEl.focus();
          return;
        }
        showStatus("", false);
        saveBtn.disabled = true;
        saveBtn.setAttribute("aria-busy", "true");
        saveBtn.classList.add("is-loading");
        var body = new URLSearchParams();
        body.set("action", "jluxe_save_checkout_address");
        body.set("nonce", resolveNonce());
        if (editingAddressId) {
          body.set("address_id", editingAddressId);
        }
        Object.keys(data).forEach(function (key) {
          body.set(key, data[key]);
        });
        var ajaxUrl = resolveAjaxUrl();

        function handleResult(result) {
          var json = result.json;
          if (json && json.success && json.data && Array.isArray(json.data.addresses)) {
            if (list) list.innerHTML = "";
            // دقیقاً همان آدرسی که ذخیره شد انتخاب می‌شود (سرور شناسه‌اش را
            // برمی‌گرداند)؛ نه لزوماً آخرین آیتم لیست.
            var savedId = json.data.saved_id || "";
            var savedIdx = -1;
            if (savedId) {
              savedIdx = json.data.addresses.findIndex(function (entry) {
                return entry.address && entry.address.id === savedId;
              });
            }
            if (savedIdx === -1) savedIdx = json.data.addresses.length - 1;
            json.data.addresses.forEach(function (entry, idx) {
              appendAddress(entry, idx === savedIdx);
            });
            if (document.body) document.body.classList.remove("jluxe-checkout-no-saved-addresses");
            if (inlineFields) inlineFields.hidden = true;
            clearNewForm(true);
            setFormOpen(false);
            locationBeforeModal = null;
            editingAddressId = null;
            if (saveBtn) saveBtn.textContent = "ذخیره آدرس";
            if (formTitle) formTitle.textContent = "افزودن آدرس جدید";
            showStatus("آدرس ذخیره شد.", false);
          } else if (json && json.data && json.data.message) {
            showStatus(json.data.message, true);
            focusAddressError(json.data.message);
          } else if (!result.ok) {
            showStatus("خطای سرور (" + result.status + ")؛ دوباره تلاش کنید.", true);
            focusAddressError("آدرس");
          } else {
            showStatus("ذخیرهٔ آدرس ناموفق بود؛ دوباره تلاش کنید.", true);
            focusAddressError("آدرس");
          }
          saveBtn.disabled = false;
          saveBtn.removeAttribute("aria-busy");
          saveBtn.classList.remove("is-loading");
        }

        requestAddressAjax(ajaxUrl, body, function (result) {
          if (!result) {
            showStatus("ارتباط با سرور ناموفق بود؛ وضعیت درخواست مشخص نیست. برای جلوگیری از ذخیرهٔ تکراری، دوباره خودکار تلاش نشد.", true);
            saveBtn.disabled = false;
            saveBtn.removeAttribute("aria-busy");
            saveBtn.classList.remove("is-loading");
            return;
          }
          handleResult(result);
        });
      });
    }

    // اصلاح خط کارت‌های رندرشده با PHP تا استان/شهر با اسم نمایش داده شوند (نه ID).
    cards().forEach(function (card) {
      var address = getCardAddress(card);
      var lineEl = card.querySelector(".jluxe-checkout-addresses__card-line");
      if (address && lineEl) {
        var fixed = buildAddressLine(address);
        if (fixed) lineEl.textContent = fixed;
      }
    });

    bindCards();
    // The checked native radio is the selection source of truth. Normalize stale
    // card classes (e.g. markup restored by a cache or a third-party script).
    syncCardSelectionState();

    // آدرس پیش‌فرض و مکان ذخیره‌شده‌اش را روی checkout اعمال می‌کنیم؛
    // applyStateCity فهرست شهر را از cascade استان بازسازی و مقدار legacy را حفظ می‌کند.
    var checkedInput = selector.querySelector("[data-jluxe-address-option]:checked");
    if (checkedInput) {
      var checkedCard = checkedInput.closest("[data-jluxe-address-card]");
      if (checkedCard) {
        var initialState = field("billing_state");
        var initialCity = field("billing_city");
        var stateBeforeSelection = initialState ? String(initialState.value || "") : "";
        var cityBeforeSelection = initialCity ? String(initialCity.value || "") : "";
        var pickerOwnsRefresh = !!(window.jluxeLocationPicker && typeof window.jluxeLocationPicker.setSavedLocation === "function");
        suppressInitialAddressCheckoutRefresh = true;
        try {
          select(checkedCard);
        } finally {
          suppressInitialAddressCheckoutRefresh = false;
        }
        var stateAfterSelection = initialState ? String(initialState.value || "") : "";
        var cityAfterSelection = initialCity ? String(initialCity.value || "") : "";
        if (!pickerOwnsRefresh && (stateBeforeSelection !== stateAfterSelection || cityBeforeSelection !== cityAfterSelection)) {
          // Refresh only when applying the saved card changed the PHP-rendered
          // province/city pair; an identical initial selection needs no extra request.
          try {
            if (window.jQuery) window.jQuery(document.body).trigger("update_checkout");
            else document.body.dispatchEvent(new CustomEvent("update_checkout", { bubbles: true }));
          } catch (e) { /* Keep checkout usable if an optional event adapter fails. */ }
        }
      }
    } else if (cards().length === 0) {
      // The first-address checkout fields are rendered inline and never open a modal.
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

/* تسویه‌حساب اصلی: انتخاب آدرس ذخیره‌شده + آکاردئون آدرس جدید با ذخیره در همان صفحه.
   استان و شهر به‌صورت لیست انتخابی با جستجو (سبک iPhone) هستند؛ شهر بعد از
   انتخاب استان لود می‌شود. مشخصات (نام/نام خانوادگی/تلفن) از حساب خوانده شده
   و در صورت نیاز قابل ویرایش است؛ اولویت با شمارهٔ واردشده در OTP است.
   بدون جاوااسکریپت، فرم تسویه‌حساب از قبل با آدرس ذخیره‌شده پر است. */
(function () {
  "use strict";

  function field(id) {
    return document.getElementById(id);
  }

  function setField(id, value) {
    var el = field(id);
    if (!el) return;
    el.value = value == null ? "" : String(value);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /* اعمال استان/شهر آدرس ذخیره‌شده روی فیلدهای واقعی ووکامرس.
     تغییر برنامه‌نویسی‌شده، cascade استان→شهر (تم/پلاگین) را طوری فعال
     می‌کند که لیست شهر پاک می‌شود؛ پس مثل انتخاب واقعی کاربر رفتار می‌کنیم:
     select2:select + change روی استان، بعد شهر وقتی گزینه‌اش ساخته شد. */
  function applyStateCity(state, city) {
    var stateEl = field("billing_state");
    var cityEl = field("billing_city");
    if (!stateEl) return;
    var stateValue = state == null ? "" : String(state);
    var cityValue = city == null ? "" : String(city);
    stateEl.value = stateValue;
    // شلیک ایونت برای cascade استان→شهر. پلاگین شهرها ممکن است هنگام شلیک
    // برنامه‌نویسی‌شده خطا بدهد؛ آن خطا نباید جریان ما (ویرایش/انتخاب) را بشکند.
    try {
      if (window.jQuery) {
        window.jQuery(stateEl).trigger("select2:select");
      }
      // Use a bubbling native change so the checkout throttle can coalesce
      // address restoration with the rest of its state/city cascade.
      stateEl.dispatchEvent(new Event("change", { bubbles: true }));
    } catch (e) {
      /* پلاگین شهرها خطا داد؛ مقدار استان ست شده و ادامه می‌دهیم. */
    }
    if (!cityEl) return;
    var attempts = 0;
    function setCity() {
      attempts += 1;
      var hasOption = Array.prototype.some.call(cityEl.options, function (opt) {
        return opt.value === cityValue;
      });
      if (hasOption || attempts > 40) {
        cityEl.value = cityValue;
        try {
          // Emit only the final city change. If the province handler rebuilt
          // options synchronously, selection and its change happen this tick.
          cityEl.dispatchEvent(new Event("change", { bubbles: true }));
        } catch (e) {
          /* نادیده گرفتن خطای پلاگین */
        }
        return;
      }
      window.setTimeout(setCity, 50);
    }
    var cityOptionReady = Array.prototype.some.call(cityEl.options, function (opt) {
      return opt.value === cityValue;
    });
    if (cityOptionReady || "" === cityValue) {
      setCity();
    } else {
      window.setTimeout(setCity, 50);
    }
  }

  function syncUnknownPostcodeFor(input) {
    if (!input) return;
    var scope = input.form || document;
    var checkbox = document.getElementById("jluxe-unknown-postcode-" + input.id);
    if (!checkbox || !scope.contains(checkbox)) {
      checkbox = Array.prototype.find.call(scope.querySelectorAll(".jluxe-unknown-postcode-checkbox"), function (candidate) {
        return candidate.getAttribute("data-jluxe-postcode-target") === input.id;
      });
    }
    if (!checkbox) return;
    var unknown = String(input.value || "") === "1111111111";
    checkbox.checked = unknown;

    function setHidden(element, hide) {
      if (!element) return;
      if (!element.hasAttribute("data-jluxe-postcode-original-hidden")) {
        element.setAttribute("data-jluxe-postcode-original-hidden", element.hidden ? "1" : "0");
      }
      element.hidden = hide || element.getAttribute("data-jluxe-postcode-original-hidden") === "1";
    }
    setHidden(input, unknown);

    var label = input.id && Array.prototype.find.call(scope.querySelectorAll("label[for]"), function (candidate) {
      return candidate.htmlFor === input.id;
    });
    var wrapper = input.closest(".woocommerce-input-wrapper");
    setHidden(label, unknown);
    setHidden(wrapper, unknown);
  }

  function applyAddress(address, prefix) {
    if (!address) return;
    setField(prefix + "_first_name", address.first_name);
    setField(prefix + "_last_name", address.last_name);
    setField(prefix + "_company", address.company);
    setField(prefix + "_address_1", address.address_1);
    setField(prefix + "_address_2", address.address_2);
    if (prefix === "billing") {
      // استان/شهر همان فیلدهای آکاردئون‌اند و cascade مخصوص خودشان را دارند.
      applyStateCity(address.state, address.city);
    } else {
      setField(prefix + "_city", address.city);
      setField(prefix + "_state", address.state);
    }
    var postcodeInput = field(prefix + "_postcode");
    setField(prefix + "_postcode", address.postcode);
    syncUnknownPostcodeFor(postcodeInput);
    setField(prefix + "_country", address.country);
    if (prefix === "billing") {
      setField("billing_phone", address.phone);
      setField("billing_landline", address.landline);
    }
  }

  function installUnknownPostcodeShortcuts() {
    var form = document.querySelector("form.checkout[data-jluxe-postcode-shortcuts]");
    if (!form || form.dataset.jluxeUnknownPostcodeBound === "1") return;
    form.dataset.jluxeUnknownPostcodeBound = "1";

    function applyShortcut(checkbox) {
      var input = field(checkbox.getAttribute("data-jluxe-postcode-target"));
      if (!input || !form.contains(input)) return;
      input.value = checkbox.checked ? "1111111111" : "";
      syncUnknownPostcodeFor(input);
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }

    form.addEventListener("change", function (event) {
      var checkbox = event.target && event.target.closest && event.target.closest(".jluxe-unknown-postcode-checkbox");
      if (checkbox && form.contains(checkbox)) applyShortcut(checkbox);
    });
    form.querySelectorAll(".jluxe-unknown-postcode-checkbox").forEach(function (checkbox) {
      var input = field(checkbox.getAttribute("data-jluxe-postcode-target"));
      if (input && form.contains(input)) syncUnknownPostcodeFor(input);
    });
  }

  function installCheckoutAddressThrottle() {
    var form = document.querySelector("form.checkout");
    if (!form || form.dataset.jluxeAddressThrottle === "1") return;
    form.dataset.jluxeAddressThrottle = "1";

    // WooCommerce refreshes order review/payment on change. Coalesce rapid
    // address edits and province→city cascades into one trailing change after
    // the customer pauses, while leaving input editing and unrelated controls
    // (shipping/payment methods, coupons, etc.) untouched.
    var selector = [
      'form.checkout input[name^="billing_"]',
      'form.checkout select[name^="billing_"]',
      'form.checkout textarea[name^="billing_"]',
      'form.checkout input[name^="shipping_"]',
      'form.checkout select[name^="shipping_"]',
      'form.checkout textarea[name^="shipping_"]',
    ].join(", ");
    var inputSelector = [
      'form.checkout input[name="billing_postcode"]',
      'form.checkout input[name="shipping_postcode"]',
      'form.checkout input[name="billing_address_1"]',
      'form.checkout input[name="shipping_address_1"]',
    ].join(", ");
    var delay = 250;
    var pending = new Map();
    var lastSent = new WeakMap();
    var timer = null;
    var replaying = false;

    function queueChange(target) {
      pending.set(target, true);
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(flushChanges, delay);
    }

    function flushChanges() {
      timer = null;
      var targets = Array.from(pending.keys());
      pending.clear();
      replaying = true;
      targets.forEach(function (target) {
        if (!target.isConnected || !form.contains(target)) return;
        lastSent.set(target, String(target.value || ""));
        target.dispatchEvent(new Event("change", { bubbles: true }));
      });
      replaying = false;
    }

    document.addEventListener("input", function (event) {
      if (!event.target || !event.target.matches || !event.target.matches(inputSelector)) return;
      queueChange(event.target);
    }, true);

    document.addEventListener("change", function (event) {
      var target = event.target;
      if (!target || !target.matches) return;
      if (target.matches('select[name="billing_state"], select[name="shipping_state"]')) return;
      if (replaying || !target.matches(selector)) return;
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
      queueChange(target);
    }, true);
  }

  function installCheckoutDigitNormalization() {
    var form = document.querySelector("form.checkout");
    if (!form || form.dataset.jluxeDigitNormalization === "1") return;
    form.dataset.jluxeDigitNormalization = "1";
    var selector = [
      'input[name="billing_phone"]', 'input[name="shipping_phone"]',
      'input[name="billing_postcode"]', 'input[name="shipping_postcode"]',
      'input[data-jluxe-identity-field="phone"]', 'input[data-jluxe-new-field="postcode"]',
    ].join(",");
    function normalize(target) {
      if (!target?.matches?.(selector)) return;
      target.value = String(target.value || "").replace(/[۰-۹٠-٩]/g, function (digit) {
        var code = digit.charCodeAt(0);
        return String(code >= 0x06f0 && code <= 0x06f9 ? code - 0x06f0 : code - 0x0660);
      });
    }
    form.addEventListener("input", function (event) { normalize(event.target); }, true);
    form.addEventListener("change", function (event) { normalize(event.target); }, true);
    form.addEventListener("submit", function () {
      form.querySelectorAll(selector).forEach(normalize);
    }, true);
  }

  function installCheckoutErrorFocus() {
    var form = document.querySelector("form.checkout");
    if (!form || form.dataset.jluxeErrorFocus === "1") return;
    form.dataset.jluxeErrorFocus = "1";
    function focusFirstError() {
      window.setTimeout(function () {
        var invalid = form.querySelector(".woocommerce-invalid input, .woocommerce-invalid select, .woocommerce-invalid textarea, [aria-invalid=\"true\"]");
        if (!invalid) return;
        var target = invalid;
        if (invalid.id) {
          var picker = Array.from(document.querySelectorAll("[data-jluxe-city-id], [data-city-id], [data-state-id]"))
            .find(function (root) { return root.getAttribute("data-city-id") === invalid.id || root.getAttribute("data-state-id") === invalid.id; });
          if (picker) {
            var controls = picker.querySelectorAll("[role=\"combobox\"]");
            var controlIndex = picker.getAttribute("data-city-id") === invalid.id ? 1 : 0;
            target = controls[controlIndex] || picker;
          }
        }
        if (target.scrollIntoView) {
          var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
        }
        if (target.focus) target.focus({ preventScroll: true });
      }, 0);
    }
    form.addEventListener("invalid", focusFirstError, true);
    if (window.jQuery) window.jQuery(document.body).on("checkout_error.jluxeCheckoutErrorFocus", focusFirstError);
  }

  function init() {
    installCheckoutDigitNormalization();
    installCheckoutErrorFocus();
    installCheckoutAddressThrottle();
    installUnknownPostcodeShortcuts();
    var selector = document.querySelector("[data-jluxe-address-selector]");
    if (!selector) return;

    var list = selector.querySelector("[data-jluxe-address-list]");
    var toggle = selector.querySelector("[data-jluxe-address-toggle]");
    var form = selector.querySelector("[data-jluxe-address-form]");
    var closeBtn = selector.querySelector("[data-jluxe-address-close]");
    var saveBtn = selector.querySelector("[data-jluxe-address-save]");
    var status = selector.querySelector("[data-jluxe-address-status]");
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
      input.addEventListener("input", function () {
        setField(targetId, input.value);
      });
    });

    /* ---------- استان/شهر: همان فیلدهای واقعی ووکامرس (billing_state/billing_city) ----------
       این فیلدها در آکاردئون رندر می‌شوند (نه در فرم صورتحساب) تا مکانیزم لود
       شهر تم/پلاگین دقیقاً روی همان‌ها کار کند؛ نیازی به همگام‌سازی نیست.
       cascade استان→شهر را خودِ JS تم (woocommerce.js) انجام می‌دهد.
       استان/شهر هیچ‌وقت از کش/نشست قبلی پر نمی‌شوند؛ همیشه خالی شروع می‌شوند. */
    setField("billing_state", "");
    setField("billing_city", "");

    /* ---------- انتخاب آدرس ذخیره‌شده ---------- */
    function cards() {
      return Array.prototype.slice.call(selector.querySelectorAll("[data-jluxe-address-card]"));
    }

    function select(card) {
      cards().forEach(function (c) {
        c.classList.toggle("is-selected", c === card);
      });
      var input = card.querySelector("[data-jluxe-address-option]");
      var value = input ? input.value : "";
      var dataEl = card.querySelector("[data-jluxe-address-data]");
      if (!dataEl) return;
      var address;
      try {
        address = JSON.parse(dataEl.textContent || "{}");
      } catch (e) {
        return;
      }
      if (value === "billing") {
        applyAddress(address, "billing");
        var shipDifferent = field("ship-to-different-address-checkbox");
        if (!shipDifferent || !shipDifferent.checked) {
          applyAddress(address, "shipping");
        }
      } else if (value === "shipping") {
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

    function getCardAddress(card) {
      var dataEl = card.querySelector("[data-jluxe-address-data]");
      if (!dataEl) return null;
      try {
        return JSON.parse(dataEl.textContent || "{}");
      } catch (e) {
        return null;
      }
    }

    function fillFormForEdit(address) {
      if (!address) return;
      var fn = identityField("first_name");
      if (fn) fn.value = address.first_name || "";
      var ln = identityField("last_name");
      if (ln) ln.value = address.last_name || "";
      var ph = identityField("phone");
      if (ph) ph.value = address.phone || "";
      var newFn = newField("first_name");
      if (newFn) newFn.value = address.first_name || "";
      var newLn = newField("last_name");
      if (newLn) newLn.value = address.last_name || "";
      var newPhone = newField("phone");
      if (newPhone) newPhone.value = address.phone || "";
      var a1 = newField("address_1");
      if (a1) a1.value = address.address_1 || "";
      var pc = newField("postcode");
      if (pc) {
        pc.value = address.postcode || "";
        syncUnknownPostcodeFor(pc);
      }
      var ll = newField("landline");
      if (ll) ll.value = address.landline || "";
      // استان/شهر از طریق applyStateCity تا cascade درست کار کند.
      applyStateCity(address.state, address.city);
      // همگام‌سازی هویت با فرم تسویه‌حساب.
      setField("billing_first_name", address.first_name);
      setField("billing_last_name", address.last_name);
      setField("billing_phone", address.phone);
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
          editBtn.addEventListener("mousedown", function (event) {
            event.preventDefault();
          });
          editBtn.addEventListener("click", function (event) {
            event.preventDefault();
            event.stopPropagation();
            var address = getCardAddress(card);
            if (!address) return;
            editingAddressId = address.id || null;
            fillFormForEdit(address);
            if (saveBtn) saveBtn.textContent = "ذخیره تغییرات";
            setFormOpen(true);
            showStatus("", false);
          });
        }
        var deleteBtn = card.querySelector("[data-jluxe-address-delete]");
        if (deleteBtn && !deleteBtn.dataset.jluxeBound) {
          deleteBtn.dataset.jluxeBound = "1";
          // جلوگیری از فعال‌شدنِ label (کارت یک <label> است) هنگام کلیک روی
          // دکمه؛ وگرنه انتخابِ کارت/آکاردئونِ ویرایش با حذف تداخل می‌کند.
          deleteBtn.addEventListener("mousedown", function (event) {
            event.preventDefault();
          });
          deleteBtn.addEventListener("click", function (event) {
            event.preventDefault();
            event.stopPropagation();
            var address = getCardAddress(card);
            if (!address || !address.id) return;
            // وقتی فقط یک آدرس وجود دارد، حذف نیازمند دو کلیک است (کلیک اول
            // دکمه را مسلح می‌کند، کلیک دوم حذف می‌کند) تا آخرین آدرس به‌اشتباه
            // حذف نشود. در حالت چند آدرس، دیالوگ تأیید کافی است.
            var isOnlyAddress = cards().length <= 1;
            if (isOnlyAddress) {
              if (!deleteBtn.dataset.jluxeConfirming) {
                deleteBtn.dataset.jluxeConfirming = "1";
                deleteBtn.classList.add("is-confirming");
                deleteBtn.setAttribute("aria-label", "برای تأیید حذف، دوباره کلیک کنید");
                deleteBtn.setAttribute("title", "برای تأیید حذف، دوباره کلیک کنید");
                window.setTimeout(function () {
                  delete deleteBtn.dataset.jluxeConfirming;
                  deleteBtn.classList.remove("is-confirming");
                  deleteBtn.setAttribute("aria-label", "حذف آدرس");
                  deleteBtn.setAttribute("title", "حذف آدرس");
                }, 4000);
                return;
              }
              delete deleteBtn.dataset.jluxeConfirming;
              deleteBtn.classList.remove("is-confirming");
            } else if (!window.confirm("این آدرس حذف شود؟")) {
              return;
            }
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

    function clearNewForm(keepLocation) {
      keepLocation = true === keepLocation;
      if (!form) return;
      form.querySelectorAll("[data-jluxe-new-field]").forEach(function (el) {
        el.value = "";
      });
      var postcodeCheckbox = field("jluxe-unknown-postcode-jluxe-new-address-postcode");
      if (postcodeCheckbox) postcodeCheckbox.checked = false;
      syncUnknownPostcodeFor(newField("postcode"));
      // New forms start empty, but a successful save must preserve the
      // just-selected billing province/city applied from its saved card.
      if (!keepLocation) {
        applyStateCity("", "");
      }
    }

    function formIsOpen() {
      return form && form.tagName === "DIALOG" ? form.open : !!(form && !form.hidden);
    }

    function setFormOpen(open) {
      if (!form || !toggle) return;
      if (form.tagName === "DIALOG" && typeof form.showModal === "function") {
        if (open && !form.open) form.showModal();
        else if (!open && form.open) form.close();
      } else {
        form.hidden = !open;
      }
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      document.body.classList.toggle("jluxe-address-modal-open", !!open);
      if (open) {
        var stateField = field("billing_state");
        var statePicker = selector.querySelector('[data-state-id="billing_state"] [role="combobox"]');
        var focusTarget = statePicker || stateField;
        if (focusTarget) window.setTimeout(function () { focusTarget.focus(); }, 0);
      }
    }

    function restoreSelectedAddress() {
      var checkedInput = selector.querySelector("[data-jluxe-address-option]:checked");
      if (!checkedInput) return;
      var checkedCard = checkedInput.closest("[data-jluxe-address-card]");
      if (checkedCard) select(checkedCard);
    }

    // آکاردئون به‌صورت پیش‌فرض بسته است؛ بدون JS فرم باز می‌ماند تا
    // فیلدهای استان/شهر در دسترس باشند (پشتیبانی پیش‌رونده).
    setFormOpen(false);

    function closeAddressForm() {
      editingAddressId = null;
      if (saveBtn) saveBtn.textContent = "ذخیره آدرس";
      setFormOpen(false);
      restoreSelectedAddress();
    }

    if (form && form.tagName === "DIALOG") {
      form.addEventListener("cancel", function (event) {
        event.preventDefault();
        closeAddressForm();
      });
      form.addEventListener("click", function (event) {
        if (event.target === form) closeAddressForm();
      });
    }

    if (toggle) {
      toggle.addEventListener("click", function () {
        if (!formIsOpen()) {
          // Opening a new address starts blank and exits any previous edit.
          editingAddressId = null;
          if (saveBtn) saveBtn.textContent = "ذخیره آدرس";
          clearNewForm();
          prefillNewFormFromIdentity();
          setFormOpen(true);
        } else {
          // Closing via the toggle is equivalent to the explicit close button.
          closeAddressForm();
        }
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        // Closing without saving restores the selected card's checkout fields.
        closeAddressForm();
      });
    }

    function newField(name) {
      return selector.querySelector('[data-jluxe-new-field="' + name + '"]');
    }

    function identityField(name) {
      return selector.querySelector('[data-jluxe-identity-field="' + name + '"]');
    }

    function prefillNewFormFromIdentity() {
      ["first_name", "last_name", "phone"].forEach(function (name) {
        var target = newField(name);
        var source = identityField(name);
        if (target && source) target.value = source.value || "";
      });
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
    // کاراکتر غیرعددی حذف می‌کند و کدپستی/تلفن خالی یا نامعتبر می‌شود.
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
      var fn = newField("first_name") || identityField("first_name");
      data.first_name = fn ? fn.value.trim() : "";
      var ln = newField("last_name") || identityField("last_name");
      data.last_name = ln ? ln.value.trim() : "";
      var ph = newField("phone") || identityField("phone");
      data.phone = ph ? toLatinDigits(ph.value.trim()) : "";
      return data;
    }

    // ساخت خط نمایشی آدرس با اسم استان/شهر (نه ID عددی).
    function isNumericId(value) {
      return /^\d+$/.test(String(value || "").trim());
    }

    function buildAddressLine(address) {
      if (!address) return "";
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
        line += (line ? " — کدپستی " : "کدپستی ") + String(address.postcode);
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

    function appendAddress(entry, selectIt) {
      var targetList = ensureList();
      var card = document.createElement("label");
      card.className = "jluxe-checkout-addresses__card" + (selectIt ? " is-selected" : "");
      card.setAttribute("data-jluxe-address-card", "");
      var input = document.createElement("input");
      input.type = "radio";
      input.name = "jluxe_saved_address";
      input.value = entry.type;
      input.setAttribute("data-jluxe-address-option", "");
      if (selectIt) input.checked = true;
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
      card.appendChild(input);
      card.appendChild(radio);
      card.appendChild(body);
      card.appendChild(actions);
      card.appendChild(data);
      targetList.appendChild(card);
      bindCards();
      if (selectIt) select(card);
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

    function deleteAddress(addressId) {
      var body = new URLSearchParams();
      body.set("action", "jluxe_delete_checkout_address");
      body.set("nonce", resolveNonce());
      body.set("address_id", addressId);
      var payload = body.toString();
      var ajaxUrl = resolveAjaxUrl();

      function onResult(result) {
        var json = result.json;
        if (json && json.success && json.data && Array.isArray(json.data.addresses)) {
          if (list) list.innerHTML = "";
          json.data.addresses.forEach(function (entry, idx) {
            appendAddress(entry, idx === 0);
          });
          if (json.data.addresses.length === 0) {
            ["billing_address_1", "billing_postcode"].forEach(function (id) {
              setField(id, "");
            });
            syncUnknownPostcodeFor(field("billing_postcode"));
            clearNewForm(false);
            setFormOpen(true);
          }
          showStatus("آدرس حذف شد.", false);
        } else if (json && json.data && json.data.message) {
          showStatus(json.data.message, true);
        } else {
          showStatus("حذف آدرس ناموفق بود؛ دوباره تلاش کنید.", true);
        }
      }

      function parseResponse(ok, status, text) {
        var json = null;
        try {
          json = JSON.parse(text);
        } catch (e) {
          json = null;
        }
        return { ok: ok, status: status, json: json, text: text };
      }

      function tryXhr() {
        var xhr = new XMLHttpRequest();
        xhr.open("POST", ajaxUrl, true);
        xhr.setRequestHeader("Content-Type", "application/x-www-form-urlencoded");
        xhr.onload = function () {
          onResult(parseResponse(xhr.status >= 200 && xhr.status < 300, xhr.status, xhr.responseText || ""));
        };
        xhr.onerror = function () {
          showStatus("ارتباط با سرور ناموفق بود؛ دوباره تلاش کنید.", true);
        };
        xhr.send(payload);
      }

      if (window.fetch) {
        fetch(ajaxUrl, {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: payload,
        })
          .then(function (res) {
            return res.text().then(function (text) {
              onResult(parseResponse(res.ok, res.status, text));
            });
          })
          .catch(function () {
            tryXhr();
          });
      } else {
        tryXhr();
      }
    }

    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        var data = collectNewAddress();
        // اعتبارسنجی سمت کلاینت: نام، نام خانوادگی، استان، شهر و آدرس دقیق
        // الزامی‌اند؛ تلفن اختیاری است.
        if (!data.first_name || !data.last_name) {
          showStatus("وارد کردن نام و نام خانوادگی الزامی است.", true);
          return;
        }
        if (!data.state || !data.city) {
          showStatus("انتخاب استان و شهر الزامی است.", true);
          return;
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
        var payload = body.toString();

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
            clearNewForm(true);
            setFormOpen(false);
            editingAddressId = null;
            if (saveBtn) saveBtn.textContent = "ذخیره آدرس";
            showStatus("آدرس ذخیره شد.", false);
          } else if (json && json.data && json.data.message) {
            showStatus(json.data.message, true);
          } else if (!result.ok) {
            showStatus("خطای سرور (" + result.status + ")؛ دوباره تلاش کنید.", true);
          } else {
            showStatus("ذخیرهٔ آدرس ناموفق بود؛ دوباره تلاش کنید.", true);
          }
          saveBtn.disabled = false;
          saveBtn.removeAttribute("aria-busy");
          saveBtn.classList.remove("is-loading");
        }

        function parseResponse(ok, status, text) {
          var json = null;
          try {
            json = JSON.parse(text);
          } catch (e) {
            json = null;
          }
          return { ok: ok, status: status, json: json, text: text };
        }

        // اول fetch؛ اگر در سطح شبکه رد شد، با XMLHttpRequest دوباره تلاش می‌کنیم.
        var usedFetch = false;
        function tryXhr() {
          var xhr = new XMLHttpRequest();
          xhr.open("POST", ajaxUrl, true);
          xhr.setRequestHeader("Content-Type", "application/x-www-form-urlencoded");
          xhr.onload = function () {
            handleResult(parseResponse(xhr.status >= 200 && xhr.status < 300, xhr.status, xhr.responseText || ""));
          };
          xhr.onerror = function () {
            showStatus("ارتباط با سرور ناموفق بود؛ دوباره تلاش کنید.", true);
            saveBtn.disabled = false;
            saveBtn.removeAttribute("aria-busy");
            saveBtn.classList.remove("is-loading");
          };
          xhr.send(payload);
        }

        if (window.fetch) {
          usedFetch = true;
          fetch(ajaxUrl, {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: payload,
          })
            .then(function (res) {
              return res.text().then(function (text) {
                handleResult(parseResponse(res.ok, res.status, text));
              });
            })
            .catch(function () {
              tryXhr();
            });
        }
        if (!usedFetch) {
          tryXhr();
        }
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

    // آدرسِ از قبل انتخاب‌شده (اولین کارت) باید روی فرم تسویه‌حساب اعمال شود؛
    // وگرنه فیلدهای استان/شهر خالی می‌مانند و ثبت سفارش در اعتبارسنجی
    // ووکامرس می‌خورد، در حالی که کاربر یک آدرس را انتخاب‌شده می‌بیند.
    var checkedInput = selector.querySelector("[data-jluxe-address-option]:checked");
    if (checkedInput) {
      var checkedCard = checkedInput.closest("[data-jluxe-address-card]");
      if (checkedCard) select(checkedCard);
    } else {
      // فرم آدرس تازه فقط پس از کلیک کاربر در مودال باز می‌شود؛ مرحله‌شمار
      // پیش از پرداخت، خالی بودن استان/شهر/نشانی را اعتبارسنجی می‌کند.
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

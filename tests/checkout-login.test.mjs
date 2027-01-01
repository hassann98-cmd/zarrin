import { readStorefrontCss } from "./helpers/storefront-css.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import jqueryFactory from "jquery";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const exists = (rel) => fs.existsSync(path.join(root, rel));

test("checkout redirects forced-login guests directly to the theme OTP page", () => {
  const php = read("inc/checkout-login.php");
  assert.match(php, /jluxe_checkout_login_redirect_needed/);
  assert.match(php, /template_redirect/);
  assert.match(php, /is_registration_required\(\)/);
  assert.match(php, /jluxe_otp_available\(\)/);
  assert.match(php, /redirect_to/);
  assert.match(php, /wc_get_page_permalink\( 'myaccount' \)/);
  assert.match(php, /wc_get_checkout_url\(\)/);
  // هیچ کارت/دکمهٔ ورودی در تسویه‌حساب نیست.
  assert.doesNotMatch(php, /jluxe_render_checkout_login_card/);
  assert.doesNotMatch(php, /woocommerce_payment_gateways/);
});

test("saved address preview first, new-address accordion below", () => {
  const php = read("inc/checkout-login.php");
  assert.match(php, /jluxe_ajax_save_checkout_address/);
  assert.match(php, /wp_ajax_jluxe_save_checkout_address/);
  assert.match(php, /jluxe_save_customer_address/);
  assert.match(php, /update_user_meta/);
  assert.match(php, /data-jluxe-address-toggle/);
  assert.match(php, /data-jluxe-address-close/);
  assert.match(php, /data-jluxe-address-save/);
  assert.match(php, /وارد کردن آدرس جدید/);
  assert.match(php, /افزودن آدرس جدید/);
  assert.match(php, /ذخیره آدرس/);
  // متن راهنما حذف شده.
  assert.doesNotMatch(php, /مشخصات شما از حساب/);
  assert.doesNotMatch(php, /آدرس پیش‌فرض وارد می‌شود/);
  // لیست آدرس‌های قبلی قبل از فرم آدرس جدید رندر می‌شود.
  const listIdx = php.indexOf("data-jluxe-address-list");
  const formIdx = php.indexOf("data-jluxe-address-form");
  assert.ok(listIdx !== -1 && formIdx !== -1 && listIdx < formIdx, "saved list renders before the new-address form");
});

test("logged-in checkout exposes native address fields when JavaScript is disabled", () => {
  const php = read("inc/checkout-login.php");
  const billing = read("woocommerce/checkout/form-billing.php");
  assert.match(php, /<noscript>[\s\S]*?jluxe-checkout-addresses__modal\[hidden\][\s\S]*?woocommerce-billing-fields/);
  assert.match(php, /مدیریت و ذخیرهٔ کارت‌های آدرس به جاوااسکریپت نیاز دارد/);
  assert.match(billing, /\$has_saved_addresses && in_array\( \$key, array\( 'billing_state', 'billing_city' \)/);
  assert.match(php, /woocommerce_form_field\( 'billing_state'/);
  assert.match(php, /woocommerce_form_field\( 'billing_city'/);
});

test("saved-address dialog traps keyboard focus, restores its opener, and does not steal focus during initialization", async (t) => {
  const dom = new JSDOM(
    '<form class="checkout">' +
      '<input id="billing_address_1"><input id="billing_postcode"><input id="billing_phone"><input id="billing_first_name"><input id="billing_last_name">' +
      '<select id="billing_state"><option value="">استان</option><option value="THR">تهران</option></select>' +
      '<select id="billing_city"><option value="">شهر</option><option value="1">تهران</option></select>' +
      '<section data-jluxe-address-selector><div class="jluxe-checkout-addresses__field"><input id="jluxe-identity-phone" data-jluxe-identity-field="phone" data-jluxe-identity-required="1"></div><div data-jluxe-address-list><article data-jluxe-address-card><input type="radio" checked value="billing" data-jluxe-address-option>' +
      '<span hidden data-jluxe-address-data></span></article></div>' +
      '<button type="button" data-jluxe-address-toggle aria-expanded="false">آدرس تازه</button>' +
      '<div data-jluxe-address-modal hidden><div data-jluxe-address-form role="dialog" aria-modal="true">' +
      '<button type="button" data-jluxe-address-close>بستن</button><input data-jluxe-new-field="address_1">' +
      '<input data-jluxe-new-field="postcode"><input data-jluxe-new-field="landline">' +
      '<button type="button" data-jluxe-address-save>ذخیره</button><p data-jluxe-address-status hidden></p>' +
      '</div></div></section></form>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only", pretendToBeVisual: true },
  );
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  document.querySelector("[data-jluxe-address-data]").textContent = JSON.stringify({ id: "saved", address_1: "تهران", postcode: "1111111111", state: "THR", city: "1", country: "IR" });
  window.eval(read("assets/js/checkout-login.js"));
  if (document.readyState === "loading") {
    await new Promise((resolve) => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
  }
  const toggle = document.querySelector("[data-jluxe-address-toggle]");
  const modal = document.querySelector("[data-jluxe-address-modal]");
  const dialog = document.querySelector("[data-jluxe-address-form]");
  const close = document.querySelector("[data-jluxe-address-close]");
  const save = document.querySelector("[data-jluxe-address-save]");
  const identityPhone = document.getElementById("jluxe-identity-phone");
  identityPhone.value = "۰";
  identityPhone.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(identityPhone.value, "0", "Persian digits convert during input without an early warning");
  assert.equal(identityPhone.getAttribute("aria-invalid"), "false");
  assert.equal(document.querySelector("[data-jluxe-phone-error]").hidden, true);
  identityPhone.value = "0912x";
  identityPhone.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(document.querySelector("[data-jluxe-phone-error]").hidden, false, "a nonnumeric character is flagged immediately");
  identityPhone.value = "+989120902336";
  identityPhone.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(identityPhone.value, "09120902336", "a complete international number normalizes while typing");
  assert.equal(document.querySelector("[data-jluxe-phone-error]").hidden, true);
  identityPhone.value = "0912";
  identityPhone.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(document.querySelector("[data-jluxe-phone-error]").hidden, true, "an incomplete numeric value stays quiet while typing");
  identityPhone.dispatchEvent(new window.Event("blur", { bubbles: true }));
  assert.equal(document.querySelector("[data-jluxe-phone-error]").hidden, false, "blur performs full modal validation");
  assert.equal(dialog.hidden, true, "initialization synchronizes the server-hidden modal with its visible fallback form");
  assert.equal(document.activeElement, document.body, "initializing a closed modal must not move focus");
  toggle.click();
  assert.equal(modal.hidden, false);
  assert.equal(document.activeElement.getAttribute("data-jluxe-new-field"), "address_1", "opening focuses the first visible empty address field rather than a hidden province control");
  close.focus();
  const backwards = new window.KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true });
  document.dispatchEvent(backwards);
  assert.equal(backwards.defaultPrevented, true);
  assert.equal(document.activeElement, save, "Shift+Tab from the first control wraps to the last dialog control");
  const forwards = new window.KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
  document.dispatchEvent(forwards);
  assert.equal(forwards.defaultPrevented, true);
  assert.equal(document.activeElement, close, "Tab from the last control wraps to the first");
  document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  assert.equal(modal.hidden, true);
  assert.equal(document.activeElement, toggle, "closing restores focus to the control that opened the dialog");
  document.querySelector("[data-jluxe-address-selector]").insertAdjacentHTML("beforeend", '<input data-jluxe-identity-field="first_name" value="نام"><input data-jluxe-identity-field="last_name" value="خانوادگی">');
  document.querySelector('[data-jluxe-new-field="address_1"]').value = "آدرس آزمون";
  save.click();
  assert.equal(document.querySelector("[data-jluxe-phone-error]").textContent, "تلفن معتبر نیست");
  assert.equal(document.querySelector("[data-jluxe-address-status]").hidden, true, "the modal does not repeat the same phone error below the form");
});

test("province and city are the real WooCommerce fields inside the accordion", () => {
  const php = read("inc/checkout-login.php");
  // فیلدهای واقعی ووکامرس در آکاردئون رندر می‌شوند (نه سلکت جدا).
  assert.match(php, /woocommerce_form_field\( 'billing_state'/);
  assert.match(php, /woocommerce_form_field\( 'billing_city'/);
  assert.match(php, /get_checkout_fields\( 'billing' \)/);
  // سلکت‌های جدا و پیکر سفارشی حذف شده‌اند.
  assert.doesNotMatch(php, /jluxe-new-state/);
  assert.doesNotMatch(php, /jluxe-new-city/);
  assert.doesNotMatch(php, /data-jluxe-picker/);
  assert.doesNotMatch(php, /jluxe-checkout-picker/);
  assert.match(php, /jluxe-checkout-addresses__identity--modal/);
  assert.match(php, /data-jluxe-identity-field="phone"/);
  assert.match(php, /jluxe_phone/);
  // فرم صورتحساب استان/شهر را تکرار نمی‌کند.
  const billing = read("woocommerce/checkout/form-billing.php");
  assert.match(billing, /billing_state/);
  assert.match(billing, /billing_city/);
  assert.match(billing, /continue/);
  const js = read("assets/js/checkout-login.js");
  // دیگر نیازی به همگام‌سازی/کپی نیست؛ فیلدها واقعی‌اند و cascade را تم انجام می‌دهد.
  assert.match(js, /billing_state/);
  assert.match(js, /billing_city/);
  assert.match(js, /data-jluxe-identity-field/);
  assert.doesNotMatch(js, /syncStateOptionsFromBilling/);
  assert.doesNotMatch(js, /mirrorBillingCities/);
  assert.doesNotMatch(js, /MutationObserver/);
  assert.doesNotMatch(js, /buildPicker/);
  assert.doesNotMatch(js, /data-jluxe-picker/);
  const css = read("assets/css/checkout-login.css");
  assert.match(css, /jluxe-checkout-addresses__fields \.form-row/);
  assert.match(css, /select2-container/);
  assert.doesNotMatch(css, /jluxe-checkout-picker/);
});

test("accordion collects landline (not email) and billing section is hidden for logged-in users", () => {
  const php = read("inc/checkout-login.php");
  // The landline field stays explicitly identified as optional fixed-line telephone.
  assert.match(php, /<label for="jluxe-new-address-landline">تلفن ثابت<\/label>/);
  assert.match(php, /\+ افزودن تلفن ثابت/);
  assert.match(php, /data-jluxe-optional-group[^>]*hidden/);
  assert.doesNotMatch(php, /<label for="jluxe-new-address-landline">تلفن<\/label>/);
  assert.match(php, /data-jluxe-new-field="landline"/);
  assert.match(php, /billing_landline/);
  assert.doesNotMatch(php, /jluxe-new-address-email/);
  const js = read("assets/js/checkout-login.js");
  assert.match(js, /"landline"/);
  assert.match(js, /billing_landline/);
  const css = read("assets/css/checkout-login.css");
  assert.match(css, /woocommerce-billing-fields/);
  assert.match(css, /logged-in/);
});

test("postcode disclosure keeps its priority-39 form row before postcode across country changes", async (t) => {
  const dom = new JSDOM(`<!doctype html><html><body><form class="checkout">
    <p class="form-row" id="billing_address_1_field" data-priority="30"><label>آدرس دقیق تحویل</label><textarea id="billing_address_1" name="billing_address_1"></textarea></p>
    <p class="form-row" id="billing_postcode_field" data-priority="40"><label for="billing_postcode">کد پستی</label><input id="billing_postcode" name="billing_postcode"></p>
    <input id="post-rate" name="shipping_method[0]" type="radio" value="post" data-jluxe-shipping-kind="post">
  </form></body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only" });
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  window.jQuery = jqueryFactory(window);
  window.eval(read("assets/js/checkout-login.js"));
  if (document.readyState === "loading") {
    await new Promise((resolve) => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
  }
  const toggleRow = document.querySelector(".jluxe-checkout-postcode-toggle-row");
  const postcodeRow = document.getElementById("billing_postcode_field");
  assert.equal(toggleRow.tagName, "P");
  assert.equal(toggleRow.className, "form-row form-row-wide jluxe-checkout-postcode-toggle-row");
  assert.equal(toggleRow.getAttribute("data-priority"), "39");
  assert.equal(toggleRow.nextElementSibling, postcodeRow);
  assert.equal(toggleRow.previousElementSibling, document.getElementById("billing_address_1_field"));

  document.querySelector("form.checkout").prepend(toggleRow);
  window.jQuery(document.body).trigger("country_to_state_changing");
  assert.equal(toggleRow.nextElementSibling, postcodeRow, "the country-to-state event restores the toggle directly before postcode");
  document.getElementById("post-rate").checked = true;
  document.getElementById("post-rate").dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(toggleRow.hidden, false, "postcode disclosure stays accessible for every shipping method");
  assert.equal(postcodeRow.hidden, true, "choosing postal service does not auto-open or require the optional postcode");

  const replacementRow = document.createElement("p");
  replacementRow.className = "form-row";
  replacementRow.id = "billing_postcode_field";
  replacementRow.innerHTML = '<label for="billing_postcode">کد پستی</label><input id="billing_postcode" name="billing_postcode">';
  postcodeRow.replaceWith(replacementRow);
  const replacementInput = replacementRow.querySelector("input");
  replacementInput.value = "123 456 7890";
  replacementInput.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(replacementInput.value, "1234567890", "delegated normalization still handles an input replaced by checkout AJAX");
  assert.equal(toggleRow.nextElementSibling, replacementRow, "the disclosure follows the replacement postcode row");
  assert.equal(replacementRow.hidden, false, "typing into the replacement input opens the current row");
  toggleRow.querySelector("button").click();
  assert.equal(replacementRow.hidden, true, "click toggles the current AJAX-replaced row rather than the detached row");
});

test("checkout payment CTA falls back to the long default and the checkout stylesheet has no duplicate toggle selector", () => {
  const hooks = read("inc/woocommerce/hooks.php");
  assert.match(hooks, /'پرداخت' === \$button_text \? 'پرداخت و ثبت سفارش' : \$button_text/);
  assert.match(hooks, /jluxe_cart_checkout_required_copy\( 'checkout_place_order_button', 'پرداخت' \)/);
  const css = read("src/styles/route-cart-checkout.css");
  assert.match(css, /body\.woocommerce-checkout \.jluxe-checkout-optional-toggle,\s*body\.woocommerce-checkout \.jluxe-checkout-postcode-toggle/);
  assert.doesNotMatch(css, /\.jluxe-checkout-optional-toggle,\s*body\.woocommerce-checkout \.jluxe-checkout-optional-toggle/);
  assert.match(css, /\.jluxe-checkout-postcode-toggle-row\[hidden\]\s*\{\s*display: none !important;/);
});

test("address selector renders saved addresses and identity from OTP", () => {
  const php = read("inc/checkout-login.php");
  assert.match(php, /jluxe_render_address_selector/);
  assert.match(php, /<div class="jluxe-checkout-addresses__card[\s\S]*?data-jluxe-address-card/);
  assert.match(php, /<label class="jluxe-checkout-addresses__choice" for=/);
  assert.match(php, /value="<\?php echo esc_attr\( 'address-' \. \$address_id \); \?>"/);
  assert.match(php, /data-jluxe-address-type="<\?php echo esc_attr\( \$entry\['type'\] \); \?>"/);
  assert.match(php, /billing_address_1/);
  assert.match(php, /shipping_address_1/);
  assert.match(php, /dsn_addresses/);
  assert.match(php, /jluxe_phone/);
  assert.match(php, /data-jluxe-address-selector/);
  assert.match(php, /data-jluxe-identity-field/);
  assert.match(php, /identity_requirements\[ \$identity_key \]/);
  assert.match(php, /jluxe-checkout-addresses__identity--modal/);
  assert.match(php, /data-jluxe-identity-field="phone"/);
  assert.match(php, /jluxe_normalize_phone/);
  const js = read("assets/js/checkout-login.js");
  assert.match(js, /if \(!normalizedPhone\)/);
  assert.doesNotMatch(js, /if \(!data\.phone \|\| !data\.phone\.replace/);
});

test("retired mobile-guided checkout is absent while the classic checkout keeps saved addresses", () => {
  const classic = read("woocommerce/checkout/form-checkout.php");
  assert.match(classic, /jluxe_render_address_selector\(\)/);
  assert.doesNotMatch(classic, /form-checkout-guided|jluxe-guided-checkout/);
  assert.equal(exists("woocommerce/checkout/form-checkout-guided.php"), false);
  assert.equal(exists("assets/js/checkout-guided.js"), false);
  assert.equal(exists("assets/css/checkout-guided.css"), false);
  const settings = read("inc/theme-settings-render.php");
  assert.doesNotMatch(settings, /cart_checkout\[checkout_layout\]|موبایل‌محور/);
  assert.doesNotMatch(settings, /checkout_map_enabled/);
  const functions = read("functions.php");
  assert.match(functions, /inc\/checkout-login\.php/);
});

test("checkout login JS fills the form, toggles the accordion, and saves via AJAX", () => {
  const js = read("assets/js/checkout-login.js");
  assert.match(js, /data-jluxe-address-selector/);
  assert.match(js, /data-jluxe-address-toggle/);
  assert.match(js, /data-jluxe-address-close/);
  assert.match(js, /jluxe_save_checkout_address/);
  assert.match(js, /ship-to-different-address-checkbox/);
  assert.match(js, /JSON\.parse/);
  assert.match(js, /is-selected/);
  // 1.7.358: ship-to-different همیشه غیرفعال است، پس انتخاب آدرس «shipping»
  // هم باید روی billing اعمال شود تا روی سفارش اثر بگذارد.
  assert.match(js, /addressType === "shipping"\) \{[\s\S]*?applyAddress\(address, "shipping"\);\s*applyAddress\(address, "billing"\)/, "shipping address selection also applies to billing since ship-to-different is disabled");
});

test("province and city display names instead of numeric IDs", () => {
  const php = read("inc/checkout-login.php");
  // اسم استان/شهر هنگام ذخیره نگه داشته و در خط آدرس نمایش داده می‌شود.
  assert.match(php, /state_name/);
  assert.match(php, /city_name/);
  const js = read("assets/js/checkout-login.js");
  assert.match(js, /buildAddressLine/);
  assert.match(js, /optionTextByValue/);
  assert.match(js, /state_name/);
  assert.match(js, /city_name/);
});

test("checkout address mutations refresh a stale nonce and retry only a confirmed pre-mutation 403 once", () => {
  const php = read("inc/checkout-login.php");
  const js = read("assets/js/checkout-login.js");
  assert.match(php, /'code'\s*=>\s*'nonce_expired'[\s\S]*?403/);
  assert.match(php, /function jluxe_ajax_refresh_checkout_address_nonce/);
  assert.match(php, /is_user_logged_in\(\)[\s\S]*?wp_create_nonce\( 'jluxe_checkout_address' \)/);
  assert.match(php, /wp_ajax_jluxe_refresh_checkout_address_nonce/);
  assert.match(js, /expiredResponse\.status !== 403/);
  assert.match(js, /errorData\.code !== "nonce_expired"/);
  assert.match(js, /jluxe_refresh_checkout_address_nonce/);
  assert.match(js, /send\(retryParams, callback\)/);
  assert.match(js, /پاسخ شبکه مبهم است؛ عملیات تغییردهنده را از مسیر دیگری تکرار نکن/);
  assert.match(js, /وضعیت درخواست مشخص نیست/);
});

test("saved addresses can be edited and deleted", () => {
  const php = read("inc/checkout-login.php");
  // هر آدرس ذخیره‌شده شناسهٔ پایدار دارد تا قابل ویرایش/حذف باشد.
  assert.match(php, /jluxe_ajax_delete_checkout_address/);
  assert.match(php, /wp_ajax_jluxe_delete_checkout_address/);
  assert.match(php, /data-jluxe-address-edit/);
  assert.match(php, /data-jluxe-address-delete/);
  assert.match(php, /address_id/);
  const js = read("assets/js/checkout-login.js");
  assert.match(js, /data-jluxe-address-edit/);
  assert.match(js, /data-jluxe-address-delete/);
  assert.match(js, /deleteAddress/);
  assert.match(js, /editingAddressId/);
  assert.match(js, /fillFormForEdit/);
  assert.match(js, /ذخیره تغییرات/);
  // سطل زباله بدون مرحلهٔ تأیید اضافی مستقیماً درخواست حذف را می‌فرستد.
  assert.match(js, /deleteAddress\(address\.id\)/, "trash click submits the delete request directly");
  assert.doesNotMatch(js, /cards\(\)\.length <= 1|jluxeConfirming/);
  assert.match(php, /آینه می‌شود؛ حذف همان آینه‌ها مانع نمایش دوبارهٔ آدرس حذف‌شده است/);
  assert.match(php, /آدرس پیدا نشد/);
  const css = read("assets/css/checkout-login.css");
  assert.match(css, /jluxe-checkout-addresses__action/);
  assert.match(css, /jluxe-checkout-addresses__action--danger/);
  assert.doesNotMatch(css, /is-confirming|delete-confirm-pulse/, "the old two-click confirmation state is removed");
});

test("new-address accordion always starts with empty province and city", () => {
  const js = read("assets/js/checkout-login.js");
  // 1.7.359: clearNewForm استان/شهر را هم خالی می‌کند تا کاربر مجبور باشد
  // اول استان را انتخاب کند و شهر بعد از آن لود شود (هیچ‌وقت کش نیست).
  assert.match(js, /function clearNewForm\(keepLocation\) \{[\s\S]*?if \(!keepLocation\) \{\s*applyStateCity\("", ""\)/, "clearNewForm clears location by default but can preserve it after a save");
});

test("multiple addresses are stored per customer in a dedicated meta", () => {
  const php = read("inc/checkout-login.php");
  // ووکامرس فقط یک صورتحساب/ارسال نگه می‌دارد؛ لیست چند آدرس در متای اختصاصی است.
  assert.match(php, /jluxe_saved_addresses/);
  assert.match(php, /function jluxe_upsert_saved_address_atomically\( int \$user_id, array \$new_address, string \$address_id = '', string &\$error_code = '' \)/);
  assert.match(php, /count\( \$saved \) >= 20/);
  assert.match(php, /\$error_code = 'address_limit'/);
  assert.match(php, /update_user_meta\( \$user_id, \$meta_key, \$saved, \$stored_snapshot \)/);
  assert.match(php, /add_user_meta\( \$user_id, \$meta_key, \$saved, true \)/);
  assert.match(php, /get_user_meta\( \$user_id, \$meta_key, true \)/);
  const js = read("assets/js/checkout-login.js");
  // ajaxUrl مستقیم از کانفیگ استفاده می‌شود؛ فقط پروتکل در صورت ناهمخوانی اصلاح می‌شود.
  assert.match(js, /parsed\.protocol !== window\.location\.protocol/);
  assert.match(js, /parsed\.protocol = window\.location\.protocol/);
  // XMLHttpRequest فقط وقتی fetch در دسترس نیست استفاده می‌شود؛ خطای شبکهٔ fetch نباید عملیات mutation را مبهم و تکراری کند.
  assert.match(js, /XMLHttpRequest/);
  assert.match(js, /catch\(function \(\) \{\s*\/\/ پاسخ شبکه مبهم است؛ عملیات تغییردهنده را از مسیر دیگری تکرار نکن/);
  assert.doesNotMatch(js, /catch\(function \(\) \{\s*tryXhr\(\)/);
});

test("save AJAX verifies nonce with a JSON error and JS surfaces server messages", () => {
  const php = read("inc/checkout-login.php");
  // به‌جای check_ajax_referer (که با «-1» می‌میرد)، خطای JSON واضح برمی‌گردد.
  assert.match(php, /wp_verify_nonce\( \$nonce, 'jluxe_checkout_address' \)/);
  assert.match(php, /نشست شما منقضی شده است/);
  // nonce هم در HTML رندرشده هست تا وابستگی به localize نباشد.
  assert.match(php, /data-jluxe-address-nonce/);
  const js = read("assets/js/checkout-login.js");
  assert.match(js, /data-jluxe-address-nonce/);
  // پاسخ غیر-JSON دیگر به‌اشتباه «قطع ارتباط» گزارش نمی‌شود.
  assert.match(js, /res\.text\(\)/);
  assert.match(js, /خطای سرور/);
});

test("address list container always renders so a newly saved address is added and selectable", () => {
  const php = read("inc/checkout-login.php");
  // لیست آدرس‌ها نباید پشت شرط «آدرس قبلی وجود دارد» پنهان بماند؛ وگرنه کاربر
  // بار اول بعد از ذخیره، آدرس جدید را در لیست نمی‌بیند.
  assert.doesNotMatch(php, /if \( ! empty\( \$addresses \) \) :\s*\n\s*<div class="jluxe-checkout-addresses__list"/);
  assert.match(php, /data-jluxe-address-list/);
  const css = read("assets/css/checkout-login.css");
  assert.match(css, /jluxe-checkout-addresses__list:empty/);
  const js = read("assets/js/checkout-login.js");
  assert.match(js, /ensureList/);
  assert.match(js, /appendAddress/);
  // انتخاب آدرس ذخیره‌شده استان/شهر را مثل انتخاب واقعی کاربر اعمال می‌کند.
  assert.match(js, /applyStateCity/);
  assert.match(js, /select2:select/);
});

test("checkout login CSS matches theme tokens and keeps province/city SelectWoo dropdowns above the modal", () => {
  const css = read("assets/css/checkout-login.css");
  assert.match(css, /\.jluxe-checkout-optional-toggle,[\s\S]*?\.jluxe-checkout-postcode-toggle\s*\{[\s\S]*?color: hsl\(var\(--text-secondary\)\)/);
  assert.match(css, /\.jluxe-checkout-postcode-toggle:hover\s*\{\s*color: hsl\(var\(--foreground\)\)/);
  assert.doesNotMatch(css, /#billing_postcode_field\.is-postal-required/);
  assert.doesNotMatch(read("src/styles/route-cart-checkout.css"), /#billing_postcode_field\.is-postal-required/);
  assert.match(css, /border-radius: 1\.375rem/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /jluxe-checkout-addresses__card/);
  assert.match(css, /jluxe-checkout-addresses__form/);
  assert.match(css, /body\.woocommerce-checkout\.jluxe-address-dialog-open \.select2-container--open/);
  assert.match(css, /z-index: 100002 !important/);
  assert.match(css, /body\.woocommerce-checkout form\.checkout :is\(input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\):not\(\[type="hidden"\]\), select, textarea\)[\s\S]*?font-size: 16px !important/);
  assert.match(css, /body\.woocommerce-checkout \.select2-container--open \.select2-search__field\s*\{\s*font-size: 16px !important/);
  const routeCss = read("src/styles/route-cart-checkout.css");
  for (const stylesheet of [css, routeCss]) {
    assert.match(stylesheet, /#billing_postcode_field,\s*(?:body\.woocommerce-checkout \.jluxe-billing-grid > )?\.jluxe-checkout-postcode-toggle-row\s*\{\s*flex: 1 1 100%;\s*min-width: 0;/);
    assert.match(stylesheet, /\.jluxe-checkout-postcode-toggle-row\s*\{\s*margin: 0;/);
  }
});

test("save AJAX handler forwards address_id so edits update in place instead of duplicating", () => {
  const php = read("inc/checkout-login.php");
  // هندلر باید address_id را از POST بخواند و به تابع ذخیره بدهد؛ وگرنه
  // ویرایش همیشه آدرس جدید می‌ساخت و تکراری می‌شد.
  assert.match(php, /'address_id' => isset\( \$_POST\['address_id'\] \)/);
  // تابع ذخیره شناسهٔ آدرس ذخیره‌شده را برمی‌گرداند تا کلاینت همان کارت را
  // انتخاب کند (نه آخرین آیتم لیست).
  assert.match(php, /function jluxe_save_customer_address\( array \$data, string &\$error_code = '' \): string/);
  assert.match(php, /return \(string\) \( \$new_address\['id'\] \?\? \$address_id \);/);
  assert.match(php, /'saved_id' => \$saved_id/);
  const js = read("assets/js/checkout-login.js");
  assert.match(js, /json\.data\.saved_id/);
  assert.match(js, /findIndex/);
});

test("guest checkout keeps province and city fields in the billing form", () => {
  const billing = read("woocommerce/checkout/form-billing.php");
  // فقط کاربر واردشده استان/شهر را در آکاردئون می‌بیند؛ مهمان باید آن‌ها را
  // در فرم صورتحساب ببیند، وگرنه چک‌اوت مهمان همیشه در اعتبارسنجی می‌خورد.
  assert.match(billing, /\$has_saved_addresses && in_array\( \$key, array\( 'billing_state', 'billing_city' \), true \)/);
});

test("guest checkout without the saved-address selector keeps its WooCommerce fields intact", async (t) => {
  const js = read("assets/js/checkout-login.js");
  const dom = new JSDOM(
    '<!doctype html><html><body><form class="checkout"><input name="billing_first_name" value="مریم"><input name="billing_phone" value="09123456789"><select id="billing_state" name="billing_state"><option value="">استان</option><option value="THR" selected>تهران</option></select><select id="billing_city" name="billing_city"><option value="">شهر</option><option value="تهران" selected>تهران</option></select><input name="billing_address_1" value="خیابان نمونه"></form></body></html>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  t.after(() => dom.window.close());
  const { window } = dom;
  window.JLUXE_CHECKOUT_ADDRESS = {};
  window.eval(js);
  if (window.document.readyState === "loading") {
    await new Promise((resolve) => window.document.addEventListener("DOMContentLoaded", resolve, { once: true }));
  }
  assert.equal(window.document.querySelector('[name="billing_first_name"]').value, "مریم");
  assert.equal(window.document.querySelector('[name="billing_phone"]').value, "09123456789");
  assert.equal(window.document.getElementById("billing_state").value, "THR");
  assert.equal(window.document.getElementById("billing_city").value, "تهران");
  assert.equal(window.document.querySelector('[name="billing_address_1"]').value, "خیابان نمونه");
});

test("the default saved address applies its province and city to checkout", () => {
  const php = read("inc/checkout-login.php");
  const js = read("assets/js/checkout-login.js");
  const checkoutJs = read("assets/js/woocommerce.js");
  assert.match(php, /checked\( 0 === \$index \)/);
  assert.match(php, /data-jluxe-address-selection-status/);
  assert.match(js, /select\(checkedCard\)/);
  assert.match(js, /function applyAddress\(address, prefix\)/);
  assert.match(js, /applyStateCity\(address\.state, address\.city, address\.state_name, address\.city_name\)/);
  assert.match(js, /jluxe:apply-saved-location/);
  assert.match(js, /function optionValueForLocation\(select, value, label\)/);
  assert.match(checkoutJs, /stateSelect\.addEventListener\("jluxe:apply-saved-location", function \(event\)/);
  assert.match(js, /else if \(cards\(\)\.length === 0\)/, "the empty-card branch leaves first-address entry inline without opening the modal");
  assert.doesNotMatch(js, /else if \(cards\(\)\.length === 0\) \{[\s\S]*?setFormOpen\(true\)/);
});

test("default-address initialization does not refresh order review when PHP already rendered the saved province/city", (t) => {
  const dom = new JSDOM(
    '<!doctype html><html><body><form class="checkout">' +
      '<input name="billing_first_name"><input name="billing_last_name"><input name="billing_phone"><input name="billing_address_1"><input name="billing_postcode">' +
      '<select id="billing_state" name="billing_state"><option value="">استان</option><option value="THR" selected>تهران</option></select>' +
      '<select id="billing_city" name="billing_city"><option value="">شهر</option><option value="تهران" selected>تهران</option></select>' +
      '<section data-jluxe-address-selector><div data-jluxe-address-list><article data-jluxe-address-card>' +
      '<input type="radio" checked data-jluxe-address-option data-jluxe-address-type="billing"><span data-jluxe-address-data hidden></span>' +
      '</article></div><p data-jluxe-address-selection-status hidden></p></section></form></body></html>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  window.jQuery = jqueryFactory(window);
  document.querySelector("[data-jluxe-address-data]").textContent = JSON.stringify({
    state: "THR", city: "تهران", city_name: "تهران", address_1: "خیابان نمونه", country: "IR",
  });
  let refreshes = 0;
  window.jQuery(document.body).on("update_checkout", () => { refreshes += 1; });
  window.eval(read("assets/js/checkout-login.js"));
  document.dispatchEvent(new window.Event("DOMContentLoaded"));
  assert.equal(document.getElementById("billing_state").value, "THR");
  assert.equal(document.getElementById("billing_city").value, "تهران");
  assert.equal(refreshes, 0, "an identical PHP-rendered province/city pair needs no extra order-review request");
});

test("repeated state changes with the same value still reach body-level shipping listeners", (t) => {
  const dom = new JSDOM('<form class="checkout"><select name="billing_state"><option value="">استان</option><option value="THR">تهران</option></select><select name="shipping_state"><option value="">استان</option><option value="THR">تهران</option></select></form>', {
    url: "https://shop.test/checkout/", runScripts: "outside-only",
  });
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  window.eval(read("assets/js/checkout-login.js"));
  document.dispatchEvent(new window.Event("DOMContentLoaded"));
  const received = [];
  document.body.addEventListener("change", (event) => received.push(event.target.name + ":" + event.target.value));
  const billing = document.querySelector('[name="billing_state"]');
  billing.value = "THR";
  billing.dispatchEvent(new window.Event("change", { bubbles: true }));
  billing.dispatchEvent(new window.Event("change", { bubbles: true }));
  const shipping = document.querySelector('[name="shipping_state"]');
  shipping.value = "THR";
  shipping.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.deepEqual(received, ["billing_state:THR", "billing_state:THR", "shipping_state:THR"]);
});

test("saved province names and city names resolve after the province cascade rebuilds the city options", async (t) => {
  const dom = new JSDOM(
    '<form class="checkout"><select id="billing_state"><option value="">استان</option><option value="THR">تهران</option></select>' +
      '<select id="billing_city"><option value="">شهر</option></select><section data-jluxe-address-selector>' +
      '<div data-jluxe-address-list><article data-jluxe-address-card><input type="radio" checked value="billing" data-jluxe-address-option>' +
      '<span hidden data-jluxe-address-data></span></article></div></section></form>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  const state = document.getElementById("billing_state");
  const city = document.getElementById("billing_city");
  document.querySelector("[data-jluxe-address-data]").textContent = JSON.stringify({
    state: "old-state-label", state_name: "تهران", city: "1973", city_name: "تهران", address_1: "خیابان نمونه", country: "IR",
  });
  state.addEventListener("change", () => {
    city.innerHTML = '<option value="">شهر</option><option value="تهران">تهران</option>';
  });
  window.eval(read("assets/js/checkout-login.js"));
  if (document.readyState === "loading") {
    await new Promise((resolve) => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
  }
  assert.equal(state.value, "THR", "the stored province display name resolves to WooCommerce's state code");
  assert.equal(city.value, "تهران", "the city display name matches the option generated by the province cascade");
});

test("opening the new-address accordion clears province and city; closing re-applies the selected card", () => {
  const js = read("assets/js/checkout-login.js");
  // استان/شهر برای آدرس جدید همیشه خالی شروع می‌شوند (هیچ‌وقت کش نیستند).
  assert.match(js, /applyStateCity\("", ""\)/);
  // بستن بدون ذخیره، فرم را به آدرس انتخاب‌شده برمی‌گرداند.
  assert.match(js, /Closing via the toggle is equivalent to the explicit close button/);
  assert.match(js, /restoreSelectedAddress\(\)/);
});

test("Persian and Arabic digits are converted before the address is saved", () => {
  const js = read("assets/js/checkout-login.js");
  assert.match(js, /toLatinDigits/);
  assert.match(js, /۰۱۲۳۴۵۶۷۸۹/);
  assert.match(js, /٠١٢٣٤٥٦٧٨٩/);
});

test("classic checkout keeps the address selector visible through payment in its one-page flow", () => {
  const js = read("assets/js/woocommerce.js");
  const template = read("woocommerce/checkout/form-checkout.php");
  assert.match(template, /jluxe-checkout-panel/);
  assert.match(template, /jluxe_render_checkout_shipping_fragment\(\)/);
  assert.doesNotMatch(js, /addressSelector\.style\.display = showShipping/);
  assert.doesNotMatch(js, /placeShippingMethodsBelowAddress/);
});

test("order-pay endpoint is excluded from the OTP login redirect", () => {
  const php = read("inc/checkout-login.php");
  assert.match(php, /is_wc_endpoint_url\( 'order-pay' \)/);
});

test("full province/city map is served from a public versioned cache endpoint instead of checkout localization", () => {
  const theme = read("inc/theme-settings.php");
  const checkout = read("inc/woocommerce/checkout-fields.php");
  const map = JSON.parse(read("inc/data/iran-cities.json"));
  assert.match(theme, /location_data_version\s*=\s*is_file\(\s*\$location_data_path\s*\)\s*\?\s*\(string\)\s*filemtime\(\s*\$location_data_path\s*\)/);
  assert.match(theme, /rest_url\(\s*'jluxe\/v1\/location-data'\s*\)/);
  assert.match(theme, /'locationDataUrl'\s*=>\s*esc_url_raw\(\s*\$location_data_url\s*\)/);
  assert.match(theme, /'locationDataVersion'\s*=>\s*\$location_data_version/);
  assert.match(checkout, /register_rest_route\([\s\S]*?jluxe\/v1[\s\S]*?location-data/);
  assert.match(checkout, /'permission_callback'\s*=>\s*'__return_true'/);
  assert.match(checkout, /Cache-Control', 'public, max-age=86400/);
  assert.ok(Object.keys(map).length >= 30, "the background map covers all Iranian provinces");
  assert.ok(Object.values(map).every((cities) => Array.isArray(cities) && cities.length > 0));
});

test("checkout address localize carries no dead provinces/cities payload", () => {
  const php = read("inc/checkout-login.php");
  // استان/شهر همان فیلدهای واقعی ووکامرس‌اند؛ localize کردن دوبارهٔ دادهٔ
  // شهرها فقط payload مرده در هر بارگذاری چک‌اوت بود.
  assert.match(php, /JLUXE_CHECKOUT_ADDRESS/);
  assert.doesNotMatch(php, /'provinces'\s*=>/);
  assert.doesNotMatch(php, /'cities'\s*=>/);
  const js = read("assets/js/checkout-login.js");
  assert.doesNotMatch(js, /config\.provinces/);
  assert.doesNotMatch(js, /config\.cities/);
});

test("billing/shipping meta edits skip the atomic saved-list write", () => {
  const php = read("inc/checkout-login.php");
  const save = php.slice(php.indexOf("function jluxe_save_customer_address"), php.indexOf("function jluxe_ajax_save_checkout_address"));
  assert.match(save, /if \( ! \$is_meta_address \) \{\s*\$persisted_address = jluxe_upsert_saved_address_atomically\(/);
  assert.doesNotMatch(save, /update_user_meta\( \$user_id, 'jluxe_saved_addresses'/);
  assert.match(php, /function jluxe_upsert_saved_address_atomically[\s\S]*?update_user_meta\( \$user_id, \$meta_key, \$saved, \$stored_snapshot \)/);
});

test("editing a legacy DSN address migrates its source record instead of duplicating it", () => {
  const php = read("inc/checkout-login.php");
  assert.match(php, /function jluxe_dsn_checkout_address_id\( array \$dsn \): string/);
  assert.match(php, /if \( 0 === strpos\( \$address_id, 'dsn-' \) \)[\s\S]*?jluxe_dsn_checkout_address_id\( \$dsn \) === \$address_id[\s\S]*?\$dsn_address_to_migrate_id = \$address_id/);
  assert.match(php, /for \( \$attempt = 0; \$attempt < 3; \$attempt\+\+ \)[\s\S]*?\$current_dsn_addresses = get_user_meta\( \$user_id, 'dsn_addresses', true \)[\s\S]*?update_user_meta\( \$user_id, 'dsn_addresses', array_values\( \$remaining_dsn_addresses \), \$current_dsn_addresses \)/);
  assert.ok(php.indexOf("$persisted_addresses !== $saved") < php.indexOf("$current_dsn_addresses = get_user_meta"), "the replacement address is persisted before the latest DSN source snapshot is conditionally updated");
});

test("saving an extra address preserves account defaults and only meta-card edits update that address type", () => {
  const php = read("inc/checkout-login.php");
  const saveFunction = php.slice(php.indexOf("function jluxe_save_customer_address"), php.indexOf("function jluxe_ajax_save_checkout_address"));
  assert.match(saveFunction, /if \( \$is_meta_address \) \{\s*\$prefix = \$address_id/);
  assert.match(saveFunction, /\$prefix \. '_address_1'/);
  assert.doesNotMatch(saveFunction, /'billing_first_name'\s*=>| 'shipping_first_name'\s*=>/);
  assert.match(saveFunction, /if \( 'billing' === \$prefix \)/);
});

test("identity fields are validated before proceeding in both layouts", () => {
  const guided = exists("assets/js/checkout-guided.js") ? read("assets/js/checkout-guided.js") : "";
  if (guided) { assert.match(guided, /data-jluxe-identity-field/); assert.match(guided, /jluxe-identity-invalid/); }
  const classic = read("assets/js/woocommerce.js");
  assert.match(classic, /data-jluxe-identity-field/);
  assert.match(classic, /jluxe-identity-invalid/);
  const css = read("assets/css/checkout-login.css");
  assert.match(css, /jluxe-identity-invalid/);
});

test("checkout buttons have press, hover-lift, disabled and loading-spinner effects", () => {
  const css = readStorefrontCss();
  // فشردگی روی active و لیفت روی hover.
  assert.match(css, /\.jluxe-checkout-action-button:active:not\(:disabled\)/);
  assert.match(css, /translateY\(-1px\)/);
  // حالت disabled.
  assert.match(css, /\.jluxe-checkout-action-button:disabled/);
  // اسپینرِ بارگذاری برای دکمه‌های AJAX.
  assert.match(css, /\.jluxe-checkout-action-button\[aria-busy="true"\]::after/);
  assert.match(css, /jluxe-button-spin/);
  // افکتِ فشردگی روی کارت‌های پرداخت/ارسال.
  assert.match(css, /label\.jluxe-payment-card:active/);
  // دکمهٔ ذخیرهٔ آدرس هنگام AJAX اسپینر می‌گیرد.
  const js = read("assets/js/checkout-login.js");
  assert.match(js, /aria-busy/);
  assert.match(js, /is-loading/);
  // دکمه‌های ویرایش/حذف کارت آدرس هم افکت دارند.
  const loginCss = read("assets/css/checkout-login.css");
  assert.match(loginCss, /jluxe-checkout-addresses__action:active/);
  assert.match(loginCss, /jluxe-checkout-addresses__action:focus-visible/);
});

test("first-time users with no saved address get an inline form and never an automatic modal", () => {
  const js = read("assets/js/checkout-login.js");
  const php = read("inc/checkout-login.php");
  assert.match(php, /data-jluxe-inline-address-fields/);
  assert.match(php, /jluxe_inline_address/);
  assert.match(js, /hasSavedCardsAtLoad/);
  assert.match(js, /inlineFields\.appendChild\(billingFieldWrapper\)/);
  assert.doesNotMatch(js, /مشتریِ بدون آدرس ذخیره‌شده[\s\S]*?setFormOpen\(true\)/);
});

test("first-address login checkout stays inline, splits the visible full name, normalizes OTP phone and progressively reveals optional fields", (t) => {
  const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-checkout logged-in jluxe-checkout-no-saved-addresses"><form class="checkout">
    <section data-jluxe-address-selector data-jluxe-has-saved-addresses="0">
      <div data-jluxe-address-list></div><div data-jluxe-addresses-status></div>
      <div data-jluxe-inline-address-fields><input type="hidden" name="jluxe_inline_address" value="1"></div>
    </section>
    <div id="customer_details"><div class="woocommerce-billing-fields"><div class="woocommerce-billing-fields__field-wrapper jluxe-billing-grid">
      <p id="billing_full_name_field"><input id="jluxe_billing_full_name" name="jluxe_billing_full_name" data-jluxe-full-name="checkout"></p>
      <input type="hidden" id="billing_first_name" name="billing_first_name"><input type="hidden" id="billing_last_name" name="billing_last_name">
      <p id="billing_phone_field"><input id="billing_phone" name="billing_phone" value="۰۹۱۲۳۴۵۶۷۸۹"></p>
      <p id="billing_state_field"><select id="billing_state" name="billing_state"><option value="THR" selected>تهران</option></select></p>
      <p id="billing_city_field"><select id="billing_city" name="billing_city"><option value="تهران" selected>تهران</option></select></p>
      <p id="billing_address_1_field"><textarea id="billing_address_1" name="billing_address_1"></textarea></p>
      <p id="billing_postcode_field"><input id="billing_postcode" name="billing_postcode"></p>
    </div></div></div>
    <ul><li><input type="radio" name="shipping_method[0]" value="post:1" id="rate-post" checked><label for="rate-post">پست پیشتاز</label></li>
    <li><input type="radio" name="shipping_method[0]" value="tipax:1" id="rate-tipax"><label for="rate-tipax">تیپاکس</label></li></ul>
    <div class="woocommerce-additional-fields"><button type="button" data-jluxe-optional-toggle aria-expanded="false" aria-controls="optional-fields">+ افزودن تلفن ثابت یا توضیحات سفارش</button>
      <div id="optional-fields" data-jluxe-optional-group hidden><p id="billing_landline_field"><input name="billing_landline"></p><p id="order_comments_field"><textarea name="order_comments"></textarea></p></div>
    </div>
  </form></body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only" });
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  window.jQuery = jqueryFactory(window);
  window.eval(read("assets/js/checkout-login.js"));
  document.dispatchEvent(new window.Event("DOMContentLoaded"));
  const section = document.querySelector("[data-jluxe-address-selector]");
  const wrapper = document.querySelector(".woocommerce-billing-fields__field-wrapper");
  assert.equal(section.querySelector("[data-jluxe-address-modal]"), null, "a first-time customer has no modal at all");
  assert.equal(section.querySelector("[data-jluxe-inline-address-fields]").contains(wrapper), true, "real WooCommerce field rows are mounted in the inline address section");
  assert.equal(document.getElementById("billing_phone").value, "09123456789", "the OTP phone is immediately converted to Latin digits");
  const fullName = document.getElementById("jluxe_billing_full_name");
  fullName.value = "سارا محمدی";
  fullName.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(document.getElementById("billing_first_name").value, "سارا");
  assert.equal(document.getElementById("billing_last_name").value, "محمدی");
  const postcode = document.getElementById("billing_postcode_field");
  assert.equal(postcode.hidden, true, "postal rate does not force open the optional postcode field");
  document.getElementById("rate-tipax").checked = true;
  document.getElementById("rate-tipax").dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(postcode.hidden, true, "switching carriers never changes postcode optionality");
  const optionalButton = document.querySelector("[data-jluxe-optional-toggle]");
  const optionalGroup = document.querySelector("[data-jluxe-optional-group]");
  assert.equal(optionalGroup.hidden, true, "empty landline/order notes start collapsed");
  optionalButton.click();
  assert.equal(optionalGroup.hidden, false, "the optional text control reveals both additional inputs");
});

test("province and city are validated before proceeding to payment in both layouts", () => {
  const classic = read("assets/js/woocommerce.js");
  assert.match(classic, /استان\/شهر \(billing_state\/billing_city\) در آکاردئونِ آدرس‌اند/);
  assert.match(classic, /getElementById\("billing_state"\)/);
  assert.match(classic, /getElementById\("billing_city"\)/);
  const guided = exists("assets/js/checkout-guided.js") ? read("assets/js/checkout-guided.js") : "";
  if (guided) { assert.match(guided, /استان\/شهر در آکاردئونِ آدرس‌اند/); assert.match(guided, /getElementById\("billing_state"\)/); }
});

test("OTP login redirect is skipped when the cart is empty", () => {
  const php = read("inc/checkout-login.php");
  assert.match(php, /WC\(\)->cart && WC\(\)->cart->is_empty\(\)/);
});

test("address edit/delete buttons are icon-only and delete resets an open edit first", () => {
  const php = read("inc/checkout-login.php");
  // متن «ویرایش»/«حذف» حذف شده؛ فقط آیکون + aria-label/title می‌ماند.
  assert.doesNotMatch(php, /<span>ویرایش<\/span>/);
  assert.doesNotMatch(php, /<span>حذف<\/span>/);
  assert.match(php, /title="ویرایش آدرس"/);
  assert.match(php, /title="حذف آدرس"/);
  const js = read("assets/js/checkout-login.js");
  assert.doesNotMatch(js, /editBtn\.textContent = "ویرایش"/);
  assert.doesNotMatch(js, /deleteBtn\.textContent = "حذف"/);
  // حذف هنگام باز بودن ویرایش: اول state ویرایش ریست می‌شود تا حذف تمیز انجام شود.
  assert.match(js, /اگر ویرایشِ آدرس دیگری باز است/);
  assert.match(js, /editingAddressId = null;/);
  // دکمه‌های عملیاتی بیرون از label مستقل رادیو قرار دارند؛ نیازی به
  // جلوگیری مصنوعی از فوکوس/فعال‌شدن با mousedown نیست.
  assert.doesNotMatch(js, /editBtn\.addEventListener\("mousedown"/);
  assert.doesNotMatch(js, /deleteBtn\.addEventListener\("mousedown"/);
  assert.match(php, /<div class="jluxe-checkout-addresses__card[\s\S]*?<label class="jluxe-checkout-addresses__choice"/);
  const css = read("assets/css/checkout-login.css");
  // دکمه‌ها مربعی/آیکونی‌اند.
  assert.match(css, /jluxe-checkout-addresses__action \{[\s\S]*?width: 2\.25rem/);
});

test("legacy numeric state/city IDs are omitted from the address line instead of printing raw", () => {
  const js = read("assets/js/checkout-login.js");
  // isNumericId helper exists and is used for both state and city fallbacks.
  assert.match(js, /function isNumericId\(value\)/);
  assert.match(js, /else if \(address\.state && !isNumericId\(address\.state\)\)/);
  assert.match(js, /else if \(address\.city && !isNumericId\(address\.city\)\)/);
  // Raw numeric IDs must never be pushed into the display parts.
  assert.doesNotMatch(js, /else if \(address\.state\) parts\.push\(String\(address\.state\)\)/);
  assert.doesNotMatch(js, /else if \(address\.city\) parts\.push\(String\(address\.city\)\)/);
});

test("checkout address changes are replayed once after the user pauses, including the province-to-city cascade", async (t) => {
  const js = read("assets/js/checkout-login.js");
  const dom = new JSDOM(
    '<form class="checkout"><input name="billing_address_1"><input name="billing_phone"><input name="billing_email"><select name="billing_state"><option value="">—</option><option value="THR">تهران</option></select><select name="billing_city"><option value="">—</option><option value="city">شهر</option></select></form>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  window.eval(js);
  document.dispatchEvent(new window.Event("DOMContentLoaded"));

  const form = document.querySelector("form.checkout");
  const address = form.querySelector('[name="billing_address_1"]');
  const phone = form.querySelector('[name="billing_phone"]');
  const email = form.querySelector('[name="billing_email"]');
  const state = form.querySelector('[name="billing_state"]');
  const city = form.querySelector('[name="billing_city"]');
  const changes = [];
  const localAddressChanges = [];
  address.addEventListener("change", () => localAddressChanges.push(address.value));
  // WooCommerce delegates order-review refreshes above the form. Text fields
  // still notify their local validators but never bubble to those handlers.
  document.body.addEventListener("change", event => changes.push(event.target.name));
  state.addEventListener("change", () => {
    if (state.value === "THR" && !city.value) {
      // The production province cascade updates the dependent control before
      // the coalesced state change reaches WooCommerce; it does not emit a
      // second checkout refresh for that derived value.
      city.value = "city";
    }
  });

  address.value = "خیابان اول";
  address.dispatchEvent(new window.Event("input", { bubbles: true }));
  address.value = "خیابان دوم";
  address.dispatchEvent(new window.Event("input", { bubbles: true }));
  await new Promise(resolve => window.setTimeout(resolve, 100));
  assert.deepEqual(changes, [], "typing does not start checkout refreshes before the quiet period");
  await new Promise(resolve => window.setTimeout(resolve, 200));
  assert.deepEqual(changes, [], "the trailing address change never reaches WooCommerce's body-level order-review handler");
  assert.deepEqual(localAddressChanges, ["خیابان دوم"], "the field-level validator still receives the latest value once");

  phone.value = "09120000000";
  phone.dispatchEvent(new window.Event("input", { bubbles: true }));
  email.value = "person@example.test";
  email.dispatchEvent(new window.Event("input", { bubbles: true }));
  await new Promise(resolve => window.setTimeout(resolve, 280));
  assert.deepEqual(changes, [], "typing phone/email does not trigger checkout changes");

  state.value = "THR";
  state.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(city.value, "city", "the province cascade updates the dependent city synchronously");
  city.dispatchEvent(new window.Event("change", { bubbles: true }));
  address.value = "نشانی تازه پس از تغییر استان";
  address.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.deepEqual(changes, ["billing_state", "billing_city"], "province and city changes still bubble for transport integrations while text-address changes are stopped");
  await new Promise(resolve => window.setTimeout(resolve, 280));
  assert.deepEqual(changes, ["billing_state", "billing_city"], "the final address value never triggers an order-review refresh");
  assert.deepEqual(localAddressChanges, ["خیابان دوم", "نشانی تازه پس از تغییر استان"], "client-side address listeners continue receiving text changes");
});

test("input and textarea address/postcode changes never reach checkout update handlers", async (t) => {
  const dom = new JSDOM('<form class="checkout"><textarea name="billing_address_1"></textarea><input name="shipping_address_1"><input name="billing_postcode"><input name="shipping_postcode"></form>', {
    url: "https://shop.test/checkout/", runScripts: "outside-only",
  });
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  window.eval(read("assets/js/checkout-login.js"));
  document.dispatchEvent(new window.Event("DOMContentLoaded"));
  let bodyChanges = 0;
  let localChanges = 0;
  document.body.addEventListener("change", () => { bodyChanges += 1; });
  document.querySelectorAll('form.checkout input, form.checkout textarea').forEach((input) => {
    input.addEventListener("change", () => { localChanges += 1; });
    input.value = "test";
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  const billingAddress = document.querySelector('textarea[name="billing_address_1"]');
  billingAddress.dispatchEvent(new window.Event("blur"));
  // Browsers emit change when a modified text field loses focus; emulate it explicitly in JSDOM.
  billingAddress.dispatchEvent(new window.Event("change", { bubbles: true }));
  await new Promise((resolve) => window.setTimeout(resolve, 300));
  assert.equal(localChanges, 5, "each field retains its local change event, including textarea blur and its settled input");
  assert.equal(bodyChanges, 0, "no input or textarea address/postcode change reaches the delegated update_order_review handler");
  assert.match(read("assets/js/checkout-login.js"), /form\.checkout :is\(input, textarea\)\[name="billing_address_1"\]/, "the capture selector includes textarea address fields");
});

test("postcode opt-out UI is removed and legacy sentinel addresses load as blank", async (t) => {
  const php = read("inc/checkout-login.php");
  const fields = read("inc/woocommerce/checkout-fields.php");
  const checkoutTemplate = read("woocommerce/checkout/form-checkout.php");
  assert.doesNotMatch(php, /jluxe_render_unknown_postcode_checkbox|jluxe_add_unknown_postcode_checkbox|jluxe-unknown-postcode-checkbox/);
  assert.doesNotMatch(checkoutTemplate, /data-jluxe-postcode-shortcuts/);
  assert.doesNotMatch(read("assets/css/checkout-login.css"), /jluxe-unknown-postcode/);
  assert.match(fields, /\$fields\['billing'\]\['billing_postcode'\]\['label'\]\s*=\s*'کد پستی'/);
  assert.match(fields, /\$fields\['billing'\]\['billing_postcode'\]\['placeholder'\]\s*=\s*'کد پستی ۱۰ رقمی \(برای ارسال دقیق‌تر\)'/);
  assert.match(php, /<label for="jluxe-new-address-postcode">کد پستی<\/label>/);
  assert.match(php, /placeholder="کد پستی ۱۰ رقمی \(برای ارسال دقیق‌تر\)"/);
  assert.doesNotMatch(read("assets/js/checkout-login.js"), /syncUnknownPostcodeFor|installUnknownPostcodeShortcuts/);

  const dom = new JSDOM(
    '<form class="checkout">' +
      '<select id="billing_state" name="billing_state"><option value="">استان</option><option value="THR">تهران</option></select>' +
      '<select id="billing_city" name="billing_city"><option value="">شهر</option><option value="1">تهران</option></select>' +
      '<input id="billing_postcode" name="billing_postcode"><input id="billing_address_1" name="billing_address_1">' +
      '<section data-jluxe-address-selector><div data-jluxe-address-list><article data-jluxe-address-card>' +
        '<input type="radio" checked value="saved" data-jluxe-address-option>' +
        '<span hidden data-jluxe-address-data></span><button type="button" data-jluxe-address-edit>ویرایش</button>' +
      '</article></div><button type="button" data-jluxe-address-toggle>آدرس جدید</button>' +
      '<div data-jluxe-address-modal hidden><div data-jluxe-address-form hidden role="dialog" aria-modal="true"><h3 data-jluxe-address-form-title>افزودن آدرس جدید</h3>' +
        '<input data-jluxe-identity-field="first_name"><input data-jluxe-identity-field="last_name"><input data-jluxe-identity-field="phone">' +
        '<input data-jluxe-new-field="postcode" id="jluxe-new-address-postcode"><label for="jluxe-new-address-postcode">کد پستی</label>' +
        '<input data-jluxe-new-field="address_1"><input data-jluxe-new-field="landline">' +
        '<button type="button" data-jluxe-address-close>بستن</button><button type="button" data-jluxe-address-save>ذخیره</button>' +
        '<p data-jluxe-address-status hidden></p></div></div></section></form>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  document.querySelector("[data-jluxe-address-data]").textContent = JSON.stringify({
    id: "saved", first_name: "نام", last_name: "خانوادگی", phone: "09120000000",
    address_1: "خیابان", postcode: "1111111111", state: "THR", city: "1", country: "IR",
  });
  window.eval(read("assets/js/checkout-login.js"));
  if (document.readyState === "loading") {
    await new Promise((resolve) => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
  }
  const postcode = document.getElementById("billing_postcode");
  const editPostcode = document.getElementById("jluxe-new-address-postcode");
  assert.equal(postcode.value, "", "the old sentinel is not copied into checkout billing");
  assert.equal(postcode.hidden, false, "the postcode remains visible and editable");
  assert.equal(document.querySelector("[data-jluxe-address-option]").checked, true);
  document.querySelector("[data-jluxe-address-edit]").click();
  assert.equal(editPostcode.value, "", "editing a legacy saved address shows an empty postcode");
  assert.equal(editPostcode.hidden, false);
});

test("saved-address radios have unique values and checked state wins over stale selected-card classes", async (t) => {
  const dom = new JSDOM(
    '<form class="checkout"><input id="jluxe_billing_full_name" name="jluxe_billing_full_name" data-jluxe-full-name="checkout"><input id="billing_address_1"><input id="billing_address_2"><input id="billing_postcode"><input id="billing_first_name"><input id="billing_last_name"><input id="billing_phone"><input id="billing_landline"><input id="billing_country">' +
      '<select id="billing_state"><option value="">استان</option><option value="THR">تهران</option><option value="FAR">فارس</option></select>' +
      '<select id="billing_city"><option value="">شهر</option><option value="تهران">تهران</option><option value="شیراز">شیراز</option></select>' +
      '<section data-jluxe-address-selector><div data-jluxe-address-list>' +
      '<label class="jluxe-checkout-addresses__card" data-jluxe-address-card><input type="radio" name="jluxe_saved_address" value="address-one" data-jluxe-address-type="billing" checked data-jluxe-address-option><span data-jluxe-address-data hidden></span></label>' +
      '<label class="jluxe-checkout-addresses__card is-selected" data-jluxe-address-card><input type="radio" name="jluxe_saved_address" value="address-two" data-jluxe-address-type="billing" data-jluxe-address-option><span data-jluxe-address-data hidden></span></label>' +
      '</div><button type="button" data-jluxe-address-toggle></button><div data-jluxe-address-modal hidden><div data-jluxe-address-form hidden></div></div></section></form>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  const cards = Array.from(document.querySelectorAll("[data-jluxe-address-card]"));
  cards[0].querySelector("[data-jluxe-address-data]").textContent = JSON.stringify({ id: "one", first_name: "نام اول", last_name: "خانواده اول", address_1: "آدرس اول", state: "THR", city: "تهران", country: "IR" });
  cards[1].querySelector("[data-jluxe-address-data]").textContent = JSON.stringify({ id: "two", first_name: "نام دوم", last_name: "خانواده دوم", address_1: "آدرس دوم", state: "FAR", city: "شیراز", country: "IR" });
  assert.notEqual(cards[0].querySelector("input").value, cards[1].querySelector("input").value);

  window.eval(read("assets/js/checkout-login.js"));
  if (document.readyState === "loading") {
    await new Promise((resolve) => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
  }
  assert.equal(cards[0].classList.contains("is-selected"), true, "initialization aligns the class with the checked radio");
  assert.equal(cards[1].classList.contains("is-selected"), false, "a stale selected class cannot contradict the radio state");

  const secondRadio = cards[1].querySelector("input");
  secondRadio.checked = true;
  secondRadio.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(cards[0].classList.contains("is-selected"), false);
  assert.equal(cards[1].classList.contains("is-selected"), true);
  assert.equal(document.getElementById("billing_address_1").value, "آدرس دوم", "the second address is applied based on its explicit billing type, not its unique value");
  const fullName = document.getElementById("jluxe_billing_full_name");
  assert.equal(fullName.value, "نام دوم خانواده دوم", "selecting a saved card synchronizes its recipient name into the checkout full-name control");
  fullName.value = "پروفایل قدیمی";
  document.querySelector("form.checkout").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  assert.equal(document.getElementById("billing_first_name").value, "نام دوم", "submit never overwrites a selected card's recipient first name with the stale hidden full-name control");
  assert.equal(document.getElementById("billing_last_name").value, "خانواده دوم");
});

test("editing a non-selected saved address loads and saves that record's own province and city", async (t) => {
  const dom = new JSDOM(
    '<form><input id="billing_first_name"><input id="billing_last_name"><input id="billing_phone"><input id="billing_address_1"><input id="billing_address_2"><input id="billing_postcode"><input id="billing_country"><input id="billing_landline">' +
      '<select id="billing_state"><option value="">استان</option><option value="THR">تهران</option><option value="FAR">فارس</option></select>' +
      '<select id="billing_city"><option value="">شهر</option><option value="1">تهران</option><option value="2">شیراز</option></select>' +
      '<section data-jluxe-address-selector><div data-jluxe-address-list>' +
      '<label data-jluxe-address-card><input type="radio" name="jluxe_saved_address" value="address-one" data-jluxe-address-type="billing" checked data-jluxe-address-option><span data-jluxe-address-data hidden></span><button type="button" data-jluxe-address-edit>ویرایش اول</button></label>' +
      '<label data-jluxe-address-card><input type="radio" name="jluxe_saved_address" value="address-two" data-jluxe-address-type="billing" data-jluxe-address-option><span data-jluxe-address-data hidden></span><button type="button" data-jluxe-address-edit>ویرایش دوم</button></label>' +
      '</div><p data-jluxe-address-selection-status hidden></p><button type="button" data-jluxe-address-toggle></button>' +
      '<div data-jluxe-address-modal hidden><div data-jluxe-address-form hidden role="dialog" aria-modal="true"><h3 data-jluxe-address-form-title></h3>' +
      '<input data-jluxe-identity-field="first_name"><input data-jluxe-identity-field="last_name"><input data-jluxe-identity-field="phone">' +
      '<input data-jluxe-new-field="address_1"><input data-jluxe-new-field="postcode"><input data-jluxe-new-field="landline">' +
      '<button type="button" data-jluxe-address-close>بستن</button><button type="button" data-jluxe-address-save>ذخیره</button><p data-jluxe-address-status hidden></p>' +
      '</div></div></section></form>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  const cards = Array.from(document.querySelectorAll("[data-jluxe-address-card]"));
  cards[0].querySelector("[data-jluxe-address-data]").textContent = JSON.stringify({
    id: "one", first_name: "نام اول", last_name: "خانواده اول", phone: "09120000001", address_1: "نشانی اول", state: "THR", state_name: "تهران", city: "1", city_name: "تهران", country: "IR",
  });
  cards[1].querySelector("[data-jluxe-address-data]").textContent = JSON.stringify({
    id: "two", first_name: "نام دوم", last_name: "خانواده دوم", phone: "09120000002", address_1: "نشانی دوم", state: "FAR", state_name: "فارس", city: "2", city_name: "شیراز", country: "IR",
  });
  window.JLUXE_CHECKOUT_ADDRESS = { ajaxUrl: "https://shop.test/admin-ajax.php", nonce: "test-nonce" };
  window.eval(read("assets/js/checkout-login.js"));
  if (document.readyState === "loading") {
    await new Promise((resolve) => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
  }
  assert.equal(document.getElementById("billing_state").value, "THR");
  assert.equal(document.getElementById("billing_city").value, "1");

  cards[1].querySelector("[data-jluxe-address-edit]").click();
  assert.equal(document.getElementById("billing_state").value, "FAR", "editing another card loads its province rather than the currently selected card's province");
  assert.equal(document.getElementById("billing_city").value, "2", "the edited address's city is resolved after its province");
  assert.equal(document.querySelector('[data-jluxe-address-form-title]').textContent, "ویرایش آدرس");

  let saveRequest;
  window.fetch = (_url, options) => {
    saveRequest = new URLSearchParams(options.body);
    return Promise.resolve({
      ok: true,
      status: 200,
      text: () => Promise.resolve(JSON.stringify({ success: true, data: {
        saved_id: "two",
        addresses: [{ type: "billing", label: "آدرس ویرایش‌شده", address: {
          id: "two", first_name: "نام دوم", last_name: "خانواده دوم", phone: "09120000002", address_1: "نشانی ویرایش‌شده", state: "FAR", state_name: "فارس", city: "2", city_name: "شیراز", country: "IR",
        } }],
      } })),
    });
  };
  document.querySelector("[data-jluxe-new-field='address_1']").value = "نشانی ویرایش‌شده";
  document.querySelector("[data-jluxe-address-save]").click();
  await new Promise((resolve) => window.setTimeout(resolve, 0));
  assert.equal(saveRequest.get("address_id"), "two", "the edit keeps the original record identifier");
  assert.equal(saveRequest.get("state"), "FAR");
  assert.equal(saveRequest.get("city"), "2");
  assert.equal(saveRequest.get("state_name"), "فارس");
  assert.equal(saveRequest.get("city_name"), "شیراز");
  const renderedCard = document.querySelector("[data-jluxe-address-card]");
  const editButton = renderedCard.querySelector("[data-jluxe-address-edit]");
  assert.equal(renderedCard.tagName, "DIV", "interactive card actions are not placed inside a label");
  assert.equal(renderedCard.querySelector("label").contains(editButton), false, "edit and delete controls are outside the radio's clickable label");
});

test("checkout-login leaves guest billing phone validation to the checkout bundle", async (t) => {
  const dom = new JSDOM(
    '<!doctype html><html><body><form class="checkout"><p class="form-row"><input id="billing_phone" name="billing_phone"></p></form></body></html>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  t.after(() => dom.window.close());
  const { window } = dom;
  const input = window.document.getElementById("billing_phone");
  window.eval(read("assets/js/checkout-login.js"));
  if (window.document.readyState === "loading") {
    await new Promise((resolve) => window.document.addEventListener("DOMContentLoaded", resolve, { once: true }));
  }
  input.value = "bad-number";
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(window.document.querySelector("[data-jluxe-phone-error]"), null, "the address bundle does not create a second guest-phone error");
  assert.doesNotMatch(read("assets/js/checkout-login.js"), /guestPhone/);
  assert.match(read("assets/js/woocommerce.js"), /data-jluxe-mobile-validation/);
});

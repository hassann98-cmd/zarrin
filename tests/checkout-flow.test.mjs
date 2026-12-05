import { readWooCommerceSource } from "./helpers/theme-source.mjs";
import { readStorefrontCss } from "./helpers/storefront-css.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { JSDOM } from "jsdom";
import jqueryFactory from "jquery";

const source = fs.readFileSync(new URL("../assets/js/woocommerce.js", import.meta.url), "utf8");
const cartTemplate = fs.readFileSync(new URL("../woocommerce/cart/cart.php", import.meta.url), "utf8");
const cartTotalsTemplate = fs.readFileSync(new URL("../woocommerce/cart/cart-totals.php", import.meta.url), "utf8");
const checkoutTemplate = fs.readFileSync(new URL("../woocommerce/checkout/form-checkout.php", import.meta.url), "utf8");
const reviewOrderTemplate = fs.readFileSync(new URL("../woocommerce/checkout/review-order.php", import.meta.url), "utf8");
const paymentTemplate = fs.readFileSync(new URL("../woocommerce/checkout/payment.php", import.meta.url), "utf8");
const paymentMethodTemplate = fs.readFileSync(new URL("../woocommerce/checkout/payment-method.php", import.meta.url), "utf8");
const shippingTemplate = fs.readFileSync(new URL("../woocommerce/cart/cart-shipping.php", import.meta.url), "utf8");
const paginationTemplate = fs.readFileSync(new URL("../woocommerce/loop/pagination.php", import.meta.url), "utf8");
const paymentSource = readWooCommerceSource();
const themeSettingsSource = fs.readFileSync(new URL("../inc/theme-settings.php", import.meta.url), "utf8");
const settingsAdminSource = fs.readFileSync(new URL("../inc/theme-settings-admin.php", import.meta.url), "utf8");
const settingsRenderSource = fs.readFileSync(new URL("../inc/theme-settings-render.php", import.meta.url), "utf8");
const settingsSanitizeSource = fs.readFileSync(new URL("../inc/theme-settings-sanitize.php", import.meta.url), "utf8");
const storefrontStyles = readStorefrontCss();

function extractDocumentedIife(markerText, endMarker) {
  const marker = source.indexOf(markerText);
  assert.ok(marker >= 0, `source contains ${markerText}`);
  const start = source.lastIndexOf("/**", marker);
  const end = source.indexOf(endMarker, marker);
  assert.ok(start >= 0 && end > marker, `the ${markerText} block can be isolated`);
  return source.slice(start, end);
}

const cityScript = extractDocumentedIife(
  " * شهرستان (billing_city)",
  "/**\n * پیش‌نمایش عکس‌های دیگرِ محصول روی کارت",
);
const checkoutScript = extractDocumentedIife(
  "Keep the separately rendered place-order control in sync with live WooCommerce totals.",
  "/* @jluxe-bundle:cart-checkout:end */",
);
const checkoutNavigationScript = extractDocumentedIife(
  " * Show a clear, reversible loading state while cart/checkout links navigate.",
  "/** Immediate, truthful product-add feedback; confirmed cart totals stay server-owned. */",
);
const postcodeRequirementScript = extractDocumentedIife(
  " * R307 — کد پستی فقط برای نرخِ انتخاب‌شدهٔ ادارهٔ پست",
  "/**\n * R289 — ارقامِ فارسی/عربی",
);
const checkoutKeyboardScript = extractDocumentedIife(
  " * R308 — با بازشدن/تغییر اندازه‌ی کیبورد موبایل",
  "/**\n * R289 — ارقامِ فارسی/عربی",
);
const checkoutDigitsScript = extractDocumentedIife(
  " * R289 — ارقامِ فارسی/عربی را پیش از validation",
  "/* @jluxe-bundle:cart-checkout:end */",
);
const paginationScript = extractDocumentedIife(
  " * اینپوتِ پرشِ صفحه در پاژینیشنِ آرشیوِ محصولات",
  "/**\n * پاپ‌آپِ آلبومِ تصاویرِ محصول",
);

const cityMap = {
  THR: ["تهران", "ری", "اسلامشهر"],
  KHZ: ["اهواز", "آبادان"],
};

function bootCity({ state = "THR", initialCity = "", map = cityMap, copy = {} } = {}) {
  const cityOption = initialCity
    ? `<option value="${initialCity}" selected>${initialCity}</option>`
    : "";
  const dom = new JSDOM(
    `<!doctype html><html><body>
      <p class="form-row validate-required" id="billing_state_field">
        <label for="billing_state">استان</label>
        <select id="billing_state" name="billing_state" aria-required="true">
          <option value="">انتخاب استان</option>
          <option value="THR" ${state === "THR" ? "selected" : ""}>تهران</option>
          <option value="KHZ" ${state === "KHZ" ? "selected" : ""}>خوزستان</option>
          <option value="UNKNOWN" ${state === "UNKNOWN" ? "selected" : ""}>استان دیگر</option>
        </select>
      </p>
      <p class="form-row validate-required" id="billing_city_field">
        <label for="billing_city">شهر</label>
        <select id="billing_city" name="billing_city" aria-required="true">
          <option value="">ابتدا استان را انتخاب کنید</option>${cityOption}
        </select>
      </p>
    </body></html>`,
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  const { window } = dom;
  window.JLuxeThemeSettings = { iranCities: map, cartCheckout: { copy } };
  window.jQuery = jqueryFactory(window);
  let cityChangeCount = 0;
  window.document.getElementById("billing_city").addEventListener("change", () => {
    cityChangeCount += 1;
  });
  window.eval(cityScript);
  return {
    dom,
    window,
    cityChanges: () => cityChangeCount,
    state: window.document.getElementById("billing_state"),
    city: window.document.getElementById("billing_city"),
  };
}

function bootAccountCities({
  billingState = "THR",
  billingCity = "تهران",
  shippingState = "KHZ",
  shippingCity = "اهواز",
} = {}) {
  const addressMarkup = (prefix, state, city) => `
    <p id="${prefix}_state_field"><select id="${prefix}_state" name="${prefix}_state">
      <option value="THR" ${state === "THR" ? "selected" : ""}>تهران</option>
      <option value="KHZ" ${state === "KHZ" ? "selected" : ""}>خوزستان</option>
    </select></p>
    <p id="${prefix}_city_field"><select id="${prefix}_city" name="${prefix}_city">
      <option value="">انتخاب شهرستان</option>
      <option value="${city}" selected>${city}</option>
    </select></p>`;
  const dom = new JSDOM(
    `<!doctype html><html><body class="woocommerce-account woocommerce-edit-address">
      <form class="woocommerce-address-fields">
        ${addressMarkup("billing", billingState, billingCity)}
        ${addressMarkup("shipping", shippingState, shippingCity)}
      </form>
    </body></html>`,
    { url: "https://shop.test/my-account/edit-address/billing/", runScripts: "outside-only" },
  );
  const { window } = dom;
  window.JLuxeThemeSettings = { iranCities: cityMap, cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  window.eval(cityScript);
  return {
    window,
    billingState: window.document.getElementById("billing_state"),
    billingCity: window.document.getElementById("billing_city"),
    shippingState: window.document.getElementById("shipping_state"),
    shippingCity: window.document.getElementById("shipping_city"),
  };
}

function bootCheckout({
  shippingSection = true,
  shippingRates = ["flat_rate:1"],
  shippingChecked = false,
  shippingKinds = [],
  paymentMethods = ["bacs"],
  unavailablePaymentMethods = false,
  requiredCity = false,
} = {}) {
  const shippingMarkup = shippingSection
    ? `<section id="jluxe-shipping-section">
        ${shippingRates.map((rate, index) => `<input class="shipping_method" type="radio" data-jluxe-shipping-kind="${shippingKinds[index] || "other"}" name="shipping_method[${index}]" value="${rate}" ${shippingChecked && index === 0 ? "checked" : ""}><label class="jluxe-shipping-card" for="shipping-${index}">روش ارسال ${index + 1}</label><details class="jluxe-shipping-method-accordion"><summary>توضیحات روش ارسال</summary><div>کرایه پس‌کرایه است.</div></details>`).join("")}
        <p data-jluxe-shipping-error hidden role="alert">روش ارسال را انتخاب کنید.</p>
      </section>`
    : "";
  const paymentMarkup = paymentMethods
    .map((method) => `<input class="payment_method" type="radio" name="payment_method" value="${method}">`)
    .join("") + (unavailablePaymentMethods ? '<li data-jluxe-no-payment-methods><p>درگاه پرداخت در دسترس نیست.</p></li>' : "");
  const cityMarkup = requiredCity
    ? `<p class="form-row validate-required" id="billing_city_field">
        <label for="billing_city">شهر</label>
        <select id="billing_city" name="billing_city" aria-required="true">
          <option value="">ابتدا استان را انتخاب کنید</option>
          <option value="تهران">تهران</option>
        </select>
      </p>`
    : "";

  const dom = new JSDOM(
    `<!doctype html><html><body>
      <form class="checkout woocommerce-checkout">
        <div id="customer_details"><h3>اطلاعات ارسال</h3>${cityMarkup}</div>
        <div id="jluxe-payment-column">
          <div id="payment">
            ${paymentMarkup}
            <p data-jluxe-payment-error hidden>روش پرداخت را انتخاب کنید.</p>
          </div>
        </div>
        <div id="order_review">${shippingMarkup}</div>
        <div id="jluxe-payment-submit">
          <div class="form-row place-order mt-4">
            <label><input id="terms" type="checkbox" name="terms" value="1"> شرایط را می‌پذیرم</label>
            <div class="jluxe-checkout-place-order-row">
              <button id="place_order" name="woocommerce_checkout_place_order" type="submit" class="jluxe-checkout-action-button jluxe-checkout-action-button--primary">ثبت سفارش</button>
            </div>
            <input type="hidden" name="woocommerce-process-checkout-nonce" value="test-nonce">
          </div>
        </div>
      </form>
    </body></html>`,
    { url: "https://shop.test/checkout/", runScripts: "outside-only", pretendToBeVisual: true },
  );
  const { window } = dom;
  const $ = jqueryFactory(window);
  $.expr.pseudos.visible = (element) => {
    for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
      if (node.hidden || node.style.display === "none") return false;
    }
    return true;
  };
  window.jQuery = $;
  window.jluxeWcSettings = { cartUrl: "/basket/" };
  window.JLuxeThemeSettings = {
    cartCheckout: {
      copy: {
        checkout_next_button: "رفتن به مرحله پرداخت",
        checkout_back_to_cart_button: "بازگشت به سبد",
      },
    },
  };
  const scrolls = [];
  window.HTMLElement.prototype.scrollIntoView = function (options = {}) {
    scrolls.push({ target: "element", id: this.id, behavior: options.behavior, block: options.block });
  };
  window.scrollTo = (options, y) => {
    const position = typeof options === "object" ? options : { left: options, top: y };
    scrolls.push({ target: "window", top: position.top, behavior: position.behavior || "auto" });
  };
  // Keep the 1.7.58 post-AJAX gateway cleanup deterministic; tests dispatch
  // events but never perform an order, network request, or asynchronous timer.
  window.setTimeout = () => 1;
  window.eval(checkoutScript);
  return { dom, window, scrolls, $ };
}

function dispatchSubmit(window) {
  const form = window.document.querySelector("form.checkout");
  let reachedForm = false;
  form.addEventListener("submit", () => {
    reachedForm = true;
  });
  const event = new window.Event("submit", { bubbles: true, cancelable: true });
  form.dispatchEvent(event);
  return { event, reachedForm };
}

test("cart product removal is ordered to the left in the RTL mobile product row", () => {
  const removeLink = cartTemplate.match(/<a role="button" href="%s" class="([^"]*jluxe-remove-item[^"]*)"/);
  assert.ok(removeLink, "the WooCommerce remove link remains in the product row");
  assert.ok(removeLink[1].split(/\s+/).includes("order-last"));
  assert.match(cartTemplate, /class="flex items-center gap-3" data-title="<\?php echo esc_attr\( jluxe_cart_checkout_copy\( 'cart_column_product', 'محصول' \) \); \?>"/);
  assert.match(storefrontStyles, /body\.woocommerce-cart \.jluxe-remove-item\s*\{\s*order:\s*9999;/);
  assert.match(storefrontStyles, /html\s*\{\s*direction:\s*rtl;/);
});

test("cart action row remains responsive while checkout has one inline place-order action", () => {
  const actionRow = storefrontStyles.match(/\.jluxe-checkout-action-row\s*\{([^}]+)\}/)?.[1] || "";
  assert.match(actionRow, /display:\s*flex/);
  assert.match(actionRow, /flex-direction:\s*row/);
  assert.match(actionRow, /direction:\s*rtl/);
  const cartActions = cartTotalsTemplate.match(/<div class="jluxe-cart-actions jluxe-checkout-action-row">([\s\S]*?)<\/div>\s*<\?php do_action\( 'woocommerce_after_cart_totals' \);/i)?.[1] || "";
  assert.ok(cartActions, "the cart has one shared action row");
  assert.match(cartActions, /jluxe-checkout-action-button--secondary/);
  assert.match(checkoutTemplate, /class="jluxe-checkout-layout grid/);
  assert.match(checkoutTemplate, /class="jluxe-checkout-summary/);
  assert.doesNotMatch(checkoutTemplate, /data-jluxe-checkout-back|jluxe-checkout-step-actions/);
  assert.match(paymentSource, /class="jluxe-checkout-place-order-row"/);
  assert.match(paymentSource, /name="woocommerce_checkout_place_order"/);
});

test("checkout navigation CTAs announce transfer/back navigation, ignore modified clicks and clear on browser return", (t) => {
  assert.match(storefrontStyles, /\.jluxe-checkout-action-button\[data-jluxe-checkout-navigation-loading\]\s*\{/);
  assert.match(storefrontStyles, /\.jluxe-checkout-action-button\[data-jluxe-checkout-navigation-loading\]::after\s*\{/);
  const dom = new JSDOM(
    `<!doctype html><html><body class="woocommerce-cart">
      <div class="jluxe-checkout-btn-wrap"><a class="checkout-button" href="/checkout/">ثبت سفارش</a></div>
      <a data-jluxe-checkout-to-cart href="/cart/">بازگشت به سبد خرید</a>
    </body></html>`,
    { url: "https://shop.test/cart/", runScripts: "outside-only", pretendToBeVisual: true },
  );
  const { window } = dom;
  t.after(() => window.close());
  window.addEventListener("click", (event) => event.preventDefault());
  window.eval(checkoutNavigationScript);
  const { document } = window;
  const proceed = document.querySelector(".checkout-button");

  proceed.click();
  assert.equal(proceed.getAttribute("aria-busy"), "true");
  assert.equal(proceed.textContent, "در حال انتقال");
  assert.equal(proceed.classList.contains("is-loading"), true);

  window.dispatchEvent(new window.Event("pageshow"));
  assert.equal(proceed.hasAttribute("aria-busy"), false, "browser back/BFCache restore clears the old loading state");
  assert.equal(proceed.textContent, "ثبت سفارش");
  assert.equal(proceed.classList.contains("is-loading"), false);

  proceed.dispatchEvent(new window.MouseEvent("click", { bubbles: true, button: 0, ctrlKey: true }));
  assert.equal(proceed.hasAttribute("aria-busy"), false, "opening the link in another tab does not alter the current page");

  document.body.className = "woocommerce-checkout";
  const backToCart = document.querySelector("[data-jluxe-checkout-to-cart]");
  backToCart.click();
  assert.equal(backToCart.getAttribute("aria-busy"), "true");
  assert.equal(backToCart.textContent, "در حال بازگشت به سبد خرید…");
  window.dispatchEvent(new window.Event("pageshow"));
  assert.equal(backToCart.textContent, "بازگشت به سبد خرید");
  assert.equal(backToCart.hasAttribute("aria-busy"), false);
});

test("R289 checkout phone/postcode autofill stays natively visible while submitted digits normalize", () => {
  const dom = new JSDOM(
    `<!doctype html><html lang="fa"><body>
      <form class="checkout">
        <p><span class="woocommerce-input-wrapper"><input id="billing_postcode" name="billing_postcode"></span></p>
        <p><span class="woocommerce-input-wrapper"><input id="billing_phone" name="billing_phone" type="tel"></span></p>
        <input id="billing_email" name="billing_email">
      </form>
    </body></html>`,
    { url: "https://shop.test/checkout/", runScripts: "outside-only", pretendToBeVisual: true },
  );
  const { window } = dom;
  const form = window.document.querySelector("form.checkout");
  window.jQuery = jqueryFactory(window);
  window.eval(checkoutDigitsScript);

  const postcode = window.document.getElementById("billing_postcode");
  const phone = window.document.getElementById("billing_phone");
  const email = window.document.getElementById("billing_email");
  const postcodeWrapper = postcode.closest(".woocommerce-input-wrapper");
  const phoneWrapper = phone.closest(".woocommerce-input-wrapper");

  postcode.value = "۱۲۳٤٥٦٧٨٩٠";
  postcode.setSelectionRange(4, 4);
  postcode.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(postcode.value, "1234567890", "Persian and Arabic-Indic postal digits normalize immediately");
  assert.equal(postcode.selectionStart, 4, "normalizing digits does not move the caret");
  assert.equal(postcodeWrapper.querySelector(".jluxe-numeric-digit-display"), null, "the real input is the only visible value; no tiny duplicate is placed below it");
  assert.equal(postcode.hasAttribute("data-jluxe-ascii-digit-input"), false, "the real input is never made transparent");

  phone.value = "٠٩١٢٣٤٥٦٧٨٩";
  phone.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(phone.value, "09123456789", "Arabic-Indic phone digits normalize immediately");
  assert.equal(phoneWrapper.querySelector(".jluxe-numeric-digit-display"), null);

  email.value = "١٢٣";
  email.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(email.value, "١٢٣", "unrelated checkout fields are not modified");

  // Browser/keyboard autofill can set .value without dispatching input; the native control remains visible.
  phone.value = "+٩٨ (٩١٢) ٠٠٠-٠٠٠٠";
  assert.equal(phone.value, "+٩٨ (٩١٢) ٠٠٠-٠٠٠٠");
  assert.equal(phoneWrapper.querySelector(".jluxe-numeric-digit-display"), null);
  assert.doesNotMatch(storefrontStyles, /jluxe-numeric-digit-display|(?:^|[;{}])\s*color\s*:\s*transparent\s*!important|(?:^|[;{}])\s*(?:-webkit-text-fill-color|text-fill-color)\s*:\s*transparent/);

  form.addEventListener("submit", (event) => event.preventDefault());
  form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  assert.equal(phone.value, "+98 (912) 000-0000", "submit normalizes autofilled values even when no input event fired");
  assert.equal(phoneWrapper.querySelector(".jluxe-numeric-digit-display"), null);

  const dynamicWrapper = window.document.createElement("span");
  dynamicWrapper.className = "woocommerce-input-wrapper";
  const dynamicPostcode = window.document.createElement("input");
  dynamicPostcode.name = "shipping_postcode";
  dynamicPostcode.value = "۴۵۶";
  dynamicWrapper.append(dynamicPostcode);
  form.append(dynamicWrapper);
  window.jQuery(window.document.body).trigger("updated_checkout");
  assert.equal(dynamicPostcode.value, "456", "fields replaced during a WooCommerce checkout refresh are normalized too");
  assert.equal(dynamicWrapper.querySelector(".jluxe-numeric-digit-display"), null);
  dom.window.close();
});

test("R307 postcode becomes required only for a selected Post rate and follows the destination address", () => {
  const dom = new JSDOM(
    `<!doctype html><html lang="fa"><body>
      <form class="checkout">
        <section id="jluxe-shipping-section">
          <input id="post-rate" class="shipping_method" type="radio" name="shipping_method[0]" value="flat_rate:14" data-jluxe-shipping-kind="post">
          <input id="tipax-rate" class="shipping_method" type="radio" name="shipping_method[0]" value="flat_rate:19" data-jluxe-shipping-kind="tipax">
        </section>
        <label><input id="ship-to-different-address-checkbox" type="checkbox" name="ship_to_different_address" value="1"> ارسال به آدرس دیگر</label>
        <p class="form-row validate-optional" id="billing_postcode_field">
          <label for="billing_postcode">کد پستی <span class="optional"> (اختیاری)</span></label>
          <input id="billing_postcode" name="billing_postcode" autocomplete="postal-code">
        </p>
        <p class="form-row validate-optional" id="shipping_postcode_field">
          <label for="shipping_postcode">کد پستی <span class="optional"> (اختیاری)</span></label>
          <input id="shipping_postcode" name="shipping_postcode" autocomplete="postal-code">
        </p>
      </form>
    </body></html>`,
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  const { window } = dom;
  const form = window.document.querySelector("form.checkout");
  const postRate = window.document.getElementById("post-rate");
  const tipaxRate = window.document.getElementById("tipax-rate");
  const differentAddress = window.document.getElementById("ship-to-different-address-checkbox");
  let billingPostcode = window.document.getElementById("billing_postcode");
  let shippingPostcode = window.document.getElementById("shipping_postcode");
  window.JLuxeThemeSettings = { cartCheckout: { require_postcode_for_post: true } };
  window.jQuery = jqueryFactory(window);
  window.eval(postcodeRequirementScript);

  assert.equal(billingPostcode.required, false, "no selected Post rate leaves billing postcode optional");
  assert.equal(shippingPostcode.required, false, "shipping postcode also stays optional by default");
  assert.equal(billingPostcode.placeholder, "برای ارسال پستی، کد پستی الزامی است", "the requirement is shown inside the empty field, not in a separate help row");
  assert.equal(shippingPostcode.placeholder, billingPostcode.placeholder, "billing and shipping use the same postal guidance");
  assert.equal(form.querySelector("#billing_postcode_field .description"), null, "no separate postcode help message is rendered");

  postRate.checked = true;
  postRate.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(billingPostcode.required, true, "the billing destination postcode is required for Post");
  assert.equal(billingPostcode.getAttribute("aria-required"), "true");
  assert.ok(billingPostcode.closest(".form-row").classList.contains("validate-required"));
  assert.ok(billingPostcode.closest(".form-row").querySelector("label .required"), "the label visibly reflects the conditional requirement");
  assert.equal(billingPostcode.placeholder, "برای ارسال پستی، کد پستی الزامی است");
  billingPostcode.value = "1234567890";
  assert.equal(billingPostcode.value, "1234567890", "typing uses the real input value, so the native placeholder is no longer displayed");
  billingPostcode.value = "";
  assert.equal(shippingPostcode.required, false, "the unused shipping-address postcode is not required");

  differentAddress.checked = true;
  differentAddress.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(billingPostcode.required, false, "billing is optional when a separate shipping destination is enabled");
  assert.equal(shippingPostcode.required, true, "the active shipping destination postcode is required for Post");

  tipaxRate.checked = true;
  tipaxRate.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(billingPostcode.required, false, "Tipax does not require a postcode");
  assert.equal(shippingPostcode.required, false, "Tipax accepts an empty shipping postcode");
  assert.ok(shippingPostcode.closest(".form-row").querySelector("label .optional"));
  assert.equal(shippingPostcode.hasAttribute("aria-required"), false);

  postRate.checked = true;
  tipaxRate.checked = false;
  differentAddress.checked = false;
  window.jQuery(window.document.body).trigger("updated_checkout");
  const replacement = window.document.createElement("p");
  replacement.className = "form-row validate-optional";
  replacement.id = "billing_postcode_field";
  replacement.innerHTML = '<label for="billing_postcode">کد پستی <span class="optional"> (اختیاری)</span></label><input id="billing_postcode" name="billing_postcode">';
  form.querySelector("#billing_postcode_field").replaceWith(replacement);
  billingPostcode = replacement.querySelector("input");
  window.jQuery(window.document.body).trigger("updated_checkout");
  assert.equal(billingPostcode.required, true, "the rule is reapplied after WooCommerce replaces checkout fields");
  assert.ok(replacement.classList.contains("validate-required"));

  window.JLuxeThemeSettings.cartCheckout.require_postcode_for_post = false;
  postRate.checked = true;
  differentAddress.checked = false;
  window.jQuery(window.document.body).trigger("updated_checkout");
  assert.equal(billingPostcode.required, false, "disabling the admin toggle makes postcode optional even for Post");
  assert.equal(shippingPostcode.required, false, "the disabled toggle is shared by billing and shipping destinations");
  assert.equal(billingPostcode.placeholder, "کد پستی (اختیاری)", "a disabled requirement cannot leave a misleading required hint");
  dom.window.close();
});

test("R308 focused checkout fields stay above the mobile keyboard visual viewport", async (t) => {
  const dom = new JSDOM(
    '<!doctype html><html><body><form class="checkout"><p class="form-row"><input id="billing_phone" name="billing_phone" type="tel"></p></form></body></html>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only", pretendToBeVisual: true },
  );
  const { window } = dom;
  const viewport = new window.EventTarget();
  viewport.height = 700;
  viewport.offsetTop = 0;
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
  const input = window.document.getElementById("billing_phone");
  let fieldTop = 340;
  const scrolls = [];
  input.getBoundingClientRect = () => ({ top: fieldTop, bottom: fieldTop + 48, height: 48 });
  window.scrollBy = (_x, y) => {
    scrolls.push(y);
    fieldTop -= y;
  };
  window.eval(checkoutKeyboardScript);
  t.after(() => window.close());

  input.focus();
  await new Promise((resolve) => window.setTimeout(resolve, 50));
  assert.deepEqual(scrolls, [], "no unnecessary scroll occurs while the whole field is visible");

  viewport.height = 300; // The on-screen keyboard reduces the visible viewport.
  viewport.dispatchEvent(new window.Event("resize"));
  await new Promise((resolve) => window.setTimeout(resolve, 60));
  assert.ok(scrolls.length > 0, "visualViewport resize scrolls the focused field clear of the keyboard");
  assert.ok(input.getBoundingClientRect().bottom <= viewport.height - 28, "the complete control remains above the keyboard with a small breathing margin");
});

test("WooCommerce pagination expands base/format pairs and the page-jump input uses the final pattern", () => {
  assert.match(paginationTemplate, /\$format\s*=\s*isset\( \$format \)/);
  assert.match(paginationTemplate, /str_replace\( '%_%', \$format, \$base \)/, "the WooCommerce %_% base slot is expanded with its matching format");
  assert.match(paginationTemplate, /str_replace\( '%#%', \(string\) \( \$current \+ 1 \), \$base \)/, "next-page links replace only the page number placeholder");
  assert.match(paginationTemplate, /data-jluxe-pagination-base="<\?php echo esc_url\( \$base \); \?>"/);
  assert.match(source, /window\.location\.href = base\.replace\("%#%", String\(n\)\)/, "the jump input replaces the final page-number placeholder");

  function submitPageJump(base, value, total = "3") {
    const listeners = {};
    const nav = {
      getAttribute(name) {
        if (name === "data-jluxe-pagination-base") return base;
        if (name === "data-jluxe-pagination-total") return total;
        return null;
      },
    };
    const input = {
      value,
      closest(selector) {
        if (selector === "[data-jluxe-pagination-input]") return this;
        if (selector === ".jluxe-shop-pagination") return nav;
        return null;
      },
    };
    const window = { location: { href: "" } };
    const document = { addEventListener: (type, callback) => { listeners[type] = callback; } };
    runInNewContext(paginationScript, { document, window });
    const event = { key: "Enter", target: input, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    listeners.keydown(event);
    assert.equal(event.defaultPrevented, true, "Enter is handled by the page jump");
    return window.location.href;
  }

  assert.equal(
    submitPageJump("https://shop.test/store/category/gold/page/%#%/", "۳"),
    "https://shop.test/store/category/gold/page/3/",
    "Persian digits work with a completed pretty-permalink pattern",
  );
  assert.equal(
    submitPageJump("https://shop.test/store/category/gold/?paged=%#%", "۲"),
    "https://shop.test/store/category/gold/?paged=2",
    "query-style page-jump patterns remain valid",
  );
});

test("shipping cards are responsive and customizable without changing real WooCommerce rates", () => {
  assert.match(shippingTemplate, /<ul id="shipping_method" class="jluxe-shipping-method-list">/);
  assert.match(shippingTemplate, /<input type="radio" name="shipping_method\[%1\$d\]" data-index="%1\$d" id="%2\$s" value="%3\$s" class="shipping_method sr-only" data-jluxe-shipping-kind="%4\$s" %5\$s \/>/);
  assert.match(shippingTemplate, /<label for="<\?php echo esc_attr\( \$input_id \); \?>" class="jluxe-shipping-card jluxe-shipping-card--<\?php echo esc_attr\( \$kind \); \?>[\s\S]*?style=/);
  assert.match(shippingTemplate, /jluxe-shipping-card--no-note/);
  assert.match(shippingTemplate, /--jluxe-shipping-card-bg:/);
  assert.match(shippingTemplate, /--jluxe-shipping-card-border:/);
  assert.match(shippingTemplate, /--jluxe-shipping-card-selected-bg:/);
  assert.match(shippingTemplate, /--jluxe-shipping-card-selected-border:/);
  assert.match(shippingTemplate, /--jluxe-shipping-note-bg/);
  assert.match(shippingTemplate, /--jluxe-shipping-icon-background:/);
  assert.match(shippingTemplate, /--jluxe-shipping-icon-color:/);
  assert.match(shippingTemplate, /'post'\s*=>\s*'mail'/);
  assert.match(shippingTemplate, /'tipax'\s*=>\s*'truck'/);
  assert.match(shippingTemplate, /'chapar'\s*=>\s*'package'/);
  assert.match(shippingTemplate, /class="jluxe-shipping-card__icon" aria-hidden="true"/);
  assert.match(shippingTemplate, /jluxe_icon_svg_markup\( \$shipping_icon, 'size-5' \)/);
  assert.match(shippingTemplate, /jluxe_cart_checkout_shipping_method_settings\( \$kind \)/);
  assert.match(shippingTemplate, /wc_cart_totals_shipping_method_label\( \$method \)/, "WooCommerce continues to render each real rate label and amount");
  assert.ok(
    shippingTemplate.indexOf("wc_cart_totals_shipping_method_label( $method )") < shippingTemplate.indexOf("if ( $has_method_note )"),
    "the configurable badge is rendered separately after the WooCommerce rate name and amount",
  );
  assert.match(shippingTemplate, /class="jluxe-shipping-note jluxe-shipping-note--/);
  assert.match(shippingTemplate, /class="jluxe-shipping-card__details"[\s\S]*?class="jluxe-shipping-card__text"/, "the note is grouped inside the card details next to the method name and price");
  assert.match(shippingTemplate, /class="jluxe-shipping-card__text"[\s\S]*?class="jluxe-shipping-note jluxe-shipping-note--/, "the note sits beside the WooCommerce rate label inside the same text group");
  assert.match(shippingTemplate, /jluxe-shipping-details-bg/);
  assert.match(shippingTemplate, /show_shipping_accordions/);
  assert.match(shippingTemplate, /<details class="jluxe-shipping-method-accordion[\s\S]*? open>/, "shipping details remain expanded in the single standard checkout flow");
  assert.doesNotMatch(shippingTemplate, /guided/);
  assert.match(shippingTemplate, /do_action\( 'woocommerce_after_shipping_rate', \$method, \$index \)/);
  assert.doesNotMatch(shippingTemplate, /jluxe-shipping-card__check|jluxe-shipping-check/);
  const shippingRadio = shippingTemplate.match(/<input type="radio"[\s\S]*?\/>/)?.[0] || "";
  assert.ok(shippingRadio, "the shipping method is still a real WooCommerce radio");
  assert.doesNotMatch(shippingRadio, /\bchecked\b/i, "the template does not preselect a carrier");

  const listRule = storefrontStyles.match(/\.jluxe-shipping-method-list\s*\{([^}]+)\}/s)?.[1] || "";
  const itemRule = storefrontStyles.match(/\.jluxe-shipping-method-item\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingCardRule = storefrontStyles.match(/\.jluxe-shipping-card\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingCardDetailsRule = storefrontStyles.match(/\.jluxe-shipping-card__details\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingIconRule = storefrontStyles.match(/\.jluxe-shipping-card__icon\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingLabelRule = storefrontStyles.match(/\.jluxe-shipping-card__label\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingAmountRule = storefrontStyles.match(/\.jluxe-shipping-card__label \.woocommerce-Price-amount\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingNoteRule = storefrontStyles.match(/\.jluxe-shipping-note\s*\{([^}]+)\}/s)?.[1] || "";
  const checkoutSummaryShippingRule = storefrontStyles.match(/body\.woocommerce-checkout \.jluxe-checkout-summary \.jluxe-shipping-card:not\(\.jluxe-shipping-card--no-note\)\s*\{([^}]+)\}/s)?.[1] || "";
  const checkoutSummaryNoteRule = storefrontStyles.match(/body\.woocommerce-checkout \.jluxe-checkout-summary \.jluxe-shipping-note\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingDetailsRule = storefrontStyles.match(/\.jluxe-shipping-method-accordion\s*\{([^}]+)\}/s)?.[1] || "";
  const selectedRule = storefrontStyles.match(/input\.shipping_method:checked \+ \.jluxe-shipping-card,\s*\.jluxe-shipping-card--selected\s*\{([^}]+)\}/s)?.[1] || "";
  assert.match(listRule, /display:\s*grid/);
  assert.match(itemRule, /display:\s*grid/);
  assert.match(shippingCardRule, /display:\s*flex/);
  assert.match(shippingCardRule, /flex-direction:\s*row/);
  assert.match(shippingCardRule, /direction:\s*rtl/);
  assert.match(shippingCardRule, /border:\s*1px solid var\(--jluxe-shipping-card-border, hsl\(var\(--foreground\) \/ 0\.25\)\)/);
  assert.match(shippingCardRule, /border-radius:\s*var\(--jluxe-shipping-card-radius, 0\.75rem\)/);
  assert.match(shippingCardRule, /background-color:\s*var\(--jluxe-shipping-card-bg, hsl\(var\(--surface\)\)\)/);
  assert.match(shippingCardDetailsRule, /display:\s*flex/);
  assert.match(shippingCardDetailsRule, /direction:\s*rtl/);
  const shippingTextRule = storefrontStyles.match(/\.jluxe-shipping-card__text\s*\{([^}]+)\}/s)?.[1] || "";
  assert.match(shippingTextRule, /display:\s*flex/);
  // 1.7.5: توضیح زیر نام روش قرار می‌گیرد (column) تا داخل کادر بماند.
  assert.match(shippingTextRule, /flex-direction:\s*column/, "the note sits below the method name inside the card");
  assert.match(shippingTextRule, /align-items:\s*flex-start/);
  assert.match(shippingTextRule, /min-width:\s*0/);
  assert.match(shippingCardDetailsRule, /gap:\s*0\.75rem/);
  assert.match(shippingIconRule, /flex:\s*0 0 2\.75rem/);
  assert.match(shippingIconRule, /background-color:\s*var\(--jluxe-shipping-icon-background, hsl\(var\(--muted\)\)\)/);
  assert.match(shippingIconRule, /background-color:\s*var\(--jluxe-shipping-icon-background, hsl\(var\(--muted\)\)\)/);
  assert.match(shippingIconRule, /color:\s*var\(--jluxe-shipping-icon-color, hsl\(var\(--foreground\)\)\)/);
  assert.match(shippingLabelRule, /overflow-wrap:\s*anywhere/);
  assert.match(shippingAmountRule, /white-space:\s*nowrap/);
  // 1.7.5: the note is plain description text below the method name,
  // left-aligned inside the card — no longer a pill badge.
  assert.match(shippingNoteRule, /text-align:\s*left/, "the note is left-aligned description text below the method name");
  assert.doesNotMatch(shippingNoteRule, /border-radius:\s*9999px/, "the note is no longer a pill badge");
  assert.doesNotMatch(shippingNoteRule, /min-width:/, "the note has no pill minimum width");
  assert.doesNotMatch(shippingNoteRule, /border:/, "the note is plain text without border");
  assert.match(shippingNoteRule, /background-color:\s*var\(--jluxe-shipping-note-bg, transparent\)/, "note background comes from settings with transparent fallback");
  assert.match(shippingNoteRule, /white-space:\s*normal/, "long shipping notes wrap instead of being clipped with an ellipsis");
  assert.doesNotMatch(shippingNoteRule, /text-overflow:\s*ellipsis/);
  // 1.7.5: no bullet separator — the note is stacked below the name.
  assert.doesNotMatch(storefrontStyles, /\.jluxe-shipping-note::before/, "no bullet separator; the note stacks below the name");
  // 1.7.356: سازگاری با قالب قدیمی که توضیح را فرزند مستقیم کارت رندر می‌کند.
  assert.match(storefrontStyles, /\.jluxe-shipping-card:has\(> \.jluxe-shipping-note\)\s*\{[^}]*flex-direction:\s*row/, "old template note as direct child stays on one row");
  assert.match(storefrontStyles, /\.jluxe-shipping-card:has\(> \.jluxe-shipping-note\) > \.jluxe-shipping-card__details\s*\{[^}]*width:\s*auto/, "old template details shrink to content so the note sits beside the name");
  assert.match(checkoutSummaryShippingRule, /flex-direction:\s*row/, "checkout summary keeps row layout");
  // 1.7.5: در خلاصهٔ چک‌اوت هم آیکون و اسم کنار هم‌اند (row)، توضیح زیر اسم.
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-summary \.jluxe-shipping-card__details\s*\{[^}]*flex-direction:\s*row/, "checkout summary keeps icon and name on one row with the note below");
  assert.match(checkoutSummaryNoteRule, /max-width:\s*100%/);
  assert.doesNotMatch(checkoutSummaryNoteRule, /width:\s*fit-content/, "the note is plain text, not a pill");
  assert.match(selectedRule, /border-color:\s*var\(--jluxe-shipping-card-selected-border, hsl\(var\(--primary\)\)\)/);
  assert.match(selectedRule, /background-color:\s*var\(--jluxe-shipping-card-selected-bg, hsl\(var\(--primary\) \/ 0\.05\)\)/);
  assert.match(selectedRule, /box-shadow:/);
  assert.doesNotMatch(storefrontStyles, /input\.shipping_method:checked \+ \.jluxe-shipping-card--(?:post|tipax|chapar)/, "carrier selection colors come from the saved settings, not fixed CSS");
  // 1.7.352/1.7.354: آیکون اول، اسم جلوش، توضیح روش کنار اسم روی یک خط — در موبایل هم row می‌ماند.
  assert.match(storefrontStyles, /@media \(max-width: 359\.98px\)[\s\S]*?\.jluxe-shipping-note\s*\{/);
  assert.match(storefrontStyles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.jluxe-shipping-card/);
  assert.match(storefrontStyles, /input\.shipping_method:checked ~ \.jluxe-shipping-method-accordion/);
  assert.match(shippingDetailsRule, /background:\s*var\(--jluxe-shipping-details-bg, hsl\(var\(--muted\)\)\)/);
  assert.match(shippingDetailsRule, /color:\s*var\(--jluxe-shipping-details-color, hsl\(var\(--text-secondary\)\)\)/);

  assert.match(paymentSource, /function jluxe_shipping_method_presentation\( \$method \): array/);
  assert.doesNotMatch(reviewOrderTemplate, /jluxe-shipping-freight-note|data-jluxe-shipping-note/);
  assert.doesNotMatch(source, /updateShippingFreightNotice|shippingNoticeCopy|data-jluxe-shipping-note/);
  assert.doesNotMatch(cartTotalsTemplate, /هزینه.{0,20}ارسال.{0,40}بر اساس آدرس/);
});

test("all carrier explanations are editable and state postpaid delivery without checkout prepayment claims", () => {
  const start = themeSettingsSource.indexOf("'shipping_methods' => array(");
  const end = themeSettingsSource.indexOf("\n\t\t),\n\t\t// «آیتم‌های اضافه خرید»", start);
  assert.ok(start >= 0 && end > start, "shipping-method defaults are present in the new settings section");
  const shippingDefaults = themeSettingsSource.slice(start, end);
  const expectedCarrierNotes = {
    post: "اقتصادی",
    tipax: "سریع‌تر، هزینه بالا",
    chapar: "مناسب مرسوله‌های حجیم",
  };
  const expectedHexValues = {
    post: { card_border_color: '#E2E8F0', selected_card_background_color: '#F0FDF4', selected_card_border_color: '#16A34A', note_background_color: '#1E293B', details_background_color: '#FEFCE8', details_text_color: '#713F12', icon_background_color: '#FACC15', icon_text_color: '#1E293B' },
    tipax: { card_border_color: '#E2E8F0', selected_card_background_color: '#ECFDF5', selected_card_border_color: '#059669', note_background_color: '#D1FAE5', details_background_color: '#ECFDF5', details_text_color: '#064E3B', icon_background_color: '#059669', icon_text_color: '#FFFFFF' },
    chapar: { card_border_color: '#E2E8F0', selected_card_background_color: '#FEF2F2', selected_card_border_color: '#DC2626', note_background_color: '#FEE2E2', details_background_color: '#FFF1F2', details_text_color: '#881337', icon_background_color: '#DC2626', icon_text_color: '#FFFFFF' },
  };
  for (const carrier of ["post", "tipax", "chapar"]) {
    const block = shippingDefaults.match(new RegExp(`'${carrier}'\\s*=>\\s*array\\(([\\s\\S]*?)\\n\\s*\\),`))?.[1] || "";
    assert.ok(block, `${carrier} has an independent setting block`);
    assert.match(block, /'enabled'\s*=>\s*true/);
    const description = block.match(/'description'\s*=>\s*'([^']+)'/)?.[1] || "";
    assert.match(description, /پس‌کرایه/);
    assert.match(description, /هنگام تحویل/);
    assert.doesNotMatch(description, /پیش.?پرداخت|پرداخت هنگام ثبت سفارش|همراه مبلغ سفارش/);
    assert.match(block, new RegExp(`'note'\\s*=>\\s*'${expectedCarrierNotes[carrier]}'`));
    assert.match(block, /'card_background_color'\s*=>\s*'#FFFFFF'/);
    for (const [field, hex] of Object.entries(expectedHexValues[carrier])) {
      assert.match(block, new RegExp(`'${field}'\\s*=>\\s*'${hex}'`));
    }
    assert.match(block, /'note_text_color'\s*=>/);
    assert.match(block, /'details_background_color'\s*=>/);
    assert.match(block, /'details_text_color'\s*=>/);
  }
  assert.match(settingsAdminSource, /'jluxe-cart-checkout'\s*=>\s*array\( 'cart_checkout', 'jluxe_sanitize_cart_checkout' \)/);
  assert.match(settingsSanitizeSource, /function jluxe_sanitize_cart_checkout\(/);
  assert.match(settingsRenderSource, /jluxe_render_cart_checkout_color_field/);
  assert.match(themeSettingsSource, /'shipping_card_radius'\s*=>\s*10/);
  assert.match(settingsRenderSource, /array\( 10, 12, 16, 18, 22, 26 \)/);
  assert.match(settingsSanitizeSource, /array\( 10, 12, 16, 18, 22, 26 \)/);
  assert.match(settingsRenderSource, /cart_checkout\[shipping_card_radius\]/);
  assert.match(settingsSanitizeSource, /'shipping_card_radius'\s*=>\s*\$shipping_card_radius/);
  for (const field of ["card_background_color", "card_border_color", "selected_card_background_color", "selected_card_border_color", "note_background_color", "note_text_color", "details_background_color", "details_text_color"]) {
    assert.ok(settingsRenderSource.includes(`[${field}]`), `${field} is available to customize per carrier`);
    assert.ok(settingsSanitizeSource.includes(`'${field}'`), `${field} has an independent sanitizer mapping`);
  }
  for (const field of ["checkout_payment_warning_background", "checkout_payment_warning_text_color", "payment_card_background", "payment_card_selected_background"]) {
    assert.ok(settingsRenderSource.includes(`cart_checkout[${field}]`), `${field} is editable in the cart/checkout settings`);
    assert.ok(settingsSanitizeSource.includes(`'${field}'`), `${field} has a sanitizer mapping`);
  }
  assert.match(themeSettingsSource, /jluxe_array_merge_deep\( jluxe_theme_settings_defaults\(\), \$stored \)/);
  assert.doesNotMatch(reviewOrderTemplate, /پیش.?پرداخت|پرداخت هنگام ثبت سفارش/);
  assert.doesNotMatch(paymentTemplate, /پست پیشتاز.*پرداخت هنگام ثبت سفارش/);
});

test("R541 per-gateway adjustments remain server-side and gateway changes do not initiate totals refresh", () => {
  assert.match(themeSettingsSource, /'payment_adjustments'\s*=>\s*array\(\)/);
  assert.match(settingsSanitizeSource, /function jluxe_sanitize_cart_checkout_payment_adjustments\(\s*\$raw_adjustments\s*\): array/);
  assert.match(settingsSanitizeSource, /'payment_adjustments'\s*=>\s*jluxe_sanitize_cart_checkout_payment_adjustments/);
  assert.match(settingsRenderSource, /function jluxe_render_checkout_payment_adjustments\( array \$checkout_settings \): void/);
  assert.match(settingsRenderSource, /cart_checkout\[payment_adjustments\]/);
  assert.match(paymentSource, /woocommerce_cart_calculate_fees', 'jluxe_apply_checkout_payment_adjustment', 100/);
  assert.match(paymentSource, /function jluxe_apply_checkout_payment_adjustment\(\): void/);
  assert.match(paymentSource, /get_cart_contents_total\(\)/);
  assert.match(paymentSource, /\$wc->cart->add_fee\( \$label, \$adjustment, false \)/);
  assert.doesNotMatch(checkoutScript, /payment_method.*change/);
});

test("cart quantity steps stay inside their oval and checkout payable total has inset spacing", () => {
  assert.match(storefrontStyles, /body\.woocommerce-cart \.jluxe-qty\s*\{[^}]*width:\s*7\.25rem;[^}]*overflow:\s*hidden/s);
  assert.match(storefrontStyles, /body\.woocommerce-cart \.jluxe-qty \[data-jluxe-qty-step\]\s*\{[^}]*width:\s*2\.5rem;[^}]*flex:\s*0 0 2\.5rem/s);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-summary \[data-jluxe-order-total\]\s*\{[^}]*padding-inline:\s*1rem/s);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-summary \[data-jluxe-order-total\] > span:first-child\s*\{[^}]*overflow-wrap:\s*anywhere/s);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-summary \[data-jluxe-order-total\] > \[data-jluxe-order-total-value\]\s*\{[^}]*max-width:\s*58%/s);
});

test("checkout text in rounded shipping/payment/notices cards has comfortable inset spacing", () => {
  assert.match(storefrontStyles, /\.jluxe-shipping-card \{[\s\S]*?padding: 0\.85rem 1\.125rem/);
  assert.match(storefrontStyles, /\.jluxe-shipping-note \{[\s\S]*?padding: 0\.3rem 0\.65rem/);
  assert.match(storefrontStyles, /body\.woocommerce-checkout #payment ul\.payment_methods li label\.jluxe-payment-card \{[\s\S]*?padding-inline-start: 1\.125rem;[\s\S]*?padding-inline-end: 3\.5rem/);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-summary \.jluxe-shipping-card__text \{[\s\S]*?width: auto;[\s\S]*?flex: 1 1 0%/);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-alert \{[\s\S]*?padding: 0\.8rem 1rem/);
});

test("payment gateways render as full-width horizontal cards and paid orders mark the no-gateway state", () => {
  assert.match(paymentTemplate, /<ul class="wc_payment_methods payment_methods methods jluxe-payment-method-list"/);
  assert.match(paymentTemplate, /<li data-jluxe-no-payment-methods>/);
  assert.match(paymentTemplate, /WC\(\)->cart->needs_payment\(\)/);
  assert.doesNotMatch(paymentTemplate, /flex-wrap|grid-template-columns/);
  assert.match(paymentMethodTemplate, /name="payment_method" value="<\?php echo esc_attr\( \$gateway->id \); \?>"/);
  assert.match(paymentMethodTemplate, /\$gateway->get_icon\(\)/);
  assert.match(paymentMethodTemplate, /\$gateway->get_title\(\)/);
  assert.match(paymentMethodTemplate, /\$gateway->payment_fields\(\)/);
  assert.match(paymentMethodTemplate, /--jluxe-payment-card-background/);
  assert.match(paymentMethodTemplate, /--jluxe-payment-card-selected-background/);

  const listRule = storefrontStyles.match(/#payment ul[^\{]*jluxe-payment-method-list[^\{]*\{([^}]+)\}/s)?.[1] || "";
  const itemRule = storefrontStyles.match(/#payment ul[^\{]*li\.jluxe-payment-method-item\s*\{([^}]+)\}/s)?.[1] || "";
  const cardRule = storefrontStyles.match(/#payment ul[^\{]*li label\.jluxe-payment-card\s*\{([^}]+)\}/s)?.[1] || "";
  assert.match(listRule, /display:\s*flex\s*!important/);
  assert.match(listRule, /flex-direction:\s*column\s*!important/);
  assert.match(itemRule, /width:\s*100%\s*!important/);
  assert.match(itemRule, /flex:\s*0 0 auto\s*!important/);
  assert.match(cardRule, /flex-direction:\s*row\s*!important/);
  assert.match(cardRule, /min-height:\s*4\.5rem/);
  assert.match(cardRule, /text-align:\s*start/);
  assert.match(cardRule, /background-color:\s*var\(--jluxe-payment-card-background/);
  assert.match(storefrontStyles, /body\.woocommerce-checkout #payment input\.payment_method:checked \+ label\.jluxe-payment-card\s*\{[^}]*--jluxe-payment-card-selected-background/s);
  assert.match(storefrontStyles, /jluxe-payment-method-item \.payment_box\s*\{[^}]*width:\s*100%/s);
  assert.doesNotMatch(storefrontStyles, /width:\s*(?:calc\(50%|152px)\s*!important/);
});

test("VPN warning background/text and payment-card colors come from validated checkout settings", () => {
  assert.match(paymentTemplate, /jluxe_cart_checkout_color\( 'checkout_payment_warning_background'/);
  assert.match(paymentTemplate, /jluxe_cart_checkout_color\( 'checkout_payment_warning_text_color'/);
  assert.match(paymentTemplate, /--jluxe-checkout-vpn-background/);
  assert.match(paymentTemplate, /--jluxe-checkout-vpn-text-color/);
  const warningRule = storefrontStyles.match(/body\.woocommerce-checkout \.jluxe-checkout-vpn-note\s*\{([^}]+)\}/s)?.[1] || "";
  assert.match(warningRule, /background:\s*var\(--jluxe-checkout-vpn-background/);
  assert.match(warningRule, /color:\s*var\(--jluxe-checkout-vpn-text-color/);
  assert.match(settingsRenderSource, /پس‌زمینهٔ هشدار خاموش‌کردن VPN/);
  assert.match(settingsRenderSource, /رنگ متن هشدار VPN/);
  assert.match(settingsRenderSource, /پس‌زمینهٔ عادی کارت درگاه‌ها/);
  assert.match(settingsRenderSource, /پس‌زمینهٔ کارت درگاه انتخاب‌شده/);
});

test("postcode guidance uses native placeholders with legacy Android/iOS styling fallbacks", () => {
  assert.match(storefrontStyles, /#billing_postcode_field input::-webkit-input-placeholder/);
  assert.match(storefrontStyles, /#shipping_postcode_field input:-ms-input-placeholder/);
  assert.match(storefrontStyles, /#billing_postcode_field input::-moz-placeholder/);
  assert.match(storefrontStyles, /#shipping_postcode_field input::placeholder/);
  assert.match(storefrontStyles, /opacity:\s*1/);
  assert.match(storefrontStyles, /font-size:\s*0\.75rem/);
  assert.match(storefrontStyles, /direction:\s*rtl/);
  assert.match(storefrontStyles, /text-align:\s*right/);
  assert.doesNotMatch(storefrontStyles, /body\.woocommerce-checkout :is\(#billing_postcode_field, #shipping_postcode_field\) \.description\s*\{/);
});

test("cart and checkout retain their stacked-mobile and two-column desktop layouts", () => {
  assert.ok(cartTemplate.includes("grid gap-6 lg:grid-cols-[1fr_320px]"));
  assert.ok(cartTemplate.includes("flex flex-col gap-4 p-4 sm:grid sm:grid-cols-[1fr_8rem_8rem]"));
  assert.ok(checkoutTemplate.includes("jluxe-checkout-layout grid gap-6 lg:grid-cols-[1fr_320px]"));
  assert.doesNotMatch(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-layout\s*\{[^}]*padding-block-end/);
  assert.match(storefrontStyles, /@media \(min-width: 1024px\)[\s\S]*body\.woocommerce-checkout \.jluxe-checkout-layout\s*\{[^}]*grid-template-columns:/);
  assert.match(storefrontStyles, /@media \(max-width: 767\.98px\)[\s\S]*body\.woocommerce-cart \.jluxe-cart-actions\s*\{[^}]*position:\s*fixed/s);
});

test("the historical province-keyed selector populates cities and clears stale choices on a Select2 province change", (t) => {
  const { window, state, city, cityChanges } = bootCity({ state: "THR", initialCity: "تهران" });
  t.after(() => window.close());

  assert.equal(city.value, "تهران", "an already-saved city that exists in the selected province remains selected");
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "تهران", "ری", "اسلامشهر"]);
  assert.equal(city.options[0].textContent, "انتخاب شهرستان");

  state.value = "KHZ";
  window.jQuery(state).trigger("change");
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "اهواز", "آبادان"]);
  assert.equal(city.value, "", "changing province clears a city that is not valid for the new province");
  assert.equal(city.options[0].textContent, "انتخاب شهرستان");
  assert.equal(cityChanges(), 1, "the city select emits a real change event for WooCommerce listeners");

  state.value = "UNKNOWN";
  window.jQuery(state).trigger("change");
  assert.deepEqual(Array.from(city.options, (option) => option.value), [""]);
  assert.equal(city.options[0].textContent, "فهرست شهرستان‌های این استان در دسترس نیست");
  assert.equal(city.value, "");
});

test("R305 Android/browser address autofill refreshes the province city list even without a change event", async (t) => {
  const { window, state, city, cityChanges } = bootCity({ state: "THR" });
  t.after(() => window.close());

  state.focus();
  state.value = "KHZ"; // Simulate autofill changing a select.value silently.
  await new Promise((resolve) => window.setTimeout(resolve, 150));

  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "اهواز", "آبادان"]);
  assert.equal(city.value, "", "the dependent city selection is left ready for the customer to choose");
  assert.equal(city.options[0].textContent, "انتخاب شهرستان");
  assert.equal(cityChanges(), 1, "WooCommerce receives one city change after silent province autofill");
});

test("R305 the province list is rechecked if public city settings become available just after initialization", async (t) => {
  const { window, city } = bootCity({ state: "THR", map: {} });
  t.after(() => window.close());

  window.JLuxeThemeSettings.iranCities = cityMap;
  await new Promise((resolve) => window.setTimeout(resolve, 150));
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "تهران", "ری", "اسلامشهر"]);
});

test("checkout starts with no cached province or city, clears silent autofill, and still accepts deliberate selection", async (t) => {
  const dom = new JSDOM(
    `<!doctype html><html><body class="woocommerce-checkout">
      <form class="checkout woocommerce-checkout">
        <p class="form-row" id="billing_state_field">
          <select id="billing_state" name="billing_state" autocomplete="address-level1">
            <option value="">انتخاب استان</option><option value="THR" selected>تهران</option><option value="KHZ">خوزستان</option>
          </select>
        </p>
        <p class="form-row" id="billing_city_field">
          <select id="billing_city" name="billing_city" autocomplete="address-level2">
            <option value="">انتخاب شهرستان</option><option value="تهران" selected>تهران</option>
          </select>
        </p>
      </form>
    </body></html>`,
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  const { window } = dom;
  window.JLuxeThemeSettings = { iranCities: cityMap, cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  window.eval(cityScript);
  t.after(() => window.close());

  const state = window.document.getElementById("billing_state");
  const city = window.document.getElementById("billing_city");
  assert.equal(state.value, "", "server/cache values are cleared before the customer chooses a province");
  assert.equal(city.value, "", "the dependent city starts at its empty prompt");
  assert.equal(state.getAttribute("autocomplete"), "off");
  assert.equal(city.getAttribute("autocomplete"), "off");
  assert.deepEqual(Array.from(city.options, (option) => option.value), [""]);

  state.value = "KHZ"; // Simulate browser autofill arriving after the page script, without an event.
  await new Promise((resolve) => window.setTimeout(resolve, 150));
  assert.equal(state.value, "", "late/silent browser autofill is rejected on checkout");
  assert.equal(city.value, "");

  state.dispatchEvent(new window.Event("pointerdown", { bubbles: true }));
  state.value = "KHZ";
  state.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "اهواز", "آبادان"]);
  assert.equal(city.value, "", "a deliberate province choice loads cities but still requires a city choice");

  const cachedPageShow = new window.Event("pageshow");
  Object.defineProperty(cachedPageShow, "persisted", { value: true });
  window.dispatchEvent(cachedPageShow);
  assert.equal(state.value, "", "returning from the browser back-forward cache resets the checkout province");
  assert.equal(city.value, "", "returning from cache also clears the dependent city");
});

test("account billing and shipping address forms both load and refresh their own province-scoped city selectors",  (t) => {
  const {
    window,
    billingState,
    billingCity,
    shippingState,
    shippingCity,
  } = bootAccountCities();
  t.after(() => window.close());

  assert.equal(billingCity.value, "تهران");
  assert.deepEqual(Array.from(billingCity.options, (option) => option.value), ["", "تهران", "ری", "اسلامشهر"]);
  assert.equal(shippingCity.value, "اهواز");
  assert.deepEqual(Array.from(shippingCity.options, (option) => option.value), ["", "اهواز", "آبادان"]);

  billingState.value = "KHZ";
  window.jQuery(billingState).trigger("change");
  assert.deepEqual(Array.from(billingCity.options, (option) => option.value), ["", "اهواز", "آبادان"]);
  assert.equal(billingCity.value, "", "changing billing province clears its previous city");

  shippingState.value = "THR";
  window.jQuery(shippingState).trigger("change");
  assert.deepEqual(Array.from(shippingCity.options, (option) => option.value), ["", "تهران", "ری", "اسلامشهر"]);
  assert.equal(shippingCity.value, "", "shipping province changes do not reuse a billing selection");
});

test("checkout does not bind or rewrite a separate shipping-city selector", (t) => {
  const dom = new JSDOM(
    `<!doctype html><html><body class="woocommerce-checkout">
      <select id="shipping_state"><option value="THR" selected>تهران</option><option value="KHZ">خوزستان</option></select>
      <select id="shipping_city"><option value="">انتخاب شهر</option><option value="Shipping custom city" selected>Shipping custom city</option></select>
    </body></html>`,
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  const { window } = dom;
  window.JLuxeThemeSettings = { iranCities: cityMap, cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  window.eval(cityScript);
  t.after(() => window.close());

  const state = window.document.getElementById("shipping_state");
  const city = window.document.getElementById("shipping_city");
  state.value = "KHZ";
  window.jQuery(state).trigger("change");
  assert.equal(city.value, "Shipping custom city");
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "Shipping custom city"]);
});

test("checkout city prompts distinguish no selected province from an unavailable province list", (t) => {
  const { window, state, city } = bootCity({
    state: "",
    copy: {
      checkout_city_prompt: "استان را برای فهرست شهرها تعیین کنید",
      checkout_city_placeholder: "شهرستان را انتخاب کنید",
      checkout_city_unavailable: "فهرست این شهرستان‌ها آماده نیست",
    },
  });
  t.after(() => window.close());
  assert.equal(city.options[0].textContent, "استان را برای فهرست شهرها تعیین کنید");
  state.value = "THR";
  window.jQuery(state).trigger("change");
  assert.equal(city.options[0].textContent, "شهرستان را انتخاب کنید");
  state.value = "UNKNOWN";
  window.jQuery(state).trigger("change");
  assert.equal(city.options[0].textContent, "فهرست این شهرستان‌ها آماده نیست");
});

test("an empty required city stays empty; no hidden label or Select2 text is used as a substitute", (t) => {
  const { window, city } = bootCity({ state: "THR" });
  t.after(() => window.close());

  assert.equal(city.value, "");
  assert.equal(city.selectedIndex, 0);
  assert.equal(city.getAttribute("aria-required"), "true");
  assert.ok(city.closest(".validate-required"), "the actual city control remains in WooCommerce's required field row");
  assert.equal(window.document.querySelector('[name="jluxe_billing_city_label"]'), null);
  assert.equal(city.hasAttribute("data-jluxe-city-select"), false);
  assert.equal(city.options[0].textContent, "انتخاب شهرستان", "placeholder text is not submitted as a city value");
});

test("checkout uses one responsive WooCommerce form with no staged or guided layout", () => {
  assert.match(checkoutTemplate, /form name="checkout" method="post" class="checkout woocommerce-checkout"/);
  assert.match(checkoutTemplate, /woocommerce_checkout_payment\(\)/);
  assert.match(checkoutTemplate, /jluxe_render_payment_submit\(\)/);
  assert.match(paymentTemplate, /foreach \( \$available_gateways as \$gateway \)/);
  assert.match(paymentMethodTemplate, /name="payment_method"/);
  assert.match(checkoutTemplate, /jluxe-checkout-layout grid/);
  assert.doesNotMatch(checkoutTemplate, /stepper|data-guided-|data-jluxe-checkout-back|form-checkout-guided/i);
  assert.doesNotMatch(paymentSource, /jluxe_enqueue_guided_checkout_assets|jluxe-guided-checkout|jluxe_checkout_layout/);
  assert.doesNotMatch(settingsRenderSource, /checkout_layout|checkout_map_enabled|show_stepper/);
  assert.doesNotMatch(settingsSanitizeSource, /checkout_layout|checkout_map_enabled|show_stepper/);
  assert.doesNotMatch(storefrontStyles, /jluxe-checkout-stepper|jluxe-checkout-step-actions|position:\s*fixed;[^}]*jluxe-checkout-place-order-row/);
  assert.equal(fs.existsSync(new URL("../woocommerce/checkout/form-checkout-guided.php", import.meta.url)), false);
  assert.equal(fs.existsSync(new URL("../src/lib/checkout-map.js", import.meta.url)), false);
});

test("a live WooCommerce order-review refresh blocks only stale place-order submission", (t) => {
  assert.equal((source.match(/Keep the separately rendered place-order control in sync with live WooCommerce totals\./g) || []).length, 1, "the checkout refresh handler is included only once in the combined bundle");
  assert.match(checkoutScript, /button\.setAttribute\("aria-busy", "true"\)/);
  const { window, $ } = bootCheckout({ shippingRates: ["flat_rate:1"], paymentMethods: ["bacs"] });
  t.after(() => window.close());
  const { document } = window;
  const button = document.getElementById("place_order");
  $(document.body).trigger("update_checkout");
  assert.equal(button.disabled, true);
  assert.equal(button.getAttribute("aria-busy"), "true");
  assert.match(document.querySelector("[data-jluxe-payment-error]").textContent, /در حال به‌روزرسانی مبلغ/);
  const request = { url: "https://shop.test/?wc-ajax=update_order_review" };
  $(document).trigger("ajaxSend", [{}, request]);
  const blocked = dispatchSubmit(window);
  assert.equal(blocked.event.defaultPrevented, true);
  assert.equal(blocked.reachedForm, false);
  $(document).trigger("ajaxComplete", [{}, request]);
  assert.equal(button.disabled, false);
  assert.equal(button.hasAttribute("aria-busy"), false);
  assert.equal(document.querySelector("[data-jluxe-payment-error]").hidden, true);
  assert.equal(dispatchSubmit(window).reachedForm, true);
});

test("the retired guided and map checkout implementation is absent from production assets", () => {
  assert.doesNotMatch(source, /data-jluxe-checkout-flow|checkout-map|jluxe-checkout-stepper|jluxe-checkout-next/);
  assert.doesNotMatch(paymentSource, /jluxe_enqueue_guided_checkout_assets|jluxe-guided-checkout/);
  assert.equal(fs.existsSync(new URL("../assets/js/checkout-guided.js", import.meta.url)), false);
  assert.equal(fs.existsSync(new URL("../assets/css/checkout-guided.css", import.meta.url)), false);
});

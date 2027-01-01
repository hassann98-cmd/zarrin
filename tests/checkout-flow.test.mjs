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
const checkoutBillingTemplate = fs.readFileSync(new URL("../woocommerce/checkout/form-billing.php", import.meta.url), "utf8");
const checkoutLoginScript = fs.readFileSync(new URL("../assets/js/checkout-login.js", import.meta.url), "utf8");
const checkoutLoginPhp = fs.readFileSync(new URL("../inc/checkout-login.php", import.meta.url), "utf8");
const reviewOrderTemplate = fs.readFileSync(new URL("../woocommerce/checkout/review-order.php", import.meta.url), "utf8");
const paymentTemplate = fs.readFileSync(new URL("../woocommerce/checkout/payment.php", import.meta.url), "utf8");
const paymentMethodTemplate = fs.readFileSync(new URL("../woocommerce/checkout/payment-method.php", import.meta.url), "utf8");
const thankyouTemplate = fs.readFileSync(new URL("../woocommerce/checkout/thankyou.php", import.meta.url), "utf8");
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
  " * Province→city sync for native WooCommerce selects.",
  "/** Build the optional product-card gallery only after a real desktop mouse enters the card. */",
);
const checkoutScript = extractDocumentedIife(
  " * One-page checkout: preserve the stable shipping/payment controls",
  "/**\n * اینپوتِ پرشِ صفحه",
);
const checkoutNavigationScript = extractDocumentedIife(
  " * Show a clear, reversible loading state while cart/checkout links navigate.",
  "/**\n * Fast cart-page mutations.",
);
const postcodeRequirementScript = extractDocumentedIife(
  "Keep postcode optional in every checkout state",
  "/**\n * R308 — با بازشدن/تغییر اندازه‌ی کیبورد موبایل",
);
const checkoutKeyboardScript = extractDocumentedIife(
  " * R308 — با بازشدن/تغییر اندازه‌ی کیبورد موبایل",
  "/**\n * R289 — ارقامِ فارسی/عربی",
);
const checkoutDigitsScript = extractDocumentedIife(
  " * R289 — ارقامِ فارسی/عربی را پیش از validation",
  "/**\n * One-page checkout: preserve the stable shipping/payment controls",
);
const paginationScript = extractDocumentedIife(
  " * اینپوتِ پرشِ صفحه در پاژینیشنِ آرشیوِ محصولات",
  "/**\n * پاپ‌آپِ آلبومِ تصاویرِ محصول",
);

const cityMap = {
  THR: ["تهران", "ری", "اسلامشهر"],
  KHZ: ["اهواز", "آبادان"],
};

function bootCity({ state = "THR", initialCity = "", map = cityMap, copy = {}, checkout = false } = {}) {
  const cityOption = initialCity
    ? `<option value="${initialCity}" selected>${initialCity}</option>`
    : "";
  const dom = new JSDOM(
    `<!doctype html><html><body>${checkout ? '<form class="checkout">' : ""}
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
      </p>${checkout ? "</form>" : ""}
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

test("billing province error clearing is safe when the location-picker API is not mounted", (t) => {
  const { window } = bootCheckout();
  t.after(() => window.close());
  const { document } = window;
  const row = document.createElement("p");
  row.className = "form-row";
  row.innerHTML = '<label for="billing_state">استان</label><select id="billing_state" name="billing_state" aria-invalid="true" data-jluxe-required-error-field><option value="">انتخاب</option><option value="THR">تهران</option></select>';
  const error = document.createElement("p");
  error.setAttribute("data-jluxe-required-error", "");
  row.after(error);
  document.getElementById("customer_details").append(row, error);
  const state = row.querySelector("select");
  state.value = "THR";
  assert.doesNotThrow(() => state.dispatchEvent(new window.Event("change", { bubbles: true })));
  assert.equal(state.hasAttribute("aria-invalid"), false, "the field's own error clears without referencing a private picker helper");
  assert.equal(error.isConnected, false);
});

test("checkout location triggers keep native selects authoritative and never focus the mobile search automatically", (t) => {
  const { window, state, city, cityChanges } = bootCity({ state: "", checkout: true });
  t.after(() => window.close());
  const { document } = window;
  const stateTrigger = document.querySelector('.jluxe-location-trigger[data-jluxe-location-trigger="state"]');
  const cityTrigger = document.querySelector('.jluxe-location-trigger[data-jluxe-location-trigger="city"]');
  const panel = document.querySelector("[data-jluxe-location-picker-panel]");
  const search = panel.querySelector("[data-jluxe-location-search]");
  assert.ok(stateTrigger && cityTrigger, "both checkout fields receive the dedicated location picker controls");
  assert.equal(state.getAttribute("aria-hidden"), "true");
  assert.equal(city.getAttribute("aria-hidden"), "true");
  assert.equal(document.querySelectorAll(".jluxe-location-trigger").length, 2);

  stateTrigger.click();
  assert.equal(panel.hidden, false);
  assert.notEqual(document.activeElement, search, "opening the picker does not focus the search or raise a mobile keyboard");
  panel.querySelector('[role="option"]:not([aria-selected="true"])').click();
  assert.equal(state.value, "THR", "the real WooCommerce state select stores the chosen value");
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "تهران", "ری", "اسلامشهر"]);
  assert.equal(stateTrigger.querySelector("[data-jluxe-location-value]").textContent, "تهران");

  cityTrigger.click();
  assert.notEqual(document.activeElement, search, "the city search is also left unfocused until a deliberate tap");
  let jqueryCityChanges = 0;
  window.jQuery(city).on("change", () => { jqueryCityChanges += 1; });
  panel.querySelector('[role="option"]').click();
  assert.equal(city.value, "تهران", "the selected city is written to WooCommerce's actual select");
  assert.equal(city.disabled, false, "a chosen local fallback city remains selectable in the real WooCommerce field");
  assert.equal(cityTrigger.querySelector("[data-jluxe-location-value]").textContent, "تهران");
  assert.equal(panel.querySelector('[role="option"][aria-selected="true"]')?.textContent, "تهران");
  assert.ok(jqueryCityChanges > 0, "the chosen city notifies jQuery shipping integrations");
  assert.ok(cityChanges() > 0, "the chosen city also emits the native change event");
});

test("attempting city selection without a province warns and focuses province in the picker and native fallback", (t) => {
  const { window, state, city } = bootCity({ state: "", checkout: true });
  t.after(() => window.close());
  const { document } = window;
  const stateTrigger = document.querySelector('[data-jluxe-location-trigger="state"]');
  const cityTrigger = document.querySelector('[data-jluxe-location-trigger="city"]');
  cityTrigger.click();
  assert.match(document.querySelector("[data-jluxe-city-needs-state]").textContent, /ابتدا استان را انتخاب کنید/);
  assert.equal(document.activeElement, stateTrigger, "the picker attempt moves focus to province");
  assert.equal(document.querySelector("[data-jluxe-location-picker-panel]").hidden, true, "city choices do not open before a province exists");
  document.querySelector("[data-jluxe-city-needs-state]").remove();
  city.dispatchEvent(new window.FocusEvent("focusin", { bubbles: true }));
  assert.match(document.querySelector("[data-jluxe-city-needs-state]").textContent, /ابتدا استان را انتخاب کنید/);
  assert.equal(document.activeElement, stateTrigger, "the native/SelectWoo fallback also focuses province");
  assert.equal(state.value, "");
  stateTrigger.click();
  document.querySelector('[data-jluxe-location-picker-panel] [role="option"]:not([aria-selected="true"])').click();
  assert.equal(state.value, "THR", "the province picker stores the customer's explicit choice");
  assert.equal(document.querySelector("[data-jluxe-city-needs-state]"), null, "choosing a province clears the transient city warning");
  assert.equal(stateTrigger.getAttribute("aria-invalid"), "false", "the province trigger no longer looks invalid after selection");
});

test("a province-only selection gates WooCommerce update_checkout until one city is chosen", (t) => {
  let updates = 0;
  let orderReviewRequests = 0;
  const { window, state, city } = bootCity({ state: "THR", checkout: true });
  t.after(() => window.close());
  const body = window.document.body;
  // wc-checkout binds its event after the theme bundle; the theme's earlier
  // jQuery gate must prevent its handler from starting order-review AJAX.
  window.jQuery(body).on("update_checkout", () => {
    updates += 1;
    window.jQuery(window.document).trigger("ajaxSend", [{}, { url: "https://shop.test/?wc-ajax=update_order_review" }]);
  });
  window.jQuery(window.document).on("ajaxSend", (_event, _xhr, settings) => {
    if (/(?:[?&])wc-ajax=update_order_review(?:&|$)/.test(settings.url)) orderReviewRequests += 1;
  });
  assert.doesNotMatch(cityScript, /window\.wc_checkout_form/, "the gate does not depend on a private, nonexistent WooCommerce global");
  state.form.addEventListener("change", (event) => {
    if (event.target === state || event.target === city) window.jQuery(body).trigger("update_checkout");
  });
  const panel = window.document.querySelector("[data-jluxe-location-picker-panel]");
  window.document.querySelector('[data-jluxe-location-trigger="state"]').click();
  panel.querySelectorAll('[role="option"]')[1].click();
  assert.equal(state.value, "KHZ");
  assert.equal(updates, 0, "the province change does not update order review before a city is chosen");
  assert.equal(orderReviewRequests, 0, "no wc-ajax=update_order_review request starts for the province-only change");
  window.document.querySelector('[data-jluxe-location-trigger="city"]').click();
  panel.querySelector('[role="option"]').click();
  assert.equal(updates, 1, "the final city choice causes one update_checkout call");
  assert.equal(orderReviewRequests, 1, "the city selection starts exactly one order-review request");
});

test("a standard-province city picker shows live map loading and renders cities when fetch resolves", async (t) => {
  let resolveFetch;
  let idleCallback;
  const dom = new JSDOM(`<!doctype html><html><body><form class="checkout">
    <p class="form-row" id="billing_state_field"><label for="billing_state">استان</label><select id="billing_state" name="billing_state" data-jluxe-preserve-checkout-location><option value="THR" selected>تهران</option></select></p>
    <p class="form-row" id="billing_city_field"><label for="billing_city">شهر</label><select id="billing_city" name="billing_city"><option value="">انتخاب شهر</option></select></p>
  </form></body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only" });
  t.after(() => dom.window.close());
  const { window } = dom;
  window.JLuxeThemeSettings = {
    iranCities: {},
    locationDataUrl: "/wp-json/jluxe/v1/location-data",
    locationDataVersion: "1",
    cartCheckout: { copy: {} },
  };
  window.requestIdleCallback = (callback) => { idleCallback = callback; };
  window.fetch = () => new Promise((resolve) => { resolveFetch = resolve; });
  window.jQuery = jqueryFactory(window);
  window.eval(cityScript);
  idleCallback();

  const panel = window.document.querySelector("[data-jluxe-location-picker-panel]");
  const cityTrigger = window.document.querySelector('[data-jluxe-location-trigger="city"]');
  cityTrigger.click();
  const loading = panel.querySelector("[data-jluxe-location-loading]");
  const empty = panel.querySelector("[data-jluxe-location-empty]");
  assert.equal(panel.hidden, false);
  assert.equal(loading.hidden, false, "the in-flight standard-province map reports its loading state");
  assert.equal(empty.hidden, true, "loading is not incorrectly announced as an empty result");

  resolveFetch({ ok: true, json: async () => ({ تهران: ["تهران", "ری"] }) });
  await new Promise((resolve) => window.setTimeout(resolve, 0));
  assert.equal(loading.hidden, true);
  assert.deepEqual(Array.from(panel.querySelectorAll('[role="option"]'), (option) => option.textContent), ["تهران", "ری"]);
});

test("saved location picker retains numeric transport IDs, readable names, and emits one atomic checkout refresh", (t) => {
  const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-checkout"><form class="checkout">
    <p class="form-row"><select id="billing_state" name="billing_state"><option value="">استان</option><option value="2409">گلستان</option></select></p>
    <p class="form-row"><select id="billing_city" name="billing_city" disabled><option value="0">انتخاب شهر</option></select></p>
  </form></body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only" });
  const { window } = dom;
  t.after(() => window.close());
  window.JLuxeThemeSettings = { iranCities: {}, cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  window.eval(cityScript);
  let refreshCount = 0;
  let stateChanges = 0;
  let cityChanges = 0;
  const checkoutForm = window.document.querySelector("form.checkout");
  checkoutForm.addEventListener("change", (event) => {
    if (event.target.id === "billing_state" || event.target.id === "billing_city") {
      window.jQuery(window.document.body).trigger("update_checkout");
    }
  });
  window.jQuery(window.document.body).on("update_checkout", () => { refreshCount += 1; });
  window.document.getElementById("billing_state").addEventListener("change", () => { stateChanges += 1; });
  window.document.getElementById("billing_city").addEventListener("change", () => { cityChanges += 1; });
  assert.equal(window.jluxeLocationPicker.setSavedLocation({ state: "2409", stateName: "گلستان", city: "2424", cityName: "گرگان" }), true);
  assert.equal(window.document.getElementById("billing_state").value, "2409");
  const city = window.document.getElementById("billing_city");
  assert.equal(city.value, "2424", "the plugin's numeric city ID stays the submitted value");
  assert.equal(city.options[city.selectedIndex].textContent, "گرگان", "numeric IDs render as their readable saved labels");
  assert.equal(city.disabled, false);
  assert.equal(stateChanges, 2, "the selected numeric province also notifies the provider's jQuery and native listeners");
  assert.equal(cityChanges, 1);
  assert.equal(refreshCount, 1, "the completed province/city pair asks WooCommerce to refresh once");
  assert.equal(window.jluxeLocationPicker.setSavedLocation({ state: "2409", stateName: "گلستان", city: "2424", cityName: "گرگان" }), true);
  assert.equal(refreshCount, 1, "applying an unchanged saved pair does not schedule another refresh");
});

test("cached PWS city IDs populate billing_city synchronously and selection updates the real field", (t) => {
  const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-checkout"><form class="checkout">
    <p class="form-row"><select id="billing_state" data-jluxe-preserve-checkout-location><option value="2409" selected>گلستان</option></select></p>
    <p class="form-row"><select id="billing_city" disabled><option value="0">انتخاب شهر</option></select></p>
  </form></body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only" });
  const { window } = dom;
  t.after(() => window.close());
  const payload = {
    format: "pws",
    states: { "2409": [{ value: "2424", label: "گرگان" }, { value: "2425", label: "علی‌آباد کتول" }] },
    fallback: { گلستان: ["گرگان", "علی‌آباد کتول"] },
  };
  window.localStorage.setItem("jluxe_loc_v_77", JSON.stringify(payload));
  window.JLuxeThemeSettings = { iranCities: {}, locationDataUrl: "/wp-json/jluxe/v1/location-data", locationDataVersion: "77", cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  window.eval(cityScript);
  const city = window.document.getElementById("billing_city");
  const trigger = window.document.querySelector('[data-jluxe-location-trigger="city"]');
  const panel = window.document.querySelector("[data-jluxe-location-picker-panel]");
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "2424", "2425"]);
  assert.equal(city.disabled, false, "the cached numeric map enables the city select without waiting for an AJAX city lookup");
  trigger.click();
  panel.querySelector('[role="option"]:not([aria-selected="true"])').click();
  assert.equal(city.value, "2424");
  assert.equal(trigger.querySelector("[data-jluxe-location-value]").textContent, "گرگان");
  assert.equal(panel.querySelector('[role="option"][aria-selected="true"]')?.textContent, "گرگان");
});

test("fallback city selection survives PWS AJAX and is translated to the numeric city ID", async (t) => {
  const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-checkout"><form class="checkout">
    <p class="form-row"><select id="billing_state" data-jluxe-preserve-checkout-location><option value="2409" selected>گلستان</option></select></p>
    <p class="form-row"><select id="billing_city"><option value="0">انتخاب شهر</option></select></p>
  </form></body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only" });
  const { window } = dom;
  t.after(() => window.close());
  window.JLuxeThemeSettings = { iranCities: { GLS: ["گرگان", "علی‌آباد کتول"] }, cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  window.eval(cityScript);
  const city = window.document.getElementById("billing_city");
  const trigger = window.document.querySelector('[data-jluxe-location-trigger="city"]');
  const panel = window.document.querySelector("[data-jluxe-location-picker-panel]");
  trigger.click();
  panel.querySelector('[role="option"]:not([aria-selected="true"])').click();
  assert.equal(city.value, "گرگان");
  assert.equal(trigger.querySelector("[data-jluxe-location-value]").textContent, "گرگان");
  city.insertAdjacentHTML("beforeend", '<option value="2424">گرگان</option><option value="2425">علی‌آباد کتول</option>');
  await new Promise((resolve) => window.setTimeout(resolve, 30));
  assert.equal(city.value, "2424", "late provider options replace the fallback name with the matching numeric PWS ID");
  assert.equal(city.options[city.selectedIndex].textContent, "گرگان");
  assert.ok(JSON.parse(window.localStorage.getItem("jluxe-checkout-city-options:v1:2409")).some((option) => option.value === "2424"));
});

test("complete province/city map preloads during idle, caches by data version, and reuses the matching local cache", async (t) => {
  const dom = new JSDOM(`<!doctype html><html><body><form><select id="billing_state"><option value="THR" selected>تهران</option></select><select id="billing_city"><option value="">شهر</option></select></form></body></html>`, {
    url: "https://shop.test/checkout/", runScripts: "outside-only",
  });
  const { window } = dom;
  t.after(() => window.close());
  window.JLuxeThemeSettings = { iranCities: {}, locationDataUrl: "/wp-json/jluxe/v1/location-data?ver=42", locationDataVersion: "42" };
  window.localStorage.setItem("jluxe_loc_v_41", JSON.stringify({ stale: true }));
  let requests = 0;
  window.requestIdleCallback = (callback) => callback();
  window.fetch = async (url) => {
    requests += 1;
    assert.equal(url, "/wp-json/jluxe/v1/location-data?ver=42");
    return { ok: true, json: async () => ({ تهران: ["تهران", "ری"] }) };
  };
  window.eval(cityScript);
  await new Promise((resolve) => window.setTimeout(resolve, 0));
  assert.equal(requests, 1, "the full map is fetched once on an idle callback");
  const cached = JSON.parse(window.localStorage.getItem("jluxe_loc_v_42"));
  assert.deepEqual(cached["تهران"], ["تهران", "ری"]);
  assert.equal(window.localStorage.getItem("jluxe_loc_v_41"), null, "stale location-map versions are removed after the fresh map is stored");

  const cachedDom = new JSDOM(`<!doctype html><html><body><form><select id="billing_state"><option value="THR" selected>تهران</option></select><select id="billing_city"><option value="">شهر</option></select></form></body></html>`, {
    url: "https://shop.test/checkout/", runScripts: "outside-only",
  });
  t.after(() => cachedDom.window.close());
  const cachedWindow = cachedDom.window;
  cachedWindow.localStorage.setItem("jluxe_loc_v_42", JSON.stringify(cached));
  cachedWindow.JLuxeThemeSettings = { iranCities: {}, locationDataUrl: "/wp-json/jluxe/v1/location-data?ver=42", locationDataVersion: "42" };
  cachedWindow.requestIdleCallback = (callback) => callback();
  let repeatRequests = 0;
  cachedWindow.fetch = async () => { repeatRequests += 1; throw new Error("cache should satisfy this version"); };
  cachedWindow.eval(cityScript);
  await new Promise((resolve) => cachedWindow.setTimeout(resolve, 0));
  assert.equal(repeatRequests, 0, "a matching versioned local map is reused without another request");
});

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
      <option value="">انتخاب شهر</option>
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
  hasPaymentAdjustments = false,
  requiredCity = false,
  showStepper = true,
} = {}) {
  const step = (id, label, state) => {
    const circleClass = state === "done"
      ? "border-success bg-success text-white"
      : state === "active"
        ? "border-primary text-primary"
        : "border-border text-text-muted";
    const labelClass = state === "active" ? "font-medium text-foreground" : "text-text-muted";
    const current = state === "active" ? ' aria-current="step"' : "";
    return `<li class="jluxe-checkout-step" data-jluxe-step="${id}" data-jluxe-step-state="${state}"${current}>
      <span data-jluxe-step-circle data-jluxe-step-number="۱" class="jluxe-checkout-step__circle ${circleClass}"></span>
      <span data-jluxe-step-label class="jluxe-checkout-step__label ${labelClass}">${label}</span>
    </li>`;
  };
  const shippingMarkup = shippingSection
    ? `<section id="jluxe-shipping-section">
        <p data-jluxe-shipping-error hidden role="alert" class="jluxe-checkout-shipping-error">روش ارسال را انتخاب کنید.</p>
        ${shippingRates.map((rate, index) => `<input class="shipping_method" type="radio" data-jluxe-shipping-kind="${shippingKinds[index] || "other"}" name="shipping_method[${index}]" value="${rate}" ${shippingChecked && index === 0 ? "checked" : ""}><label class="jluxe-shipping-card" for="shipping-${index}">روش ارسال ${index + 1}</label><p class="jluxe-shipping-method-desc jluxe-shipping-method-desc--${shippingKinds[index] || "other"}">کرایه پس‌کرایه است.</p>`).join("")}
      </section>`
    : "";
  const paymentMarkup = paymentMethods
    .map((method) => `<li><input class="payment_method" type="radio" name="payment_method" value="${method}"><div class="payment_box payment_method_${method}" style="display:none"></div></li>`)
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
      ${showStepper ? `<nav class="jluxe-checkout-stepper" aria-label="مراحل خرید">
        <ol class="jluxe-checkout-stepper__list">
          ${step("cart", "سبد خرید", "done")}
          ${step("checkout", "تکمیل اطلاعات و پرداخت", "active")}
          ${step("done", "تأیید سفارش", "pending")}
        </ol>
      </nav>` : ""}
      <form class="checkout woocommerce-checkout">
        <div class="jluxe-checkout-panel">
        <div id="customer_details"><h3>اطلاعات ارسال</h3>${cityMarkup}${shippingMarkup}</div>
        <div id="jluxe-payment-column">
          <div id="payment">
            ${paymentMarkup}
            <p data-jluxe-payment-error hidden>روش پرداخت را انتخاب کنید.</p>
          </div>
        </div>
        </div>
        <div id="order_review"></div>
        <div id="jluxe-payment-submit">
          <div class="form-row place-order mt-4">
            <label><input id="terms" type="checkbox" name="terms" value="1"> شرایط را می‌پذیرم</label>
            <div class="jluxe-checkout-place-order-row jluxe-checkout-action-row">
              <div class="jluxe-checkout-place-order-slot">
                <button id="place_order" name="woocommerce_checkout_place_order" type="submit" class="jluxe-checkout-action-button jluxe-checkout-action-button--primary">ثبت سفارش</button>
              </div>
            </div>
            <input type="hidden" name="jluxe_payment_method_touched" value="0">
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
      hasPaymentAdjustments,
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
  // Legacy scenario drivers activate a simulated “continue” control. In this
  // one-page fixture it simply submits the real checkout form for validation.
  const simulatedContinue = window.document.createElement("button");
  simulatedContinue.type = "button";
  simulatedContinue.setAttribute("data-jluxe-checkout-next", "");
  simulatedContinue.addEventListener("click", () => window.document.querySelector("form.checkout").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })));
  window.document.querySelector("form.checkout").appendChild(simulatedContinue);
  return { dom, window, scrolls, $ };
}

function activeStep(document) {
  const steps = Array.from(document.querySelectorAll(".jluxe-checkout-stepper [data-jluxe-step]"));
  return steps.find((step) => step.querySelector("[data-jluxe-step-circle].border-primary"))?.dataset.jluxeStep;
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

test("cart and checkout action rows share responsive RTL buttons with return on the right", () => {
  const actionRowRule = storefrontStyles.match(/body\.woocommerce-checkout \.jluxe-checkout-action-row\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.match(actionRowRule, /display:\s*grid;[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);[^}]*gap:\s*0\.75rem;[^}]*height:\s*auto;[^}]*min-height:\s*0/s);
  assert.doesNotMatch(actionRowRule, /(?:^|;)\s*height:\s*48px/);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-action-row:has\(\[data-jluxe-checkout-back\]\[hidden\]\)[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-action-row :is\([^}]*height:\s*48px;[^}]*min-height:\s*48px/s);

  const mobileStart = storefrontStyles.indexOf(
    "@media (max-width: 767.98px) {\n  body.woocommerce-checkout .jluxe-checkout-layout",
  );
  const reducedMotionStart = storefrontStyles.indexOf("@media (prefers-reduced-motion: reduce)", mobileStart);
  const checkoutMobile = storefrontStyles.slice(mobileStart, reducedMotionStart);
  assert.ok(mobileStart >= 0 && reducedMotionStart > mobileStart);
  assert.match(checkoutMobile, /body\.woocommerce-checkout \.jluxe-checkout-step-actions, body\.woocommerce-checkout #jluxe-payment-submit \.jluxe-checkout-place-order-row\s*\{[\s\S]*?display:\s*grid;[\s\S]*?height:\s*auto/);
  assert.match(checkoutMobile, /padding-bottom:\s*calc\(1rem \+ env\(safe-area-inset-bottom, 0px\)\)/);
  assert.doesNotMatch(checkoutMobile, /grid-template-columns:\s*minmax\(0,\s*1\.25fr\)/);
  assert.match(storefrontStyles, /body\.woocommerce-cart \.cart_totals \.jluxe-cart-actions \.jluxe-checkout-btn-wrap \.checkout-button \{/);

  const cartActions = cartTotalsTemplate.match(/<div class="jluxe-cart-actions jluxe-checkout-action-row">([\s\S]*?)<\/div>\s*<\?php do_action\( 'woocommerce_after_cart_totals' \);/i)?.[1] || "";
  assert.ok(cartActions, "the cart has one shared action row");
  assert.ok(cartActions.indexOf("jluxe-checkout-action-button--secondary") < cartActions.indexOf("do_action( 'woocommerce_proceed_to_checkout' )"));
  assert.match(cartActions, /<a href=.*?jluxe-checkout-action-button--secondary/);

  const paymentRow = paymentSource.slice(paymentSource.indexOf("<div class=\"jluxe-checkout-place-order-row jluxe-checkout-action-row\">"));
  assert.ok(paymentRow.indexOf("data-jluxe-checkout-back") < paymentRow.indexOf("jluxe-checkout-place-order-slot"));
  assert.ok(paymentRow.indexOf("jluxe-checkout-place-order-slot") < paymentRow.indexOf('name="woocommerce_checkout_place_order"'));
  assert.match(checkoutTemplate, /class="jluxe-checkout-layout grid/);
  assert.match(checkoutTemplate, /class="jluxe-checkout-panel"/);
  assert.match(checkoutTemplate, /class="jluxe-checkout-summary/);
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
  assert.match(storefrontStyles, /body\.woocommerce-cart \.jluxe-checkout-btn-wrap \.checkout-button\[data-jluxe-checkout-navigation-loading\]\s*\{[^}]*height:\s*3rem;[^}]*min-height:\s*3rem;[^}]*white-space:\s*nowrap;/s);
  assert.match(storefrontStyles, /\.jluxe-checkout-action-button\[data-jluxe-checkout-navigation-loading\]\s*\{[^}]*display:\s*inline-flex;[^}]*align-items:\s*center;[^}]*justify-content:\s*center;[^}]*gap:\s*0\.5rem;[^}]*white-space:\s*nowrap;/s);
  const miniCartSource = fs.readFileSync(new URL("../src/islands/MiniCart.js", import.meta.url), "utf8");
  assert.match(miniCartSource, /"در حال انتقال"/);
  assert.doesNotMatch(miniCartSource, /در حال انتقال\.\.\./);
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
  assert.equal(backToCart.textContent, "در حال بازگشت", "the loading label stays short enough to avoid breaking the checkout action row");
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
  assert.doesNotMatch(storefrontStyles, /jluxe-numeric-digit-display/);
  assert.doesNotMatch(storefrontStyles, /#(?:billing|shipping)_postcode_field[^}]*transparent/s, "only the quantity input is transparent; postcode inputs remain visible");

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

test("postcode guidance remains optional with the same label and placeholder for every shipping rate", () => {
  const dom = new JSDOM(
    `<!doctype html><html lang="fa"><body><form class="checkout">
      <section id="jluxe-shipping-section">
        <input id="post-rate" class="shipping_method" type="radio" data-jluxe-shipping-kind="post">
        <input id="courier-rate" class="shipping_method" type="radio" data-jluxe-shipping-kind="tipax">
      </section>
      <p class="form-row validate-required" id="billing_postcode_field"><label for="billing_postcode">کد پستی</label><input id="billing_postcode" name="billing_postcode" placeholder="کد پستی ۱۰ رقمی (برای ارسال دقیق‌تر)" required aria-required="true"></p>
      <p class="form-row validate-required" id="shipping_postcode_field"><label for="shipping_postcode">کد پستی</label><input id="shipping_postcode" name="shipping_postcode" placeholder="کد پستی ۱۰ رقمی (برای ارسال دقیق‌تر)" required aria-required="true"></p>
    </form></body></html>`,
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  const { window } = dom;
  window.jQuery = jqueryFactory(window);
  window.eval(postcodeRequirementScript);
  const billingPostcode = window.document.getElementById("billing_postcode");
  const shippingPostcode = window.document.getElementById("shipping_postcode");
  const postRate = window.document.getElementById("post-rate");
  const courierRate = window.document.getElementById("courier-rate");
  const originalCopy = new Map([
    [billingPostcode, { placeholder: "کد پستی ۱۰ رقمی (برای ارسال دقیق‌تر)", label: "کد پستی" }],
    [shippingPostcode, { placeholder: "کد پستی ۱۰ رقمی (برای ارسال دقیق‌تر)", label: "کد پستی" }],
  ]);

  for (const postcode of [billingPostcode, shippingPostcode]) {
    assert.equal(postcode.required, false, "postcode is never a browser-required field");
    assert.equal(postcode.hasAttribute("required"), false);
    assert.equal(postcode.hasAttribute("aria-required"), false);
    assert.ok(postcode.closest(".form-row").classList.contains("validate-optional"));
    assert.equal(postcode.placeholder, originalCopy.get(postcode).placeholder, "the server-authored concise placeholder is preserved");
    assert.equal(postcode.closest(".form-row").querySelector("label").textContent, originalCopy.get(postcode).label, "the server-authored label is preserved");
  }

  postRate.checked = true;
  postRate.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(billingPostcode.required, false);
  assert.equal(billingPostcode.placeholder, "کد پستی ۱۰ رقمی (برای ارسال دقیق‌تر)");
  assert.equal(billingPostcode.closest(".form-row").querySelector("label").textContent, "کد پستی");

  postRate.checked = false;
  courierRate.checked = true;
  courierRate.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(billingPostcode.placeholder, "کد پستی ۱۰ رقمی (برای ارسال دقیق‌تر)", "postal selection never rewrites the explicitly optional field copy");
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

test("mobile checkout keyboard reveal also avoids the fixed action bar", async (t) => {
  const dom = new JSDOM(
    '<!doctype html><html><body><form class="checkout"><input id="billing_phone" name="billing_phone" type="tel"></form><div class="jluxe-checkout-step-actions" style="position:fixed"></div></body></html>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only", pretendToBeVisual: true },
  );
  const { window } = dom;
  const viewport = new window.EventTarget();
  viewport.height = 300;
  viewport.offsetTop = 0;
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
  const input = window.document.getElementById("billing_phone");
  const actionBar = window.document.querySelector(".jluxe-checkout-step-actions");
  let fieldTop = 250;
  actionBar.getBoundingClientRect = () => ({ top: 220, bottom: 300 });
  input.getBoundingClientRect = () => ({ top: fieldTop, bottom: fieldTop + 40, height: 40 });
  window.scrollBy = (_x, y) => { fieldTop -= y; };
  window.eval(checkoutKeyboardScript);
  t.after(() => window.close());

  input.focus();
  await new Promise((resolve) => window.setTimeout(resolve, 60));
  assert.ok(input.getBoundingClientRect().bottom <= 204, "focused input stays above the fixed CTA with a 16px gap");
});

test("every editable checkout field type is revealed above the keyboard and fixed action bar", async (t) => {
  const dom = new JSDOM(
    '<!doctype html><html><body><form class="checkout">' +
      '<input id="billing_first_name" name="billing_first_name"><input id="billing_last_name" name="billing_last_name">' +
      '<input id="billing_phone" name="billing_phone" type="tel"><input id="billing_postcode" name="billing_postcode" inputmode="numeric">' +
      '<textarea id="billing_address_1" name="billing_address_1"></textarea><input id="billing_landline" name="billing_landline" type="tel">' +
      '<select id="billing_state" name="billing_state"><option value="">استان</option></select>' +
      '<select id="billing_city" name="billing_city"><option value="">شهر</option></select>' +
      '<input id="jluxe-identity-first-name" data-jluxe-identity-field="first_name">' +
      '<input id="jluxe-identity-last-name" data-jluxe-identity-field="last_name">' +
      '<input id="jluxe-identity-phone" data-jluxe-identity-field="phone" type="tel">' +
      '<textarea id="jluxe-new-address" data-jluxe-new-field="address_1"></textarea>' +
      '<input id="jluxe-new-postcode" data-jluxe-new-field="postcode" inputmode="numeric">' +
      '</form><div class="jluxe-checkout-step-actions" style="position:fixed"></div></body></html>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only", pretendToBeVisual: true },
  );
  const { window } = dom;
  const viewport = new window.EventTarget();
  viewport.height = 500;
  viewport.offsetTop = 0;
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
  const actionBar = window.document.querySelector(".jluxe-checkout-step-actions");
  actionBar.getBoundingClientRect = () => ({ top: 440, bottom: 500 });
  let scrollOffset = 0;
  window.document.querySelectorAll("form.checkout input, form.checkout textarea, form.checkout select").forEach((field) => {
    field.getBoundingClientRect = () => ({ top: 480 - scrollOffset, bottom: 520 - scrollOffset, height: 40 });
  });
  window.scrollBy = (_x, y) => { scrollOffset += y; };
  window.eval(checkoutKeyboardScript);
  t.after(() => window.close());

  const controls = Array.from(window.document.querySelectorAll("form.checkout input, form.checkout textarea, form.checkout select"));
  for (const control of controls) {
    if (window.document.activeElement && window.document.activeElement.blur) window.document.activeElement.blur();
    scrollOffset = 0;
    control.focus();
    await new Promise((resolve) => window.setTimeout(resolve, 100));
    assert.ok(
      control.getBoundingClientRect().bottom <= 424,
      `${control.id || control.name} is above the keyboard and sticky action bar`,
    );
  }
});

test("detached SelectWoo province/city search stays above the mobile keyboard", async (t) => {
  const dom = new JSDOM(
    '<!doctype html><html><body><form class="checkout"><select id="billing_state" name="billing_state"></select></form><span class="select2-container--open"><input id="select2-billing_state-search" class="select2-search__field" aria-controls="select2-billing_state-results"><ul id="select2-billing_state-results"></ul></span></body></html>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only", pretendToBeVisual: true },
  );
  const { window } = dom;
  const viewport = new window.EventTarget();
  viewport.height = 300;
  viewport.offsetTop = 0;
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
  const search = window.document.getElementById("select2-billing_state-search");
  let fieldTop = 260;
  search.getBoundingClientRect = () => ({ top: fieldTop, bottom: fieldTop + 36, height: 36 });
  window.scrollBy = (_x, y) => { fieldTop -= y; };
  window.eval(checkoutKeyboardScript);
  t.after(() => window.close());

  search.focus();
  await new Promise((resolve) => window.setTimeout(resolve, 60));
  assert.ok(fieldTop + 36 <= 272, "the detached province search input is moved above the keyboard");
});

test("touch SelectWoo locks automatic search focus and unlocks only on a direct search-box tap", (t) => {
  const dom = new JSDOM(`<!doctype html><html><body><form class="checkout">
    <select id="billing_state" name="billing_state"><option value="">استان</option><option value="THR">تهران</option></select>
    <select id="billing_city" name="billing_city"><option value="">شهر</option></select>
    <span id="province-dropdown" class="select2-container--open"><span class="select2-search--dropdown"><input id="province-search" class="select2-search__field" placeholder="جستجو"></span></span>
  </form></body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only", pretendToBeVisual: true });
  t.after(() => dom.window.close());
  const { window } = dom;
  window.matchMedia = (query) => ({ matches: query === "(pointer: coarse)" || query === "(hover: none)" });
  window.navigator.maxTouchPoints = 1;
  window.JLuxeThemeSettings = { iranCities: cityMap, cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  window.eval(cityScript);
  const state = window.document.getElementById("billing_state");
  const city = window.document.getElementById("billing_city");
  const provinceSearch = window.document.getElementById("province-search");

  window.jQuery(state).trigger("select2:open");
  assert.equal(provinceSearch.readOnly, true);
  assert.equal(provinceSearch.inputMode, "none");
  assert.equal(provinceSearch.tabIndex, -1);
  assert.equal(provinceSearch.classList.contains("jluxe-select2-search-locked"), true);
  assert.equal(provinceSearch.placeholder, "جستجوی استان...");
  provinceSearch.focus(); // SelectWoo's automatic focus is rejected before keyboard entry.
  assert.notEqual(window.document.activeElement, provinceSearch);

  provinceSearch.parentElement.dispatchEvent(new window.Event("pointerdown", { bubbles: true }));
  assert.equal(provinceSearch.readOnly, false);
  assert.equal(provinceSearch.inputMode, "search");
  assert.equal(provinceSearch.tabIndex, 0);
  assert.equal(provinceSearch.classList.contains("jluxe-select2-search-locked"), false);
  assert.equal(window.document.activeElement, provinceSearch, "direct tap focuses the search field synchronously");
  window.jQuery(state).trigger("select2:close");
  window.document.getElementById("province-dropdown").classList.remove("select2-container--open");
  assert.equal(provinceSearch.readOnly, true, "closing re-locks search for the next opening");
  assert.equal(provinceSearch.inputMode, "none");

  const cityDropdown = window.document.createElement("span");
  cityDropdown.className = "select2-container--open";
  cityDropdown.innerHTML = '<span class="select2-search--dropdown"><input id="city-search" class="select2-search__field"></span>';
  window.document.body.appendChild(cityDropdown);
  window.jQuery(city).trigger("select2:open");
  const citySearch = window.document.getElementById("city-search");
  assert.equal(citySearch.readOnly, true);
  assert.equal(citySearch.inputMode, "none");
  assert.equal(citySearch.placeholder, "جستجوی شهر...");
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
  assert.match(shippingTemplate, /<input type="radio" name="shipping_method\[%1\$d\]" data-index="%1\$d" id="%2\$s" value="%3\$s" class="shipping_method sr-only" data-jluxe-shipping-kind="%4\$s" data-jluxe-shipping-title="%5\$s" \/>/);
  assert.doesNotMatch(shippingTemplate, /chosen_shipping_methods|checked="checked"/, "the server does not turn WooCommerce's automatic session rate into a shopper choice");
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
  assert.match(shippingTemplate, /class="jluxe-shipping-method-desc jluxe-shipping-method-desc--<\?php echo esc_attr\( \$kind \); \?>"/);
  assert.match(shippingTemplate, /--jluxe-shipping-details-bg:[\s\S]*?--jluxe-shipping-details-color:[\s\S]*?--jluxe-shipping-card-selected-border: <\?php echo esc_attr\( \$method_copy\['selected_card_border_color'\] \); \?>;/, "method descriptions use their carrier card's selected border color for the accent stripe");
  assert.match(shippingTemplate, /show_shipping_accordions/);
  assert.doesNotMatch(shippingTemplate, /jluxe-shipping-card__postcode-tag|jluxe-shipping-postcode-hint/);
  assert.doesNotMatch(shippingTemplate, /<details\b|<summary\b|jluxe-shipping-method-accordion/);
  assert.doesNotMatch(source, /jluxe-shipping-method-accordion/, "the cart/checkout JavaScript has no accordion dependency");
  assert.doesNotMatch(shippingTemplate, /jluxe_guided_shipping/);
  assert.match(shippingTemplate, /do_action\( 'woocommerce_after_shipping_rate', \$method, \$index \)/);
  assert.match(shippingTemplate, /class="jluxe-shipping-card__indicator" aria-hidden="true"[\s\S]*?<svg[\s\S]*?stroke="currentColor"[\s\S]*?<\/span>\s*<\/label>/);
  const shippingRadio = shippingTemplate.match(/<input type="radio"[\s\S]*?\/>/)?.[0] || "";
  assert.ok(shippingRadio, "the shipping method is still a real WooCommerce radio");
  assert.doesNotMatch(shippingRadio, /checked=/i, "the markup inserts only the WooCommerce session's selected method, never a hardcoded default");

  const listRule = storefrontStyles.match(/\.jluxe-shipping-method-list\s*\{([^}]+)\}/s)?.[1] || "";
  const itemRule = storefrontStyles.match(/\.jluxe-shipping-method-item\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingCardRule = storefrontStyles.match(/\.jluxe-shipping-card\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingCardDetailsRule = storefrontStyles.match(/\.jluxe-shipping-card__details\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingIconRule = storefrontStyles.match(/\.jluxe-shipping-card__icon\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingLabelRule = storefrontStyles.match(/\.jluxe-shipping-card__label\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingAmountRule = storefrontStyles.match(/\.jluxe-shipping-card__label \.woocommerce-Price-amount\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingNoteRule = storefrontStyles.match(/\.jluxe-shipping-note\s*\{([^}]+)\}/s)?.[1] || "";
  const checkoutShippingRule = storefrontStyles.match(/body\.woocommerce-checkout :is\(\.jluxe-checkout-summary, \.jluxe-checkout-panel\) \.jluxe-shipping-card:not\(\.jluxe-shipping-card--no-note\)\s*\{([^}]+)\}/s)?.[1] || "";
  const checkoutNoteRule = storefrontStyles.match(/body\.woocommerce-checkout :is\(\.jluxe-checkout-summary, \.jluxe-checkout-panel\) \.jluxe-shipping-note\s*\{([^}]+)\}/s)?.[1] || "";
  const shippingDescriptionRule = storefrontStyles.match(/\.jluxe-shipping-method-desc\s*\{([^}]+)\}/s)?.[1] || "";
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
  assert.match(checkoutShippingRule, /flex-direction:\s*row/, "checkout shipping cards keep their horizontal carrier layout in either column");
  // Shipping radios are placed below address fields on the shipping step; keep their icon and label on one row.
  assert.match(storefrontStyles, /body\.woocommerce-checkout :is\(\.jluxe-checkout-summary, \.jluxe-checkout-panel\) \.jluxe-shipping-card__details\s*\{[^}]*flex-direction:\s*row/, "shipping cards keep icon/name on one row");
  assert.match(checkoutNoteRule, /max-width:\s*100%/);
  assert.doesNotMatch(checkoutNoteRule, /width:\s*fit-content/, "the note is plain text, not a pill");
  assert.match(selectedRule, /border-color:\s*var\(--jluxe-shipping-card-selected-border, hsl\(var\(--primary\)\)\)/);
  assert.match(selectedRule, /background-color:\s*var\(--jluxe-shipping-card-selected-bg, hsl\(var\(--primary\) \/ 0\.05\)\)/);
  assert.match(selectedRule, /box-shadow:/);
  assert.doesNotMatch(storefrontStyles, /input\.shipping_method:checked \+ \.jluxe-shipping-card--(?:post|tipax|chapar)/, "carrier selection colors come from the saved settings, not fixed CSS");
  // 1.7.352/1.7.354: آیکون اول، اسم جلوش، توضیح روش کنار اسم روی یک خط — در موبایل هم row می‌ماند.
  assert.match(storefrontStyles, /@media \(max-width: 359\.98px\)[\s\S]*?\.jluxe-shipping-note\s*\{/);
  assert.match(storefrontStyles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.jluxe-shipping-card/);
  assert.match(storefrontStyles, /input\.shipping_method:checked ~ \.jluxe-shipping-method-desc/);
  assert.match(shippingDescriptionRule, /background:\s*var\(--jluxe-shipping-details-bg, hsl\(var\(--muted\)\)\)/);
  assert.match(shippingDescriptionRule, /color:\s*var\(--jluxe-shipping-details-color, hsl\(var\(--text-secondary\)\)\)/);
  assert.doesNotMatch(storefrontStyles, /jluxe-shipping-method-accordion/, "obsolete accordion CSS and reduced-motion rules are removed");
  const routeStyles = fs.readFileSync(new URL("../src/styles/route-cart-checkout.css", import.meta.url), "utf8");
  const compiledShippingCard = routeStyles.slice(routeStyles.indexOf("/* 1.8.53: checkout indicator specificity, duplicate headings, and summary rows. */"));
  assert.match(compiledShippingCard, /\.jluxe-shipping-card \{[^}]*padding: 0\.95rem 1rem;[^}]*border: 1\.5px solid var\(--jluxe-shipping-card-border, hsl\(var\(--border\)\)\)/s);
  assert.match(compiledShippingCard, /body\.woocommerce-checkout input\.shipping_method:checked \+ \.jluxe-shipping-card \{[^}]*border: 2px solid var\(--jluxe-shipping-card-selected-border, #2563EB\);[^}]*background-color: var\(--jluxe-shipping-card-selected-bg, #EFF6FF\);[^}]*box-shadow: 0 6px 18px -12px var\(--jluxe-shipping-card-selected-border, #2563EB\)/s);
  assert.match(compiledShippingCard, /\.jluxe-shipping-card__icon \{[^}]*flex: none;[^}]*width: 2\.75rem;[^}]*min-width: 2\.75rem;[^}]*height: 2\.75rem;[^}]*max-height: none;/s);
  assert.match(compiledShippingCard, /color: var\(--jluxe-shipping-icon-color, #2563EB\)/);
  assert.match(compiledShippingCard, /body\.woocommerce-checkout #shipping_method input\.shipping_method:checked \+ \.jluxe-shipping-card \.jluxe-shipping-card__indicator \{[^}]*background: var\(--jluxe-shipping-card-selected-border, #2563EB\)/s);
  assert.match(compiledShippingCard, /body\.woocommerce-checkout #shipping_method input\.shipping_method:checked \+ \.jluxe-shipping-card \.jluxe-shipping-card__indicator svg \{[^}]*opacity: 1;[^}]*transform: scale\(1\)/s);
  assert.match(compiledShippingCard, /body\.woocommerce-checkout #shipping_method input\.shipping_method:checked \+ \.jluxe-shipping-card \.jluxe-shipping-card__indicator/);
  assert.match(compiledShippingCard, /#payment > \.jluxe-checkout-payment-heading/);
  assert.match(compiledShippingCard, /#customer_details \.woocommerce-billing-fields > h3/);
  assert.match(compiledShippingCard, /\[data-jluxe-address-selector\] > \.jluxe-checkout-addresses__heading/);
  assert.match(paymentTemplate, /<p class="jluxe-checkout-payment-heading mb-3 text-small font-medium text-foreground">/);
  assert.match(checkoutTemplate, /<div class="jluxe-checkout-step-summary"><div class="jluxe-checkout-step-summary__row"><span data-jluxe-address-summary-text>[\s\S]*?<\/div><div class="jluxe-checkout-step-summary__row"><span data-jluxe-shipping-summary-text>[\s\S]*?<\/div><\/div>/);
  assert.match(compiledShippingCard, /\.jluxe-checkout-step-summary__row \+ \.jluxe-checkout-step-summary__row\s*\{[^}]*border-top: 1px dashed hsl\(var\(--border\)\)/s);
  assert.doesNotMatch(compiledShippingCard, /\.jluxe-checkout-step-summary > :nth-child\(n \+ 3\)/);
  assert.doesNotMatch(routeStyles, /body\.woocommerce-checkout:not\(\.jluxe-design-neumorphism\) input\.shipping_method:checked \+ \.jluxe-shipping-card[^}]*!important/s, "neutral selected-state overrides apply only to payment cards");
  assert.match(compiledShippingCard, /body\.woocommerce-checkout \[data-jluxe-shipping-error\]::before\s*\{[^}]*content: "!"/s);
  assert.match(compiledShippingCard, /#jluxe-shipping-section\.is-shipping-invalid\s*\{[^}]*border: 1\.5px solid hsl\(var\(--error\) \/ 0\.45\)/s);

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
    post: { card_border_color: '#FDE68A', selected_card_background_color: '#FFFBEB', selected_card_border_color: '#D97706', note_background_color: '#FEF3C7', note_text_color: '#92400E', details_background_color: '#FFFBEB', details_text_color: '#92400E', icon_background_color: '#FACC15', icon_text_color: '#1E293B' },
    tipax: { card_border_color: '#A7F3D0', selected_card_background_color: '#ECFDF5', selected_card_border_color: '#059669', note_background_color: '#D1FAE5', note_text_color: '#065F46', details_background_color: '#ECFDF5', details_text_color: '#064E3B', icon_background_color: '#059669', icon_text_color: '#FFFFFF' },
    chapar: { card_border_color: '#FECACA', selected_card_background_color: '#FEF2F2', selected_card_border_color: '#DC2626', note_background_color: '#FEE2E2', note_text_color: '#991B1B', details_background_color: '#FEF2F2', details_text_color: '#991B1B', icon_background_color: '#DC2626', icon_text_color: '#FFFFFF' },
  };
  for (const carrier of ["post", "tipax", "chapar"]) {
    const blockStart = shippingDefaults.indexOf(`'${carrier}' => array(`);
    const blockEnd = shippingDefaults.indexOf("\n\t\t\t\t),", blockStart);
    const block = blockStart >= 0 && blockEnd > blockStart ? shippingDefaults.slice(blockStart, blockEnd) : "";
    assert.ok(block, `${carrier} has an independent setting block`);
    assert.ok(block.includes("'enabled'") && block.includes("=> true"));
    assert.ok(block.includes("پس‌کرایه"));
    assert.ok(block.includes("هنگام تحویل"));
    assert.ok(!/پیش.?پرداخت|پرداخت هنگام ثبت سفارش|همراه مبلغ سفارش/.test(block));
    assert.ok(block.includes(expectedCarrierNotes[carrier]));
    assert.ok(block.includes("'card_background_color'") && block.includes("#FFFFFF"));
    for (const [field, hex] of Object.entries(expectedHexValues[carrier])) {
      assert.ok(block.includes(`'${field}'`) && block.includes(hex), `${carrier} ${field} uses its intended color`);
    }
    assert.ok(block.includes("'note_text_color'"));
    assert.ok(block.includes("'details_background_color'"));
    assert.ok(block.includes("'details_text_color'"));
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
  const gatewayChangeHandler = checkoutScript.match(/با تغییر روش ارسال\/پرداخت[\s\S]*?\n\t\}\);/)?.[0] || "";
  assert.match(gatewayChangeHandler, /مبلغ سفارش را عوض نمی‌کند/);
  assert.doesNotMatch(gatewayChangeHandler, /update_checkout|در حال به‌روزرسانی/);
  assert.match(themeSettingsSource, /hasPaymentAdjustments/);
  assert.match(themeSettingsSource, /true !== \( \$payment_adjustment\['enabled'\] \?\? false \)/);
  assert.match(themeSettingsSource, /\(float\) \$amount > 0/);
});

test("gateway changes locally toggle payment boxes without AJAX when adjustments are absent, but preserve Woo behavior when enabled", (t) => {
  const { window, $ } = bootCheckout({ paymentMethods: ["bank", "installments"] });
  t.after(() => window.close());
  let refreshes = 0;
  let bodyChanges = 0;
  $(window.document.body).on("change", "input.payment_method", () => {
    bodyChanges += 1;
    $(window.document.body).trigger("update_checkout");
  });
  $(window.document.body).on("update_checkout", () => { refreshes += 1; });
  const [bank, installments] = window.document.querySelectorAll("input.payment_method");
  const [bankBox, installmentsBox] = window.document.querySelectorAll(".payment_box");
  const paymentError = window.document.querySelector("[data-jluxe-payment-error]");
  paymentError.hidden = false;
  installments.click();
  assert.equal(paymentError.hidden, true, "a gateway change clears the stale payment message");
  assert.equal(bodyChanges, 1, "the native change event still reaches WooCommerce and extension listeners");
  assert.equal(refreshes, 1, "delegated listeners retain their existing event behavior");
  assert.equal(bankBox.style.display, "none");
  assert.equal(installmentsBox.style.display, "block", "the selected gateway box is shown locally");
  assert.equal(bodyChanges, 1, "payment selection dispatches the normal change event without locking place-order in the theme handler");

  const adjusted = bootCheckout({ paymentMethods: ["bank", "installments"], hasPaymentAdjustments: true });
  t.after(() => adjusted.window.close());
  let adjustedRefreshes = 0;
  adjusted.$(adjusted.window.document.body).on("change", "input.payment_method", () => {
    adjusted.$(adjusted.window.document.body).trigger("update_checkout");
  });
  adjusted.$(adjusted.window.document.body).on("update_checkout", () => { adjustedRefreshes += 1; });
  adjusted.window.document.querySelectorAll("input.payment_method")[1].click();
  assert.equal(adjustedRefreshes, 1, "gateway changes preserve the existing refresh when adjustments can change totals");
});

test("Enter in the checkout coupon box applies the coupon instead of advancing the checkout step", (t) => {
  const { window, panel } = bootPendingCheckout("cart");
  t.after(() => window.close());
  const { document } = window;
  const coupon = document.querySelector("[data-jluxe-step-coupon]");
  coupon.value = "SAVE10";
  let applyClicks = 0;
  document.querySelector("[data-jluxe-step-apply-coupon]").addEventListener("click", () => { applyClicks += 1; });
  const enter = new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
  coupon.dispatchEvent(enter);
  assert.equal(enter.defaultPrevented, true, "native form submission/step advancement is suppressed");
  assert.equal(applyClicks, 1, "the coupon apply action is activated");
  assert.equal(panel("cart").hidden, false, "checkout remains on the cart step while the coupon is applied");
});

test("shipping choices render at a stable main-column fragment and are never moved after refresh", (t) => {
  assert.match(checkoutTemplate, /jluxe_render_checkout_shipping_fragment\(\)/);
  assert.match(reviewOrderTemplate, /Shipping choices render in the stable #jluxe-shipping-fragment/);
  assert.doesNotMatch(reviewOrderTemplate, /wc_cart_totals_shipping_html\(\)/);
  assert.match(paymentSource, /\$fragments\['#jluxe-shipping-fragment'\]/);
  assert.doesNotMatch(source, /placeShippingMethodsBelowAddress/);
  assert.doesNotMatch(source, /updated_checkout[\s\S]{0,500}appendChild\(shippingSection/);
  const { window, $ } = bootCheckout({ shippingRates: ["post:1", "tipax:2", "chapar:3"] });
  t.after(() => window.close());
  const { document } = window;
  const section = document.getElementById("jluxe-shipping-section");
  assert.equal(section.closest("#customer_details") !== null, true);
  assert.equal(section.closest("#order_review"), null);
  assert.equal(section.querySelectorAll("input.shipping_method").length, 3);
  const originalParent = section.parentElement;
  $(document.body).trigger("updated_checkout");
  assert.equal(document.getElementById("jluxe-shipping-section").parentElement, originalParent);
});

test("R148 valid input/change clears only that field's inline error immediately", (t) => {
  const { window } = bootCheckout();
  t.after(() => window.close());
  const { document } = window;
  const form = document.querySelector("form.checkout");
  const addInvalid = (id, name, label, type = "text") => {
    const row = document.createElement("p");
    row.className = "form-row validate-required";
    row.innerHTML = `<label for="${id}">${label}</label><input id="${id}" name="${name}" type="${type}" aria-invalid="true" data-jluxe-required-error-field>`;
    const error = document.createElement("p");
    error.setAttribute("data-jluxe-required-error", "");
    error.textContent = `کادر «${label}» خالی است؛ لطفاً آن را تکمیل کنید.`;
    row.after(error);
    form.querySelector("#customer_details").append(row, error);
    return row.querySelector("input");
  };
  const fullName = addInvalid("jluxe_billing_full_name", "jluxe_billing_full_name", "نام و نام خانوادگی");
  fullName.setAttribute("data-jluxe-full-name", "checkout");
  fullName.setAttribute("data-jluxe-full-name-invalid", "1");
  const phone = addInvalid("billing_phone", "billing_phone", "موبایل", "tel");
  const address = addInvalid("billing_address_1", "billing_address_1", "آدرس");
  const stillBlank = addInvalid("billing_city", "billing_city", "شهر");

  fullName.value = "سارا محمدی";
  fullName.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(fullName.hasAttribute("aria-invalid"), false);
  assert.equal(fullName.hasAttribute("data-jluxe-full-name-invalid"), false);
  assert.equal(fullName.closest(".form-row").nextElementSibling?.hasAttribute("data-jluxe-required-error") ?? false, false);
  assert.ok(stillBlank.hasAttribute("aria-invalid"), "the untouched empty city keeps its own error");

  phone.value = "09123456789";
  phone.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(phone.hasAttribute("aria-invalid"), false);
  assert.equal(phone.hasAttribute("data-jluxe-required-error-field"), false);
  assert.equal(phone.closest(".form-row").nextElementSibling?.hasAttribute("data-jluxe-required-error") ?? false, false);

  address.value = "خیابان ولیعصر، پلاک ۱۲";
  address.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(address.hasAttribute("aria-invalid"), false);
  assert.equal(address.closest(".form-row").nextElementSibling?.hasAttribute("data-jluxe-required-error") ?? false, false);
});

test("checkout has a single optional postcode control and never duplicates it in shipping", (t) => {
  const { window, panel } = bootPendingCheckout("cart", "۱۲۳۴۵۶۷۸۹۰");
  t.after(() => window.close());
  const { document } = window;
  assert.equal(document.querySelectorAll("[name=\"billing_postcode\"]").length, 1);
  assert.equal(document.querySelectorAll("[data-jluxe-postcode-mirror]").length, 0);
  assert.equal(document.querySelectorAll("[data-jluxe-postcode-summary]").length, 0);
  document.querySelector('[data-jluxe-step-actions="cart"] [data-jluxe-step-next]').click();
  document.querySelector('[data-jluxe-step-actions="address"] [data-jluxe-step-next]').click();
  assert.equal(panel("shipping").hidden, false, "shipping continues without a second postcode field");
  assert.equal(document.querySelector("[data-jluxe-postcode-mirror-wrap]"), null);
});

test("address summaries omit placeholder labels from unselected province and city fields", (t) => {
  const { window } = bootPendingCheckout("cart");
  t.after(() => window.close());
  const { document } = window;
  const root = document.querySelector("[data-jluxe-checkout-root]");
  root.insertAdjacentHTML("beforeend", `
    <span data-jluxe-address-summary-text></span>
    <p class="form-row"><select id="billing_state"><option value="" selected>استان را انتخاب کنید</option></select></p>
    <p class="form-row"><select id="billing_city"><option value="" selected>شهر را انتخاب کنید</option></select></p>
    <textarea id="billing_address_1"></textarea>`);
  window.jQuery(document.body).trigger("updated_checkout");
  const summary = document.querySelector("[data-jluxe-address-summary-text]");
  assert.equal(summary.textContent, "نشانی تحویل");
  assert.doesNotMatch(summary.textContent, /استان را انتخاب کنید|شهر را انتخاب کنید/);
});

test("a separate shipping postcode remains optional and is not mirrored into billing", (t) => {
  const { window, panel } = bootPendingCheckout("cart", "1111111111");
  t.after(() => window.close());
  const { document } = window;
  document.querySelector('[data-jluxe-step-actions="cart"] [data-jluxe-step-next]').click();
  document.querySelector('[data-jluxe-step-actions="address"] [data-jluxe-step-next]').click();
  assert.equal(panel("shipping").hidden, false);
  const shipDifferent = document.createElement("input");
  shipDifferent.type = "checkbox";
  shipDifferent.id = "ship-to-different-address-checkbox";
  shipDifferent.checked = true;
  const shippingPostcode = document.createElement("input");
  shippingPostcode.id = "shipping_postcode";
  shippingPostcode.name = "shipping_postcode";
  shippingPostcode.value = "1234";
  document.querySelector("[data-jluxe-checkout-root]").append(shipDifferent, shippingPostcode);
  shipDifferent.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(document.querySelector("[data-jluxe-postcode-mirror]"), null);
  assert.equal(document.querySelector("[data-jluxe-postcode-summary]"), null);
  assert.equal(shippingPostcode.value, "1234");
  assert.equal(document.getElementById("billing_postcode").value, "1111111111");
});

test("R148 optional checkout disclosures update their plus/minus labels with aria-expanded", (t) => {
  const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-checkout"><form class="checkout">
    <button type="button" data-jluxe-optional-toggle aria-expanded="false" aria-controls="optional">+ افزودن تلفن ثابت یا توضیحات سفارش</button>
    <div id="optional" data-jluxe-optional-group hidden><input name="billing_landline"></div>
    <p id="billing_postcode_field" class="form-row"><label for="billing_postcode">کد پستی</label><input id="billing_postcode" name="billing_postcode"></p>
  </form></body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only", pretendToBeVisual: true });
  t.after(() => dom.window.close());
  const { window } = dom;
  window.JLuxeThemeSettings = { cartCheckout: { copy: {} } };
  window.eval(checkoutLoginScript);
  if (window.document.readyState === "loading") window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  const optional = window.document.querySelector("[data-jluxe-optional-toggle]");
  optional.click();
  assert.equal(optional.getAttribute("aria-expanded"), "true");
  assert.match(optional.textContent, /^− بستن تلفن ثابت یا توضیحات سفارش/);
  optional.click();
  assert.equal(optional.getAttribute("aria-expanded"), "false");
  assert.match(optional.textContent, /^\+ افزودن تلفن ثابت یا توضیحات سفارش/);
  const postcodeToggle = window.document.querySelector(".jluxe-checkout-postcode-toggle");
  assert.ok(postcodeToggle);
  postcodeToggle.click();
  assert.match(postcodeToggle.textContent, /^− بستن کد پستی/);
  postcodeToggle.click();
  assert.match(postcodeToggle.textContent, /^\+ افزودن کد پستی/);
});

test("checkout tells the customer exactly which required field is empty", (t) => {
  const { window } = bootCheckout({ requiredCity: true });
  t.after(() => window.close());
  const { document } = window;
  const city = document.getElementById("billing_city");
  document.querySelector("[data-jluxe-checkout-next]").click();
  const error = city.closest(".form-row").nextElementSibling;
  assert.ok(error.matches("[data-jluxe-required-error][role=alert]"));
  assert.match(error.textContent, /کادر «شهر» خالی است/);
  assert.equal(city.getAttribute("aria-invalid"), "true");
  assert.equal(activeStep(document), "checkout", "a missing field blocks advancement");
});

test("single-word checkout names are rejected and visible inline fields validate for logged-in customers without saved addresses", (t) => {
  const { window } = bootCheckout({ shippingChecked: true });
  t.after(() => window.close());
  const { document } = window;
  document.body.classList.add("logged-in", "jluxe-checkout-no-saved-addresses");
  const inline = document.createElement("div");
  inline.setAttribute("data-jluxe-inline-address-fields", "");
  inline.innerHTML = `
    <p class="form-row"><label for="checkout-full-name">نام و نام خانوادگی</label><input id="checkout-full-name" data-jluxe-full-name="checkout" required value="سارا"></p>
    <p class="form-row"><label for="checkout-phone">موبایل</label><input id="checkout-phone" name="billing_phone" required value=""></p>
    <p class="form-row"><label for="checkout-address">نشانی</label><textarea id="checkout-address" name="billing_address_1" required></textarea></p>`;
  document.querySelector("form.checkout").appendChild(inline);
  const name = document.getElementById("checkout-full-name");
  const phone = document.getElementById("checkout-phone");
  const address = document.getElementById("checkout-address");
  document.querySelectorAll("form.checkout .validate-required").forEach((row) => {
    row.querySelectorAll("input, select, textarea").forEach((field) => {
      if (field.type === "checkbox") field.checked = true;
      else if (field.tagName === "SELECT") field.value = Array.from(field.options).find((option) => option.value)?.value || "";
      else if (field.name === "billing_phone") field.value = "09123456789";
      else if (!field.value) field.value = "مقدار آزمایشی";
    });
  });

  let attempt = dispatchSubmit(window);
  assert.equal(attempt.event.defaultPrevented, true, "a single-token name blocks order submission");
  assert.equal(inline.querySelector("[data-jluxe-required-error]").textContent, "لطفاً نام و نام خانوادگی کامل را وارد کنید.");
  assert.equal(name.getAttribute("aria-invalid"), "true");

  name.value = "سارا محمدی";
  phone.value = "09123456789";
  attempt = dispatchSubmit(window);
  assert.equal(attempt.event.defaultPrevented, true, "the visible inline address textarea participates in required-field validation");
  assert.ok(address.closest(".form-row").nextElementSibling.matches("[data-jluxe-required-error]"));
  address.value = "خیابان نمونه، پلاک ۱";
  dispatchSubmit(window);
  assert.notEqual(address.getAttribute("aria-invalid"), "true", "a populated inline textarea passes required-field validation");
  assert.equal(address.closest(".form-row").nextElementSibling?.matches("[data-jluxe-required-error]") ?? false, false, "no required-field error remains attached to the populated textarea");
});

test("missing inline province or city targets its own row and focuses that field's location picker", (t) => {
  for (const missing of ["state", "city"]) {
    const { window } = bootCheckout({ requiredCity: true, shippingChecked: true });
    t.after(() => window.close());
    const { document } = window;
    document.body.classList.add("logged-in", "jluxe-checkout-no-saved-addresses");
    const selector = document.createElement("section");
    selector.setAttribute("data-jluxe-address-selector", "");
    selector.innerHTML = '<p data-jluxe-address-selection-status hidden></p><div data-jluxe-inline-address-fields><input data-jluxe-full-name="checkout" value="سارا محمدی"></div>';
    document.getElementById("customer_details").prepend(selector);
    const stateRow = document.createElement("p");
    stateRow.className = "form-row";
    stateRow.id = "billing_state_field";
    stateRow.innerHTML = '<label for="billing_state">استان</label><select id="billing_state" name="billing_state"><option value="">استان</option><option value="THR">تهران</option></select><button type="button" data-jluxe-location-trigger="state">انتخاب استان</button>';
    selector.querySelector("[data-jluxe-inline-address-fields]").appendChild(stateRow);
    const cityRow = document.getElementById("billing_city").closest(".form-row");
    cityRow.classList.remove("validate-required");
    cityRow.insertAdjacentHTML("beforeend", '<button type="button" data-jluxe-location-trigger="city">انتخاب شهر</button>');
    document.querySelectorAll("form.checkout .validate-required").forEach((row) => {
      row.querySelectorAll("input, select, textarea").forEach((field) => {
        if (field.type === "checkbox") field.checked = true;
        else if (field.tagName === "SELECT") field.value = Array.from(field.options).find((option) => option.value)?.value || "";
        else if (field.name === "billing_phone") field.value = "09123456789";
        else if (!field.value) field.value = "مقدار آزمایشی";
      });
    });
    if (missing === "city") document.getElementById("billing_state").value = "THR";
    let attempt = dispatchSubmit(window);
    assert.equal(attempt.event.defaultPrevented, true, `${missing} is required when entering the first address inline`);
    const targetRow = missing === "state" ? stateRow : cityRow;
    assert.ok(targetRow.nextElementSibling.matches("[data-jluxe-required-error]"), "the error belongs directly after the missing location row");
    assert.equal(document.activeElement, targetRow.querySelector(`[data-jluxe-location-trigger="${missing}"]`), "focus lands on the dedicated province/city picker");
    assert.equal(selector.querySelector('[data-jluxe-full-name="checkout"]').getAttribute("aria-invalid"), null, "location validation never redirects to the full-name control");
  }
});

test("checkout province and city remain intact on ordinary pageshow and BFCache restoration", (t) => {
  const { window, state, city } = bootCity({ checkout: true });
  t.after(() => window.close());
  state.value = "THR";
  state.dispatchEvent(new window.CustomEvent("jluxe:apply-saved-location", { bubbles: true, detail: { city: "تهران", cityName: "تهران" } }));
  state.dispatchEvent(new window.Event("change", { bubbles: true }));
  city.value = "تهران";
  assert.equal(state.value, "THR");
  assert.equal(city.value, "تهران");
  window.dispatchEvent(new window.PageTransitionEvent("pageshow", { persisted: false }));
  assert.equal(state.value, "THR", "a normal page load must not discard a saved or manually selected province");
  assert.equal(city.value, "تهران", "a normal page load must not discard its city");
  window.dispatchEvent(new window.PageTransitionEvent("pageshow", { persisted: true }));
  assert.equal(state.value, "THR", "restoring the page never erases a valid province value");
  assert.equal(city.value, "تهران", "restoring the page preserves and re-syncs the matching city");
});

test("one-page checkout keeps the single payment action visible after fragment refresh", (t) => {
  const { window, $ } = bootCheckout({ shippingChecked: true, paymentMethods: ["bank", "installments"] });
  t.after(() => window.close());
  const { document } = window;
  assert.equal(document.querySelector("[data-jluxe-checkout-back]"), null, "no staged back control is rendered");
  assert.equal(document.getElementById("customer_details").style.display, "");
  assert.equal(document.getElementById("jluxe-payment-column").hidden, false);
  $(document.body).trigger("update_checkout");
  $(document.body).trigger("updated_checkout");
  assert.ok(document.getElementById("place_order"));
  assert.equal(document.getElementById("customer_details").style.display, "");
  assert.equal(document.getElementById("jluxe-payment-column").hidden, false);
});

test("identity validation opens an existing card editor but keeps first-address entry inline", (t) => {
  const { window } = bootCheckout({ shippingChecked: true });
  t.after(() => window.close());
  const { document } = window;
  document.getElementById("customer_details").insertAdjacentHTML("afterbegin", `
    <section data-jluxe-address-selector>
      <p data-jluxe-address-selection-status hidden></p>
      <article data-jluxe-address-card>
        <input type="radio" data-jluxe-address-option checked>
        <button type="button" data-jluxe-address-edit>ویرایش</button>
        <span data-jluxe-address-data hidden>{"id":7,"first_name":"","last_name":"نام خانوادگی","phone":"09123456789"}</span>
      </article>
      <button type="button" data-jluxe-address-toggle>افزودن نشانی</button>
      <div data-jluxe-address-modal hidden>
        <button type="button" data-jluxe-address-close>بستن</button>
        <form data-jluxe-address-form hidden>
          <div class="jluxe-checkout-addresses__field"><label for="identity-first">نام</label><input id="identity-first" data-jluxe-identity-field="first_name" data-jluxe-identity-required="1" value=""></div>
          <input data-jluxe-identity-field="last_name" data-jluxe-identity-required="1" value="نام خانوادگی">
          <input data-jluxe-identity-field="phone" data-jluxe-identity-required="1" value="09123456789">
          <button type="button" data-jluxe-address-save>ذخیره</button>
        </form>
      </div>
    </section>
  `);
  window.eval(checkoutLoginScript);
  document.dispatchEvent(new window.Event("DOMContentLoaded", { bubbles: true }));
  const edit = document.querySelector("[data-jluxe-address-edit]");
  const modal = document.querySelector("[data-jluxe-address-modal]");
  const addressForm = document.querySelector("[data-jluxe-address-form]");
  // Mirror the address editor's modal state transition while retaining the real
  // checkout-login.js click handlers and real checkout validation code.
  edit.addEventListener("click", () => { modal.hidden = false; if (addressForm) addressForm.hidden = false; });
  const firstName = document.getElementById("identity-first");
  document.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(document), "checkout");
  assert.equal(modal.hidden, false, "validation opens the selected card editor automatically");
  assert.equal(document.querySelector("[data-jluxe-address-selection-status]").hidden, false, "the selector presents a visible explanation");
  assert.equal(firstName.getAttribute("aria-invalid"), "true");
  assert.equal(document.activeElement, firstName, "focus lands on the missing identity value");
  assert.ok(edit);
  assert.match(document.querySelector("[data-jluxe-required-error]").textContent, /کادر «نام» خالی است/);

  const noCard = bootCheckout({ shippingChecked: true });
  t.after(() => noCard.window.close());
  const noCardDocument = noCard.window.document;
  noCardDocument.getElementById("customer_details").insertAdjacentHTML("afterbegin", `
    <section data-jluxe-address-selector>
      <p data-jluxe-address-selection-status hidden></p>
      <button type="button" data-jluxe-address-toggle>افزودن نشانی</button>
      <div data-jluxe-address-modal hidden><form data-jluxe-address-form hidden>
        <div class="jluxe-checkout-addresses__field"><label for="new-identity-first">نام</label><input id="new-identity-first" data-jluxe-identity-field="first_name" data-jluxe-identity-required="1" value=""></div>
      </form></div>
    </section>
  `);
  const addAddress = noCardDocument.querySelector("[data-jluxe-address-toggle]");
  const addModal = noCardDocument.querySelector("[data-jluxe-address-modal]");
  const addForm = noCardDocument.querySelector("[data-jluxe-address-form]");
  addAddress.addEventListener("click", () => { addModal.hidden = false; addForm.hidden = false; });
  noCardDocument.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(addModal.hidden, true, "with no saved card, validation never opens the new-address modal");
  assert.equal(noCardDocument.querySelector("[data-jluxe-address-selection-status]").hidden, true, "without saved cards the hidden modal identity fields do not emit a saved-address status");
  assert.equal(noCardDocument.getElementById("new-identity-first").getAttribute("aria-invalid"), null, "hidden modal identity controls are ignored for inline first-address checkout");
  assert.notEqual(noCardDocument.activeElement, noCardDocument.getElementById("new-identity-first"), "focus does not move into the hidden modal form");
});

test("payment gateway selection is valid and survives updated_checkout for one or many gateways", (t) => {
  const single = bootCheckout({ shippingChecked: true, paymentMethods: ["bank"] });
  t.after(() => single.window.close());
  const singleDocument = single.window.document;
  let sole = singleDocument.querySelector("input.payment_method");
  assert.equal(sole.checked, true, "the sole active gateway is automatically selected on entry");
  assert.equal(singleDocument.querySelector('[name="jluxe_payment_method_touched"]').value, "1");
  assert.equal(sole.closest("li").querySelector(".payment_box").style.display, "block");
  singleDocument.getElementById("payment").innerHTML = '<li><input class="payment_method" type="radio" name="payment_method" value="bank"><div class="payment_box" style="display:none"></div></li>';
  single.$(singleDocument.body).trigger("updated_checkout");
  sole = singleDocument.querySelector("input.payment_method");
  assert.equal(sole.checked, true, "the replacement single gateway remains selected");
  assert.equal(singleDocument.querySelector('[name="jluxe_payment_method_touched"]').value, "1");
  assert.equal(sole.closest("li").querySelector(".payment_box").style.display, "block");
  singleDocument.getElementById("payment").innerHTML = '<li><input class="payment_method" type="radio" name="payment_method" value="bank"><div class="payment_box" style="display:none"></div></li><li><input class="payment_method" type="radio" name="payment_method" value="installments"><div class="payment_box" style="display:none"></div></li>';
  single.$(singleDocument.body).trigger("updated_checkout");
  assert.equal(singleDocument.querySelector('input.payment_method[value="bank"]').checked, true, "first active gateway remains the default when another becomes available");
  assert.equal(singleDocument.querySelector('[name="jluxe_payment_method_touched"]').value, "1");

  const multiple = bootCheckout({ shippingChecked: true, paymentMethods: ["bank", "installments"] });
  t.after(() => multiple.window.close());
  const multipleDocument = multiple.window.document;
  assert.equal(multipleDocument.querySelector('input.payment_method[value="bank"]').checked, true, "the first active gateway is selected by default");
  assert.equal(multipleDocument.querySelector('[name="jluxe_payment_method_touched"]').value, "1");
  const selected = multipleDocument.querySelector('input.payment_method[value="installments"]');
  selected.click();
  multipleDocument.getElementById("payment").innerHTML = '<li><input class="payment_method" type="radio" name="payment_method" value="bank"><div class="payment_box" style="display:none"></div></li><li><input class="payment_method" type="radio" name="payment_method" value="installments"><div class="payment_box" style="display:none"></div></li>';
  multiple.$(multipleDocument.body).trigger("updated_checkout");
  const refreshed = multipleDocument.querySelector('input.payment_method[value="installments"]');
  assert.equal(refreshed.checked, true, "the shopper's selection is restored in the replacement fragment");
  assert.equal(refreshed.closest("li").querySelector(".payment_box").style.display, "block");
  assert.equal(multipleDocument.querySelector('[name="jluxe_payment_method_touched"]').value, "1");
});

test("accepting terms immediately removes every checkout terms error", (t) => {
  const { window } = bootCheckout({ shippingChecked: true, paymentMethods: ["bank", "installments"] });
  t.after(() => window.close());
  const { document } = window;
  document.querySelector("[data-jluxe-checkout-next]").click();
  const form = document.querySelector("form.checkout");
  const terms = document.getElementById("terms");
  form.insertAdjacentHTML("beforeend", '<p data-jluxe-terms-error role="alert">شرایط را بپذیرید</p><p data-jluxe-terms-error role="alert">خطای تکراری</p>');
  terms.setAttribute("aria-invalid", "true");
  terms.click();
  assert.equal(document.querySelectorAll("[data-jluxe-terms-error]").length, 0);
  assert.equal(terms.hasAttribute("aria-invalid"), false);
});

test("cancelled thank-you actions have only one shop link and minimal chrome omits heavy menu data", () => {
  const recoveryMarker = thankyouTemplate.indexOf("data-jluxe-cancelled-order-recovery");
  const recoveryStart = thankyouTemplate.lastIndexOf("<?php if ( $jluxe_ty_cancelled ) : ?>", recoveryMarker);
  const recoveryEnd = thankyouTemplate.indexOf("<?php else : ?>", recoveryMarker);
  const cancelledActions = recoveryStart >= 0 && recoveryEnd > recoveryStart ? thankyouTemplate.slice(recoveryStart, recoveryEnd) : "";
  assert.match(cancelledActions, /data-jluxe-cancelled-order-recovery/);
  assert.equal((cancelledActions.match(/wc_get_page_permalink\( 'shop' \)/g) || []).length, 1);
  assert.match(cancelledActions, /wc_get_cart_url\(\)/);
  assert.match(cancelledActions, /\$jluxe_ty_track_url/);
  const minimalChrome = themeSettingsSource.slice(themeSettingsSource.indexOf("if ( $is_minimal_checkout_context ) {"), themeSettingsSource.indexOf("} else {", themeSettingsSource.indexOf("if ( $is_minimal_checkout_context ) {")));
  assert.match(minimalChrome, /'header'\s*=>\s*\$chrome_header/);
  assert.doesNotMatch(minimalChrome, /trending_searches|megaMenu|categories_menu/);
  assert.match(checkoutLoginScript, /if \(!target \|\| !target\.matches \|\| !target\.matches\(inputSelector\)\) return/);
  assert.match(checkoutLoginScript, /var delay = 250/);
});

test("R417 place-order shows a local accessible spinner during order-review refresh", (t) => {
  const { window, $ } = bootCheckout({ shippingRates: ["flat_rate:1"], shippingChecked: true, paymentMethods: ["bank", "installments"] });
  t.after(() => window.close());
  const { document } = window;
  document.querySelector("[data-jluxe-checkout-next]").click();
  const [bank] = document.querySelectorAll("input.payment_method");
  bank.click();
  $(document.body).trigger("update_checkout"); // external shipping/address refreshes still lock submission safely.
  const refreshStatus = document.querySelector("[data-jluxe-payment-error]");
  assert.equal(refreshStatus.getAttribute("role"), "status", "an amount refresh is announced as a status, not an alert");
  assert.match(refreshStatus.className, /text-text-secondary/);
  assert.doesNotMatch(refreshStatus.className, /text-error/);

  const submitButton = document.getElementById("place_order");
  assert.equal(submitButton.disabled, true, "an actual order-review refresh locks place-order immediately");
  assert.equal(submitButton.getAttribute("aria-busy"), "true", "the local payment button announces its pending state");
  assert.equal(submitButton.getAttribute("aria-busy"), "true", "the pending state is announced on the payment button");

  const firstRequest = { url: "https://shop.test/?wc-ajax=update_order_review" };
  const secondRequest = { url: "https://shop.test/?wc-ajax=update_order_review" };
  $(document).trigger("ajaxSend", [{}, firstRequest]);
  $(document.body).trigger("update_checkout");
  $(document).trigger("ajaxSend", [{}, secondRequest]);

  const blocked = dispatchSubmit(window);
  assert.equal(blocked.event.defaultPrevented, true, "Enter/programmatic submit cannot bypass the refresh lock");
  assert.equal(blocked.reachedForm, false, "WooCommerce does not receive a stale-total submission");

  $(document).trigger("ajaxComplete", [{}, firstRequest]);
  assert.equal(submitButton.disabled, true, "one completed request cannot unlock while another review request remains");
  $(document.body).trigger("updated_checkout");
  assert.equal(submitButton.disabled, true, "the fragment event also waits for the active request to finish");
  $(document).trigger("ajaxComplete", [{}, secondRequest]);
  assert.equal(submitButton.disabled, false, "the button unlocks after the last success or failed request completes");
  assert.equal(submitButton.hasAttribute("aria-busy"), false);
  assert.equal(document.querySelector("[data-jluxe-payment-error]").hidden, true);
  assert.equal(document.querySelector("[data-jluxe-payment-error]").getAttribute("role"), "alert", "the refresh status returns to the real-error semantics after the update ends");
  assert.match(document.querySelector("[data-jluxe-payment-error]").className, /text-error/);
  document.getElementById("terms").checked = true;
  assert.equal(dispatchSubmit(window).reachedForm, true, "a settled order review with accepted terms permits normal checkout validation");
});

test("cart quantity steps stay inside their oval and checkout payable total has inset spacing", () => {
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-layout #order_review\s*\{[^}]*padding:\s*1\.25rem clamp\(1\.5rem, 4vw, 1\.75rem\)/s);
  assert.match(storefrontStyles, /body\.woocommerce-cart \.jluxe-qty\s*\{[^}]*width:\s*7\.25rem;[^}]*overflow:\s*hidden/s);
  assert.match(storefrontStyles, /body\.woocommerce-cart \.jluxe-qty \[data-jluxe-qty-step\]\s*\{[^}]*width:\s*2\.5rem;[^}]*flex:\s*0 0 2\.5rem/s);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-summary \[data-jluxe-order-total\]\s*\{[^}]*padding-inline:\s*1rem/s);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-summary \[data-jluxe-order-total\] > span:first-child\s*\{[^}]*overflow-wrap:\s*anywhere/s);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-summary \[data-jluxe-order-total\] > \[data-jluxe-order-total-value\]\s*\{[^}]*max-width:\s*58%/s);
});

test("an explicit shipping choice survives Woo fragments and a fallback is selected only after it becomes unavailable", () => {
  const mapWrite = source.indexOf("explicitlyChosenShippingMethod.set(event.target.name");
  const listenerStart = source.lastIndexOf('document.addEventListener("change", function (event) {', mapWrite);
  const listenerEnd = source.indexOf("\n\t/*\n\t * وقتی چند درگاه", listenerStart);
  const defaultStart = source.indexOf("function selectDefaultShippingMethods() {");
  const restoreStart = source.indexOf("function restoreExplicitShippingMethod() {");
  const restoreEnd = source.indexOf("\n\tfunction applyStepVisibility()", restoreStart);
  assert.ok(listenerStart >= 0 && listenerEnd > listenerStart && defaultStart >= 0 && restoreStart > defaultStart && restoreEnd > restoreStart);
  let section;
  let onChange;
  const context = {
    document: {
      body: {},
      addEventListener(type, callback) { if (type === "change") onChange = callback; },
      getElementById(id) { return id === "jluxe-shipping-section" ? section : null; },
      querySelectorAll() { return []; },
    },
    window: { jQuery: () => ({ trigger() {} }) },
    Event: class { constructor(type) { this.type = type; } },
    toggleError() {},
  };
  runInNewContext(`var explicitlyChosenShippingMethod = new Map(); var dispatchingDefaultShippingChange = false; var checkoutRoot = {}; var currentCheckoutStep = "shipping"; ${source.slice(defaultStart, restoreEnd)} ${source.slice(listenerStart, listenerEnd)}`, context);
  const chosen = { name: "shipping_method[0]", value: "flat_rate:1", checked: true, disabled: false, dispatchEvent() {} };
  section = { querySelectorAll: () => [chosen], classList: { remove() {} } };
  const target = {
    name: chosen.name,
    value: chosen.value,
    checked: true,
    disabled: false,
    matches: (selector) => selector === "#jluxe-shipping-section input.shipping_method",
    classList: { contains: (name) => name === "shipping_method" },
  };
  onChange({ isTrusted: true, target });
  context.restoreExplicitShippingMethod();
  assert.equal(chosen.checked, true, "the shopper's explicit choice is restored after Woo replaces its fragment");
  const replacementRate = { name: chosen.name, value: "flat_rate:2", checked: false, disabled: false, dispatchEvent() {} };
  section = { querySelectorAll: () => [replacementRate] };
  context.restoreExplicitShippingMethod();
  assert.equal(replacementRate.checked, true, "a package with no still-valid prior choice selects its first available replacement");
  assert.equal(context.explicitlyChosenShippingMethod.size, 0, "the automatic replacement is not recorded as an explicit customer choice");
});

test("checkout text in rounded shipping/payment/notices cards has comfortable inset spacing", () => {
  assert.match(storefrontStyles, /\.jluxe-shipping-card \{[\s\S]*?padding: 0\.85rem 1\.125rem/);
  assert.match(storefrontStyles, /\.jluxe-shipping-note \{[\s\S]*?padding: 0\.3rem 0\.65rem/);
  assert.match(storefrontStyles, /body\.woocommerce-checkout #payment ul\.payment_methods li label\.jluxe-payment-card \{[\s\S]*?padding-inline-start: 1\.125rem;[\s\S]*?padding-inline-end: 3\.5rem/);
  assert.match(storefrontStyles, /body\.woocommerce-checkout :is\(\.jluxe-checkout-summary, \.jluxe-checkout-panel\) \.jluxe-shipping-card__text \{[\s\S]*?width: auto;[\s\S]*?flex: 1 1 0%/);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-alert \{[\s\S]*?padding: 0\.8rem 1rem/);
  assert.match(storefrontStyles, /body\.woocommerce-checkout form\.woocommerce-form-login\.login\s*\{[\s\S]*?border-radius: 1\.25rem;[\s\S]*?background: hsl\(var\(--surface\)\)/);
  assert.match(storefrontStyles, /form\.woocommerce-form-login\.login button\.button\s*\{[\s\S]*?background: hsl\(var\(--primary\)\)/);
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
  assert.match(settingsRenderSource, /پس‌زمینهٔ هشدار VPN پیش از پرداخت/);
  assert.match(settingsRenderSource, /رنگ متن هشدار VPN/);
  assert.match(settingsRenderSource, /پس‌زمینهٔ عادی کارت درگاه‌ها/);
  assert.match(settingsRenderSource, /پس‌زمینهٔ کارت درگاه انتخاب‌شده/);
});

test("postcode guidance uses readable route styles and does not duplicate checkout shipping labels", () => {
  assert.match(storefrontStyles, /#billing_postcode_field input::-webkit-input-placeholder/);
  assert.match(storefrontStyles, /#shipping_postcode_field input:-ms-input-placeholder/);
  assert.match(storefrontStyles, /#billing_postcode_field input::-moz-placeholder/);
  assert.match(storefrontStyles, /#shipping_postcode_field input::placeholder/);
  assert.match(storefrontStyles, /opacity:\s*1/);
  assert.match(storefrontStyles, /font-size:\s*0\.75rem/);
  assert.match(storefrontStyles, /direction:\s*rtl/);
  assert.match(storefrontStyles, /text-align:\s*right/);
  assert.doesNotMatch(storefrontStyles, /body\.woocommerce-checkout :is\(#billing_postcode_field, #shipping_postcode_field\) \.description\s*\{/);
  const routeStyles = fs.readFileSync(new URL("../src/styles/route-cart-checkout.css", import.meta.url), "utf8");
  assert.match(routeStyles, /body\.woocommerce-checkout \.jluxe-shipping-card__label\s*\{[^}]*display:\s*inline-flex;[^}]*flex-wrap:\s*wrap;[^}]*align-items:\s*center;[^}]*gap:\s*0\.4rem;/s);
  assert.doesNotMatch(routeStyles, /jluxe-shipping-card__postcode-tag|jluxe-shipping-postcode-hint/);
});

test("cart and checkout retain their stacked-mobile and two-column desktop layouts", () => {
  assert.ok(cartTemplate.includes("grid gap-6 lg:grid-cols-[1fr_320px]"));
  assert.ok(cartTemplate.includes("flex flex-col gap-4 p-4 sm:grid sm:grid-cols-[1fr_8rem_8rem]"));
  assert.ok(checkoutTemplate.includes("jluxe-checkout-layout grid gap-6 lg:grid-cols-[1fr_320px]"));
  assert.match(storefrontStyles, /@media \(max-width: 767\.98px\)[\s\S]*body\.woocommerce-checkout \.jluxe-checkout-layout/);
  assert.match(storefrontStyles, /@media \(min-width: 1024px\)[\s\S]*body\.woocommerce-checkout \.jluxe-checkout-layout\s*\{[^}]*grid-template-columns:/);
  assert.match(storefrontStyles, /@media \(max-width: 767\.98px\)[\s\S]*body\.woocommerce-cart \.jluxe-cart-actions\s*\{[^}]*position:\s*fixed/s);
});

test("the address step hides the order summary without removing checkout actions", () => {
  const routeStyles = fs.readFileSync(new URL("../src/styles/route-cart-checkout.css", import.meta.url), "utf8");
  const compiledCheckout = fs.readFileSync(new URL("../assets/compiled/woocommerce.cart-checkout.min.js", import.meta.url), "utf8");
  assert.match(checkoutTemplate, /data-jluxe-initial-step="<\?php echo esc_attr\( \$jluxe_initial_step \); \?>" data-jluxe-current-step="<\?php echo esc_attr\( \$jluxe_initial_step \); \?>"/);
  assert.match(source, /checkoutRoot\.setAttribute\("data-jluxe-current-step", currentCheckoutStep\)/);
  assert.match(routeStyles, /body\.woocommerce-checkout \[data-jluxe-checkout-root\]\[data-jluxe-current-step="address"\] :is\(\.jluxe-checkout-summary-title, #order_review\)\s*\{\s*display: none !important;/);
  assert.match(routeStyles, /aside\.jluxe-checkout-summary\s*\{[^}]*border: 0 !important;[^}]*background: transparent !important;[^}]*box-shadow: none !important;[^}]*padding: 0 !important;[^}]*position: static;[^}]*gap: 0;/);
  assert.match(routeStyles, /@media \(min-width: 768px\)[\s\S]*?data-jluxe-step-actions="address"\]\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\);[^}]*margin-block-start: 0;/);
  assert.match(routeStyles, /@media \(min-width: 1024px\)[\s\S]*?data-jluxe-current-step="address"\] \.jluxe-checkout-layout,\s*body\.woocommerce-checkout[^\{]*\.jluxe-checkout-layout\s*\{[^}]*max-width: 860px;[^}]*margin-inline: auto;/);
  assert.match(compiledCheckout, /setAttribute\(`data-jluxe-current-step`/);
});

test("checkout amount, full-name validation, and legacy settings stay aligned", () => {
  const fields = fs.readFileSync(new URL("../inc/woocommerce/checkout-fields.php", import.meta.url), "utf8");
  const billing = fs.readFileSync(new URL("../woocommerce/checkout/form-billing.php", import.meta.url), "utf8");
  const sanitizer = fs.readFileSync(new URL("../inc/theme-settings-sanitize.php", import.meta.url), "utf8");
  assert.match(fields, /wc_coupons_enabled\(\) && jluxe_cart_checkout_option\( 'show_cart_coupon', true \)/);
  assert.match(fields, /cart_empty_message_enabled/);
  assert.match(fields, /cart_empty_return_enabled/);
  assert.match(fields, /jluxe_cart_checkout_required_copy\( 'cart_coupon_label'/);
  assert.match(fields, /jluxe_cart_checkout_required_copy\( 'cart_coupon_placeholder'/);
  assert.match(fields, /jluxe_cart_checkout_required_copy\( 'cart_coupon_apply'/);
  for (const key of ["checkout_step_cart", "checkout_step_address", "checkout_step_shipping", "checkout_step_payment"]) {
    assert.ok(checkoutTemplate.includes(`jluxe_cart_checkout_required_copy( '${key}'`));
    assert.ok(fields.includes(`jluxe_cart_checkout_required_copy( '${key}'`));
  }
  assert.match(sanitizer, /'icon_background_color'\s*=> \$sanitize_color/);
  assert.match(sanitizer, /'icon_text_color'\s*=> \$sanitize_color/);
  assert.match(storefrontStyles, /background: var\(--jluxe-payment-card-selected-background, hsl\(var\(--primary\) \/ \.06\)\) !important/);
  assert.match(themeSettingsSource, /--jluxe-payment-card-selected-background:/);
  assert.ok(settingsRenderSource.includes('<details class="jluxe-admin-details">'));
  assert.ok(settingsRenderSource.includes('متن‌های کلاسیک صفحهٔ /cart/'));
  assert.match(settingsRenderSource, /متن‌های قدیمی و جایگزین بدون JavaScript/);
  assert.match(billing, /\$full_name_required \? 'validate-required'/);
  assert.match(billing, /\$full_name_require_both = ! empty\( \$fields\['billing_first_name'\]\['required'\] \) && ! empty\( \$fields\['billing_last_name'\]\['required'\] \)/);
  assert.ok(billing.includes('data-jluxe-full-name-require-both="<?php echo $full_name_require_both ? \'1\' : \'0\'; ?>"'));
  assert.ok(source.includes('fullNameValue && fullNameField.getAttribute("data-jluxe-full-name-require-both") !== "0" && !/\\s/.test(fullNameValue)'));
  const routeCss = fs.readFileSync(new URL("../src/styles/route-cart-checkout.css", import.meta.url), "utf8");
  for (const rule of ["grid-column: 1 / -1;", "flex-direction: row;", "justify-content: space-between;", "font-variant-numeric: tabular-nums;"]) assert.ok(routeCss.includes(rule));
  assert.ok(settingsRenderSource.includes("'هشدار خاموش‌کردن VPN پیش از پرداخت'"));
  const cartLegacyDetails = settingsRenderSource.slice(settingsRenderSource.indexOf('پیام قدیمیِ ارسال در صفحهٔ سبد'));
  assert.ok(cartLegacyDetails.indexOf('cart_shipping_notice_enabled') < cartLegacyDetails.indexOf('</details>'));
  const checkoutLegacyStart = settingsRenderSource.indexOf('تنظیمات کلاسیک و متن‌های غیرفعال در جریان چهارمرحله‌ای');
  const checkoutLegacyEnd = settingsRenderSource.indexOf('</details>', checkoutLegacyStart);
  const checkoutLegacyDetails = settingsRenderSource.slice(checkoutLegacyStart, checkoutLegacyEnd);
  for (const key of ["checkout_shipping_heading_enabled", "checkout_step_done", "checkout_billing_heading", "checkout_shipping_heading", "checkout_payment_heading", "checkout_payment_details_prompt", "checkout_next_button"]) assert.ok(checkoutLegacyDetails.includes(key));
});

test("the four checkout stages are centered evenly in RTL and completed stages are keyboard-accessible buttons", () => {
  const listRule = storefrontStyles.match(/\.jluxe-checkout-stepper__list\s*\{([^}]+)\}/)?.[1] || "";
  assert.match(listRule, /grid-auto-flow:\s*column/);
  assert.match(listRule, /grid-auto-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(listRule, /width:\s*min\(100%,\s*720px\)/);
  assert.match(listRule, /direction:\s*rtl/);
  assert.match(storefrontStyles, /\.jluxe-checkout-step:not\(:last-child\)::after\s*\{[^}]*top:\s*calc\(var\(--jluxe-step-circle-size\)\s*\/\s*2\)/s);
  assert.match(storefrontStyles, /\.jluxe-checkout-step\[data-jluxe-step-state="done"\]:not\(:last-child\)::after/);
  const stepperStyles = storefrontStyles.slice(storefrontStyles.indexOf("/* Four-stage zero-navigation checkout. */"));
  assert.match(stepperStyles, /@media \(max-width: 400px\)[\s\S]*?\.jluxe-checkout-step__label/);
  const stepperPhp = fs.readFileSync(new URL("../inc/woocommerce/checkout-fields.php", import.meta.url), "utf8");
  assert.match(stepperPhp, /'cart' => jluxe_cart_checkout_required_copy\( 'checkout_step_cart'/);
  assert.match(stepperPhp, /'address' => jluxe_cart_checkout_required_copy\( 'checkout_step_address'/);
  assert.match(stepperPhp, /'shipping' => jluxe_cart_checkout_required_copy\( 'checkout_step_shipping'/);
  assert.match(stepperPhp, /'payment' => jluxe_cart_checkout_required_copy\( 'checkout_step_payment'/);
  assert.match(stepperPhp, /<button type="button"[^\n]*data-jluxe-step-back=/);
});

test("checkout renders four isolated panels, keeps cart controls out of POST fields and handles step history without navigation", async (t) => {
  const php = fs.readFileSync(new URL("../inc/woocommerce/checkout-fields.php", import.meta.url), "utf8");
  const cartUx = fs.readFileSync(new URL("../inc/cart-ux.php", import.meta.url), "utf8");
  assert.match(checkoutTemplate, /data-jluxe-initial-step=/);
  for (const step of ["cart", "address", "shipping", "payment"]) assert.match(checkoutTemplate, new RegExp('data-jluxe-step-panel="' + step + '"'));
  assert.match(checkoutTemplate, /data-jluxe-checkout-root/);
  assert.doesNotMatch(checkoutTemplate.match(/data-jluxe-step-panel="cart"[\s\S]*?<\/section>/)?.[0] || "", /<form\b|\bname=/i);
  assert.doesNotMatch(checkoutTemplate, /data-jluxe-step-postcode|data-jluxe-postcode-mirror/);
  assert.match(cartUx, /add_action\( 'template_redirect', 'jluxe_cart_redirect_to_checkout_flow', 10 \)/);
  assert.match(cartUx, /add_query_arg\( 'step', 'cart', wc_get_checkout_url\(\) \)/);
  assert.match(cartUx, /checkoutCartHtml/);
  assert.match(php, /<div id="jluxe-payment-submit" data-jluxe-step-actions="payment" hidden>/);
  assert.doesNotMatch(checkoutTemplate, /id="jluxe-payment-submit" class="jluxe-checkout-step-actions"/);
  assert.match(source, /history\.replaceState\(\{ jluxeCheckoutStep: currentCheckoutStep \}/);
  assert.match(source, /history\.pushState\(\{ jluxeCheckoutStep: step \}/);
  assert.match(source, /window\.addEventListener\("popstate"/);
  assert.doesNotMatch(source, /checkoutHistoryBackTarget|window\.history\.back\(/);
  assert.doesNotMatch(source, /postcodeMirrorActive|data-jluxe-postcode-mirror/);
  assert.doesNotMatch(checkoutTemplate, /data-jluxe-postcode-mirror|data-jluxe-postcode-summary/);
  assert.match(source, /data-jluxe-postcode-error/);
  assert.match(source, /window\.jQuery\(document\.body\)\.trigger\("update_checkout"\)/);
  assert.match(source, /data-jluxe-step-qty/);
  const checkoutStyles = fs.readFileSync(new URL("../src/styles/route-cart-checkout.css", import.meta.url), "utf8");
  assert.match(checkoutStyles, /\.jluxe-checkout-step-actions\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);[^}]*gap:\s*0\.625rem;/s);
  assert.doesNotMatch(checkoutStyles, /#jluxe-payment-submit \.jluxe-checkout-place-order-slot \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\)/);
  for (const state of ["done", "active", "pending", "error"]) {
    assert.match(checkoutStyles, new RegExp('data-jluxe-step-state="' + state + '"[^}]*\\.jluxe-checkout-step__circle'));
    assert.match(checkoutStyles, new RegExp('data-jluxe-step-state="' + state + '"[^}]*\\.jluxe-checkout-step__label'));
  }
});


function bootPendingCheckout(initialStep = "cart", initialPostcode = "") {
  const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-checkout">
    <nav class="jluxe-checkout-stepper"><ol>${["cart", "address", "shipping", "payment"].map((step) => `<li data-jluxe-step="${step}"><button type="button" data-jluxe-step-back="${step}">${step}</button></li>`).join("")}</ol></nav>
    <form class="checkout" name="checkout"><div data-jluxe-checkout-root data-jluxe-initial-step="${initialStep}">
      <section data-jluxe-step-panel="cart"><h1 class="jluxe-checkout-step-title">سبد خرید</h1><div data-jluxe-checkout-cart-stage>
        <article data-jluxe-step-cart-item data-jluxe-cart-item-key="line-1">
          <button type="button" data-jluxe-step-qty="minus" data-jluxe-cart-qty="1" data-jluxe-cart-item-key="line-1">−</button>
          <span data-jluxe-step-qty-value>۱</span>
          <button type="button" data-jluxe-step-qty="plus" data-jluxe-cart-qty="1" data-jluxe-cart-item-key="line-1" data-jluxe-cart-max-qty="5">+</button>
        </article>
      </div><input data-jluxe-step-coupon><button type="button" data-jluxe-step-apply-coupon>اعمال کد</button></section>
      <section data-jluxe-step-panel="address" hidden><h1 class="jluxe-checkout-step-title">آدرس</h1></section>
      <section data-jluxe-step-panel="shipping" hidden><h1 class="jluxe-checkout-step-title">ارسال</h1><div id="jluxe-shipping-section"><input class="shipping_method" type="radio" name="shipping_method[0]" value="post:1" data-jluxe-shipping-kind="post" checked><label>پست پیشتاز</label></div></section>
      <section data-jluxe-step-panel="payment" hidden><h1 class="jluxe-checkout-step-title">پرداخت</h1><div id="payment"><input class="payment_method" type="radio" name="payment_method" value="cod"></div></section>
      <input id="billing_postcode" name="billing_postcode" value="${initialPostcode}">
      <aside><div id="order_review"><div data-jluxe-order-total-value>۱۰۰ تومان</div></div><div data-jluxe-mobile-step-total><strong data-jluxe-step-total></strong></div>
        <div data-jluxe-step-actions="cart"><button type="button" data-jluxe-step-next="address">ادامه</button></div>
        <div data-jluxe-step-actions="address" hidden><button type="button" data-jluxe-step-next="shipping">ادامه</button><button type="button" data-jluxe-step-back-to="cart">بازگشت</button></div>
        <div data-jluxe-step-actions="shipping" hidden><button type="button" data-jluxe-step-next="payment">ادامه</button><button type="button" data-jluxe-step-back-to="address">بازگشت</button></div>
        <div id="jluxe-payment-submit" data-jluxe-step-actions="payment" hidden><button type="button" data-jluxe-checkout-back data-jluxe-step-back-to="shipping">بازگشت</button><button id="place_order" type="submit">پرداخت</button></div>
        <button type="button" data-jluxe-step-go="cart">رفتن به سبد</button>
      </aside>
    </div></form>
  </body></html>`, { url: `https://shop.test/checkout/?step=${initialStep}`, runScripts: "outside-only", pretendToBeVisual: true });
  const { window } = dom;
  window.jQuery = jqueryFactory(window);
  window.jQuery.expr.pseudos.visible = (el) => { for (let node = el; node && node.nodeType === 1; node = node.parentElement) if (node.hidden || node.style.display === "none") return false; return true; };
  window.JLuxeThemeSettings = { cartCheckout: { copy: {} }, cart: { ajaxUrl: "/wp-admin/admin-ajax.php", nonce: "test" } };
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.eval(checkoutScript);
  const panel = (step) => window.document.querySelector(`[data-jluxe-step-panel="${step}"]`);
  return { dom, window, panel };
}

test("an invalid postcode at final submit returns the customer to the address step", (t) => {
  const { window, panel } = bootPendingCheckout("payment", "12345");
  t.after(() => window.close());
  const form = window.document.querySelector("form.checkout");
  const event = new window.Event("submit", { bubbles: true, cancelable: true });
  form.dispatchEvent(event);
  assert.equal(event.defaultPrevented, true, "invalid entered postcode blocks final submission");
  assert.equal(panel("address").hidden, false, "the address panel is exposed for correction");
  assert.equal(panel("shipping").hidden, true, "postcode validation does not route back to shipping");
  assert.equal(panel("payment").hidden, true, "payment panel is hidden while the address is corrected");
  assert.match(window.document.querySelector("[data-jluxe-required-error]").textContent, /۱۰ رقم/);
});

test("the first next click is queued through update_order_review and advances automatically when AJAX completes", (t) => {
  const { dom, window, panel } = bootPendingCheckout("cart");
  t.after(() => window.close());
  const request = { url: "https://shop.test/?wc-ajax=update_order_review" };
  window.jQuery(window.document).trigger("ajaxSend", [{}, request]);
  const next = window.document.querySelector('[data-jluxe-step-actions="cart"] [data-jluxe-step-next]');
  next.click();
  assert.equal(panel("address").hidden, true, "the step does not advance while totals are updating");
  assert.equal(next.getAttribute("aria-busy"), "true", "the first click gets immediate loading feedback");
  assert.equal(next.classList.contains("is-loading"), true);
  window.jQuery(window.document.body).trigger("updated_checkout");
  assert.equal(panel("address").hidden, true, "updated_checkout does not race an unfinished update_order_review request");
  window.jQuery(window.document).trigger("ajaxComplete", [{}, request]);
  assert.equal(panel("address").hidden, false, "the saved first click advances after the request completes");
  assert.equal(next.hasAttribute("aria-busy"), false);
  assert.equal(next.classList.contains("is-loading"), false);
});

test("a queued first next click waits for both cart quantity AJAX and update_order_review", async (t) => {
  const { window, panel } = bootPendingCheckout("cart");
  t.after(() => window.close());
  let resolveQuantity;
  window.jluxeCartPost = () => new Promise((resolve) => { resolveQuantity = resolve; });
  const delay = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
  window.document.querySelector('[data-jluxe-step-qty="minus"]').click();
  const next = window.document.querySelector('[data-jluxe-step-actions="cart"] [data-jluxe-step-next]');
  next.click();
  assert.equal(panel("address").hidden, true);
  assert.equal(next.getAttribute("aria-busy"), "true");
  await delay(170);
  assert.equal(typeof resolveQuantity, "function", "the checkout cart quantity request is in flight");
  const orderReviewRequest = { url: "https://shop.test/?wc-ajax=update_order_review" };
  window.jQuery(window.document).trigger("ajaxSend", [{}, orderReviewRequest]);
  resolveQuantity({
    success: true,
    data: {
      items: [{ key: "line-1", qty: 0 }],
      checkoutCartHtml: '<div data-jluxe-checkout-cart-stage><article data-jluxe-step-cart-item data-jluxe-cart-item-key="line-1"><button data-jluxe-step-qty="minus" data-jluxe-cart-qty="1" data-jluxe-cart-item-key="line-1">−</button></article></div>',
    },
  });
  await delay(0);
  await Promise.resolve();
  window.jQuery(window.document.body).trigger("updated_checkout");
  assert.equal(panel("address").hidden, true, "the click stays queued until the review refresh also ends");
  window.jQuery(window.document).trigger("ajaxComplete", [{}, orderReviewRequest]);
  assert.equal(panel("address").hidden, false, "the saved click runs once both asynchronous operations are idle");
  assert.equal(next.hasAttribute("aria-busy"), false);
});

test("back or step navigation cancels a queued next click", (t) => {
  const { window, panel } = bootPendingCheckout("address");
  t.after(() => window.close());
  const request = { url: "https://shop.test/?wc-ajax=update_order_review" };
  window.jQuery(window.document).trigger("ajaxSend", [{}, request]);
  const next = window.document.querySelector('[data-jluxe-step-actions="address"] [data-jluxe-step-next]');
  next.click();
  assert.equal(next.getAttribute("aria-busy"), "true");
  window.document.querySelector("[data-jluxe-step-go='cart']").click();
  assert.equal(panel("cart").hidden, false, "the explicit step navigation wins over the queued next intent");
  window.jQuery(window.document).trigger("ajaxComplete", [{}, request]);
  assert.equal(panel("cart").hidden, false, "completion does not replay the canceled next click");
  assert.equal(panel("shipping").hidden, true);
  assert.equal(next.hasAttribute("aria-busy"), false);
});

test("the quick-login prompt is limited to eligible guests and sits at the top of the address stage", () => {
  const addressPanel = checkoutTemplate.match(/data-jluxe-step-panel="address"[\s\S]*?<\/section>/)?.[0] || "";
  const loginUrl = checkoutLoginPhp.match(/function jluxe_checkout_quick_login_url\(\): string \{[\s\S]*?\n\}/)?.[0] || "";
  assert.match(addressPanel, /jluxe_checkout_quick_login_url\(\)[\s\S]*?data-jluxe-checkout-quick-login[\s\S]*?woocommerce_checkout_billing/);
  assert.match(loginUrl, /is_user_logged_in\(\).*?return ''/s);
  assert.match(loginUrl, /is_checkout\(\)/);
  assert.match(loginUrl, /is_order_received_page\(\)/);
  assert.match(loginUrl, /is_wc_endpoint_url\( 'order-pay' \)/);
  assert.match(loginUrl, /WC\(\)->cart->is_empty\(\)/);
  assert.match(loginUrl, /is_registration_required\(\).*?jluxe_otp_available\(\)/s);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.jluxe-checkout-quick-login/);
});

test("four-stage checkout switches panels synchronously, updates the URL and honors browser Back without a reload", async (t) => {
  const stepButton = (name) => `<li data-jluxe-step="${name}" data-jluxe-step-state="pending"><button type="button" data-jluxe-step-back="${name}" disabled aria-disabled="true">${name}</button><span>${name}</span></li>`;
  const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-checkout">
    <nav class="jluxe-checkout-stepper"><ol>${["cart", "address", "shipping", "payment"].map(stepButton).join("")}</ol></nav>
    <form class="checkout" name="checkout"><div data-jluxe-checkout-root data-jluxe-initial-step="cart">
      <section data-jluxe-step-panel="cart"><h1 class="jluxe-checkout-step-title">سبد خرید</h1><article data-jluxe-step-cart-item></article><input data-jluxe-step-coupon><button type="button" data-jluxe-step-apply-coupon>اعمال کد</button></section>
      <section data-jluxe-step-panel="address" hidden><h1 class="jluxe-checkout-step-title">اطلاعات و آدرس</h1></section>
      <section data-jluxe-step-panel="shipping" hidden><h1 class="jluxe-checkout-step-title">روش ارسال</h1><div id="jluxe-shipping-section"><input id="saved-package-rate" class="shipping_method" type="radio" name="shipping_method[0]" value="flat_rate:1" checked><label>پست پیشتاز</label><input id="alternate-package-rate" class="shipping_method" type="radio" name="shipping_method[0]" value="tipax:2"><label>تیپاکس</label><input id="new-package-rate" class="shipping_method" type="radio" name="shipping_method[1]" value="flat_rate:3"><label>پست بستهٔ دوم</label><p data-jluxe-shipping-error hidden>روش ارسال را انتخاب کنید</p></div></section><input id="billing_postcode" name="billing_postcode" value="">
      <section data-jluxe-step-panel="payment" hidden><h1 class="jluxe-checkout-step-title">نحوه پرداخت</h1><div id="payment"><input class="payment_method" type="radio" name="payment_method" value="cod"><p data-jluxe-payment-error hidden></p></div></section>
      <aside><div id="order_review"><div data-jluxe-order-total-value>۱۰۰ تومان</div></div><div data-jluxe-mobile-step-total><strong data-jluxe-step-total></strong></div>
        <div data-jluxe-step-actions="cart"><button type="button" data-jluxe-step-next="address">ادامه</button></div>
        <div data-jluxe-step-actions="address" hidden><button type="button" data-jluxe-step-next="shipping">ادامه</button><button type="button" data-jluxe-step-back-to="cart">بازگشت</button></div>
        <div data-jluxe-step-actions="shipping" hidden><button type="button" data-jluxe-step-next="payment">ادامه</button><button type="button" data-jluxe-step-back-to="address">بازگشت</button></div>
        <div id="jluxe-payment-submit" data-jluxe-step-actions="payment" hidden><button type="button" data-jluxe-checkout-back data-jluxe-step-back-to="shipping">بازگشت</button><button id="place_order" type="submit">پرداخت</button></div>
      </aside>
    </div></form>
  </body></html>`, { url: "https://shop.test/checkout/?step=cart", runScripts: "outside-only", pretendToBeVisual: true });
  const { window } = dom;
  t.after(() => window.close());
  window.jQuery = jqueryFactory(window);
  window.jQuery.expr.pseudos.visible = (el) => { for (let node = el; node && node.nodeType === 1; node = node.parentElement) if (node.hidden || node.style.display === "none") return false; return true; };
  window.JLuxeThemeSettings = { cartCheckout: { copy: {} }, cart: { ajaxUrl: "/wp-admin/admin-ajax.php", nonce: "test" } };
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  let historyBackCalls = 0;
  window.history.back = () => { historyBackCalls += 1; };
  window.eval(checkoutScript);
  const { document } = window;
  const panel = (id) => document.querySelector(`[data-jluxe-step-panel="${id}"]`);
  assert.equal(panel("cart").hidden, false);
  assert.equal(panel("address").hidden, true);
  const paymentSubmit = document.getElementById("jluxe-payment-submit");
  assert.equal(paymentSubmit.hidden, true);
  window.jQuery(document.body).trigger("updated_checkout");
  assert.equal(paymentSubmit.hidden, true, "updated_checkout does not expose payment actions during cart stage");
  document.querySelector('[data-jluxe-step-next="address"]').click();
  assert.equal(panel("address").hidden, false);
  assert.equal(panel("cart").hidden, true);
  assert.equal(new URL(window.location.href).searchParams.get("step"), "address");
  window.jQuery(document.body).trigger("updated_checkout");
  assert.equal(paymentSubmit.hidden, true, "updated_checkout keeps payment actions hidden during address stage");
  document.querySelector('[data-jluxe-step-next="shipping"]').click();
  assert.equal(panel("shipping").hidden, false);
  assert.equal(document.getElementById("saved-package-rate").checked, true, "a valid WooCommerce rate already selected for package one is preserved");
  assert.equal(document.getElementById("new-package-rate").checked, true, "a package with no valid selected rate defaults to its first available rate");
  window.jQuery(document.body).trigger("updated_checkout");
  assert.equal(paymentSubmit.hidden, true, "updated_checkout keeps payment actions hidden during shipping stage");
  const postcode = document.getElementById("billing_postcode");
  postcode.value = "";
  document.querySelector('[data-jluxe-step-next="payment"]').click();
  assert.equal(panel("payment").hidden, false, "an empty optional postcode never blocks shipping advancement");
  assert.equal(document.querySelector("[data-jluxe-postcode-mirror]"), null, "shipping does not create a second postcode control");
  window.jQuery(document.body).trigger("updated_checkout");
  assert.equal(paymentSubmit.hidden, false, "payment actions become visible only at the payment stage after updated_checkout");
  document.querySelector("#jluxe-payment-submit [data-jluxe-checkout-back]").click();
  assert.equal(panel("shipping").hidden, false, "the payment back control returns to shipping instantly");
  assert.equal(historyBackCalls, 0, "stepper/back controls never call history.back");
  assert.equal(window.location.pathname, "/checkout/", "step changes do not navigate/reload the document");
  window.history.replaceState({ jluxeCheckoutStep: "address" }, "", "/checkout/?step=address");
  window.dispatchEvent(new window.PopStateEvent("popstate", { state: { jluxeCheckoutStep: "address" } }));
  assert.equal(panel("address").hidden, false, "popstate returns to the previous checkout stage");
});

test("the historical province-keyed selector populates cities and clears stale choices on a Select2 province change", (t) => {
  const { window, state, city, cityChanges } = bootCity({ state: "THR", initialCity: "تهران" });
  t.after(() => window.close());

  assert.equal(city.value, "تهران", "an already-saved city that exists in the selected province remains selected");
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "تهران", "ری", "اسلامشهر"]);
  assert.equal(city.options[0].textContent, "انتخاب شهر");

  state.value = "KHZ";
  window.jQuery(state).trigger("change");
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "اهواز", "آبادان"]);
  assert.equal(city.value, "", "changing province clears a city that is not valid for the new province");
  assert.equal(city.options[0].textContent, "انتخاب شهر");
  assert.equal(cityChanges(), 1, "the city select emits a real change event for WooCommerce listeners");

  state.value = "UNKNOWN";
  window.jQuery(state).trigger("change");
  assert.deepEqual(Array.from(city.options, (option) => option.value), [""]);
  assert.equal(city.options[0].textContent, "فهرست شهرستان‌های این استان در دسترس نیست");
  assert.equal(city.value, "");
});

test("province changes rebuild the local city list immediately; silent autofill is not treated as user selection", (t) => {
  const { window, state, city, cityChanges } = bootCity({ state: "THR" });
  t.after(() => window.close());

  state.value = "KHZ";
  state.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "اهواز", "آبادان"]);
  assert.equal(city.value, "", "changing province clears the old city and requires an explicit city choice");
  assert.equal(city.options[0].textContent, "انتخاب شهر");
  assert.equal(cityChanges(), 1, "the province selection rebuilds and notifies in the same turn");
});

test("city-field markup keeps browser-autofill support without rendering provider error or retry boxes", () => {
  const checkoutFields = fs.readFileSync(new URL("../inc/woocommerce/checkout-fields.php", import.meta.url), "utf8");
  const routeStyles = fs.readFileSync(new URL("../src/styles/route-cart-checkout.css", import.meta.url), "utf8");
  assert.match(checkoutFields, /jluxe-checkout-city-field/);
  assert.match(checkoutFields, /data-jluxe-city-field/);
  assert.doesNotMatch(routeStyles, /jluxe-city-loading__(?:status|spinner|retry)|jluxe-city-loading-error|jluxe-city-loading-spin/);
  assert.doesNotMatch(cityScript, /jluxe-city-loading__(?:status|spinner|retry)|jluxe-city-loading-error|بارگذاری شهرها ناموفق بود|تلاش دوباره/);
  assert.match(routeStyles, /body\.woocommerce-checkout select:-webkit-autofill(?::not\([^)]*\))?\s*\{[^}]*animation-name:\s*jluxe-checkout-autofill-detect/);
  assert.match(routeStyles, /body\.woocommerce-checkout select:autofill\s*\{/);
  const compiledDir = new URL("../assets/compiled/assets/", import.meta.url);
  const compiledRouteStylesFile = fs.readdirSync(compiledDir).find((name) => /^route-cart-checkout-.*\.css$/.test(name));
  assert.ok(compiledRouteStylesFile, "the compiled route stylesheet is present");
  const compiledRouteStyles = fs.readFileSync(new URL(compiledRouteStylesFile, compiledDir), "utf8");
  assert.match(compiledRouteStyles, /select:-webkit-autofill/, "the production CSS build retains the legacy Safari autofill selector");
  assert.match(cityScript, /animationstart/);
});

test("select2:select synchronously installs and enables local cities in the same event tick", (t) => {
  const { window, state, city } = bootCity({ state: "", checkout: true });
  t.after(() => window.close());
  let citySelectWooRefreshes = 0;
  window.jQuery(city).on("change.select2", () => { citySelectWooRefreshes += 1; });
  state.dispatchEvent(new window.Event("pointerdown", { bubbles: true }));
  state.value = "THR";
  state.dispatchEvent(new window.Event("change", { bubbles: true }));
  window.jQuery(state).trigger("select2:select");
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "تهران", "ری", "اسلامشهر"]);
  assert.equal(city.disabled, false, "the field is enabled before select2:select returns to the province dropdown");
  assert.ok(citySelectWooRefreshes > 0, "the city SelectWoo selection view is refreshed in the same tick");
});

test("province/city changes reach shipping extensions immediately while typed address refreshes remain coalesced", async (t) => {
  const dom = new JSDOM(
    '<!doctype html><html><body class="woocommerce-checkout"><form class="checkout">' +
      '<select id="billing_state" name="billing_state"><option value="">استان</option><option value="THR">تهران</option><option value="KHZ">خوزستان</option></select>' +
      '<select id="billing_city" name="billing_city"><option value="">شهر</option></select><input id="billing_address_1" name="billing_address_1">' +
      '</form></body></html>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  window.JLuxeThemeSettings = { iranCities: cityMap, cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  window.eval(cityScript);
  window.eval(checkoutLoginScript);
  if (document.readyState === "loading") {
    document.dispatchEvent(new window.Event("DOMContentLoaded"));
  }

  const state = document.getElementById("billing_state");
  const city = document.getElementById("billing_city");
  assert.equal(city.disabled, true, "customers cannot open the city selector before choosing a province");
  const checkoutRefreshFields = [];
  let selectWooRefreshes = 0;
  window.jQuery(city).on("change.select2", () => { selectWooRefreshes += 1; });
  document.body.addEventListener("change", (event) => checkoutRefreshFields.push([event.target.name, event.target.value]));
  state.dispatchEvent(new window.Event("pointerdown", { bubbles: true }));
  state.value = "THR";
  state.dispatchEvent(new window.Event("change", { bubbles: true }));

  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "تهران", "ری", "اسلامشهر"]);
  assert.equal(city.disabled, false, "the city selector becomes clickable only after the province-specific options are ready");
  assert.equal(selectWooRefreshes, 1, "SelectWoo is refreshed immediately after the options are rebuilt, before the customer can open the city list");
  city.value = "تهران";
  city.dispatchEvent(new window.Event("change", { bubbles: true }));
  const address = document.getElementById("billing_address_1");
  address.value = "خیابان تازه";
  address.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.deepEqual(checkoutRefreshFields, [["billing_state", "THR"], ["billing_city", "تهران"]], "province and city select changes bubble immediately to body-level shipping integrations");
  await new Promise((resolve) => window.setTimeout(resolve, 300));
  assert.deepEqual(checkoutRefreshFields, [["billing_state", "THR"], ["billing_city", "تهران"]], "typed address changes are coalesced locally and never reach the order-review handler");
});

test("R305 the province list is rechecked if public city settings become available just after initialization", async (t) => {
  const { window, city } = bootCity({ state: "THR", map: {} });
  t.after(() => window.close());

  window.JLuxeThemeSettings.iranCities = cityMap;
  const state = window.document.getElementById("billing_state");
  state.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "تهران", "ری", "اسلامشهر"]);
});

test("checkout rejects silently autofilled province values but loads cities after the customer selects a province", async (t) => {
  const dom = new JSDOM(
    `<!doctype html><html><body class="woocommerce-checkout">
      <form class="checkout woocommerce-checkout">
        <input name="billing_first_name" value="">
        <input name="billing_last_name" value="">
        <input name="billing_phone" value="">
        <input name="billing_address_1" value="">
        <p class="form-row" id="billing_state_field">
          <select id="billing_state" name="billing_state" autocomplete="address-level1">
            <option value="">انتخاب استان</option><option value="THR" selected>تهران</option><option value="KHZ">خوزستان</option>
          </select>
        </p>
        <p class="form-row" id="billing_city_field">
          <select id="billing_city" name="billing_city" autocomplete="address-level2">
            <option value="">انتخاب شهر</option><option value="تهران" selected>تهران</option>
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
  const pastedAddress = window.document.querySelector('[name="billing_address_1"]');
  assert.equal(state.value, "", "a province silently filled on page load is cleared until the customer chooses it");
  assert.equal(city.value, "", "the city list is not loaded from a clipboard/autofill province");
  assert.equal(city.disabled, true);
  assert.equal(state.getAttribute("autocomplete"), "new-password");
  assert.equal(city.getAttribute("autocomplete"), "new-password");

  const stateRefreshes = [];
  const cityRefreshes = [];
  const transportChanges = [];
  window.jQuery(state).on("change.select2", () => stateRefreshes.push(state.value));
  window.jQuery(city).on("change.select2", () => cityRefreshes.push(city.value));
  window.document.body.addEventListener("change", (event) => transportChanges.push([event.target.name, event.target.value]));

  state.value = "KHZ"; // browser/keyboard clipboard silently fills the native select
  pastedAddress.value = "خیابان ذخیره‌شده از کلیپ‌بورد";
  pastedAddress.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(state.value, "", "autofilled province is cleared instead of triggering the city loader");
  assert.deepEqual(Array.from(city.options, (option) => option.value), [""], "silent province autofill leaves the city placeholder only");
  assert.equal(city.disabled, true, "the city stays disabled until manual province selection");
  assert.ok(stateRefreshes.length > 0, "the state SelectWoo display is refreshed after rejecting autofill");
  assert.ok(!transportChanges.some(([name]) => name === "billing_state"), "the unchosen province is never announced to checkout extensions");

  window.jQuery(state).trigger("select2:opening");
  state.value = "KHZ";
  state.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(state.value, "", "merely opening SelectWoo does not authorize an autofilled province");
  assert.equal(city.disabled, true);
  state.value = "KHZ";
  window.jQuery(state).trigger("select2:select");
  assert.equal(state.value, "", "a synthetic SelectWoo selection event cannot authorize an autofilled province");
  assert.equal(city.disabled, true);

  const lastName = window.document.querySelector('[name="billing_last_name"]');
  lastName.dispatchEvent(new window.Event("input", { bubbles: true }));
  state.value = "KHZ"; // mobile autofill can populate the select after the text-field event
  await new Promise((resolve) => window.setTimeout(resolve, 80));
  assert.equal(state.value, "", "the delayed post-input check removes a silent province fill");
  assert.equal(city.disabled, true);

  const phone = window.document.querySelector('[name="billing_phone"]');
  phone.dispatchEvent(new window.Event("paste", { bubbles: true, cancelable: true }));
  state.value = "THR";
  await new Promise((resolve) => window.setTimeout(resolve, 270));
  assert.equal(state.value, "", "the post-paste checks remove a province filled by mobile clipboard/autofill");
  assert.deepEqual(Array.from(city.options, (option) => option.value), [""]);
  assert.equal(city.disabled, true);

  state.dispatchEvent(new window.Event("pointerdown", { bubbles: true }));
  state.value = "KHZ";
  state.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "اهواز", "آبادان"], "manually choosing province builds its city list immediately");
  assert.equal(city.value, "", "the customer must choose a city after the province loads");
  assert.ok(cityRefreshes.length > 0, "the city SelectWoo display refreshes for the manual selection");
  assert.ok(transportChanges.some(([name, value]) => name === "billing_state" && value === "KHZ"), "the manual province choice reaches body-level shipping extensions");

  state.dispatchEvent(new window.Event("pointerdown", { bubbles: true }));
  state.value = "THR";
  state.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "تهران", "ری", "اسلامشهر"], "a second direct province choice refreshes the dependent city list");
  city.value = "ری";
  const cityAutofillAnimation = new window.Event("animationstart", { bubbles: true });
  Object.defineProperty(cityAutofillAnimation, "animationName", { value: "jluxe-checkout-autofill-detect" });
  city.dispatchEvent(cityAutofillAnimation);
  assert.ok(transportChanges.some(([name, value]) => name === "billing_city" && value === "ری"), "a city-only autofill is SelectWoo-synced and announced to checkout listeners");

  const cachedPageShow = new window.Event("pageshow");
  Object.defineProperty(cachedPageShow, "persisted", { value: true });
  window.dispatchEvent(cachedPageShow);
  assert.equal(state.value, "THR", "BFCache restoration preserves the latest current valid province");
});

test("numeric provider fallback stays selectable without any retry or error UI", (t) => {
  const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-checkout"><form class="checkout">
    <p class="form-row"><select id="billing_state" name="billing_state"><option value="">استان</option><option value="2409">گلستان</option></select></p>
    <p class="form-row" id="billing_city_field"><select id="billing_city" name="billing_city"><option value="0">انتخاب شهر</option></select></p>
  </form></body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only" });
  t.after(() => dom.window.close());
  const { window } = dom;
  window.JLuxeThemeSettings = { iranCities: { GLS: ["گرگان", "گنبدکاووس"] }, cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  window.eval(cityScript);
  const state = window.document.getElementById("billing_state");
  const city = window.document.getElementById("billing_city");
  let jqueryChanges = 0;
  let select2Selects = 0;
  let nativeChanges = 0;
  window.jQuery(state).on("change.provider-test", () => { jqueryChanges += 1; });
  window.jQuery(state).on("select2:select.provider-test", () => { select2Selects += 1; });
  state.addEventListener("change", () => { nativeChanges += 1; });
  state.dispatchEvent(new window.Event("pointerdown", { bubbles: true }));
  state.value = "2409";
  state.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["", "گرگان", "گنبدکاووس"]);
  assert.equal(city.disabled, false, "fallback cities remain enabled while the provider loads in the background");
  assert.ok(jqueryChanges > 0 && select2Selects > 0 && nativeChanges > 1, "the hidden native province select notifies PWS through jQuery change, select2:select, and native change");
  assert.equal(window.document.querySelector(".jluxe-city-loading__status, .jluxe-city-loading__retry"), null);
  assert.equal(window.document.getElementById("billing_city_field").classList.contains("jluxe-city-loading-error"), false);
});

test("only the theme autofill animation reconciles values, and a city animation never auto-opens SelectWoo", async (t) => {
  const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-checkout"><form class="checkout">
    <p class="form-row"><select id="billing_state" name="billing_state"><option value="">استان</option><option value="2409">گلستان</option><option value="2410">سمنان</option></select></p>
    <p class="form-row" id="billing_city_field"><select id="billing_city" name="billing_city"><option value="0">لطفا شهر را انتخاب کنید</option></select></p>
  </form></body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only" });
  const { window } = dom;
  t.after(() => window.close());
  window.JLuxeThemeSettings = { iranCities: { GLS: ["گرگان"] }, cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  const select2Actions = [];
  window.jQuery.fn.select2 = function (action) { select2Actions.push(action); return this; };
  window.eval(cityScript);
  const state = window.document.getElementById("billing_state");
  const city = window.document.getElementById("billing_city");
  const row = window.document.getElementById("billing_city_field");
  state.dispatchEvent(new window.Event("pointerdown", { bubbles: true }));
  state.value = "2409";
  state.dispatchEvent(new window.Event("change", { bubbles: true }));
  city.innerHTML = '<option value="0">در حال بارگذاری شهرها...</option>';
  await new Promise((resolve) => window.setTimeout(resolve, 0));
  let cityChanges = 0;
  city.addEventListener("change", () => { cityChanges += 1; });

  const unrelatedAnimation = new window.Event("animationstart", { bubbles: true });
  Object.defineProperty(unrelatedAnimation, "animationName", { value: "unrelated-animation" });
  city.dispatchEvent(unrelatedAnimation);
  assert.equal(cityChanges, 0, "unrelated animations do not reconcile or dispatch field changes");
  assert.equal(row.hasAttribute("data-jluxe-city-open-pending"), false, "unrelated animations are ignored");

  const cityAutofillAnimation = new window.Event("animationstart", { bubbles: true });
  Object.defineProperty(cityAutofillAnimation, "animationName", { value: "jluxe-checkout-autofill-detect" });
  city.dispatchEvent(cityAutofillAnimation);
  assert.ok(cityChanges > 0, "the named autofill animation still synchronizes the city field");
  assert.equal(row.hasAttribute("data-jluxe-city-open-pending"), false, "city autofill sync does not request a menu opening");

  city.innerHTML = '<option value="0">لطفا انتخاب کنید</option><option value="2412">گرگان</option>';
  await new Promise((resolve) => window.setTimeout(resolve, 0));
  assert.ok(!select2Actions.includes("open"), "arrival of the real city options does not open the menu from an autofill animation");
});

test("mobile clipboard input cannot populate province or city SelectWoo controls for guest or logged-in checkout", (t) => {
  const dom = new JSDOM(
    '<!doctype html><html><body><form class="checkout woocommerce-checkout">' +
      '<p class="form-row"><select id="billing_state" name="billing_state"><option value="">استان</option><option value="THR">تهران</option></select></p>' +
      '<p class="form-row"><select id="billing_city" name="billing_city"><option value="">شهر</option></select></p>' +
      '</form></body></html>',
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  window.JLuxeThemeSettings = { iranCities: cityMap, cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  window.eval(cityScript);

  const state = document.getElementById("billing_state");
  const city = document.getElementById("billing_city");
  assert.equal(state.value, "", "both guest and signed-in checkout start with no implicit province selection");
  assert.equal(city.disabled, true, "city remains unavailable until the customer selects a province normally");
  assert.equal(state.getAttribute("autocomplete"), "new-password");
  assert.equal(city.getAttribute("autocomplete"), "new-password");

  const provinceSearch = document.createElement("input");
  provinceSearch.className = "select2-search__field";
  provinceSearch.setAttribute("aria-controls", "select2-billing_state-results");
  document.body.appendChild(provinceSearch);
  const provincePaste = new window.Event("paste", { bubbles: true, cancelable: true });
  provinceSearch.dispatchEvent(provincePaste);
  assert.equal(provincePaste.defaultPrevented, true, "province search never accepts clipboard paste");
  const keyboardPaste = new window.KeyboardEvent("keydown", { key: "v", ctrlKey: true, bubbles: true, cancelable: true });
  provinceSearch.dispatchEvent(keyboardPaste);
  assert.equal(keyboardPaste.defaultPrevented, true, "keyboard paste shortcuts cannot fill the province search");
  assert.equal(state.value, "", "pasting a province name cannot commit or populate the actual state select");
  assert.equal(city.disabled, true, "a clipboard paste cannot trigger the dependent city loader prematurely");
  state.value = "THR";
  state.dispatchEvent(new window.KeyboardEvent("keydown", { key: "v", ctrlKey: true, bubbles: true, cancelable: true }));
  state.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(state.value, "", "a keyboard paste shortcut is not mistaken for a deliberate province choice");
  assert.equal(city.disabled, true, "the keyboard clipboard cannot unlock city selection");

  const citySearch = document.createElement("input");
  citySearch.className = "select2-search__field";
  citySearch.setAttribute("aria-controls", "select2-billing_city-results");
  document.body.appendChild(citySearch);
  const cityPaste = new window.InputEvent("beforeinput", { bubbles: true, cancelable: true, inputType: "insertFromPaste" });
  citySearch.dispatchEvent(cityPaste);
  assert.equal(cityPaste.defaultPrevented, false, "the dependent city search also accepts paste");

  const normalTyping = new window.InputEvent("beforeinput", { bubbles: true, cancelable: true, inputType: "insertText", data: "ت" });
  citySearch.dispatchEvent(normalTyping);
  assert.equal(normalTyping.defaultPrevented, false, "ordinary SelectWoo search typing is not mistaken for clipboard insertion");
  assert.equal(state.getAttribute("autocomplete"), "new-password");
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
  assert.equal(city.disabled, true, "the city control is not interactive until a province is selected");
  state.value = "THR";
  window.jQuery(state).trigger("change");
  assert.equal(city.options[0].textContent, "شهرستان را انتخاب کنید");
  assert.equal(city.disabled, false, "the available city choices enable the control");
  state.value = "UNKNOWN";
  window.jQuery(state).trigger("change");
  assert.equal(city.options[0].textContent, "فهرست این شهرستان‌ها آماده نیست");
  assert.equal(city.disabled, true, "an unavailable city list remains non-interactive");
});

test("numeric-ID province integrations retain their loaded city options and become selectable", (t) => {
  const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-checkout">
    <form class="checkout"><div class="jluxe-checkout-addresses__form" data-jluxe-address-form>
      <select id="billing_state" name="billing_state" data-jluxe-preserve-checkout-location>
        <option value="">استان</option><option value="2409" selected>گلستان</option>
      </select>
      <select id="billing_city" name="billing_city" data-jluxe-preserve-checkout-location disabled>
        <option value="0">لطفا شهر خود را انتخاب نمایید</option>
        <option value="2412">آزادشهر</option><option value="2424">گرگان</option>
        <option value="2426">گنبدکاووس</option>
      </select>
    </div></form>
  </body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only" });
  const { window } = dom;
  t.after(() => window.close());
  window.JLuxeThemeSettings = { iranCities: { GLS: ["گرگان", "گنبدکاووس"] }, cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  const city = window.document.getElementById("billing_city");
  let selectWooRefreshes = 0;
  window.jQuery(city).on("change.select2", () => { selectWooRefreshes += 1; });

  window.eval(cityScript);

  assert.equal(city.disabled, false, "a populated third-party city select is enabled for its selected province");
  assert.deepEqual(Array.from(city.options, (option) => option.value), ["0", "2412", "2424", "2426"], "numeric city IDs required by the integration are preserved");
  assert.equal(city.options[2].textContent, "گرگان");
  assert.ok(selectWooRefreshes > 0, "SelectWoo is told to refresh after the disabled state is corrected");
});


test("shipping-provider loading and wait options never count as city results or enter the province cache", async (t) => {
  const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-checkout"><form class="checkout">
    <p class="form-row"><select id="billing_state" name="billing_state"><option value="">استان</option><option value="2409">گلستان</option></select></p>
    <p class="form-row" id="billing_city_field"><select id="billing_city" name="billing_city"><option value="0">لطفا شهر را انتخاب کنید</option></select></p>
  </form></body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only" });
  const { window } = dom;
  t.after(() => window.close());
  window.JLuxeThemeSettings = { iranCities: { GLS: ["گرگان"] }, cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  window.jQuery.fn.select2 = function () { return this; };
  window.eval(cityScript);
  const state = window.document.getElementById("billing_state");
  const city = window.document.getElementById("billing_city");
  const row = window.document.getElementById("billing_city_field");
  state.dispatchEvent(new window.Event("pointerdown", { bubbles: true }));
  state.value = "2409";
  state.dispatchEvent(new window.Event("change", { bubbles: true }));

  city.innerHTML = '<option value="0">لطفا صبر کنید</option><option value="241">در حال دریافت شهرها...</option><option value="242">درحالبارگذاری لیست</option><option value="243">Loading...</option><option value="244">Please wait</option>';
  await new Promise((resolve) => window.setTimeout(resolve, 0));
  assert.equal(city.disabled, false, "the local fallback remains available while the provider has only temporary labels");
  assert.equal(row.querySelector(".jluxe-city-loading__status, .jluxe-city-loading__retry"), null, "no provider status or retry box is inserted under the city field");
  assert.equal(window.localStorage.getItem("jluxe-checkout-city-options:v1:2409"), null, "provider status options are never cached as cities");

  city.innerHTML = '<option value="0">لطفا شهر خود را انتخاب کنید</option><option value="2401">گرگان</option><option value="2402">گنبدکاووس</option>';
  await new Promise((resolve) => window.setTimeout(resolve, 0));
  const cached = JSON.parse(window.localStorage.getItem("jluxe-checkout-city-options:v1:2409") || "null");
  if (cached) assert.deepEqual(cached.map((item) => item.value), ["2401", "2402"], "only real provider cities enter localStorage");
  else assert.deepEqual(Array.from(city.options).map((item) => item.value), ["0", "2401", "2402"], "real city options remain available even if a cache write is deferred");
});


test("saved numeric province and city IDs are restored when the external city selector loads asynchronously", async (t) => {
  const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-checkout">
    <form class="checkout">
      <section data-jluxe-address-selector>
        <div data-jluxe-address-list><article data-jluxe-address-card>
          <input type="radio" checked data-jluxe-address-option data-jluxe-address-type="billing">
          <span data-jluxe-address-data hidden></span>
        </article></div>
        <p data-jluxe-address-selection-status hidden></p>
      </section>
      <select id="billing_state" name="billing_state"><option value="">استان</option><option value="2409">گلستان</option></select>
      <select id="billing_city" name="billing_city" disabled><option value="">انتخاب شهر</option></select>
    </form>
  </body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only" });
  const { window } = dom;
  t.after(() => window.close());
  window.JLuxeThemeSettings = { iranCities: { GLS: ["گرگان", "گنبدکاووس"] }, cartCheckout: { copy: {} } };
  window.jQuery = jqueryFactory(window);
  const data = window.document.querySelector("[data-jluxe-address-data]");
  data.textContent = JSON.stringify({ state: "2409", city: "2424", country: "IR" });
  window.eval(cityScript);
  window.eval(checkoutLoginScript);
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));

  const state = window.document.getElementById("billing_state");
  const city = window.document.getElementById("billing_city");
  assert.equal(state.value, "2409", "the selected saved province ID is applied");
  assert.equal(city.disabled, false, "the saved numeric city is retained as a valid selectable option");
  assert.equal(city.value, "2424", "the saved numeric city ID is retained while its human-readable label remains available");

  city.innerHTML = '<option value="0">انتخاب شهر</option><option value="2412">آزادشهر</option><option value="2424">گرگان</option>';
  await new Promise((resolve) => window.setTimeout(resolve, 0));

  assert.equal(city.value, "2424", "the saved numeric city ID is selected once the matching real option arrives");
  assert.equal(city.disabled, false, "the successfully restored city can be submitted by the checkout form");
  assert.equal(city.querySelector('[data-jluxe-saved-location]'), null, "the final choice is a real provider option, not a synthetic label");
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
  assert.equal(city.options[0].textContent, "انتخاب شهر", "placeholder text is not submitted as a city value");
});

test("checkout gives guidance when saved-address cards exist but none is selected", (t) => {
  const { window } = bootCheckout({ shippingChecked: true });
  t.after(() => window.close());
  const { document } = window;
  document.getElementById("customer_details").insertAdjacentHTML("afterbegin", `
    <section data-jluxe-address-selector>
      <div data-jluxe-address-list><label data-jluxe-address-card><input type="radio" data-jluxe-address-option></label></div>
      <p data-jluxe-address-selection-status hidden></p>
      <button type="button" data-jluxe-address-toggle aria-expanded="false">افزودن آدرس</button>
      <div data-jluxe-address-modal hidden><div data-jluxe-address-form hidden>
        <p class="form-row validate-required" id="billing_state_field"><label for="billing_state">استان</label><select id="billing_state" name="billing_state"><option value="">انتخاب استان</option><option value="THR">تهران</option></select></p>
        <p class="form-row validate-required" id="billing_city_field"><label for="billing_city">شهر</label><select id="billing_city" name="billing_city"><option value="">ابتدا استان را انتخاب کنید</option></select></p>
      </div></div>
    </section>
  `);

  const state = document.getElementById("billing_state");
  const city = document.getElementById("billing_city");
  const savedOption = document.querySelector("[data-jluxe-address-option]");
  const selectionStatus = document.querySelector("[data-jluxe-address-selection-status]");
  assert.equal(savedOption.checked, false, "saved-address radio starts unselected");
  assert.equal(state.value, "");
  assert.equal(city.value, "");

  document.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(document), "checkout", "checkout cannot continue with no address chosen");
  assert.equal(selectionStatus.hidden, false);
  assert.match(selectionStatus.textContent, /یک نشانی ذخیره‌شده را انتخاب کنید/);
});

test("saved addresses with a legacy city ID do not block checkout when the province city list omits that city", (t) => {
  const { window } = bootCheckout({ shippingChecked: true });
  t.after(() => window.close());
  const { document } = window;
  window.JLuxeThemeSettings.iranCities = { THR: ["ری", "اسلامشهر"] };
  document.getElementById("customer_details").insertAdjacentHTML("afterbegin", `
    <p class="form-row validate-required" id="billing_state_field"><label for="billing_state">استان</label>
      <select id="billing_state" name="billing_state"><option value="">استان</option><option value="THR">تهران</option></select>
    </p>
    <p class="form-row validate-required" id="billing_city_field"><label for="billing_city">شهر</label>
      <select id="billing_city" name="billing_city"><option value="">شهر</option></select>
    </p>
    <section data-jluxe-address-selector>
      <div data-jluxe-address-list><div data-jluxe-address-card><input type="radio" checked data-jluxe-address-option data-jluxe-address-type="billing">
        <span data-jluxe-address-data hidden>{"state":"THR","state_name":"تهران","city":"1973","city_name":"تهران","address_1":"خیابان نمونه","country":"IR"}</span>
      </div></div>
      <p data-jluxe-address-selection-status hidden></p>
      <button type="button" data-jluxe-address-toggle></button>
      <div data-jluxe-address-modal hidden><div data-jluxe-address-form hidden role="dialog" aria-modal="true">
        <button type="button" data-jluxe-address-close>بستن</button><button type="button" data-jluxe-address-save>ذخیره</button>
      </div></div>
    </section>`);

  window.eval(cityScript);
  window.eval(checkoutLoginScript);
  document.dispatchEvent(new window.Event("DOMContentLoaded"));

  const state = document.getElementById("billing_state");
  const city = document.getElementById("billing_city");
  assert.equal(state.value, "THR", "the saved province is applied to the WooCommerce checkout field");
  assert.equal(city.value, "1973", "the saved legacy city ID remains the submitted form value");
  assert.equal(city.options[city.selectedIndex].textContent, "تهران");

  document.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(document), "checkout", "a complete saved location passes checkout validation");
  assert.equal(document.querySelector("[data-jluxe-address-selection-status]").hidden, true, "checkout does not show a false province/city warning");
  assert.equal(document.querySelector("[data-jluxe-address-modal]").hidden, true, "validation does not open the address popup");
});

test("address postcode copy promotes delivery accuracy while keeping the field optional and separator-friendly", () => {
  assert.match(checkoutLoginPhp, /کد پستی ۱۰ رقمی \(برای ارسال دقیق‌تر\)/);
  assert.match(checkoutLoginPhp, /maxlength="20"[^>]*aria-describedby="jluxe-new-address-postcode-help"/);
  assert.match(checkoutLoginPhp, /وارد کردن کد پستی ۱۰ رقمی باعث ارسال سریع‌تر و تحویل دقیق‌تر بسته می‌شود؛ اگر الان در دسترس ندارید، می‌توانید این کادر را خالی بگذارید/);
  assert.match(checkoutLoginScript, /function normalizeEnteredPostcode\(field\)/);
});

test("address modal reports the missing province/city separately and focuses the matching control", (t) => {
  for (const missing of ["state", "city"]) {
    const { window } = bootCheckout({ shippingChecked: true });
    t.after(() => window.close());
    const { document } = window;
    document.getElementById("customer_details").insertAdjacentHTML("afterbegin", `
      <section data-jluxe-address-selector>
        <p data-jluxe-address-status hidden role="status"></p>
        <div data-jluxe-address-modal><form data-jluxe-address-form>
          <input data-jluxe-full-name="modal" value="سارا محمدی">
          <input data-jluxe-identity-field="first_name" value="سارا"><input data-jluxe-identity-field="last_name" value="محمدی">
          <input data-jluxe-identity-field="phone" value="09123456789">
          <p><select id="billing_state"><option value="">استان</option><option value="THR" ${missing === "city" ? "selected" : ""}>تهران</option></select><button type="button" data-jluxe-location-trigger="state">انتخاب استان</button></p>
          <p><select id="billing_city"><option value="">شهر</option></select><button type="button" data-jluxe-location-trigger="city">انتخاب شهر</button></p>
          <input data-jluxe-new-field="address_1" value="نشانی نمونه"><input data-jluxe-new-field="postcode" value="">
          <button type="button" data-jluxe-address-save>ذخیره</button>
        </form></div>
      </section>`);
    window.JLUXE_CHECKOUT_ADDRESS = {};
    window.jQuery = jqueryFactory(window);
    window.eval(checkoutLoginScript);
    document.dispatchEvent(new window.Event("DOMContentLoaded", { bubbles: true }));
    document.querySelector("[data-jluxe-address-save]").click();
    const status = document.querySelector("[data-jluxe-address-status]");
    assert.equal(status.hidden, false);
    assert.match(status.textContent, missing === "state" ? /ابتدا استان را انتخاب کنید/ : /لطفاً شهر را انتخاب کنید/);
    assert.equal(document.activeElement, document.querySelector(`[data-jluxe-location-trigger="${missing}"]`));
  }
});

test("a blank saved-address province reports the issue without opening the edit popup", (t) => {
  const { window } = bootCheckout({ shippingChecked: true });
  t.after(() => window.close());
  const { document } = window;
  document.getElementById("customer_details").insertAdjacentHTML("afterbegin", `
    <section data-jluxe-address-selector>
      <div data-jluxe-address-list><label data-jluxe-address-card><input type="radio" checked data-jluxe-address-option><button type="button" data-jluxe-address-edit>ویرایش</button></label></div>
      <p data-jluxe-address-selection-status hidden role="status"></p>
      <div data-jluxe-address-modal hidden>
        <p data-jluxe-address-status hidden role="status"></p>
        <div data-jluxe-address-form hidden>
          <p class="form-row validate-required"><label for="billing_state">استان</label><select id="billing_state" name="billing_state"><option value="">انتخاب استان</option><option value="THR">تهران</option></select></p>
          <p class="form-row validate-required"><label for="billing_city">شهر</label><select id="billing_city" name="billing_city"><option value="">انتخاب شهر</option></select></p>
        </div>
      </div>
    </section>`);
  const editButton = document.querySelector("[data-jluxe-address-edit]");
  let editClicks = 0;
  editButton.addEventListener("click", () => { editClicks += 1; });
  document.querySelector("[data-jluxe-checkout-next]").click();
  const status = document.querySelector("[data-jluxe-address-selection-status]");
  assert.equal(status.hidden, false);
  assert.match(status.textContent, /ابتدا استان را انتخاب کنید/);
  assert.equal(document.querySelector("[data-jluxe-address-modal]").hidden, true, "validation leaves the popup closed");
  assert.equal(document.querySelector("[data-jluxe-address-status]").hidden, true, "the hidden modal status is not used");
  assert.equal(editClicks, 0, "validation never simulates an edit-button click");
  assert.equal(activeStep(document), "checkout");
});

test("first address validation stays inline and does not open an address modal", (t) => {
  const { window } = bootCheckout({ shippingChecked: true });
  t.after(() => window.close());
  const { document } = window;
  document.getElementById("customer_details").insertAdjacentHTML("afterbegin", `
    <section data-jluxe-address-selector>
      <p data-jluxe-address-selection-status hidden></p>
      <button type="button" data-jluxe-address-toggle aria-expanded="false">افزودن آدرس</button>
      <div data-jluxe-address-modal hidden>
        <p data-jluxe-address-status hidden role="status"></p>
        <div data-jluxe-address-form hidden role="dialog" aria-modal="true">
          <p class="form-row validate-required"><label for="billing_state">استان</label><select id="billing_state" name="billing_state"><option value="">انتخاب استان</option><option value="THR">تهران</option></select></p>
          <p class="form-row validate-required"><label for="billing_city">شهر</label><select id="billing_city" name="billing_city"><option value="">انتخاب شهر</option></select></p>
        </div>
      </div>
    </section>`);
  const modal = document.querySelector("[data-jluxe-address-modal]");
  const modalStatus = document.querySelector("[data-jluxe-address-status]");
  let toggleClicks = 0;
  document.querySelector("[data-jluxe-address-toggle]").addEventListener("click", () => {
    toggleClicks += 1;
    modal.hidden = false;
  });

  document.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(document), "checkout", "checkout remains on shipping until the new address is complete");
  assert.equal(toggleClicks, 0, "a customer with no saved card is never sent through the add-address modal toggle");
  assert.equal(modal.hidden, true, "the address modal stays closed during first-address validation");
  const inlineStatus = document.querySelector("[data-jluxe-address-selection-status]");
  assert.equal(modalStatus.hidden, true, "the closed modal has no visible modal error");
  assert.equal(inlineStatus.hidden, true, "first-address validation does not present a modal-only status message");
});

test("after the last saved card is removed, a completed inline checkout ignores empty hidden modal identity fields", (t) => {
  const { window } = bootCheckout({ shippingChecked: true });
  t.after(() => window.close());
  const { document } = window;
  document.body.classList.add("logged-in", "jluxe-checkout-no-saved-addresses");
  document.getElementById("customer_details").insertAdjacentHTML("afterbegin", `
    <section data-jluxe-address-selector>
      <p data-jluxe-address-selection-status hidden></p>
      <div data-jluxe-inline-address-fields>
        <p class="form-row"><label for="inline-recipient">نام گیرنده</label><input id="inline-recipient" data-jluxe-full-name="checkout" value="سارا محمدی"></p>
      </div>
      <div data-jluxe-address-modal hidden><div data-jluxe-address-form hidden>
        <input data-jluxe-identity-field="first_name" data-jluxe-identity-required="1" value="">
        <input data-jluxe-identity-field="last_name" data-jluxe-identity-required="1" value="">
        <input data-jluxe-identity-field="phone" data-jluxe-identity-required="1" value="">
      </div></div>
    </section>
    <p class="form-row validate-required" id="billing_phone_field"><label for="billing_phone">موبایل</label><input id="billing_phone" name="billing_phone" value="09123456789"></p>
    <p class="form-row validate-required" id="billing_address_1_field"><label for="billing_address_1">آدرس</label><textarea id="billing_address_1" name="billing_address_1">خیابان نمونه</textarea></p>
    <p class="form-row validate-required" id="billing_state_field"><label for="billing_state">استان</label><select id="billing_state" name="billing_state"><option value="THR" selected>تهران</option></select></p>
    <p class="form-row validate-required" id="billing_city_field"><label for="billing_city">شهر</label><select id="billing_city" name="billing_city"><option value="tehran" selected>تهران</option></select></p>
  `);
  document.getElementById("terms").checked = true;
  document.querySelector("input.payment_method").checked = true;
  const attempt = dispatchSubmit(window);
  assert.equal(attempt.event.defaultPrevented, false, "valid inline identity and address fields allow submission after the final card is gone");
  assert.equal(attempt.reachedForm, true, "WooCommerce receives the completed order submit");
  assert.equal(document.querySelectorAll("[data-jluxe-required-error]").length, 0, "empty identity controls inside the hidden modal do not create checkout errors");
  assert.equal(document.querySelector('[data-jluxe-identity-field="first_name"]').getAttribute("aria-invalid"), null);
});

test("postal shipping allows an empty or legacy postcode and blocks only a non-empty invalid value", (t) => {
  for (const scenario of [
    { postcode: "", shouldBlock: false },
    { postcode: "1111111111", shouldBlock: false },
    { postcode: "1234567890", shouldBlock: false },
    { postcode: "۱۲۳۴۵۶۷۸۹۰", shouldBlock: false },
    { postcode: "۱۲۳۴۵-۶۷۸۹۰", shouldBlock: false },
    { postcode: "١٢٣٤ ٥٦٧٨٩٠", shouldBlock: false },
    { postcode: "12345", shouldBlock: true },
    { postcode: "12345", shouldBlock: true, method: "tipax" },
    { postcode: "12345", shouldBlock: true, savedCard: true },
  ]) {
    const { window } = bootCheckout({ shippingKinds: [scenario.method || "post"], shippingChecked: true });
    t.after(() => window.close());
    const { document } = window;
    document.getElementById("customer_details").insertAdjacentHTML("beforeend", `
      <label><input id="ship-to-different-address-checkbox" type="checkbox" name="ship_to_different_address" checked> ارسال به آدرس دیگر</label>
      <p class="form-row validate-optional" id="billing_postcode_field"><label for="billing_postcode">کد پستی</label><input id="billing_postcode" name="billing_postcode" value=""></p>
      <p class="form-row validate-optional" id="shipping_postcode_field"><label for="shipping_postcode">کد پستی</label><input id="shipping_postcode" name="shipping_postcode" value="${scenario.postcode}"></p>
      <section data-jluxe-address-selector><p data-jluxe-address-selection-status hidden></p>${scenario.savedCard ? '<article data-jluxe-address-card><input type="radio" data-jluxe-address-option checked></article>' : ""}</section>
    `);

    document.querySelector("[data-jluxe-checkout-next]").click();
    const status = document.querySelector("[data-jluxe-address-selection-status]");
    if (scenario.shouldBlock) {
      assert.equal(activeStep(document), "checkout", "a typed non-ten-digit postcode keeps checkout on shipping");
      assert.equal(document.getElementById("jluxe-payment-column").hidden, false, "other checkout sections remain visible during validation");
      if (scenario.savedCard) {
        assert.equal(status.hidden, false, "a selected saved card shows the postcode warning in the address status");
        assert.equal(status.textContent, "کد پستی باید ۱۰ رقم باشد.");
      } else {
        const invalidPostcode = document.getElementById("shipping_postcode");
        assert.equal(status.hidden, true, "without a selected card the warning stays beside the editable postcode");
        assert.equal(invalidPostcode.closest(".form-row").nextElementSibling.matches("[data-jluxe-required-error]"), true);
        assert.equal(document.activeElement, invalidPostcode, "the invalid postcode field receives focus for guest/inline entry");
      }
    } else {
      assert.equal(activeStep(document), "checkout", "empty, legacy, and valid codes all allow progression to payment");
      assert.equal(status.hidden, true);
      assert.equal(document.getElementById("jluxe-payment-column").hidden, false);
    }
  }
});

test("separate shipping validates its entered postcode but permits it to be empty", (t) => {
  const { window } = bootCheckout({ shippingKinds: ["post"], shippingChecked: true });
  t.after(() => window.close());
  const { document } = window;
  document.getElementById("customer_details").insertAdjacentHTML("beforeend", `
    <label><input id="ship-to-different-address-checkbox" type="checkbox" name="ship_to_different_address" checked> ارسال به آدرس دیگر</label>
    <p class="form-row validate-optional" id="billing_postcode_field"><label for="billing_postcode">کد پستی</label><input id="billing_postcode" name="billing_postcode" value="1234567890"></p>
    <p class="form-row validate-optional" id="shipping_postcode_field"><label for="shipping_postcode">کد پستی</label><input id="shipping_postcode" name="shipping_postcode" value="12345"></p>
    <section data-jluxe-address-selector><p data-jluxe-address-selection-status hidden></p></section>
  `);

  document.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(document), "checkout");
  const status = document.querySelector("[data-jluxe-address-selection-status]");
  const invalidShippingPostcode = document.getElementById("shipping_postcode");
  assert.equal(status.hidden, true, "without a selected saved card the message stays beside the shipping postcode");
  assert.equal(invalidShippingPostcode.closest(".form-row").nextElementSibling.matches("[data-jluxe-required-error]"), true);
  assert.equal(document.activeElement, invalidShippingPostcode, "focus lands on the invalid shipping postcode");
});

test("native format errors such as an invalid email are caught before entering the payment step", (t) => {
  const { window } = bootCheckout({ shippingChecked: true });
  t.after(() => window.close());
  const { document } = window;
  const emailRow = document.createElement("p");
  emailRow.className = "form-row validate-required";
  emailRow.id = "billing_email_field";
  emailRow.innerHTML = '<label for="billing_email">ایمیل</label><input id="billing_email" name="billing_email" type="email" value="not-an-email">';
  document.getElementById("customer_details").append(emailRow);

  document.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(document), "checkout");
  assert.equal(document.activeElement.id, "billing_email", "the malformed email field is focused before checkout can hide customer details");
  assert.equal(document.getElementById("billing_email").getAttribute("aria-invalid"), "true");
  assert.ok(emailRow.classList.contains("woocommerce-invalid"));

  document.getElementById("billing_email").value = "buyer@example.test";
  document.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(document), "checkout");
  assert.equal(document.getElementById("billing_email").hasAttribute("aria-invalid"), false, "correcting the value clears the stale error state");
  assert.equal(emailRow.classList.contains("woocommerce-invalid"), false);
});

test("logged-in identity validation follows WooCommerce required flags instead of forcing optional names or phone", (t) => {
  const { window } = bootCheckout({ shippingChecked: true });
  t.after(() => window.close());
  const { document } = window;
  document.getElementById("customer_details").insertAdjacentHTML("afterbegin", `
    <section data-jluxe-address-selector>
      <p data-jluxe-address-selection-status hidden></p>
      <article data-jluxe-address-card><input type="radio" data-jluxe-address-option checked></article>
      <div class="jluxe-checkout-addresses__field"><label for="identity-first">نام</label><input id="identity-first" data-jluxe-identity-field="first_name" data-jluxe-identity-required="0" value=""></div>
      <div class="jluxe-checkout-addresses__field"><label for="identity-last">نام خانوادگی</label><input id="identity-last" data-jluxe-identity-field="last_name" data-jluxe-identity-required="0" value=""></div>
      <div class="jluxe-checkout-addresses__field"><label for="identity-phone">موبایل</label><input id="identity-phone" data-jluxe-identity-field="phone" data-jluxe-identity-required="0" value=""></div>
    </section>
    <p class="form-row validate-required"><select id="billing_state" name="billing_state"><option value="THR" selected>تهران</option></select></p>
    <p class="form-row validate-required"><select id="billing_city" name="billing_city"><option value="تهران" selected>تهران</option></select></p>
  `);

  document.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(document), "checkout", "optional logged-in identity controls may remain empty");

  const required = bootCheckout({ shippingChecked: true });
  t.after(() => required.window.close());
  const requiredDocument = required.window.document;
  requiredDocument.getElementById("customer_details").insertAdjacentHTML("afterbegin", `
    <section data-jluxe-address-selector>
      <p data-jluxe-address-selection-status hidden></p>
      <article data-jluxe-address-card><input type="radio" data-jluxe-address-option checked></article>
      <div class="jluxe-checkout-addresses__field"><label for="required-first">نام</label><input id="required-first" data-jluxe-identity-field="first_name" data-jluxe-identity-required="1" value=""></div>
      <input data-jluxe-identity-field="last_name" data-jluxe-identity-required="0" value="">
      <input data-jluxe-identity-field="phone" data-jluxe-identity-required="0" value="">
    </section>
    <p class="form-row validate-required"><select id="billing_state" name="billing_state"><option value="THR" selected>تهران</option></select></p>
    <p class="form-row validate-required"><select id="billing_city" name="billing_city"><option value="تهران" selected>تهران</option></select></p>
  `);

  requiredDocument.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(requiredDocument), "checkout", "a field actually configured as required still blocks progression");
  assert.equal(requiredDocument.getElementById("required-first").getAttribute("aria-invalid"), "true");
  assert.ok(requiredDocument.querySelector("[data-jluxe-required-error]").textContent.trim(), "a configured required field still receives a visible error");
});

test("invalid Iranian mobile numbers are reported before leaving shipping for guest and saved-address checkout", (t) => {
  const guest = bootCheckout({ shippingChecked: true });
  t.after(() => guest.window.close());
  const guestDocument = guest.window.document;
  guestDocument.getElementById("customer_details").insertAdjacentHTML("beforeend", `
    <p class="form-row" id="billing_phone_field"><label for="billing_phone">موبایل</label><input id="billing_phone" name="billing_phone" type="tel" value=""></p>
  `);
  const guestPhone = guestDocument.getElementById("billing_phone");
  guestPhone.value = "0";
  guestPhone.dispatchEvent(new guest.window.Event("input", { bubbles: true }));
  assert.equal(guestDocument.querySelector("[data-jluxe-mobile-validation]").hidden, true, "a partial number does not show an early error");
  guestPhone.value = "0912";
  guestPhone.dispatchEvent(new guest.window.Event("input", { bubbles: true }));
  assert.equal(guestDocument.querySelector("[data-jluxe-mobile-validation]").hidden, true);
  guestPhone.value = "0912x";
  guestPhone.dispatchEvent(new guest.window.Event("input", { bubbles: true }));
  assert.equal(guestDocument.querySelector("[data-jluxe-mobile-validation]").hidden, false, "an invalid letter is reported immediately");
  guestPhone.value = "0912";
  guestPhone.dispatchEvent(new guest.window.Event("input", { bubbles: true }));
  assert.equal(guestDocument.querySelector("[data-jluxe-mobile-validation]").hidden, true, "editing back to incomplete digits clears an old warning");
  guestPhone.dispatchEvent(new guest.window.Event("blur", { bubbles: true }));
  assert.equal(guestDocument.querySelector("[data-jluxe-mobile-validation]").hidden, false, "blur performs full validation");
  const stalePhoneError = guestDocument.createElement("span");
  stalePhoneError.setAttribute("data-jluxe-phone-error", "");
  stalePhoneError.textContent = "شماره موبایل معتبر نیست؛ شماره را با فرمت 09120902336 یا +989120902336 وارد کنید.";
  guestPhone.closest(".form-row").appendChild(stalePhoneError);
  guestDocument.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(guestDocument), "checkout");
  assert.equal(guestPhone.getAttribute("aria-invalid"), "true");
  assert.equal(guestDocument.querySelectorAll("[data-jluxe-mobile-validation], [data-jluxe-phone-error]").length, 1, "guest phone has exactly one inline message, even if stale duplicate markup exists");
  assert.equal(guestDocument.querySelector("[data-jluxe-mobile-validation]").textContent, "تلفن معتبر نیست");

  guestPhone.value = "۰۹۱۲۳۴۵۶۷۸۹";
  guestPhone.dispatchEvent(new guest.window.Event("input", { bubbles: true }));
  assert.equal(guestPhone.value, "09123456789");
  assert.equal(guestDocument.querySelector("[data-jluxe-mobile-validation]").hidden, true);
  guestDocument.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(guestDocument), "checkout", "Persian digits in a valid Iranian mobile are accepted after correction");

  const loggedIn = bootCheckout({ shippingChecked: true });
  t.after(() => loggedIn.window.close());
  const loggedInDocument = loggedIn.window.document;
  loggedInDocument.getElementById("customer_details").insertAdjacentHTML("afterbegin", `
    <section data-jluxe-address-selector>
      <p data-jluxe-address-selection-status hidden></p>
      <article data-jluxe-address-card><input type="radio" data-jluxe-address-option checked></article>
      <div class="jluxe-checkout-addresses__field"><label for="identity-phone">موبایل</label><input id="identity-phone" data-jluxe-identity-field="phone" data-jluxe-identity-required="1" value="123"></div>
      <input data-jluxe-identity-field="first_name" data-jluxe-identity-required="1" value="نام"><input data-jluxe-identity-field="last_name" data-jluxe-identity-required="1" value="نام خانوادگی">
    </section>
  `);
  loggedInDocument.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(loggedInDocument), "checkout");
  assert.equal(loggedInDocument.querySelector("[data-jluxe-address-selection-status]").hidden, false);
  assert.match(loggedInDocument.querySelector("[data-jluxe-address-selection-status]").textContent, /تلفن معتبر نیست/);
  loggedInDocument.getElementById("identity-phone").value = "+98 912 345 6789";
  loggedInDocument.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(loggedInDocument), "checkout", "international-format Iranian mobile numbers are accepted for saved-address checkout");
});

test("one-page checkout validates city and shipping while keeping all sections visible", (t) => {
  const { window } = bootCheckout({ requiredCity: true, shippingRates: ["flat_rate:1"] });
  t.after(() => window.close());
  const { document } = window;
  const city = document.getElementById("billing_city");
  const shippingError = document.querySelector("[data-jluxe-shipping-error]");
  document.querySelector("[data-jluxe-checkout-next]").click();
  assert.ok(document.getElementById("billing_city_field").classList.contains("woocommerce-invalid-required-field"));
  assert.equal(document.activeElement, city);
  assert.equal(document.getElementById("customer_details").style.display, "");
  assert.equal(document.getElementById("jluxe-payment-column").hidden, false);
  city.value = "تهران";
  document.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(shippingError.hidden, false);
  assert.match(shippingError.textContent, /روش ارسال را انتخاب کنید/);
  const rate = document.querySelector("input.shipping_method");
  rate.click();
  assert.equal(shippingError.hidden, true);
  assert.ok(document.getElementById("jluxe-shipping-section").closest("#customer_details"));
  assert.equal(document.getElementById("jluxe-payment-column").hidden, false);
});

test("hiding the progress indicator does not alter one-page checkout", (t) => {
  const { window } = bootCheckout({ showStepper: false, shippingChecked: true });
  t.after(() => window.close());
  const { document } = window;
  assert.equal(document.querySelector(".jluxe-checkout-stepper"), null);
  assert.equal(document.getElementById("customer_details").style.display, "");
  assert.equal(document.getElementById("jluxe-shipping-section").style.display, "");
  assert.equal(document.getElementById("jluxe-payment-column").hidden, false);
  assert.ok(document.getElementById("place_order"));
});

test("a shippable cart with no available rate stays on shipping and explains the blocker; non-shippable carts can continue", (t) => {
  const { window } = bootCheckout({ shippingRates: [] });
  t.after(() => window.close());
  const { document } = window;

  document.querySelector("[data-jluxe-checkout-next]").click();
  const shippingError = document.querySelector("[data-jluxe-shipping-error]");
  assert.equal(activeStep(document), "checkout", "a rendered shipping section with no rate is unavailable shipping, not an optional choice");
  assert.equal(shippingError.hidden, false);
  assert.equal(shippingError.getAttribute("role"), "alert");
  assert.match(shippingError.textContent, /روش ارسالی در دسترس نیست/);
  assert.equal(document.getElementById("jluxe-payment-column").hidden, false, "unavailable shipping does not hide payment or other checkout sections");

  const { window: digitalWindow } = bootCheckout({ shippingSection: false, shippingRates: [] });
  t.after(() => digitalWindow.close());
  digitalWindow.document.querySelector("[data-jluxe-checkout-next]").click();
  assert.equal(activeStep(digitalWindow.document), "checkout", "a cart with no shipping section (for example digital-only) does not require a rate");
});

test("missing shipping-rate errors stay visible even when the template warning is disabled", (t) => {
  const { window } = bootCheckout({ shippingRates: [] });
  t.after(() => window.close());
  const { document } = window;
  document.querySelector("[data-jluxe-shipping-error]").remove();
  document.querySelector("[data-jluxe-checkout-next]").click();
  const error = document.querySelector("[data-jluxe-shipping-error]");
  assert.ok(error, "checkout creates an accessible fallback warning when the optional template warning is absent");
  assert.equal(error.getAttribute("role"), "alert");
  assert.match(error.textContent, /روش ارسالی در دسترس نیست/);
});

test("one-page checkout does not force focus or scroll between artificial steps", (t) => {
  const { window, scrolls } = bootCheckout({ shippingRates: ["flat_rate:1"], shippingChecked: true, paymentMethods: ["bacs"] });
  t.after(() => window.close());
  const { document } = window;
  assert.equal(document.getElementById("customer_details").style.display, "");
  assert.equal(document.getElementById("jluxe-payment-column").hidden, false);
  assert.equal(scrolls.filter((entry) => entry.target === "window").length, 0);
});

test("the first enabled gateway is preselected; zero-total orders still need no gateway", (t) => {
  const { window, $ } = bootCheckout({ shippingRates: ["flat_rate:1"], shippingChecked: true, paymentMethods: ["bacs", "stripe"] });
  t.after(() => window.close());
  const { document } = window;
  const defaultGateway = document.querySelector('input.payment_method[value="bacs"]');
  assert.equal(defaultGateway.checked, true);
  assert.equal(document.querySelector('[name="jluxe_payment_method_touched"]').value, "1");
  const alternate = document.querySelector('input.payment_method[value="stripe"]');
  alternate.click();
  document.getElementById("payment").innerHTML = '<li><input class="payment_method" type="radio" name="payment_method" value="bacs"><div class="payment_box"></div></li><li><input class="payment_method" type="radio" name="payment_method" value="stripe"><div class="payment_box"></div></li>';
  $(document.body).trigger("updated_checkout");
  assert.equal(document.querySelector('input.payment_method[value="stripe"]').checked, true, "the shopper's choice is restored after a gateway fragment refresh");
  assert.equal(document.querySelector('[name="jluxe_payment_method_touched"]').value, "1");
  const { window: zeroTotalWindow } = bootCheckout({ shippingSection: false, shippingRates: [], paymentMethods: [] });
  t.after(() => zeroTotalWindow.close());
  zeroTotalWindow.document.querySelector("[data-jluxe-checkout-next]").click();
  zeroTotalWindow.document.getElementById("terms").checked = true;
  const allowed = dispatchSubmit(zeroTotalWindow);
  assert.equal(allowed.event.defaultPrevented, false, "a zero-total order may proceed without a payment gateway");
});

test("WooCommerce order-review fragments return the out-of-tree payment submit controls", () => {
  const php = fs.readFileSync(new URL("../inc/woocommerce/checkout-fields.php", import.meta.url), "utf8");
  assert.match(php, /add_filter\( 'woocommerce_update_order_review_fragments', 'jluxe_payment_submit_order_review_fragment', 20 \)/);
  assert.match(php, /\$fragments\['#jluxe-payment-submit'\]/);
  assert.match(php, /jluxe_render_payment_submit\(\)/);
  assert.match(php, /name="jluxe_payment_method_touched" value="0"/);
  assert.match(php, /woocommerce-terms-and-conditions-wrapper|wc_get_template\( 'checkout\/terms.php' \)/);
});

test("unchecked terms stop the payment submit and focus a visible Persian error", (t) => {
  const { window } = bootCheckout({ shippingRates: ["flat_rate:1"], shippingChecked: true, paymentMethods: ["bacs"] });
  t.after(() => window.close());
  const { document } = window;
  document.querySelector("[data-jluxe-checkout-next]").click();
  const terms = document.getElementById("terms");
  terms.checked = false;
  const submitted = dispatchSubmit(window);
  const error = document.querySelector("[data-jluxe-terms-error]");
  assert.equal(submitted.event.defaultPrevented, true);
  assert.equal(submitted.reachedForm, false);
  assert.match(error.textContent, /پذیرش شرایط و قوانین الزامی است/);
  assert.equal(document.activeElement, terms);
});

test("blank payment copy still identifies unavailable gateways before submission", (t) => {
  const { window } = bootCheckout({ shippingRates: ["flat_rate:1"], shippingChecked: true, paymentMethods: [], unavailablePaymentMethods: true });
  t.after(() => window.close());
  const { document } = window;
  window.JLuxeThemeSettings.cartCheckout.copy.checkout_payment_error = "";
  const unavailable = dispatchSubmit(window);
  assert.equal(unavailable.event.defaultPrevented, true);
  const error = document.querySelector("[data-jluxe-payment-error]");
  assert.ok(error);
  assert.match(error.textContent, /روش پرداخت/);
  assert.equal(error.hidden, false);
});

test("WooCommerce checkout notices are not removed or replaced by the restored step flow", (t) => {
  const { window, $ } = bootCheckout({ shippingRates: ["flat_rate:1"], shippingChecked: true, paymentMethods: ["bacs"] });
  t.after(() => window.close());
  const { document } = window;
  document.querySelector("[data-jluxe-checkout-next]").click();
  document.querySelector("input.payment_method").checked = true;

  const form = document.querySelector("form.checkout");
  form.insertAdjacentHTML(
    "afterbegin",
    '<div class="woocommerce-NoticeGroup woocommerce-NoticeGroup-checkout"><ul class="woocommerce-error"><li>billing_city is a required field</li></ul></div>',
  );
  $(document.body).trigger("checkout_error");
  assert.match(form.querySelector(".woocommerce-NoticeGroup-checkout .woocommerce-error").textContent, /billing_city is a required field/);
  assert.equal(form.querySelector(".woocommerce-NoticeGroup-checkout").hidden, false);
  assert.equal(form.querySelector('[name="woocommerce-process-checkout-nonce"]').value, "test-nonce");
  assert.ok(form.querySelector('[name="woocommerce_checkout_place_order"]'));
});

test("1.7.355 the order-pay form is left untouched by the two-step checkout script", (t) => {
  // WooCommerce's default form-pay.php renders <form id="pay_for_order"
  // class="checkout woocommerce-checkout"> with #order_review and #payment.
  // The classic step script must not inject step buttons or hide #payment
  // there (returning from the gateway / retrying payment).
  const dom = new JSDOM(
    `<!doctype html><html><body>
      <form id="pay_for_order" class="checkout woocommerce-checkout">
        <div id="order_review">
          <div id="payment">
            <input class="payment_method" type="radio" name="payment_method" value="bacs">
            <p data-jluxe-payment-error hidden>روش پرداخت را انتخاب کنید.</p>
          </div>
        </div>
        <button id="place_order" type="submit">پرداخت</button>
      </form>
    </body></html>`,
    { url: "https://shop.test/checkout/order-pay/123/", runScripts: "outside-only", pretendToBeVisual: true },
  );
  const { window } = dom;
  t.after(() => window.close());
  const $ = jqueryFactory(window);
  window.jQuery = $;
  window.jluxeWcSettings = { cartUrl: "/basket/" };
  window.JLuxeThemeSettings = { cartCheckout: { copy: {} } };
  window.HTMLElement.prototype.scrollIntoView = function () {};
  window.scrollTo = () => {};
  window.setTimeout = () => 1;
  window.eval(checkoutScript);
  const { document } = window;
  assert.equal(document.querySelector("[data-jluxe-checkout-next]"), null, "no step buttons are injected on the pay form");
  assert.equal(document.querySelector("[data-jluxe-checkout-to-cart]"), null);
  assert.notEqual(document.getElementById("payment").style.display, "none", "payment methods stay visible on the pay form");
  assert.equal(document.querySelector(".jluxe-checkout-step-actions"), null);
});

test("1.7.355 pressing Enter in the classic shipping step advances to payment instead of placing the order", (t) => {
  const { window } = bootCheckout({ shippingRates: ["flat_rate:1"], shippingChecked: true, paymentMethods: ["bacs"] });
  t.after(() => window.close());
  const { document } = window;
  assert.equal(activeStep(document), "checkout");
  const blocked = dispatchSubmit(window);
  assert.equal(blocked.event.defaultPrevented, true, "the native submit is stopped in the shipping step");
  assert.equal(blocked.reachedForm, false, "WooCommerce never receives the submit in the shipping step");
  assert.equal(activeStep(document), "checkout", "the Enter submit runs the same validation and advance as the next button");
});

test("checkout hides the signup checkbox and does not require email to place a guest order", () => {
  const hooks = fs.readFileSync(new URL("../inc/woocommerce/hooks.php", import.meta.url), "utf8");
  const checkoutFields = fs.readFileSync(new URL("../inc/woocommerce/checkout-fields.php", import.meta.url), "utf8");
  assert.doesNotMatch(checkoutBillingTemplate, /id="createaccount"|name="createaccount"|woocommerce-account-fields|create-account|ایجاد حساب کاربری/);
  assert.match(hooks, /woocommerce_checkout_registration_enabled', '__return_true/);
  assert.doesNotMatch(hooks, /woocommerce_checkout_registration_required', '__return_false/);
  assert.match(hooks, /woocommerce_checkout_registration_enabled', '__return_true/);
  assert.match(fs.readFileSync(new URL("../inc/checkout-login.php", import.meta.url), "utf8"), /WC\(\)->checkout->is_registration_required\(\)/);
  assert.match(hooks, /woocommerce_checkout_posted_data', 'jluxe_checkout_force_account_creation/);
  assert.match(checkoutFields, /function jluxe_checkout_force_account_creation\( array \$data \): array/);
  assert.match(checkoutFields, /\$data\['createaccount'\]\s*=\s*''\s*!==\s*\$email\s*&&\s*is_email\(\s*\$email\s*\)/);
  assert.doesNotMatch(themeSettingsSource + settingsRenderSource, /checkout_create_account_label/);
});

test("retired mobile-guided checkout adds no assets to order-pay or new-checkout routes", () => {
  assert.doesNotMatch(paymentSource, /function jluxe_enqueue_guided_checkout_assets/);
  const hooks = fs.readFileSync(new URL("../inc/woocommerce/hooks.php", import.meta.url), "utf8");
  assert.doesNotMatch(hooks, /jluxe_enqueue_guided_checkout_assets|jluxe_defer_guided_checkout_coupon_form/);
  const checkoutFields = fs.readFileSync(new URL("../inc/woocommerce/checkout-fields.php", import.meta.url), "utf8");
  assert.doesNotMatch(checkoutFields, /jluxe_checkout_layout|jluxe_checkout_map_coordinates_from_request|jluxe_checkout_store_map_coordinates/);
  assert.doesNotMatch(checkoutFields, /checkout_map_enabled|checkout_layout/);
});


test("R148 source styles keep unselected shipping/payment cards neutral and the AI launcher on the brand color", () => {
  const route = fs.readFileSync(new URL("../src/styles/route-cart-checkout.css", import.meta.url), "utf8");
  const aiCss = fs.readFileSync(new URL("../src/styles/ai-assistant.css", import.meta.url), "utf8");
  const aiIsland = fs.readFileSync(new URL("../src/islands/AiAssistant.js", import.meta.url), "utf8");
  assert.match(route, /#shipping_method \.jluxe-shipping-card\s*\{[^}]*border:\s*1px solid hsl\(var\(--border\)\) !important;[^}]*background-color:\s*hsl\(var\(--surface\)\) !important;/s);
  assert.match(route, /input\.payment_method:checked \+ label\.jluxe-payment-card\s*\{[^}]*border:\s*1\.5px solid hsl\(var\(--primary\)\) !important;[^}]*background-color:\s*hsl\(var\(--primary\) \/ \.05\) !important;/s);
  assert.match(aiCss, /\.jluxe-ai-launcher:not\(\.jluxe-ai-launcher--custom-image\)\s*\{[^}]*background:\s*hsl\(var\(--primary\)\);[^}]*color:\s*hsl\(var\(--primary-foreground\)\);[^}]*box-shadow:\s*0 10px 24px hsl\(var\(--primary\) \/ \.32\)/s);
  assert.match(aiIsland, /background: customLauncherImage \? "transparent" : "hsl\(var\(--primary\)\)"/);
  assert.match(route, /woocommerce-terms-and-conditions-wrapper:not\(:has\(input, a, p:not\(:empty\)\)\)/);
});

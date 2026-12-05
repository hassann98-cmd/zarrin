import assert from "node:assert/strict";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { createServer } from "vite";

const vite = await createServer({
  configFile: new URL("../vite.config.js", import.meta.url).pathname,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
});
const { default: AddressPicker } = await vite.ssrLoadModule("/src/islands/AddressPicker.jsx");
const { deduplicateLocationMarkup } = await vite.ssrLoadModule("/src/lib/observe-location-islands.js");

after(async () => vite.close());

test("React location picker searches, switches provinces synchronously, and submits WooCommerce's native values", async (t) => {
  const dom = new JSDOM(`<!doctype html><html><body><form class="checkout">
    <p class="form-row" id="billing_state_field">
      <label for="billing_state">استان</label>
      <span class="woocommerce-input-wrapper"><select id="billing_state" name="billing_state">
        <option value="">انتخاب استان</option><option value="THR" selected>تهران</option><option value="RKH">خراسان رضوی</option>
      </select></span>
    </p>
    <p class="form-row" id="billing_city_field">
      <label for="billing_city">شهر</label>
      <span class="woocommerce-input-wrapper"><select id="billing_city" name="billing_city">
        <option value="">انتخاب شهر</option><option value="تهران" selected>تهران</option>
      </select></span>
      <div id="location-root" data-jluxe-island="iran-location-picker" data-state-id="billing_state" data-city-id="billing_city" data-country-id="billing_country"></div>
    </p>
    <p class="form-row" id="billing_state_field"><select id="billing_state" name="billing_state"><option value="">انتخاب استان</option></select></p>
    <p class="form-row" id="billing_city_field"><select id="billing_city" name="billing_city"><option value="">انتخاب شهر</option></select></p>
    <div id="duplicate-location-root" data-jluxe-island="iran-location-picker" data-state-id="billing_state" data-city-id="billing_city" data-country-id="billing_country"></div>
    <input id="billing_country" value="IR">
  </form></body></html>`, { url: "https://shop.test/checkout/" });
  const { window } = dom;
  const oldGlobals = {
    window: globalThis.window,
    document: globalThis.document,
    Event: globalThis.Event,
    Node: globalThis.Node,
    IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
  };
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.Event = window.Event;
  globalThis.Node = window.Node;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  // React's legacy input-event compatibility branch expects these IE methods;
  // this shim only lets jsdom exercise focus and does not change the behavior under test.
  window.HTMLElement.prototype.attachEvent = function (name, handler) { this.addEventListener(name.slice(2), handler); };
  window.HTMLElement.prototype.detachEvent = function (name, handler) { this.removeEventListener(name.slice(2), handler); };
  window.JLuxeThemeSettings = {
    iranCities: { THR: ["تهران", "پردیس"], RKH: ["مشهد", "نیشابور"] },
    iranCitiesVersion: "picker-test-v1",
  };
  deduplicateLocationMarkup(window.document);
  assert.equal(window.document.querySelectorAll("#billing_state").length, 1, "duplicate province controls are removed instead of appearing twice");
  assert.equal(window.document.querySelectorAll("#billing_city").length, 1, "duplicate city controls are removed instead of appearing twice");
  assert.equal(window.document.querySelectorAll('[data-jluxe-island="iran-location-picker"]').length, 1, "only one picker root survives for a billing location pair");
  const rootElement = window.document.getElementById("location-root");
  const root = createRoot(rootElement);
  const changedFields = [];
  const stateField = window.document.getElementById("billing_state");
  const cityField = window.document.getElementById("billing_city");
  stateField.addEventListener("change", () => changedFields.push(["state", stateField.value]));
  cityField.addEventListener("change", () => changedFields.push(["city", cityField.value]));
  t.after(async () => {
    await act(async () => root.unmount());
    window.close();
    for (const [key, value] of Object.entries(oldGlobals)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });

  await act(async () => root.render(React.createElement(AddressPicker, { root: rootElement })));
  await act(async () => new Promise((resolve) => window.setTimeout(resolve, 10)));
  assert.equal(window.document.querySelectorAll(".jluxe-location-picker__control").length, 2);
  assert.equal(stateField.value, "THR");
  assert.equal(cityField.value, "تهران");
  assert.ok(window.document.getElementById("billing_state_field").classList.contains("jluxe-location-native-row--enhanced"));

  const [provinceTrigger] = window.document.querySelectorAll(".jluxe-location-picker__trigger");
  await act(async () => provinceTrigger.click());
  const provinceSearch = window.document.querySelector(".jluxe-location-picker__search");
  await act(async () => {
    provinceSearch.value = "خراسان رضوي";
    provinceSearch.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  const provinceOption = Array.from(window.document.querySelectorAll(".jluxe-location-picker__option")).find((button) => button.textContent === "خراسان رضوی");
  assert.ok(provinceOption, "province search yields the canonical WooCommerce province option");
  await act(async () => provinceOption.click());

  assert.equal(stateField.value, "RKH");
  assert.equal(cityField.value, "", "switching province clears a city invalid for the new province");
  const refreshedCities = Array.from(cityField.options, (option) => option.value);
  assert.deepEqual(refreshedCities.slice(0, 3), ["", "مشهد", "نیشابور"]);
  assert.ok(refreshedCities.length > 80, "the full bundled list is immediately present, not a partial/lazy set");
  assert.deepEqual(changedFields.at(-1), ["state", "RKH"], "one canonical province change drives the standard totals refresh without duplicate city events");

  const [, cityTrigger] = window.document.querySelectorAll(".jluxe-location-picker__trigger");
  await act(async () => cityTrigger.click());
  const citySearch = window.document.querySelector(".jluxe-location-picker__search");
  await act(async () => {
    citySearch.value = "مشهد";
    citySearch.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  const cityOption = Array.from(window.document.querySelectorAll(".jluxe-location-picker__option")).find((button) => button.textContent === "مشهد");
  assert.ok(cityOption, "city search filters the selected province's local city list");
  await act(async () => cityOption.click());
  assert.equal(cityField.value, "مشهد", "the canonical WooCommerce select receives the selected city");
  assert.deepEqual(changedFields.at(-1), ["city", "مشهد"]);
});

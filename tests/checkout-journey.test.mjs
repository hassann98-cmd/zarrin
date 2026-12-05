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
const { default: Journey } = await vite.ssrLoadModule("/src/islands/CheckoutJourney.jsx");
after(async () => vite.close());

test("React checkout stepper advances from address details to live shipping/payment and back", async (t) => {
  const dom = new JSDOM(`<!doctype html><body><div id="root" data-route="checkout"></div>
    <form class="checkout"><div id="customer_details"><input id="billing_first_name" required value="Sara"></div>
      <div id="jluxe-payment-column"><label><input type="radio" name="shipping_method[0]" checked> پست</label></div>
      <aside class="jluxe-checkout-summary"><div id="order_review"><div class="woocommerce-shipping-totals shipping">پست</div>جمع سفارش</div><div id="jluxe-payment-submit"><button>ثبت سفارش</button></div></aside>
    </form></body>`, { url: "https://shop.test/checkout/" });
  const { window } = dom;
  const original = {};
  for (const key of ["window", "document", "Event", "MutationObserver", "IS_REACT_ACT_ENVIRONMENT"]) original[key] = globalThis[key];
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.Event = window.Event;
  globalThis.MutationObserver = window.MutationObserver;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.scrollTo = () => {};
  window.HTMLElement.prototype.getClientRects = function getClientRects() { return [{ width: 10, height: 10 }]; };
  const rootElement = window.document.getElementById("root");
  const reactRoot = createRoot(rootElement);
  t.after(async () => {
    await act(async () => reactRoot.unmount());
    window.close();
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });

  await act(async () => reactRoot.render(React.createElement(Journey, { root: rootElement })));
  assert.equal(window.document.querySelector("form.checkout").dataset.jluxeCheckoutStep, "2");
  assert.equal(window.document.getElementById("customer_details").hidden, false);
  assert.equal(window.document.getElementById("jluxe-payment-column").hidden, true);
  assert.equal(window.document.querySelectorAll(".jluxe-checkout-step").length, 4);
  assert.equal(window.document.querySelector(".woocommerce-shipping-totals").hidden, false, "shipping methods are selectable on the address-and-shipping step");
  assert.equal(window.document.getElementById("jluxe-payment-submit").hidden, true);

  await act(async () => window.document.querySelector(".jluxe-checkout-step-button").click());
  assert.equal(window.document.querySelector("form.checkout").dataset.jluxeCheckoutStep, "3");
  assert.equal(window.document.getElementById("customer_details").hidden, true);
  assert.equal(window.document.getElementById("jluxe-payment-column").hidden, false);
  assert.equal(window.document.querySelector(".woocommerce-shipping-totals").hidden, false);
  assert.equal(window.document.getElementById("jluxe-payment-submit").hidden, false);
  assert.match(window.document.getElementById("jluxe-payment-column").textContent, /پست/);

  await act(async () => window.document.querySelector(".jluxe-checkout-step-button").click());
  assert.equal(window.document.querySelector("form.checkout").dataset.jluxeCheckoutStep, "2");
  assert.equal(window.document.getElementById("customer_details").hidden, false);
});

test("stepper reflects cart and real order-result routes", async (t) => {
  for (const [route, activeIndex] of [["cart", 0], ["thankyou", 3]]) {
    const dom = new JSDOM(`<body><div id="root" data-route="${route}"></div><h1>سفارش ثبت شد</h1></body>`, { url: "https://shop.test/" });
    const { window } = dom;
    const originalWindow = globalThis.window;
    const originalDocument = globalThis.document;
    const originalAct = globalThis.IS_REACT_ACT_ENVIRONMENT;
    globalThis.window = window;
    globalThis.document = window.document;
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const rootElement = window.document.getElementById("root");
    const reactRoot = createRoot(rootElement);
    await act(async () => reactRoot.render(React.createElement(Journey, { root: rootElement })));
    assert.equal(window.document.querySelectorAll(".jluxe-checkout-step.is-active").length, 1);
    assert.equal(window.document.querySelectorAll(".jluxe-checkout-step.is-active")[0].textContent.includes(String(activeIndex + 1)), true);
    await act(async () => reactRoot.unmount());
    window.close();
    globalThis.window = originalWindow;
    globalThis.document = originalDocument;
    globalThis.IS_REACT_ACT_ENVIRONMENT = originalAct;
  }
});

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
const { default: ActionBar } = await vite.ssrLoadModule("/src/islands/CartCheckoutAction.jsx");
after(async () => vite.close());

test("mobile cart action mirrors the real total, activates the native CTA, and yields to a focused field", async (t) => {
  const dom = new JSDOM(`<!doctype html><body class="woocommerce-cart">
    <div class="cart_totals"><span data-jluxe-cart-total>۲۴٬۵۰۰ تومان</span><button class="checkout-button" type="button">رفتن به پرداخت</button></div>
    <input id="coupon" type="text"><div id="root" data-route="cart"></div>
  </body>`, { url: "https://shop.test/cart/" });
  const { window } = dom;
  const previous = {
    window: globalThis.window, document: globalThis.document, Event: globalThis.Event,
    MutationObserver: globalThis.MutationObserver, IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
  };
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.Event = window.Event;
  globalThis.MutationObserver = window.MutationObserver;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const rootElement = window.document.getElementById("root");
  const root = createRoot(rootElement);
  let nativeClicks = 0;
  window.document.querySelector(".checkout-button").addEventListener("click", () => { nativeClicks += 1; });
  t.after(async () => {
    await act(async () => root.unmount());
    window.close();
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });

  await act(async () => root.render(React.createElement(ActionBar, { root: rootElement })));
  await act(async () => new Promise((resolve) => window.setTimeout(resolve, 10)));
  const bar = window.document.querySelector(".jluxe-mobile-action");
  assert.ok(bar, "the bar appears while the real checkout CTA is outside the viewport");
  assert.equal(bar.querySelector(".jluxe-mobile-action__total").textContent, "۲۴٬۵۰۰ تومان");

  await act(async () => bar.querySelector("button").click());
  assert.equal(nativeClicks, 1, "the sticky control triggers the actual WooCommerce proceed button");

  await act(async () => {
    window.document.querySelector("[data-jluxe-cart-total]").textContent = "۱۹٬۰۰۰ تومان";
    await new Promise((resolve) => window.setTimeout(resolve, 0));
  });
  assert.equal(window.document.querySelector(".jluxe-mobile-action__total").textContent, "۱۹٬۰۰۰ تومان");

  await act(async () => {
    window.document.getElementById("coupon").focus();
    window.document.dispatchEvent(new window.FocusEvent("focusin", { bubbles: true }));
  });
  assert.equal(window.document.querySelector(".jluxe-mobile-action"), null, "typing fields are never obscured by the fixed bar");
});

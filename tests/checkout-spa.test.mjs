import assert from "node:assert/strict";
import { after, test } from "node:test";
import { JSDOM } from "jsdom";
import jquery from "jquery";
import { createServer } from "vite";

const vite = await createServer({
  configFile: new URL("../vite.config.js", import.meta.url).pathname,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
});
const { mountCheckoutSpa } = await vite.ssrLoadModule("/src/lib/checkout-spa.js");
after(async () => vite.close());

test("cart to checkout and back swaps server-rendered views without reloading the document", async (t) => {
  const dom = new JSDOM(`<!doctype html><html><head><title>سبد</title></head><body class="woocommerce-cart">
    <div data-jluxe-island="cart-checkout-action" data-route="cart" data-cart-url="https://shop.test/cart/" data-checkout-url="https://shop.test/checkout/"></div>
    <main data-jluxe-journey-content data-route-content="cart"><div class="cart_totals"><a class="checkout-button" href="https://shop.test/checkout/">تکمیل خرید</a></div></main>
  </body></html>`, { url: "https://shop.test/cart/", pretendToBeVisual: true });
  const { window } = dom;
  const saved = {};
  for (const key of ["window", "document", "fetch", "DOMParser", "CustomEvent", "history", "jQuery", "IS_REACT_ACT_ENVIRONMENT"]) saved[key] = globalThis[key];
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.DOMParser = window.DOMParser;
  globalThis.CustomEvent = window.CustomEvent;
  globalThis.history = window.history;
  globalThis.jQuery = window.jQuery = jquery(window);
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const responses = new Map([
    ["https://shop.test/checkout/", `<!doctype html><html><head><title>پرداخت</title></head><body>
      <main data-jluxe-journey-content data-route-content="checkout"><form class="checkout"><input name="payment_method" value="cod"><a href="https://shop.test/cart/">بازگشت به سبد</a></form></main>
    </body></html>`],
    ["https://shop.test/checkout/order-received/45/?key=wc_order_test", `<!doctype html><html><head><title>سفارش ثبت شد</title></head><body>
      <main data-jluxe-journey-content data-route-content="thankyou"><p class="order-is-real">نتیجه سفارش ووکامرس</p><a href="https://shop.test/cart/">بازگشت به سبد</a></main>
    </body></html>`],
    ["https://shop.test/cart/", `<!doctype html><html><head><title>سبد به‌روز</title></head><body>
      <main data-jluxe-journey-content data-route-content="cart"><p class="cart-is-fresh">سبد سرور</p></main>
    </body></html>`],
  ]);
  globalThis.fetch = async (url) => ({ ok: true, status: 200, text: async () => responses.get(String(url)) });
  window.scrollTo = () => {};
  const root = window.document.querySelector('[data-jluxe-island="cart-checkout-action"]');
  const remove = mountCheckoutSpa(root, "cart");
  t.after(() => {
    remove();
    window.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });

  window.document.querySelector(".checkout-button").click();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(window.location.pathname, "/checkout/");
  assert.equal(root.dataset.route, "checkout");
  assert.equal(window.document.querySelector('[data-route-content="cart"]').hidden, true);
  assert.equal(window.document.querySelector('[data-route-content="checkout"]').hidden, false);
  assert.equal(window.document.title, "پرداخت");

  const paymentResult = { redirect: "https://shop.test/checkout/order-received/45/?key=wc_order_test" };
  window.jQuery(window.document.querySelector("form.checkout")).trigger("checkout_place_order_success", [paymentResult]);
  assert.match(paymentResult.redirect, /#jluxe-order-result=/, "WooCommerce payment success is redirected through the in-page route bridge");
  window.location.hash = new URL(paymentResult.redirect).hash;
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(window.location.pathname, "/checkout/order-received/45/");
  assert.equal(root.dataset.route, "thankyou");
  assert.equal(window.document.querySelector('[data-route-content="thankyou"] .order-is-real').textContent, "نتیجه سفارش ووکامرس");
  assert.equal(window.document.title, "سفارش ثبت شد");

  window.document.querySelector('[data-route-content="thankyou"] a').click();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(window.location.pathname, "/cart/");
  assert.equal(root.dataset.route, "cart");
  assert.equal(window.document.querySelector('[data-route-content="cart"]').hidden, false);
  assert.equal(window.document.querySelector('[data-route-content="cart"] .cart-is-fresh').textContent, "سبد سرور");
  assert.equal(window.document.querySelector('[data-route-content="checkout"]').hidden, true);

  window.history.back();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(window.location.pathname, "/checkout/order-received/45/");
  assert.equal(root.dataset.route, "thankyou");
});

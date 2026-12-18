import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { runInNewContext } from "node:vm";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");

const miniCart = read("src/islands/MiniCart.js");
const wooSource = read("assets/js/woocommerce.js");
const cartButtonTemplate = read("woocommerce/cart/proceed-to-checkout-button.php");
const cartMutationStart = wooSource.indexOf("/**\n * Fast cart-page mutations.");
const cartMutationEnd = wooSource.indexOf("/* @jluxe-bundle:cart-checkout:end */", cartMutationStart);
const cartMutationScript = wooSource.slice(cartMutationStart, cartMutationEnd);
const checkoutNavigationStart = wooSource.indexOf("/**\n * Show a clear, reversible loading state while cart/checkout links navigate.");
const checkoutNavigationEnd = wooSource.indexOf("/**\n * Fast cart-page mutations.", checkoutNavigationStart);
const checkoutNavigationScript = wooSource.slice(checkoutNavigationStart, checkoutNavigationEnd);

test("MiniCart has direct checkout/cart actions with immediate per-target busy spinner and a shared duplicate-click lock", () => {
  assert.match(miniCart, /\[navigatingTarget, setNavigatingTarget\] = r\.useState\(null\)/);
  assert.match(miniCart, /href: s\.checkoutUrl[\s\S]*?children: navigatingTarget === "checkout"/);
  assert.match(miniCart, /"تکمیل خرید و پرداخت"/);
  assert.match(miniCart, /href: s\.cartUrl[\s\S]*?children: navigatingTarget === "cart"/);
  assert.match(miniCart, /"مشاهده سبد خرید"/);
  assert.equal((miniCart.match(/"aria-busy": navigatingTarget ===/g) || []).length, 2);
  assert.equal((miniCart.match(/size-4 animate-spin rounded-full border-2/g) || []).length, 2);
  assert.match(miniCart, /"در حال انتقال"/);
  assert.doesNotMatch(miniCart, /در حال انتقال\.\.\./);
  assert.match(miniCart, /active:scale-\[0\.98\]/);
  assert.match(miniCart, /navigationLock\.current = target/);
  assert.match(miniCart, /window\.addEventListener\("pageshow", resetNavigation\)/);
  assert.match(miniCart, /setTimeout\(resetNavigation, 12000\)/);
  assert.match(miniCart, /window\.JLuxeStorefrontUtils\?\.haptic\?\./);
  assert.match(miniCart, /event\.button !== 0 \|\| event\.ctrlKey \|\| event\.metaKey \|\| event\.shiftKey/);
  const manifest = JSON.parse(read("assets/compiled/manifest.json"));
  const compiledMiniCart = read(`assets/compiled/${manifest["src/islands/MiniCart.js"].file}`);
  assert.match(compiledMiniCart, /در حال انتقال/, "the built MiniCart chunk includes the short transfer state");
  assert.doesNotMatch(compiledMiniCart, /در حال انتقال\.\.\./);
});

test("cart proceed-to-checkout displays a reversible, immediate checkout spinner and prevents duplicate submits", (t) => {
  const dom = new JSDOM(
    '<!doctype html><html><body class="woocommerce-cart"><div class="jluxe-checkout-btn-wrap"><a class="checkout-button" href="/checkout/">ثبت سفارش</a></div></body></html>',
    { url: "https://shop.test/cart/", runScripts: "outside-only" },
  );
  t.after(() => dom.window.close());
  const start = wooSource.indexOf("/**\n * Show a clear, reversible loading state while cart/checkout links navigate.");
  const end = wooSource.indexOf("/**\n * Fast cart-page mutations.", start);
  assert.ok(start >= 0 && end > start, "source navigation module is present and isolated");
  dom.window.eval(wooSource.slice(start, end));

  const link = dom.window.document.querySelector(".checkout-button");
  const first = new dom.window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
  link.dispatchEvent(first);
  assert.equal(link.textContent, "در حال انتقال");
  assert.equal(link.getAttribute("aria-busy"), "true");
  assert.equal(link.getAttribute("aria-disabled"), "true");
  assert.ok(link.hasAttribute("data-jluxe-checkout-navigation-loading"));

  const duplicate = new dom.window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
  link.dispatchEvent(duplicate);
  assert.equal(duplicate.defaultPrevented, true, "a repeated click cannot start another checkout navigation");

  dom.window.dispatchEvent(new dom.window.PageTransitionEvent("pageshow", { persisted: true }));
  assert.equal(link.textContent, "ثبت سفارش");
  assert.equal(link.hasAttribute("aria-busy"), false);
  assert.equal(link.hasAttribute("aria-disabled"), false);
  assert.equal(link.hasAttribute("data-jluxe-checkout-navigation-loading"), false);
  assert.match(cartButtonTemplate, /data-jluxe-checkout-navigation-target="checkout"/);
});


test("cart checkout navigation waits for quantity debounce and the AJAX fragment, then redirects once", async (t) => {
  for (const clickDuring of ["debounce", "request"]) {
    await t.test(`queued checkout click during ${clickDuring}`, async (t) => {
      const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-cart">
        <div data-jluxe-cart-page-content>
          <form class="woocommerce-cart-form"><div class="cart_item" data-jluxe-cart-item-key="line-1"><input class="qty" type="number" value="1"></div></form>
          <div class="cart_totals"><div class="jluxe-checkout-btn-wrap"><a class="checkout-button" href="/checkout/">ثبت سفارش</a></div></div>
        </div>
      </body></html>`, { url: "https://shop.test/cart/", runScripts: "outside-only" });
      t.after(() => dom.window.close());
      const { window } = dom;
      window.eval(checkoutNavigationScript);
      let resolveCartRequest;
      let assignedUrl = "";
      const appWindow = {
        JLuxeThemeSettings: { cart: { ajaxUrl: "/wp-admin/admin-ajax.php", nonce: "test" } },
        location: {
          href: window.location.href,
          origin: window.location.origin,
          assign: (url) => { assignedUrl = url; },
          reload: () => { throw new Error("valid cart response should not reload"); },
        },
        setTimeout: window.setTimeout.bind(window),
        clearTimeout: window.clearTimeout.bind(window),
        dispatchEvent: window.dispatchEvent.bind(window),
        jluxeCartPost: () => new Promise((resolve) => { resolveCartRequest = resolve; }),
      };
      runInNewContext(cartMutationScript, {
        window: appWindow,
        document: window.document,
        URL,
        URLSearchParams,
        CustomEvent: window.CustomEvent,
        Map,
        WeakMap,
        Promise,
        Array,
        Number,
        String,
        Object,
        Math,
        parseInt,
      });
      const delay = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
      const qty = window.document.querySelector("input.qty");
      qty.value = "2";
      qty.dispatchEvent(new window.Event("change", { bubbles: true }));
      if (clickDuring === "request") await delay(240);
      const link = window.document.querySelector(".checkout-button");
      const click = new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
      link.dispatchEvent(click);
      assert.equal(click.defaultPrevented, true, "native navigation is paused while the quantity intent is pending");
      assert.equal(link.textContent, "در حال انتقال");
      assert.equal(link.getAttribute("aria-busy"), "true");
      assert.equal(link.classList.contains("is-loading"), true);
      await delay(0);
      assert.equal(link.textContent, "در حال انتقال", "the navigation module's canceled-click fallback does not clear the queued spinner");
      if (clickDuring === "debounce") await delay(240);
      assert.equal(typeof resolveCartRequest, "function", "the debounced jluxe_cart mutation started");
      assert.equal(assignedUrl, "", "checkout remains on the cart until the server mutation completes");
      resolveCartRequest({
        success: true,
        data: {
          items: [{ key: "line-1", qty: 2, lineTotalHtml: "<span>20</span>" }],
          itemCount: 1,
          subtotalHtml: "20",
          cartPage: {
            isEmpty: false,
            noticesHtml: "",
            totalsHtml: '<div class="cart_totals"><div class="jluxe-checkout-btn-wrap"><a class="checkout-button" href="/checkout/">ثبت سفارش</a></div></div>',
          },
        },
      });
      for (let tick = 0; tick < 4; tick += 1) { await delay(0); await Promise.resolve(); }
      assert.equal(assignedUrl, "https://shop.test/checkout/", "the latest saved checkout URL is followed after successful fragment replacement");
    });
  }
});

test("a queued cart checkout click is canceled and its spinner reset after errors or an emptied cart", async (t) => {
  for (const outcome of ["error", "empty"]) {
    await t.test(outcome, async (t) => {
      const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-cart">
        <div data-jluxe-cart-page-content>
          <form class="woocommerce-cart-form"><div class="cart_item" data-jluxe-cart-item-key="line-1"><input class="qty" type="number" value="1"></div></form>
          <div class="cart_totals"><div class="jluxe-checkout-btn-wrap"><a class="checkout-button" href="/checkout/">ثبت سفارش</a></div></div>
        </div>
      </body></html>`, { url: "https://shop.test/cart/", runScripts: "outside-only" });
      t.after(() => dom.window.close());
      const { window } = dom;
      window.eval(checkoutNavigationScript);
      let resolveCartRequest;
      let assignedUrl = "";
      const appWindow = {
        JLuxeThemeSettings: { cart: { ajaxUrl: "/wp-admin/admin-ajax.php", nonce: "test" } },
        location: { href: window.location.href, origin: window.location.origin, assign: (url) => { assignedUrl = url; }, reload: () => {} },
        setTimeout: window.setTimeout.bind(window),
        clearTimeout: window.clearTimeout.bind(window),
        dispatchEvent: window.dispatchEvent.bind(window),
        jluxeCartPost: () => new Promise((resolve) => { resolveCartRequest = resolve; }),
      };
      runInNewContext(cartMutationScript, {
        window: appWindow, document: window.document, URL, URLSearchParams,
        CustomEvent: window.CustomEvent, Map, WeakMap, Promise, Array, Number, String, Object, Math, parseInt,
      });
      const delay = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
      const qty = window.document.querySelector("input.qty");
      qty.value = "0";
      qty.dispatchEvent(new window.Event("change", { bubbles: true }));
      const link = window.document.querySelector(".checkout-button");
      const click = new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
      link.dispatchEvent(click);
      assert.equal(click.defaultPrevented, true);
      await delay(240);
      if (outcome === "error") {
        resolveCartRequest({ success: false, data: { message: "تغییر تعداد ناموفق بود." } });
      } else {
        resolveCartRequest({
          success: true,
          data: {
            items: [], itemCount: 0, subtotalHtml: "0",
            cartPage: { isEmpty: true, noticesHtml: "", emptyHtml: '<div data-jluxe-cart-page-content><p>سبد خالی است</p></div>' },
          },
        });
      }
      for (let tick = 0; tick < 4; tick += 1) { await delay(0); await Promise.resolve(); }
      assert.equal(assignedUrl, "", "failed or emptied cart mutations never navigate to checkout");
      assert.equal(link.textContent, "ثبت سفارش", "the original clicked control is no longer left in a loading state");
      assert.equal(link.hasAttribute("aria-busy"), false);
      assert.equal(link.classList.contains("is-loading"), false);
    });
  }
});

test("cart and checkout clicks get visual progress only; private-route prefetch remains blocked", async (t) => {
  const dom = new JSDOM("<!doctype html><html><head></head><body><main></main></body></html>", {
    url: "https://shop.test/product/example/",
    runScripts: "outside-only",
  });
  t.after(() => dom.window.close());
  const { window } = dom;
  const timers = new Map();
  let nextTimer = 0;
  window.setTimeout = (callback, delay) => { timers.set(++nextTimer, { callback, delay }); return nextTimer; };
  window.clearTimeout = (id) => timers.delete(id);
  window.jluxePageMotion = {
    transitions: true,
    prefetch: true,
    home: "https://shop.test/",
    excluded: ["https://shop.test/cart/", "https://shop.test/checkout/"],
  };
  window.eval(read("assets/js/page-motion.js"));

  for (const path of ["/cart/", "/checkout/"]) {
    const link = window.document.createElement("a");
    link.href = path;
    link.textContent = path;
    window.document.body.append(link);
    link.dispatchEvent(new window.FocusEvent("focusin", { bubbles: true }));
    assert.equal(window.document.querySelector('link[data-jluxe-page-prefetch][href$="' + path + '"]'), null, "private destinations are not prefetched");
    link.dispatchEvent(new window.MouseEvent("pointerdown", { bubbles: true, button: 0 }));
    assert.ok(link.classList.contains("jluxe-navigation-pressed"), "the normal checkout/cart link gets immediate press feedback");
    const click = new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    Object.defineProperty(click, "target", { value: link });
    window.document.dispatchEvent(click);
    await Promise.resolve();
    assert.equal(click.defaultPrevented, false, "native navigation remains authoritative");
    for (const [id, timer] of [...timers]) {
      if (timer.delay === 300) { timers.delete(id); timer.callback(); }
    }
    assert.ok(window.document.querySelector(".jluxe-page-progress"), "slow navigation receives the top progress indicator");
    window.dispatchEvent(new window.PageTransitionEvent("pageshow", { persisted: true }));
    assert.equal(window.document.querySelector(".jluxe-page-progress").hidden, true);
    link.remove();
  }
});

test("checkout/cart route assets stay scoped and homepage-only assets remain conditional", () => {
  const assets = read("inc/assets.php");
  const homepage = read("inc/theme-settings-homepage.php");
  const functions = read("functions.php");
  assert.match(functions, /'cart'\s*=>\s*array\( 'src\/styles\/route-cart-checkout\.css'/);
  assert.match(functions, /'checkout'\s*=>\s*array\( 'src\/styles\/route-cart-checkout\.css'/);
  assert.match(assets, /in_array\( \$context, array\( 'blog', '404', 'archive', 'generic' \), true \)/);
  assert.match(homepage, /if \( ! is_front_page\(\) && ! \$preview_request \) \{\s*return;/);
  assert.match(functions, /require_once JLUXE_THEME_DIR \. '\/inc\/assets\.php'/);
  assert.match(functions, /wp_enqueue_scripts/);
});

test("saved default address hydration completes before exactly one checkout refresh; later user edits still coalesce", async (t) => {
  const dom = new JSDOM(`<!doctype html><html><body>
    <form class="checkout" data-jluxe-postcode-shortcuts>
      <input id="billing_first_name" name="billing_first_name"><input id="billing_last_name" name="billing_last_name">
      <input id="billing_address_1" name="billing_address_1"><input id="billing_postcode" name="billing_postcode">
      <input id="billing_phone" name="billing_phone"><input id="billing_landline" name="billing_landline">
      <select id="billing_state" name="billing_state"><option value="">استان</option><option value="THR">تهران</option></select>
      <select id="billing_city" name="billing_city"><option value="">شهر</option><option value="1">تهران</option></select>
      <section data-jluxe-address-selector>
        <div data-jluxe-address-list><article data-jluxe-address-card>
          <input type="radio" checked data-jluxe-address-option data-jluxe-address-type="billing" value="saved">
          <span hidden data-jluxe-address-data></span>
        </article></div>
      </section>
    </form>
  </body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only" });
  t.after(() => dom.window.close());
  const { window } = dom;
  const data = {
    id: "saved", first_name: "مینا", last_name: "نمونه", address_1: "خیابان نمونه",
    postcode: "1111111111", phone: "09120000000", landline: "02100000000",
    state: "THR", city: "1", country: "IR",
  };
  window.document.querySelector("[data-jluxe-address-data]").textContent = JSON.stringify(data);
  let bubbledStateChanges = 0;
  let checkoutRefreshes = 0;
  window.document.body.addEventListener("change", (event) => {
    if (event.target.id === "billing_state") bubbledStateChanges += 1;
  });
  window.document.body.addEventListener("update_checkout", () => {
    checkoutRefreshes += 1;
    assert.equal(window.document.getElementById("billing_state").value, "THR");
    assert.equal(window.document.getElementById("billing_city").value, "1");
  });
  window.eval(read("assets/js/checkout-login.js"));
  if (window.document.readyState === "loading") {
    await new Promise((resolve) => window.document.addEventListener("DOMContentLoaded", resolve, { once: true }));
  }
  await new Promise((resolve) => window.setTimeout(resolve, 300));
  assert.equal(window.document.getElementById("billing_address_1").value, "خیابان نمونه");
  assert.equal(bubbledStateChanges, 1, "the selected province change remains visible to body-level shipping listeners");
  assert.equal(checkoutRefreshes, 1, "initial address hydration requests exactly one order-review update after applying province and city");

  const postcode = window.document.getElementById("billing_postcode");
  postcode.value = "12345";
  postcode.dispatchEvent(new window.Event("change", { bubbles: true }));
  await new Promise((resolve) => window.setTimeout(resolve, 300));
  assert.equal(bubbledStateChanges, 1, "a later customer edit does not replay or swallow the completed province event");
});

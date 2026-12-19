import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { gzipSync } from "node:zlib";
import { setImmediate as nextTurn } from "node:timers/promises";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { JSDOM } from "jsdom";
import { getSession } from "../src/lib/api.js";
import {
  mountIsland,
  startSmoothScrolling,
  shouldSmoothScroll,
  markLiteDevice,
} from "../src/lib/islands.js";

const base = "https://shop.test/store/";
const originalFetch = globalThis.fetch;
const originalError = console.error;
const originalWarn = console.warn;
let moduleId = 0;
const disposers = [];
afterEach(async () => {
  for (const dispose of disposers.splice(0).reverse()) await dispose();
  globalThis.fetch = originalFetch;
  console.error = originalError;
  console.warn = originalWarn;
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});
function settings(win = { location: { href: base } }) {
  globalThis.window = win;
  win.JLuxeThemeSettings = {
    urls: { home: base, cart: base + "basket/", shop: base + "catalog/" },
    rest: {
      root: base + "?rest_route=/jluxe/v1/",
      sessionUrl: base + "wp-admin/admin-ajax.php",
    },
    cart: { ajaxUrl: base + "wp-admin/admin-ajax.php", nonce: "cached-nonce" },
  };
  return win;
}
function dom(markup = '<div id="root"></div>') {
  const instance = new JSDOM(markup, {
    url: base,
    pretendToBeVisual: true,
    runScripts: "outside-only",
  });
  settings(instance.window);
  globalThis.document = instance.window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  disposers.push(() => instance.window.close());
  return instance;
}
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status });
const cartData = (itemCount) => ({
  items: [],
  itemCount,
  subtotalHtml: "",
  coupons: [],
  freeShipping: null,
  cartUrl: base + "basket/",
  checkoutUrl: base + "checkout/",
});
const freshCart = () => import(`../src/lib/use-cart.js?case=${++moduleId}`);

test("R452 an empty guest cart skips the startup AJAX read and refreshes when the drawer is opened", async () => {
  const instance = dom();
  const { u: useCart } = await freshCart();
  let calls = 0;
  globalThis.fetch = async (_url, options) => {
    calls++;
    assert.equal(options.body.get("op"), "get");
    return json({ success: true, data: cartData(2) });
  };
  let current;
  function Consumer() {
    current = useCart();
    return React.createElement(
      "output",
      null,
      `${current.snapshot.itemCount}|${current.loading ? "busy" : "idle"}`,
    );
  }
  const root = createRoot(document.getElementById("root"));
  disposers.push(() => act(() => root.unmount()));
  await act(async () => {
    root.render(React.createElement(Consumer));
  });
  assert.equal(calls, 0, "an empty guest cart does not call admin-ajax during island hydration");
  assert.equal(document.querySelector("output")?.textContent, "0|idle");
  await act(async () => {
    await current.refresh();
  });
  assert.equal(calls, 1, "the drawer can still explicitly reconcile the cart on open");
  assert.equal(document.querySelector("output")?.textContent, "2|idle");
});

test("a non-empty WooCommerce cart cookie hydrates a cached zero-count cart on mount", async () => {
  const instance = dom();
  instance.window.document.cookie = "session_hint=active; path=/";
  instance.window.document.cookie = "woocommerce_items_in_cart=2; path=/";
  assert.equal(instance.window.document.cookie, "session_hint=active; woocommerce_items_in_cart=2");
  const { u: useCart } = await freshCart();
  let calls = 0;
  globalThis.fetch = async (_url, options) => {
    calls++;
    assert.equal(options.body.get("op"), "get");
    return json({ success: true, data: cartData(2) });
  };
  function Consumer() {
    const { snapshot, loading } = useCart();
    return React.createElement("output", null, `${snapshot.itemCount}|${loading ? "busy" : "idle"}`);
  }
  const root = createRoot(document.getElementById("root"));
  disposers.push(() => act(() => root.unmount()));
  await act(async () => root.render(React.createElement(Consumer)));
  assert.equal(calls, 1, "the WooCommerce items cookie bypasses a stale cached initialCount=0");
  assert.equal(document.querySelector("output")?.textContent, "2|idle");
});

test("R22 expired cart nonce refreshes once, then replays only the pre-mutation rejection", async () => {
  settings();
  const { cartRequest } = await freshCart();
  const requests = [];
  globalThis.fetch = async (url, options) => {
    const params = Object.fromEntries(options.body);
    requests.push(params);
    assert.equal(options.cache, "no-store");
    assert.equal(options.credentials, "same-origin");
    if (params.action === "jluxe_session")
      return json({ success: true, data: { cartNonce: "fresh-nonce" } });
    assert.equal(params.action, "jluxe_cart");
    assert.equal(params["add-to-cart"], undefined);
    assert.equal(params.op, "add");
    if (params.nonce === "cached-nonce")
      return json(
        { success: false, data: { code: "jluxe_cart_invalid_nonce" } },
        403,
      );
    assert.equal(params.nonce, "fresh-nonce");
    return json({ success: true, data: cartData(1) });
  };
  const result = await cartRequest("add", {
    product_id: "51",
    quantity: "1",
    action: "ignored",
    op: "remove",
    nonce: "ignored",
    "add-to-cart": "51",
  });
  assert.equal(result.error, undefined);
  assert.equal(result.snapshot.itemCount, 1);
  assert.deepEqual(
    requests.map((entry) => entry.action),
    ["jluxe_cart", "jluxe_session", "jluxe_cart"],
  );
});

test("R22 a second nonce rejection stops, rather than retrying indefinitely", async () => {
  settings();
  const { cartRequest } = await freshCart();
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    return options.body.get("action") === "jluxe_session"
      ? json({ success: true, data: { cartNonce: "fresh-but-invalid" } })
      : json(
          {
            success: false,
            data: { code: "jluxe_cart_invalid_nonce", message: "Expired" },
          },
          403,
        );
  };
  assert.equal(
    (await cartRequest("add", { product_id: "51" })).error,
    "Expired",
  );
  assert.equal(calls, 3);
});

test("R22 missing refresh nonce does not replay a cart mutation", async () => {
  settings();
  const { cartRequest } = await freshCart();
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    return options.body.get("action") === "jluxe_session"
      ? json({ success: true, data: {} })
      : json(
          { success: false, data: { code: "jluxe_cart_invalid_nonce" } },
          403,
        );
  };
  assert.ok((await cartRequest("remove", { key: "test" })).error);
  assert.equal(calls, 2);
});

test("R22 network, malformed JSON, 5xx and stock rejections are never automatically replayed", async () => {
  for (const failure of [
    () => {
      throw new TypeError("Network failed after an unknown commit");
    },
    () => new Response("not JSON", { status: 200 }),
    () =>
      json({ success: false, data: { message: "Server unavailable" } }, 500),
    () => json({ success: false, data: { message: "Stock limit" } }, 400),
  ]) {
    settings();
    const { cartRequest } = await freshCart();
    const operations = [];
    globalThis.fetch = async (_url, options) => {
      operations.push(options.body.get("op"));
      return failure();
    };
    assert.ok((await cartRequest("add", { product_id: "51" })).error);
    assert.equal(operations.filter(op => op === "add").length, 1);
    assert.ok(operations.slice(1).every(op => op === "get"), "only a read-only reconciliation may follow an ambiguous write");
    globalThis.fetch = async () => json({ success: true, data: cartData(2) });
    assert.equal(
      (await cartRequest("get")).snapshot.itemCount,
      2,
      "queue still works after a failed mutation",
    );
  }
});

test("R22 simultaneous forced session refreshes share one in-flight request", async () => {
  settings();
  let calls = 0,
    release;
  globalThis.fetch = () => {
    calls++;
    return new Promise((resolve) => {
      release = resolve;
    });
  };
  const first = getSession(true);
  const second = getSession(true);
  const third = getSession();
  assert.equal(first, second);
  assert.equal(second, third);
  assert.equal(calls, 1);
  release(json({ success: true, data: { cartNonce: "shared" } }));
  assert.deepEqual(
    await Promise.all([first, second, third]),
    Array(3).fill({ cartNonce: "shared" }),
  );
});

test("R22 three cart consumers refresh once per event and ignore an older read after a newer snapshot", async () => {
  const instance = dom();
  instance.window.JLuxeThemeSettings.cart.initialCount = 3;
  const { u: useCart } = await freshCart();
  let calls = 0,
    release;
  globalThis.fetch = async () => {
    calls++;
    if (calls === 3)
      return new Promise((resolve) => {
        release = resolve;
      });
    return json({ success: true, data: cartData(calls) });
  };
  function Consumer() {
    const { snapshot } = useCart();
    return React.createElement("output", null, snapshot.itemCount);
  }
  const root = createRoot(document.getElementById("root"));
  disposers.push(() => act(() => root.unmount()));
  await act(async () => {
    root.render(
      React.createElement(
        React.Fragment,
        null,
        ...Array.from({ length: 3 }, (_, i) =>
          React.createElement(Consumer, { key: i }),
        ),
      ),
    );
  });
  assert.equal(calls, 1, "initial read is shared");
  await act(async () => {
    window.dispatchEvent(new window.CustomEvent("jluxe:cart-updated"));
  });
  assert.equal(calls, 2, "one refresh, not one per subscriber");
  await act(async () => {
    window.dispatchEvent(
      new window.CustomEvent("jluxe:cart-updated", {
        detail: { itemCount: 77 },
      }),
    );
  });
  assert.equal(
    calls,
    3,
    "an incomplete snapshot is re-fetched instead of published",
  );
  await act(async () => {
    window.dispatchEvent(
      new window.CustomEvent("jluxe:cart-updated", { detail: cartData(9) }),
    );
  });
  await act(async () => {
    release(json({ success: true, data: cartData(3) }));
  });
  assert.deepEqual(
    [...instance.window.document.querySelectorAll("output")].map(
      (output) => output.textContent,
    ),
    ["9", "9", "9"],
  );
  assert.equal(calls, 3, "complete snapshot does not need a redundant request");
});

test("R343 drawer removal updates immediately, reconciles on a network timeout, and accepts WooCommerce truth on success", async () => {
  const instance = dom();
  instance.window.JLuxeThemeSettings.cart.initialCount = 3;
  const { u: useCart, cartRequest } = await freshCart();
  const before = {
    ...cartData(3),
    items: [
      { key: "line-1", qty: 2, name: "First product" },
      { key: "line-2", qty: 1, name: "Second product" },
    ],
  };
  const afterQueuedUpdate = {
    ...before,
    items: [{ ...before.items[0], qty: 3 }, before.items[1]],
    itemCount: 4,
  };
  let signalQueuedUpdate;
  const queuedUpdateStarted = new Promise((resolve) => {
    signalQueuedUpdate = resolve;
  });
  let releaseQueuedUpdate;
  let signalRemoveStarted;
  const removeStarted = new Promise((resolve) => {
    signalRemoveStarted = resolve;
  });
  let rejectFirstRemove;
  let removals = 0;
  globalThis.fetch = async (_url, options) => {
    const operation = options.body.get("op");
    if (operation === "get") return json({ success: true, data: removals ? afterQueuedUpdate : before });
    if (operation === "update_qty") {
      signalQueuedUpdate();
      return new Promise((resolve) => {
        releaseQueuedUpdate = resolve;
      });
    }
    if (operation !== "remove") throw new Error(`Unexpected cart operation ${operation}`);
    removals++;
    if (removals === 1) {
      signalRemoveStarted();
      return new Promise((_resolve, reject) => {
        rejectFirstRemove = reject;
      });
    }
    return json({
      success: true,
      data: {
        ...afterQueuedUpdate,
        items: [afterQueuedUpdate.items[1]],
        itemCount: 1,
        subtotalHtml: "updated by WooCommerce",
      },
    });
  };
  let currentCart;
  function Consumer() {
    currentCart = useCart();
    const { snapshot, loading, error } = currentCart;
    return React.createElement(
      "output",
      null,
      `${snapshot.itemCount}|${snapshot.items.map((item) => item.key).join(",")}|${loading ? "busy" : "idle"}|${error ?? ""}`,
    );
  }
  const root = createRoot(document.getElementById("root"));
  disposers.push(() => act(() => root.unmount()));
  await act(async () => {
    root.render(React.createElement(Consumer));
  });
  assert.equal(document.querySelector("output")?.textContent, "3|line-1,line-2|idle|");

  const queuedUpdate = cartRequest("update_qty", { key: "line-1", qty: "3" });
  await queuedUpdateStarted;
  let failedRemove;
  await act(async () => {
    failedRemove = currentCart.removeItem("line-1");
    await Promise.resolve();
  });
  assert.equal(
    document.querySelector("output")?.textContent,
    "1|line-2|busy|",
    "the selected row and its quantity disappear immediately even while an earlier WooCommerce mutation is queued",
  );
  await act(async () => {
    releaseQueuedUpdate(json({ success: true, data: afterQueuedUpdate }));
    await queuedUpdate;
    await removeStarted;
  });
  assert.equal(
    document.querySelector("output")?.textContent,
    "1|line-2|busy|",
    "a newer queued cart snapshot cannot reinsert the row or clear the pending remove state",
  );
  await act(async () => {
    rejectFirstRemove(new TypeError("simulated request timeout"));
    await failedRemove;
  });
  assert.equal(
    document.querySelector("output")?.textContent,
    "4|line-1,line-2|idle|نتیجهٔ درخواست قبلی تأیید نشد؛ آخرین وضعیت سبد دریافت شد. پیش از ادامه، سبد را بررسی کنید.",
    "an ambiguous transport failure reads the newest confirmed snapshot, reports the error and is never treated as success",
  );

  await act(async () => {
    await currentCart.removeItem("line-1");
  });
  assert.equal(
    document.querySelector("output")?.textContent,
    "1|line-2|idle|",
    "a successful reply replaces the optimistic view with WooCommerce's current cart",
  );
  assert.equal(removals, 2, "each intentional remove sends exactly one server mutation");
});

const tracker = fs.readFileSync(
  new URL("../assets/js/order-tracking.js", import.meta.url),
  "utf8",
);
const utils = fs.readFileSync(
  new URL("../assets/js/storefront-utils.js", import.meta.url),
  "utf8",
);
function trackingDom() {
  const instance = dom('<div id="jluxe-track-order-app"></div>');
  const win = instance.window;
  const browserErrors = [];
  win.addEventListener("error", (event) => {
    browserErrors.push(event.error?.message || event.message);
  });
  disposers.push(() =>
    assert.deepEqual(
      browserErrors,
      [],
      "tracking script must not leave uncaught browser errors",
    ),
  );
  win.JLuxeOrderTracking = {
    endpoint: base + "?rest_route=/jluxe/v1/order-track",
    sessionUrl: base + "wp-admin/admin-ajax.php",
    storeUrl: base + "catalog/",
    accountUrl: base + "native-account/",
  };
  win.localStorage.setItem(
    "jluxe_track_last_order_number",
    "old-private-order",
  );
  win.eval(utils);
  win.eval(tracker);
  win.document.dispatchEvent(new win.Event("DOMContentLoaded"));
  return instance;
}
function submitTracking(win) {
  win.document.getElementById("jto-order-number").value = "۵۱";
  win.document.getElementById("jto-phone").value = "۰۹۱۲۰۰۰۰۰۰۰";
  win.document
    .getElementById("jto-search-form")
    .dispatchEvent(
      new win.Event("submit", { bubbles: true, cancelable: true }),
    );
}
function trackingResult(win) {
  return new Promise((resolve, reject) => {
    const observer = new win.MutationObserver(() => {
      if (win.document.querySelector("#jto-back-to-search, #jto-retry-btn")) {
        observer.disconnect();
        clearTimeout(timeout);
        resolve();
      }
    });
    const timeout = setTimeout(() => {
      observer.disconnect();
      reject(new Error("Tracking result not rendered"));
    }, 2000);
    observer.observe(win.document.getElementById("jluxe-track-order-app"), {
      childList: true,
      subtree: true,
    });
  });
}
function trackedOrder(access) {
  return {
    success: true,
    data: {
      access,
      order: {
        order_number: "51",
        status_label: "در حال آماده‌سازی",
        total: { formatted: "Secret total" },
        payment_method: "Secret gateway",
      },
      customer: {
        full_name: "Private Customer <img src=x onerror=alert(1)>",
        address: "Private Address",
        phone: "09120000000",
      },
      timeline: {
        is_cancelled: false,
        current_step: 3,
        step_count: 4,
        steps: [
          { step: 1, label: "پرداخت", done: true, active: false },
          { step: 2, label: "آماده‌سازی", done: true, active: false },
          { step: 3, label: "ارسال", done: false, active: true },
          { step: 4, label: "تکمیل", done: false, active: false },
        ],
      },
      shipping: {
        shipping_method: "پست پیشتاز",
        tracking_code: "12345678901234567890",
        shipping_company: "پست",
        tracking_url: "https://tracking.post.ir/?id=12345678901234567890",
        requires_captcha: true,
        shipping_note: "مرسوله تحویل پست شد",
      },
      items: [
        {
          product_name: "Private Product",
          quantity: 1,
          subtotal: { formatted: "Secret price" },
        },
      ],
    },
  };
}

test("R21 phone-matched tracking shows timeline and limited shipment data while keeping personal details private", async () => {
  const { window: win } = trackingDom();
  const calls = [];
  win.fetch = async (url, options) => {
    calls.push({ url, options });
    return url.includes("admin-ajax.php")
      ? json({ success: true, data: { restNonce: "" } })
      : json(trackedOrder("status_only"));
  };
  assert.equal(win.document.getElementById("jto-order-number").value, "");
  const completed = trackingResult(win);
  submitTracking(win);
  submitTracking(win); // Enter while the submit button is busy cannot issue a second search.
  await completed;
  assert.equal(calls.length, 2);
  const last = calls.at(-1);
  assert.equal(last.options.method, "POST");
  assert.equal(last.options.cache, "no-store");
  assert.equal(
    new URL(last.url).searchParams.get("rest_route"),
    "/jluxe/v1/order-track",
  );
  assert.equal(new URL(last.url).searchParams.has("phone"), false);
  assert.deepEqual(JSON.parse(last.options.body), {
    order_number: "51",
    phone: "9120000000",
  });
  const result = win.document.getElementById("jto-result-area");
  assert.doesNotMatch(result.textContent, /Private|Secret/);
  assert.match(result.textContent, /آماده‌سازی|ارسال/);
  assert.match(result.textContent, /پست پیشتاز|مرسوله تحویل پست شد|کپچا/);
  assert.match(result.textContent, /۱۲۳۴۵۶۷۸۹۰۱۲۳۴۵۶۷۸۹۰/);
  assert.equal(result.querySelectorAll(".jto-timeline__step").length, 4);
  assert.equal(result.querySelector('.jto-timeline__step[aria-current="step"] .jto-timeline__label').textContent, "ارسال");
  assert.equal(
    result.querySelector(".jto-carrier-link").href,
    "https://tracking.post.ir/?id=12345678901234567890",
  );
  assert.equal(
    result.querySelector(".jto-captcha-note a").href,
    "https://tracking.post.ir/",
  );
  assert.equal(result.querySelector("a").href, base + "native-account/?redirect_to=" + encodeURIComponent(base));
  assert.equal(win.localStorage.length, 0);
});

test("R21 Tipax tracking uses its official English tracking route", async () => {
  const { window: win } = trackingDom();
  win.fetch = async (url) => {
    if (url.includes("admin-ajax.php"))
      return json({ success: true, data: { restNonce: "" } });
    const payload = trackedOrder("status_only");
    payload.data.shipping.shipping_company = "تیپاکس";
    payload.data.shipping.tracking_url = "";
    return json(payload);
  };
  const completed = trackingResult(win);
  submitTracking(win);
  await completed;
  assert.equal(
    win.document.querySelector(".jto-carrier-link").href,
    "https://tipaxco.com/en/tracking",
  );
});

test("R21 postal fallback uses the official code-prefilled route and offers manual CAPTCHA entry", async () => {
  const { window: win } = trackingDom();
  win.fetch = async (url) => {
    if (url.includes("admin-ajax.php"))
      return json({ success: true, data: { restNonce: "" } });
    const payload = trackedOrder("status_only");
    payload.data.shipping.shipping_company = "شرکت پست";
    payload.data.shipping.tracking_url = "";
    return json(payload);
  };
  const completed = trackingResult(win);
  submitTracking(win);
  await completed;
  const result = win.document.getElementById("jto-result-area");
  assert.equal(
    result.querySelector(".jto-carrier-link").href,
    "https://tracking.post.ir/?id=12345678901234567890",
  );
  assert.match(result.querySelector(".jto-captcha-note").textContent, /کپچا/);
  assert.equal(
    result.querySelector(".jto-captcha-note a").href,
    "https://tracking.post.ir/",
  );
});

test("R21 terminal and unknown statuses never render fake shipment progress", async () => {
  for (const terminal of [true, false]) {
    const { window: win } = trackingDom();
    win.fetch = async (url) =>
      url.includes("admin-ajax.php")
        ? json({ success: true, data: { restNonce: "" } })
        : (() => {
            const payload = trackedOrder("status_only");
            payload.data.order.status_label = terminal ? "پرداخت ناموفق" : "وضعیت سفارشی";
            payload.data.timeline = {
              is_cancelled: terminal,
              cancel_label: terminal ? "پرداخت ناموفق" : null,
              current_step: 0,
              step_count: 4,
              steps: payload.data.timeline.steps.map((step) => ({
                ...step,
                done: false,
                active: false,
              })),
            };
            payload.data.shipping = {};
            return json(payload);
          })();
    const completed = trackingResult(win);
    submitTracking(win);
    await completed;
    const result = win.document.getElementById("jto-result-area");
    assert.equal(result.querySelector(".jto-timeline"), null);
    assert.equal(result.querySelector(".jto-terminal-status") !== null, terminal);
    assert.equal(result.querySelector('[class*="bg-default-300"]'), null);
    if (!terminal) assert.match(result.textContent, /به‌روزرسانی ووکامرس/);
  }
});

test("R21 owner view uses a fresh REST nonce, escapes markup and clears private results on pagehide", async () => {
  const { window: win } = trackingDom();
  let nonce;
  win.fetch = async (url, options) => {
    if (url.includes("admin-ajax.php"))
      return json({ success: true, data: { restNonce: "fresh-owner-nonce" } });
    nonce = options.headers["X-WP-Nonce"];
    return json(trackedOrder("owner"));
  };
  const completed = trackingResult(win);
  submitTracking(win);
  await completed;
  assert.equal(nonce, "fresh-owner-nonce");
  assert.match(
    win.document.getElementById("jto-result-area").textContent,
    /Private Customer|Private Product/,
  );
  assert.equal(
    win.document.querySelector("[onerror]"),
    null,
    "customer markup is displayed as text, never executable HTML",
  );
  win.dispatchEvent(new win.Event("pagehide"));
  assert.doesNotMatch(
    win.document.body.textContent,
    /Private|private-tracking-token|Secret/,
  );
  assert.equal(win.document.getElementById("jto-phone").value, "");
  assert.equal(win.localStorage.length, 0);
});

test("R21 a late private response cannot repopulate a page cleared for browser history", async () => {
  const { window: win } = trackingDom();
  let release, started;
  const received = new Promise((resolve) => {
    started = resolve;
  });
  win.fetch = async (url) => {
    if (url.includes("admin-ajax.php"))
      return json({ success: true, data: { restNonce: "fresh" } });
    started();
    return new Promise((resolve) => {
      release = resolve;
    });
  };
  submitTracking(win);
  await received;
  win.dispatchEvent(new win.Event("pagehide"));
  release(json(trackedOrder("owner")));
  await nextTurn();
  assert.equal(win.document.getElementById("jto-result-area").textContent, "");
});

test("R23 a React render crash retains the server's native login fallback", async () => {
  dom(
    '<div id="root" data-jluxe-island="auth-page"><a href="/store/wp-login.php">ورود استاندارد</a></div>',
  );
  const element = document.getElementById("root");
  let errors = 0,
    dispose;
  console.error = () => {};
  document.addEventListener("jluxe:load-error", () => errors++);
  function Broken() {
    throw new Error("fixture render failure");
  }
  await act(async () => {
    dispose = await mountIsland(element, () =>
      Promise.resolve({ default: Broken }),
    );
  });
  disposers.push(() => act(dispose));
  assert.equal(errors, 1);
  assert.equal(
    element.querySelector('[role="alert"] a').href,
    base + "wp-login.php",
  );
  assert.match(element.textContent, /بارگذاری این بخش ممکن نشد/);
});

test("R23 a failed lazy import keeps a working native cart link", async () => {
  dom('<div id="root" data-jluxe-island="mini-cart"></div>');
  console.error = () => {};
  const element = document.getElementById("root");
  await mountIsland(element, () =>
    Promise.reject(new Error("missing deployment chunk")),
  );
  assert.equal(
    element.querySelector('[role="alert"] a').href,
    base + "basket/",
  );
});

test("R23 unsupported animation APIs do not block islands, and reduced motion avoids Lenis", async () => {
  let constructed = 0;
  console.warn = () => {};
  class BrokenLenis {
    constructor() {
      constructed++;
      throw new Error("ResizeObserver unavailable");
    }
  }
  const desktop = (overrides = {}) => ({
    matchMedia: (q) => ({
      matches: q.includes("reduced-motion")
        ? Boolean(overrides.reduced)
        : !overrides.touch,
    }),
    navigator: { connection: { saveData: Boolean(overrides.saveData) } },
    addEventListener() {},
  });
  assert.equal(await startSmoothScrolling(desktop(), BrokenLenis), null);
  assert.equal(constructed, 1, "a desktop tries Lenis and survives its failure");
  await startSmoothScrolling(desktop({ reduced: true }), BrokenLenis);
  await startSmoothScrolling({}, BrokenLenis);
  assert.equal(constructed, 1);
});

test("R88 touch devices and Save-Data never download or start Lenis", async () => {
  const win = (touch, saveData = false, reduced = false) => ({
    matchMedia: (q) => ({
      matches: q.includes("reduced-motion") ? reduced : !touch,
    }),
    navigator: { connection: { saveData } },
    listeners: [],
    addEventListener(type, fn) {
      this.listeners.push(type);
    },
  });
  let loads = 0;
  class FakeLenis {
    constructor(opts) {
      this.opts = opts;
    }
    destroy() {}
  }
  const loader = () => {
    loads++;
    return Promise.resolve(FakeLenis);
  };
  assert.equal(shouldSmoothScroll(win(true)), false);
  assert.equal(await startSmoothScrolling(win(true), loader), null);
  assert.equal(await startSmoothScrolling(win(false, true), loader), null);
  assert.equal(await startSmoothScrolling(win(false, false, true), loader), null);
  assert.equal(loads, 0, "the lazy chunk is never requested on touch / Save-Data / reduced motion");
  const desktop = win(false);
  const lenis = await startSmoothScrolling(desktop, loader);
  assert.equal(loads, 1);
  assert.ok(lenis instanceof FakeLenis);
  assert.deepEqual(lenis.opts, { autoRaf: true });
  assert.deepEqual(desktop.listeners, ["pagehide"], "destroyed on pagehide");
  const failing = await startSmoothScrolling(win(false), () =>
    Promise.reject(new Error("chunk failed")),
  );
  assert.equal(failing, null, "a failed chunk keeps native scrolling");
});

test("R88 Lenis is no longer in the main bundle — it is a lazy chunk", () => {
  const main = fs.readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  assert.ok(!/^import\s+Lenis/m.test(main), "no static Lenis import in main.js");
  assert.match(main, /import\("lenis"\)/);
  const manifest = JSON.parse(
    fs.readFileSync(new URL("../assets/compiled/manifest.json", import.meta.url), "utf8"),
  );
  const entry = manifest["src/main.js"];
  assert.ok(entry.dynamicImports?.some((k) => /lenis/.test(k)), "lenis is a dynamic import of the entry");
});

test("R184 the optional assistant waits until after page load and stays outside the initial shell budget", () => {
  const root = new URL("../assets/compiled/", import.meta.url);
  const manifest = JSON.parse(fs.readFileSync(new URL("manifest.json", root), "utf8"));
  const entry = manifest["src/main.js"];
  const mainSource = fs.readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  const initialIslands = [
    "src/islands/Header.js",
    "src/islands/MegaMenu.js",
    "src/islands/MiniCart.js",
    "src/islands/CategoryDrawer.js",
    "src/islands/MobileNav.js",
  ];
  const routeIslands = [
    "src/islands/Footer.js",
    "src/islands/AuthPage.jsx",
    "src/islands/CategoriesBrowser.js",
  ];
  const optionalIslands = ["src/islands/AiAssistant.js"];
  const retiredMockIslands = [
    "src/islands/ProductDetails.js",
    "src/islands/ShopArchive.js",
    "src/islands/CartCheckout.js",
  ];
  assert.doesNotMatch(mainSource, /ProductDetails\.js|ShopArchive\.js|CartCheckout\.js|product-details-demo|shop-archive-demo|cart-checkout-demo/);
  assert.ok(retiredMockIslands.every((key) => !manifest[key]), "mock storefront files are not compiled as theme entry points");
  assert.match(
    mainSource,
    /if \(name === "ai-assistant"\)[\s\S]*?if \(!window\.JLuxeThemeSettings\?\.aiAssistant\?\.enabled\) continue;[\s\S]*?document\.readyState === "complete"[\s\S]*?window\.addEventListener\("load", mountAssistant, \{ once: true \}\);[\s\S]*?continue;/,
    "the assistant is skipped when disabled and otherwise mounted only after load",
  );
  const visit = (key, seen) => {
    if (seen.has(key)) return;
    assert.ok(manifest[key], `manifest entry exists for ${key}`);
    seen.add(key);
    for (const dependency of manifest[key].imports ?? []) visit(dependency, seen);
  };
  const closure = new Set();
  visit("src/main.js", closure);
  for (const key of initialIslands) visit(key, closure);

  for (const key of [
    "src/islands/MegaMenuClickToggle.js",
    "src/islands/MegaMenuPanel.js",
  ]) {
    assert.ok(entry.dynamicImports?.includes(key), `${key} loads on menu interaction`);
    assert.ok(!closure.has(key), `${key} stays outside the initial home closure`);
  }

  const jsFiles = [...closure]
    .map((key) => manifest[key]?.file)
    .filter((file) => file?.endsWith(".js"));
  assert.equal(jsFiles.length, 10, `initial home closure: ${jsFiles.join(", ")}`);
  const gzipBytes = jsFiles.reduce(
    (sum, file) => sum + gzipSync(fs.readFileSync(new URL(file, root))).length,
    0,
  );
  // Includes the shared reactive auth subscription, fresh-session publication,
  // and the small optimistic cart-count preview (prices remain server-confirmed).
  // Keep the initial closure within 101.1 kB after the 40px MiniCart touch
  // targets, safe-area footer, and direct cart-drawer checkout actions;
  // discovery UI/CSS and assistant UI stay out of this island.
  assert.ok(gzipBytes >= 90_000 && gzipBytes < 101_100, `gzip closure is ${gzipBytes} bytes`);

  const staticClosure = new Set();
  visit("src/main.js", staticClosure);
  for (const key of [...routeIslands, ...optionalIslands]) {
    assert.ok(entry.dynamicImports?.includes(key), `${key} remains a dynamic island entry`);
    assert.ok(!closure.has(key), `${key} is outside the initial home closure`);
  }
  assert.ok(staticClosure.has("src/main.js"));
  assert.ok([...routeIslands, ...optionalIslands].every((key) => !staticClosure.has(key)));
});

test("R170 compiled shared UI and shell islands evaluate without cross-chunk ESM cycles", async () => {
  const root = new URL("../assets/compiled/", import.meta.url);
  const manifest = JSON.parse(fs.readFileSync(new URL("manifest.json", root), "utf8"));
  const shellIslands = [
    "src/islands/Header.js",
    "src/islands/Footer.js",
    "src/islands/MobileNav.js",
    "src/islands/MegaMenu.js",
    "src/islands/MiniCart.js",
    "src/islands/CategoryDrawer.js",
  ];
  for (const key of shellIslands) {
    assert.ok(manifest[key]?.file, `compiled entry exists for ${key}`);
    const loaded = await import(new URL(manifest[key].file, root));
    assert.ok(loaded && Object.keys(loaded).length, `${key} exports its initialized island`);
  }
});

// Run both ACTUAL classic form-preparation blocks, not a duplicate implementation.
test("R26 classic product and picker requests strip the native auto-add flag without altering fallback forms", () => {
  const instance = dom(
    '<body class="single-product"><form class="cart" data-product_id="51"><input name="add-to-cart" value="51"><input name="variation_id" value="52"><input name="attribute_color" value="red"><input name="engraving" value="custom text"><input type="number" name="quantity" value="1" min="1" max="2"><button value="51">Add</button></form></body>',
  );
  const form = instance.window.document.querySelector("form");
  const source = fs.readFileSync(
    new URL("../assets/js/woocommerce.js", import.meta.url),
    "utf8",
  );
  const positions = [
    ...source.matchAll(/var formData = new FormData\(form\);/g),
  ].map((match) => match.index);
  assert.equal(positions.length, 2);
  const cart = { nonce: "fresh", ajaxUrl: base + "wp-admin/admin-ajax.php" };
  for (const start of positions) {
    const requestStart = source.indexOf("\n\t\twindow.jluxeCartPost(", start);
    const progressStart = source.indexOf("\n\t\tvar operation = window.jluxeBeginProductAdd", start);
    const end = progressStart > start ? Math.min(requestStart, progressStart) : requestStart;
    assert.ok(end > start);
    const result = vm.runInNewContext(
      `(function(){ ${source.slice(start, end)} return formData; })()`,
      {
        FormData: instance.window.FormData,
        document: instance.window.document,
        form,
        cart,
        cartCfg: cart,
        button: form.querySelector("button"),
        addButton: form.querySelector("button"),
        pickerFromSuggested: false,
        pickerSuggestedContext: "",
      },
    );
    assert.equal(result.has("add-to-cart"), false);
    assert.equal(result.get("action"), "jluxe_cart");
    assert.equal(result.get("product_id"), "51");
    assert.equal(result.get("include_suggested"), "0", "suggestions load on a separate background snapshot so product-add responses stay fast");
    assert.equal(result.get("variation_id"), "52");
    assert.equal(result.get("attribute_color"), "red");
    assert.equal(result.get("engraving"), "custom text");
    assert.equal(result.get("quantity"), "1", "the AJAX protocol submits the real requested quantity, not the stock maximum");
  }
  const pickerStart = positions[1];
  const pickerEnd = source.indexOf("\n\t\twindow.jluxeCartPost(", pickerStart);
  const suggestedFormData = vm.runInNewContext(
    `(function(){ ${source.slice(pickerStart, pickerEnd)} return formData; })()`,
    {
      FormData: instance.window.FormData,
      document: instance.window.document,
      form,
      cart,
      addButton: form.querySelector("button"),
      pickerFromSuggested: true,
      pickerSuggestedContext: "500",
    },
  );
  assert.equal(suggestedFormData.get("pa_context_id"), "500", "a suggested variation carries its original modal context for a server refresh");
  assert.equal(suggestedFormData.get("include_suggested"), "1", "a suggestion-modal add on the single-product page remains an approved recommendation context");
  assert.equal(suggestedFormData.get("quantity"), "1", "the picker also preserves the actual quantity field");
  assert.equal(
    form.querySelector('[name="add-to-cart"]').value,
    "51",
    "the native/no-JS form is unchanged",
  );
});

test("R88 low-memory or Save-Data devices get html.jluxe-lite; others do not", () => {
  const make = (navigator) => {
    const d = new JSDOM("<!doctype html><html><body></body></html>");
    disposers.push(() => d.window.close());
    Object.defineProperty(d.window, "navigator", { value: navigator });
    return d.window;
  };
  for (const [nav, expected] of [
    [{ deviceMemory: 2 }, true],
    [{ deviceMemory: 1 }, true],
    [{ deviceMemory: 4 }, false],
    [{ connection: { saveData: true }, deviceMemory: 8 }, true],
    [{}, false],
  ]) {
    const win = make(nav);
    assert.equal(markLiteDevice(win), expected, JSON.stringify(nav));
    assert.equal(win.document.documentElement.classList.contains("jluxe-lite"), expected);
  }
  assert.equal(markLiteDevice({}), false, "never throws without a document");
});

test("R88 CSS budget: blur is capped on touch, removed in lite mode, and the dead !container utility is gone", () => {
  const css = fs.readFileSync(new URL("../src/styles/storefront.css", import.meta.url), "utf8");
  assert.ok(!css.includes(".\\!container"), "Tailwind picked up `if (!container)` from JS — dead rules removed");
  assert.match(css, /@media \(hover: none\) and \(pointer: coarse\) \{\s*\.backdrop-blur-xl,\s*\.backdrop-blur-md \{\s*--tw-backdrop-blur: blur\(8px\);/);
  assert.match(css, /html\.jluxe-lite \.backdrop-blur-xl,[\s\S]*?backdrop-filter: none;/);
  assert.match(css, /@media \(prefers-reduced-transparency: reduce\)/);
  const important = (css.match(/!important/g) || []).length;
  assert.ok(important <= 84, `!important budget: ${important}; the single allowance above the 83 baseline is WooCommerce's inline opacity:0 on the default product gallery`);
  const style = fs.readFileSync(new URL("../style.css", import.meta.url), "utf8");
  assert.ok(!/jluxe-mobile-price-card \{[^}]*backdrop-filter/.test(style), "no blur behind the 96%-opaque sticky price card");
  const header = fs.readFileSync(new URL("../header.php", import.meta.url), "utf8");
  assert.match(header, /jluxe-header-bar border-b/);
});

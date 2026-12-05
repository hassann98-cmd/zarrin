import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {
  normalizeDigits,
  normalizePhone,
  buildFilterUrl,
} from "../src/lib/input.js";
import {
  restUrl,
  siteUrl,
  siteLink,
  getSession,
  restRequest,
  restStreamRequest,
  dedupeGet,
  resetDedupeGet,
} from "../src/lib/api.js";
import { fetchLiveSearch } from "../src/lib/live-search.js";

const root = "https://shop.test/store/";
function settings() {
  globalThis.window = {
    location: { href: root + "customer-zone/" },
    JLuxeThemeSettings: {
      urls: {
        home: root,
        shop: root + "catalog/",
        dashboard: root + "members/",
        lost_password: root + "customer-zone/lost-password/",
      },
      rest: {
        root: root + "wp-json/jluxe/v1/",
        sessionUrl: root + "wp-admin/admin-ajax.php",
      },
      auth: { isLoggedIn: false },
    },
  };
}
settings();

test("R12 Persian/Arabic digits and strict mobile normalization match PHP", () => {
  assert.equal(normalizeDigits("کد ۱۲۳۴۵۶ / ١٢٣٤٥٦"), "کد 123456 / 123456");
  for (const phone of [
    "09120000000",
    "۰۹۱۲۰۰۰۰۰۰۰",
    "٠٩١٢٠٠٠٠٠٠٠",
    "+98 (912) 000-0000",
    "00989120000000",
    "989120000000",
    "9120000000",
  ]) {
    assert.equal(normalizePhone(phone), "9120000000");
  }
  for (const phone of [
    "abc09120000000",
    "12309120000000",
    "009909120000000",
    "9120000000extra",
    "۱۲۳۴",
    "02112345678",
  ])
    assert.equal(normalizePhone(phone), "");
});

test("R09 REST resolver supports a subdirectory and pretty permalinks", () => {
  assert.equal(
    restUrl("/auth/login", root + "wp-json/jluxe/v1/"),
    root + "wp-json/jluxe/v1/auth/login",
  );
});

test("R09 REST resolver preserves plain rest_route URLs", () => {
  const url = new URL(
    restUrl("assistant/ticket", root + "?rest_route=/jluxe/v1/&lang=fa"),
  );
  assert.equal(url.pathname, "/store/");
  assert.equal(
    url.searchParams.get("rest_route"),
    "/jluxe/v1/assistant/ticket",
  );
  assert.equal(url.searchParams.get("lang"), "fa");
});

test("R09 configured account links and site-relative navigation retain installation path", () => {
  settings();
  assert.equal(siteUrl("dashboard"), root + "members/");
  assert.equal(
    siteLink("/guide/?section=payment"),
    root + "guide/?section=payment",
  );
  assert.equal(siteLink("/store/guide/"), root + "guide/");
  assert.equal(
    siteLink("https://other.test/guide/"),
    "https://other.test/guide/",
  );
  assert.equal(siteLink("#reviews"), "#reviews");
});

test("R87 raw route slugs follow the addresses configured in theme settings", () => {
  settings();
  window.JLuxeThemeSettings.urls.track_order = root + "order-status/";
  assert.equal(siteLink("/track-order/"), root + "order-status/");
  assert.equal(siteLink("/track-order"), root + "order-status/");
  assert.equal(siteLink("/store/track-order/"), root + "order-status/");
  assert.equal(siteLink("/shop/"), root + "catalog/");
  assert.equal(siteLink("/%D9%81%D8%B1%D9%88%D8%B4%DA%AF%D8%A7%D9%87/"), root + "catalog/");
  // Query strings, deeper paths and unknown slugs keep the old behaviour.
  assert.equal(siteLink("/track-order/?id=5"), root + "track-order/?id=5");
  assert.equal(siteLink("/shop/rings/"), root + "shop/rings/");
  assert.equal(siteLink("/faq/"), root + "faq/");
  // No configured address: fall back to the installation-relative path.
  delete window.JLuxeThemeSettings.urls.track_order;
  assert.equal(siteLink("/track-order/"), root + "track-order/");
  settings();
});

test("R17 category AND brand AND other filters are retained while pagination resets", () => {
  const url = new URL(
    buildFilterUrl(
      root + "catalog/",
      root + "catalog/page/4/?orderby=price&on_sale=1&filter_color=red&paged=4",
      {
        product_cat: "rings",
        product_brand: "zarrin",
        min_price: "1000000",
        max_price: "2000000",
        filter_stock: "instock",
      },
    ),
  );
  assert.equal(url.pathname, "/store/catalog/");
  for (const [key, value] of Object.entries({
    product_cat: "rings",
    product_brand: "zarrin",
    min_price: "1000000",
    max_price: "2000000",
    filter_stock: "instock",
    on_sale: "1",
    orderby: "price",
    filter_color: "red",
  }))
    assert.equal(url.searchParams.get(key), value);
  assert.equal(url.searchParams.has("paged"), false);
});

test("R17 explicitly clearing a filter does not restore its previous value", () => {
  const url = new URL(
    buildFilterUrl(
      root + "?post_type=product",
      root + "?post_type=product&on_sale=1",
      { product_cat: "", on_sale: "" },
    ),
  );
  assert.equal(url.searchParams.get("post_type"), "product");
  assert.equal(url.searchParams.has("on_sale"), false);
  assert.equal(url.searchParams.has("product_cat"), false);
});

const checkoutSource = fs.readFileSync(new URL("../assets/js/woocommerce.js", import.meta.url), "utf8");
test("the standard checkout has no theme-owned stage state machine or gateway auto-selection override", () => {
  const fields = fs.readFileSync(new URL("../inc/woocommerce/checkout-fields.php", import.meta.url), "utf8");
  const hooks = fs.readFileSync(new URL("../inc/woocommerce/hooks.php", import.meta.url), "utf8");
  assert.match(fields, /function jluxe_validate_checkout_iran_city_province/);
  assert.match(fields, /function jluxe_validate_required_checkout_postcode_for_post_shipping/);
  assert.match(hooks, /jluxe_validate_checkout_iran_city_province/);
  assert.match(hooks, /jluxe_validate_required_checkout_postcode_for_post_shipping/);
  assert.doesNotMatch(checkoutSource, /currentStep|applyStepVisibility|hasShippingMethodSelected|jluxeManualPaymentMethod|data-jluxe-checkout-next/);
  assert.doesNotMatch(checkoutSource, /checkout-guided|checkout-map/);
});

test("dedupeGet shares one fetch between concurrent same-key callers and caches within ttl", async () => {
  resetDedupeGet();
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    return { items: ["a", "b"] };
  };
  const [r1, r2, r3] = await Promise.all([
    dedupeGet("home:data", fetcher),
    dedupeGet("home:data", fetcher),
    dedupeGet("home:data", fetcher),
  ]);
  assert.equal(calls, 1, "concurrent same-key callers share a single fetch");
  assert.deepEqual(r1, r2);
  assert.deepEqual(r3, { items: ["a", "b"] });

  assert.deepEqual(await dedupeGet("home:data", fetcher), {
    items: ["a", "b"],
  });
  assert.equal(calls, 1, "resolved value is cached within ttl");

  const other = await dedupeGet("other:key", async () => {
    calls += 1;
    return { ok: true };
  });
  assert.deepEqual(other, { ok: true });
  assert.equal(calls, 2, "a different key triggers its own fetch");

  resetDedupeGet();
  await dedupeGet("home:data", fetcher);
  assert.equal(calls, 3, "cache reset forces a fresh fetch");
});

test("R135 live search shares matching header requests but keeps distinct query and nonce keys", async () => {
  resetDedupeGet();
  const originalFetch = globalThis.fetch;
  const responseData = {
    products: [{ id: 7, name: "کتری" }],
    categories: [{ id: 3, name: "لوازم خانه" }],
    brands: [{ id: 5, name: "آوا" }],
  };
  const requests = [];
  globalThis.fetch = async (url) => {
    requests.push(url);
    return { json: async () => responseData };
  };

  try {
    const search = {
      ajaxUrl: "https://shop.test/store/wp-admin/admin-ajax.php",
      nonce: "nonce one",
    };
    const first = fetchLiveSearch(search, "  کتری ");
    const second = fetchLiveSearch(search, "کتری");
    assert.strictEqual(first, second, "same normalized request returns the shared promise");

    const [firstResults, secondResults] = await Promise.all([first, second]);
    assert.deepEqual(firstResults, responseData);
    assert.deepEqual(secondResults, responseData);
    assert.equal(requests.length, 1, "overlapping header islands issue one fetch");
    assert.equal(
      requests[0],
      "https://shop.test/store/wp-admin/admin-ajax.php?action=jluxe_search&nonce=nonce%20one&s=%DA%A9%D8%AA%D8%B1%DB%8C",
    );

    await fetchLiveSearch(search, "کتری");
    assert.equal(requests.length, 1, "the brief data-registry TTL reuses a fresh result");
    await fetchLiveSearch(search, "قوری");
    await fetchLiveSearch({ ...search, nonce: "nonce two" }, "کتری");
    assert.equal(requests.length, 3, "different terms and nonces do not share responses");
  } finally {
    globalThis.fetch = originalFetch;
    resetDedupeGet();
  }
});

test("dedupeGet with ttl zero shares in-flight calls without retaining resolved data", async () => {
  resetDedupeGet();
  let calls = 0;
  let resolveRequest;
  const fetcher = () => {
    calls += 1;
    return new Promise((resolve) => {
      resolveRequest = resolve;
    });
  };

  const first = dedupeGet("live-search", fetcher, { ttl: 0 });
  const second = dedupeGet("live-search", fetcher, { ttl: 0 });
  assert.strictEqual(first, second);
  await Promise.resolve();
  assert.equal(calls, 1);
  resolveRequest("fresh");
  assert.deepEqual(await Promise.all([first, second]), ["fresh", "fresh"]);

  assert.equal(await dedupeGet("live-search", async () => {
    calls += 1;
    return "new";
  }, { ttl: 0 }), "new");
  assert.equal(calls, 2, "TTL zero keeps only the in-flight registry entry");
});

test("dedupeGet bounds resolved entries and does not cache rejections", async () => {
  resetDedupeGet();
  let calls = 0;
  const successful = async () => {
    calls += 1;
    return calls;
  };
  for (let index = 0; index < 129; index += 1) {
    await dedupeGet(`bounded:${index}`, successful);
  }
  await dedupeGet("bounded:0", successful);
  assert.equal(calls, 130, "oldest resolved entries are evicted from the bounded registry");

  const failing = async () => {
    calls += 1;
    throw new Error("network");
  };
  await assert.rejects(dedupeGet("flaky", failing));
  await assert.rejects(dedupeGet("flaky", failing));
  assert.equal(calls, 132, "failed requests are retried, never cached");
});

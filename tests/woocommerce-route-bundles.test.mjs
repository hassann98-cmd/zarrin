import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";

const compiled = (name) => fs.readFileSync(new URL(`../assets/compiled/${name}`, import.meta.url), "utf8");

test("WooCommerce catalog behavior is absent from the shared bundle and works from the conditional archive bundle", () => {
  const shared = compiled("woocommerce.min.js");
  const catalog = compiled("woocommerce.catalog.min.js");
  assert.doesNotMatch(shared, /jluxeEnhanceShopSort|data-jluxe-filter-panel|data-jluxe-pagination-input/);
  assert.match(catalog, /jluxeEnhanceShopSort/);
  assert.match(catalog, /data-jluxe-filter-panel/);
  assert.match(catalog, /data-jluxe-pagination-input/);

  const dom = new JSDOM(`<!doctype html><html><body>
    <div class="jluxe-shop-sort"><select class="orderby"><option value="date">Newest</option><option value="price">Price</option></select><svg aria-hidden="true"></svg></div>
  </body></html>`, { url: "https://shop.test/shop/", runScripts: "outside-only" });
  dom.window.eval(catalog);
  const { document, MouseEvent } = dom.window;
  const wrap = document.querySelector(".jluxe-shop-sort");
  const trigger = wrap.querySelector(".jluxe-sort-trigger");
  assert.ok(trigger, "the catalog bundle enhances the server-rendered sort select");
  assert.equal(wrap.getAttribute("data-jluxe-sort-enhanced"), "1");
  trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  const option = wrap.querySelector('.jluxe-sort-option[data-value="price"]');
  assert.ok(option);
  option.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  assert.equal(wrap.querySelector("select.orderby").value, "price");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  dom.window.close();
});

test("product review and description-gallery handlers are moved out of the shared WooCommerce bundle", () => {
  const shared = compiled("woocommerce.min.js");
  const product = compiled("woocommerce.product.min.js");
  assert.doesNotMatch(shared, /data-jluxe-review-modal|data-jluxe-description-gallery-initialized|data-jluxe-gallery-image/);
  assert.match(product, /data-jluxe-review-modal/);
  assert.match(product, /data-jluxe-description-gallery-initialized/);
  assert.match(product, /data-jluxe-gallery-image/);
});

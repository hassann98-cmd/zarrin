import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const source = read("../assets/js/woocommerce.js");
const pickerMarker = source.indexOf("مودالِ انتخاب سریعِ تنوع");
const pickerStart = source.indexOf("(function () {", pickerMarker);
const pickerEnd = source.indexOf("\n})();\n\n/* @jluxe-bundle:product:start */\n/**\n * توضیحاتِ کوتاهِ محصول", pickerStart);
assert.ok(pickerStart > pickerMarker && pickerEnd > pickerStart);

test("quick variation dependencies load sequentially on first open, share one flight, and can retry a failed asset", async (t) => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><button data-jluxe-quick-variant="700">Choose</button></body></html>', {
    url: "https://shop.test/product/main/",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  t.after(() => dom.window.close());
  const { window } = dom;
  window.eval(read("../assets/js/storefront-utils.js"));
  window.JLuxeThemeSettings = { cart: { ajaxUrl: "/ajax", nonce: "nonce" } };
  window.jluxeWcSettings = {
    variationAssets: {
      underscore: "/assets/underscore.js",
      "wp-util": "/assets/wp-util.js",
      "wc-add-to-cart-variation": "/assets/variation.js",
    },
    variationParams: { i18n_no_matching_variations_text: "No match" },
  };
  window.jluxeBindPriceBox = () => {};
  window.jluxeBindQtyAvailability = () => {};
  const formHtml = '<form class="variations_form" data-product_id="700"><input name="variation_id" value="701"><button class="single_add_to_cart_button" type="button">Add</button></form>';
  window.jluxeCartPost = async (_url, body) => {
    assert.equal(body.get("action"), "jluxe_variation_picker");
    return { success: true, data: { name: "Offer", url: "/offer", image: "/offer.webp", html: formHtml } };
  };

  const injected = [];
  let failNextScript = true;
  const append = window.document.head.appendChild.bind(window.document.head);
  window.document.head.appendChild = (script) => {
    if (script.tagName === "SCRIPT") {
      injected.push(new URL(script.src, window.location.href).pathname);
      queueMicrotask(() => {
        if (failNextScript) {
          failNextScript = false;
          script.onerror(new window.Event("error"));
          return;
        }
        if (script.src.endsWith("underscore.js")) window._ = {};
        if (script.src.endsWith("wp-util.js")) window.wp = { template() {} };
        if (script.src.endsWith("variation.js")) {
          const jquery = () => ({ on() { return this; }, wc_variation_form() { return this; } });
          jquery.fn = { wc_variation_form() {} };
          window.jQuery = jquery;
        }
        script.onload(new window.Event("load"));
      });
    }
    return append(script);
  };

  window.eval(source.slice(pickerStart, pickerEnd + "\n})();".length));
  const trigger = window.document.querySelector("[data-jluxe-quick-variant]");
  trigger.click();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.match(window.document.querySelector(".jluxe-variant-modal-error").textContent, /امکان بارگذاری فرم تنوع/);
  window.document.querySelector(".jluxe-variant-modal-close").click();

  trigger.click();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(injected, [
    "/assets/underscore.js",
    "/assets/underscore.js",
    "/assets/wp-util.js",
    "/assets/variation.js",
  ]);
  assert.ok(window.document.querySelector(".jluxe-variant-modal form.variations_form"));
  window.document.querySelector(".jluxe-variant-modal-close").click();
  trigger.click();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(injected.length, 4, "a successful dependency chain is reused on later modal opens");
  assert.ok(window.document.querySelector(".jluxe-variant-modal form.variations_form"));
});

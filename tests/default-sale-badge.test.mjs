import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const selectors = [
  ".jluxe-product-card-sale-badge",
  ".jluxe-recommended-card-discount-badge",
  ".jluxe-cd-badge",
  ".woocommerce span.onsale",
];

function findDefaultSaleBadgeRule(css) {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, selector, declarations]) =>
    selectors.every((required) => selector.includes(required))
      && /color\s*:\s*#fff\s*;?/i.test(declarations)
      && /background\s*:\s*#292929\s*;?/i.test(declarations)
      && /border-color\s*:\s*#292929\s*;?/i.test(declarations));
}

test("default product and homepage sale badges retain the 1.8.169 charcoal treatment in source and compiled CSS", () => {
  assert.ok(findDefaultSaleBadgeRule(read("../src/styles/storefront.css")), "source rule includes all four badge selectors and charcoal colors");
  const manifest = JSON.parse(read("../assets/compiled/manifest.json"));
  const mainCss = manifest["src/main.js"].css.find((file) => file.startsWith("assets/main-"));
  assert.ok(mainCss, "manifest resolves the compiled main stylesheet");
  assert.ok(findDefaultSaleBadgeRule(read(`../assets/compiled/${mainCss}`)), "compiled main CSS preserves the default charcoal sale badge rule");
});

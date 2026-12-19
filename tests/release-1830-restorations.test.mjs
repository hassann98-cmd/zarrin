import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const [checkoutSource, filterChipCss, productCss] = await Promise.all([
  readFile(new URL("assets/js/woocommerce.js", root), "utf8"),
  readFile(new URL("src/styles/catalog-filter-chips.css", root), "utf8"),
  readFile(new URL("src/styles/route-product.css", root), "utf8"),
]);

test("checkout opens the address form when location is missing and no saved address card exists", () => {
  const start = checkoutSource.indexOf("function locationValidationTarget(field)");
  const end = checkoutSource.indexOf("\n\t\t}", start);
  assert.ok(start >= 0 && end > start, "the checkout location validator exists");
  const validator = checkoutSource.slice(start, end);
  assert.match(validator, /\[data-jluxe-address-modal\]/);
  assert.match(validator, /\[data-jluxe-address-toggle\]/);
  assert.match(validator, /modal && modal\.hidden && toggle/);
  assert.match(validator, /toggle\.click\(\)/);
});

test("catalog filter chips restore a visible keyboard focus ring", () => {
  assert.match(filterChipCss, /\.jluxe-filter-chip:focus-visible\s*\{[^}]*outline:\s*2px solid hsl\(var\(--primary\)\);[^}]*outline-offset:\s*2px;/s);
});

test("default product variation pills use the 1.8.40 neutral high-contrast selection", () => {
  assert.match(productCss, /cp3-pill\.is-active[\s\S]*?border: 2px solid hsl\(var\(--foreground\)\) !important/);
  assert.match(productCss, /cp3-pill--swatch\.is-active \.cp3-swatch-color[\s\S]*?0 0 0 4px hsl\(var\(--foreground\)\) !important/);
  assert.match(productCss, /cp3-thumb\.is-active[\s\S]*?box-shadow: none !important/);
});

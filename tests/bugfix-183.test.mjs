import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import postcss from "postcss";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const checkout = read("src/styles/route-cart-checkout.css");
const neu = read("src/styles/neumorphism-refinements.css");
const storefront = read("src/styles/storefront.css");
const woo = read("assets/js/woocommerce.js");

test("location picker layer and hidden native Select2 controls stay above checkout overlays", () => {
  assert.match(checkout, /\.jluxe-location-picker-layer\s*\{[^}]*z-index:\s*100050/s);
  assert.match(checkout, /\.jluxe-location-picker-row \.select2-container[^}]*display:\s*none !important/s);
  assert.match(checkout, /\.jluxe-location-picker-row \.selectWoo[^}]*display:\s*none !important/s);
  assert.match(woo, /row\.classList\.add\("jluxe-location-picker-row"\)/);
});

test("city picker copy distinguishes missing province from a selected province without a city", () => {
  assert.match(woo, /hasProvinceValue\(\) \? "شهر را انتخاب کنید" : "ابتدا استان را انتخاب کنید"/);
  assert.match(woo, /cityTrigger\.disabled = citySelect\.disabled \|\| !hasProvinceValue\(\)/);
  assert.match(woo, /var mapPending = kind === "city"[\s\S]*!locationMapLoaded/);
  assert.match(woo, /loadingState\.hidden = false;[\s\S]*preloadLocationMap\(\)\.then[\s\S]*pickerOptions = fieldOptions\(citySelect, "city"\)/);
  assert.match(woo, /woocommerce-cart.*document\.getElementById\("billing_state"\)/s);
});

test("mobile checkout actions use equal grid columns and fixed 48px controls", () => {
  const mobile = checkout.slice(checkout.lastIndexOf("@media (max-width: 767.98px)"));
  assert.match(mobile, /\.jluxe-checkout-action-row\s*\{[^}]*display:\s*grid !important;[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/s);
  assert.match(mobile, /:has\(\[data-jluxe-checkout-back\]\[hidden\]\)[\s\S]*grid-template-columns:\s*minmax\(0, 1fr\)/);
  assert.match(mobile, /\.jluxe-checkout-place-order-slot > \*\)\s*\{[^}]*height:\s*48px;[^}]*min-height:\s*48px/s);
});

test("neumorphic picker, homepage sliders and nested checkout surfaces are refined", () => {
  assert.match(neu, /\.jluxe-location-picker-option\s*\{[^}]*min-height:\s*44px/s);
  assert.match(neu, /\.jluxe-location-picker-close\s*\{[^}]*box-shadow:\s*var\(--neu-inset\)/s);
  assert.match(neu, /padding-block:\s*14px 18px/);
  assert.match(neu, /\.jluxe-checkout-summary #order_review[\s\S]*\.jluxe-checkout-panel #payment[\s\S]*box-shadow:\s*none !important/);
  assert.match(neu, /@media \(max-width: 767\.98px\)[\s\S]*\.jluxe-product-card[\s\S]*box-shadow:\s*3px 3px 8px/s);
  const root = postcss.parse(neu);
  root.walkRules((rule) => assert.ok(rule.selectors.every((selector) => selector.includes("body.jluxe-design-neumorphism")), `unscoped neumorphism selector: ${rule.selector}`));
});

test("mobile quick-add exposes loading, green success and an 1800ms return", () => {
  assert.match(woo, /\.jluxe-product-card-cta\.add_to_cart_button[\s\S]*setAttribute\("aria-busy", "true"\)/);
  assert.match(woo, /button\.removeAttribute\("aria-busy"\)/);
  assert.match(woo, /button\._jluxeAddedTimer = window\.setTimeout\([\s\S]*\}, 1800\)/);
  assert.match(storefront, /add_to_cart_button\[aria-busy="true"\]::after[\s\S]*animation: jluxe-quick-add-spin/);
  assert.match(storefront, /\.jluxe-btn-added\s*\{[^}]*background:\s*#16803c !important/);
});

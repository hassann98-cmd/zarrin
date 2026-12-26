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

test("city picker stays clickable without a province so it can prompt for and focus province selection", () => {
  assert.match(woo, /cityTrigger\.querySelector\("\[data-jluxe-location-value\]"\)\.textContent = cityOption && citySelect\.value && !isPrompt\(cityOption\) \? cityOption\.textContent\.trim\(\) : "انتخاب شهر";/);
  assert.match(woo, /cityTrigger\.disabled = !needsState && citySelect\.disabled && !cityMapPending\(\)/);
  assert.match(woo, /function showCityNeedsState\(\)[\s\S]*ابتدا استان را انتخاب کنید\.[\s\S]*focusTarget\.focus\(\)/);
  assert.match(woo, /if \(kind === "city" && !hasProvinceValue\(\)\) \{ showCityNeedsState\(\); return; \}/);
  assert.match(woo, /function isNumericProvince\(code\)\s*\{[^}]*\.test\(String\(code/);
  assert.match(woo, /function cityMapPending\(\)[\s\S]*!isNumericProvince\(currentState\)[\s\S]*!locationMapLoaded/);
  assert.match(woo, /var mapPending = kind === "city" && cityMapPending\(\)/);
  assert.match(woo, /loadingState\.hidden = false;[\s\S]*preloadLocationMap\(\)\.then[\s\S]*pickerOptions = fieldOptions\(citySelect, "city"\)/);
  assert.match(woo, /woocommerce-cart.*document\.getElementById\("billing_state"\)/s);
});

test("checkout action rows use equal grid columns and fixed 48px controls at every viewport", () => {
  const rulesStart = checkout.indexOf(".jluxe-checkout-action-row {", checkout.indexOf("/* Equal-width checkout step actions"));
  const rulesEnd = checkout.indexOf("@media (max-width: 767.98px)", rulesStart);
  const globalRules = checkout.slice(rulesStart, rulesEnd);
  assert.ok(rulesStart >= 0 && rulesEnd > rulesStart, "the global action-row grid rules precede mobile-only sticky positioning");
  const rowRule = globalRules.match(/\.jluxe-checkout-action-row\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.match(rowRule, /display:\s*grid;[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\);[^}]*gap:\s*0\.75rem;[^}]*align-items:\s*stretch;[^}]*height:\s*auto;[^}]*min-height:\s*0;/s);
  assert.doesNotMatch(rowRule, /(?:^|;)\s*height:\s*48px/);
  assert.match(globalRules, /:has\(\[data-jluxe-checkout-back\]\[hidden\]\)[\s\S]*:has\(\.jluxe-checkout-action-button\[hidden\]\)[\s\S]*:has\(> \[hidden\]\)[\s\S]*grid-template-columns:\s*minmax\(0, 1fr\)/);
  assert.match(globalRules, /\.jluxe-checkout-place-order-slot > \*\)[\s\S]*height:\s*48px;[^}]*min-height:\s*48px/s);
  assert.match(checkout, /@media \(max-width: 767\.98px\)\s*\{[\s\S]*\.jluxe-checkout-step-actions,[\s\S]*position:\s*fixed;[^}]*height:\s*auto;[^}]*bottom:/);
  assert.match(globalRules, /\.jluxe-checkout-action-row :is\([^}]*height:\s*48px;[^}]*min-height:\s*48px/s);
  assert.match(checkout, /padding-bottom:\s*calc\(1rem \+ env\(safe-area-inset-bottom, 0px\)\)/);
});

test("city loading errors are removed and saved choices remain real selectable options", () => {
  assert.doesNotMatch(woo, /jluxe-city-loading__(?:status|retry|spinner)|jluxe-city-loading-error|jluxe-city-loading-spin|بارگذاری شهرها ناموفق بود/);
  assert.match(woo, /option\.hasAttribute\("data-jluxe-city-placeholder"\)/);
  assert.doesNotMatch(woo, /data-jluxe-city-placeholder[\s\S]{0,100}data-jluxe-saved-location/);
});

test("neumorphic picker, homepage sliders and nested checkout surfaces are refined", () => {
  assert.match(neu, /\.jluxe-location-picker-option\s*\{[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s);
  const active = neu.match(/\.jluxe-location-picker-option:active\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.match(active, /box-shadow:\s*none/);
  assert.match(active, /border:\s*0/);
  assert.match(active, /background:\s*transparent/);
  assert.match(neu, /\.jluxe-location-picker-option:is\(:hover,\[aria-selected="true"\]\)\s*\{[^}]*background:[^}]*color:\s*var\(--neu-accent-dark\);[^}]*box-shadow:\s*none;/s);
  assert.match(neu, /\.jluxe-location-picker-close\s*\{[^}]*box-shadow:\s*var\(--neu-inset\)/s);
  assert.match(neu, /padding-block:\s*14px 18px/);
  assert.match(neu, /\.jluxe-checkout-summary #order_review[\s\S]*\.jluxe-checkout-panel #payment[\s\S]*box-shadow:\s*none !important/);
  assert.match(neu, /@media \(max-width: 767\.98px\)[\s\S]*\.jluxe-product-card[\s\S]*box-shadow:\s*3px 3px 8px/s);
  const root = postcss.parse(neu);
  root.walkRules((rule) => assert.ok(rule.selectors.every((selector) => selector.includes("body.jluxe-design-neumorphism")), `unscoped neumorphism selector: ${rule.selector}`));
});

test("mobile quick-add ignores unavailable buttons and has a six-second loading safeguard", () => {
  assert.match(woo, /target\.classList\.contains\("is-unavailable"\)[\s\S]*target\.getAttribute\("aria-disabled"\) === "true"\) return/);
  assert.match(woo, /target\._jluxeBusyTimer = window\.setTimeout\([\s\S]*\}, 6000\)/);
  assert.match(woo, /target\.removeAttribute\("aria-busy"\);[\s\S]*target\._jluxeBusyObserver\.disconnect\(\)/);
  assert.match(woo, /button\._jluxeBusyTimer\)[\s\S]*button\._jluxeBusyObserver\)[\s\S]*button\.removeAttribute\("aria-busy"\)/);
  assert.match(storefront, /\.jluxe-product-card-cta\.is-available\.add_to_cart_button\[aria-busy="true"\]\s*\{[^}]*color:\s*hsl\(var\(--primary-foreground, 0 0% 100%\)\)/);
  assert.match(storefront, /\.jluxe-product-card-cta\.is-available\.add_to_cart_button\[aria-busy="true"\]::after[\s\S]*color:\s*hsl\(var\(--primary-foreground, 0 0% 100%\)\)/);
});

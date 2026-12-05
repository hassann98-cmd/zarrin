import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const phpFields = read("../inc/woocommerce/checkout-fields.php");
const phpSettings = read("../inc/theme-settings.php");
const main = read("../src/main.js");
const picker = read("../src/islands/AddressPicker.jsx");
const islands = read("../src/lib/islands.js");
const cartJs = read("../assets/js/woocommerce.js");
const cartEndpoint = read("../inc/cart-ux.php");

test("address picker is progressive and bound to canonical WooCommerce fields on cart and checkout", () => {
  assert.match(phpFields, /add_filter\( 'woocommerce_form_field', 'jluxe_add_instant_iran_location_picker', 30, 2 \)/);
  assert.match(phpFields, /'billing_city'\s*=> array\( 'billing_state', 'billing_country' \)/);
  assert.match(phpFields, /'shipping_city'\s*=> array\( 'shipping_state', 'shipping_country' \)/);
  assert.match(phpFields, /'calc_shipping_city'\s*=> array\( 'calc_shipping_state', 'calc_shipping_country' \)/);
  assert.match(phpFields, /data-jluxe-island="iran-location-picker"/);
  assert.match(phpSettings, /\( function_exists\( 'is_cart' \) && is_cart\(\) \)/);
  assert.match(phpSettings, /'iranCitiesVersion'\s*=>/);
  assert.match(main, /"iran-location-picker": \(\) => import\("\.\/islands\/AddressPicker\.jsx"\)/);
  assert.match(main, /mountLocationIslands\(islands\["iran-location-picker"\]\)/);
  assert.match(islands, /React\.createElement\(module\.default, \{ root: element \}\)/);
});

test("picker synchronizes real native controls and dispatches WooCommerce change events", () => {
  assert.match(picker, /stateElement\.value = value/);
  assert.match(picker, /cityElement\.value = nextCity/);
  assert.match(picker, /dispatchEvent\(new Event\("change", \{ bubbles: true \}\)\)/);
  assert.match(picker, /const nextCity = available\.includes\(oldCity\) \? oldCity : ""/);
  assert.match(picker, /index\.citiesForState\(nextCode\)/);
  assert.match(picker, /onKeyDown:/);
  assert.match(picker, /role: "combobox"/);
  assert.match(picker, /type: "search"/);
  assert.match(picker, /if \(!active\) return null/);
  assert.doesNotMatch(picker, /fetch\(|XMLHttpRequest|axios\./, "province-to-city choice is entirely local");
});

test("native cart mutation, shipping calculator and WooCommerce checkout flow remain intact", () => {
  assert.match(cartJs, /jluxe_cart/);
  assert.match(cartEndpoint, /add_action\( 'wp_ajax_jluxe_cart'/);
  assert.match(cartEndpoint, /WC\(\)->cart/);
  assert.match(cartJs, /trigger\(['\"]update_checkout['\"]\)/);
});

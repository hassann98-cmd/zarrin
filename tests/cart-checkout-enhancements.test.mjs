import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const cart = read("../woocommerce/cart/cart.php");
const cartTotals = read("../woocommerce/cart/cart-totals.php");
const shipping = read("../woocommerce/cart/cart-shipping.php");
const checkout = read("../woocommerce/checkout/form-checkout.php");
const checkoutFields = read("../inc/woocommerce/checkout-fields.php");
const payment = read("../woocommerce/checkout/payment-method.php");
const authPhp = read("../inc/checkout-login.php");
const authJs = read("../assets/js/checkout-login.js");
const authIsland = read("../src/islands/CheckoutAuth.jsx");
const actionIsland = read("../src/islands/CartCheckoutAction.jsx");
const styles = read("../src/styles/route-cart-checkout.css");

test("mobile purchase bars delegate to WooCommerce's real totals and submit buttons", () => {
  assert.match(cart, /data-jluxe-island="cart-checkout-action" data-route="cart"/);
  assert.match(checkout, /data-jluxe-island="cart-checkout-action" data-route="checkout"/);
  assert.match(cartTotals, /data-jluxe-cart-total/);
  assert.match(checkoutFields, /id="place_order"/);
  assert.match(actionIsland, /\.cart_totals \.checkout-button/);
  assert.match(actionIsland, /getElementById\("place_order"\)/);
  assert.match(actionIsland, /window\.visualViewport/);
  assert.match(styles, /env\(safe-area-inset-bottom/);
  assert.match(styles, /min-height: 3rem/);
  assert.match(styles, /100dvh|100svh/);
});

test("coupon is collapsed by default and native coupon submission stays inside WooCommerce's cart form", () => {
  assert.match(cart, /<details class="jluxe-cart-coupon w-full">/);
  assert.match(cart, /name="apply_coupon"/);
  assert.match(cart, /name="coupon_code"/);
  assert.doesNotMatch(cart, /<details[^>]*\bopen\b/);
});

test("shipping and payment radios reflect WooCommerce's chosen method instead of inventing rates or gateways", () => {
  assert.match(shipping, /chosen_shipping_methods/);
  assert.match(shipping, /available_shipping_method_ids/);
  assert.match(shipping, /if \( ! in_array\( \$selected_shipping_method, \$available_shipping_method_ids, true \) \)/);
  assert.match(shipping, /checked\( \$is_selected_shipping_method, true, false \)/);
  assert.match(payment, /checked\( \$gateway->chosen, true \)/);
  assert.match(payment, /name="payment_method"/);
  assert.match(shipping, /name="shipping_method\[%1\$d\]"/);
});

test("guest OTP login stays on checkout, returns saved profile data, and synchronizes real WooCommerce fields", () => {
  assert.match(authPhp, /function jluxe_checkout_inline_login_enabled/);
  assert.match(authPhp, /data-jluxe-island="checkout-auth"/);
  assert.match(authPhp, /function jluxe_ajax_checkout_profile/);
  assert.match(authPhp, /add_action\( 'wp_ajax_jluxe_checkout_profile'/);
  assert.match(authPhp, /function jluxe_get_customer_addresses/);
  assert.match(authIsland, /<AuthPage onAuthenticated=\{onAuthenticated\}/);
  assert.match(authIsland, /applyAddress\(nextProfile\.addresses\[0\]\.address/);
  assert.match(authIsland, /billing_state/);
  assert.match(authIsland, /billing_city/);
  assert.match(authIsland, /shipping_state.*shipping_city/);
  assert.match(authIsland, /credentials: "same-origin"/);
  assert.match(authJs, /function installCheckoutDigitNormalization/);
  assert.match(authJs, /function installCheckoutErrorFocus/);
  assert.match(authJs, /scrollIntoView\(\{ behavior: reduce \? "auto" : "smooth"/);
});

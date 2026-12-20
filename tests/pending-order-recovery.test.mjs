import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("R107 recovery is modular, customer-private, accessible, and loaded only on cart/checkout/account", () => {
  const loader = read("inc/woocommerce.php");
  const assets = read("inc/assets.php");
  const module = read("inc/woocommerce/pending-order-recovery.php");
  const login = read("inc/checkout-login.php");
  const checkoutFields = read("inc/woocommerce/checkout-fields.php");
  assert.match(loader, /require_once __DIR__ \. '\/woocommerce\/pending-order-recovery\.php';/);
  assert.match(assets, /in_array\( \$context, array\( 'cart', 'checkout', 'account' \), true \)/);
  assert.match(assets, /src\/pending-order-recovery\.js/);
  assert.match(assets, /src\/styles\/pending-order-recovery\.css/);
  assert.match(module, /'customer_id' => \$user_id/);
  assert.match(module, /wp_verify_nonce\( \$nonce, 'jluxe_unpaid_order_' \. \$order_id \)/);
  assert.match(module, /DONOTCACHEPAGE/);
  assert.match(module, /'woocommerce_valid_order_statuses_for_cancel'/);
  assert.match(module, /'admin_post_jluxe_cancel_unpaid_order'/);
  assert.match(module, /'wp_ajax_jluxe_cancel_and_restore_cart'/);
  assert.match(login, /is_wc_endpoint_url\( 'order-pay' \)/, "the existing OTP redirect explicitly leaves order-pay alone");
  assert.match(checkoutFields, /is_checkout_pay_page\(\)/, "gateway adjustments are limited to a new checkout and cannot mutate order-pay submissions");
});

test("R107 payment template lets WooCommerce gateways remain selectable and keeps the native pay nonce/hooks", () => {
  const template = read("woocommerce/checkout/form-pay.php");
  assert.match(template, /woocommerce-pay-nonce/);
  assert.match(template, /woocommerce_pay_order_before_submit/);
  assert.match(template, /woocommerce_pay_order_after_submit/);
  assert.match(template, /wc_get_template\( 'checkout\/payment-method\.php'/);
  assert.doesNotMatch(template, /<button\b[^>]*name="woocommerce_pay"/);
  assert.match(template, /<input type="hidden" name="woocommerce_pay" value="1"/);
  assert.match(template, /data-value=/);
  assert.match(template, /id="place_order"/);
  assert.match(template, /get_checkout_payment_url/);
  assert.match(template, /jluxe_cancel_and_restore_cart/);
  assert.match(template, /jluxe_cancel_unpaid_order/);
});

test("R107 vanilla UI supports countdown expiry, urgent warning, modal focus management, loading, and reduced motion", () => {
  const js = read("src/pending-order-recovery.js");
  const css = read("src/styles/pending-order-recovery.css");
  const module = read("inc/woocommerce/pending-order-recovery.php");
  assert.doesNotMatch(js, /\bjQuery\b|\$\(/);
  assert.match(js, /remaining <= 900/);
  assert.match(js, /button\.disabled = true/);
  assert.match(js, /event\.key === "Escape"/);
  assert.match(js, /event\.shiftKey/);
  assert.match(js, /fetch\(/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /min-height:44px/);
  assert.match(css, /is-urgent/);
  assert.match(module, /role="dialog" aria-modal="true"/);
  assert.match(module, /data-jluxe-modal-choice="restore"/);
});

test("R107 order actions, dashboard, cart, checkout and thank-you cover each private recovery touchpoint", () => {
  const actions = read("inc/woocommerce/checkout-fields.php");
  const dashboard = read("woocommerce/myaccount/dashboard.php");
  const cart = read("woocommerce/cart/cart.php");
  const thankyou = read("woocommerce/checkout/thankyou.php");
  const module = read("inc/woocommerce/pending-order-recovery.php");
  assert.match(actions, /jluxe_render_pending_order_actions\( \$order, false \)/);
  assert.match(dashboard, /jluxe_pending_dashboard_card/);
  assert.match(dashboard, /wc_get_endpoint_url\( 'orders' \)/);
  assert.match(cart, /do_action\( 'woocommerce_before_cart' \)/);
  assert.match(module, /add_action\( 'woocommerce_before_cart', 'jluxe_pending_cart_banner'/);
  assert.match(module, /add_action\( 'woocommerce_before_checkout_form', 'jluxe_pending_checkout_warning'/);
  assert.match(thankyou, /do_action\( 'woocommerce_thankyou', \$order->get_id\(\) \)/);
  assert.match(module, /add_action\( 'woocommerce_thankyou', 'jluxe_pending_thankyou_actions'/);
});

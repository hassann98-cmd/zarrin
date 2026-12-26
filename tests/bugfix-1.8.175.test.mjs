import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const cart = read('../inc/cart-ux.php');
const checkout = read('../inc/woocommerce/checkout-fields.php');
const dsn = read('../inc/dsn-address-flow/dsn-address-flow.php');
const app = read('../inc/dsn-address-flow/assets/app.js');

test('B12 identifies coupon cart-page requests before notice cleanup and only emits nonempty notices', () => {
  const req = cart.indexOf('$cart_page_request =');
  const clear = cart.indexOf('wc_clear_notices();', req);
  assert.ok(req >= 0 && clear > req);
  assert.match(cart, /if \( ! \$cart_page_coupon_operation \)\s*\{\s*wc_clear_notices\(\);/);
  assert.match(cart, /'' !== \$coupon_notices_html/);
});

test('B11 refreshes the checkout-stage coupon list when coupons are enabled', () => {
  assert.match(checkout, /function jluxe_render_checkout_step_coupon_list\(\): void/);
  assert.match(checkout, /\$fragments\['#jluxe-step-coupons'\]/);
  assert.match(checkout, /if \( wc_coupons_enabled\(\) \) \{\s*ob_start\(\);\s*jluxe_render_checkout_step_coupon_list\(\);/);
});

test('B13 restores saved customer state and city only as a complete logged-in location', () => {
  assert.match(checkout, /get_billing_state\(\)/);
  assert.match(checkout, /get_billing_city\(\)/);
  assert.match(checkout, /'billing_state', true/);
  assert.match(checkout, /'billing_city', true/);
  assert.match(checkout, /! empty\( \$current_state \) && ! empty\( \$current_city \)/);
  assert.match(checkout, /'data-jluxe-preserve-checkout-location' => '1'/);
});

test('B5 address-session helpers tolerate WooCommerce without an initialized session', () => {
  assert.match(dsn, /\$session = function_exists\( 'WC' \) && WC\(\) \? WC\(\)->session : null/);
  assert.match(dsn, /\$session \? \$session->get\( self::META \) : array\(\)/);
  assert.match(dsn, /elseif \( function_exists\( 'WC' \) && WC\(\) && WC\(\)->session \)/);
});

test('B3 requires terms, validates applied coupons, and restores WooCommerce order-processed hook', () => {
  assert.match(dsn, /'termsRequired'\s*=>/);
  assert.match(dsn, /'termsUrl'\s*=>/);
  assert.match(app, /class="js-terms"/);
  assert.match(app, /terms && !terms\.checked/);
  assert.match(dsn, /terms_accepted/);
  assert.match(dsn, /\$coupon_applied = \$order->apply_coupon\( \$code \)/);
  assert.match(dsn, /false === \$coupon_applied \|\| is_wp_error\( \$coupon_applied \)/);
  assert.match(dsn, /do_action\( 'woocommerce_checkout_order_processed', \$order->get_id\(\), array\(\), \$order \)/);
  assert.ok(dsn.indexOf("do_action( 'woocommerce_checkout_order_processed'") < dsn.indexOf('->process_payment('));
});

test('B15 preserves the prior session order on gateway failure and only cancels a verified prior order on success', () => {
  const oldCancellation = dsn.indexOf("$previous_order->update_status( 'cancelled'");
  const success = dsn.indexOf("( $res['result'] ?? '' ) === 'success'");
  assert.ok(success >= 0 && oldCancellation > success);
  assert.match(dsn, /\$previous_order->get_id\(\) === \$prev/);
  assert.match(dsn, /\$previous_order->get_customer_id\(\) === \(int\) \$uid/);
  assert.match(dsn, /\$previous_order->has_status\( 'pending' \) && ! \$previous_order->is_paid\(\)/);
  assert.match(dsn, /if \( method_exists\( \$order, 'delete' \) \) \$order->delete\( true \);/);
});

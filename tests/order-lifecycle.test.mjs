import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("1.8.113 guest checkout auto-converts only new Iranian-phone identities and never authenticates an existing account", () => {
  const checkout = read("inc/woocommerce/checkout-fields.php");
  const sms = read("inc/theme-settings-sms.php");
  const dsn = read("inc/dsn-address-flow/dsn-address-flow.php");
  assert.doesNotMatch(sms, /empty_cart\s*\(/, "phone OTP authentication must not empty the WooCommerce cart");
  assert.match(checkout, /function jluxe_auto_convert_guest_on_order\( WC_Order \$order, array \$posted_data = array\(\) \): array/);
  assert.match(checkout, /jluxe_normalize_phone\( \(string\) \$order->get_billing_phone\(\) \)/);
  assert.match(checkout, /jluxe_security_lock\( 'guest-order-phone:' \. \$phone/);
  assert.match(checkout, /'meta_key' => 'jluxe_phone', 'meta_value' => \$phone/);
  assert.match(checkout, /'key' => 'billing_phone'/);
  assert.match(checkout, /'user_email' => ''/);
  assert.match(checkout, /'role' => get_role\( 'customer' \) \? 'customer' : 'subscriber'/);
  assert.match(checkout, /_jluxe_phone_account_otp_required/);
  assert.match(checkout, /jluxe_pending_order_remember_guest\( \$order \)/);
  assert.match(checkout, /wp_set_auth_cookie\( \$user_id, true, is_ssl\(\) \)/);
  assert.match(checkout, /jluxe_save_customer_address\( \$address, \$error \)/);
  assert.match(checkout, /\$order->get_meta_data\(\)/);
  assert.match(checkout, /jluxe_claim_guest_orders_for_verified_phone\( \$user_id, \$phone \)/);
  assert.match(checkout, /woocommerce_checkout_order_processed', 'jluxe_checkout_auto_convert_order', 5/);
  assert.match(checkout, /woocommerce_store_api_checkout_order_processed/);
  assert.match(sms, /'key' => 'billing_phone', 'value' => \$candidates, 'compare' => 'IN'/);
  assert.match(dsn, /jluxe_auto_convert_guest_on_order\( \$order, array\(\) \)[\s\S]*?process_payment/);
  assert.doesNotMatch(checkout.slice(checkout.indexOf("if ( $matches )"), checkout.indexOf("$phone_display")), /wp_set_current_user|wp_set_auth_cookie/);
});

test("guest order management requires a session-bound WooCommerce order key, nonce, payable status, and clears grants after settlement", () => {
  const recovery = read("inc/woocommerce/pending-order-recovery.php");
  assert.match(recovery, /function jluxe_get_guest_session_orders/);
  assert.match(recovery, /'guest_session' => \$user_id < 1/);
  assert.match(recovery, /hash_equals\( \(string\) \$order->get_order_key\(\), \$key \)/);
  assert.match(recovery, /function jluxe_pending_order_is_authorized/);
  assert.match(recovery, /hash_equals\( \$session_key, \$request_key \)/);
  assert.match(recovery, /wp_verify_nonce\( \$nonce, \$action \. '_' \. \$request_key \)/);
  assert.match(recovery, /admin_post_nopriv_jluxe_cancel_unpaid_order/);
  assert.match(recovery, /wp_ajax_nopriv_jluxe_cancel_and_restore_cart/);
  assert.match(recovery, /woocommerce_payment_complete/);
  assert.match(recovery, /woocommerce_order_status_cancelled/);
  assert.match(recovery, /WC\(\)->session->set\( 'jluxe_pending_restore_notices', \$adjustment_notices \)/);
  assert.match(recovery, /'unavailable' => \$unavailable, 'adjusted' => \$adjusted, 'notices' => \$adjustment_notices/);
});

test("order tracking exposes retry only to authenticated owners and treats in-window failed orders as payable", () => {
  const tracking = read("inc/order-tracking.php");
  const js = read("assets/js/order-tracking.js");
  assert.match(tracking, /\$data\['can_pay'\] = \$can_pay/);
  assert.match(tracking, /\$data\['pay_url'\] = \$can_pay \? \$order->get_checkout_payment_url\(\) : ''/);
  assert.match(tracking, /\$data\['expires_timestamp'\] = \$expires_timestamp/);
  assert.match(tracking, /\$data\['can_pay_after_login'\] = \$can_pay/);
  assert.match(tracking, /\$failed_payment_active = \$expires > time\(\)/);
  assert.match(js, /data-jto-pay-timer/);
  assert.match(js, /پرداخت مجدد/);
  assert.match(js, /برای ادامهٔ امن پرداخت، با حسابی که سفارش به آن متصل است وارد شوید/);
});

test("global guest notice uses Persian multi-order count and discovers late header/mobile account links", async (t) => {
  const dom = new JSDOM(`<!doctype html><html><body><aside data-jluxe-pending-global-notice data-ajax-url="/admin-ajax.php" hidden>
    <strong data-jluxe-pending-global-title></strong><span data-jluxe-pending-global-detail></span>
    <span data-jluxe-pending-global-timer hidden></span><a class="jluxe-pending-global-notice__link" href="/my-account/orders">Open</a>
    <button data-jluxe-pending-global-dismiss></button></aside></body></html>`, {
    url: "https://shop.test/",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  t.after(() => dom.window.close());
  dom.window.fetch = async () => ({
    ok: true,
    json: async () => ({ success: true, data: { has_pending: true, count: 12, latest: { order_id: 88, url: "/order-pay/88", expires_timestamp: 0 } } }),
  });
  dom.window.eval(read("src/pending-order-notice.js"));
  await new Promise((resolve) => setTimeout(resolve, 15));
  assert.equal(dom.window.document.querySelector("[data-jluxe-pending-global-notice]").hidden, false);
  assert.match(dom.window.document.querySelector("[data-jluxe-pending-global-title]").textContent, /۱۲ سفارش/);
  const header = dom.window.document.createElement("header");
  header.innerHTML = '<a href="/my-account/">حساب</a>';
  dom.window.document.body.append(header);
  await new Promise((resolve) => setTimeout(resolve, 20));
  const badge = header.querySelector("[data-jluxe-pending-order-badge]");
  assert.ok(badge, "late-mounted header account link gets the pending-order badge");
  assert.equal(badge.textContent, "۱۲");
});

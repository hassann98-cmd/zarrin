import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("1.8.117 automatic checkout account claims only the current order; historical guest claims stay behind successful OTP", () => {
  const checkout = read("inc/woocommerce/checkout-fields.php");
  const sms = read("inc/theme-settings-sms.php");
  const start = checkout.indexOf("function jluxe_auto_convert_guest_on_order");
  const end = checkout.indexOf("function jluxe_pending_order_remember_guest", start);
  const automaticCheckout = checkout.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.doesNotMatch(automaticCheckout, /jluxe_claim_guest_orders_for_verified_phone|wc_get_orders\s*\(/,
    "without OTP checkout cannot run the guest-order lookup/claim path");
  assert.match(automaticCheckout, /\$order->set_customer_id\( \$user_id \)/,
    "the only ownership write attaches this WC_Order instance");
  assert.match(automaticCheckout, /_jluxe_welcome_auto_account/);
  assert.match(sms, /jluxe_claim_guest_orders_for_verified_phone\( \(int\) \$user_id, \$phone \)/,
    "legacy guest orders are claimed only by the OTP verification flow");
  assert.match(checkout, /add_action\( 'woocommerce_checkout_order_processed', 'jluxe_checkout_auto_convert_order', 5/);
});

test("guest order-pay keeps the expired-order restore action but returns guest cancellation to cart or checkout", () => {
  const recovery = read("inc/woocommerce/pending-order-recovery.php");
  const pay = read("woocommerce/checkout/form-pay.php");
  const authorization = recovery.slice(recovery.indexOf("function jluxe_pending_order_is_authorized"), recovery.indexOf("function jluxe_get_customer_unpaid_orders"));
  assert.match(authorization, /return 0 === \(int\) \$order->get_customer_id\(\) && '' !== \$key && hash_equals\( \(string\) \$order->get_order_key\(\), \$key \) && \$order->has_status\( array\( 'pending', 'failed' \) \)/);
  assert.doesNotMatch(authorization, /needs_payment|jluxe_pending_order_expiry/);
  const guestReturn = recovery.slice(recovery.indexOf("function jluxe_pending_order_form"), recovery.indexOf("function jluxe_pending_order_card_timer"));
  assert.match(guestReturn, /0 === get_current_user_id\(\) && 'jluxe_cancel_unpaid_order' === \$action/);
  assert.match(guestReturn, /\$is_checkout_context \? wc_get_checkout_url\(\) : wc_get_cart_url\(\)/);
  const prepareNotices = recovery.slice(recovery.indexOf("function jluxe_pending_prepare_guest_notices"), recovery.indexOf("function jluxe_cancel_unpaid_order():"));
  assert.match(prepareNotices, /set_customer_session_cookie\( true \)/);
  assert.match(prepareNotices, /__unset\( 'jluxe_pending_restore_notices' \)/);
  assert.doesNotMatch(prepareNotices, /WC\(\)->session->set\( 'jluxe_pending_restore_notices'/);
  for (const handlerName of ["jluxe_cancel_unpaid_order", "jluxe_cancel_and_restore_cart"]) {
    const handler = recovery.slice(recovery.indexOf(`function ${handlerName}():`), recovery.indexOf("foreach ( array( 'admin_post_jluxe_cancel_unpaid_order'"));
    assert.ok(handler.indexOf("jluxe_pending_prepare_guest_notices();") < handler.indexOf("jluxe_cancel_unpaid_order_record( $order )"), `${handlerName} prepares guest session before cancellation/notice`);
  }
  const expired = pay.slice(pay.indexOf("if ( $expired )"), pay.indexOf("if ( ! $order->needs_payment() )"));
  assert.match(expired, /jluxe_pending_order_form\( \$order, 'jluxe_cancel_and_restore_cart'/);
  assert.match(expired, /لغو و بازگردانی کالاها به سبد خرید/);
  assert.match(pay, /jluxe_pending_order_is_expired\( \$order \)/,
    "the payment deadline still blocks expired payments while recovery remains available");
});

test("thank-you and order-pay render account welcome and OTP login guidance with a same-page redirect", () => {
  const thankyou = read("woocommerce/checkout/thankyou.php");
  const pay = read("woocommerce/checkout/form-pay.php");
  for (const template of [thankyou, pay]) {
    assert.match(template, /_jluxe_phone_account_otp_required/);
    assert.match(template, /redirect_to/);
    assert.match(template, /jluxe_checkout_current_url\(\)/);
    assert.match(template, /ورود پیامکی به حساب کاربری/);
    assert.match(template, /برای این شماره موبایل قبلاً حساب کاربری ثبت شده است/);
  }
  assert.match(thankyou, /_jluxe_welcome_auto_account/);
  assert.match(thankyou, /get_customer_id\(\) === get_current_user_id\(\)/);
  assert.match(thankyou, /jluxe_fa_digits\( \$jluxe_ty_welcome_phone \)/);
  assert.match(thankyou, /از این پس با ورود پیامکی به همهٔ سفارش‌ها، پیگیری و آدرس‌های ذخیره‌شدهٔ خود دسترسی دارید/);
});

test("pending notice watches for late React account links only after a positive response, for five seconds without mutation loops", () => {
  const js = read("src/pending-order-notice.js");
  const positive = js.indexOf("if (!payload.data?.has_pending)");
  const observe = js.indexOf("watchLateNavigation(count)");
  assert.ok(positive >= 0 && observe > positive, "observer activation follows successful has_pending response");
  assert.match(js, /badgeObserverTimeout = window\.setTimeout\(stopBadgeObserver, 5000\)/);
  assert.match(js, /visibleAccountLinks\(\)\.some\(\(anchor\) => !anchor\.querySelector\("\[data-jluxe-pending-order-badge\]"\)\)/);
  assert.match(js, /if \(onlyMissing && badge\) return/);
});

test("guest notice adds a Persian multi-order badge to a late-mounted account link after AJAX", async (t) => {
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
    json: async () => ({ success: true, data: { has_pending: true, count: 12, guest_session: true, latest: { order_id: 88, url: "/order-pay/88", expires_timestamp: 0 } } }),
  });
  dom.window.eval(read("src/pending-order-notice.js"));
  await new Promise((resolve) => setTimeout(resolve, 15));
  const mount = dom.window.document.querySelector("[data-jluxe-pending-global-notice]");
  assert.equal(mount.hidden, false);
  assert.match(dom.window.document.querySelector("[data-jluxe-pending-global-title]").textContent, /۱۲ سفارش/);
  const header = dom.window.document.createElement("header");
  header.innerHTML = '<a href="/my-account/">حساب</a>';
  dom.window.document.body.append(header);
  await new Promise((resolve) => setTimeout(resolve, 20));
  const badge = header.querySelector("[data-jluxe-pending-order-badge]");
  assert.ok(badge, "late-mounted header account link gets the badge");
  assert.equal(badge.textContent, "۱۲");
  assert.equal(header.querySelectorAll("[data-jluxe-pending-order-badge]").length, 1, "observer does not append duplicate badges in response to its own mutation");
});

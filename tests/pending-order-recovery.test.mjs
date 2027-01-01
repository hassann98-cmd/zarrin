import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("R107 recovery supports authenticated orders and key-authorized guest sessions, with accessible private UI", () => {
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
  assert.match(module, /wp_verify_nonce\( \$nonce, \$action \)/);
  assert.match(module, /jluxe_pending_order_guest_key/);
  assert.match(module, /hash_equals\( \(string\) \$order->get_order_key\(\), \$request_key \)/);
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
  assert.match(template, /wc_get_template\( 'checkout\/payment-method\.php', array\( 'gateway' => \$gateway \) \)/);
  assert.doesNotMatch(template, /<li class="wc_payment_method[^>]*jluxe-pending-pay-gateway/);
  assert.match(template, /data-default-gateway=/);
  assert.doesNotMatch(template, /<button\b[^>]*name="woocommerce_pay"/);
  assert.match(template, /<input type="hidden" name="woocommerce_pay" value="1"/);
  assert.match(template, /data-value=/);
  assert.match(template, /id="place_order"/);
  assert.match(template, /get_checkout_payment_url/);
  assert.match(template, /jluxe_cancel_and_restore_cart/);
  assert.match(template, /jluxe_cancel_unpaid_order/);
});

test("R111 recovery controllers are strict IIFEs, notices are dismissal-scoped, and pay-page contracts stay complete", () => {
  const functions = read("functions.php");
  const recovery = read("src/pending-order-recovery.js");
  const notice = read("src/pending-order-notice.js");
  const module = read("inc/woocommerce/pending-order-recovery.php");
  const pay = read("woocommerce/checkout/form-pay.php");
  const css = read("src/styles/pending-order-notice.css");
  const nav = read("woocommerce/myaccount/navigation.php");
  assert.match(functions, /jluxe-pending-order-recovery.*jluxe-pending-order-notice/);
  assert.match(functions, /'jluxe-pending-order-recovery', 'jluxe-pending-order-notice'/);
  for (const js of [recovery, notice]) {
    assert.match(js, /^\(\(\) => \{/);
    assert.match(js, /DOMContentLoaded/);
    assert.match(js, /"use strict"/);
  }
  assert.match(recovery, /cache: "no-store"/);
  assert.match(recovery, /const getModal = \(\) => document\.querySelector/);
  assert.match(notice, /jluxePendingGlobalNoticeDismissed:\$\{latestKey\}/);
  assert.match(module, /'expires_timestamp'\s+=> \(int\) \$entry\['expires_timestamp'\]/);
  assert.match(module, /'order_url'\s+=> \$user_id > 0 \? \$order->get_view_order_url\(\) :/);
  assert.match(module, /wp_footer', 'jluxe_pending_render_cancel_modal', 1/);
  assert.match(css, /@media\(min-width:768px\)\{\.jluxe-pending-global-notice\{display:grid/);
  assert.match(pay, /wc_print_notices\(\)/);
  assert.match(pay, /checkout\/terms\.php/);
  assert.match(pay, /get_formatted_shipping_address/);
  assert.match(pay, /get_fees\(\)/);
  assert.match(pay, /get_cart_tax\(\)/);
  assert.match(pay, /این سفارش لغو شده است/);
  assert.match(nav, /jluxe_unpaid_orders_count/);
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
  assert.match(js, /initializeOrderPayGateways/);
  assert.match(js, /review\.dataset\.defaultGateway/);
  assert.match(js, /box\.hidden = radio !== selected/);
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


test("R108 expired pending orders remain cancellable and order-pay renders a useful expiry card", () => {
  const module = read("inc/woocommerce/pending-order-recovery.php");
  const checkoutFields = read("inc/woocommerce/checkout-fields.php");
  const payTemplate = read("woocommerce/checkout/form-pay.php");
  assert.match(module, /function jluxe_pending_order_is_expired\( \$order \): bool/);
  const resolver = module.slice(module.indexOf("function jluxe_pending_order_resolve_request"), module.indexOf("function jluxe_cancel_unpaid_order_record"));
  assert.match(resolver, /has_status\( array\( 'pending', 'failed' \) \) \|\| \(float\) \$order->get_total\(\) <= 0/);
  assert.doesNotMatch(resolver, /needs_payment/);
  const actionRenderer = module.slice(module.indexOf("function jluxe_render_pending_order_actions"), module.indexOf("function jluxe_pending_order_cancel_statuses"));
  assert.doesNotMatch(actionRenderer, /needs_payment/);
  assert.match(actionRenderer, /jluxe_cancel_and_restore_cart/);
  assert.match(actionRenderer, /jluxe_cancel_unpaid_order/);
  assert.match(checkoutFields, /if \( \$order->has_status\( array\( 'pending', 'failed' \) \) && function_exists\( 'jluxe_render_pending_order_actions'/);
  assert.match(payTemplate, /jluxe_pending_order_is_expired\( \$order \)/);
  assert.match(payTemplate, /مهلت پرداخت این سفارش به پایان رسیده است/);
  assert.match(payTemplate, /لغو و بازگردانی کالاها به سبد خرید/);
});

test("R108 empty cart shows the private recovery banner once and checkout warning includes its timer", () => {
  const emptyCart = read("woocommerce/cart/cart-empty.php");
  const module = read("inc/woocommerce/pending-order-recovery.php");
  assert.match(emptyCart, /do_action\( 'woocommerce_cart_is_empty' \)/);
  assert.match(module, /add_action\( 'woocommerce_cart_is_empty', 'jluxe_pending_cart_banner'/);
  assert.match(module, /add_action\( 'woocommerce_before_cart', 'jluxe_pending_cart_banner'/);
  assert.match(module, /static \$rendered = false/);
  const checkoutWarning = module.slice(module.indexOf("function jluxe_pending_checkout_warning"), module.indexOf("function jluxe_pending_dashboard_card"));
  assert.match(checkoutWarning, /jluxe_pending_order_card_timer\( \$order \)/);
});

test("R108 dashboard uses one card wrapper and removes it cleanly after its final AJAX cancellation", () => {
  const module = read("inc/woocommerce/pending-order-recovery.php");
  const dashboard = module.slice(module.indexOf("function jluxe_pending_dashboard_card"), module.indexOf("function jluxe_pending_render_cancel_modal"));
  const js = read("src/pending-order-recovery.js");
  assert.match(dashboard, /data-jluxe-pending-dashboard/);
  assert.match(dashboard, /jluxe_pending_render_order_banner\( \$orders\[0\], false, false, false \)/);
  assert.doesNotMatch(dashboard, /jluxe_pending_render_order_banner\( \$orders\[0\] \)/);
  assert.match(js, /dashboard && !dashboard\.querySelector\("details"\)/);
});

test("R108 only simple cancellation preserves checkout; restoring always redirects to cart and thank-you hides duplicate owner retry", () => {
  const js = read("src/pending-order-recovery.js");
  const module = read("inc/woocommerce/pending-order-recovery.php");
  const thankyou = read("woocommerce/checkout/thankyou.php");
  const restore = module.slice(module.indexOf("function jluxe_cancel_and_restore_cart"), module.indexOf("foreach ( array( 'admin_post_jluxe_cancel_unpaid_order'"));
  assert.match(js, /requestAction === "jluxe_cancel_unpaid_order" && form\.dataset\.preserveForm/);
  assert.match(js, /else data\.delete\("preserve_form"\)/);
  assert.match(restore, /'redirect' => wc_get_cart_url\(\)/);
  assert.doesNotMatch(restore, /preserve_form/);
  assert.match(thankyou, /jluxe_pending_recovery_enabled\(\).*is_user_logged_in\(\).*get_customer_id\(\)/s);
});

test("R108 custom layout classes are emitted by the production CSS build without the missing Tailwind utilities", () => {
  const template = read("woocommerce/checkout/form-pay.php");
  const module = read("inc/woocommerce/pending-order-recovery.php");
  const manifest = JSON.parse(read("assets/compiled/manifest.json"));
  const cssPath = manifest["src/styles/pending-order-recovery.css"].file;
  const builtCss = read(`assets/compiled/${cssPath}`);
  assert.doesNotMatch(`${template}\n${module}`, /amber-[a-z0-9-]+|sm:min-w-\[210px\]|lg:grid-cols-\[minmax\(0,1fr\)_340px\]/);
  assert.match(builtCss, /\.jluxe-pending-pay-layout\{[^}]*display:grid/);
  assert.match(builtCss, /grid-template-columns:minmax\(0,1fr\) 340px/);
  assert.match(builtCss, /min-width:210px/);
  assert.match(builtCss, /\.jluxe-pending-badge/);
  assert.match(builtCss, /\.woocommerce-account \[data-jluxe-pending-dashboard\].*min-width:0/);
  assert.match(builtCss, /@media \(width<=767\.98px\)/);
  assert.match(builtCss, /\.woocommerce-account \[data-jluxe-pending-dashboard\] \.jluxe-pending-banner__actions/);
  assert.match(builtCss, /overflow-wrap:anywhere/);
});

test("account unpaid-order cancellation is sent with its nonce and action from the confirmation modal", async (t) => {
  const dom = new JSDOM(`<!doctype html><html><body>
    <section data-jluxe-pending-order>
      <form action="https://shop.test/wp-admin/admin-post.php" method="post" data-jluxe-cancel-form>
        <input type="hidden" name="action" value="jluxe_cancel_unpaid_order">
        <input type="hidden" name="order_id" value="581">
        <input type="hidden" name="_wpnonce" value="valid-nonce">
        <input type="hidden" name="return_to" value="https://shop.test/my-account/orders/">
        <button type="submit">لغو سفارش</button>
      </form>
    </section>
    <div data-jluxe-cancel-modal data-ajax-url="https://shop.test/wp-admin/admin-ajax.php" hidden>
      <button type="button" data-jluxe-modal-choice="restore">بازگردانی</button>
      <button type="button" data-jluxe-modal-choice="cancel">لغو کامل</button>
      <button type="button" data-jluxe-modal-close>انصراف</button>
    </div>
    <div data-jluxe-toast hidden></div>
  </body></html>`, { url: "https://shop.test/my-account/", runScripts: "outside-only" });
  t.after(() => dom.window.close());
  const { window } = dom;
  let request;
  window.fetch = async (url, options) => {
    request = { url, action: options.body.get("action"), orderId: options.body.get("order_id"), nonce: options.body.get("_wpnonce") };
    return { ok: true, json: async () => ({ success: true, data: { message: "لغو شد", order_id: 581 } }) };
  };
  window.eval(read("src/pending-order-recovery.js"));
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  const form = window.document.querySelector("[data-jluxe-cancel-form]");
  const submit = new window.Event("submit", { bubbles: true, cancelable: true });
  form.dispatchEvent(submit);
  assert.equal(submit.defaultPrevented, true);
  assert.equal(window.document.querySelector("[data-jluxe-cancel-modal]").hidden, false);
  window.document.querySelector('[data-jluxe-modal-choice="cancel"]').click();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(request, {
    url: "https://shop.test/wp-admin/admin-ajax.php",
    action: "jluxe_cancel_unpaid_order",
    orderId: "581",
    nonce: "valid-nonce",
  });
});

test("account cancellation falls back to native admin-post when AJAX is unavailable", (t) => {
  const dom = new JSDOM(`<!doctype html><html><body>
    <form action="https://shop.test/wp-admin/admin-post.php" method="post" data-jluxe-cancel-form>
      <input type="hidden" name="action" value="jluxe_cancel_unpaid_order">
      <input type="hidden" name="order_id" value="582">
      <input type="hidden" name="_wpnonce" value="valid-nonce">
      <button type="submit">لغو سفارش</button>
    </form>
    <div data-jluxe-cancel-modal data-ajax-url="https://shop.test/wp-admin/admin-ajax.php" hidden>
      <button type="button" data-jluxe-modal-choice="restore">بازگردانی</button>
      <button type="button" data-jluxe-modal-choice="cancel">لغو کامل</button>
    </div>
    <div data-jluxe-toast hidden></div>
  </body></html>`, { url: "https://shop.test/my-account/", runScripts: "outside-only" });
  t.after(() => dom.window.close());
  const { window } = dom;
  let nativeForm;
  window.HTMLFormElement.prototype.submit = function () { nativeForm = this; };
  window.eval(read("src/pending-order-recovery.js"));
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  const form = window.document.querySelector("[data-jluxe-cancel-form]");
  form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  window.document.querySelector('[data-jluxe-modal-choice="cancel"]').click();
  assert.equal(nativeForm, form);
  assert.equal(form.querySelector('[name="action"]').value, "jluxe_cancel_unpaid_order");
});

test("account return-to-home shortcut resolves to the configured homepage, never the shop archive", () => {
  const navigation = read("woocommerce/myaccount/navigation.php");
  const urls = read("inc/urls.php");
  assert.match(navigation, /jluxe_account_home_url\(\)/);
  assert.match(navigation, /صفحهٔ اصلی/);
  assert.match(urls, /function jluxe_account_home_url\(\): string/);
  assert.match(urls, /untrailingslashit\( \$home \) === untrailingslashit\( \$shop \)/);
  assert.match(urls, /return home_url\( '\/' \);/);
});

test("R109 mobile account layout keeps the unpaid-order card and actions inside narrow columns", () => {
  const manifest = JSON.parse(read("assets/compiled/manifest.json"));
  const cssPath = manifest["src/styles/pending-order-recovery.css"].file;
  const builtCss = read(`assets/compiled/${cssPath}`);
  assert.match(builtCss, /\.woocommerce-account \[data-jluxe-pending-dashboard\].*min-width:0/);
  assert.match(builtCss, /white-space:normal;overflow-wrap:anywhere/);
  assert.match(builtCss, /@media \(width<=767\.98px\)/);
  assert.match(builtCss, /jluxe-pending-action-form \.jluxe-pending-button/);
});

test("R625 account banners use compiled component CSS and order-pay alignment without missing utility classes", () => {
  const thankyou = read("woocommerce/checkout/thankyou.php");
  const pay = read("woocommerce/checkout/form-pay.php");
  const sourceCss = read("src/styles/pending-order-recovery.css");
  const manifest = JSON.parse(read("assets/compiled/manifest.json"));
  const compiledCss = read(`assets/compiled/${manifest["src/styles/pending-order-recovery.css"].file}`);

  assert.match(thankyou, /class="jluxe-account-banner jluxe-account-banner--welcome" data-jluxe-auto-account-welcome/);
  assert.match(thankyou, /jluxe-account-banner__icon[\s\S]*?<svg[\s\S]*?M20 6 9 17l-5-5/);
  for (const template of [thankyou, pay]) {
    assert.match(template, /class="jluxe-account-banner jluxe-account-banner--otp" data-jluxe-order-otp-guidance/);
    assert.match(template, /jluxe-pending-button jluxe-pending-button--primary jluxe-account-banner__action/);
    assert.doesNotMatch(template, /border-emerald-200|from-emerald-50|to-sky-50|border-sky-200|to-indigo-50|min-h-11/);
  }
  assert.match(pay, /class="jluxe-account-banner--pay-wrap"/);
  for (const declaration of [
    "box-sizing:border-box;border-radius:1rem;padding:1rem 1.25rem;margin-bottom:1.25rem;box-shadow:0 4px 16px rgba(15,23,42,.05);direction:rtl;text-align:start",
    "border:1px solid #86efac;background:linear-gradient(120deg,#ecfdf5 0%,#f0f9ff 100%)",
    "border:1px solid #93c5fd;background:linear-gradient(120deg,#eff6ff 0%,#eef2ff 100%)",
    "width:100%;max-width:1180px;margin:1.25rem auto 0;padding-inline:1rem;box-sizing:border-box",
    "min-height:44px",
  ]) assert.ok(sourceCss.replaceAll(" ", "").includes(declaration.replaceAll(" ", "")), `source CSS contains ${declaration}`);
  assert.match(compiledCss, /jluxe-account-banner--welcome/);
  assert.match(compiledCss, /jluxe-account-banner--otp/);
  assert.match(compiledCss, /jluxe-account-banner--pay-wrap/);
  assert.match(compiledCss, /min-height:44px/);
});

test("R625 settings menu uses the custom gold Zarrin SVG data URI", () => {
  const admin = read("inc/theme-settings-admin.php");
  assert.match(admin, /function jluxe_admin_menu_icon_data_uri\(\): string/);
  assert.ok(admin.includes("return 'data:image/svg+xml;base64,' . base64_encode( $svg )"));
  assert.match(admin, /jluxe_admin_menu_icon_data_uri\(\),/);
  assert.doesNotMatch(admin, /dashicons-store/);
  assert.match(admin, /linearGradient id="zGold"/);
  assert.match(admin, /#FDE047[\s\S]*?#F59E0B[\s\S]*?#B45309/);
});

test("R112 checkout order-pay removes the duplicate nav and styles full-width single-card gateways", () => {
  const checkout = read("page-checkout.php");
  const recoveryCss = read("src/styles/pending-order-recovery.css");
  assert.doesNotMatch(checkout, /is_checkout_pay_page|پیوندهای سفارش/);
  assert.match(recoveryCss, /\.jluxe-pending-pay-page\{width:100%;max-width:1180px;margin-inline:auto;padding:1\.5rem 1rem 3rem;box-sizing:border-box\}/);
  assert.match(recoveryCss, /\.jluxe-pending-pay-gateways>\.jluxe-payment-method-item\{margin:0;border:0;padding:0;background:transparent/);
  assert.match(recoveryCss, /\.jluxe-pending-pay-gateways>\.jluxe-payment-method-item>label\.jluxe-payment-card\{display:flex;width:100%\}/);
  assert.doesNotMatch(recoveryCss, /\.jluxe-pending-pay-gateways>\.wc_payment_method\{/);
  assert.doesNotMatch(recoveryCss, /\.jluxe-pending-pay-gateways>\.wc_payment_method>label\{display:inline-flex/);
});

test("R112 global notice localizes its timer and switches destinations by pending-order count", async (t) => {
  const dom = new JSDOM(`<!doctype html><html><body>
    <header><a href="https://shop.test/my-account/">حساب کاربری</a></header>
    <nav><a href="https://shop.test/my-account/orders/">سفارش‌ها</a></nav>
    <aside class="jluxe-pending-global-notice" data-jluxe-pending-global-notice data-ajax-url="https://shop.test/admin-ajax.php" hidden>
      <span><strong data-jluxe-pending-global-title></strong><span data-jluxe-pending-global-detail></span><span data-jluxe-pending-global-timer hidden></span></span>
      <a class="jluxe-pending-global-notice__link" href="https://shop.test/my-account/orders/">مشاهده سفارش</a>
      <button type="button" data-jluxe-pending-global-dismiss>×</button>
    </aside>
  </body></html>`, { url: "https://shop.test/", runScripts: "outside-only" });
  t.after(() => dom.window.close());
  const { window } = dom;
  const expiry = Math.floor(Date.now() / 1000) + 130;
  window.fetch = async () => ({ ok: true, json: async () => ({ success: true, data: { has_pending: true, count: 1, latest: { order_id: 900, url: "https://shop.test/checkout/order-pay/900/", expires_timestamp: expiry } } }) });
  window.eval(read("src/pending-order-notice.js"));
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  await new Promise((resolve) => setTimeout(resolve, 0));
  const notice = window.document.querySelector("[data-jluxe-pending-global-notice]");
  const link = notice.querySelector(".jluxe-pending-global-notice__link");
  assert.equal(link.textContent, "پرداخت سفارش");
  assert.equal(link.href, "https://shop.test/checkout/order-pay/900/");
  assert.match(notice.querySelector("[data-jluxe-pending-global-timer]").textContent, /[۰-۹]{2}:[۰-۹]{2}/);
  assert.deepEqual([...window.document.querySelectorAll('a[href*="my-account"] [data-jluxe-pending-order-badge]')].map((badge) => badge.textContent), ["۱", "۱"]);
});

test("R112 order-count badges are applied to header and mobile account links even when notice dismissal is remembered", async (t) => {
  const dom = new JSDOM(`<!doctype html><html><body>
    <header><a href="/my-account/">حساب</a></header><nav><a href="/my-account/orders/">سفارش‌ها</a></nav>
    <aside data-jluxe-pending-global-notice data-ajax-url="/admin-ajax.php" hidden>
      <strong data-jluxe-pending-global-title></strong><span data-jluxe-pending-global-detail></span><span data-jluxe-pending-global-timer hidden></span>
      <a class="jluxe-pending-global-notice__link" href="/my-account/orders/">مشاهده سفارش</a><button data-jluxe-pending-global-dismiss></button>
    </aside>
  </body></html>`, { url: "https://shop.test/", runScripts: "outside-only" });
  t.after(() => dom.window.close());
  const { window } = dom;
  window.fetch = async () => ({ ok: true, json: async () => ({ success: true, data: { has_pending: true, count: 2, latest: { order_id: 901, url: "/pay/901", expires_timestamp: Math.floor(Date.now() / 1000) + 300 } } }) });
  window.eval(read("src/pending-order-notice.js"));
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  await new Promise((resolve) => setTimeout(resolve, 0));
  const notice = window.document.querySelector("[data-jluxe-pending-global-notice]");
  const noticeLink = notice.querySelector(".jluxe-pending-global-notice__link");
  assert.equal(noticeLink.textContent, "مشاهده سفارش‌ها");
  assert.equal(noticeLink.href, "https://shop.test/my-account/orders/");
  notice.querySelector("[data-jluxe-pending-global-dismiss]").click();
  assert.equal(notice.hidden, true);
  assert.deepEqual([...window.document.querySelectorAll('a[href*="my-account"] [data-jluxe-pending-order-badge]')].map((badge) => badge.textContent), ["۲", "۲"]);
});

test("R109 global mobile notice uses private no-store AJAX and never embeds customer order data in cached markup", () => {
  const module = read("inc/woocommerce/pending-order-recovery.php");
  const assets = read("inc/assets.php");
  const js = read("src/pending-order-notice.js");
  const css = read("src/styles/pending-order-notice.css");
  const endpoint = module.slice(module.indexOf("function jluxe_pending_global_notice_ajax"), module.indexOf("function jluxe_pending_global_notice_mount"));
  const mount = module.slice(module.indexOf("function jluxe_pending_global_notice_mount"), module.indexOf("add_action( 'wp_footer', 'jluxe_pending_global_notice_mount'"));
  assert.match(module, /add_action\( 'wp_ajax_jluxe_pending_global_notice', 'jluxe_pending_global_notice_ajax' \)/);
  assert.match(module, /wp_ajax_nopriv_jluxe_pending_global_notice/);
  assert.match(endpoint, /jluxe_get_customer_unpaid_orders\( \$user_id, 20 \)/);
  assert.match(endpoint, /jluxe_get_guest_session_orders\( 20 \)/);
  assert.match(endpoint, /'expires_timestamp' => \(int\) \$entry\['expires_timestamp'\]/);
  assert.match(endpoint, /'url'\s+=> \$order->get_checkout_payment_url\(\)/);
  assert.match(endpoint, /no-store, private, max-age=0/);
  assert.match(endpoint, /'has_pending' => \$count > 0/);
  assert.doesNotMatch(mount, /is_user_logged_in|order_id|customer_id/);
  assert.match(assets, /src\/pending-order-notice\.js/);
  assert.match(assets, /src\/styles\/pending-order-notice\.css/);
  assert.match(js, /cache: "no-store"/);
  assert.match(js, /woocommerce-account/);
  assert.match(js, /dedicatedRecoveryCard/);
  assert.match(js, /data-jluxe-pending-order/);
  assert.match(js, /سفارش‌تان هنوز منتظر پرداخت است/);
  assert.match(js, /هر وقت فرصت داشتید، جزئیات سفارش را ببینید و ادامه دهید/);
  assert.match(mount, /مشاهده سفارش/);
  assert.doesNotMatch(js, /woocommerce-cart/);
  assert.doesNotMatch(js, /woocommerce-checkout/);
  assert.match(css, /--jluxe-active-dock-height/);
  assert.doesNotMatch(css, /@media\(min-width:768px\)\{\.jluxe-pending-global-notice\{display:none/);
  assert.match(js, /jluxePendingGlobalNoticeDismissed:\$\{latestKey\}/);
});

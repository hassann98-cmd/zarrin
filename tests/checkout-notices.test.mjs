import { readStorefrontCss } from "./helpers/storefront-css.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { JSDOM } from "jsdom";
import jqueryFactory from "jquery";

const source = fs.readFileSync(new URL("../assets/js/checkout-notices.js", import.meta.url), "utf8");
const classicTemplate = fs.readFileSync(new URL("../woocommerce/checkout/form-checkout.php", import.meta.url), "utf8");
const cartTemplate = fs.readFileSync(new URL("../woocommerce/cart/cart.php", import.meta.url), "utf8");
const themeStyles = fs.readFileSync(new URL("../style.css", import.meta.url), "utf8");
const storefrontStyles = readStorefrontCss();

test("WooCommerce info notices preserve the currency rendered by wc_price", () => {
  const infoPriceStyles = themeStyles.match(/\.woocommerce-info \.woocommerce-Price-amount[\s\S]*?(?=\.select2-container)/)?.[0] ?? "";
  assert.ok(infoPriceStyles, "the WooCommerce notice amount styles exist");
  assert.doesNotMatch(infoPriceStyles, /\.woocommerce-Price-currencySymbol\s*\{[^}]*display:\s*none/i);
  assert.doesNotMatch(infoPriceStyles, /\.woocommerce-Price-amount::after\s*\{[^}]*content\s*:/i);
});

test("checkout has no duplicate coupon entry; coupon application stays on the cart", () => {
  const paymentColumn = classicTemplate.indexOf('<div id="jluxe-payment-column">');
  const nativePayment = classicTemplate.indexOf("woocommerce_checkout_payment()", paymentColumn);
  assert.ok(paymentColumn >= 0 && nativePayment > paymentColumn, "payment methods remain in the payment column");
  assert.doesNotMatch(classicTemplate, /data-classic-checkout-coupon|jluxe-checkout-coupon/);
  assert.match(cartTemplate, /name="coupon_code"/);
  assert.match(cartTemplate, /name="apply_coupon"/);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.woocommerce-form-coupon-toggle[\s\S]*?display: none;/);
  assert.doesNotMatch(source, /apply_coupon|applied_coupon_in_checkout|errored_coupon_in_checkout|aria-busy|is-loading/);
});

function bootClassicCheckout({ isLoggedIn = true, loginUrl = "https://shop.test/my-account/?redirect_to=https%3A%2F%2Fshop.test%2Fcheckout%2F" } = {}) {
  const dom = new JSDOM(
    `<!doctype html><html><body class="woocommerce-checkout">
      <div class="woocommerce">
        <div class="woocommerce-info" role="status" data-test-cashback>
          با ثبت این سفارش، مبلغ <span>۶۹,۷۸۰</span> به عنوان بازپرداخت (کش‌بک) به کیف پول شما واریز خواهد شد.
        </div>
        <div class="woocommerce-form-coupon-toggle"><div class="woocommerce-info" role="status">کد تخفیف دارید؟ برای نوشتن کد اینجا کلیک کنید</div></div>
        <div class="woocommerce-info" role="status" data-test-other-notice>اعلان عادی ووکامرس</div>
        <form class="checkout woocommerce-checkout">
          <div id="customer_details">اطلاعات ارسال</div>
          <div id="jluxe-payment-column"><div id="payment">روش پرداخت</div></div>
        </form>
      </div>
    </body></html>`,
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  const { window } = dom;
  const $ = jqueryFactory(window);
  window.jQuery = $;
  window.JLUXE_CHECKOUT_NOTICES = { isLoggedIn, loginUrl };
  window.eval(source);
  return { dom, window, document: window.document, $ };
}

test("checkout removes only the repeated cashback notice and default coupon prompt, including after WooCommerce refreshes", (t) => {
  const { dom, document, $ } = bootClassicCheckout();
  t.after(() => dom.window.close());

  assert.equal(document.querySelector("[data-test-cashback]"), null, "the repeated cashback notice is removed from the DOM");
  const toggle = document.querySelector(".woocommerce-form-coupon-toggle");
  const unrelated = document.querySelector("[data-test-other-notice]");
  assert.equal(toggle.hidden, true);
  assert.equal(toggle.getAttribute("aria-hidden"), "true");
  assert.equal(unrelated.hidden, false, "unrelated notices stay visible");
  assert.equal(document.querySelector("#jluxe-payment-column").hidden, false, "the payment methods remain visible in the same one-page checkout form");

  const refreshedCashback = document.createElement("div");
  refreshedCashback.className = "woocommerce-info";
  refreshedCashback.textContent = "بازپرداخت کش‌بک به کیف پول";
  document.querySelector(".woocommerce").append(refreshedCashback);
  const refreshedToggle = document.createElement("div");
  refreshedToggle.className = "woocommerce-form-coupon-toggle";
  refreshedToggle.textContent = "کد تخفیف دارید؟";
  document.querySelector(".woocommerce").append(refreshedToggle);
  $(document.body).trigger("updated_checkout");
  assert.equal(refreshedCashback.isConnected, false, "a refreshed cashback notice is removed again on update");
  assert.equal(refreshedToggle.hidden, true);
  assert.equal(refreshedToggle.getAttribute("aria-hidden"), "true");
});

test("guest cashback notice stays visible and gets a prominent checkout-return login button", (t) => {
  const loginUrl = "https://shop.test/my-account/?redirect_to=https%3A%2F%2Fshop.test%2Fcheckout%2F";
  const { dom, document, $, window } = bootClassicCheckout({ isLoggedIn: false, loginUrl });
  t.after(() => dom.window.close());

  const notice = document.querySelector("[data-test-cashback]");
  const login = notice.querySelector(".jluxe-checkout-cashback-login");
  assert.ok(notice, "guest still sees the cashback explanation");
  assert.ok(login, "a visible login CTA is added inside the notice");
  assert.equal(login.getAttribute("href"), loginUrl);
  assert.match(login.textContent, /ورود برای دریافت کش‌بک/);
  assert.match(login.getAttribute("aria-label"), /کیف پول/);

  const refreshed = document.createElement("div");
  refreshed.className = "woocommerce-info";
  refreshed.textContent = "بازپرداخت کش‌بک به کیف پول";
  document.querySelector(".woocommerce").append(refreshed);
  $(document.body).trigger("updated_checkout");
  assert.ok(refreshed.querySelector(".jluxe-checkout-cashback-login"), "the login link is restored after checkout refresh");
  $(document.body).trigger("updated_checkout");
  assert.equal(refreshed.querySelectorAll(".jluxe-checkout-cashback-login").length, 1, "refresh does not duplicate the button");
  assert.match(window.JLUXE_CHECKOUT_NOTICES.loginUrl, /redirect_to=/);
});

test("checkout localizes the account login URL with the checkout as post-auth return target", () => {
  const php = fs.readFileSync(new URL("../inc/woocommerce/checkout-fields.php", import.meta.url), "utf8");
  assert.match(php, /wp_localize_script\( 'jluxe-checkout-notices', 'JLUXE_CHECKOUT_NOTICES'/);
  assert.match(php, /'isLoggedIn' => is_user_logged_in\(\)/);
  assert.match(php, /add_query_arg\( 'redirect_to', \$checkout_url, \$account_url \)/);
});

test("order-pay endpoint is excluded from the OTP login redirect", () => {
  const php = fs.readFileSync(new URL("../inc/checkout-login.php", import.meta.url), "utf8");
  assert.match(php, /is_wc_endpoint_url\( 'order-pay' \)/);
});

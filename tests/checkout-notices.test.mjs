import { readStorefrontCss } from "./helpers/storefront-css.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { JSDOM } from "jsdom";
import jqueryFactory from "jquery";

const source = fs.readFileSync(new URL("../assets/js/checkout-notices.js", import.meta.url), "utf8");
const classicTemplate = fs.readFileSync(new URL("../woocommerce/checkout/form-checkout.php", import.meta.url), "utf8");
const reviewOrderTemplate = fs.readFileSync(new URL("../woocommerce/checkout/review-order.php", import.meta.url), "utf8");
const cartTotalsTemplate = fs.readFileSync(new URL("../woocommerce/cart/cart-totals.php", import.meta.url), "utf8");
const cartTemplate = fs.readFileSync(new URL("../woocommerce/cart/cart.php", import.meta.url), "utf8");
const themeStyles = fs.readFileSync(new URL("../style.css", import.meta.url), "utf8");
  const storefrontStyles = readStorefrontCss();
  const assetPlan = fs.readFileSync(new URL("../functions.php", import.meta.url), "utf8");
  assert.match(assetPlan, /'cart'\s*=>\s*array\( 'src\/styles\/route-cart-checkout\.css'/);
  assert.match(assetPlan, /'checkout'\s*=>\s*array\( 'src\/styles\/route-cart-checkout\.css'/);

test("WooCommerce info notices preserve the currency rendered by wc_price", () => {
  const infoPriceStyles = themeStyles.match(/\.woocommerce-info \.woocommerce-Price-amount[\s\S]*?(?=\.select2-container)/)?.[0] ?? "";
  assert.ok(infoPriceStyles, "the WooCommerce notice amount styles exist");
  assert.doesNotMatch(infoPriceStyles, /\.woocommerce-Price-currencySymbol\s*\{[^}]*display:\s*none/i);
  assert.doesNotMatch(infoPriceStyles, /\.woocommerce-Price-amount::after\s*\{[^}]*content\s*:/i);
});

test("coupon entry stays on the cart; cart and checkout render WooCommerce coupon amounts without a duplicate minus", () => {
  const paymentColumn = classicTemplate.indexOf('<div id="jluxe-payment-column">');
  const nativePayment = classicTemplate.indexOf("woocommerce_checkout_payment()", paymentColumn);
  assert.ok(paymentColumn >= 0 && nativePayment > paymentColumn, "payment methods remain in the payment column");
  assert.doesNotMatch(classicTemplate, /data-classic-checkout-coupon|jluxe-checkout-coupon/);
  assert.match(reviewOrderTemplate, /wc_cart_totals_coupon_html\( \$coupon \)/);
  assert.doesNotMatch(reviewOrderTemplate, /<span>-<\?php\s+wc_cart_totals_coupon_html/);
  assert.match(cartTotalsTemplate, /wc_cart_totals_coupon_html\( \$coupon \)/);
  assert.doesNotMatch(cartTotalsTemplate, /<span>-<\?php\s+wc_cart_totals_coupon_html/);
  assert.match(cartTemplate, /name="coupon_code"/);
  assert.match(cartTemplate, /name="apply_coupon"/);
  assert.match(storefrontStyles, /body\.woocommerce-checkout \.woocommerce-form-coupon-toggle,[\s\S]*?display: none !important;/);
  const commerceHooks = fs.readFileSync(new URL("../inc/woocommerce/hooks.php", import.meta.url), "utf8");
  const checkoutFields = fs.readFileSync(new URL("../inc/woocommerce/checkout-fields.php", import.meta.url), "utf8");
  assert.match(commerceHooks, /add_action\( 'wp', 'jluxe_remove_checkout_coupon_form', 20 \)/);
  assert.match(checkoutFields, /remove_action\( 'woocommerce_before_checkout_form', 'woocommerce_checkout_coupon_form', 10 \)/);
  assert.doesNotMatch(source, /apply_coupon|applied_coupon_in_checkout|errored_coupon_in_checkout|aria-busy|is-loading/);
});

function bootClassicCheckout() {
  const dom = new JSDOM(
    `<!doctype html><html><body class="woocommerce-checkout">
      <div class="woocommerce">
        <div class="woocommerce-info" role="status" data-test-cashback>
          با ثبت این سفارش، مبلغ <span>۶۹,۷۸۰</span> به عنوان بازپرداخت (کش‌بک) به کیف پول شما واریز خواهد شد.
        </div>
        <div class="woocommerce-form-coupon-toggle"><div class="woocommerce-info" role="status">کد تخفیف دارید؟ برای نوشتن کد اینجا کلیک کنید</div></div>
        <div class="woocommerce-info" role="status" data-test-other-notice>اعلان عادی ووکامرس</div>
        <nav class="jluxe-checkout-stepper"><ol><li aria-current="step" data-jluxe-step="shipping">اطلاعات ارسال</li><li data-jluxe-step="payment">پرداخت</li></ol></nav>
        <form class="checkout woocommerce-checkout">
          <div id="customer_details">اطلاعات ارسال</div>
          <div id="jluxe-payment-column" hidden><div id="payment" style="display:none">روش پرداخت</div></div>
        </form>
      </div>
    </body></html>`,
    { url: "https://shop.test/checkout/", runScripts: "outside-only" },
  );
  const { window } = dom;
  const routeStyle = window.document.createElement("style");
  routeStyle.textContent = fs.readFileSync(new URL("../src/styles/route-cart-checkout.css", import.meta.url), "utf8");
  window.document.head.append(routeStyle);
  const $ = jqueryFactory(window);
  window.jQuery = $;
  window.eval(source);
  return { dom, window, document: window.document, $ };
}

test("checkout removes the repeated cashback notice and CSS-hides native or injected coupon toggles, including after refreshes", (t) => {
  const { dom, document, $ } = bootClassicCheckout();
  t.after(() => dom.window.close());

  assert.equal(document.querySelector("[data-test-cashback]"), null, "the repeated cashback notice is removed from the DOM");
  const toggle = document.querySelector(".woocommerce-form-coupon-toggle");
  const unrelated = document.querySelector("[data-test-other-notice]");
  assert.equal(toggle.hidden, false, "CSS does not mutate the DOM's hidden state");
  assert.equal(document.defaultView.getComputedStyle(toggle).display, "none", "the checkout coupon disclosure is not visible even if a plugin injects it");
  assert.equal(unrelated.hidden, false, "unrelated notices stay visible");
  assert.equal(document.querySelector(".jluxe-checkout-stepper [aria-current=step]").textContent, "اطلاعات ارسال");
  assert.equal(document.querySelector("#jluxe-payment-column").hidden, true, "notice handling leaves the classic step flow unchanged");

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
  assert.equal(refreshedToggle.hidden, false);
  assert.equal(document.defaultView.getComputedStyle(refreshedToggle).display, "none", "the CSS backstop hides coupon toggles injected after AJAX refresh");
});

test("order-pay endpoint is excluded from the OTP login redirect", () => {
  const php = fs.readFileSync(new URL("../inc/checkout-login.php", import.meta.url), "utf8");
  assert.match(php, /is_wc_endpoint_url\( 'order-pay' \)/);
});

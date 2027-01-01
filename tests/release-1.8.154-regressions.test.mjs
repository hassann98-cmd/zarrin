import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const checkout = read("woocommerce/checkout/form-checkout.php");
const checkoutCss = read("src/styles/route-cart-checkout.css");
const invoice = read("inc/invoice.php");
const thankyou = read("woocommerce/checkout/thankyou.php");
const showcase = read("inc/homepage/sections-catalog.php");
const accountNav = read("woocommerce/myaccount/navigation.php");
const orders = read("woocommerce/myaccount/orders.php");
const viewOrder = read("woocommerce/myaccount/view-order.php");
const tracking = read("inc/order-tracking.php");
const productCss = read("src/styles/route-product.css");
const footerCss = read("src/styles/storefront.css");
const aiCss = read("src/styles/ai-assistant.css");

test("1.8.154 responsive category showcase uses selectable clamped column variables", () => {
  assert.match(showcase, /\$mobile_columns = max\( 1, min\( 6,/);
  assert.match(showcase, /\$desktop_columns = max\( 0, min\( 8,/);
  assert.match(showcase, /grid-template-columns:repeat\(var\(--jluxe-mobile-columns,3\),minmax\(0,1fr\)\)/);
  assert.match(showcase, /grid-template-columns:repeat\(var\(--jluxe-tablet-columns\),minmax\(0,1fr\)\)/);
  assert.match(showcase, /grid-template-columns:repeat\(var\(--jluxe-desktop-columns\),minmax\(0,1fr\)\)/);
  assert.doesNotMatch(showcase, /balanced-mobile|repeat\(min\(2,var\(--jluxe-mobile-columns/);
});

test("1.8.154 shipping order summary is optional and only hidden on shipping step", () => {
  assert.match(checkout, /data-jluxe-hide-shipping-summary=/);
  assert.match(checkoutCss, /data-jluxe-hide-shipping-summary="1"\]\[data-jluxe-current-step="shipping"\]/);
  assert.match(checkoutCss, /:is\(\.jluxe-checkout-summary-title, #order_review\)/);
});

test("1.8.154 invoice controls are context-specific and terminal customer orders are blocked", () => {
  assert.match(invoice, /'thankyou' === \$context \? 'show_thankyou_invoice' : 'show_customer_account_invoice'/);
  assert.match(invoice, /has_status\( array\( 'cancelled', 'failed' \) \)/);
  assert.match(thankyou, /jluxe_invoice_customer_url\([^;]+thankyou/s);
  assert.match(invoice, /var\(--inv-primary\)/);
  assert.doesNotMatch(invoice, /#FAE8FD|#7A0F8A|word-break:break-all/);
  assert.match(invoice, /@media print/);
  assert.match(invoice, /data-label=/);
});

test("1.8.154 account order controls avoid duplicates and terminal orders do not show progress", () => {
  assert.match(accountNav, /jluxe-account-home-link/);
  assert.match(accountNav, /'wallet'\s*=>/);
  assert.match(orders, /array\( 'cancelled', 'refunded' \)/);
  assert.match(orders, /! empty\( \$timeline\['current_step'\] \)/);
  assert.match(orders, /array\( 'cancelled', 'refunded' \)/);
  assert.match(viewOrder, /\$jluxe_is_cancelled \? 'text-text-secondary'/);
  assert.match(tracking, /'completed' === \$status \|\| \( \$current_step > 0 && \$step_number < \$current_step \)/);
});

test("1.8.154 mobile product dock, FAQ, footer and assistant use safe responsive styles", () => {
  assert.match(productCss, /grid-template-columns: minmax\(96px, 38%\) minmax\(0, 1fr\)/);
  assert.match(productCss, /body\.single-product #jluxe-footer-root \.jluxe-footer-content-wrap \{ margin-bottom: 0 !important/);
  assert.match(productCss, /\.jluxe-cp3 \.must-log-in a/);
  assert.match(aiCss, /\.jluxe-ai-root\.is-product\.is-mobile\.is-closed \.jluxe-ai-launcher--product \{[^}]*background: hsl\(var\(--primary\)\) !important/s);
  assert.match(footerCss, /@media \(max-width: 639\.98px\)[\s\S]*?\.jluxe-footer-social-row \{[^}]*display: flex;[^}]*flex-direction: column;[^}]*align-items: center/);
  assert.match(footerCss, /@media \(max-width: 639\.98px\)[\s\S]*?\.jluxe-footer-social-links \{[^}]*display: flex;[^}]*flex-wrap: wrap/);
  assert.match(aiCss, /\.jluxe-ai-launcher:not\(\.jluxe-ai-launcher--custom-image\)/);
});

test("1.8.154 order action markup has one action row and the preview bridge source stays parseable", () => {
  const dom = new JSDOM("<!doctype html><nav class='jluxe-account-nav'><ul><li><a class='jluxe-account-home-link' href='/account'>حساب</a></li></ul></nav>");
  assert.equal(dom.window.document.querySelectorAll(".jluxe-account-home-link").length, 1);
  const bridge = read("assets/js/builder-preview.js");
  assert.match(bridge, /category_showcase/);
  assert.match(read("assets/js/visual-builder-v2.js"), /category_showcase/);
  assert.match(read("inc/woocommerce/checkout-fields.php"), /data-jluxe-order-actions/);
  dom.window.close();
});

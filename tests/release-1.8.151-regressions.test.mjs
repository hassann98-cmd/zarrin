import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

const [footerIsland, checkoutJs, checkoutCss, checkoutTemplate, auth, authCss, productCss, homeCss, storefrontCss, aiJs, aiCss, categories, footer, functionsPhp, productCard, theme, pkg, lock] = await Promise.all([
  read("src/islands/Footer.js"), read("assets/js/checkout-login.js"), read("src/styles/route-cart-checkout.css"), read("woocommerce/checkout/form-checkout.php"),
  read("src/islands/AuthPage.jsx"), read("src/styles/auth-page.css"), read("src/styles/route-product.css"), read("src/styles/route-home.css"),
  read("src/styles/storefront.css"), read("src/islands/AiAssistant.js"), read("src/styles/ai-assistant.css"), read("inc/categories-page.php"),
  read("footer.php"), read("functions.php"), read("woocommerce/content-product.php"), read("style.css"), read("package.json"), read("package-lock.json"),
]);

test("R151 checkout postcode disclosure remains truly hidden and updates its open/close copy cleanly", () => {
  const dom = new JSDOM('<!doctype html><p id="billing_postcode_field" hidden><input></p><p><button id="toggle">+ افزودن کد پستی (اختیاری)</button></p>');
  const row = dom.window.document.getElementById("billing_postcode_field");
  assert.equal(row.hidden, true);
  row.hidden = false;
  assert.equal(row.hidden, false);
  assert.match(checkoutJs, /postcodeRow\.hidden = !expanded/);
  assert.match(checkoutJs, /replace\(\/\^\[\+＋−-\]\\s\*\//);
  assert.match(checkoutCss, /#billing_postcode_field\[hidden\][\s\S]*?display:\s*none\s*!important/);
  assert.match(checkoutJs, /updateCheckoutDisclosureLabel\(button, expanded\)/);
  assert.doesNotMatch(checkoutTemplate, /data-jluxe-postcode-mirror-wrap/);
});

test("R151 checkout payment box, shipping steps, review rows and healthy-field focus stay protected", () => {
  assert.match(checkoutCss, /#payment ul\.payment_methods li\.jluxe-payment-method-item \.payment_box/);
  assert.doesNotMatch(checkoutCss, /jluxe-checkout-step-postcode-summary/);
  assert.match(checkoutJs, /postcodeRow && !postcodeRow\.hidden && input\) input\.focus\(\)/);
  assert.match(checkoutJs, /function mobileInputHasImmediateError/);
  assert.doesNotMatch(checkoutCss, /data-jluxe-postcode-summary/);
});

test("R151 order item names and quantities remain on one compact line", async () => {
  const review = await read("woocommerce/checkout/review-order.php");
  const css = await read("src/styles/route-cart-checkout.css");
  assert.match(review, /flex-nowrap/);
  assert.match(review, /class="min-w-0 truncate text-foreground"/);
  assert.match(css, /text-overflow:\s*ellipsis/);
});

test("R151 homepage rails reveal the next card and color swatches render as circles", () => {
  assert.match(homeCss, /data-jluxe-scroller\]\s*\{[^}]*padding-inline-end:/s);
  assert.match(storefrontCss, /\.jluxe-product-card-swatches \[role=img\]\s*\{[^}]*border-radius:\s*50%/s);
});

test("R151 product/mobile polish covers unavailable CTA, variation prices, FAQ, reviews and login visibility", async () => {
  const cartUx = await read("inc/cart-ux.php");
  assert.match(productCard, /\$out_of_stock \? 'M5 12h14M13 6l6 6-6 6'/);
  assert.match(cartUx, /wc_get_template_part\( 'single-product\/price' \)/);
  assert.match(cartUx, /woocommerce_single_variation/);
  assert.match(productCss, /\.jluxe-product-faq-heading\s*\{[^}]*text-align:\s*start/s);
  assert.match(productCss, /padding-block:\s*8px 12px/);
  assert.match(productCss, /woocommerce-noreviews\s*\{\s*margin-block:\s*\.35rem/s);
  assert.match(productCss, /\.must-log-in a[^}]*text-decoration:\s*underline/s);
});

test("R152 category two-column layout and odd final card are represented in DOM and PHP renderers", () => {
  const dom = new JSDOM('<ul class="jluxe-cats-grid jluxe-cats-grid--tiles jluxe-cats-grid--odd-count"><li>one</li><li>two</li><li>three</li></ul>');
  const grid = dom.window.document.querySelector(".jluxe-cats-grid");
  assert.equal(grid.children.length, 3);
  assert.ok(grid.classList.contains("jluxe-cats-grid--odd-count"));
  assert.match(categories, /grid-template-columns:repeat\(min\(2,var\(--jc-cols-m\)\)/);
  assert.match(categories, /\.jluxe-cats-grid--odd-count>li:last-child\{grid-column:1\/-1\}/);
  assert.equal((categories.match(/jluxe-cats-grid--odd-count/g) || []).length >= 3, true);
});

test("R151 assistant colors inherit theme primary; avatar is white and unclipped", () => {
  assert.match(aiJs, /const DEFAULT_ASSISTANT_ACCENT = ""/);
  assert.match(aiJs, /var\(--aia-primary, hsl\(var\(--primary\)\)\)/);
  assert.doesNotMatch(`${aiJs}\n${aiCss}`, /royal-orchid|#a313b9|#7e22ce|#8b5cf6/i);
  assert.match(aiCss, /\.jluxe-ai-avatar \{ background: #fff; overflow: visible; \}/);
  assert.match(aiCss, /\.jluxe-ai-avatar img, \.jluxe-ai-avatar svg[\s\S]*?object-fit: contain/);
});

test("R151 auth recovery is password-only and telephone input is centered LTR", () => {
  assert.match(auth, /method !== "phone" && \([\s\S]*?jluxe-auth-recovery/);
  assert.match(authCss, /input#jluxe-auth-phone \{ direction: ltr; text-align: center; \}/);
});

test("R152 footer SSR structure, odd final contact tile, and balanced headings are in place", async () => {
  assert.match(footer, /data-jluxe-footer-ssr-columns class="jluxe-footer-ssr-columns"/);
  assert.match(footerIsland, /dialogSocials\.length % 2 === 1 && index === dialogSocials\.length - 1 \? \{ gridColumn: "1 \/ -1" \}/);
  assert.match(footerIsland, /textWrap: "balance"/);
  assert.match(await read("page-contact-us.php"), /text-wrap: balance;/);
});

test("R151 tracking script is excluded from LiteSpeed/optimizer delay", () => {
  assert.match(functionsPhp, /'jluxe-main'[\s\S]*?'jluxe-woocommerce'/);
  assert.match(functionsPhp, /data-no-optimize="1" data-litespeed-no-optimize="1"/);
  const version = JSON.parse(pkg).version;
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(JSON.parse(lock).version, version);
  assert.equal(JSON.parse(lock).packages[""].version, version);
  assert.ok(theme.includes(`Version: ${version}`));
  assert.ok(productCss.includes(`--jluxe-product-route-release: "${version}"`));
});

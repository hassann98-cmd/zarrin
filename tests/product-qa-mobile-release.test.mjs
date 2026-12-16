import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("product Q&A keeps AJAX hooks and renders both questions and ask form as FAQ details", () => {
  const php = read("inc/qa.php");
  const css = read("src/styles/route-product.css");
  assert.match(php, /<details class="cp3-faq-item cp3-qa-ask">/);
  assert.match(php, /<details class="cp3-faq-item cp3-qa-item">/);
  assert.match(php, /class="cp3-qa-form-row"/);
  assert.match(php, /class="jluxe-qa-submit cp3-qa-submit/);
  for (const hook of ["id=\"qa\"", "data-cp3-section=", "data-jluxe-qa-form", "data-jluxe-qa-message", "jluxe_qa_nonce", "name=\"product_id\"", "name=\"question\"", "name=\"name\"", "jluxe_qa_company"]) {
    assert.ok(php.includes(hook), `retained AJAX contract: ${hook}`);
  }
  assert.match(php, /پرسشی درباره این کالا دارید/); // Persian form title remains server-rendered.
  assert.match(php, /پاسخ این پرسش پس از بررسی منتشر می‌شود/);
  assert.match(css, /\.jluxe-qa \.cp3-faq-item summary/);
  assert.match(css, /\.jluxe-qa \.cp3-qa-form-row/);
});

test("CP3 mobile tabs fit from 360px and keep a narrow-screen scroll fallback", () => {
  const reference = read("woocommerce/content-single-product-reference.php");
  const classic = read("woocommerce/content-single-product-classic.php");
  for (const source of [reference, classic]) {
    assert.match(source, /@media \(min-width:360px\) and \(max-width:767\.98px\)/);
    assert.match(source, /flex:1 1 0;min-width:0/);
    assert.match(source, /font-size:clamp\(8\.5px,2\.5vw,10px\)/);
    assert.match(source, /@media \(max-width:359\.98px\)/);
    assert.match(source, /@media \(min-width:360px\)[\s\S]*?scroll-behavior:auto/);
    assert.match(source, /@media \(max-width:359\.98px\)[\s\S]*?-webkit-overflow-scrolling:auto;scroll-behavior:auto/);
    assert.match(source, /@media \(max-width:319\.98px\).*scroll-behavior:smooth/s);
    assert.match(source, /\.cp3-sechead\{padding-inline:6px;gap:10px\}/);
    assert.match(source, /\.cp3-num\{box-sizing:border-box;min-width:24px;min-height:24px/);
  }
  assert.match(reference, /\.jluxe-product-reference \.cp3-details-main\{box-sizing:border-box;padding-inline:12px\}/);
});

test("login return destinations are attached at account entry points and validated server-side", () => {
  const router = read("src/lib/auth-navigation.js");
  const auth = read("src/islands/AuthPage.jsx");
  const phpAuth = read("inc/auth.php");
  const reviews = read("inc/reviews.php");
  const checkout = read("inc/checkout-login.php");
  const trackPage = read("page-track-order.php");
  const trackJs = read("assets/js/order-tracking.js");
  assert.match(router, /destination\.searchParams\.set\("redirect_to", current\.href\)/);
  assert.match(auth, /sessionStorage\?\.setItem\(POST_AUTH_STORAGE_KEY, safe\)/);
  assert.match(auth, /document\.referrer/);
  assert.match(auth, /sessionStorage\?\.removeItem\(POST_AUTH_STORAGE_KEY\)/);
  assert.match(auth, /window\.location\.assign\(destination\)/);
  assert.match(phpAuth, /wp_validate_redirect\( \$redirect, \$fallback \)/);
  assert.match(phpAuth, /add_filter\( 'woocommerce_login_redirect'/);
  assert.match(phpAuth, /add_filter\( 'login_redirect'/);
  assert.match(reviews, /'#sec-reviews'/);
  assert.match(reviews, /\$args\['must_log_in'\]/);
  assert.match(checkout, /function jluxe_checkout_current_url\(\): string/);
  assert.match(checkout, /wp_validate_redirect\( \$candidate, \$fallback \)/);
  assert.match(checkout, /add_query_arg\( 'redirect_to', \$current_checkout/);
  assert.match(trackPage, /'loginUrl'/);
  assert.match(trackJs, /searchParams\.set\("redirect_to", current\.href\)/);
});

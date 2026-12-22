import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("product Q&A isolates its accordion chevron from the FAQ heading icon and keeps AJAX hooks", () => {
  const php = read("inc/qa.php");
  const css = read("src/styles/route-product.css");
  assert.match(php, /<details class="cp3-faq-item cp3-qa-ask">/);
  assert.match(php, /<details class="cp3-faq-item cp3-qa-item">/);
  assert.equal((php.match(/class="cp3-qa-summary"/g) || []).length, 2);
  assert.equal((php.match(/class="qa-ic" aria-hidden="true">⌄<\/span>/g) || []).length, 2);
  assert.doesNotMatch(php, /<summary[^>]*cp3-faq-head/);
  assert.doesNotMatch(php, /<summary[^>]*class="[^"]*\bic\b/);
  assert.match(php, /class="cp3-qa-form-row"/);
  assert.match(php, /class="jluxe-qa-submit cp3-qa-submit/);
  for (const hook of ["id=\"qa\"", "data-cp3-section=", "data-jluxe-qa-form", "data-jluxe-qa-message", "jluxe_qa_nonce", "name=\"product_id\"", "name=\"question\"", "name=\"name\"", "jluxe_qa_company"]) {
    assert.ok(php.includes(hook), `retained AJAX contract: ${hook}`);
  }
  assert.match(php, /پرسشی درباره این کالا دارید/);
  assert.match(php, /پاسخ این پرسش پس از بررسی منتشر می‌شود/);
  assert.match(css, /\.jluxe-cp3 \.cp3-qa \.cp3-faq-item summary \.qa-ic/);
  assert.match(css, /\.jluxe-qa \.cp3-faq-item summary \.qa-ic/);
  assert.match(css, /\[open\] summary \.qa-ic/);
  assert.match(css, /\.jluxe-cp3 \.cp3-qa \.cp3-qa-ask \{ margin-bottom:0; \}/);
});

test("CP3 mobile tabs use label-sized non-truncating items, fit 360–412px, and scroll only below 360px", () => {
  const reference = read("woocommerce/content-single-product-reference.php");
  const classic = read("woocommerce/content-single-product-classic.php");
  const expectedTab = /\.jluxe-cp3 \.cp3-tab\{box-sizing:border-box;flex:0 1 auto;min-width:0;white-space:nowrap;min-height:36px;padding:6px clamp\(4px,1\.4vw,8px\);font-size:clamp\(9\.5px,2\.55vw,11\.5px\);line-height:1\.35;border:1px solid transparent;border-radius:999px;text-align:center;font-weight:700;/;
  for (const source of [reference, classic]) {
    assert.match(source, /@media \(min-width:360px\) and \(max-width:767\.98px\)/);
    assert.match(source, /\.jluxe-cp3 \.cp3-nav\{box-sizing:border-box;display:block;overflow:hidden;padding:4px;border-radius:999px\}/);
    assert.match(source, /\.jluxe-cp3 \.cp3-tabs\{display:flex;flex-wrap:nowrap;align-items:center;justify-content:space-between;gap:2px;width:100%;min-width:0;box-sizing:border-box;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;padding:0\}/);
    assert.match(source, expectedTab);
    assert.doesNotMatch(source, /\.jluxe-cp3 \.cp3-tab\{[^}]*text-overflow:clip/);
    assert.match(source, /\.jluxe-cp3 \.cp3-tabs\.is-fit\{justify-content:center;gap:4px\}/);
    assert.match(source, /@media \(max-width:359\.98px\)/);
    assert.match(source, /@media \(max-width:319\.98px\).*scroll-behavior:smooth/s);
    for (const label of ["توضیحات", "مشخصات", "دیدگاه‌ها", "پرسش‌وپاسخ", "سوالات متداول"]) assert.ok(source.includes(label));
  }
  const refMobile = reference.slice(reference.indexOf("@media (min-width:360px)"), reference.indexOf("</style>"));
  assert.equal((refMobile.match(/\.jluxe-cp3 \.cp3-tabs\{/g) || []).length, 3, "one row-fit rule, one sub-360 fallback rule, and the under-320 scroll behavior");
});

test("number badges and section-heading spacing are consistent at every viewport", () => {
  for (const path of ["woocommerce/content-single-product-reference.php", "woocommerce/content-single-product-classic.php"]) {
    const source = read(path);
    assert.match(source, /\.jluxe-cp3 \.cp3-sechead\{display:flex;align-items:center;gap:10px;padding-inline:6px;margin-bottom:12px\}/);
    assert.match(source, /\.jluxe-cp3 \.cp3-num\{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;min-width:26px;min-height:26px;padding:0 7px;border:1px solid hsl\(var\(--primary\)\/\.22\);border-radius:9px;background:hsl\(var\(--primary\)\/\.08\);color:hsl\(var\(--primary\)\);font-size:13px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums\}/);
  }
  const reference = read("woocommerce/content-single-product-reference.php");
  assert.match(reference, /\.jluxe-product-reference \.cp3-details-main\{box-sizing:border-box;padding-inline:12px\}/);
  assert.match(reference, /\.jluxe-product-reference \.cp3-related\{box-sizing:border-box;padding-inline:12px\}/);
});

test("auth redirects reject logout/login endpoints while preserving valid site returns and admin login", () => {
  const router = read("src/lib/auth-navigation.js");
  const auth = read("src/islands/AuthPage.jsx");
  const phpAuth = read("inc/auth.php");
  const reviews = read("inc/reviews.php");
  const checkout = read("inc/checkout-login.php");
  const trackPage = read("page-track-order.php");
  const trackJs = read("assets/js/order-tracking.js");
  assert.match(router, /destination\.searchParams\.set\("redirect_to", current\.href\)/);
  assert.match(auth, /decodedPath\.includes\("wp-login\.php"\)/);
  assert.match(auth, /decodedPath\.includes\("customer-logout"\)/);
  assert.match(auth, /value\.toLowerCase\(\) === "logout"/);
  assert.match(auth, /sessionStorage\?\.setItem\(POST_AUTH_STORAGE_KEY, safe\)/);
  assert.match(auth, /document\.referrer/);
  assert.match(auth, /sessionStorage\?\.removeItem\(POST_AUTH_STORAGE_KEY\)/);
  assert.match(auth, /window\.location\.assign\(destination\)/);
  assert.match(phpAuth, /function jluxe_auth_validate_same_site_redirect/);
  assert.match(phpAuth, /function jluxe_auth_redirect_is_exit_target/);
  assert.match(phpAuth, /wp_validate_redirect\( \$candidate, '' \)/);
  assert.match(phpAuth, /\$_REQUEST\['redirect_to'\]/);
  assert.match(phpAuth, /add_filter\( 'woocommerce_login_redirect', 'jluxe_woocommerce_login_redirect', 99, 2 \)/);
  assert.match(phpAuth, /add_filter\( 'login_redirect', 'jluxe_login_redirect', 99, 3 \)/);
  assert.match(reviews, /'#sec-reviews'/);
  assert.match(reviews, /\$args\['must_log_in'\]/);
  assert.match(checkout, /function jluxe_checkout_current_url\(\): string/);
  assert.match(trackPage, /'loginUrl'/);
  assert.match(trackJs, /searchParams\.set\("redirect_to", current\.href\)/);
});

import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { JSDOM } from "jsdom";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const checkoutJs = read("assets/js/woocommerce.js");
const checkoutPhp = read("inc/woocommerce/checkout-fields.php");
const checkoutTemplate = read("woocommerce/checkout/form-checkout.php");
const shippingTemplate = read("woocommerce/cart/cart-shipping.php");
const route = read("src/styles/route-cart-checkout.css");
const storefront = read("src/styles/storefront.css");
const wooUi = read("assets/css/woocommerce-ui.css");
const homeCatalog = read("inc/homepage/sections-catalog.php");
const homeProducts = read("inc/homepage/sections-products.php");
const homeMedia = read("inc/homepage/sections-media.php");
const personalization = read("inc/storefront-personalization.php");
const aiCss = read("src/styles/ai-assistant.css");
const aiIsland = read("src/islands/AiAssistant.js");
const miniCart = read("src/islands/MiniCart.js");

test("R148 checkout source handles per-field immediate validation and suppresses empty terms markup", () => {
  assert.match(checkoutJs, /form\.addEventListener\(eventName, function \(event\) \{\s*clearEditedCheckoutFieldError\(event\.target\)/);
  assert.match(checkoutJs, /words\.length >= 2/);
  assert.match(checkoutJs, /isValidIranianMobile\(value\)/);
  assert.match(checkoutJs, /postcode === "" \|\| \/\^\\d\{10\}\$\//);
  assert.match(checkoutJs, /container\.nextElementSibling\.matches\("\[data-jluxe-required-error\]"\)/);
  assert.match(checkoutPhp, /ob_start\(\);\s*wc_get_template\( 'checkout\/terms\.php' \);\s*\$terms_html = \(string\) ob_get_clean\(\);/);
  assert.match(checkoutPhp, /wp_strip_all_tags\( \$terms_html \).*stripos\( \$terms_html, '<input'/s);
  assert.match(route, /woocommerce-terms-and-conditions-wrapper:not\(:has\(input, a, p:not\(:empty\)\)\)/);
  assert.match(checkoutPhp, /'placeholder'\s*\]\s*=\s*'مثلاً 09123456789'/);
  assert.match(route, /input:-webkit-autofill\s*\{[^}]*box-shadow: 0 0 0 1000px hsl\(var\(--surface\)\) inset !important;[^}]*-webkit-text-fill-color: hsl\(var\(--foreground\)\) !important;/s);
  assert.match(route, /@media \(max-width: 767\.98px\)\s*\{\s*body\.woocommerce-checkout textarea \{ resize: none; \}/);
});

test("R148 postcode summary, unified postal wording, and reachable cashback login link are wired", () => {
  assert.match(checkoutTemplate, /data-jluxe-postcode-summary/);
  assert.match(checkoutJs, /data-jluxe-postcode-edit/);
  assert.match(checkoutJs, /postcodeSummary\.hidden = !\(isPost && postcodeValid && !postcodeMirrorEditing\)/);
  assert.doesNotMatch(shippingTemplate, /jluxe-shipping-card__postcode-tag|jluxe-shipping-postcode-hint/);
  assert.doesNotMatch(checkoutTemplate + shippingTemplate + checkoutJs, /کدپستی/);
  assert.match(checkoutPhp, /JLuxeCheckoutNoticeData.*loginUrl/s);
  assert.match(read("assets/js/checkout-notices.js"), /data-jluxe-checkout-cashback-login/);
  assert.match(read("assets/js/checkout-notices.js"), /content\.indexOf\("وارد شوید"\)/);
});

test("R148 checkout disclosures and card styling are sourced from accessible neutral/brand states", () => {
  const loginJs = read("assets/js/checkout-login.js");
  assert.match(loginJs, /updateCheckoutDisclosureLabel\(button, expanded\)/);
  assert.match(loginJs, /button\.textContent = expanded \? "− بستن " \+ subject : closed/);
  assert.match(route, /\.jluxe-checkout-optional-toggle,[\s\S]*?\.jluxe-checkout-postcode-toggle,[\s\S]*?text-decoration: none !important/);
  assert.match(route, /#shipping_method \.jluxe-shipping-card\s*\{[^}]*border: 1px solid hsl\(var\(--border\)\) !important;[^}]*background-color: hsl\(var\(--surface\)\) !important;/s);
  assert.match(route, /input\.payment_method:checked \+ label\.jluxe-payment-card\s*\{[^}]*border: 1\.5px solid hsl\(var\(--primary\)\) !important;[^}]*background-color: hsl\(var\(--primary\) \/ \.05\) !important;/s);
  assert.match(route, /li\.j[l]uxe-payment-method-item \.payment_box\s*\{[^}]*background: hsl\(var\(--muted\) \/ \.45\) !important;[^}]*border-radius: \.875rem/);
});

test("R148 mobile homepage cards and brand strip use balanced, readable layouts", () => {
  assert.match(personalization, /woocommerce-Price-currencySymbol\|jluxe-toman\|<svg/);
  assert.match(personalization, /\$normalized = rtrim\( \$normalized \) \. ' تومان'/);
  assert.match(homeCatalog, /count\( \$rows \) >= 2 && 0 === count\( \$rows \) % 2 && 0 !== count\( \$rows \) % 3/);
  assert.match(homeCatalog, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(homeCatalog, /\.jluxe-category-grid-ref-arrow\{display:none!important\}\.jluxe-category-grid-ref-scroll\{padding-inline:12px!important\}/);
  assert.match(homeProducts, /mt-2 flex flex-col items-end gap-0\.5 text-foreground/);
  assert.match(homeProducts, /jluxe-recommended-card-meta mt-2 flex flex-wrap items-center justify-between gap-1/);
  assert.match(homeProducts, /jluxe-recommended-card-price-row flex flex-wrap items-center justify-between gap-1/);
  assert.match(wooUi, /\.jluxe-recommended-panels-scroller\s*\{\s*scroll-padding-inline: 12px;/);
  assert.match(wooUi, /\.jluxe-recommended-panels-scroller > \.jluxe-home-panel\s*\{\s*flex: 0 0 calc\(100% - 22px\);\s*width: calc\(100% - 22px\);/);
  assert.match(homeMedia, /padding-inline-end:14px;border-inline-end:1px solid hsl\(var\(--border\)\)/);
  assert.match(homeMedia, /height:30px!important;min-width:56px;max-width:96px!important;max-height:30px!important;aspect-ratio:auto!important;object-fit:contain!important/);
});

test("R150 keeps city prompt concise and scopes all balanced-mobile card rules to grid mode", () => {
  assert.match(checkoutJs, /cityTrigger\.querySelector\("\[data-jluxe-location-value\]"\)\.textContent = cityOption && citySelect\.value && !isPrompt\(cityOption\) \? cityOption\.textContent\.trim\(\) : "انتخاب شهر";/);
  assert.match(checkoutPhp, /jluxe_cart_checkout_required_copy\( 'checkout_city_placeholder', 'انتخاب شهر' \)/);
  assert.match(checkoutPhp, /jluxe_cart_checkout_required_copy\( 'checkout_city_prompt', 'انتخاب شهر' \)/);
  assert.match(homeCatalog, /\.jluxe-category-showcase-v2--balanced-mobile \.jluxe-category-showcase-scroll-wrap\[data-mobile-layout="grid"\] \[data-jluxe-scroller\]\{display:grid!important;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(homeCatalog, /\.jluxe-category-showcase-v2--balanced-mobile \.jluxe-category-showcase-scroll-wrap\[data-mobile-layout="grid"\] \.jluxe-category-showcase-card\{flex:none!important;width:100%!important;min-width:0!important\}/);
  assert.match(homeCatalog, /\.jluxe-category-showcase-v2--balanced-mobile \.jluxe-category-showcase-scroll-wrap\[data-mobile-layout="grid"\] \.jluxe-category-showcase-image\{width:var\(--jluxe-mobile-image-size\)!important;height:var\(--jluxe-mobile-image-size\)!important;flex:none!important\}/);
  assert.match(homeCatalog, /\.jluxe-category-showcase-scroll-wrap\[data-mobile-layout="row"\] \.jluxe-category-showcase-grid,[\s\S]*?flex-wrap:nowrap/);
  assert.doesNotMatch(homeCatalog, /\.jluxe-category-showcase-v2--balanced-mobile \.jluxe-category-showcase-scroll-wrap \[data-jluxe-scroller\]/);
});

test("R148 AI launcher and toman symbol preserve the brand and readable glyph sizing", () => {
  assert.match(aiCss, /\.jluxe-ai-launcher:not\(\.jluxe-ai-launcher--custom-image\)\s*\{[^}]*background: hsl\(var\(--primary\)\);[^}]*color: hsl\(var\(--primary-foreground\)\);[^}]*box-shadow: 0 10px 24px hsl\(var\(--primary\) \/ \.32\)/s);
  assert.match(aiIsland, /background: customLauncherImage \? "transparent" : "hsl\(var\(--primary\)\)"/);
  assert.match(read("inc/woocommerce/pricing-toman.php"), /class="jluxe-toman-svg"/);
  assert.match(storefront + route, /\.jluxe-toman-svg,[\s\S]*?min-width: 1\.15em;[\s\S]*?height: 1\.05em;[\s\S]*?vertical-align: -\.15em;/);
  assert.match(storefront + route, /:is\(del, \.text-caption, \.jluxe-checkout-vpn-note\)[\s\S]*?font-size: 1\.15em/);
  assert.match(miniCart, /t\.qty > 1 \? e\.jsx\("button"/);
  assert.match(miniCart, /t\.qty <= 1 \? "حذف از سبد خرید" : "کاهش تعداد"/);
});

test("cashback notices recognize the Persian cash-refund wording and expose one keyboard-accessible login link", (t) => {
  const noticesJs = read("assets/js/checkout-notices.js");
  assert.match(noticesJs, /var isCashbackNotice = content\.indexOf\("بازپرداخت"\) !== -1 && \(content\.indexOf\("نقدی"\) !== -1 \|\| content\.indexOf\("کش‌بک"\) !== -1 \|\| content\.indexOf\("کیف پول"\) !== -1\);\s*if \(!isCashbackNotice\) continue;/);
  const dom = new JSDOM(`<!doctype html><html><body class="woocommerce-checkout">
    <div class="woocommerce-info">لطفاً برای دریافت پاداش بازپرداخت نقدی از این سفارش، وارد شوید.</div>
    <div class="woocommerce-info">لطفاً برای دریافت پاداش بازپرداخت نقدی از این سفارش، وارد شوید.</div>
  </body></html>`, { url: "https://shop.test/checkout/", runScripts: "outside-only" });
  t.after(() => dom.window.close());
  const { window } = dom;
  window.JLuxeCheckoutNoticeData = { loginUrl: "/account/?redirect_to=%2Fcheckout%2F" };
  window.eval(read("assets/js/checkout-notices.js"));
  const notices = window.document.querySelectorAll(".woocommerce-info");
  assert.equal(notices.length, 1, "duplicate cashback notices are still deduplicated");
  const link = notices[0].querySelector("[data-jluxe-checkout-cashback-login]");
  assert.ok(link);
  assert.equal(link.getAttribute("href"), "/account/?redirect_to=%2Fcheckout%2F");
  assert.equal(link.textContent, "ورود به حساب");
});

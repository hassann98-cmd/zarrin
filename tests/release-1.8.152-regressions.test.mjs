import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

const [checkoutFields, checkoutTemplate, shippingTemplate, checkoutJs, checkoutCss, checkoutLoginCss, storefrontCss, cartUx, wooJs, categories, aiCss, aiJs, productTemplate, productCss, footerJs, wooUiCss, footerTemplate, settings, style, pkg, lock] = await Promise.all([
  read("inc/woocommerce/checkout-fields.php"), read("woocommerce/checkout/form-checkout.php"), read("woocommerce/cart/cart-shipping.php"),
  read("assets/js/checkout-login.js"), read("src/styles/route-cart-checkout.css"), read("assets/css/checkout-login.css"), read("src/styles/storefront.css"),
  read("inc/cart-ux.php"), read("assets/js/woocommerce.js"), read("inc/categories-page.php"), read("src/styles/ai-assistant.css"), read("src/islands/AiAssistant.js"),
  read("woocommerce/content-single-product-reference.php"), read("src/styles/route-product.css"), read("src/islands/Footer.js"), read("assets/css/woocommerce-ui.css"), read("footer.php"), read("inc/theme-settings.php"), read("style.css"), read("package.json"), read("package-lock.json"),
]);

test("R152 postcode messaging identifies postal delivery as recommended and optional", () => {
  const copy = "برای ارسال پستی، واردکردن کد پستی توصیه می‌شود؛ اگر در دسترس نیست، خالی بگذارید.";
  assert.ok(checkoutFields.includes(copy));
  assert.ok(checkoutTemplate.includes(copy));
  assert.match(shippingTemplate, /کد پستی توصیه‌شده[\s\S]*?برای ارسال پستی وارد کنید؛ اختیاری/);
  assert.match(checkoutFields, /\$fields\[ \$address_type \]\[ \$key \]\['description'\] = \$postcode_description/);
});

test("R152 checkout disclosure preserves optional wording and healthy controls use neutral focus", () => {
  assert.match(checkoutJs, /var subject = closed\.replace[\s\S]*?button\.textContent = expanded \? "− بستن " \+ subject/s);
  assert.doesNotMatch(checkoutJs, /replace\(\/\\s\*\\\(اختیاری\\\)\$\//);
  assert.match(checkoutLoginCss, /input:focus:not\(\[aria-invalid="true"\]\)[\s\S]*?hsl\(var\(--foreground\) \/ \.45\)/);
  assert.match(checkoutCss, /focus-visible:not\(\[aria-invalid="true"\]\)/);
  assert.match(checkoutCss, /payment_box::before[\s\S]*?display: none !important/);
});

test("R152 suggested rails show a true peek and variation picker has live server and selected prices", async () => {
  assert.match(wooUiCss, /\.jluxe-recommended-panels-scroller > \.jluxe-home-panel\s*\{\s*flex: 0 0 calc\(100% - 22px\)/);
  assert.match(cartUx, /'priceHtml'\s*=> \$product->get_price_html\(\)/);
  assert.match(wooJs, /data\.priceHtml/);
  assert.match(await read("inc/woocommerce/checkout-fields.php"), /wp_enqueue_style\([\s\S]*?jluxe-woocommerce-ui/);
  assert.match(wooJs, /found_variation\.jluxeModalPrice/);
  assert.match(wooJs, /variation\.price_html/);
  assert.match(wooUiCss, /\[data-jluxe-swatch-type\][\s\S]*?aspect-ratio: 1 \/ 1;[\s\S]*?border-radius: 50%/);
  const swatches = await read("inc/woocommerce/product-single.php");
  assert.match(swatches, /data-jluxe-swatch-type="color"/);
  assert.match(swatches, /data-jluxe-swatch-type="image"/);
});

test("R152 category page defaults to two phone columns and uses a horizontal odd final card", () => {
  assert.match(categories, /'columns_mobile'\s*=> 2/);
  assert.match(categories, /\$posted\['columns_mobile'\] \?\? null, 1, 3, 2/);
  assert.match(categories, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(categories, /jluxe-cats-grid--odd-count>li:last-child \.jluxe-cats-card\{flex-direction:row-reverse/);
});

test("R152 assistant lightbox, live dot, avatar padding, and primary inheritance are theme-aware", () => {
  assert.match(aiCss, /\.jluxe-ai-lightbox \{[\s\S]*?background: color-mix\(in srgb, var\(--aia-primary, hsl\(var\(--primary\)\)\)/);
  assert.match(aiCss, /\.jluxe-ai-live-dot[\s\S]*?background: var\(--aia-primary, hsl\(var\(--primary\)\)\)/);
  assert.match(aiCss, /\.jluxe-ai-avatar[\s\S]*?padding: 3px/);
  assert.match(settings, /'primary_color'\s*=> ''/);
  assert.match(settings, /\$settings\['colors'\]\['primary'\]/);
  assert.doesNotMatch(aiJs.slice(aiJs.indexOf("const rootStyle"), aiJs.indexOf("const rootStyle") + 600), /"--aia-primary"/);
});

test("R152 product FAQ is RTL, mobile option arrows and unavailable icon overrides are removed", () => {
  assert.match(productTemplate, /<div class="cp3-faq-head" dir="rtl">/);
  assert.match(productCss, /\.jluxe-cp3 \.cp3-faq-head \{ direction: rtl; text-align: right; \}/);
  assert.match(productCss, /\.jluxe-option-strip\.has-overflow > \.jluxe-option-strip__arrow \{ display: none !important; \}/);
  assert.doesNotMatch(productCss, /\.jluxe-product-card-cta\.is-unavailable::after/);
});

test("R152 footer SSR columns have responsive grid CSS and all odd social tails span", () => {
  assert.match(footerTemplate, /jluxe-footer-ssr-columns\{display:contents!important\}/);
  assert.match(footerTemplate, /grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(footerJs, /dialogSocials\.length % 2 === 1 && index === dialogSocials\.length - 1/);
});

test("R152 package and theme metadata agree", () => {
  assert.equal(JSON.parse(pkg).version, "1.8.152");
  assert.equal(JSON.parse(lock).version, "1.8.152");
  assert.equal(JSON.parse(lock).packages[""].version, "1.8.152");
  assert.match(style, /Version: 1\.8\.152/);
});

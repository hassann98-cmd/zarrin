import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const manifest = JSON.parse(await read("assets/compiled/manifest.json"));
const compiled = (path) => read(`assets/compiled/${path}`);
const mainCssName = manifest["src/main.js"].css.find((name) => name.startsWith("assets/main-"));
const mainCss = await compiled(mainCssName);
const cartCss = await compiled(manifest["src/styles/route-cart-checkout.css"].file);
const productCss = await compiled(manifest["src/styles/route-product.css"].file);
const homeCss = await compiled(manifest["src/styles/route-home.css"].file);
const cartTemplate = await read("woocommerce/cart/cart.php");
const cartSource = await read("src/styles/route-cart-checkout.css");
const productSource = await read("src/styles/route-product.css");

test("1.8.86 product cards override WooCommerce borders on desktop and coarse hover without changing the sale band", () => {
  assert.match(mainCss, /body:not\(\.jluxe-design-neumorphism\) \.woocommerce ul\.products li\.product\.jluxe-product-card\{background:hsl\(var\(--muted\)\s*\/\s*\.48\);box-shadow:none;border:0/);
  assert.match(mainCss, /@media\s*\(hover:\s*hover\)\{body:not\(\.jluxe-design-neumorphism\) \.woocommerce ul\.products li\.product\.jluxe-product-card:hover\{background:hsl\(var\(--muted\)\s*\/\s*\.72\);box-shadow:none;border:0;transform:translateY\(-2px\)/);
  assert.match(mainCss, /@media\s*\(hover:\s*none\),\s*\(pointer:\s*coarse\)\{body:not\(\.jluxe-design-neumorphism\) \.woocommerce ul\.products li\.product\.jluxe-product-card:hover\{background:hsl\(var\(--muted\)\s*\/\s*\.48\);box-shadow:none;border:0;transform:none/);
  assert.match(homeCss, /body:not\(\.jluxe-design-neumorphism\) \.jluxe-home-special-band\{border:1\.5px solid hsl\(var\(--primary\)\s*\/\s*\.24\);background:linear-gradient\(135deg,hsl\(var\(--primary\)\s*\/\s*\.14\)/);
  assert.match(homeCss, /\.jluxe-home-special-band \.jluxe-product-card(?:,[^{}]+)?\{(?:box-shadow:none;background:#fff;border:0|border:0;background:#fff;box-shadow:none)\}/);
});

test("1.8.86 blog card structure stays shared while only the standard skin changes its surface", () => {
  assert.match(mainCss, /\.jluxe-blog-card\{[^}]*display:flex/);
  assert.match(mainCss, /\.jluxe-blog-card\{[^}]*flex-direction:column/);
  assert.match(mainCss, /\.jluxe-blog-card\{[^}]*overflow:hidden/);
  assert.match(mainCss, /\.jluxe-blog-card\{[^}]*text-align:right/);
  assert.match(mainCss, /\.jluxe-blog-card\{[^}]*direction:rtl/);
  assert.match(mainCss, /body:not\(\.jluxe-design-neumorphism\) \.jluxe-blog-card\{background:hsl\(var\(--muted\)\s*\/\s*\.5\);box-shadow:none;border:0/);
  assert.match(mainCss, /body:not\(\.jluxe-design-neumorphism\) \.jluxe-blog-card:hover\{background:hsl\(var\(--muted\)\s*\/\s*\.72\);box-shadow:none;border:0;transform:translateY\(-3px\)/);
});

test("1.8.86 cart panel classes and one-layer surfaces exclude quantity and toggle inputs from white field styling", () => {
  assert.match(cartTemplate, /class="jluxe-cart-panel overflow-hidden rounded-2xl border border-border"/);
  assert.match(cartTemplate, /class="jluxe-cart-summary flex h-fit flex-col gap-3 rounded-2xl border border-border p-5/);
  assert.match(cartCss, /body\.woocommerce-cart:not\(\.jluxe-design-neumorphism\) :is\(\.woocommerce-cart-form,\.cart_totals\)\{box-shadow:none!important;background:0 0!important;border:0!important\}/);
  assert.match(cartCss, /body\.woocommerce-cart:not\(\.jluxe-design-neumorphism\) :is\(\.jluxe-cart-panel,\.jluxe-cart-summary\),body\.woocommerce-checkout:not\(\.jluxe-design-neumorphism\) :is\(\.jluxe-checkout-panel,\.jluxe-checkout-summary\)\{background:hsl\(var\(--muted\)\s*\/\s*\.48\)!important;box-shadow:none!important;border:0!important\}/);
  assert.match(cartCss, /body\.woocommerce-cart:not\(\.jluxe-design-neumorphism\) \.woocommerce-cart-form__cart-item\{box-shadow:none!important;background:0 0!important;border:0!important/);
  assert.match(cartCss, /body\.woocommerce-checkout:not\(\.jluxe-design-neumorphism\) \.jluxe-checkout-cart-item\{box-shadow:none!important;background:#fff!important;border:0!important/);
  assert.match(cartSource, /input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\):not\(\[type="submit"\]\):not\(\[type="button"\]\):not\(\[type="hidden"\]\):not\(\.jluxe-qty-fa-input\):not\(\.qty\)/);
  assert.match(cartCss, /body\.woocommerce-cart:not\(\.jluxe-design-neumorphism\) \.jluxe-qty-fa-input,[^{}]*\.quantity\.jluxe-qty input\.qty\{background:0 0!important\}/);
  assert.doesNotMatch(cartCss, /body\.woocommerce-cart[^{}]*:is\(input,textarea,select\)\{background:hsl\(var\(--surface\)\)!important\}/);
});

test("1.8.86 mobile reference pills stay frameless and product lightboxes retain contain", async () => {
  assert.match(productCss, /reference-mobile-taxonomy__pill\{background:hsl\(var\(--muted\)\/?\.72\)!important;border:0!important\}/);
  assert.match(productCss, /reference-mobile-taxonomy__pill--brand,body\.single-product:not\(\.jluxe-design-neumorphism\) \.jluxe-product-reference \.reference-mobile-meta-item--delivery\{background:hsl\(var\(--primary\)\/.09\)!important;border:0!important\}/);
  const variationSurfaceRules = [...productCss.matchAll(/body\.single-product:not\(\.jluxe-design-neumorphism\) \.jluxe-product-reference \.reference-mobile-variation-options\{([^}]*)\}/g)];
  const variationSurfaceRule = variationSurfaceRules.at(-1);
  assert.ok(variationSurfaceRule, "standard reference variation container has a compiled override");
  assert.match(variationSurfaceRule[1], /background:0 0!important/);
  assert.match(variationSurfaceRule[1], /border:0!important/);
  assert.match(variationSurfaceRule[1], /box-shadow:none!important/);
  assert.match(variationSurfaceRule[1], /padding:0!important/);
  const reference = await read("woocommerce/content-single-product-reference.php");
  const classic = await read("woocommerce/content-single-product-classic.php");
  assert.match(reference, /jluxe-cp3-gallery-modal__track img\{[^}]*object-fit:contain/);
  assert.match(classic, /jluxe-cp3-gallery-modal__track img\{[^}]*object-fit:contain/);
  assert.match(productCss, /jluxe-description-gallery-modal__track img[^}]*object-fit:contain/);
  assert.match(productCss, /jluxe-review-photo-lightbox img[^}]*object-fit:contain/);
});

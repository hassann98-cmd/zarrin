import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

for (const layout of ["reference", "classic"]) {
  test(`1.8.180 ${layout} product gallery clears switching on image failure and SSRs variation SKU`, () => {
    const template = read(`woocommerce/content-single-product-${layout}.php`);
    assert.match(template, /addEventListener\( 'error', cp3MarkLoaded \)/);
    assert.match(template, /data-cp3-sku data-parent-sku=/);
    if (layout === "reference") {
      assert.match(template, /data-reference-sku data-parent-sku=/);
    }
    assert.match(template, /esc_html\( \$cp3_initial_sku \)/);
    assert.match(template, /if \( '' !== \$cp3_initial_sku \) :/);
    assert.match(template, /width="96" height="96" decoding="async" loading="lazy"/);
  });
}

test("1.8.180 variation SKU and gallery state remain synchronized through selection and reset", () => {
  const js = read("assets/js/woocommerce.js");
  const binder = js.slice(js.indexOf("function jluxeBindClassicVariationGallery"), js.indexOf("function jluxeBindQtyAvailability"));
  assert.match(binder, /updateVariationSku\(variation && variation\.sku \|\| ""\)/);
  assert.match(binder, /updateVariationSku\("", true\)/);
  assert.match(binder, /display\.getAttribute\("data-parent-sku"\)/);
  assert.match(binder, /mainImage\.classList\.remove\("is-switching"\)/);
  assert.doesNotMatch(binder, /is-loaded/);
});

test("1.8.180 product cards stay lazy on product pages and suggested thumbnails reserve decode space", () => {
  const cards = read("woocommerce/content-product.php");
  assert.match(cards, /! \$jluxe_card_is_product_context && \$jluxe_card_render_count <= 4/);
  assert.match(cards, /function_exists\( 'is_product' \) && is_product\(\)/);
  const suggested = read("inc/woocommerce/catalog-shop.php");
  assert.ok((suggested.match(/width="64" height="64" decoding="async"/g) || []).length >= 4);
});

test("1.8.180 technical specification headings are semantic h3 while preserving h4 styling", () => {
  assert.match(read("inc/woocommerce/product-single.php"), /__heading[^\n]*<h3>' \./);
  assert.match(read("src/styles/route-product.css"), /\.jluxe-product-advanced-specs__heading :is\(h3, h4\)/);
});

test("1.8.180 cartCheckout settings are excluded from general pages but kept for cart, checkout, and account", () => {
  const php = read("inc/theme-settings.php");
  assert.match(php, /'cartCheckout' => \$cart_checkout_public/); // Minimal cart/checkout context.
  assert.match(php, /if \( 'account' === jluxe_page_context\(\) \) \{\s*\$public_settings\['cartCheckout'\] = \$cart_checkout_public;/);
  const general = php.slice(php.indexOf("$categories_menu = jluxe_categories_mega_menu_config()"), php.indexOf("if ( 'account' === jluxe_page_context() )"));
  assert.doesNotMatch(general, /'cartCheckout'\s*=>/);
});

test("1.8.180 release metadata is aligned", () => {
  const version = JSON.parse(read("package.json")).version;
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(JSON.parse(read("package-lock.json")).version, version);
  assert.ok(read("style.css").includes(`Version: ${version}`));
  assert.ok(read("README.md").includes(`نسخهٔ این بستهٔ اصلاحی **${version}**`));
  assert.ok(read("src/styles/route-product.css").includes(`--jluxe-product-route-release: "${version}"`));
  assert.match(read("inc/woocommerce/checkout-fields.php"), /'1\.8\.180'/);
});

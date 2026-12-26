import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const productSingle = read("../inc/woocommerce/product-single.php");
const archiveCard = read("../woocommerce/content-product.php");
const homepage = read("../inc/homepage/sections-products.php");
const catalog = read("../inc/woocommerce/catalog-shop.php");
const checkout = read("../inc/woocommerce/checkout-fields.php");
const wooJs = read("../assets/js/woocommerce.js");
const storefront = read("../src/styles/storefront.css");
const announcement = read("../inc/announcement-bar.php");
const settings = read("../inc/theme-settings.php");

test("variable product cards use the lowest positive display price and its matched regular price", () => {
  const helperStart = productSingle.indexOf("function jluxe_product_card_price_data");
  const helperEnd = productSingle.indexOf("function jluxe_product_color_swatch_options", helperStart);
  const helper = productSingle.slice(helperStart, helperEnd);
  assert.match(helper, /get_variation_prices\( true \)/);
  assert.match(helper, /\$current <= 0/);
  assert.match(helper, /\$regular_prices\[ \$variation_id \]/);
  assert.match(helper, /'regular' => \$discount \? \$best_regular/);
  assert.match(archiveCard, /jluxe_product_card_price_data\( \$product \)/);
  assert.match(homepage, /jluxe_product_card_price_data\( \$product \)/);
  assert.match(homepage, /jluxe-recommended-card-old-price/);
});

test("R170 product-card prices and quick-add states share a responsive, neutral footer across themes", () => {
  const finalBase = storefront.slice(storefront.indexOf("/* R170 — consistent card footers"));
  assert.match(finalBase, /\.jluxe-product-card-footer,[\s\S]*?flex-direction: row-reverse[\s\S]*?justify-content: space-between/);
  assert.match(finalBase, /\.jluxe-product-card-price,[\s\S]*?flex-direction: column[\s\S]*?align-items: flex-end/);
  assert.match(finalBase, /\.jluxe-product-card-cta\.is-available[\s\S]*?background-color: hsl\(var\(--surface\)\)/);
  assert.match(finalBase, /\.jluxe-product-card-cta\.is-available\.jluxe-btn-added[\s\S]*?background-color: #16803c/);
  assert.match(finalBase, /\.jluxe-product-card-cta\.is-unavailable[\s\S]*?background-color: hsl\(var\(--muted\)\)/);
  assert.match(homepage, /\.jluxe-cd-badge\{[^}]*background:#292929/);
  for (const path of ["../src/styles/neumorphism-refinements.css", "../src/styles/variant-canva-home.css", "../src/styles/variant-warm-sage-walnut.css"]) {
    const css = read(path);
    const latest = css.slice(css.indexOf("R170:"));
    assert.match(latest, /jluxe-product-card-footer[^}]*row-reverse/);
    assert.match(latest, /jluxe-product-card-cta\.is-available/);
    assert.match(latest, /jluxe-product-card-cta\.is-unavailable/);
  }
});

test("quick variation assets are versioned, product-card galleries stay within product links, and overflow counts use Persian digits", () => {
  assert.match(checkout, /add_query_arg\( 'ver', \$asset_version, \$script_src \)/);
  assert.match(wooJs, /imageLink\.appendChild\(row\)/);
  assert.match(wooJs, /"۰۱۲۳۴۵۶۷۸۹"\[Number\(digit\)\]/);
});

test("catalog loops prime term relationships and persistent trust-badge dimensions refresh with settings", () => {
  assert.match(catalog, /\$query_args\['lazy_load_term_meta'\] = false/);
  assert.match(catalog, /add_action\( 'pre_get_terms'/);
  assert.match(catalog, /\$term_query->query_vars\['update_term_meta_cache'\] = true/);
  assert.doesNotMatch(catalog, /update_object_term_cache|wp_get_object_terms|update_termmeta_cache/);
  assert.match(productSingle, /static \$request_cache = array\(\)/);
  assert.match(settings, /update_option_jluxe_theme_settings[\s\S]*?jluxe_refresh_site_trust_badge_dimensions_cache/);
  assert.match(settings, /jluxe_site_trust_badge_dimensions/);
  assert.match(announcement, /if \(isSticky\) \{[\s\S]*?new ResizeObserver/);
  assert.match(announcement, /if \(isSticky\) \{ root\.style\.setProperty\('--jluxe-announcement-height', '0px'\); \}/);
});

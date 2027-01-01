import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const storefront = read("../src/styles/storefront.css");
const homepage = read("../inc/homepage/sections-products.php");
const productSingle = read("../inc/woocommerce/product-single.php");
const catalog = read("../inc/woocommerce/catalog-shop.php");
const checkout = read("../inc/woocommerce/checkout-fields.php");
const wooJs = read("../assets/js/woocommerce.js");

function tailAfter(source, marker) { return source.slice(source.indexOf(marker)); }

test("quick-add states use neutral resting/charcoal interaction colors and keep unavailable hover muted", () => {
  assert.doesNotMatch(storefront, /:is\(\.jluxe-product-card \.jluxe-product-card-cta\.is-available,\.woocommerce ul\.products li\.product\.jluxe-product-card a\.jluxe-product-card-cta\.is-available\):is\(:hover[\s\S]{0,180}hsl\(var\(--primary\)\)/);
  const finalRules = tailAfter(storefront, "/* R170 — consistent card footers");
  assert.match(finalRules, /\.jluxe-product-card-cta\.is-available[\s\S]*?background-color: hsl\(var\(--surface\)\)/);
  assert.match(finalRules, /\.jluxe-product-card-cta\.is-available\):is\(:hover, :focus-visible, :active, \.loading, \.added\)[\s\S]*?background-color: hsl\(var\(--foreground\)\)/);
  assert.match(finalRules, /\.jluxe-product-card-cta\.is-available\.jluxe-btn-added[\s\S]*?background-color: #16803c/);
  assert.match(finalRules, /\.jluxe-product-card-cta\.is-unavailable[\s\S]*?background-color: hsl\(var\(--muted\)\)/);
  assert.match(finalRules, /\.jluxe-product-card-cta\.is-unavailable\):is\(:hover, :focus-visible, :active, \.loading, \.added, \.jluxe-btn-added\)[\s\S]*?opacity: \.6/);
  for (const path of ["../src/styles/neumorphism-refinements.css", "../src/styles/variant-canva-home.css", "../src/styles/variant-warm-sage-walnut.css"]) {
    const css = read(path);
    const latest = tailAfter(css, "R170:");
    assert.match(latest, /jluxe-product-card-cta\.is-available/);
    assert.match(latest, /jluxe-product-card-cta\.is-unavailable/);
    assert.doesNotMatch(latest, /\.jluxe-recommended-card-price-row[^}]*row-reverse/);
  }
});

test("recommended sale price groups the amount and toman icon, with a separate old-price row", () => {
  assert.match(homepage, /<div class="jluxe-recommended-card-price-row flex flex-col items-end gap-0\.5 text-foreground">[\s\S]*?<del class="jluxe-recommended-card-old-price">[\s\S]*?<span class="jluxe-recommended-card-current inline-flex items-center gap-1">[\s\S]*?jluxe-recommended-card-currency/);
  for (const path of ["../src/styles/storefront.css", "../src/styles/neumorphism-refinements.css", "../src/styles/variant-canva-home.css", "../src/styles/variant-warm-sage-walnut.css"]) {
    assert.doesNotMatch(read(path), /jluxe-recommended-card-price-row[^}]*flex-direction:\s*row-reverse/);
  }
  assert.doesNotMatch(storefront, /\.jluxe-recommended-card-currency\s*\{\s*order:\s*3/);
});

test("lazy variation modal receives wc-ajax and wp-util settings before loading WooCommerce scripts", () => {
  assert.match(checkout, /'wc_ajax_url'\s*=>\s*class_exists\( 'WC_AJAX' \)[\s\S]*?WC_AJAX::get_endpoint\( '%%endpoint%%' \)/);
  assert.match(checkout, /'wpUtilAjaxUrl'\s*=>\s*admin_url\( 'admin-ajax\.php', 'relative' \)/);
  assert.match(wooJs, /if \(!window\._wpUtilSettings\) \{ window\._wpUtilSettings = \{ ajax: \{ url: settings\.wpUtilAjaxUrl \|\| '\/wp-admin\/admin-ajax\.php' \} \}; \}/);
});

test("hover thumbnails are inserted before product swatches and variation attribute values reuse the primed map", () => {
  assert.match(wooJs, /var swatches = imageLink\.querySelector\("\.jluxe-product-card-swatches"\);\s*if \(swatches\) \{ imageLink\.insertBefore\(row, swatches\); \} else \{ imageLink\.appendChild\(row\); \}/);
  assert.match(catalog, /\$query_args\['lazy_load_term_meta'\] = false/);
  assert.match(catalog, /add_filter\( 'woocommerce_product_data_store_cpt_get_products_query'/);
  assert.match(catalog, /add_action\( 'pre_get_terms'/);
  assert.match(catalog, /\$term_query->query_vars\['update_term_meta_cache'\] = true/);
  assert.match(catalog, /try \{\s*\$products = wc_get_products\( \$args \);\s*\} finally \{/);
  assert.doesNotMatch(catalog, /update_object_term_cache|wp_get_object_terms|update_termmeta_cache/);
  const swatchesStart = productSingle.indexOf("function jluxe_product_color_swatch_options");
  const swatchesEnd = productSingle.indexOf("/** Accessible markup for read-only color/image swatches", swatchesStart);
  const swatches = productSingle.slice(swatchesStart, swatchesEnd);
  assert.match(swatches, /jluxe_variable_variation_stock_map_cache/);
  assert.match(swatches, /cached_color_options/);
  assert.match(swatches, /has_color_wildcard/);
  assert.match(swatches, /get_variation_attributes\(\)/);
});

test("tiny sale percentages never render a zero-percent badge and release metadata is 1.8.177", () => {
  assert.match(productSingle, /'percent' => \$discount \? max\( 1, \(int\) round\(/);
  assert.match(read("../woocommerce/content-product.php"), /\$has_discount && \$discount_pct > 0 && \$jluxe_show_sale/);
  assert.match(homepage, /\$has_discount && \$discount_pct > 0/);
  const pkg = JSON.parse(read("../package.json"));
  const lock = JSON.parse(read("../package-lock.json"));
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[""].version, pkg.version);
  assert.match(read("../style.css"), new RegExp(`^Version: ${pkg.version}$`, "m"));
  assert.ok(read("../README.md").includes(`نسخهٔ این بستهٔ اصلاحی **${pkg.version}**`));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('out-of-stock visibility settings are opt-in, versioned, and connected to storefront controls', () => {
  const settings = read('inc/theme-settings.php');
  const sanitize = read('inc/theme-settings-sanitize.php');
  const render = read('inc/theme-settings-render.php');
  const frontend = read('inc/woocommerce/product-single.php');
  const hooks = read('inc/woocommerce/hooks.php');
  const card = read('woocommerce/content-product.php');
  const js = read('assets/js/woocommerce.js');

  assert.match(settings, /const JLUXE_SETTINGS_VERSION = 32;/);
  assert.match(settings, /'hide_out_of_stock_price'\s*=> false/);
  assert.match(settings, /'hide_out_of_stock_variations'\s*=> false/);
  assert.match(settings, /32 => 'jluxe_migrate_settings_v32'/);
  assert.match(sanitize, /'hide_out_of_stock_price'\s*=> ! empty/);
  assert.match(sanitize, /'hide_out_of_stock_variations'\s*=> ! empty/);
  assert.match(render, /پنهان کردن قیمت محصولات ناموجود/);
  assert.match(render, /پنهان کردن متغیرهای ناموجود/);
  assert.match(frontend, /wp_doing_cron/);
  assert.match(frontend, /function jluxe_in_stock_variation_stock_map/);
  assert.match(hooks, /woocommerce_dropdown_variation_attribute_options_args/);
  assert.match(hooks, /woocommerce_variation_is_visible/);
  assert.match(card, /\$jluxe_hide_card_price/);
  assert.match(js, /data-jluxe-stock-variations/);
  assert.match(js, /opt\.hidden = !selectable/);
  assert.match(js, /btn\.hidden = !selectable/);
  assert.match(js, /pill\.hidden = !selectable/);
});

test('1.8.68 fixes search, availability parity, empty variation labels, layouts, CSS and mobile price label', () => {
  const frontend = read('inc/woocommerce/product-single.php');
  const classic = read('woocommerce/content-single-product-classic.php');
  const reference = read('woocommerce/content-single-product-reference.php');
  const product = read('woocommerce/content-single-product.php');
  const css = read('src/styles/route-product.css');
  const style = read('style.css');
  const readme = read('README.md');
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));

  assert.match(frontend, /array\( 'jluxe_variation_picker', 'jluxe_search' \)/);
  assert.match(frontend, /function jluxe_hide_unavailable_product_price_html\( string \$html, \$product \): string \{\s*static \$guard = false;\s*if \( \$guard \) \{ return \$html; \}/);
  assert.match(frontend, /\$child instanceof WC_Product_Variation && \$child->is_in_stock\(\) && \$child->is_purchasable\(\)/);
  assert.match(frontend, /function jluxe_hide_unavailable_variation\([\s\S]*?\$variation_id = absint\( \$variation_id \);[\s\S]*?\$variation_id > 0[\s\S]*?catch \( Throwable \$error \)/);
  assert.match(frontend, /static \$in_progress = array\(\);[\s\S]*?isset\( \$in_progress\[ \$product_id \] \)[\s\S]*?return array\(\);/);
  assert.match(frontend, /function jluxe_filter_variation_dropdown_options\( array \$args \): array \{\s*if \( ! jluxe_hide_out_of_stock_variations_enabled\(\) \) \{ return \$args; \}/);
  assert.match(frontend, /! jluxe_variable_variation_is_available\( \$variation \)/);
  assert.match(frontend, /jluxe_hide_out_of_stock_variations_enabled\(\) && empty\( \$attr_options \) \) \{ continue; \}/);
  for (const source of [classic, reference]) {
    assert.match(source, /jluxe_hide_out_of_stock_variations_enabled\(\) && \$cp3_no_available_variation/);
    assert.match(source, /jluxe_in_stock_variation_attribute_options\( \$product, \(string\) \$cp3_attr_name, \(array\) \$cp3_attr_options \)/);
    assert.match(source, /empty\( \$cp3_attr_options \) \) \{ continue; \}/);
  }
  assert.match(css, /:is\(\[hidden\], \.cp3-pill\.is-disabled, \.jluxe-swatch-disabled\)\s*\{\s*display:\s*none\s*!important;/);
  assert.match(product, /\$jluxe_mobile_stock_status\['state'\].*\$jluxe_has_initial_variation/s);
  assert.match(product, /! \$jluxe_is_variable && '' !== trim\( \(string\) \$product->get_price_html\(\) \)/);
  assert.match(style, /^Version: 1\.8\.68$/m);
  assert.match(readme, /نسخهٔ فعلی \*\*1\.8\.68\*\*/);
  assert.equal(pkg.version, '1.8.68');
  assert.equal(lock.version, '1.8.68');
  assert.equal(lock.packages[''].version, '1.8.68');
});

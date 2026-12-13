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
  assert.match(frontend, /function jluxe_filter_variation_dropdown_options/);
  assert.match(hooks, /woocommerce_dropdown_variation_attribute_options_args/);
  assert.match(hooks, /woocommerce_variation_is_visible/);
  assert.match(card, /\$jluxe_hide_card_price/);
  assert.match(js, /data-jluxe-stock-variations/);
  assert.match(js, /opt\.hidden = !selectable/);
  assert.match(js, /btn\.hidden = !selectable/);
  assert.match(js, /pill\.hidden = !selectable/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('1.8.84 SEO/GEO phase 4 contains optional Merchant delivery, real product dimensions, and feed/robots hardening', () => {
  const seo = read('inc/seo-geo.php');
  const defaults = read('inc/theme-settings.php');
  const sanitize = read('inc/theme-settings-sanitize.php');
  const render = read('inc/theme-settings-render.php');
  const diagnosis = read('inc/site-diagnosis.php');
  const regression = read('tests/php/run.php');

  for (const key of ['default_handling_max_days', 'default_delivery_min_days', 'default_delivery_max_days']) {
    assert.match(defaults, new RegExp(`['\\"]${key}['\\"]\\s*=>\\s*''`));
    assert.match(sanitize, new RegExp(`'${key}'\\s*=>`));
    assert.match(render, new RegExp(`seo\\[${key}\\]`));
  }
  assert.match(seo, /function jluxe_seo_product_delivery_schema\( WC_Product \$product, array \$seo_settings = array\(\) \): \?array/);
  assert.match(seo, /function jluxe_seo_product_dimensions_schema\( WC_Product \$product \): array/);
  assert.match(seo, /KGM.*GRM.*LBR.*ONZ/s);
  assert.match(seo, /CMT.*MMT.*MTR.*INH.*YRD/s);
  assert.match(seo, /'itemCondition' => 'https:\/\/schema\.org\/NewCondition'/);
  assert.match(seo, /'feed_currency' =>/);
  assert.match(seo, /'returned' => count\( \$products \)/);
  assert.match(seo, /Disallow: \/\*\?rating_filter=\*/);
  assert.match(seo, /Disallow: \/\*\?per_page=\*/);
  assert.match(seo, /Allow: \/wp-json\/jluxe\/v1\/marketplace-feed/);
  assert.match(seo, /jluxe_llms_txt_summary_v3/);
  assert.match(seo, /Last-Updated: ' \. gmdate\( 'c' \)/);
  assert.match(seo, /jluxe_seo_marketplace_product_prices\( \$prod \)/);
  assert.match(seo, /SpeakableSpecification/);
  assert.match(seo, /AboutPage/);
  assert.match(diagnosis, /_jluxe_product_faq_override_items/);
  assert.match(diagnosis, /_boom_product_faq/);
  assert.match(diagnosis, /without_thumbnail/);
  assert.match(diagnosis, /without_specs/);
  assert.match(regression, /R4 optional global handling and delivery windows default to blank/);
  assert.match(regression, /R4 Site Diagnosis counts all FAQ sources/);
});

test('blog template emits semantic publication/update dates', () => {
  const style = read('style.css');
  const readme = read('README.md');
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  const single = read('single.php');

  assert.ok(style.includes(`Build: JLUXE ${pkg.version}`));
  assert.ok(style.includes(`Version: ${pkg.version}`));
  assert.ok(readme.includes(`نسخهٔ این بستهٔ اصلاحی **${pkg.version}**`));
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.match(single, /<time datetime="<\?php echo esc_attr\( get_the_date\( 'c' \) \); \?>">/);
  assert.match(single, /get_the_modified_time\( 'U' \) > \(int\) get_the_time\( 'U' \) \+ DAY_IN_SECONDS/);
});

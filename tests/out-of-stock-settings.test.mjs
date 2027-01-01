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

  assert.match(settings, /const JLUXE_SETTINGS_VERSION = 35;/);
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

test('1.8.94 gives the standard product buy box a distinct TFT-safe panel surface', () => {
  const css = read('src/styles/route-product.css');
  const finalStandardSurface = css.slice(css.lastIndexOf(':root { --jluxe-product-route-release'));
  assert.ok(css.includes('body.single-product:not(.jluxe-design-neumorphism) .jluxe-cp3 .cp3-sidebox {\n  border: 0 !important;\n  border-radius: 20px !important;\n  background: hsl(var(--panel)) !important;\n  box-shadow: none !important;'), 'only the specifications box receives the panel surface');
  assert.doesNotMatch(css, /\[data-jluxe-buybox-surface\]\s*>\s*div\s*\{[^}]*background(?:-color)?:\s*hsl\(var\(--(?:panel|muted)\)/);
  assert.doesNotMatch(css, /#reviews\s*>\s*div/);
  assert.doesNotMatch(finalStandardSurface, /\.cp3-sidebox,[\s\S]*?background:hsl\(var\(--muted\)\/\.62\)!important/);
  assert.match(read('src/styles/route-home.css'), /\.jluxe-category-grid-ref-scroll\{gap:var\(--jluxe-cat-item-gap,12px\)\}/);
  assert.ok(read('src/styles/route-home.css').includes('.jluxe-category-grid-ref-image{background:var(--jluxe-cat-image-bg,transparent)!important'));
});

test('1.8.94 removes dashed buy-box dividers and unframed category cards while aligning the brand strip', () => {
  for (const file of ['woocommerce/content-single-product-classic.php', 'woocommerce/content-single-product-reference.php']) {
    const template = read(file);
    assert.doesNotMatch(template, /<div class="cp3-dashed max-md:hidden"/);
    assert.match(template, /\.jluxe-cp3 \.cp3-dashed\{display:none!important\}/);
  }
  const category = read('inc/homepage/sections-catalog.php');
  assert.match(category, /\.jluxe-category-grid-ref\.jluxe-category-shadow-none \.jluxe-category-grid-ref-card\{box-shadow:none!important\}/);
  assert.doesNotMatch(category, /body:not\(\.jluxe-design-neumorphism\) \.jluxe-category-grid-ref-card/);
  const brandCss = read('src/styles/route-home.css');
  assert.match(brandCss, /\.jluxe-brand-strip \{[\s\S]*?width: min\(calc\(var\(--jluxe-container-max, 1320px\) - 32px\), calc\(100% - 32px\)\);[\s\S]*?max-width: calc\(var\(--jluxe-container-max, 1320px\) - 32px\)/);
  assert.match(brandCss, /@media \(max-width: 767\.98px\)[\s\S]*?\.jluxe-brand-strip \{[\s\S]*?width: calc\(100% - 24px\);[\s\S]*?padding-inline: 10px;/);
});

test('1.8.94 applies accessible mobile dock targets, readable labels, and viewport-safe spacing', () => {
  const productCss = read('src/styles/route-product.css');
  const mainCss = read('src/styles/storefront.css');
  const themeCss = read('style.css');
  assert.match(productCss, /body \.jluxe-mobile-price-card>\.jluxe-mobile-quantity, body \.jluxe-sticky-cta>\.jluxe-mobile-quantity\{min-height:44px/);
  assert.match(productCss, /body\.single-product \.jluxe-mobile-price-card > \.jluxe-mobile-quantity,[\s\S]*?min-height: 44px !important/);
  assert.match(themeCss, /#bottom-navigation #tabs \.tab\s*\{[^}]*font-size: 11px !important;/);
  assert.match(mainCss, /\.jluxe-mobile-nav--floating \.jluxe-mobile-nav-label[\s\S]*?font-size: 11px/);
  assert.match(productCss, /--jluxe-active-dock-height, 76px\) \+ env\(safe-area-inset-bottom, 0px\)/);
  assert.match(productCss, /html, body\.single-product \{ max-width: 100%; overflow-x: clip; \}/);
  assert.match(productCss, /body\.single-product #bottom-navigation \{ z-index: 150 !important; \}/);
});

test('1.8.94 keeps purchase siblings and reference variation options visually unframed', () => {
  const css = read('src/styles/route-product.css');
  for (const selector of ['.cp3-price', '.cp3-addrow', '.cp3-fabs', '.single_variation_wrap']) {
    assert.ok(css.includes(`body.single-product:not(.jluxe-design-neumorphism) .jluxe-cp3 ${selector},`)
      || css.includes(`body.single-product:not(.jluxe-design-neumorphism) .jluxe-cp3 ${selector} {`), `${selector} has a neutral surface reset`);
  }
  assert.match(css, /body\.single-product:not\(\.jluxe-design-neumorphism\) \.jluxe-cp3 \.cp3-price,[\s\S]*?background: transparent !important;[\s\S]*?border: 0 !important;[\s\S]*?box-shadow: none !important;/);
  assert.doesNotMatch(css, /body\.single-product:not\(\.jluxe-design-neumorphism\) \.jluxe-cp3 \.cp3-addrow\s*\{\s*display:\s*flex/);
  assert.doesNotMatch(css, /[^{}]*\.reference-mobile-variation-options[^{}]*\{[^}]*background:\s*hsl\(var\(--muted\)\s*\/\s*\.45\)\s*!important/);
  assert.match(css, /body\.single-product:not\(\.jluxe-design-neumorphism\) \.jluxe-product-reference \.reference-mobile-variation-options\s*\{\s*background: transparent !important;\s*border: 0 !important;\s*box-shadow: none !important;\s*padding: 0 !important;/);
  assert.match(css, /@media \(max-width: 767\.98px\) \{[\s\S]*?body\.single-product:not\(\.jluxe-design-neumorphism\) \.jluxe-product-reference \.reference-mobile-variation-options\s*\{\s*background: transparent !important;\s*border: 0 !important;\s*box-shadow: none !important;\s*padding: 0 !important;/);
});

test('current release retains variation safety, product UI, and aligned metadata', () => {
  const frontend = read('inc/woocommerce/product-single.php');
  const classic = read('woocommerce/content-single-product-classic.php');
  const reference = read('woocommerce/content-single-product-reference.php');
  const product = read('woocommerce/content-single-product.php');
  const js = read('assets/js/woocommerce.js');
  const css = read('src/styles/route-product.css');
  const responsiveImages = read('inc/responsive-images.php');
  const style = read('style.css');
  const readme = read('README.md');
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));

  assert.match(frontend, /array\( 'jluxe_variation_picker', 'jluxe_search' \)/);
  const rawHelper = frontend.slice(frontend.indexOf('function jluxe_variation_raw_is_in_stock'), frontend.indexOf('/** Request-local, shared maps'));
  const visibilityFilter = frontend.slice(frontend.indexOf('function jluxe_hide_unavailable_variation'), frontend.indexOf('function jluxe_filter_variation_dropdown_options'));
  assert.doesNotMatch(rawHelper, /is_purchasable|variation_is_visible|wc_get_product|->is_in_stock/);
  assert.match(frontend, /function jluxe_hide_unavailable_product_price_html\( string \$html, \$product \): string \{\s*static \$guard = false;\s*if \( \$guard \) \{ return \$html; \}/);
  assert.match(frontend, /jluxe_variation_raw_is_in_stock\( \(int\) \$product->get_id\(\), \(int\) \$product->get_parent_id\(\), \$product \)/);
  assert.match(frontend, /return jluxe_variable_has_available_variation\( \$product \) \? \$html : '';/);
  assert.match(visibilityFilter, /if \( ! \$visible \|\| ! jluxe_hide_out_of_stock_variations_enabled\(\) \)/);
  assert.match(visibilityFilter, /static \$guard = array\(\);[\s\S]*?try \{[\s\S]*?jluxe_variation_raw_is_in_stock\( \$variation_id, absint\( \$product_id \), \$variation \)/);
  assert.doesNotMatch(visibilityFilter, /is_purchasable|variation_is_visible|wc_get_product|jluxe_variable_variation_is_available/);
  assert.match(frontend, /SELECT ID, post_parent FROM \{\$wpdb->posts\} WHERE post_parent IN \(\{\$parent_placeholders\}\)[\s\S]*?post_type = 'product_variation'[\s\S]*?post_status = 'publish'/);
  assert.match(frontend, /SELECT post_id, meta_key, meta_value FROM \{\$wpdb->postmeta\} WHERE post_id IN/);
  assert.doesNotMatch(frontend.slice(frontend.indexOf('function jluxe_prime_variable_products_stock_map'), frontend.indexOf('function jluxe_in_stock_variation_stock_map_json')), /JOIN|LIKE|ORDER BY/);
  assert.match(frontend, /static \$in_progress = array\(\);[\s\S]*?isset\( \$in_progress\[ \$product_id \] \)[\s\S]*?return array\(\);/);
  assert.match(frontend, /function jluxe_filter_variation_dropdown_options\( array \$args \): array \{\s*if \( ! jluxe_hide_out_of_stock_variations_enabled\(\) \) \{ return \$args; \}[\s\S]*?\$product->is_type\( 'variable' \)/);
  assert.match(frontend, /jluxe_hide_out_of_stock_variations_enabled\(\) && empty\( \$attr_options \) \) \{ continue; \}/);
  for (const source of [classic, reference]) {
    assert.match(source, /jluxe_hide_out_of_stock_variations_enabled\(\) && \$cp3_no_available_variation/);
    assert.match(source, /jluxe_in_stock_variation_attribute_options\( \$product, \(string\) \$cp3_attr_name, \(array\) \$cp3_attr_options \)/);
    assert.match(source, /empty\( \$cp3_attr_options \) \) \{ continue; \}/);
  }
  assert.match(css, /:is\(\[hidden\], \.cp3-pill\.is-disabled, \.jluxe-swatch-disabled\)\s*\{\s*display:\s*none\s*!important;/);
  assert.match(product, /\$jluxe_mobile_stock_status\['state'\].*\$jluxe_has_initial_variation/s);
  assert.match(product, /! \$jluxe_is_variable && '' !== trim\( \(string\) \$product->get_price_html\(\) \)/);
  assert.ok(style.includes(`Version: ${pkg.version}`));
  assert.ok(readme.includes(`نسخهٔ این بستهٔ اصلاحی **${pkg.version}**`));
  assert.ok(css.includes(`--jluxe-product-route-release: "${pkg.version}"`), 'the product route CSS release token matches this release');
  assert.match(responsiveImages, /add_filter\( 'wp_img_tag_add_auto_sizes', '__return_false' \);/);
  assert.match(js, /mobileAddButton\.hidden = unavailable/);
  assert.match(js, /mobileOutButton\.hidden = !unavailable/);
  assert.match(js, /var initialOut = !!\(mobileOutButton && !mobileOutButton\.hidden\)/);
  assert.match(js, /setAddState\(false, initialOut\)/);
  assert.match(js, /stockSlot\.hidden = state === "out-of-stock" && hasVisibleOutMarker\(stockSlot\)/);
  assert.match(js, /function hasVisibleOutMarker\(stockSlot\)/);
  assert.match(product, /\$jluxe_mobile_in_stock = 'out-of-stock' !== \$jluxe_mobile_stock_status\['state'\] && \$product->is_purchasable\(\)/);
  assert.match(product, /data-jluxe-mobile-bar-out/);
  assert.match(product, /class="jluxe-mobile-price-stock"\s*<\?php if \( ! \$jluxe_mobile_in_stock \) : \?>hidden data-jluxe-stock-placeholder-hidden="1"/);
  assert.doesNotMatch(product, /class="jluxe-mobile-price-stock sr-only"/);
  assert.match(css, /\[data-jluxe-mobile-bar-stock\]\[hidden\]\s*\{ display: none !important; \}/);
  assert.match(product, /data-jluxe-mobile-bar-add[\s\S]*?if \( ! \$jluxe_mobile_in_stock \) : \?>hidden/);
  assert.match(frontend, /if \( \$in_stock && \$purchasable \) \{/);
  assert.match(frontend, /\$is_variable \|\| \( \$in_stock && \$purchasable && 'in-stock' !== \$stock_status\['state'\] \)/);
  assert.match(frontend, /if \( \$in_stock && \$purchasable \) : \?>[\s\S]*?jluxe_render_sticky_quantity_control/);
  for (const source of [classic, reference]) {
    assert.match(source, /descWrap\.scrollHeight <= 604/);
    assert.match(source, /descFade\.hidden = true/);
    assert.match(source, /scrollIntoView\( \{ behavior: 'smooth'/);
    assert.match(source, /is-open \.cp3-descfade\{position:static;height:auto;margin-top:16px;background:none;padding:0/);
  }
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
});

test('1.8.84 product description images keep their HTML medium width', () => {
  const css = read('src/styles/route-product.css');
  const imageRule = css.match(/body\.single-product \.jluxe-product-description img, body\.single-product \[data-jluxe-short-desc-text\] img, body\.single-product \.jluxe-cp3 \.cp3-descbody img, body\.single-product \.jluxe-cp3 \.cp3-short-body img \{([\s\S]*?)\}/);
  assert.ok(imageRule, 'product description image rule exists');
  assert.doesNotMatch(imageRule[1], /(?:^|\n)\s*width\s*:\s*auto\s*;/);
  assert.match(imageRule[1], /max-width:\s*100%\s*;/);
  assert.match(imageRule[1], /height:\s*auto\s*;/);
  const galleryRule = css.match(/body\.single-product \.jluxe-product-description-content \.wp-block-gallery img[\s\S]*?\{([\s\S]*?)\}/);
  assert.ok(galleryRule, 'description gallery image rule exists');
  assert.doesNotMatch(galleryRule[1], /width:\s*auto\s*;/);
  assert.match(galleryRule[1], /max-width:\s*100%\s*;/);
  assert.match(galleryRule[1], /height:\s*auto\s*;/);
  assert.match(css, /jluxe-description-gallery-modal__track img \{[\s\S]*?width: auto;/);
});

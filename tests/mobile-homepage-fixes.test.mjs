import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const homeCss = read('src/styles/route-home.css');
const reference = read('woocommerce/content-single-product-reference.php');
const classic = read('woocommerce/content-single-product-classic.php');
const settings = read('inc/theme-settings.php');
const header = read('src/islands/Header.js');
const floatingNav = read('src/islands/FloatingMobileNav.js');
const sourceStorefront = read('src/styles/storefront.css');
const sourceProduct = read('src/styles/route-product.css');

test('highlighted product-grid cards and inverse view-all control retain high-contrast white surfaces', () => {
  const cardRule = homeCss.match(/body:not\(\.jluxe-design-neumorphism\) \.jluxe-home-product-band--highlight :is\([^\n]+\)\{[^}]+\}/)?.[0];
  const viewAllRule = homeCss.match(/body:not\(\.jluxe-design-neumorphism\) \.jluxe-home-product-band--highlight \.jluxe-home-section-view-all--inverse\{[^}]+\}/)?.[0];
  assert.ok(cardRule);
  assert.ok(viewAllRule);
  const dom = new JSDOM(`<style>${cardRule}${viewAllRule}</style><body><section class="jluxe-home-product-band--highlight"><article class="jluxe-product-card" id="card"></article><a class="jluxe-home-section-view-all--inverse" id="all">مشاهده همه</a></section></body>`);
  try {
    const { window } = dom;
    assert.equal(window.getComputedStyle(window.document.querySelector('#card')).backgroundColor, 'rgb(255, 255, 255)');
    assert.equal(window.getComputedStyle(window.document.querySelector('#card')).borderTopWidth, '0px');
    assert.equal(window.getComputedStyle(window.document.querySelector('#all')).color, 'rgb(31, 41, 55)');
    assert.equal(window.getComputedStyle(window.document.querySelector('#all')).backgroundColor, 'rgba(255, 255, 255, 0.94)');
  } finally { dom.window.close(); }
});

test('only the last odd feature card after the first row spans the reference grid', () => {
  const selector = '.reference-key-feature:last-child:nth-child(odd):nth-child(n + 3)';
  assert.ok(reference.includes(`${selector}{grid-column:1 / -1}`));
  const dom = new JSDOM(`<style>${selector}{grid-column:1 / -1}</style><div class="reference-key-features__grid"><article id="one" class="reference-key-feature"></article><article id="two" class="reference-key-feature"></article><article id="three" class="reference-key-feature"></article><article id="four" class="reference-key-feature"></article><article id="five" class="reference-key-feature"></article></div>`);
  try {
    const { document } = dom.window;
    assert.equal(dom.window.getComputedStyle(document.querySelector('#five')).gridColumn, '1 / -1');
    assert.equal(dom.window.getComputedStyle(document.querySelector('#four')).gridColumn, '');
    const even = document.createElement('div');
    even.innerHTML = '<article class="reference-key-feature"></article><article class="reference-key-feature"></article><article class="reference-key-feature"></article><article class="reference-key-feature"></article>';
    document.body.append(even);
    assert.equal(dom.window.getComputedStyle(even.lastElementChild).gridColumn, '');
  } finally { dom.window.close(); }
});

test('product section badges use Persian RTL digits and FAQ continues the dynamic numbered sequence', () => {
  for (const source of [reference, classic]) {
    assert.match(source, /class="cp3-num" dir="rtl"><\?php echo esc_html\( jluxe_fa_digits\( '1' \) \); \?>/);
    assert.match(source, /class="cp3-num" dir="rtl"><\?php echo esc_html\( jluxe_fa_digits\( '2' \) \); \?>/);
    assert.match(source, /jluxe_fa_digits\( \$cp3_has_specs \? '3' : '2' \)/);
    assert.match(source, /<section id="faq"[\s\S]*?jluxe_fa_digits\( \$cp3_has_specs \? '5' : '4' \)/);
    assert.match(source, /@media\(max-width:767\.98px\)\{\.jluxe-cp3 \.cp3-short-toggle\{min-height:30px/);
  }
  assert.match(read('inc/qa.php'), /jluxe_fa_digits\( \(string\) \$section_number \)/);
});

test('mobile copy, zero cart badge, locale defaults, footer clearance, and assistant launcher dock offset are covered in source', () => {
  assert.equal((header.match(/"دنبال چی می‌گردی؟"/g) || []).length >= 4, true);
  assert.ok(settings.includes("'search_placeholder'   => 'دنبال چی می‌گردی؟'"));
  assert.ok(settings.includes("'label' => 'حساب'"));
  assert.match(floatingNav, /cartAction && snapshot\.itemCount > 0/);
  assert.ok(settings.includes("'background_color' => '#0F766E'"));
  assert.ok(settings.includes('در همان روز ارسال می‌شود'));
  assert.ok(read('inc/homepage/sections-media.php').includes('opacity:.82'));
  assert.match(homeCss, /@media \(max-width: 767\.98px\) \{ \.jluxe-home-section \.jluxe-home-scroll-arrow \{ display:none!important; \} \}/);
  assert.match(sourceStorefront, /body:has\(\[data-jluxe-mobile-nav-dock\]:not\(\[hidden\]\)\) #jluxe-footer-root \.jluxe-footer-content-wrap,[\s\S]*?padding-bottom: calc\(90px \+ env\(safe-area-inset-bottom, 0px\)\)/);
  assert.match(sourceProduct, /body\.single-product:has\(\[data-jluxe-mobile-price-bar\]\) \{ padding-bottom: calc\(var\(--jluxe-active-dock-height, 76px\) \+ env\(safe-area-inset-bottom, 0px\) \+ 10px\) !important; \}/);
  assert.match(read('src/islands/AiAssistant.js'), /dockClearance\) \+ \(isMobile && isProductPage \? 56 : 0\)/);
  assert.match(sourceStorefront, /\.jluxe-recent-products__title \{[^}]*font-size: 17px;[^}]*line-height: 1\.4;/);
});

test('blog and comment dates only switch to Persian day-month-year under the exact English date format', () => {
  assert.match(read('inc/homepage/sections-catalog.php'), /'F j, Y' === \(string\) get_option\( 'date_format' \) \? jluxe_fa_digits\( get_the_date\( 'j F Y', \$p \) \)/);
  assert.match(read('inc/reviews.php'), /'F j, Y' !== \( '' === \$format \? \(string\) get_option\( 'date_format', '' \) : \$format \)/);
  assert.ok(read('inc/reviews.php').includes("date_i18n( 'j F Y', $timestamp )"));
  assert.match(read('inc/reviews.php'), /\( \$extract_year\( \$date \) \?\? 0 \) >= 1900/);
  assert.match(read('inc/reviews.php'), /\( \$extract_year\( \$display \) \?\? 1600 \) < 1600/);
  assert.match(read('inc/reviews.php'), /\$date = \$matches\[2\] \. ' ' \. \$matches\[1\] \. ' ' \. \$matches\[3\]/);
});

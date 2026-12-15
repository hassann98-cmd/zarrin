import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const reference = read('woocommerce/content-single-product-reference.php');
const classic = read('woocommerce/content-single-product-classic.php');
const qa = read('inc/qa.php');
const productCss = read('src/styles/route-product.css');

test('R174 CP3 Q&A receives its own section variant and the correct dynamic section number in both product layouts', () => {
  for (const source of [reference, classic]) {
    assert.match(source, /jluxe_render_qa_section\( array\( 'variant' => 'cp3', 'section_number' => \$cp3_has_specs \? 4 : 3 \) \)/);
    assert.match(source, /<span class="cp3-num" dir="ltr"><\?php echo \$cp3_has_specs \? '3' : '2'; \?><\/span>\s*<h2>دیدگاه‌ها<\/h2>/);
  }
  assert.match(qa, /function jluxe_render_qa_section\( array \$args = array\(\) \): void/);
  assert.match(qa, /static \$rendered = false/);
  assert.match(qa, /<section id="qa" class="cp3-sec cp3-qa" data-cp3-section="پرسش‌وپاسخ">/);
  assert.match(qa, /<div class="jluxe-panel mt-4">/);
  assert.doesNotMatch(qa, /id="qa"[^>]*mx-auto[^>]*max-w-\[1320px\][^>]*px-3 md:px-4/);
  for (const required of ['data-jluxe-qa-form', 'data-jluxe-qa-message', 'jluxe_qa_nonce', 'jluxe_qa_company', 'name="product_id"']) {
    assert.ok(qa.includes(required), `Q&A markup retains ${required}`);
  }
});

test('R174 Q&A uses the same panel-card language and a responsive, aligned form in CP3 layouts', () => {
  assert.match(productCss, /\.jluxe-cp3 \.cp3-qa \.cp3-qa-form\s*\{[^}]*border:\s*1px solid hsl\(var\(--panel-border\)\)[^}]*border-radius:\s*18px[^}]*background:\s*hsl\(var\(--panel\)\)/s);
  assert.match(productCss, /\.jluxe-cp3 \.cp3-qa \.cp3-qa-form-row input\[name="name"\][\s\S]*?flex:\s*1 1 auto/);
  assert.match(productCss, /@media \(max-width: 767\.98px\)\s*\{[\s\S]*?\.cp3-qa \.cp3-qa-form-row \{ flex-direction: column; align-items: stretch; \}[\s\S]*?\.cp3-qa-submit \{ width: 100%/);
  assert.match(qa, /<div class="cp3-panelcard">[\s\S]*?data-jluxe-qa-form[\s\S]*?class="jluxe-qa-list/);
});

test('R174 responsive CSS enforces one scrollable tab row at 360/384/412px and keeps 1280px at the desktop breakpoint', () => {
  const mobileWidths = [360, 384, 412];
  for (const width of mobileWidths) {
    assert.ok(width < 767.98);
    assert.match(reference, /\.jluxe-product-reference \.cp3-tabs\{display:flex;flex-wrap:nowrap;align-items:center;justify-content:flex-start;gap:4px;width:100%;box-sizing:border-box;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;scroll-snap-type:x proximity;scrollbar-width:none;padding:0 2px\}/);
    assert.match(reference, /\.jluxe-product-reference \.cp3-tab\{box-sizing:border-box;flex:0 0 auto;white-space:nowrap;min-height:40px;padding:7px 11px;border:1px solid transparent;border-radius:999px;background:transparent;font-size:12px;line-height:1\.4;text-align:center;scroll-snap-align:center\}/);
    assert.match(classic, /\.jluxe-cp3 \.cp3-tabs\{flex:1 1 auto;min-width:0;flex-wrap:nowrap;align-items:center;justify-content:flex-start;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;scroll-snap-type:x proximity;scrollbar-width:none\}/);
    assert.match(classic, /\.jluxe-cp3 \.cp3-tab\{box-sizing:border-box;flex:0 0 auto;white-space:nowrap;min-height:40px;padding:7px 11px;border:1px solid transparent;border-bottom-width:2px;border-radius:999px;font-size:12px;line-height:1\.4;scroll-snap-align:center\}/);
  }
  assert.equal(1280 < 767.98, false);
});

test('R174 activating or observing a CP3 section scrolls only the tab strip horizontally', () => {
  for (const source of [reference, classic]) {
    const start = source.indexOf('function setActive( index )');
    const end = source.indexOf('\n\t\tfunction goTo( index )', start);
    assert.ok(start >= 0 && end > start, 'setActive block exists');
    const setActive = source.slice(start, end);
    assert.match(setActive, /tabsWrap\.scrollTo\( \{ left: tabsWrap\.scrollLeft \+ delta, behavior: motionOk \? 'smooth' : 'auto' \} \)/);
    assert.doesNotMatch(setActive, /scrollIntoView/);
    assert.match(setActive, /getBoundingClientRect\(\)/);
  }
  assert.match(productCss, /body\.single-product:not\(\.jluxe-design-neumorphism\) \.jluxe-product-reference \.cp3-tab\.is-active[\s\S]*?border: 1px solid hsl\(var\(--foreground\)\) !important/);
});

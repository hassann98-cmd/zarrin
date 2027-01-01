import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const previewScript = read('assets/js/builder-preview.js');
function boot() {
  const dom = new JSDOM(`<!doctype html><html><body><article data-jvb-node="cats" data-jvb-type="category_grid"><section class="jluxe-category-grid-ref jluxe-home-section jluxe-category-shadow-soft" style="--jluxe-cat-image-size:80px"><div class="jluxe-category-grid-ref-title-wrap"><h2>Old heading</h2></div><div class="jluxe-category-grid-ref-icon jluxe-cat-icon-frame-boxed"></div><div class="jluxe-category-grid-ref-carousel" data-mobile-layout="row"><div class="jluxe-category-grid-ref-image"><img></div><span class="jluxe-category-grid-ref-card"></span></div></section></article></body></html>`, { url: 'https://preview.test/', referrer: 'https://editor.test/admin.php', runScripts: 'outside-only', pretendToBeVisual: true });
  const { window } = dom, parent = { postMessage() {} };
  Object.defineProperty(window, 'parent', { configurable: true, value: parent });
  window.jluxeBuilderPreview = { parentOrigin: 'https://editor.test' };
  window.eval(previewScript);
  return { window, document: window.document, parent };
}
function patch(window, parent, node) {
  window.dispatchEvent(new window.MessageEvent('message', { source: parent, origin: 'https://editor.test', data: { source: 'jluxe-builder-editor', type: 'patch-node', node } }));
}

test('category grid editor exposes zero-inclusive one-pixel desktop/mobile gaps and sanitizes stored values', () => {
  const editor = read('inc/homepage/admin-editor.php');
  const sanitize = read('inc/theme-settings-sanitize.php');
  assert.match(editor, /'item_gap'.*?,\s*\$section\['item_gap'\].*?,\s*0,\s*48,\s*1/s);
  assert.match(editor, /'mobile_item_gap'.*?,\s*\$section\['mobile_item_gap'\].*?,\s*0,\s*36,\s*1/s);
  assert.match(editor, /step="%d"/);
  assert.match(sanitize, /\$section\['item_gap'\].*?max\( 0, min\( 48,/s);
  assert.match(sanitize, /\$section\['mobile_item_gap'\].*?max\( 0, min\( 36,/s);
});

test('category grid stylesheet retains configured gaps and builder design variables instead of legacy resets', () => {
  const css = read('src/styles/route-home.css');
  const sectionCss = read('inc/homepage/sections-catalog.php');
  const sanitize = read('inc/theme-settings-sanitize.php');
  const v2 = read('assets/js/visual-builder-v2.js');
  assert.ok(v2.includes('shape_divider_(?:top|bottom)'));
  assert.ok(v2.includes("target.value !== 'none'"));
  assert.match(v2, /gentleDividerColor='#94A3B8'/);
  assert.match(v2, /dividerAlphaOutput\.textContent='100%'/);
  assert.match(sectionCss, /\.jluxe-category-grid-ref-scroll\{[^}]*gap:var\(--jluxe-cat-item-gap,12px\)/);
  assert.match(sectionCss, /--jluxe-cat-mobile-item-gap/);
  assert.match(sectionCss, /padding:var\(--jluxe-cat-inner-py,14px\) 12px/);
  assert.match(css, /padding:0!important/);
  assert.match(sanitize, /card_frame_mode/);
  assert.match(sanitize, /show_section_border/);
  assert.match(sanitize, /icon_frame_mode/);
  assert.match(sectionCss, /\.jluxe-category-grid-ref-image\{[^}]*background:var\(--jluxe-cat-image-bg/);
  assert.match(css, /\.jluxe-designed-section\.jluxe-design-custom-radius\s*>\s*\.jluxe-category-grid-ref/);
  assert.match(css, /\.jluxe-designed-section\.jluxe-design-has-custom-bg\s*>\s*\.jluxe-category-grid-ref/);
  assert.match(css, /\.jluxe-category-grid-ref-title-wrap h2/);
  assert.match(css, /fill:var\(--jvb-shape-color,hsl\(var\(--muted\)\)\)/);
  assert.doesNotMatch(css, /body:not\(\.jluxe-design-neumorphism\) \.jluxe-category-grid-ref-card\s*,/);
});

test('category grid zero gaps, framing, icon colors and visual settings patch in the live DOM', (t) => {
  const { window, document, parent } = boot();
  t.after(() => window.close());
  patch(window, parent, { id: 'cats', type: 'category_grid', enabled: true, title: 'New title', item_gap: 0, mobile_item_gap: 0, mobile_layout: 'grid', mobile_columns: 4, alignment: 'start', cards_alignment: 'end', image_size: 112, image_shape: 'circle', image_bg_mode: 'color', image_bg_color: '#e2e8f0', section_radius: 32, card_radius: 18, card_shadow: 'none', card_frame_mode: 'frameless', show_section_border: true, icon_color: '#123456', icon_bg_color: '#abcdef', icon_frame_mode: 'filled', hover_lift: true, zoom_enabled: true, design: {} });
  const section = document.querySelector('.jluxe-category-grid-ref');
  assert.equal(section.querySelector('h2').textContent, 'New title');
  assert.equal(section.querySelector('.jluxe-category-grid-ref-carousel').dataset.mobileLayout, 'grid');
  assert.equal(section.style.getPropertyValue('--jluxe-cat-item-gap'), '0px');
  assert.equal(section.style.getPropertyValue('--jluxe-cat-mobile-item-gap'), '0px');
  assert.match(section.style.getPropertyValue('--jluxe-cat-mobile-card-width'), /4\)$/);
  assert.equal(section.style.getPropertyValue('--jluxe-cat-image-size'), '112px');
  assert.equal(section.style.getPropertyValue('--jluxe-cat-image-radius'), '9999px');
  assert.equal(section.style.getPropertyValue('--jluxe-cat-image-bg'), '#e2e8f0');
  assert.equal(section.style.getPropertyValue('--jluxe-cat-align'), 'flex-start');
  assert.equal(section.style.getPropertyValue('--jluxe-cat-cards-justify'), 'flex-end');
  assert.ok(section.classList.contains('jluxe-category-shadow-none'));
  assert.ok(section.classList.contains('jluxe-cat-frameless'));
  assert.ok(section.classList.contains('jluxe-cat-section-border'));
  const icon = section.querySelector('.jluxe-category-grid-ref-icon');
  assert.equal(icon.style.getPropertyValue('--jluxe-cat-icon-color'), '#123456');
  assert.equal(icon.style.getPropertyValue('--jluxe-cat-icon-bg'), '#abcdef');
  assert.ok(icon.classList.contains('jluxe-cat-icon-frame-filled'));
  assert.ok(section.querySelector('.jluxe-category-grid-ref-image').classList.contains('is-circle'));
  assert.ok(section.classList.contains('has-category-hover-lift'));
  assert.ok(section.classList.contains('has-category-image-zoom'));
  assert.ok(section.querySelector('img').classList.contains('is-zoom'));
});

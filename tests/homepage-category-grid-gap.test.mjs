import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const previewScript = read('assets/js/builder-preview.js');
function boot() {
  const dom = new JSDOM(`<!doctype html><html><body><article data-jvb-node="cats" data-jvb-type="category_grid"><section class="jluxe-category-grid-ref jluxe-home-section jluxe-category-shadow-soft" style="--jluxe-cat-image-size:80px"><div class="jluxe-category-grid-ref-title-wrap"><h2>Old heading</h2></div><div class="jluxe-category-grid-ref-carousel" data-mobile-layout="row"><div class="jluxe-category-grid-ref-image"><img></div></div></section></article></body></html>`, { url: 'https://preview.test/', referrer: 'https://editor.test/admin.php', runScripts: 'outside-only', pretendToBeVisual: true });
  const { window } = dom, parent = { postMessage() {} };
  Object.defineProperty(window, 'parent', { configurable: true, value: parent });
  window.jluxeBuilderPreview = { parentOrigin: 'https://editor.test' };
  window.eval(previewScript);
  return { window, document: window.document, parent };
}
function patch(window, parent, node) {
  window.dispatchEvent(new window.MessageEvent('message', { source: parent, origin: 'https://editor.test', data: { source: 'jluxe-builder-editor', type: 'patch-node', node } }));
}

test('category grid editor exposes bounded two-pixel desktop/mobile gaps and sanitizes stored values', () => {
  const editor = read('inc/homepage/admin-editor.php');
  const sanitize = read('inc/theme-settings-sanitize.php');
  assert.match(editor, /'item_gap'.*?,\s*\$section\['item_gap'\].*?,\s*4,\s*48,\s*2/s);
  assert.match(editor, /'mobile_item_gap'.*?,\s*\$section\['mobile_item_gap'\].*?,\s*4,\s*36,\s*2/s);
  assert.match(editor, /step="%d"/);
  assert.match(sanitize, /\$section\['item_gap'\].*?max\( 4, min\( 48,/s);
  assert.match(sanitize, /\$section\['mobile_item_gap'\].*?max\( 4, min\( 36,/s);
});

test('category grid stylesheet retains configured gaps and builder design variables instead of legacy resets', () => {
  const css = read('src/styles/route-home.css');
  const v2 = read('assets/js/visual-builder-v2.js');
  assert.ok(v2.includes('shape_divider_(?:top|bottom)'));
  assert.ok(v2.includes("target.value !== 'none'"));
  assert.match(v2, /gentleDividerColor='#94A3B8'/);
  assert.match(v2, /dividerAlphaOutput\.textContent='100%'/);
  assert.match(css, /\.jluxe-category-grid-ref-scroll\s*\{\s*gap:\s*var\(--jluxe-cat-item-gap,12px\)/);
  assert.match(css, /--jluxe-cat-mobile-item-gap/);
  assert.match(css, /\.jluxe-category-grid-ref-image\s*\{[^}]*background:\s*var\(--jluxe-cat-image-bg/);
  assert.match(css, /\.jluxe-designed-section\.jluxe-design-custom-radius\s*>\s*\.jluxe-category-grid-ref/);
  assert.match(css, /\.jluxe-designed-section\.jluxe-design-has-custom-bg\s*>\s*\.jluxe-category-grid-ref/);
  assert.match(css, /\.jluxe-category-grid-ref-title-wrap h2/);
  assert.match(css, /fill:var\(--jvb-shape-color,hsl\(var\(--muted\)\)\)/);
  assert.doesNotMatch(css, /body:not\(\.jluxe-design-neumorphism\) \.jluxe-category-grid-ref-card\s*,/);
});

test('category grid title, gap, mobile layout, dimensions and visual effects patch in the live DOM', (t) => {
  const { window, document, parent } = boot();
  t.after(() => window.close());
  patch(window, parent, { id: 'cats', type: 'category_grid', enabled: true, title: 'New title', item_gap: 20, mobile_item_gap: 14, mobile_layout: 'grid', mobile_columns: 4, alignment: 'start', cards_alignment: 'end', image_size: 112, image_shape: 'circle', image_bg_mode: 'color', image_bg_color: '#e2e8f0', section_radius: 32, card_radius: 18, card_shadow: 'strong', hover_lift: true, zoom_enabled: true, design: {} });
  const section = document.querySelector('.jluxe-category-grid-ref');
  assert.equal(section.querySelector('h2').textContent, 'New title');
  assert.equal(section.querySelector('.jluxe-category-grid-ref-carousel').dataset.mobileLayout, 'grid');
  assert.equal(section.style.getPropertyValue('--jluxe-cat-item-gap'), '20px');
  assert.equal(section.style.getPropertyValue('--jluxe-cat-mobile-item-gap'), '14px');
  assert.match(section.style.getPropertyValue('--jluxe-cat-mobile-card-width'), /4\)$/);
  assert.equal(section.style.getPropertyValue('--jluxe-cat-image-size'), '112px');
  assert.equal(section.style.getPropertyValue('--jluxe-cat-image-radius'), '9999px');
  assert.equal(section.style.getPropertyValue('--jluxe-cat-image-bg'), '#e2e8f0');
  assert.equal(section.style.getPropertyValue('--jluxe-cat-align'), 'flex-start');
  assert.equal(section.style.getPropertyValue('--jluxe-cat-cards-justify'), 'flex-end');
  assert.ok(section.classList.contains('jluxe-category-shadow-strong'));
  assert.ok(section.classList.contains('has-category-hover-lift'));
  assert.ok(section.classList.contains('has-category-image-zoom'));
  assert.ok(section.querySelector('img').classList.contains('is-zoom'));
});

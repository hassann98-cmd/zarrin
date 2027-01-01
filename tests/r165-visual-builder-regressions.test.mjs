import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const previewSource = read('assets/js/builder-preview.js');

function boot(markup) {
  const dom = new JSDOM(`<!doctype html><html><body>${markup}</body></html>`, {
    url: 'https://preview.test/', referrer: 'https://editor.test/admin.php',
    runScripts: 'outside-only', pretendToBeVisual: true,
  });
  const { window } = dom;
  const parent = { postMessage() {} };
  Object.defineProperty(window, 'parent', { configurable: true, value: parent });
  window.jluxeBuilderPreview = { parentOrigin: 'https://editor.test' };
  const frames = [];
  window.requestAnimationFrame = callback => { frames.push(callback); return frames.length; };
  window.cancelAnimationFrame = () => {};
  window.eval(previewSource);
  return { dom, window, document: window.document, parent, frames };
}

function send(window, parent, data) {
  window.dispatchEvent(new window.MessageEvent('message', {
    source: parent, origin: 'https://editor.test',
    data: { source: 'jluxe-builder-editor', ...data },
  }));
}

const categoryGridMarkup = `<article data-jvb-node="cats" data-jvb-type="category_grid">
  <div class="jluxe-designed-section"><section class="jluxe-category-grid-ref jluxe-home-section">
    <div class="jluxe-category-grid-ref-title-wrap"><h2>دسته‌ها</h2></div>
    <div class="jluxe-category-grid-ref-icon"></div>
    <div class="jluxe-category-grid-ref-carousel"><div class="jluxe-category-grid-ref-image"><img></div></div>
  </section></div>
</article>`;

test('R165 scroll/resize overlay geometry is coalesced to one animation frame and repeat hover is ignored', t => {
  const { window, document, frames } = boot('<article data-jvb-node="hover" data-jvb-type="heading"><span>عنوان</span></article>');
  t.after(() => window.close());
  const node = document.querySelector('[data-jvb-node="hover"]');
  let rectReads = 0;
  node.getBoundingClientRect = () => { rectReads++; return { top: 40, left: 20, right: 220, bottom: 100, width: 200, height: 60 }; };
  node.querySelector('span').dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true }));
  node.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true }));
  assert.equal(rectReads, 1, 'same data-jvb-node hover does not measure its bounding box again');

  window.dispatchEvent(new window.Event('scroll'));
  window.dispatchEvent(new window.Event('scroll'));
  window.dispatchEvent(new window.Event('resize'));
  assert.equal(frames.length, 1, 'scroll/resize events schedule only one overlay frame');
  frames.shift()();
  assert.equal(rectReads, 2, 'the queued frame performs a single toolbar placement');
  assert.match(previewSource, /addEventListener\('scroll',scheduleOverlaySync,\{capture:true,passive:true\}\)/);
  assert.match(previewSource, /addEventListener\('resize',scheduleOverlaySync\)/);
});

test('R165 non-container resizer refresh exits before querying or measuring grid layout', t => {
  const { window, document, parent } = boot('<article data-jvb-node="heading" data-jvb-type="heading"><h2>عنوان</h2></article>');
  t.after(() => window.close());
  let gridQueries = 0;
  const original = window.Element.prototype.querySelector;
  window.Element.prototype.querySelector = function (selector) {
    if (selector === '.jluxe-builder-container') gridQueries++;
    return original.call(this, selector);
  };
  send(window, parent, { type: 'select', id: 'heading' });
  assert.equal(gridQueries, 0);
  assert.match(previewSource, /nodeType\(node\)!=='container'\)\{if\(handles\.childElementCount\)handles\.replaceChildren\(\);return;\}/);
});

test('R165 live category-grid patch accepts zero gaps, frame and icon controls', t => {
  const { window, document, parent } = boot(categoryGridMarkup);
  t.after(() => window.close());
  send(window, parent, { type: 'patch-node', node: {
    id: 'cats', type: 'category_grid', item_gap: 0, mobile_item_gap: 0,
    image_shape: 'circle', card_shadow: 'none', card_frame_mode: 'frameless',
    show_section_border: true, icon_color: '#123456', icon_bg_color: '#abcdef', icon_frame_mode: 'none', design: {},
  } });
  const grid = document.querySelector('.jluxe-category-grid-ref');
  assert.equal(grid.style.getPropertyValue('--jluxe-cat-item-gap'), '0px');
  assert.equal(grid.style.getPropertyValue('--jluxe-cat-mobile-item-gap'), '0px');
  assert.ok(grid.classList.contains('jluxe-cat-frameless'));
  assert.ok(grid.classList.contains('jluxe-cat-section-border'));
  assert.ok(grid.querySelector('.jluxe-category-grid-ref-image').classList.contains('is-circle'));
  const icon = grid.querySelector('.jluxe-category-grid-ref-icon');
  assert.equal(icon.style.getPropertyValue('--jluxe-cat-icon-color'), '#123456');
  assert.equal(icon.style.getPropertyValue('--jluxe-cat-icon-bg'), '#abcdef');
  assert.ok(icon.classList.contains('jluxe-cat-icon-frame-none'));
});

test('R165 live category-showcase patch preserves zero gaps at desktop and mobile sizes and recalculates mobile geometry', t => {
  const { window, document, parent } = boot('<article data-jvb-node="show" data-jvb-type="category_showcase"><section class="jluxe-home-section jluxe-category-showcase-v2"><div class="jluxe-category-showcase-scroll-wrap" data-mobile-layout="grid"><div class="jluxe-category-showcase-grid"></div></div></section></article>');
  t.after(() => window.close());
  const showcase = document.querySelector('.jluxe-category-showcase-v2');
  send(window, parent, { type: 'patch-node', node: { id: 'show', type: 'category_showcase', layout: 'grid', mobile_layout: 'grid', item_gap: 0, mobile_item_gap: 0, mobile_columns: 3, desktop_columns: 0, design: {} } });
  assert.equal(showcase.style.getPropertyValue('--jluxe-showcase-gap'), '0px');
  assert.equal(showcase.style.getPropertyValue('--jluxe-showcase-mobile-gap'), '0px');
  assert.equal(showcase.style.getPropertyValue('--jluxe-mobile-card-width'), 'calc((100% - 0px) / 3)');
  assert.ok(showcase.style.getPropertyValue('--jluxe-mobile-image-size').includes('- 0px) / 3'));

  send(window, parent, { type: 'patch-node', node: { id: 'show', type: 'category_showcase', layout: 'grid', mobile_layout: 'grid', item_gap: 0, mobile_item_gap: 20, mobile_columns: 3, desktop_columns: 0, design: {} } });
  assert.equal(showcase.style.getPropertyValue('--jluxe-showcase-mobile-gap'), '20px');
  assert.equal(showcase.style.getPropertyValue('--jluxe-mobile-card-width'), 'calc((100% - 40px) / 3)');
  assert.ok(showcase.style.getPropertyValue('--jluxe-mobile-image-size').includes('- 40px) / 3'));

  send(window, parent, { type: 'patch-node', node: { id: 'show', type: 'category_showcase', layout: 'grid', mobile_layout: 'grid', item_gap: 0, mobile_columns: 3, desktop_columns: 0, design: {} } });
  assert.equal(showcase.style.getPropertyValue('--jluxe-showcase-mobile-gap'), '12px');
  assert.equal(showcase.style.getPropertyValue('--jluxe-mobile-card-width'), 'calc((100% - 24px) / 3)', 'missing mobile gap matches the PHP default of 12px');
});

test('category-grid preview does not infer frameless cards from shape and shadow', t => {
  const { window, document, parent } = boot(categoryGridMarkup);
  t.after(() => window.close());
  send(window, parent, { type: 'patch-node', node: {
    id: 'cats', type: 'category_grid', image_shape: 'circle', card_shadow: 'none', design: {},
  } });
  assert.equal(document.querySelector('.jluxe-category-grid-ref').classList.contains('jluxe-cat-frameless'), false);
  assert.match(previewSource, /classList\.toggle\('jluxe-cat-frameless',node\.card_frame_mode==='frameless'\)/);
  assert.doesNotMatch(previewSource, /image_shape==='circle'&&node\.card_shadow==='none'/);
});

test('category-grid outer border is opt-in and native background reset covers section bands, not product cards', () => {
  const catalog = read('inc/homepage/sections-catalog.php');
  const php = read('inc/theme-settings-homepage.php');
  const css = read('src/styles/route-home.css');
  assert.ok(catalog.includes('.jluxe-category-grid-ref{') && catalog.includes('border:0'));
  assert.ok(catalog.includes('.jluxe-category-grid-ref.jluxe-cat-section-border{border:1px solid'));
  assert.equal(catalog.includes('body:not(.jluxe-design-neumorphism) .jluxe-category-grid-ref'), false);
  assert.ok(css.includes('.jluxe-category-grid-ref.jluxe-cat-section-border{border:1px solid'));
  assert.equal(css.includes('body:not(.jluxe-design-neumorphism) .jluxe-category-grid-ref'), false);
  for (const source of [css, php]) {
    assert.match(source, /jluxe-home-product-band/);
    assert.match(source, /jluxe-recommended-panels-frame/);
    assert.doesNotMatch(source, /jluxe-design-no-bg[^}]*jluxe-category-grid-ref-card/);
  }
});

test('R165 custom background belongs to the section wrapper; native border/background controls patch live', t => {
  const { window, document, parent } = boot(categoryGridMarkup);
  t.after(() => window.close());
  send(window, parent, { type: 'patch-node', node: {
    id: 'cats', type: 'category_grid', design: {
      background_type: 'solid', background: '#123456', surface_tone: 'transparent',
      remove_native_border: true, remove_native_bg: true, spacing_override: true,
      padding_desktop: { top: 0, right: 0, bottom: 0, left: 0 },
      margin_desktop: { top: 0, right: 0, bottom: 0, left: 0 },
    },
  } });
  const wrapper = document.querySelector('.jluxe-designed-section');
  assert.ok(wrapper.classList.contains('jluxe-design-no-border'));
  assert.ok(wrapper.classList.contains('jluxe-design-no-bg'));
  assert.ok(wrapper.classList.contains('jluxe-design-custom-padding'));
  assert.ok(wrapper.classList.contains('jluxe-design-custom-margin'));
  assert.equal(wrapper.style.getPropertyValue('--jvb-surface-bg-color'), '#123456');
  const css = read('src/styles/route-home.css');
  const php = read('inc/theme-settings-homepage.php');
  assert.match(css, /\.jluxe-designed-section\.jluxe-design-has-custom-bg\{background-color:var\(--jvb-surface-bg-color/);
  assert.match(css, /\.jluxe-designed-section\.jluxe-design-no-bg:not\(\.jluxe-design-has-custom-bg\)[\s\S]*?background:transparent!important;background-image:none!important/);
  assert.match(php, /jluxe-design-no-border/);
  assert.match(php, /jluxe-design-no-bg/);
  assert.doesNotMatch(css, /jluxe-design-has-custom-bg[^{}]*\{[^}]*background:\s*0 0\s*!important/);
});

test('R165 inspector scaling and fast controls debounce observer work and avoid whole-form rereads', () => {
  const source = read('assets/js/visual-builder-v2.js');
  assert.match(source, /frameScaleDebounce=win\.setTimeout\(scheduleScale,120\)/);
  assert.match(source, /Math\.abs\(docHeight\s*-\s*lastScaleDocHeight\)\s*>=\s*4/);
  const fast = source.slice(source.indexOf('function applyFastInspectorField'), source.indexOf('function readInspector', source.indexOf('function applyFastInspectorField')));
  assert.match(fast, /Object\.assign\(\{\},previous\)/);
  assert.doesNotMatch(fast, /T\.fields|equal\(/);
  assert.match(source, /inspectorHistoryTimer=win\.setTimeout\(function\(\)\{updateContrastWarning\(\);record\(\);updateStatus\(\);\},500\)/);
  assert.match(source, /category_grid:\[[^\]]*show_section_border[^\]]*card_frame_mode[^\]]*icon_color[^\]]*icon_bg_color[^\]]*icon_frame_mode/);
  assert.match(source, /category_showcase:\[[^\]]*item_gap[^\]]*mobile_item_gap/);
});

test('R165 PHP/admin controls expose category showcase gaps and explicit section/card spacing controls', () => {
  const editor = read('inc/homepage/admin-editor.php');
  const catalog = read('inc/homepage/sections-catalog.php');
  const sanitize = read('inc/theme-settings-sanitize.php');
  assert.match(editor, /فاصلهٔ بین دسته‌ها در دسکتاپ \(px\).*?16, 0, 48, 1/);
  assert.match(editor, /فاصلهٔ بین دسته‌ها در موبایل \(px\).*?12, 0, 36, 1/);
  assert.match(catalog, /--jluxe-showcase-gap:' \. \$item_gap \. 'px/);
  assert.match(catalog, /--jluxe-showcase-mobile-gap:' \. \$mobile_item_gap \. 'px/);
  assert.match(sanitize, /'spacing_override'\] = ! empty\( \$raw\['spacing_override'\] \)/);
  assert.match(editor, /'spacing_override', 'حذف فاصلهٔ پیش‌فرض پوسته/);
});

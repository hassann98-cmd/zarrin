import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const preview = read('assets/js/builder-preview.js');
const app = read('assets/js/visual-builder-v2.js');
const blocks = read('assets/js/homepage-builder-blocks.js');
const render = read('inc/homepage/sections-builder-blocks.php');
const css = read('src/styles/route-home.css') + read('assets/css/homepage-builder-blocks.css');

test('R143 icon patches preserve outlined glyphs, update the promo icon slot, and insert divider glyphs', () => {
  assert.match(preview, /if\(!line&&classes\.some\(function\(name\)\{return name\.startsWith\('jbb-'\);\}\).*jbb-icon-glyph/);
  assert.match(preview, /promoRoot\.querySelector\('\.jbb-strip__track > span:first-child'\)/);
  assert.match(preview, /divider\.querySelector\('\[data-jbb-title\]'\)\?\.remove\(\)/);
  assert.match(css, /svg\.jbb-icon-glyph:not\(\[stroke\]\)/);
});

test('R143 animation none clears pending classes without replaying an entrance animation', () => {
  const dom = new JSDOM('<article data-jvb-node="a" data-jvb-type="heading"><h2>Title</h2></article>', { url: 'https://preview.test/', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    const parent = { postMessage() {} };
    Object.defineProperty(window, 'parent', { configurable: true, value: parent });
    Object.defineProperty(window.document, 'referrer', { configurable: true, value: 'https://editor.test/admin.php' });
    window.jluxeBuilderPreview = { parentOrigin: 'https://editor.test' };
    window.eval(preview);
    const target = window.document.querySelector('[data-jvb-node]');
    target.classList.add('jvb-anim-pending', 'jvb-entering');
    window.dispatchEvent(new window.MessageEvent('message', { source: parent, origin: 'https://editor.test', data: { source: 'jluxe-builder-editor', type: 'replay-animation', id: 'a', animation: 'none' } }));
    assert.equal(target.dataset.jvbAnimation, 'none');
    assert.equal(target.classList.contains('jvb-anim-pending'), false);
    assert.equal(target.classList.contains('jvb-entering'), false);
  } finally { dom.window.close(); }
});

test('R143 decimal and fractional Persian counter values remain textual while integer counts still animate', () => {
  const dom = new JSDOM('<strong data-jbb-counter data-target="">۴.۹<small>+</small></strong><strong data-jbb-counter data-target="">۲۴/۷<small></small></strong><strong data-jbb-counter data-target="12345">۱۲٬۳۴۵<small>+</small></strong>', { runScripts: 'outside-only', pretendToBeVisual: true });
  try {
    dom.window.eval(blocks);
    const [decimal, fraction, integer] = dom.window.document.querySelectorAll('[data-jbb-counter]');
    assert.equal(decimal.firstChild.textContent, '۴.۹');
    assert.equal(fraction.firstChild.textContent, '۲۴/۷');
    assert.equal(integer.dataset.target, '12345');
  } finally { dom.window.close(); }
});

test('R143 visual-builder presets use sanitizer field names, and icon-filter state and WCAG checks reset/update', () => {
  for (const key of ['surface_tone', 'background_type', 'gradient_start', 'gradient_end', 'padding_desktop', 'padding_tablet', 'padding_mobile', 'radius_sides']) assert.ok(app.includes(`${key}:`));
  assert.match(app, /iconSearch='';iconCategory='all';search\.value='';category\.value='all'/);
  assert.match(app, /contrastColor\(value\)/);
  assert.match(app, /\[name\$=\\"\[background_type\]\\"\]/);
  assert.match(read('inc/homepage/block-admin-fields.php'), /data-jb-icon-value disabled/);
  assert.ok(app.includes("form.querySelectorAll('[data-jb-icon-value]').forEach(function(field){field.disabled=false;});"));
  assert.match(app, /minimum:4\.5/);
  assert.match(app, /minimum:3/);
  assert.match(app, /updateContrastWarning\(\);record\(\);updateStatus\(\)/);
});

test('R143 home design polish keeps section heading gradients and clipped shape dividers directional', () => {
  assert.match(css, /data-heading-gradient="1"[\s\S]*-webkit-text-fill-color:transparent/);
  assert.match(css, /\.jvb-shape-divider--top\{top:-1px;transform:none\}/);
  assert.match(css, /\.jvb-shape-divider--bottom\{bottom:-1px;transform:rotate\(180deg\)\}/);
  assert.match(css, /\.jluxe-designed-section:has\(>\.jvb-shape-divider\)[\s\S]*overflow:hidden/);
  assert.doesNotMatch(read('assets/css/homepage-builder-blocks.css'), /jluxe-design-heading-gradient|jluxe-design-button-shine/);
  assert.match(read('inc/theme-settings-homepage.php'), /0 1px 2px rgba\(15,23,42,\.04\),0 5px 14px -3px rgba\(15,23,42,\.09\)/);
});

test('R143 server counter refuses to create numeric targets from decimal or fraction labels', () => {
  assert.ok(render.includes("preg_match( '/^\\d+$/"));
  assert.match(render, /str_replace\( array\( ',', '٬', ' ' \)/);
});

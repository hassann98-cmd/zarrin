import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const app = read('assets/js/visual-builder-v2.js');
const preview = read('assets/js/builder-preview.js');
const counters = read('assets/js/homepage-builder-blocks.js');
const admin = read('inc/homepage/admin-editor.php');
const fields = read('inc/homepage/block-admin-fields.php');
const phpIcons = read('inc/icons.php');
const css = read('assets/css/homepage-builder-blocks.css') + read('src/styles/route-home.css');

test('R142 icon catalog picker is searchable, category-filtered, accessible, and keyboard dismissible', () => {
 assert.match(phpIcons, /function jluxe_builder_icon_catalog\(\): array/);
 assert.match(app, /data-jb-icon-search/);
 assert.match(app, /jbIconCategory/);
 assert.match(app, /event\.key==='Escape'/);
 assert.match(app, /ArrowRight','ArrowLeft','ArrowDown','ArrowUp/);
 assert.match(app, /createElementNS\('http:\/\/www\.w3\.org\/2000\/svg','path'\)/);
 assert.match(fields, /data-jb-icon-picker/);
 assert.match(admin, /jluxe_builder_icon_picker_field\( \$name, 'button_icon'/);
});

test('R142 live design presets are reversible transactions and expose a WCAG AA contrast warning', () => {
 for (const preset of ['soft-minimal','warm-editorial','midnight-glass','brand-card','soft-gradient']) assert.ok(admin.includes(`'${preset}'`));
 assert.match(app, /pendingLabel='اعمال پیش‌تنظیم استایل'[\s\S]*transaction\(function\(\)[\s\S]*current\.node\.design=Object\.assign/);
 assert.match(app, /function contrastRatio\(foreground,background\)/);
 assert.match(app, /minimum:4\.5/);
 assert.match(app, /minimum:3/);
 assert.match(admin, /data-jb-contrast-warning/);
 assert.match(preview, /surface_tone\)\?design\.surface_tone/);
});

test('R142 count-up uses Persian grouping, IntersectionObserver, a 900ms ease, and reduced-motion final values', async () => {
 assert.match(counters, /new IntersectionObserver/);
 assert.match(counters, /\(now-start\)\/900/);
 assert.match(counters, /prefers-reduced-motion: reduce/);
 const dom = new JSDOM('<strong data-jbb-counter data-target="12345">خام<small>+</small></strong>', { runScripts: 'outside-only', pretendToBeVisual: true });
 try {
  const { window } = dom;
  window.matchMedia = (query) => ({ matches: query.includes('prefers-reduced-motion'), media: query, addEventListener() {}, removeEventListener() {} });
  window.eval(counters);
  window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
  const counter = window.document.querySelector('[data-jbb-counter]');
  assert.equal(counter.firstChild.textContent.trim(), '۱۲٬۳۴۵');
  assert.equal(counter.querySelector('small').textContent, '+');
 } finally { dom.window.close(); }
});

test('R142 shape separators, glass fallback, and finish animations respect reduced motion', () => {
 assert.match(read('inc/theme-settings-homepage.php'), /jvb-shape-divider--top/);
 assert.match(read('inc/theme-settings-homepage.php'), /jvb-shape-divider--bottom/);
 assert.match(read('inc/theme-settings-sanitize.php'), /'glass'/);
 assert.match(css, /@supports \(\(backdrop-filter:blur\(12px\)\) or \(-webkit-backdrop-filter:blur\(12px\)\)\)/);
 assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
 assert.match(preview, /shapePaths=\{wave:/);
 assert.match(preview, /headingGradient=design\.heading_gradient/);
});

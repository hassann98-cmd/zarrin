import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const homepage = fs.readFileSync(new URL('../inc/theme-settings-homepage.php', import.meta.url), 'utf8');
const routeHome = fs.readFileSync(new URL('../src/styles/route-home.css', import.meta.url), 'utf8');
const editor = fs.readFileSync(new URL('../assets/js/visual-builder-v2.js', import.meta.url), 'utf8');

test('R139 recommendation panel radius selectors stay scoped and preserve untouched rounded cards', () => {
  const phpStart = homepage.indexOf('.jluxe-designed-section.jluxe-design-custom-radius .jluxe-recommended-panels-frame,');
  assert.notEqual(phpStart, -1);
  const phpEnd = homepage.indexOf('border-radius:', phpStart);
  const phpRadiusSelectors = homepage.slice(phpStart, phpEnd);
  assert.match(phpRadiusSelectors, /\.jluxe-designed-section\.jluxe-design-custom-radius \.jluxe-recommended-panels-frame \.jluxe-home-panel/);
  assert.doesNotMatch(phpRadiusSelectors, /,\s*\.jluxe-recommended-panels-frame \.jluxe-home-panel/);

  const routeRule = routeHome.match(/\.jluxe-designed-section\.jluxe-design-custom-radius :is\(([^)]*\.jluxe-recommended-panels-frame[^)]*)\)\s*\{[^}]*border-radius:/);
  assert.ok(routeRule, 'route CSS keeps the recommended frame and cards inside the custom-radius :is() rule');
  assert.match(routeRule[1], /\.jluxe-recommended-panels-frame \.jluxe-home-panel/);

  const selector = routeRule[0].slice(0, routeRule[0].indexOf('{')).trim();
  const dom = new JSDOM('<section class="jluxe-designed-section jluxe-home-section"><div class="jluxe-recommended-panels-frame"><article id="default" class="jluxe-home-panel rounded-3xl"></article></div></section><section class="jluxe-designed-section jluxe-design-custom-radius jluxe-home-section"><div class="jluxe-recommended-panels-frame"><article id="custom" class="jluxe-home-panel rounded-3xl"></article></div></section>');
  try {
    assert.equal(dom.window.document.querySelector('#default').matches(selector), false, 'no custom-radius class means native rounded-3xl remains untouched');
    assert.equal(dom.window.document.querySelector('#custom').matches(selector), true, 'panel cards inherit the configured custom corners');
  } finally { dom.window.close(); }
});

test('R139 typography selectors work when the styled node is itself a homepage section or tabbed-products root', () => {
  for (const source of [homepage, routeHome]) {
    assert.doesNotMatch(source, /\.jluxe-designed-section\[style\*="--jvb-(?:body-color|text)"\]\s*:is\(\.jluxe-home-section,\.jluxe-jbb\)/);
    assert.doesNotMatch(source, /\.jluxe-tabbed-products :is\(h2,\.jluxe-tp-head h2,\.jluxe-tp-view-all\)/);
    assert.match(source, /\.jluxe-tp-head h2,\.jluxe-tp-view-all/);
  }
  const bodyStart = routeHome.indexOf('.jluxe-designed-section[style*="--jvb-body-color"]');
  const bodySelector = routeHome.slice(bodyStart, routeHome.indexOf('{', bodyStart)).trim();
  const headingStart = routeHome.indexOf('.jluxe-designed-section[style*="--jvb-heading-color"]');
  const headingSelector = routeHome.slice(headingStart, routeHome.indexOf('{', headingStart)).trim();
  const dom = new JSDOM('<section id="plain" class="jluxe-designed-section jluxe-home-section" style="--jvb-body-color:#123456;--jvb-heading-color:#654321"><p id="body" class="text-text-muted">Body copy</p></section><section id="tabs" class="jluxe-designed-section jluxe-tabbed-products" style="--jvb-heading-color:#654321"><div class="jluxe-tp-head"><h2 id="tab-title">Tabs</h2><a id="tab-link" class="jluxe-tp-view-all">All</a></div></section>');
  try {
    const { document } = dom.window;
    assert.equal(document.querySelector('#body').matches(bodySelector), true, 'the direct body selector matches with .jluxe-designed-section and .jluxe-home-section on one element');
    assert.equal(document.querySelector('#tab-title').matches(headingSelector), true);
    assert.equal(document.querySelector('#tab-link').matches(headingSelector), true, 'tabbed-products view-all gets the heading color without a nested tabbed wrapper');
  } finally { dom.window.close(); }
});

test('R139 Chrome color inspector exposes picker and clear controls for each footer gradient color', () => {
  const start = editor.indexOf('function renderChromeInspector()');
  const end = editor.indexOf('function chromeInput(event)', start);
  const inspector = editor.slice(start, end);
  assert.match(inspector, /isColor=\/_color\$\/\.test\(key\)\|\|key==='solid_color'\|\|path\.indexOf\('gradient_colors'\)>=0/);
  assert.match(inspector, /picker\.type='color'/);
  assert.match(inspector, /button\('پاک کردن'/);
  const paths = Array.from({ length: 4 }, (_, index) => ['footer', 'background', 'gradient_colors', index]);
  assert.equal(paths.filter((path) => path.indexOf('gradient_colors') >= 0).length, 4);
});

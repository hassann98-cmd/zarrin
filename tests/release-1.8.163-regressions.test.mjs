import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const manifest = JSON.parse(read('assets/compiled/manifest.json'));
const compiled = file => read(path.join('assets/compiled', file));

test('R163 CSS release source and fresh compiled Vite bundles contain the restored rules and with product-route version metadata', () => {
  const themeVersion = read('style.css').match(/^Version:\s*(\S+)/m)?.[1];
  assert.match(themeVersion, /^\d+\.\d+\.\d+$/);
  assert.equal(JSON.parse(read('package.json')).version, themeVersion);
  assert.equal(JSON.parse(read('package-lock.json')).version, themeVersion);
  assert.equal(JSON.parse(read('package-lock.json')).packages[''].version, themeVersion);

  const mainSource = read('src/styles/sitewide-design.css');
  assert.match(mainSource, /#masthead #jluxe-header-categories-menu\[data-panel-effect="scale"\] \.jluxe-header-categories-panel\s*\{\s*transform:\s*scale\(\.97\)/);
  const homeSource = read('src/styles/route-home.css');
  assert.match(homeSource, /\.jluxe-designed-section:not\(\.jluxe-design-custom-padding\):has\(> \.jvb-shape-divider--top\)/);
  assert.match(homeSource, /\.jluxe-designed-section:not\(\.jluxe-design-custom-padding\):has\(> \.jvb-shape-divider--bottom\)/);
  for (const preset of ['none','small','medium','large']) {
    const rule = homeSource.match(new RegExp(`\\.jluxe-section-shadow-${preset}\\s*\\{([^}]*)\\}`));
    assert.ok(rule?.[1].includes('!important'), `source shadow ${preset} remains important`);
  }
  assert.ok(read('src/styles/route-product.css').includes(`--jluxe-product-route-release: "${themeVersion}"`));

  const mainFiles = fs.readdirSync(path.join(root, 'assets/compiled/assets')).filter(file => /^main-.+\.css$/.test(file));
  assert.ok(mainFiles.length, 'fresh compiled main CSS exists');
  const mainCss = mainFiles.map(file => compiled(`assets/${file}`)).join('\n');
  assert.match(mainCss, /#masthead #jluxe-header-categories-menu\[data-panel-effect=scale\] \.jluxe-header-categories-panel,#masthead #jluxe-header-categories-menu\[data-panel-effect=zoom\] \.jluxe-header-categories-panel\{transform:scale\(\.97\)\}/);

  const homeEntry = manifest['src/styles/route-home.css']?.file;
  const productEntry = manifest['src/styles/route-product.css']?.file;
  assert.ok(homeEntry && productEntry, 'Vite manifest maps homepage and product-route CSS entries');
  const homeCss = compiled(homeEntry);
  const productCss = compiled(productEntry);
  assert.match(homeCss, /\.jluxe-designed-section:not\(\.jluxe-design-custom-padding\):has\(>\.jvb-shape-divider--top\)/);
  assert.match(homeCss, /\.jluxe-designed-section:not\(\.jluxe-design-custom-padding\):has\(>\.jvb-shape-divider--bottom\)/);
  assert.match(homeCss, /\.jluxe-section-shadow-medium\{[^}]*!important\}/);
  assert.match(productCss, new RegExp(`--jluxe-product-route-release:["']${themeVersion}["']`));
});

test('R163 live preview anchor code stores and restores the native target id rather than clearing it', () => {
  const preview = read('assets/js/builder-preview.js');
  assert.match(preview, /var cleanAnchor=design\.anchor\?String\(design\.anchor\)\.replace\(\/\[\^A-Za-z0-9_-\]\/g,''\)\.slice\(0,80\):''/);
  assert.match(preview, /if\(!target\.dataset\.jvbAnchorApplied&&target\.id\)target\.dataset\.jvbNativeId=target\.id/);
  assert.match(preview, /else if\(target\.dataset\.jvbAnchorApplied==='1'\)\{if\(target\.dataset\.jvbNativeId\)target\.id=target\.dataset\.jvbNativeId;else target\.removeAttribute\('id'\);delete target\.dataset\.jvbAnchorApplied;\}/);
});

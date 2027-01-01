import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const phpChrome = read('../inc/visual-builder-v2.php');
const sanitizer = read('../inc/theme-settings-sanitize.php');
const footer = read('../footer.php');
const headerCss = read('../src/styles/storefront.css');
const variantCss = read('../src/styles/design-variants.css');
const homeCss = read('../src/styles/route-home.css');
const homepage = read('../inc/theme-settings-homepage.php');
const editor = read('../assets/js/visual-builder-v2.js');
const preview = read('../assets/js/builder-preview.js');

test('R157 Chrome publication compares sanitized canonical server values, not the client changed list', () => {
  assert.match(phpChrome, /canonicalize\( \$live_chrome\[ \$section \] \?\? array\(\) \) !== jluxe_builder2_canonicalize\( \$doc\['chrome'\]\[ \$section \] \?\? array\(\) \)/);
  assert.doesNotMatch(phpChrome, /\$has_changed_list\s*\?\s*in_array/);
  assert.match(editor, /function changedChromeSections\(\).*?return \['announcement_bar','header','header_nav','footer'\]/);
});

test('R157 safe rgba footer colors and custom background variables reach server markup and CSS', () => {
  for (const key of ['text_color', 'link_color', 'link_hover_color']) {
    assert.ok(sanitizer.includes(`'${key}'`) && sanitizer.includes(`jluxe_sanitize_visual_builder_color( (string) $posted['${key}'] )`));
  }
  assert.match(sanitizer, /'solid_color'\s*=>\s*isset\( \$jluxe_posted_bg\['solid_color'\] \) \? \( jluxe_sanitize_visual_builder_color/);
  assert.match(footer, /--jluxe-footer-text:/);
  assert.match(footer, /jluxe-footer-has-custom-bg/);
  assert.match(headerCss, /--jluxe-header-background/);
  assert.match(variantCss, /--jluxe-header-nav-hover/);
  assert.match(variantCss, /jluxe-footer-has-custom-bg/);
});

test('R157 first design activation reloads when the real server wrapper is absent and live patches cover content details', () => {
  assert.match(preview, /hasDesignWrapper=!!host\.querySelector\('\.jluxe-designed-section'\)/);
  assert.match(preview, /send\('reload-required'/);
  assert.match(editor, /event\.data\.type === 'reload-required'/);
  assert.match(preview, /--jvb-line-height/);
  assert.match(preview, /setAttribute\('target','_blank'\)/);
  assert.match(preview, /if\(!suffix\)\{suffix=doc\.createElement\('small'\)/);
  assert.match(preview, /scrollWrap\.dataset\.mobileLayout=node\.mobile_layout/);
});

test('R157 surface, radius, divider fallbacks and style-effect selectors are in source styles', () => {
  assert.match(homepage, /'category_grid'.*'category_showcase'.*'tabbed_products'.*'stories'.*'product_spotlight'.*'recommended_panels'/);
  assert.match(homeCss, /jluxe-design-custom-radius[\s\S]*?jbb-faq details/);
  assert.match(homeCss, /jbb-divider-color:var\(--jvb-divider-color,hsl\(var\(--border/);
  assert.match(homeCss, /data-heading-gradient="1"[\s\S]*?jbb-faq summary/);
  assert.match(homeCss, /data-button-shine="1"[\s\S]*?jluxe-home-cta__button/);
  assert.match(homeCss, /data-pulse-badge="1"[\s\S]*?jbb-spotlight \.jbb-badge/);
});

test('R158 product reference styles remain intact', () => {
  const pkg = JSON.parse(read('../package.json'));
  const lock = JSON.parse(read('../package-lock.json'));
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.ok(read('../style.css').includes(`Version: ${pkg.version}`));
});

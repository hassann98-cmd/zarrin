import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function atMediaBlocks(css, query) {
  const blocks = [];
  let from = 0;
  while ((from = css.indexOf('@media', from)) !== -1) {
    const open = css.indexOf('{', from);
    if (open === -1) break;
    const header = css.slice(from, open);
    if (header.includes(query) && /(?:max-width\s*:\s*639\.98px|width\s*<=\s*639\.98px)/.test(header)) {
      let depth = 0;
      let end = open;
      for (; end < css.length; end++) {
        if (css[end] === '{') depth++;
        else if (css[end] === '}' && --depth === 0) break;
      }
      blocks.push(css.slice(open + 1, end));
      from = end + 1;
    } else from = open + 1;
  }
  return blocks;
}

function rulesFor(selector, css) {
  const escaped = selector.replaceAll('.', '\\.');
  return [...css.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, 'g'))].map(match => match[1]);
}

test('R164 compiled main CSS centers the mobile footer social row and keeps all social links in a wrapping flex row', () => {
  const mainFiles = fs.readdirSync(path.join(root, 'assets/compiled/assets')).filter(file => /^main-.+\.css$/.test(file));
  assert.ok(mainFiles.length, 'compiled main CSS exists after the full Vite build');
  const mainCss = mainFiles.map(file => read(`assets/compiled/assets/${file}`)).join('\n');
  const mobile = atMediaBlocks(mainCss, '639.98px').join('\n');
  assert.ok(mobile, 'compiled stylesheet has the mobile max-width 639.98px media query');

  const rows = rulesFor('#jluxe-footer-root .jluxe-footer-social-row', mobile);
  assert.ok(rows.some(rule => /display:flex/.test(rule) && /flex-direction:column/.test(rule) && /align-items:center/.test(rule) && /justify-content:center/.test(rule) && /gap:8px/.test(rule) && /padding:.65rem 1rem/.test(rule)));
  const links = rulesFor('#jluxe-footer-root .jluxe-footer-social-links', mobile);
  assert.ok(links.some(rule => /display:flex/.test(rule) && /flex-wrap:wrap/.test(rule) && /justify-content:center/.test(rule) && /align-items:center/.test(rule) && /gap:6px/.test(rule) && /width:100%/.test(rule) && /grid-area:auto/.test(rule)));
  assert.ok(links.every(rule => !/grid-template-columns:repeat\(4,/.test(rule)), 'no four-column social grid remains on mobile');
  assert.doesNotMatch(mainCss, /\.jluxe-brand-strip-logo img\{[^}]*min-width:56px/, 'compiled main CSS contains no forced 56px brand-logo minimum');
  const icons = rulesFor('#jluxe-footer-root .jluxe-footer-social-link', mobile);
  assert.ok(icons.some(rule => /width:2.5rem/.test(rule) && /height:2.5rem/.test(rule) && /flex:(?:0 0 auto|none)/.test(rule)));
});

test('R164 brand marquee uses medium/full uncropped images and no forced minimum logo width', () => {
  const source = read('inc/homepage/sections-media.php');
  const start = source.indexOf('function jluxe_render_homepage_brand_marquee');
  const end = source.indexOf('function jluxe_banner_position_classes', start);
  const marquee = source.slice(start, end);
  assert.match(marquee, /wp_get_attachment_image_src\( \(int\) \$item\['image_id'\], 'medium' \)/);
  assert.match(marquee, /wp_get_attachment_image_src\( \(int\) \$item\['image_id'\], 'full' \)/);
  assert.doesNotMatch(marquee, /jluxe_responsive_image_attributes|srcset=/);
  assert.match(marquee, /width:auto!important;height:auto!important;max-width:100%!important;max-height:34px!important;object-fit:contain!important/);
  assert.doesNotMatch(marquee, /\.jluxe-brand-strip-logo img\{[^}]*min-width:56px/);
  assert.match(marquee, /\.jluxe-brand-strip-logo\{width:88px;height:34px\}/);
});

test('R164 bestseller sale price keeps tight leading and spacing between sale and regular prices', () => {
  const source = read('inc/homepage/sections-products.php');
  assert.match(source, /<div class="mt-2 flex flex-col items-end gap-0\.5 text-foreground">[\s\S]*?<del class="text-\[11px\] leading-tight font-normal text-text-muted\/85">/);
});

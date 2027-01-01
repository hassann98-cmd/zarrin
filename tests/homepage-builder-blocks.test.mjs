import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('all Phase 3 block types have Persian canvas toolbar labels', () => {
  const preview = read('../assets/js/builder-preview.js');
  for (const type of ['promo_card','icon_box','divider','faq_accordion','video_embed','stats_counter','testimonials','promo_strip','product_spotlight']) {
    assert.match(preview, new RegExp(type + ":'[^']+'"));
  }
});

test('click-to-load Aparat iframe rejects any source outside the canonical HTTPS host', () => {
  const script = read('../assets/js/homepage-builder-blocks.js');
  assert.match(script, /src\.indexOf\('https:\/\/www\.aparat\.com\/'\)!==0\)return/);
  assert.ok(script.indexOf("src.indexOf('https://www.aparat.com/')!==0") < script.indexOf("document.createElement('iframe')"));
});

test('promo-strip CTA keeps its capsule styling and normal track wraps without horizontal overflow', () => {
  const css = read('../assets/css/homepage-builder-blocks.css');
  assert.match(css, /\.jbb-strip__track>a\{[^}]*border-radius:999px[^}]*background:#fff[^}]*color:#222/);
  assert.match(css, /\.jbb-strip__track\{[^}]*width:100%[^}]*flex-wrap:wrap/);
  assert.match(css, /\.jbb-strip\.is-marquee \.jbb-strip__track\{[^}]*width:max-content[^}]*flex-wrap:nowrap/);
});

test('promo-strip marquee animates only its inner track with a reversible, reduced-motion-aware cycle', () => {
  const css = read('../assets/css/homepage-builder-blocks.css');
  assert.match(css, /\.jbb-strip\.is-marquee \.jbb-strip__track\{[^}]*animation:[^}]*alternate/);
  assert.match(css, /@keyframes jbb-marquee\{from\{transform:translateX\(0\)\}to\{transform:translateX\(-8%\)\}\}/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.jbb-strip\.is-marquee \.jbb-strip__track\{animation:none!important\}/);
  assert.doesNotMatch(css, /\.jbb-strip\.is-marquee\{[^}]*animation:/);
});

test('product spotlight buttons have visible primary and secondary contrast without changing promo photo buttons', () => {
  const css = read('../assets/css/homepage-builder-blocks.css');
  assert.match(css, /\.jbb-button--primary\{background:hsl\(var\(--primary\)\);color:hsl\(var\(--primary-foreground\)\);border:1px solid transparent\}/);
  assert.match(css, /\.jbb-button--primary:hover\{background:hsl\(var\(--primary-hover\)\)\}/);
  assert.match(css, /\.jbb-spotlight \.jbb-button:not\(\.jbb-button--primary\)\{border:1px solid hsl\(var\(--border, 220 13% 85%\)\);background:hsl\(var\(--surface, 0 0% 100%\)\);color:hsl\(var\(--foreground, 222 47% 11%\)\)\}/);
  assert.match(css, /\.jbb-spotlight \.jbb-button:not\(\.jbb-button--primary\):hover\{background:hsl\(var\(--muted, 210 20% 96%\)\)\}/);
  assert.match(css, /\.jbb-badge,\.jbb-button,\.jbb-strip__track>a\{[^}]*background:#fff;color:#222/);
  assert.doesNotMatch(css, /\.jbb-promo-card \.jbb-button\{[^}]*background:/);
});

test('promo cards align center/end placements and testimonials collapse to one column below 640px', () => {
  const css = read('../assets/css/homepage-builder-blocks.css');
  assert.match(css, /\.jbb-promo-card--center\{justify-content:center\}/);
  assert.match(css, /\.jbb-promo-card--end\{justify-content:flex-end\}/);
  assert.match(css, /\.jbb-promo-card--end \.jbb-promo-card__content\{align-self:flex-start;align-items:flex-end;text-align:end\}/);
  assert.match(css, /@media\(max-width:767px\)[\s\S]*?\.jbb-testimonials\{grid-template-columns:1fr 1fr\}/);
  assert.match(css, /@media\(max-width:639px\)\{\.jbb-testimonials\{grid-template-columns:1fr\}\}/);
});

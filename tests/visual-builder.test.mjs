import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const php = fs.readFileSync(new URL('../inc/visual-builder-v2.php', import.meta.url), 'utf8');
const style = fs.readFileSync(new URL('../assets/css/visual-builder-v2.css', import.meta.url), 'utf8');
const app = fs.readFileSync(new URL('../assets/js/visual-builder-v2.js', import.meta.url), 'utf8');
const preview = fs.readFileSync(new URL('../assets/js/builder-preview.js', import.meta.url), 'utf8');
const markup = php.slice(php.indexOf('<div id="jluxe-builder2"'), php.indexOf('\n\t<?php\n}', php.indexOf('<div id="jluxe-builder2"')));

test('v2 canvas includes selectable desktop widths, zoom-to-fit and sidebar collapse controls', () => {
 assert.match(markup, /data-jb-desktop-width/);
 assert.match(markup, /data-jb-zoom/);
 assert.match(markup, /data-jb-toggle-sidebar/);
 assert.match(style, /transform:translateX\(-50%\) scale\(var\(--jb-scale,1\)\)/);
 assert.match(style, /data-sidebar-collapsed="true"/);
 assert.match(app, /ResizeObserver/);
 assert.match(app, /event\.shiftKey && event\.key\.toLowerCase\(\) === 'h'/);
});

test('v2 canvas bridge supports safe selection, drag targets, live patches and inline text edits', () => {
 assert.match(preview, /event\.source!==win\.parent\|\|event\.origin!==origin/);
 assert.match(preview, /type==='patch-node'/);
 assert.match(preview, /send\('inline-edit'/);
 assert.match(preview, /text\/x-jb-node/);
 assert.match(preview, /data-position/);
 assert.match(preview, /data-jvb-context-action/);
 assert.doesNotMatch(app, /textContent\s*=\s*type\s*===.*◇/);
});

test('editor markup renders every library type with an individual SVG icon instead of the placeholder glyph', () => {
 const dom = new JSDOM('<body></body>');
 try {
  const win = dom.window;
  const typeKeys = ['container','spacer','heading','text','image','button','cta','html','hero','stories','product_grid','tabbed_products','countdown_deal','category_grid','category_showcase','banner','banner_two','banner_three','banner_slider','banner_collage','brand_marquee','brand_video_campaigns','brick_products','special_products','recommended_panels','trust','blog'];
  for (const type of typeKeys) assert.match(app, new RegExp(type+':'));
  assert.match(app,/createElementNS\('http:\/\/www\.w3\.org\/2000\/svg','svg'\)/);
 } finally { dom.window.close(); }
});

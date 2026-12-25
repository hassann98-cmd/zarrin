import { readHomepageSource } from "./helpers/theme-source.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await Promise.resolve(readHomepageSource());

test("brand marquee uses uncropped medium/full assets and sizes logos without forcing a crop", () => {
  assert.match(source, /wp_get_attachment_image_src\( \(int\) \$item\['image_id'\], 'medium' \)/);
  assert.match(source, /wp_get_attachment_image_src\( \(int\) \$item\['image_id'\], 'full' \)/);
  const brandFunction = source.slice(source.indexOf('function jluxe_render_homepage_brand_marquee'), source.indexOf('function jluxe_banner_position_classes'));
  assert.doesNotMatch(brandFunction, /jluxe_get_responsive_attachment_image/);
  assert.doesNotMatch(brandFunction, /jluxe_responsive_image_attributes|srcset=/);
  assert.match(source, /\.jluxe-brand-strip-logo img\{[^}]*width:auto!important;height:auto!important;max-width:100%!important;max-height:34px!important;object-fit:contain!important/s);
  assert.doesNotMatch(source, /\.jluxe-brand-strip-logo img\{[^}]*min-width:56px/s);
  assert.match(source, /\.jluxe-brand-strip-logo\{width:88px;height:34px\}/);
  assert.doesNotMatch(source, /\.jluxe-brand-strip-logo img\{[^}]*height:30px!important/);
  assert.match(source, /transition:opacity \.24s ease,filter \.24s ease/);
  assert.doesNotMatch(source, /\.jluxe-brand-strip-link:hover img[^}]*transform:\s*scale/);
});

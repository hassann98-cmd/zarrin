import { readHomepageSource } from "./helpers/theme-source.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await Promise.resolve(readHomepageSource());
const routeHomeCss = await readFile(new URL("../src/styles/route-home.css", import.meta.url), "utf8");
const brandFunction = source.slice(source.indexOf('function jluxe_render_homepage_brand_marquee'), source.indexOf('function jluxe_banner_position_classes'));

test("brand marquee balances logo weight from attachment or SVG geometry", () => {
  assert.match(brandFunction, /jluxe_get_responsive_attachment_image\( \$image_id, 'jluxe-uncropped-200'/);
  assert.match(brandFunction, /\$ratio = \$width > 0 && \$height > 0 \? \$width \/ \$height : 2\.4/);
  assert.match(brandFunction, /get_attached_file\( \$image_id \)/);
  assert.match(brandFunction, /viewBox\\s\*=|viewBox\s\*=/i);
  assert.ok(brandFunction.includes("width\\s*="));
  assert.ok(brandFunction.includes("height\\s*="));
  assert.match(brandFunction, /\$ratio <= 1\.25 \? 'is-square'/);
  assert.match(brandFunction, /\$ratio < 1\.9 \? 'is-medium' : 'is-wide'/);
  assert.match(brandFunction, /jluxe-brand-strip-logo <\?php echo esc_attr\( \$logo\['shape'\] \);/);
});

test("marquee renders equal full-width halves, grows each loop set to 1600px, and labels clones safely", () => {
  assert.match(brandFunction, /ceil\( 1600 \/ \( count\( \$group_items \) \* 148 \) \)/);
  assert.equal((brandFunction.match(/\$half < 2/g) || []).length, 1);
  assert.match(brandFunction, /aria-hidden=\"true\"/);
  assert.match(brandFunction, /tabindex=\"-1\"/);
  assert.match(brandFunction, /alt=\"<\?php echo \$is_duplicate \? '' : esc_attr\( \$logo\['alt'\] \);/);
  assert.match(brandFunction, /\$logo_title \?: \( \$media_alt \?: \( \$brand_slug \?: 'برند منتخب' \) \)/);
  assert.match(brandFunction, /\$brand_slug = basename\( untrailingslashit\( rawurldecode\( \$brand_path \) \) \)/);
});

test("brand strip is centered, uses aspect-size classes, and becomes static under lite/reduced motion", () => {
  assert.match(routeHomeCss, /body\.home \.jluxe-brand-strip,[\s\S]*?body\.front-page \.jluxe-brand-strip \{\s*padding-block: 0 !important;/);
  assert.match(routeHomeCss, /height: 76px;[\s\S]*?min-height: 76px;[\s\S]*?align-items: center;[\s\S]*?gap: 18px;[\s\S]*?padding: 0 20px;/);
  assert.match(routeHomeCss, /width: 148px;[\s\S]*?min-width: 148px;[\s\S]*?flex: 0 0 148px;/);
  assert.match(routeHomeCss, /width: 118px;[\s\S]*?height: 48px;[\s\S]*?align-items: center;[\s\S]*?justify-content: center;/);
  assert.match(routeHomeCss, /width: 100% !important;[\s\S]*?height: 100% !important;[\s\S]*?object-fit: contain !important;[\s\S]*?object-position: center center !important;/);
  assert.match(routeHomeCss, /is-square img \{[\s\S]*?max-width: 58px !important;[\s\S]*?max-height: 46px !important;/);
  assert.match(routeHomeCss, /is-medium img \{[\s\S]*?max-width: 96px !important;[\s\S]*?max-height: 36px !important;/);
  assert.match(routeHomeCss, /is-wide img \{[\s\S]*?max-width: 114px !important;[\s\S]*?max-height: 28px !important;/);
  assert.match(routeHomeCss, /height: 62px;[\s\S]*?min-height: 62px;[\s\S]*?gap: 10px;[\s\S]*?padding: 0;/);
  assert.match(routeHomeCss, /width: 114px;[\s\S]*?min-width: 114px;[\s\S]*?flex-basis: 114px;/);
  assert.match(routeHomeCss, /\.jluxe-brand-strip-viewport\s*\{[^}]*justify-content: flex-start;/);
  assert.match(routeHomeCss, /@media \(prefers-reduced-motion: reduce\) \{\s*\.jluxe-brand-strip-viewport \{ justify-content: center; \}/);
  assert.match(routeHomeCss, /html\.jluxe-lite \.jluxe-brand-strip-viewport \{ justify-content: center; \}/);
  assert.match(routeHomeCss, /width: calc\(100% - 24px\);[\s\S]*?padding-inline: 10px;/);
  assert.doesNotMatch(routeHomeCss, /\.jluxe-brand-strip-viewport,\s*\.jluxe-brand-marquee-track/);
  assert.match(routeHomeCss, /\.jluxe-home-product-card--carousel\s*\{[^}]*width: clamp\(220px, 24vw, 246px\)/);
  assert.match(routeHomeCss, /\.jluxe-home-product-card--carousel\s*\{[^}]*width: clamp\(246px, 24vw, 300px\)/);
  assert.match(routeHomeCss, /\.jluxe-bestseller-image-box\s*\{[^}]*width: 54px;[^}]*height: 54px/);
  assert.match(routeHomeCss, /\.jluxe-bestseller-image-box\s*\{[^}]*width: 65px;[^}]*height: 65px/);
  assert.match(routeHomeCss, /html\.jluxe-lite \.jluxe-brand-marquee-track \{[\s\S]*?width: 100%;[\s\S]*?justify-content: center;[\s\S]*?flex-wrap: nowrap;/);
  assert.match(routeHomeCss, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.jluxe-brand-marquee-half--second \{ display: none; \}/);
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const homeCss = await read("src/styles/route-home.css");
const storefrontCss = await read("src/styles/storefront.css");
const productsPhp = await read("inc/homepage/sections-products.php");
const productTemplate = await read("woocommerce/content-product.php");
const mediaPhp = await read("inc/homepage/sections-media.php");
const manifest = JSON.parse(await read("assets/compiled/manifest.json"));
const mainCss = await read(`assets/compiled/${manifest["src/main.js"].css[0]}`);
const routeHomeCompiled = await read(`assets/compiled/${manifest["src/styles/route-home.css"].file}`);

test("PHP-rendered product utilities have authored responsive CSS and compiled runtime fallbacks", () => {
  assert.match(productTemplate, /class="jluxe-product-card-image-inset/);
  assert.match(storefrontCss, /\.jluxe-product-card-image-inset\s*\{[^}]*inset:\s*8px !important/);
  assert.match(storefrontCss, /@media \(min-width: 640px\)\s*\{\s*\.jluxe-product-card-image-inset \{ inset: 12px !important/);
  assert.match(storefrontCss, /@media \(min-width: 768px\)\s*\{\s*\.jluxe-product-card-image-inset \{ inset: 16px !important/);
  assert.match(productsPhp, /jluxe-home-product-card--carousel/);
  assert.match(productsPhp, /jluxe-bestseller-row/);
  assert.match(productsPhp, /jluxe-bestseller-image-box/);
  assert.match(homeCss, /\.jluxe-home-product-card--carousel\s*\{[^}]*width: clamp\(220px, 24vw, 246px\)/);
  assert.match(homeCss, /\.jluxe-home-product-card--carousel\s*\{[^}]*width: clamp\(246px, 24vw, 300px\)/);
  assert.match(homeCss, /\.jluxe-bestseller-image-box\s*\{[^}]*width: 54px;[^}]*height: 54px/);
  assert.match(homeCss, /\.jluxe-bestseller-image-box\s*\{[^}]*width: 65px;[^}]*height: 65px/);
  assert.match(mainCss, /\.jluxe-product-card-image-inset\{[^}]*inset:8px!important/);
  assert.match(mainCss, /\.jluxe-product-card-image-inset\{inset:12px!important/);
  assert.match(mainCss, /\.jluxe-product-card-image-inset\{inset:16px!important/);
  for (const selector of ["jluxe-home-product-card--carousel", "jluxe-bestseller-image-box"]) {
    assert.ok(routeHomeCompiled.includes(`.${selector}`), `${selector} is present in compiled route CSS`);
  }
  assert.match(routeHomeCompiled, /width:clamp\(220px,24vw,246px\)/);
  assert.match(routeHomeCompiled, /width:clamp\(246px,24vw,300px\)/);
  assert.match(routeHomeCompiled, /\.jluxe-bestseller-image-box\{[^}]*width:54px;height:54px/);
  assert.match(routeHomeCompiled, /\.jluxe-bestseller-image-box\{[^}]*width:65px;height:65px/);
  assert.match(routeHomeCompiled, /\.jluxe-brand-strip-viewport\{[^}]*justify-content:flex-start/);
});

test("hero images cover ratio-matched frames without mobile max-height and retain optional zoom", () => {
  const start = mediaPhp.indexOf("function jluxe_hero_css");
  const end = mediaPhp.indexOf("function jluxe_render_homepage_hero", start);
  const css = mediaPhp.slice(start, end);
  const mobileCardStart = css.indexOf(".jluxe-hero__card{position:");
  const mobileCardEnd = css.indexOf("}", mobileCardStart);
  const mobileCard = mobileCardStart >= 0 && mobileCardEnd > mobileCardStart ? css.slice(mobileCardStart, mobileCardEnd) : "";
  assert.match(mobileCard, /aspect-ratio:var\(--jh-ratio-m,16\/5\)/);
  assert.doesNotMatch(mobileCard, /max-height:/);
  assert.match(css, /\.jluxe-hero__img\{object-fit:cover;-webkit-user-drag:none\}/);
  assert.match(css, /@media \(max-width:767px\)[^']*\.jluxe-hero__img\{object-fit:cover\}/);
  assert.match(css, /data-zoom="1"[^']*transform:scale\(1\.045\)/);
});

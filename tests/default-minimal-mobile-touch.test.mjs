import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

const [homepage, woocommerce, cardTemplate, storefront, productCss, homeCss, cartCss, mainStylesheet, classic, reference] = await Promise.all([
  read("assets/js/homepage.js"),
  read("assets/js/woocommerce.js"),
  read("woocommerce/content-product.php"),
  read("src/styles/storefront.css"),
  read("src/styles/route-product.css"),
  read("src/styles/route-home.css"),
  read("src/styles/route-cart-checkout.css"),
  read("style.css"),
  read("woocommerce/content-single-product-classic.php"),
  read("woocommerce/content-single-product-reference.php"),
]);

test("1.8.40 autoscroll pauses immediately on touch and delays resume until after click dispatch", () => {
  const start = homepage.indexOf("function initAutoScroll()");
  const end = homepage.indexOf("function initCarouselPeekHint()", start);
  const source = homepage.slice(start, end);
  assert.match(source, /addEventListener\("touchstart", function \(\) \{\s*rewinding = false;\s*pause\(\);\s*window\.clearTimeout\(resumeTimer\);/);
  assert.match(source, /function scheduleTouchResume\(\) \{\s*window\.clearTimeout\(resumeTimer\);\s*resumeTimer = window\.setTimeout\(resume, 3000\);/);
  assert.match(source, /addEventListener\("touchend", scheduleTouchResume/);
  assert.match(source, /addEventListener\("touchcancel", scheduleTouchResume/);
  assert.doesNotMatch(source, /addEventListener\("touchend",\s*resume/);
});

test("1.8.40 mouse drag is disabled on touch devices and carousel peek cancels on the first interaction", () => {
  const dragStart = homepage.indexOf("function initDragScroll()");
  assert.match(homepage.slice(dragStart, dragStart + 180), /matchMedia\("\(hover: hover\) and \(pointer: fine\)"\)\.matches\) return/);
  const peekStart = homepage.indexOf("function initCarouselPeekHint()");
  const peekEnd = homepage.indexOf("function initMobileCategorySwipeHint()", peekStart);
  const peek = homepage.slice(peekStart, peekEnd);
  assert.match(peek, /\["pointerdown", "touchstart", "wheel"\]\.forEach\(function \(eventName\)/);
  assert.match(peek, /scroller\.addEventListener\(eventName, cancelHint, \{ passive: true \}\)/);
  assert.match(peek, /scroller\.removeEventListener\(eventName, cancelHint\)/);
  assert.match(peek, /window\.clearTimeout\(timer\)/);
  assert.match(peek, /window\.cancelAnimationFrame\(frame\)/);
  assert.match(peek, /scroller\.style\.scrollBehavior = originalScrollBehavior/);
});

test("mobile product cards have no hover thumbnail trap or long-press activation", async () => {
  assert.doesNotMatch(cardTemplate, /group-hover:(?:opacity-100|pointer-events-auto)|group-data-\[thumbs-active\]/);
  const thumbStart = woocommerce.indexOf("function canHover(event)");
  assert.ok(thumbStart > 0);
  const thumbBlock = woocommerce.slice(woocommerce.lastIndexOf("(function ()", thumbStart), woocommerce.indexOf("})();", thumbStart));
  assert.match(cardTemplate, /data-jluxe-card-thumbs-data=/);
  assert.doesNotMatch(cardTemplate, /<img[^>]+data-srcset=/);
  assert.match(thumbBlock, /matchMedia\("\(hover: hover\) and \(pointer: fine\)"\)/);
  assert.match(thumbBlock, /JSON\.parse\(raw\)/);
  assert.match(thumbBlock, /card\.setAttribute\("data-thumbs-active", ""\)/);
  assert.doesNotMatch(thumbBlock, /touchstart|450/);
  assert.match(storefront, /@media\s*\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)[\s\S]*?\[data-jluxe-card-thumbs\][\s\S]*?opacity:\s*1/);
  assert.match(storefront, /@media\(hover:none\),\(pointer:coarse\)\{\.jluxe-product-card \[data-jluxe-card-thumbs\]\{display:none!important;pointer-events:none!important\}\}/);
  const manifest = JSON.parse(await read("assets/compiled/manifest.json"));
  const mainCssRef = manifest["src/main.js"].css.find((name) => name.startsWith("assets/main-"));
  const [mainCss, compiledWoo] = await Promise.all([
    read(`assets/compiled/${mainCssRef}`),
    read("assets/compiled/woocommerce.min.js"),
  ]);
  assert.match(mainCss, /@media\s*\(hover:none\),\(pointer:coarse\)[\s\S]*?data-jluxe-card-thumbs[\s\S]*?display:none!important/);
  assert.doesNotMatch(compiledWoo, /setAttribute\(["']data-thumbs-active/);
});

test("default product controls and selected states use neutral borders without gallery shadows", () => {
  assert.match(productCss, /cp3-pill\.is-active[\s\S]{0,500}border: 2px solid hsl\(var\(--foreground\)\) !important/);
  assert.match(productCss, /cp3-tarrow[\s\S]{0,500}box-shadow: none !important/);
  assert.match(productCss, /reference-mobile-gallery-button[\s\S]{0,500}box-shadow: none !important/);
  assert.match(productCss, /body\.single-product:not\(\.jluxe-design-neumorphism\) \.jluxe-cp3 \.cp3-card\s*\{\s*border: 0 !important;[\s\S]*?background: hsl\(var\(--surface\)\) !important;[\s\S]*?box-shadow: none !important;/);
  assert.match(productCss, /body\.single-product:not\(\.jluxe-design-neumorphism\) \.jluxe-cp3 \.cp3-panelcard[\s\S]*?border: 0 !important;[\s\S]*?background: hsl\(var\(--muted\) \/ \.45\) !important;/);
  assert.match(productCss, /jluxe-sticky-cta-mode-toggle[\s\S]*?border: 1px solid hsl\(var\(--border\)\) !important/);
  assert.doesNotMatch(classic, /Minimal current\/default product skin/);
  assert.doesNotMatch(reference, /Minimal current\/default product skin/);
});

test("home and checkout retain the colorful sale band and borderless neutral product cards", () => {
  assert.match(homeCss, /jluxe-home-section-view-all:hover[\s\S]*?background: hsl\(var\(--foreground\)\)[\s\S]*?box-shadow: none/);
  assert.match(homeCss, /body:not\(\.jluxe-design-neumorphism\) \.jluxe-home-special-band \{[\s\S]*?border: 1\.5px solid hsl\(var\(--primary\) \/ \.24\);[\s\S]*?background: linear-gradient\(135deg,hsl\(var\(--primary\) \/ \.14\)[\s\S]*?box-shadow: 0 12px 32px -12px hsl\(var\(--primary\) \/ \.18\)/);
  assert.match(homeCss, /body:not\(\.jluxe-design-neumorphism\) \.jluxe-home-special-band::before \{ display:block!important; content:""!important; \}/);
  assert.match(homeCss, /jluxe-home-special-band \.jluxe-product-card\{border:0;background:#fff;box-shadow:none\}/);
  assert.match(homeCss, /jluxe-home-scroll-arrow[\s\S]*?box-shadow: none/);
  assert.match(cartCss, /input\.payment_method:checked \+ label\.jluxe-payment-card[\s\S]*?border: 1\.5px solid hsl\(var\(--foreground\)\)[\s\S]*?box-shadow: none/);
  assert.match(cartCss, /input\.shipping_method:checked \+ \.jluxe-shipping-card[\s\S]*?border: 1\.5px solid hsl\(var\(--foreground\)\)/);
  assert.doesNotMatch(mainStylesheet, /\.woocommerce ul\.products li\.product:hover\s*\{\s*transform:translateY\(-3px\);box-shadow:0 14px/);
  assert.match(mainStylesheet, /body:not\(\.jluxe-design-neumorphism\) \.woocommerce ul\.products li\.product\.jluxe-product-card\s*\{[^}]*border:\s*0;[^}]*background:\s*hsl\(var\(--muted\) \/ \.48\);[^}]*box-shadow:\s*none;/);
});

test("compiled manifest contains every compiled asset and no orphan files", async () => {
  const manifest = JSON.parse(await read("assets/compiled/manifest.json"));
  const referenced = new Set();
  const walk = (value) => {
    if (typeof value === "string" && value.startsWith("assets/")) referenced.add(value.slice("assets/".length));
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(manifest);
  const files = await readdir(new URL("assets/compiled/assets/", root));
  assert.deepEqual(files.filter((file) => !referenced.has(file)), []);
});

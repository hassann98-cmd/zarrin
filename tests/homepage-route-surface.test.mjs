import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const hasHistoricalBaselines = ["v1.8.177", "f9bc899"].every((ref) => { try { execFileSync("git", ["cat-file", "-e", `${ref}^{commit}`], { stdio: "ignore" }); return true; } catch { return false; } });

test("R403 homepage CSS is a standalone route entry and only enqueued for home", () => {
  const vite = read("vite.config.js");
  const php = read("functions.php");
  const main = read("src/main.js");
  const checker = read("scripts/check-assets.mjs");
  assert.match(vite, /"route-home":\s*"src\/styles\/route-home\.css"/);
  assert.match(php, /'home'\s*=>\s*array\( 'src\/styles\/route-home\.css', 'jluxe-route-home' \)/);
  assert.ok(php.includes("$route_styles[ $context ][0]"));
  assert.match(main, /assetConfig\.context === "home"[\s\S]*import\("\.\/styles\/route-home\.css"\)/);
  assert.match(checker, /"src\/styles\/route-home\.css"/);
  assert.doesNotMatch(read("src/styles/storefront.css"), /jluxe-home-section-heading/);
});

test("R403 homepage surfaces use constrained tone tokens and the route stylesheet", () => {
  const css = read("src/styles/route-home.css");
  const sanitize = read("inc/theme-settings-sanitize.php");
  const editor = read("inc/homepage/admin-editor.php");
  const renderer = read("inc/theme-settings-homepage.php");
  assert.ok(sanitize.includes("$raw['surface_tone'] ?? '', array( 'transparent', 'soft', 'card', 'tinted', 'glass' ), true"));
  assert.ok(sanitize.includes("? ( $raw['surface_tone'] ?? '' ) : 'transparent'"));
  assert.match(editor, /'surface_tone'.*'شفاف'.*'ملایم'.*'کارت برجسته'.*'رنگی لطیف'/);
  assert.match(renderer, /data-surface-tone=/);
  for (const tone of ["transparent", "soft", "card", "tinted"]) assert.ok(css.includes(`data-surface-tone="${tone}"`));
});

test("R403 adds three fixed luxury presets and keeps product action markup untouched", () => {
  const presets = read("inc/theme-settings-presets.php");
  for (const id of ["atelier_noir", "pearl_sage", "royal_sapphire"]) assert.ok(presets.includes(`'${id}' => array(`));
  const product = read("woocommerce/content-product.php");
  assert.match(product, /ajax_add_to_cart add_to_cart_button/);
  assert.match(product, /product_type_.*variable/);
  assert.match(read("src/styles/storefront.css"), /R405 product-card polish/);
});

test("R404 inverse section actions stay white-glass and readable over brand bands", () => {
  const products = read("inc/homepage/sections-products.php");
  const css = read("src/styles/route-home.css");
  assert.match(products, /\$inverse \? ' jluxe-home-section-view-all--inverse' : ''/);
  assert.match(products, /class="jluxe-home-section-view-all<\?php echo esc_attr\( \$inverse_class \); \?>/);
  const inverseRule = css.match(/\.jluxe-home-section-heading \.jluxe-home-section-view-all--inverse\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.match(inverseRule, /background:\s*rgb\(255 255 255 \/ .16\)/);
  assert.match(inverseRule, /color:\s*#fff/);
  assert.doesNotMatch(inverseRule, /background:\s*hsl\(var\(--surface\)\)/);
  assert.match(css, /\.jluxe-home-section-heading \.jluxe-home-section-view-all--inverse:hover[\s\S]*background:\s*rgb\(255 255 255 \/ .26\)/);
});

test("R404 renders the supported soft surface wrapper without requiring design_enabled", () => {
  const homepage = read("inc/theme-settings-homepage.php");
  const sanitize = read("inc/theme-settings-sanitize.php");
  const css = read("src/styles/route-home.css");
  assert.match(homepage, /if \( empty\( \$safe\['design_enabled'\] \) \)[\s\S]*'transparent' === \$d\['surface_tone'\][\s\S]*jluxe-home-tone-wrapper/);
  assert.match(sanitize, /foreach \( array\( 'background', 'text_color', 'heading_color'[\s\S]*\$active = true/);
  assert.match(sanitize, /'design_enabled' => \$active/);
  assert.match(homepage, /class="jluxe-designed-section jluxe-home-tone-wrapper' \. \$delegated_shadow_class/);
  assert.match(homepage, /data-surface-tone="' \. esc_attr\( \$d\['surface_tone'\] \)/);
  assert.match(css, /\.jluxe-designed-section\[data-surface-tone="soft"\][\s\S]*background:\s*color-mix\(in srgb, hsl\(var\(--background\)\) 93%, hsl\(var\(--foreground\)\) 7%\)/);
});

test("R404 scopes generic order-pay method frames away from custom payment cards", () => {
  const css = read("src/styles/route-cart-checkout.css");
  assert.match(css, /body\.woocommerce-order-pay #payment ul\.payment_methods > li:not\(\.jluxe-payment-method-item\)\s*\{/);
  assert.match(css, /body\.woocommerce-order-pay #payment ul\.payment_methods > li:not\(\.jluxe-payment-method-item\) > label\s*\{/);
});

test("R404 real homepage renderers and product cards expose the requested presentation hooks", () => {
  const product = read("woocommerce/content-product.php");
  const sections = read("inc/homepage/sections-products.php");
  const catalog = read("inc/homepage/sections-catalog.php");
  const button = read("src/components/button.js");
  const manifest = JSON.parse(read("assets/compiled/manifest.json"));
  const mainCss = read(`assets/compiled/${manifest["src/main.js"].css[0]}`);
  const shellEntry = Object.values(manifest).find((entry) => entry.name === "shared-shell-ui");
  const shellJs = read(`assets/compiled/${shellEntry.file}`);
  assert.match(product, /wc_product_class\( 'jluxe-product-card group relative flex flex-col/);
  assert.match(product, /border border-border bg-surface transition-\[transform,color,background-color,border-color\] duration-300/);
  assert.doesNotMatch(product, /transition-colors transition-transform/);
  assert.match(button, /transition-\[transform,color,background-color,border-color\] duration-150/);
  assert.ok(mainCss.includes(".transition-\\[transform\\,color\\,background-color\\,border-color\\]{transition-property:transform,color,background-color,border-color"));
  assert.ok(shellJs.includes("transition-[transform,color,background-color,border-color]"));
  assert.doesNotMatch(shellJs, /transition-colors transition-transform/);
  assert.doesNotMatch(product, /border border-border bg-surface transition-all/);
  assert.doesNotMatch(product, /bg-gradient-to-b from-surface to-muted\/40/);
  assert.match(sections, /class="jluxe-home-special-band"/);
  assert.match(catalog, /class="jluxe-home-trust-card/);
});

test("R405 keeps homepage reveal off the hero and initially visible sections", async () => {
  const { JSDOM } = await import("jsdom");
  const script = read("assets/js/homepage.js");
  const createPage = ({ reduced = false, lite = false } = {}) => {
    const dom = new JSDOM(`<!doctype html><html class="${lite ? "jluxe-lite" : ""}"><body>
      <section id="first" class="jluxe-home-section"></section>
      <section id="hero" class="jluxe-home-section"><div class="jluxe-hero"></div></section>
      <section id="visible" class="jluxe-home-section"></section>
      <section id="below" class="jluxe-home-section"></section>
      <section id="hero-child" class="jluxe-home-section"><div class="jluxe-hero"></div></section>
      <section id="last" class="jluxe-home-section"></section>
    </body></html>`, { runScripts: "outside-only" });
    Object.defineProperty(dom.window, "innerHeight", { value: 800, configurable: true });
    dom.window.matchMedia = (query) => ({ matches: reduced && query.includes("prefers-reduced-motion"), media: query });
    const positions = { first: [0, 360], hero: [360, 760], visible: [740, 920], below: [900, 1150], "hero-child": [1200, 1450], last: [1500, 1800] };
    const geometryOrder = [];
    Object.entries(positions).forEach(([id, [top, bottom]]) => {
      const section = dom.window.document.getElementById(id);
      section.getBoundingClientRect = () => {
        geometryOrder.push(`read:${id}`);
        return { top, bottom, left: 0, right: 400, width: 400, height: bottom - top };
      };
      const add = section.classList.add.bind(section.classList);
      section.classList.add = (...tokens) => {
        if (tokens.includes("jluxe-home-reveal")) geometryOrder.push(`write:${id}`);
        return add(...tokens);
      };
    });
    const observers = [];
    dom.window.IntersectionObserver = class {
      constructor(callback, options) { this.callback = callback; this.options = options; this.targets = []; this.unobserved = []; observers.push(this); }
      observe(target) { this.targets.push(target); }
      unobserve(target) { this.unobserved.push(target); }
    };
    dom.window.eval(script);
    dom.window.document.dispatchEvent(new dom.window.Event("DOMContentLoaded"));
    return { dom, observers, geometryOrder };
  };

  const { dom, observers, geometryOrder } = createPage();
  const observedIds = observers[0].targets.map((el) => el.id);
  const lastGeometryRead = Math.max(...geometryOrder.map((entry, index) => entry.startsWith("read:") ? index : -1));
  const firstRevealWrite = geometryOrder.findIndex((entry) => entry.startsWith("write:"));
  assert.ok(firstRevealWrite > lastGeometryRead, "homepage reveal batches all geometry reads before applying reveal classes");
  assert.deepEqual(observedIds, ["below", "last"]);
  assert.equal(observers[0].options.threshold, 0.08);
  assert.ok(dom.window.document.getElementById("below").classList.contains("jluxe-home-reveal"));
  assert.ok(!dom.window.document.getElementById("hero").classList.contains("jluxe-home-reveal"));
  assert.ok(!dom.window.document.getElementById("hero-child").classList.contains("jluxe-home-reveal"));
  observers[0].callback([{ target: dom.window.document.getElementById("below"), isIntersecting: true }]);
  assert.ok(dom.window.document.getElementById("below").classList.contains("is-revealed"));
  assert.deepEqual(observers[0].unobserved.map((el) => el.id), ["below"]);
  dom.window.close();

  for (const options of [{ reduced: true }, { lite: true }]) {
    const disabled = createPage(options);
    assert.equal(disabled.observers.length, 0, `reveal observer disabled for ${JSON.stringify(options)}`);
    assert.ok(!disabled.dom.window.document.getElementById("below").classList.contains("jluxe-home-reveal"));
    disabled.dom.window.close();
  }
});

test("R405 homepage motion stays route-isolated and respects motion preferences", { skip: hasHistoricalBaselines ? false : "historical CSS baselines are absent from this checkout" }, () => {
  const css = read("src/styles/route-home.css");
  const js = read("assets/js/homepage.js");
  assert.match(read("inc/theme-settings-homepage.php"), /\.jluxe-home-section\{[^}]*margin-inline:auto/);
  assert.match(js, /IntersectionObserver[\s\S]*?threshold: 0\.08/);
  assert.match(js, /section\.matches\("\.jluxe-hero"\) \|\| section\.closest\("\.jluxe-hero"\) \|\| section\.querySelector\("\.jluxe-hero"\)/);
  assert.match(js, /prefers-reduced-motion: reduce[\s\S]*?jluxe-lite/);
  assert.match(js, /function initCarouselPeekHint\(\)\s*\{\s*if \(document\.documentElement\.classList\.contains\("jluxe-lite"\)\) return;\s*if \(window\.matchMedia[\s\S]*?prefers-reduced-motion: reduce/);
  assert.match(css, /\.jluxe-home-reveal\s*\{\s*opacity: 0; transform: translateY\(18px\);/);
  assert.match(css, /\.jluxe-home-reveal\.is-revealed\s*\{\s*opacity: 1; transform: translateY\(0\); transition: opacity \.52s[\s\S]*transform \.58s/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.jluxe-home-reveal \{ opacity: 1 !important/);
  assert.match(css, /html\.jluxe-lite \.jluxe-home-reveal \{ opacity: 1 !important/);
  const manifest = JSON.parse(read("assets/compiled/manifest.json"));
  const mainPath = manifest["src/main.js"].css.find((name) => name.startsWith("assets/main-"));
  const current = fs.readFileSync(new URL(`../assets/compiled/${mainPath}`, import.meta.url));
  assert.doesNotMatch(current.toString("utf8"), /jluxe-home-reveal|jluxe-story-ring|jluxe-home-special-band/);
  // Track growth from the prior published release; older cumulative CSS deltas predate this release.
  const baselineManifest = JSON.parse(execFileSync("git", ["show", "v1.8.177:assets/compiled/manifest.json"], { encoding: "utf8" }));
  const baselinePath = baselineManifest["src/main.js"].css.find((name) => name.startsWith("assets/main-"));
  const baseline = execFileSync("git", ["show", `v1.8.177:assets/compiled/${baselinePath}`]);
  assert.ok(current.length - baseline.length < 8 * 1024, `main CSS growth since v1.8.177 is ${current.length - baseline.length} bytes (must remain below 8 KB)`);
  // The dedicated mobile quick-add loading/success treatment is a requested, separately budgeted feature.
  const currentStorefront = Buffer.from(read("src/styles/storefront.css").split("/* Mobile quick-add feedback:")[0]);
  const baselineStorefront = execFileSync("git", ["show", "f9bc899:src/styles/storefront.css"]);
  assert.ok(currentStorefront.length - baselineStorefront.length < 2600, `shared storefront stylesheet growth is ${currentStorefront.length - baselineStorefront.length} bytes, including native sticky header, responsive search, WooCommerce frame and touch-hover overrides (must remain below 2.6 KB)`);
});

test("R406 clips panel accents and restores primary CTA states across Woo product loops", () => {
  const home = read("src/styles/route-home.css");
  const touch = home.match(/@media \(hover: none\)\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.match(home, /\.jluxe-home-panel\s*\{[^}]*overflow:\s*hidden/);
  assert.doesNotMatch(touch, /\.jluxe-home-section-view-all:hover\s*>\s*span/);

  const storefront = read("src/styles/storefront.css");
  assert.match(storefront, /\.jluxe-product-card-cta\.is-available\):is\(:hover, :focus-visible, :active, \.loading, \.added\)[\s\S]*?background-color: hsl\(var\(--foreground\)\)/);
  assert.match(storefront, /\.jluxe-product-card-cta\.is-available\.jluxe-btn-added[\s\S]*?background-color: #16803c/);
});


test("R421 visual-builder typography only overrides declared tokens, and container columns use grid alignment", () => {
  const css = read("src/styles/route-home.css");
  assert.match(css, /\.jluxe-designed-section\[style\*="--jvb-font-size"\] :is\(h1,h2,h3,h4,h5,h6\) \{ font-size: var\(--jvb-font-size\); \}/);
  assert.match(css, /\.jluxe-designed-section\[style\*="--jvb-font-weight"\] :is\(h1,h2,h3,h4,h5,h6\) \{ font-weight: var\(--jvb-font-weight\); \}/);
  assert.match(css, /\.jluxe-designed-section\[style\*="--jvb-line-height"\]/);
  assert.doesNotMatch(css, /\.jluxe-designed-section :is\(h1,h2,h3,h4,h5,h6\) \{ font-size: var\(--jvb-font-size, inherit\)/);
  assert.match(css, /\.jluxe-builder-container \{ min-height: var\(--jbc-min-height, 0\); justify-items: var\(--jbc-horizontal, stretch\); \}/);
  assert.match(css, /\.jluxe-builder-button--primary:hover \{ color:/);
});

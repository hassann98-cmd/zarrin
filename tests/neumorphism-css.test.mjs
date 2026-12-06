import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import postcss from "postcss";

const theme = readFileSync(new URL("../src/styles/neumorphism-refinements.css", import.meta.url), "utf8");
const routeProduct = readFileSync(new URL("../src/styles/route-product.css", import.meta.url), "utf8");
const sitewide = readFileSync(new URL("../src/styles/sitewide-design.css", import.meta.url), "utf8");
const homeProducts = readFileSync(new URL("../inc/homepage/sections-products.php", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../assets/compiled/manifest.json", import.meta.url), "utf8"));
const mainCssAsset = manifest["src/main.js"]?.css?.[0];
assert.ok(mainCssAsset, "the main stylesheet is present in the Vite manifest");
const mainCss = readFileSync(new URL(`../assets/compiled/${mainCssAsset}`, import.meta.url), "utf8");
const prefix = "body.jluxe-design-neumorphism";

const parse = (source) => postcss.parse(source);
const findRule = (root, selector) => {
  let result;
  root.walkRules((rule) => { if (rule.selectors.includes(selector)) result = rule; });
  return result;
};
const declaration = (rule, property) => rule?.nodes.find((node) => node.type === "decl" && node.prop === property);
const combinedRule = (root, selector) => {
  let result;
  root.walkRules((rule) => { if (rule.selectors.includes(selector)) result = rule; });
  return result;
};
const contrast = (foreground, background) => {
  const luminance = (color) => {
    const channels = color.match(/[\da-f]{2}/gi).map((channel) => parseInt(channel, 16) / 255);
    const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
};

test("blue-indigo palette is exact and the former forest-green palette is absent", () => {
  assert.match(theme, /--neu-bg:\s*#dde5e9\s*;/);
  assert.match(theme, /--neu-surface:\s*#f6f8fb\s*;/);
  assert.match(theme, /--neu-surface-gradient:\s*linear-gradient\(145deg, #ffffff 0%, #f0f4f8 100%\)\s*;/);
  assert.match(theme, /--neu-surface-soft:\s*#fafcfe\s*;/);
  assert.match(theme, /--neu-recessed:\s*#e6edf2\s*;/);
  assert.match(theme, /--neu-hairline:\s*rgba\(114, 130, 146, 0\.28\)\s*;/);
  assert.match(theme, /--neu-accent:\s*#2b49e8\s*;/);
  assert.match(theme, /--neu-accent-dark:\s*#2537d6\s*;/);
  assert.match(theme, /--neu-accent-gradient:\s*linear-gradient\(105deg, #166fd8 0%, #3b2dff 100%\)\s*;/);
  assert.match(theme, /--neu-accent-gradient-hover:\s*linear-gradient\(105deg, #135fc0 0%, #2d20e0 100%\)\s*;/);
  assert.match(theme, /--neu-accent-glow:\s*0 8px 18px rgba\(43, 73, 232, 0\.28\), -3px -3px 10px rgba\(255, 255, 255, 0\.85\)\s*;/);
  assert.doesNotMatch(theme, /#2f5e53|#21453d|47,\s*94,\s*83/i);
  assert.ok(contrast("#FFFFFF", "#166FD8") >= 4.5, "white text on the blue gradient stop meets WCAG AA");
  assert.ok(contrast("#FFFFFF", "#3B2DFF") >= 4.5, "white text on the indigo gradient stop meets WCAG AA");
  assert.ok(contrast("#2D333B", "#DDE5E9") >= 9.9);
  assert.ok(contrast("#4F5966", "#E6EDF2") >= 4.5);
});

test("desktop and 767px mobile shadow scales match the design tokens", () => {
  assert.match(theme, /--neu-raised-small:\s*5px 6px 14px rgba\(132, 149, 165, 0\.26\), -4px -4px 12px rgba\(255, 255, 255, 0\.90\)\s*;/);
  assert.match(theme, /--neu-raised:\s*10px 12px 26px rgba\(132, 149, 165, 0\.28\), -8px -8px 22px rgba\(255, 255, 255, 0\.92\)\s*;/);
  const root = parse(theme);
  const mobile = [];
  root.walkAtRules("media", (rule) => {
    if (rule.params.trim() === "(max-width: 767px)") mobile.push(rule);
  });
  assert.equal(mobile.length, 1, "one mobile breakpoint owns the smaller shadow scale");
  const overrides = new Map();
  mobile[0].walkDecls((decl) => overrides.set(decl.prop, decl.value));
  assert.equal(overrides.get("--neu-raised-small"), "3px 4px 9px rgba(132, 149, 165, 0.22), -3px -3px 8px rgba(255, 255, 255, 0.86)");
  assert.equal(overrides.get("--neu-raised"), "6px 7px 14px rgba(132, 149, 165, 0.24), -5px -5px 12px rgba(255, 255, 255, 0.88)");
  assert.equal(overrides.get("--neu-inset"), "inset 2px 2px 5px rgba(132, 149, 165, 0.22), inset -2px -2px 5px rgba(255, 255, 255, 0.88)");
});

test("theme CSS parses cleanly, stays opt-in, has no repeated selectors or unnecessary !important", () => {
  const root = parse(theme);
  const seen = new Set();
  root.walkRules((rule) => {
    for (const selector of rule.selectors) {
      assert.ok(selector.includes(prefix), `unscoped selector: ${selector}`);
      const context = [];
      for (let parent = rule.parent; parent && parent.type !== "root"; parent = parent.parent) {
        if (parent.type === "atrule") context.unshift(`${parent.name} ${parent.params}`);
      }
      const key = `${context.join(" / ")} :: ${selector}`;
      assert.ok(!seen.has(key), `duplicate selector in same context: ${selector}`);
      seen.add(key);
    }
  });
  const importantDecls = [];
  root.walkDecls((decl) => { if (decl.important) importantDecls.push(`${decl.prop}:${decl.value}`); });
  assert.deepEqual(importantDecls, ["backdrop-filter:none", "backdrop-filter:none"], "only the two backdrop resets use !important so the production minifier keeps standard and prefixed properties");
});

test("no global button shadow selector or shadow transitions remain in theme/main/product CSS", () => {
  assert.doesNotMatch(theme, /:is\(\s*button\s*,\s*\.button\s*,\s*\.wp-element-button\s*,\s*\[role=["']button["']\]\s*\)/);
  for (const [label, source] of [["neumorphism", theme], ["main stylesheet bundle", mainCss], ["main source stylesheet", sitewide], ["product route stylesheet", routeProduct]]) {
    const root = parse(source);
    root.walkDecls(/^transition(?:-[a-z]+)?$/i, (decl) => {
      const productCta = decl.parent.selector?.includes("[data-jluxe-mobile-bar-add]");
      if (label === "main stylesheet bundle" && productCta) return;
      assert.doesNotMatch(decl.value, /box-shadow/i, `${label} contains shadow transition: ${decl.value}`);
    });
  }
  assert.match(routeProduct, /body\.single-product \[data-jluxe-mobile-price-bar\] \[data-jluxe-mobile-bar-add\]\s*\{\s*transition:\s*transform \.18s ease, background-color \.18s ease;/);
});

test("requested active, inactive, unavailable and compact controls have distinct states", () => {
  const root = parse(theme);
  const unavailable = findRule(root, `${prefix} .jluxe-product-card-cta.is-unavailable`);
  assert.equal(declaration(unavailable, "background").value, "var(--neu-recessed)");
  assert.equal(declaration(unavailable, "color").value, "var(--neu-muted-ink)");
  assert.equal(declaration(unavailable, "border").value, "1px solid var(--neu-hairline)");
  assert.equal(declaration(unavailable, "box-shadow").value, "none");
  assert.equal(declaration(unavailable, "opacity").value, "0.78");
  assert.doesNotMatch(declaration(unavailable, "background").value, /gradient/i);
  assert.match(theme, /\.jluxe-mobile-nav-item\s*\{[^}]*border: 0[^}]*box-shadow: none/s);
  assert.match(theme, /\.jluxe-mobile-nav-item:is\(\[aria-current="page"\], \[data-jluxe-drawer-open="true"\]\)[^{]*\{[^}]*background: var\(--neu-accent-gradient\)[^}]*box-shadow: var\(--neu-accent-glow\)/s);
  assert.match(theme, /\.jluxe-filter-chip:is\(\.is-active, \[aria-pressed="true"\]\)[^{]*\{[^}]*background: var\(--neu-accent-gradient\)/s);
  assert.match(theme, /\.jluxe-checkout-addresses__action\s*\{[^}]*box-shadow: none/s);
});

test("checkout, category, stepper, slider, drawer and modal surfaces are covered", () => {
  const root = parse(theme);
  const orderReview = findRule(root, `${prefix}.woocommerce-checkout .jluxe-checkout-summary #order_review`);
  assert.ok(orderReview);
  for (const prop of ["background", "box-shadow", "border", "border-radius", "padding"]) {
    assert.equal(declaration(orderReview, prop).value, prop === "background" ? "transparent" : prop === "box-shadow" ? "none" : prop === "border" ? "0" : prop === "border-radius" ? "0" : "0");
  }
  assert.doesNotMatch(theme, /jluxe-order-review-panel/);
  assert.match(theme, /\.jluxe-checkout-addresses__form\s*\{[^}]*border-radius: 26px[^}]*background: var\(--neu-surface-gradient\)[^}]*box-shadow: var\(--neu-raised\)/s);
  assert.match(theme, /\.jluxe-cats-card\b/);
  assert.match(theme, /\.jluxe-cats-card__media/);
  assert.match(theme, /\.jluxe-cats-card__icon/);
  assert.match(theme, /\.jluxe-checkout-step\[data-jluxe-step-state="active"\]/);
  assert.match(theme, /\.jluxe-checkout-step\[data-jluxe-step-state="error"\]/);
  assert.doesNotMatch(theme, /data-jluxe-step-state="current"/);
  assert.match(theme, /\.jluxe-home-section :is\(\[data-jluxe-scroller\], \.jluxe-scroll-x\)\s*\{[^}]*padding-block: 14px 20px[^}]*padding-inline: 12px[^}]*margin-inline: -12px/s);
  for (const selector of ["#jluxe-cart-drawer-dialog", "#jluxe-category-drawer-dialog", ".jluxe-auth-card", ".jluxe-ai-window", ".jluxe-gift-wrap-card", ".jluxe-qty", ".jluxe-ty-hero", ".jluxe-filter-drawer", ".jluxe-variant-modal", ".jluxe-announcement-bar", ".jluxe-sticky-cta", ".select2-dropdown"]) {
    assert.ok(theme.includes(selector), `missing visual component ${selector}`);
  }
  assert.match(theme, /overscroll-behavior: contain; -webkit-overflow-scrolling: touch/);
  assert.match(theme, /backdrop-filter: none/);
  assert.match(homeProducts, /data-jluxe-scroller[^>]*class="[^"]*gap-4/);
});

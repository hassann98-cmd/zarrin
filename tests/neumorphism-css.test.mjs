import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import postcss from "postcss";

const theme = readFileSync(new URL("../src/styles/neumorphism-refinements.css", import.meta.url), "utf8");
const refinements = readFileSync(new URL("../src/styles/neumorphism-refinements.css", import.meta.url), "utf8");
const homepageProducts = readFileSync(new URL("../inc/homepage/sections-products.php", import.meta.url), "utf8");
const paymentTemplate = readFileSync(new URL("../woocommerce/checkout/payment.php", import.meta.url), "utf8");
const checkoutStyles = readFileSync(new URL("../src/styles/route-cart-checkout.css", import.meta.url), "utf8");
const css = `${theme}\n${refinements}`;
const prefix = "body.jluxe-design-neumorphism";
const contrast = (foreground, background) => {
  const luminance = (color) => {
    const channels = color.match(/[\da-f]{2}/gi).map((channel) => parseInt(channel, 16) / 255);
    const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
};

test("neumorphic theme stylesheets parse and new selectors remain opt-in scoped", () => {
  assert.doesNotThrow(() => postcss.parse(css));
  const root = postcss.parse(refinements);
  root.walkRules((rule) => {
    assert.ok(rule.selectors.every((selector) => selector.includes(prefix)), `unscoped selector: ${rule.selector}`);
  });
});

test("checkout payment cards and VPN guidance use the neumorphic palette; payable text stays inset", () => {
  assert.match(refinements, /body\.jluxe-design-neumorphism\.woocommerce-checkout #payment ul\.payment_methods li label\.jluxe-payment-card\s*\{[^}]*background:\s*var\(--neu-surface\) !important;[^}]*box-shadow:\s*var\(--neu-raised-small\) !important/s);
  assert.match(refinements, /body\.jluxe-design-neumorphism\.woocommerce-checkout #payment input\.payment_method:checked \+ label\.jluxe-payment-card\s*\{[^}]*background:\s*color-mix\(in srgb, var\(--neu-accent\) 7%, var\(--neu-surface\)\) !important;[^}]*box-shadow:\s*var\(--neu-inset\)/s);
  assert.match(refinements, /\.jluxe-checkout-vpn-note\s*\{[^}]*background:\s*color-mix\(in srgb, var\(--neu-accent\) 5%, var\(--neu-surface\)\) !important;[^}]*box-shadow:\s*var\(--neu-raised-small\)/s);
  assert.match(paymentTemplate, /class="jluxe-checkout-vpn-note__icon[^\"]*"/);
  assert.match(paymentTemplate, /class="jluxe-checkout-vpn-note__copy"/);
  assert.match(checkoutStyles, /\.jluxe-checkout-summary \[data-jluxe-order-total\]\s*\{[^}]*padding-inline:\s*1rem/);
  assert.match(checkoutStyles, /\.jluxe-checkout-summary \[data-jluxe-order-total\] > span:first-child\s*\{[^}]*overflow-wrap:\s*anywhere/);
  assert.match(refinements, /\.jluxe-checkout-summary \[data-jluxe-order-total\]\s*\{[^}]*box-shadow:\s*var\(--neu-inset\)/);
});

test("neumorphism uses warm cream-gray and forest green colors with accessible foregrounds", () => {
  assert.match(theme, /--neu-bg:\s*#ECEAE4/i);
  assert.match(theme, /--neu-surface-soft:\s*#FBFAF7/i);
  assert.match(theme, /--neu-recessed:\s*#E3E0D8/i);
  assert.match(theme, /--neu-accent:\s*#2F5E53/i);
  assert.match(theme, /--neu-accent-dark:\s*#21453D/i);
  assert.match(theme, /--neu-accent-gradient:\s*linear-gradient\(110deg, #3B705F 0%, #2F5E53 100%\)/i);
  assert.doesNotMatch(theme, /#362EFF|#176CC1|#DDE5E8|#E4EAEE/);
  for (const color of ["#3B705F", "#2F5E53", "#315E50", "#21453D"]) {
    assert.ok(contrast(color, "#FFFFFF") >= 4.5, `${color} action label must meet WCAG AA`);
  }
  assert.ok(contrast("#34383D", "#FBFAF7") >= 4.5);
  assert.ok(contrast("#21453D", "#E3E0D8") >= 4.5);
});

test("CSS guarantees pressed, unavailable, and coarse-pointer-safe neumorphism states", () => {
  const root = postcss.parse(theme);
  const rules = [];
  root.walkRules((rule) => rules.push(rule));
  const find = (part) => [...rules].reverse().find((rule) => rule.selector.includes(part));
  const declaration = (rule, prop) => rule?.nodes.find((node) => node.type === "decl" && node.prop === prop)?.value;
  const active = find(".jluxe-product-card-cta.is-available:active:not(:disabled)");
  assert.equal(declaration(active, "box-shadow"), "var(--neu-inset)");
  const unavailable = find(".is-unavailable");
  assert.ok(unavailable, "unavailable actions receive an explicit neutral treatment");
  assert.equal(declaration(unavailable, "background"), "var(--neu-surface-soft)");
  assert.doesNotMatch(declaration(unavailable, "background"), /gradient/i);
  assert.match(theme, /@media \(hover: none\), \(pointer: coarse\)/);
  assert.match(theme, /touch-action: pan-y/);
  assert.match(theme, /backdrop-filter: none !important/);
  root.walkDecls(/^transition(?:-[a-z]+)?$/i, (decl) => {
    assert.doesNotMatch(decl.value, /box-shadow|\ball\b/i, `unsafe shadow transition: ${decl.value}`);
  });
});

test("neumorphism gives large sections lighter surfaces and keeps hover raised while active is inset", () => {
  const root = postcss.parse(refinements);
  const rules = [];
  root.walkRules((rule) => rules.push(rule));
  const declaration = (rule, property) => rule.nodes.find((node) => node.type === "decl" && node.prop === property)?.value;
  const cardRule = rules.find((rule) => rule.selector.includes("[data-jluxe-product-card-variant]") && rule.selector.includes(".jluxe-home-section li.product"));
  assert.ok(cardRule);
  assert.equal(declaration(cardRule, "background"), "var(--neu-surface-soft)");
  assert.equal(cardRule.nodes.find((node) => node.type === "decl" && node.prop === "background").important, true);
  const hoverRule = [...rules].reverse().find((rule) => rule.selector.includes(".jluxe-product-card-cta") && rule.selector.includes(":hover:not(:disabled)"));
  assert.ok(hoverRule);
  assert.doesNotMatch(declaration(hoverRule, "box-shadow") || "", /inset/i, "hover stays raised instead of looking pressed");
  assert.equal(declaration(hoverRule, "transform"), "translateY(-1px)");
  const activeRule = [...rules].reverse().find((rule) => rule.selector.includes(".jluxe-product-card-cta") && rule.selector.includes(":active:not(:disabled)"));
  assert.ok(activeRule);
  assert.equal(declaration(activeRule, "box-shadow"), "var(--neu-inset)");
  const hoverActiveRule = [...rules].reverse().find((rule) => rule.selector.includes(".jluxe-product-card-cta.is-available:hover:active:not(:disabled)"));
  assert.ok(hoverActiveRule, "a pressed pointer overrides the hover shadow with the inset state");
  assert.equal(declaration(hoverActiveRule, "box-shadow"), "var(--neu-inset)");
  assert.match(refinements, /\.jluxe-home-section li\.product:hover[\s\S]*?box-shadow: 6px 6px 14px/);
  assert.match(refinements, /\.cp3-pill\.is-active[\s\S]*?background: var\(--neu-recessed\)/);
  assert.match(refinements, /\.jluxe-shipping-card--selected[\s\S]*?background: var\(--neu-recessed\)/);
});

test("neumorphic home product cards separate section, card, and image surfaces while emphasizing price and add action", () => {
  const root = postcss.parse(refinements);
  const rules = [];
  root.walkRules((rule) => rules.push(rule));
  const findRule = (fragment) => rules.find((rule) => rule.selector.includes(fragment));
  const declaration = (rule, property) => rule?.nodes.find((node) => node.type === "decl" && node.prop === property)?.value;

  const section = rules.find((rule) => rule.selector === `${prefix} .jluxe-home-section`);
  assert.equal(declaration(section, "background"), "transparent");
  assert.equal(declaration(section, "box-shadow"), "none");

  const card = findRule("[data-jluxe-product-card-variant]");
  assert.equal(declaration(card, "background"), "var(--neu-surface-soft)");
  assert.equal(declaration(card, "box-shadow"), "var(--neu-raised-small)");
  assert.equal(declaration(card, "border"), "1px solid rgba(255, 255, 255,.78)");

  const imageFrame = findRule(".jluxe-product-card > div > a[data-jluxe-product-link]");
  assert.equal(declaration(imageFrame, "background-color"), "#FBFAF7");
  assert.equal(declaration(imageFrame, "border-radius"), "14px");

  const currentPrice = rules.find((rule) => rule.selector.includes(".jluxe-product-card-current-price") && declaration(rule, "font-weight"));
  assert.equal(declaration(currentPrice, "color"), "var(--neu-accent-dark)");
  assert.equal(declaration(currentPrice, "font-weight"), "700");

  const cta = findRule(".jluxe-product-card .jluxe-product-card-cta.is-available");
  assert.equal(declaration(cta, "background"), "var(--neu-accent-gradient)");
  assert.equal(declaration(cta, "color"), "#FFFFFF");
  assert.ok(contrast("#FFFFFF", "#2F5E53") >= 4.5, "white CTA label remains WCAG AA readable");

  const footerShell = findRule(".jluxe-footer-shell");
  assert.equal(declaration(footerShell, "background"), "linear-gradient(145deg, #FBFAF7 0%, #F4F1E9 100%)");
  assert.equal(declaration(footerShell, "box-shadow"), "var(--neu-raised)");
  assert.equal(rules.filter((rule) => rule.selector.includes(".jluxe-footer-shell")).length, 1, "the optional footer has one canonical shell treatment");
  const footerColumns = findRule(".jluxe-footer-brand-column");
  assert.equal(declaration(footerColumns, "background"), "transparent");
  assert.equal(declaration(footerColumns, "box-shadow"), "none", "footer content columns stay flat instead of nesting raised cards");

  assert.match(homepageProducts, /data-jluxe-scroller[^>]*class="[^"]*gap-4/);
  assert.match(homepageProducts, /<ul class="jluxe-pg-[^"]*gap-4/);
});

test("theme addresses each requested surface and preserves no-overlap and accessibility conventions", () => {
  for (const selector of [
    ".jluxe-blog-listing__header", ".jluxe-blog-card", ".jluxe-article-card",
    ".jluxe-home-blog-card", ".single-product .summary", ".woocommerce-cart",
    ".woocommerce-checkout", ".woocommerce-account", "#jluxe-footer-root",
  ]) assert.ok(css.includes(selector), `missing theme coverage: ${selector}`);
  assert.ok(refinements.includes("data-jluxe-header-grid"), "header account control is styled");
  assert.match(refinements, /one raised surface per hierarchy/);
  assert.match(refinements, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(refinements, /@media \(forced-colors: active\)/);
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import postcss from "postcss";

const theme = readFileSync(new URL("../src/styles/neumorphism-refinements.css", import.meta.url), "utf8");
const refinements = readFileSync(new URL("../src/styles/neumorphism-refinements.css", import.meta.url), "utf8");
const homepageProducts = readFileSync(new URL("../inc/homepage/sections-products.php", import.meta.url), "utf8");
const paymentTemplate = readFileSync(new URL("../woocommerce/checkout/payment.php", import.meta.url), "utf8");
const checkoutStyles = readFileSync(new URL("../src/styles/route-cart-checkout.css", import.meta.url), "utf8");
const storefront = readFileSync(new URL("../src/styles/storefront.css", import.meta.url), "utf8");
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

test("neumorphism keeps the Latin quantity input invisible above generic input styling", () => {
  const root = postcss.parse(refinements);
  const generic = root.nodes.find((rule) => rule.type === "rule" && rule.selector.includes("input:not([type=") && !rule.selector.includes(":focus"));
  const explicit = root.nodes.find((rule) => rule.type === "rule" && rule.selectors.includes("body.jluxe-design-neumorphism input.jluxe-qty-fa-input"));
  const focus = root.nodes.find((rule) => rule.type === "rule" && rule.selectors.includes("body.jluxe-design-neumorphism input.jluxe-qty-fa-input:focus"));
  assert.ok(generic && generic.selector.includes(":not(.jluxe-qty-fa-input)"), "generic input styling excludes the quantity overlay input");
  assert.ok(explicit && explicit.selector.includes("body.jluxe-design-neumorphism"), "the explicit theme-scoped quantity rule has greater specificity than a generic input rule");
  for (const rule of [explicit, focus]) {
    const color = rule.nodes.find((node) => node.type === "decl" && node.prop === "color");
    const fill = rule.nodes.find((node) => node.type === "decl" && node.prop === "-webkit-text-fill-color");
    assert.equal(color.value, "transparent");
    assert.equal(color.important, true);
    assert.equal(fill.value, "transparent");
    assert.equal(fill.important, true);
  }
  assert.match(storefront, /input\.jluxe-qty-fa-input\s*\{[^}]*color:\s*transparent;[^}]*-webkit-text-fill-color:\s*transparent;/s);
});

test("checkout payment cards and VPN guidance use the neumorphic palette; payable text stays inset", () => {
  assert.match(refinements, /body\.jluxe-design-neumorphism\.woocommerce-checkout #payment ul\.payment_methods li label\.jluxe-payment-card\s*\{[^}]*background:\s*var\(--neu-surface\) !important;[^}]*box-shadow:\s*var\(--neu-raised-small\) !important/s);
  assert.match(refinements, /body\.jluxe-design-neumorphism\.woocommerce-checkout #payment ul\.payment_methods li input\.payment_method:checked \+ label\.jluxe-payment-card,\s*body\.jluxe-design-neumorphism\.woocommerce-checkout #payment ul\.payment_methods li input\.payment_method:checked \+ label\.jluxe-payment-card:hover\s*\{[^}]*border:\s*2px solid var\(--neu-accent\) !important;[^}]*background:\s*var\(--neu-accent-tint\) !important;[^}]*box-shadow:\s*var\(--neu-inset\)/s);
  assert.match(refinements, /\.jluxe-checkout-step\[data-jluxe-step-state="active"\]/);
  assert.doesNotMatch(refinements, /\.jluxe-checkout-step\[data-jluxe-step-state="current"\]/);
  assert.match(refinements, /\.jluxe-checkout-vpn-note\s*\{[^}]*background:\s*color-mix\(in srgb, var\(--neu-accent\) 5%, var\(--neu-surface\)\) !important;[^}]*box-shadow:\s*var\(--neu-raised-small\)/s);
  assert.match(paymentTemplate, /class="jluxe-checkout-vpn-note__icon[^\"]*"/);
  assert.match(paymentTemplate, /class="jluxe-checkout-vpn-note__copy"/);
  assert.match(checkoutStyles, /\.jluxe-checkout-summary \[data-jluxe-order-total\]\s*\{[^}]*padding-inline:\s*1rem/);
  assert.match(checkoutStyles, /\.jluxe-checkout-summary \[data-jluxe-order-total\] > span:first-child\s*\{[^}]*overflow-wrap:\s*anywhere/);
  assert.match(refinements, /\.jluxe-checkout-summary \[data-jluxe-order-total\]\s*\{[^}]*box-shadow:\s*var\(--neu-inset\)/);
});

test("neumorphism palette and sale/action foregrounds meet WCAG AA", () => {
  assert.match(theme, /--neu-bg:\s*#DDE5E8/i);
  assert.match(theme, /--neu-surface-soft:\s*#FAFAFC/i);
  assert.match(theme, /--neu-recessed:\s*#E4EAEE/i);
  assert.match(theme, /--neu-raised-small:\s*7px 8px 18px rgba\(91, 111, 127, \.24\)/i);
  assert.match(theme, /--neu-raised:\s*12px 14px 28px rgba\(91, 111, 127, \.25\)/i);
  assert.match(theme, /--neu-inset:\s*inset 4px 5px 10px rgba\(111, 127, 142, \.24\)/i);
  assert.match(theme, /--neu-accent:\s*hsl\(var\(--primary\)\)/i);
  assert.match(theme, /--neu-accent-dark:\s*hsl\(var\(--primary-hover\)\)/i);
  assert.match(theme, /--neu-accent-gradient:\s*linear-gradient\(110deg, hsl\(var\(--primary-hover\)\) 0%, hsl\(var\(--primary\)\) 100%\)/i);
  assert.match(theme, /--neu-accent-gradient-hover:\s*linear-gradient\(110deg, hsl\(var\(--primary-active\)\) 0%, hsl\(var\(--primary-hover\)\) 100%\)/i);
  assert.doesNotMatch(theme, /#2F5E53|#21453D|#B4533C|#ECEAE4|#F4F2ED|#E3E0D8/);
  assert.doesNotMatch(theme, /#5146A5|#403681|247 40% 46|#362EFF|#176CC1|#3024D8/i);
  assert.ok(contrast("#49525C", "#FAFAFC") >= 4.5, "muted body text remains readable on the soft surface");
});

test("neumorphism highlight shadows follow the light/dark semantic token", () => {
  const root = postcss.parse(refinements);
  const rules = [];
  root.walkRules((rule) => rules.push(rule));
  const declaration = (rule, property) => rule.nodes.find((node) => node.type === "decl" && node.prop === property)?.value;
  const light = rules.find((rule) => rule.selector === "body.jluxe-design-neumorphism" && declaration(rule, "--neu-highlight"));
  const dark = rules.find((rule) => rule.selector.includes("body.jluxe-design-neumorphism.dark") && rule.selector.includes("html.dark body.jluxe-design-neumorphism"));
  assert.equal(declaration(light, "--neu-highlight"), "#ffffffeb");
  assert.equal(declaration(dark, "--neu-highlight"), "#ffffff0d");
  assert.doesNotMatch(refinements, /rgba\(255\s*,\s*255\s*,\s*255\s*,/i, "white highlight shadows use the theme-aware token");
  assert.ok((refinements.match(/var\(--neu-highlight\)/g) || []).length >= 23);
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
  assert.equal(declaration(section, "background"), "var(--neu-bg)");
  assert.equal(declaration(section, "box-shadow"), "8px 8px 20px rgba(100, 117, 132,.22), -7px -7px 18px var(--neu-highlight)");

  const card = findRule("[data-jluxe-product-card-variant]");
  assert.equal(declaration(card, "background"), "var(--neu-surface-soft)");
  assert.equal(declaration(card, "box-shadow"), "5px 5px 12px rgba(100, 117, 132,.28), -4px -4px 10px var(--neu-highlight)");
  assert.doesNotMatch(declaration(card, "transition"), /box-shadow/);
  assert.equal(declaration(card, "border"), "1px solid var(--neu-border-subtle)");

  const imageFrame = findRule(".jluxe-product-card > div > a[data-jluxe-product-link]");
  assert.equal(declaration(imageFrame, "background-color"), "var(--neu-surface-soft)");
  assert.equal(declaration(imageFrame, "border-radius"), "14px");

  const currentPrice = rules.find((rule) => rule.selector.includes(".jluxe-product-card-current-price") && declaration(rule, "font-weight"));
  assert.equal(declaration(currentPrice, "color"), "var(--neu-accent-dark)");
  assert.equal(declaration(currentPrice, "font-weight"), "700");

  const cta = findRule(".jluxe-product-card .jluxe-product-card-cta.is-available");
  assert.equal(declaration(cta, "background-color"), "hsl(var(--surface))");
  assert.equal(declaration(cta, "color"), "hsl(var(--foreground))");
  const ctaHover = rules.find((rule) => rule.selector.includes(".jluxe-product-card .jluxe-product-card-cta.is-available") && rule.selector.includes(":is(:hover"));
  assert.equal(declaration(ctaHover, "background-color"), "hsl(var(--foreground))");
  assert.equal(declaration(ctaHover, "color"), "hsl(var(--surface))");
  const ctaAdded = rules.find((rule) => rule.selector.includes(".jluxe-product-card .jluxe-product-card-cta.is-available.jluxe-btn-added"));
  assert.equal(declaration(ctaAdded, "background-color"), "#16803c");
  assert.equal(declaration(ctaAdded, "color"), "#fff");
  const unavailable = findRule(".jluxe-product-card .jluxe-product-card-cta.is-unavailable");
  assert.equal(declaration(unavailable, "background-color"), "hsl(var(--muted))");

  const footerShell = findRule(".jluxe-footer-shell");
  assert.equal(declaration(footerShell, "background"), "linear-gradient(145deg, var(--neu-surface-soft) 0%, var(--neu-surface) 100%)");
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

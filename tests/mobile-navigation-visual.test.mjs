import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [classicNav, floatingNav, storefrontCss, neumorphismCss] = await Promise.all([
  readFile(new URL("../src/islands/MobileNav.js", import.meta.url), "utf8"),
  readFile(new URL("../src/islands/FloatingMobileNav.js", import.meta.url), "utf8"),
  readFile(new URL("../src/styles/storefront.css", import.meta.url), "utf8"),
  readFile(new URL("../src/styles/neumorphism-refinements.css", import.meta.url), "utf8"),
]);

test("both mobile navigation variants use consistent icon sizing and stroke weight", () => {
  assert.match(classicNav, /strokeWidth: 1\.8/);
  assert.match(floatingNav, /strokeWidth: 1\.8/);
  assert.match(storefrontCss, /\.jluxe-mobile-nav-icon > svg\s*\{[^}]*width: 22px !important;[^}]*height: 22px !important;[^}]*stroke-width: 1\.8px;[^}]*stroke-linecap: round;[^}]*stroke-linejoin: round;/s);
});

test("neumorphism lightens its canvas and styles both mobile docks without affecting the default skin", () => {
  assert.match(neumorphismCss, /--neu-bg:\s*#dde5e9/);
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism \.jluxe-mobile-nav:not\(\.jluxe-mobile-nav--floating\)[\s\S]*?background:/);
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism \.jluxe-mobile-nav--floating[\s\S]*?background:/);
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism \.jluxe-mobile-nav-icon[\s\S]*?box-shadow:/);
  assert.match(neumorphismCss, /\.jluxe-mobile-nav-item:is\(\[aria-current="page"\], \[data-jluxe-drawer-open="true"\]\)[^{]*\{[^}]*background: var\(--neu-accent-gradient\)[^}]*box-shadow: var\(--neu-accent-glow\)/);
  assert.match(neumorphismCss, /:is\(a, button, input, select, textarea, summary\):focus-visible\s*\{[^}]*outline: 3px solid var\(--neu-accent\)/);
  assert.match(neumorphismCss, /prefers-reduced-motion: reduce[\s\S]*?\.jluxe-mobile-nav-item[\s\S]*?transition: none/);
});

test("order tracking uses the matching Lucide outline glyph in both mobile docks", () => {
  const navIcons = readFile(new URL("../src/components/nav-icons.js", import.meta.url), "utf8");
  return navIcons.then((source) => {
    assert.match(source, /"order-tracking": M/);
    assert.match(source, /preferFallback = false/);
    assert.match(source, /if \(!preferFallback && typeof glyph === "string" && glyph\)/);
    assert.match(classicNav, /preferFallback: item\.icon === "order-tracking"/);
    assert.match(floatingNav, /preferFallback: item\.icon === "order-tracking"/);
    assert.match(classicNav, /"data-jluxe-mobile-nav-icon-name": "order-tracking"/);
    assert.match(floatingNav, /"data-jluxe-mobile-nav-icon-name": "order-tracking"/);
    assert.match(neumorphismCss, /data-jluxe-mobile-nav-icon-name="order-tracking"\] > svg[\s\S]*?stroke: currentColor/);
    assert.match(neumorphismCss, /\.jluxe-mobile-nav-icon > svg[\s\S]*?stroke-width: 1\.8px/);
  });
});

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
  assert.match(neumorphismCss, /--neu-bg:\s*#DDE5E8/);
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism \.jluxe-mobile-nav:not\(\.jluxe-mobile-nav--floating\)[\s\S]*?background: var\(--neu-bg\) !important/);
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism \.jluxe-mobile-nav--floating[\s\S]*?background: var\(--neu-bg\) !important/);
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism \.jluxe-mobile-nav-icon[\s\S]*?box-shadow: var\(--neu-raised-small\) !important/);
});

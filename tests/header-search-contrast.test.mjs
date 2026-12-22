import { readStorefrontCss } from "./helpers/storefront-css.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const header = fs.readFileSync(new URL("../src/islands/Header.js", import.meta.url), "utf8");
const css = readStorefrontCss();

test("desktop and inline mobile search fields share a soft neutral surface", () => {
  assert.equal((header.match(/jluxe-header-search-field /g) || []).length, 2);
  assert.equal((header.match(/type: "search"/g) || []).length, 2);
  assert.match(css, /body input\.jluxe-header-search-field\s*\{[^}]*background-color:\s*hsl\(var\(--muted\)\)/s);
  assert.match(css, /body input\.jluxe-header-search-field:focus\s*\{[^}]*background-color:\s*hsl\(var\(--surface\)\)[^}]*border-color:\s*hsl\(var\(--primary\)\)[^}]*box-shadow:/s);
});

test("search fields transition gently and preserve a visible keyboard focus", () => {
  assert.match(css, /body input\.jluxe-header-search-field\s*\{[^}]*transition:\s*background-color \.16s ease, border-color \.16s ease, box-shadow \.16s ease/s);
  assert.match(css, /body input\.jluxe-header-search-field:focus\s*\{[^}]*box-shadow:\s*0 0 0 3px hsl\(var\(--primary\) \/ \.12\)/s);
});

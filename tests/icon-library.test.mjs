import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { N as navIcons } from "../src/components/nav-icons.js";

const catalog = JSON.parse(
  fs.readFileSync(new URL("../assets/icons/flaticon-uicons.json", import.meta.url), "utf8"),
);

test("R360 shared Flaticon catalog has normalized, colorable paths and attribution metadata", () => {
  assert.equal(catalog._meta.source, "@flaticon/flaticon-uicons");
  assert.equal(catalog._meta.version, "3.3.1");
  assert.equal(catalog._meta.viewBox, "0 0 24 24");
  assert.equal(Object.keys(catalog.icons).length, 67);
  assert.equal(catalog._meta.attribution, "Uicons by Flaticon");
  for (const [name, icon] of Object.entries(catalog.icons)) {
    assert.match(name, /^[a-z0-9-]+$/);
    assert.match(icon.source, /^fi-(?:rr|brands)-[a-z0-9-]+$/);
    assert.match(icon.d, /^[MmZzLlHhVvCcSsQqTtAaEe0-9,.+\-\s]+$/);
  }
  for (const name of ["bed", "mattress", "sofa", "brand-instagram", "brand-whatsapp"]) {
    assert.ok(catalog.icons[name], `${name} exists in the shared source`);
  }
});

test("licensed UIcons do not inject a public attribution block into the About page", () => {
  const about = fs.readFileSync(new URL("../page-about-us.php", import.meta.url), "utf8");
  assert.doesNotMatch(about, /jluxe_uicons_attribution|Uicons by Flaticon/);
  const navSource = fs.readFileSync(new URL("../src/components/nav-icons.js", import.meta.url), "utf8");
  assert.doesNotMatch(navSource, /flaticon-uicons\.json/);
});

test("About page CTA sanitizes and applies its configurable button color", () => {
  const about = fs.readFileSync(new URL("../page-about-us.php", import.meta.url), "utf8");
  assert.match(about, /sanitize_hex_color\( \(string\) \( \$jluxe_about_info\['cta_button_color'\] \?\? '' \) \)/);
  assert.match(about, /background-color:' \. esc_attr\( \$jluxe_about_cta_button_color \)/);
  assert.match(about, /class="inline-block rounded-full bg-surface[^\"]*text-foreground[^\"]*"<\?php echo \$jluxe_about_cta_button_style/);
});

test("R360 React icons use active SVG glyphs via currentColor and keep Lucide fallbacks", () => {
  const previousWindow = globalThis.window;
  globalThis.window = {
    JLuxeThemeSettings: {
      iconGlyphs: {
        bed: catalog.icons.bed.d,
        home: catalog.icons.home.d,
        "brand-whatsapp": catalog.icons["brand-whatsapp"].d,
      },
    },
  };

  try {
    const bedMarkup = renderToStaticMarkup(
      React.createElement(navIcons.bed, {
        className: "size-5 text-emerald-700",
        "aria-hidden": true,
      }),
    );
    assert.match(bedMarkup, /<svg[^>]*viewBox="0 0 24 24"/);
    assert.match(bedMarkup, /fill="currentColor"/);
    assert.match(bedMarkup, /stroke="none"/);
    assert.match(bedMarkup, /class="size-5 text-emerald-700"/);
    assert.match(bedMarkup, /<path[^>]*d="M/);

    const brandMarkup = renderToStaticMarkup(
      React.createElement(navIcons["brand-whatsapp"], { className: "size-4" }),
    );
    assert.match(brandMarkup, /fill="currentColor"/);
    assert.match(brandMarkup, /viewBox="0 0 24 24"/);

    delete globalThis.window.JLuxeThemeSettings.iconGlyphs.home;
    const fallbackMarkup = renderToStaticMarkup(
      React.createElement(navIcons.home, { className: "size-5" }),
    );
    assert.match(fallbackMarkup, /stroke="currentColor"/);
    assert.match(fallbackMarkup, /fill="none"/);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

test("the supplied order-tracking artwork is true vector SVG and renders through the configurable mobile icon library", () => {
  const svg = fs.readFileSync(new URL('../assets/icons/order-tracking.svg', import.meta.url), 'utf8');
  assert.match(svg, /viewBox="0 0 24 24"/);
  assert.match(svg, /fill="currentColor"/);
  assert.doesNotMatch(svg, /<image|data:|<script|https?:[^" ]+\.(?:png|jpg)/);
  const d = svg.match(/<path\s+d="([^"]+)"/)[1];
  const previous = globalThis.window;
  try {
    globalThis.window = { JLuxeThemeSettings: { iconGlyphs: { 'order-tracking': d } } };
    const html = renderToStaticMarkup(React.createElement(navIcons['order-tracking'], { 'aria-hidden': true }));
    assert.ok(html.includes(`d="${d}"`));
    assert.match(html, /fill="currentColor"/);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const css = readFileSync(new URL("../src/styles/variant-warm-sage-walnut.css", import.meta.url), "utf8");
const settings = readFileSync(new URL("../inc/theme-settings-render.php", import.meta.url), "utf8");
const sanitize = readFileSync(new URL("../inc/theme-settings-sanitize.php", import.meta.url), "utf8");
const theme = readFileSync(new URL("../inc/theme-settings.php", import.meta.url), "utf8");
const functions = readFileSync(new URL("../functions.php", import.meta.url), "utf8");
const vite = readFileSync(new URL("../vite.config.js", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");

function luminance(hex) {
  const channels = hex.match(/[0-9a-f]{2}/gi).map((value) => parseInt(value, 16) / 255);
  const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

test("Warm Sage & Walnut is a separate selectable, reversible whole-site design option", () => {
  assert.match(settings, /value="warm_sage_walnut"/);
  assert.match(settings, /مریم‌گلی و گردویی — پالت لوکس و گرم/);
  assert.match(sanitize, /'current', 'canva_home', 'neumorphism', 'warm_sage_walnut'/);
  assert.match(theme, /'warm_sage_walnut' === \$variant/);
  assert.match(functions, /jluxe_enqueue_manifest_stylesheet\( 'src\/styles\/variant-warm-sage-walnut\.css', 'jluxe-variant-warm-sage-walnut' \)/);
  assert.match(functions, /'warm_sage_walnut' === \( \$settings\['visual_design'\]\['variant'\]/);
  assert.match(vite, /"variant-warm-sage-walnut": "src\/styles\/variant-warm-sage-walnut\.css"/);
  assert.match(main, /assetConfig\.visualVariant === "warm_sage_walnut"/);
  assert.match(functions, /src\/styles\/variant-warm-sage-walnut\.css/);
});

test("Warm Sage & Walnut uses the exact requested palette and accessible semantic roles", () => {
  for (const [token, value] of Object.entries({
    deepGreen: "#315B4C",
    warmCream: "#E9E1D4",
    walnut: "#9A765B",
    matteGold: "#C6A46B",
    pearl: "#FAF8F3",
    sage: "#D7DDD2",
    charcoal: "#292D29",
    terracotta: "#B66A54",
  })) {
    assert.match(css, new RegExp(`--jluxe-wsw-${token.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:\\s*${value}`, "i"));
  }
  assert.ok(contrast("#315B4C", "#FFFFFF") >= 4.5, "white on the primary green meets WCAG AA");
  assert.ok(contrast("#292D29", "#FAF8F3") >= 10, "main copy on pearl is strongly legible");
  assert.ok(contrast("#292D29", "#E9E1D4") >= 4.5, "charcoal sale labels on warm cream meet WCAG AA");
  assert.match(css, /\.jluxe-product-card-sale-badge[\s\S]*?border:\s*1px solid var\(--jluxe-wsw-terracotta\);[\s\S]*?background:\s*var\(--jluxe-wsw-warm-cream\);[\s\S]*?color:\s*var\(--jluxe-wsw-charcoal\)/);
  assert.match(css, /--jluxe-rating-color:\s*var\(--jluxe-wsw-matte-gold\)/);
  assert.match(css, /--radius:\s*14px/);
  assert.match(css, /--jluxe-radius-lg:\s*18px/);
  assert.match(css, /--jluxe-radius-xl:\s*22px/);
  assert.match(css, /min-height:\s*50px/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(css, /backdrop-filter:\s*blur/i);
});

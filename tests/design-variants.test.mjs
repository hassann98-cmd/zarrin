import { readHomepageSource } from "./helpers/theme-source.mjs";
import { readStorefrontCss } from "./helpers/storefront-css.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const css = readFileSync(new URL("../src/styles/design-variants.css", import.meta.url), "utf8");
const settings = readFileSync(new URL("../inc/theme-settings-render.php", import.meta.url), "utf8");
const storefrontCss = readStorefrontCss();
const sitewideCss = readFileSync(new URL("../src/styles/sitewide-design.css", import.meta.url), "utf8");
const canvaCss = readFileSync(new URL("../src/styles/variant-canva-home.css", import.meta.url), "utf8");
const neumorphismCss = readFileSync(new URL("../src/styles/neumorphism-refinements.css", import.meta.url), "utf8");
const settingsPhp = readFileSync(new URL("../inc/theme-settings.php", import.meta.url), "utf8");
const themeFunctions = readFileSync(new URL("../functions.php", import.meta.url), "utf8");
const presetsPhp = readFileSync(new URL("../inc/theme-settings-presets.php", import.meta.url), "utf8");
const sanitizePhp = readFileSync(new URL("../inc/theme-settings-sanitize.php", import.meta.url), "utf8");
const adminPhp = readFileSync(new URL("../inc/theme-settings-admin.php", import.meta.url), "utf8");
const adminCss = readFileSync(new URL("../assets/css/theme-settings-admin.css", import.meta.url), "utf8");
const productManagerPhp = readFileSync(new URL("../inc/product-manager.php", import.meta.url), "utf8");
const mainJs = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const aboutPage = readFileSync(new URL("../page-about-us.php", import.meta.url), "utf8");

function luminance(hex) {
  const channels = hex.match(/[0-9a-f]{2}/gi).map((channel) => parseInt(channel, 16) / 255);
  const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(a, b) {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((left, right) => right - left);
  return (lighter + 0.05) / (darker + 0.05);
}

test("R354 the optional home-and-kitchen variant retains its original green/clay palette without changing the default", () => {
  assert.match(css, /--jluxe-home-primary:\s*#2F6B52/i);
  assert.match(css, /--jluxe-home-primary-hover:\s*#245C46/i);
  assert.match(css, /--jluxe-home-clay:\s*#C2410C/i);
  assert.match(css, /--jluxe-home-cream:\s*#FAF5F2/i);
  assert.match(css, /background-color:\s*var\(--jluxe-home-primary\)/i);
  assert.match(css, /background-color:\s*#FFFFFF/i);
  assert.doesNotMatch(css, /var\(--color-electric-indigo-/i);

  assert.match(settings, /<option value="current"[\s\S]*?>نسخهٔ فعلی<\/option>/);
  assert.equal((settings.match(/بازطراحی خانه و آشپزخانه — طبیعی \(اختیاری\)/g) ?? []).length, 3);
  assert.match(settings, /نسخهٔ فعلی پیش‌فرض می‌ماند/);
  assert.match(settings, /رفتار WooCommerce حفظ می‌شود/);
  assert.match(settings, /SEO/);
});

test("R354 footer gets distinct feature, brand, link, and trust modules without overriding responsive grid placement", () => {
  const footerStart = css.indexOf("/* Footer:");
  const footerEnd = css.indexOf("/* Product cards deliberately", footerStart);
  assert.ok(footerStart >= 0 && footerEnd > footerStart, "footer variant block exists");
  const footer = css.slice(footerStart, footerEnd);
  assert.match(footer, /\.jluxe-footer-feature-card/);
  assert.match(footer, /\.jluxe-footer-brand-column/);
  assert.match(footer, /\.jluxe-footer-link-column/);
  assert.match(footer, /\.jluxe-site-badges-section/);
  assert.doesNotMatch(footer, /grid-template-columns\s*:|grid-column\s*:|display\s*:\s*contents/i);
  const baseFooterStart = storefrontCss.indexOf("/* R191");
  const baseFooterEnd = storefrontCss.indexOf("/* R211", baseFooterStart);
  const baseFooter = storefrontCss.slice(baseFooterStart, baseFooterEnd);
  assert.ok(baseFooterStart >= 0 && baseFooterEnd > baseFooterStart);
  assert.ok(baseFooter.includes("@media (min-width: 640px)"));
  assert.ok(baseFooter.includes("grid-template-columns: repeat(2, minmax(0, 1fr));"));
  assert.ok(baseFooter.includes("@media (min-width: 1024px)"));
  assert.ok(baseFooter.includes("grid-template-columns: minmax(0, 1.15fr)"));
});

test("Royal Orchid theme settings feed storefront and scoped admin controls dynamically", () => {
  assert.match(settingsPhp, /function jluxe_royal_orchid_palette\(\): array/);
  assert.match(settingsPhp, /'primary'\s*=>\s*\$palette\['600'\]/);
  assert.match(settingsPhp, /'background'\s*=>\s*\$palette\['50'\]/);
  assert.match(settingsPhp, /\$vars\['--jluxe-primary'\]\s*=\s*strtoupper\( \$colors\['primary'\] \)/);
  assert.match(adminPhp, /jluxe_generate_color_variables\( \(array\) \( \$settings\['colors'\] \?\? array\(\) \) \)/);
  assert.match(adminPhp, /wp_add_inline_style\( 'jluxe-settings-admin', \$admin_css \)/);
  assert.match(adminCss, /var\(--jluxe-admin-primary\)/);
  assert.match(productManagerPhp, /wp_add_inline_style\( 'jluxe-product-manager', \$pm_css \)/);
});

test("R354 preserved Electric Indigo actions and Royal Orchid defaults meet white-text contrast requirements", () => {
  assert.ok(contrastRatio("#5100FF", "#FFFFFF") >= 4.5);
  assert.ok(contrastRatio("#7433FF", "#FFFFFF") >= 4.5);
  assert.ok(contrastRatio("#4100CC", "#FFFFFF") >= 4.5);
  assert.ok(contrastRatio("#A313B9", "#FFFFFF") >= 4.5);
  assert.ok(contrastRatio("#7A0F8A", "#FFFFFF") >= 4.5);
  assert.ok(contrastRatio("#510A5C", "#FFFFFF") >= 4.5);
  assert.ok(contrastRatio("#CB18E7", "#FFFFFF") < 4.5, "shade 500 needs a dark foreground for accessibility");
});

test("Dodger Blue adds an exact independent palette and its light/dark roles meet WCAG contrast", () => {
  const shades = {
    50: "#E5F4FF",
    100: "#CCE9FF",
    200: "#99D3FF",
    300: "#66BDFF",
    400: "#33A7FF",
    500: "#0091FF",
    600: "#0074CC",
    700: "#005799",
    800: "#003A66",
    900: "#001D33",
    950: "#001424",
  };

  assert.match(settingsPhp, /function jluxe_dodger_blue_palette\(\): array/);
  for (const [shade, hex] of Object.entries(shades)) {
    assert.match(settingsPhp, new RegExp(`'${shade}'\\s*=>\\s*'${hex}'`, "i"));
    assert.match(storefrontCss, new RegExp(`--color-dodger-blue-${shade}:\\s*${hex}`, "i"));
  }

  assert.match(presetsPhp, /'dodger_blue'\s*=>\s*array\([\s\S]*?'primary'\s*=>\s*'#0074CC'[\s\S]*?'secondary'\s*=>\s*'#003A66'[\s\S]*?'background'\s*=>\s*'#E5F4FF'[\s\S]*?'accent'\s*=>\s*'#005799'/);
  assert.match(settingsPhp, /\$is_dodger_primary\s*=\s*strtoupper\( \$colors\['primary'\] \) === strtoupper\( \$dodger\['600'\] \)/);
  assert.match(settingsPhp, /\$primary_dark_hex\s*=\s*\$is_electric_primary[\s\S]*?\$dodger\['950'\]/);

  assert.ok(contrastRatio("#E5F4FF", "#1F2937") >= 4.5, "body copy stays readable on the selected page background");
  assert.ok(contrastRatio("#E5F4FF", "#475569") >= 4.5, "secondary copy stays readable on the selected page background");
  assert.ok(contrastRatio("#0074CC", "#FFFFFF") >= 4.5, "primary button text meets WCAG AA");
  assert.ok(contrastRatio("#005799", "#FFFFFF") >= 4.5, "accent and primary hover support white text");
  assert.ok(contrastRatio("#003A66", "#FFFFFF") >= 4.5, "secondary and active colors support white text");
  assert.ok(contrastRatio("#001D33", "#FFFFFF") >= 4.5, "deep footer and hover options support white text");
  assert.ok(contrastRatio("#0091FF", "#1F2937") >= 4.5, "shade 500 uses the automatically selected dark foreground");
  assert.ok(contrastRatio("#0074CC", "#E5F4FF") >= 3, "primary border/focus affordances remain visible on the page background");
  assert.ok(contrastRatio("#F3F4F6", "#001424") >= 4.5, "dark FAQ copy remains readable on Dodger Blue shade 950");
});

test("Bubblegum Pink adds the exact palette and applies it across saved section colors", () => {
  const shades = {
    50: "#FFE5EC",
    100: "#FFCCD9",
    200: "#FF99B3",
    300: "#FF668C",
    400: "#FF3366",
    500: "#FF0040",
    600: "#CC0033",
    700: "#990026",
    800: "#660019",
    900: "#33000D",
    950: "#240009",
  };

  assert.match(settingsPhp, /function jluxe_bubblegum_pink_palette\(\): array/);
  for (const [shade, hex] of Object.entries(shades)) {
    assert.match(settingsPhp, new RegExp(`'${shade}'\\s*=>\\s*'${hex}'`, "i"));
    assert.match(storefrontCss, new RegExp(`--color-bubblegum-pink-${shade}:\\s*${hex}`, "i"));
  }

  assert.match(presetsPhp, /'bubblegum_pink'\s*=>\s*array\([\s\S]*?'primary'\s*=>\s*'#CC0033'[\s\S]*?'secondary'\s*=>\s*'#660019'[\s\S]*?'background'\s*=>\s*'#FFE5EC'[\s\S]*?'accent'\s*=>\s*'#990026'/);
  assert.match(settingsPhp, /\$is_bubblegum_primary\s*=\s*strtoupper\( \$colors\['primary'\] \) === strtoupper\( \$bubblegum\['600'\] \)/);
  assert.match(settingsPhp, /--color-bubblegum-pink-\{\$shade\}/);
  assert.match(presetsPhp, /function jluxe_remap_design_palette_values\( array \$settings, array \$target_palette \): array/);
  assert.match(presetsPhp, /jluxe_update_settings_section\( \(string\) \$section_key, \$section_value \)/);
  assert.match(settings, /jluxe_bubblegum_palette\['600'\]/);

  assert.ok(contrastRatio("#FFE5EC", "#1F2937") >= 4.5, "body copy remains readable on Bubblegum Pink shade 50");
  assert.ok(contrastRatio("#FFE5EC", "#475569") >= 4.5, "secondary copy remains readable on shade 50");
  assert.ok(contrastRatio("#CC0033", "#FFFFFF") >= 4.5, "shade 600 supports white button text");
  assert.ok(contrastRatio("#990026", "#FFFFFF") >= 4.5, "shade 700 supports white hover text");
  assert.ok(contrastRatio("#660019", "#FFFFFF") >= 4.5, "shade 800 supports white active text");
  assert.ok(contrastRatio("#CC0033", "#FFE5EC") >= 3, "the selected border remains visible on shade 50");
});

test("R354 optional effects stay scoped and include focus, low-power, and reduced-motion fallbacks", () => {
  assert.match(css, /#masthead\[data-jluxe-header-variant="premium"\]/);
  assert.match(css, /#jluxe-footer-root\[data-jluxe-footer-variant="premium"\]/);
  assert.doesNotMatch(css, /ul\.products li\.product/);
  assert.match(css, /#masthead\[data-jluxe-header-variant="premium"\] \.jluxe-header-bar[\s\S]*?backdrop-filter:\s*none/);
  assert.match(css, /Product cards deliberately use storefront\.css/);
  assert.doesNotMatch(css, /backdrop-filter:\s*blur/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test("R355 site-wide green/clay home design stays opt-in and covers the storefront without replacing content or grids", () => {
  assert.match(settingsPhp, /'visual_design'\s*=>\s*array\(\s*'variant'\s*=>\s*'current'/);
  assert.match(settingsPhp, /function jluxe_visual_design_body_classes/);
  assert.match(settingsPhp, /jluxe-design-canva-home/);
  assert.match(sanitizePhp, /function jluxe_sanitize_visual_design[\s\S]*?'current', 'canva_home', 'neumorphism', 'warm_sage_walnut'/);
  assert.match(settings, /name="visual_design\[variant\]"/);
  assert.match(settings, /value="canva_home"/);
  assert.match(settings, /خانهٔ رنگی و خانگی — الهام‌گرفته از Canva/);
  assert.match(settings, /طرح Canva نیز مستقل از این گزینه است/);
  assert.match(settings, /انتخاب‌های دیگرِ هدر، فوتر و کارت محصول نیز حفظ می‌شوند/);
  assert.match(adminPhp, /'jluxe-visual-design'\s*=>\s*array\(\s*'visual_design', 'jluxe_sanitize_visual_design'\s*\)/);
  assert.match(adminPhp, /isset\( \$_POST\['visual_design'\] \)/);
  assert.match(mainJs, /\.\/styles\/sitewide-design\.css/);
  assert.match(mainJs, /\.\/styles\/neumorphism-refinements\.css/);

  assert.match(canvaCss, /body\.jluxe-design-canva-home/);
  assert.match(canvaCss, /--primary:\s*155 39% 30%/);
  assert.match(canvaCss, /--accent:\s*18 88% 40%/);
  assert.match(canvaCss, /--jluxe-home-green:\s*#2F6B52/i);
  assert.match(canvaCss, /--jluxe-home-clay:\s*#C2410C/i);
  assert.match(canvaCss, /#FFF9F0/i);
  assert.doesNotMatch(sitewideCss, /body\.jluxe-design-canva-home/);
  assert.doesNotMatch(sitewideCss, /var\(--color-electric-indigo-/i);
  assert.match(canvaCss, /\.jluxe-home-section/);
  assert.match(canvaCss, /padding-inline:\s*clamp\(12px, 2vw, 24px\)/);
  assert.match(canvaCss, /\.jluxe-home-section:nth-of-type\(4n \+ 2\)/);
  assert.match(canvaCss, /\.jluxe-home-section > div\.mb-3\.flex\.items-center\.justify-between > a/);
  assert.match(canvaCss, /#masthead/);
  assert.match(canvaCss, /#jluxe-footer-root/);
  assert.doesNotMatch(sitewideCss, /ul\.products li\.product/);
  assert.match(canvaCss, /\.woocommerce-checkout/);
  assert.match(canvaCss, /@media \(max-width: 767\.98px\)/);
  assert.match(canvaCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(canvaCss, /grid-template-columns\s*:|grid-column\s*:|display\s*:\s*contents/i);
  assert.ok(contrastRatio("#2F6B52", "#FFFFFF") >= 4.5);
  assert.ok(contrastRatio("#C2410C", "#FFFFFF") >= 4.5);
});

test("R367 neumorphism is an opt-in, fully scoped site skin with a saved one-step rollback", () => {
  assert.match(settings, /option value="neumorphism"/);
  assert.match(settings, /حالت «نسخهٔ فعلی سایت» پیش‌فرض می‌ماند/);
  assert.match(settings, /برای بازگشت، «نسخهٔ فعلی سایت» را انتخاب و ذخیره کنید/);
  assert.match(settingsPhp, /'variant'\s*=>\s*'current'/, "the existing visual design remains the default");
  assert.match(settingsPhp, /jluxe-design-neumorphism/);
  assert.match(sanitizePhp, /'current', 'canva_home', 'neumorphism', 'warm_sage_walnut'/);
  assert.match(themeFunctions, /elseif \( 'neumorphism' === \$variant \) \{\s*jluxe_enqueue_manifest_stylesheet\( 'src\/styles\/neumorphism-refinements\.css'/, "neumorphism CSS is loaded only for its explicitly selected variant");
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism\s*\{[\s\S]*?--neu-raised:[\s\S]*?--neu-inset:/);
  for (const selector of ["#masthead", ".jluxe-home-section", "[data-jluxe-product-card-variant]", ".single-product .summary", ".jluxe-product-card-current-price", ".jluxe-product-card-sale-badge", ".jluxe-product-card-cta", "#jluxe-footer-root .jluxe-footer-shell"]) {
    assert.ok(neumorphismCss.includes(`body.jluxe-design-neumorphism ${selector}`), `neumorphism styling covers ${selector}`);
  }
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism :focus-visible/);
  assert.match(neumorphismCss, /--neu-accent:\s*hsl\(var\(--primary\)\)/i);
  assert.match(neumorphismCss, /--neu-bg:\s*#DDE5E8/i);
  assert.match(neumorphismCss, /--neu-accent-gradient:\s*linear-gradient\(110deg, hsl\(var\(--primary-hover\)\) 0%, hsl\(var\(--primary\)\) 100%\)/i);
  assert.match(neumorphismCss, /--neu-muted-ink:\s*#49525c/i);
  assert.doesNotMatch(neumorphismCss, /#362EFF|#176CC1|#3024D8/i);
  assert.match(neumorphismCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(neumorphismCss, /ul\.products li\.product/);
  assert.match(canvaCss, /\.jluxe-design-canva-home/);
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism \.jluxe-blog-card/);
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism \.jluxe-article-card/);
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism\.woocommerce-cart/);
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism\.woocommerce-checkout/);
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism\.woocommerce-account/);
  assert.match(neumorphismCss, /body\.jluxe-design-neumorphism #jluxe-footer-root/);
  assert.match(neumorphismCss, /@media \(forced-colors: active\)/);
  assert.match(neumorphismCss, /one raised surface per hierarchy/);
  assert.doesNotMatch(neumorphismCss, /#5146A5|#403681|247 40% 46/);
  assert.ok(contrastRatio("#362EFF", "#FFFFFF") >= 4.5, "cobalt action labels meet WCAG AA");
  assert.ok(contrastRatio("#3024D8", "#FFFFFF") >= 4.5, "deep blue hover labels meet WCAG AA");
});

test("R362 ordinary text is neutral while action, hover, and semantic status colors remain distinct", () => {
  assert.match(storefrontCss, /--foreground:\s*215 28% 17%/);
  assert.match(storefrontCss, /--surface-foreground:\s*215 28% 17%/);
  assert.match(storefrontCss, /--text-secondary:\s*215 19% 35%/);
  assert.match(storefrontCss, /--text-muted:\s*215 19% 35%/);
  assert.match(storefrontCss, /--success:\s*156\.43 71\.79% 30\.59%/);
  assert.match(storefrontCss, /--warning:\s*17\.47 88\.35% 40\.39%/);
  assert.match(storefrontCss, /--error:\s*0 72\.22% 50\.59%/);
  assert.match(storefrontCss, /--info:\s*221\.21 83\.19% 53\.33%/);
  assert.match(storefrontCss, /\.text-gray-600 \{\s*--tw-text-opacity: 1;\s*color: rgb\(71 85 105/);
  assert.match(storefrontCss, /\.dark\\:text-gray-300:is\(\.dark \*\) \{\s*--tw-text-opacity: 1;\s*color: rgb\(209 213 219/);
  assert.match(storefrontCss, /\.dark \.jluxe-site-faq__heading h1,[\s\S]*?color: #F3F4F6/);
  assert.match(storefrontCss, /\.dark \.jluxe-site-faq__empty \{ color: #D1D5DB; \}/);
  assert.match(canvaCss, /--jluxe-home-ink:\s*#1F2937/);
  assert.match(canvaCss, /\.jluxe-home-section h2:not\(\.text-white\) \{\s*color: #1F2937;/);
  assert.doesNotMatch(sitewideCss, /ul\.products li\.product/);
  assert.match(storefrontCss, /\.jluxe-product-card-title/);
  assert.match(storefrontCss, /\.jluxe-product-card-current-price/);
  assert.match(storefrontCss, /\.jluxe-blog-listing__eyebrow \{[\s\S]*?color: hsl\(var\(--text-secondary\)\)/);
  assert.match(storefrontCss, /\.jluxe-pa-price \{[\s\S]*?color: hsl\(var\(--foreground\)\)/);
  assert.match(storefrontCss, /\.jluxe-recent-products__count \{[\s\S]*?color: hsl\(var\(--text-secondary\)\)/);
  assert.match(storefrontCss, /\.jluxe-recent-products__eyebrow \{[\s\S]*?color: hsl\(var\(--text-secondary\)\)/);
  assert.match(storefrontCss, /\.jluxe-recent-card__price\[data-on-sale="true"\] \.jluxe-recent-card__price-current \{ color: hsl\(var\(--error\)\)/);
  assert.doesNotMatch(css, /jluxe-product-card-sale-badge/);
  assert.match(canvaCss, /\.woocommerce-message \{[\s\S]*?color: #166534/);
  assert.match(canvaCss, /\.woocommerce-info \{[\s\S]*?color: #1D4ED8/);
  assert.match(canvaCss, /\.woocommerce-error \{[\s\S]*?color: #B91C1C/);
  assert.match(canvaCss, /nav > a:hover,[\s\S]*?color: #C2410C/, "interactive hover retains the original clay accent");
  assert.equal((aboutPage.match(/\[&_\.jluxe-about-eyebrow\]:text-text-secondary/g) ?? []).length, 2);
  assert.doesNotMatch(aboutPage, /\[&_\.jluxe-about-eyebrow\]:text-primary/);
  assert.doesNotMatch(canvaCss, /color:\s*var\(--color-electric-indigo-(?:700|800|900)\)/);
});

test('home product cards remain canonical across WooCommerce lists and home div carousels',()=>{
 for(const sheet of [css,sitewideCss]){
  assert.doesNotMatch(sheet,/ul\.products li\.product/,'archive-only card overrides would diverge from home again');
 }
 const template=readFileSync(new URL('../woocommerce/content-product.php',import.meta.url),'utf8');
 const home=readHomepageSource();
 assert.match(home,/wc_get_template_part\( 'content', 'product' \)/);assert.match(template,/jluxe-product-card-cta/);
 assert.match(storefrontCss,/\.jluxe-product-card-cta\s*\{[\s\S]*?background-color: hsl\(var\(--foreground\)\)/);
});

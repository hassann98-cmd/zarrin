import { readStorefrontCss } from "./helpers/storefront-css.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const [
  headerTemplate,
  headerIsland,
  storefrontStyles,
  settingsDefaults,
  settingsAdmin,
  settingsSanitize,
  classicProductTemplate,
  mainEntry,
] = await Promise.all([
  readFile(new URL("header.php", root), "utf8"),
  readFile(new URL("src/islands/Header.js", root), "utf8"),
  Promise.resolve(readStorefrontCss()),
  readFile(new URL("inc/theme-settings.php", root), "utf8"),
  readFile(new URL("inc/theme-settings-render.php", root), "utf8"),
  readFile(new URL("inc/theme-settings-sanitize.php", root), "utf8"),
  readFile(new URL("woocommerce/content-single-product-classic.php", root), "utf8"),
  readFile(new URL("src/main.js", root), "utf8"),
]);

test("R125 header DOM and keyboard order match each breakpoint's visual order", () => {
  const mobileSearch = headerTemplate.indexOf('data-jluxe-island="header-mobile-search"');
  const logo = headerTemplate.indexOf('data-jluxe-island="header-logo"');
  const actions = headerTemplate.indexOf('data-jluxe-island="header-actions"');
  const rowEnd = headerTemplate.indexOf('\n\t\t</div>\n\t\t<div data-jluxe-island="mini-cart"');
  const miniCart = headerTemplate.indexOf('data-jluxe-island="mini-cart"');
  const categoryDrawer = headerTemplate.indexOf('data-jluxe-island="category-drawer"');

  assert.ok(logo >= 0 && logo < mobileSearch && mobileSearch < actions, "mobile order is logo, search, then the settings-controlled action controls");
  assert.match(headerTemplate, /class="md:hidden" data-jluxe-island="header-mobile-search"/);
  assert.match(mainEntry, /"header-mobile-search": \(\) =>[\s\S]*?MobileHeaderSearch/);
  assert.ok(rowEnd > actions && rowEnd < miniCart, "portal-only islands stay outside the grid row");
  assert.ok(miniCart < categoryDrawer, "both overlay islands remain mounted");

  const desktopSearch = headerIsland.indexOf('"data-jluxe-header-grid": "search"');
  const account = headerIsland.indexOf('"data-jluxe-header-grid": "account"');
  const cart = headerIsland.indexOf('"data-jluxe-header-grid": "cart"');
  assert.ok(desktopSearch >= 0 && desktopSearch < account && account < cart, "desktop order remains logo, search, account, cart");
  assert.match(headerIsland, /r > 0\s+\? e\.jsx\("span", \{[\s\S]*?bg-primary text-caption font-bold[\s\S]*?: null/);
});

test("R123 RTL header keeps the accepted order and lets search shrink around fixed controls", () => {
  const layout = storefrontStyles.slice(storefrontStyles.indexOf("/* R123 —"));

  assert.match(layout, /direction:\s*rtl/);
  assert.match(layout, /grid-template-areas:\s*"logo search spacer account cart"/);
  assert.match(layout, /data-jluxe-island="header-actions"\],\s*#masthead \.jluxe-header-row > \[data-jluxe-island="header-actions"\] > \.jluxe-header-actions-layout\s*\{\s*display:\s*contents/);
  assert.match(headerIsland, /className: "jluxe-header-actions-layout"/);
  assert.match(layout, /data-jluxe-header-grid="logo"\]\s*\{\s*grid-area:\s*logo/);
  assert.match(layout, /data-jluxe-header-grid="search"\]\s*\{\s*grid-area:\s*search/);
  assert.match(layout, /data-jluxe-header-grid="cart"\]\s*\{\s*grid-area:\s*cart/);
  assert.match(layout, /data-jluxe-header-grid="account"\]\s*\{\s*grid-area:\s*account/);
  assert.match(layout, /grid-template-columns:\s*max-content minmax\(0, clamp\(220px, 37vw, 440px\)\) minmax\(0, 1fr\) max-content max-content/);
  assert.match(layout, /max-width:\s*clamp\(72px, 16vw, 200px\)/);
  assert.match(layout, /max-width:\s*clamp\(56px, 24vw, 104px\)/);
});

test("R123 lets search absorb the narrow md-grid deficit instead of widening the page", () => {
  const viewport = 768;
  const rowContent = viewport - 15 - 32; // Representative stable root gutter + header horizontal padding.
  const logoAtTabletCap = Math.max(92, Math.min(144, viewport * 0.12));
  const preferredSearch = Math.max(220, Math.min(440, viewport * 0.37));
  const fixedControlsAndGaps = 151 + 171 + 4 * 8;
  const availableSearch = rowContent - logoAtTabletCap - fixedControlsAndGaps;

  // If an uploaded logo fills its 92px tablet cap, the old fixed search track overshot this row by 9.32px.
  assert.ok(availableSearch >= 220 && availableSearch < preferredSearch);
  assert.equal(Number((preferredSearch - availableSearch).toFixed(2)), 9.32);
  assert.match(storefrontStyles, /grid-template-columns:\s*max-content minmax\(0, clamp\(220px, 37vw, 440px\)\)/);
});

test("R122 keeps the existing desktop search, cart, account controls and responsive sizes", () => {
  assert.match(headerIsland, /className: "h-10 w-full min-w-0 md:hidden"/);
  assert.match(headerIsland, /className: "relative hidden w-full min-w-0 md:block"/);
  assert.match(headerIsland, /md:w-\[171px\]/);
  assert.match(headerIsland, /md:w-\[151px\]/);
  assert.match(headerIsland, /hidden text-button md:inline/);
  assert.match(headerIsland, /requestCartDrawerOpen\(window\)/);
  assert.match(headerIsland, /siteUrl\(y \? "dashboard" : "login"\)/);
  assert.match(headerIsland, /onFocus: \(\) => \{ d\(!0\); loadRecentSearches\(\); \}/);
});

test("R211 widens the desktop search and modestly enlarges the logo without changing account/cart controls", () => {
  assert.match(storefrontStyles, /@media \(min-width: 1200px\)\s*\{\s*#masthead \.jluxe-header-row\s*\{\s*grid-template-columns: max-content minmax\(0, clamp\(460px, 34vw, 500px\)\) minmax\(0, 1fr\) max-content max-content/);
  assert.match(storefrontStyles, /@media \(min-width: 1200px\) and \(max-width: 1279\.98px\)[\s\S]*?max-width: 160px;\s*--jluxe-header-logo-height: 4\.25rem/);
  assert.match(storefrontStyles, /@media \(min-width: 1280px\)[\s\S]*?max-width: 220px;\s*--jluxe-header-logo-height: 4\.5rem/);
  assert.match(storefrontStyles, /\[data-jluxe-island="header-logo"\] img\s*\{\s*height: var\(--jluxe-header-logo-height, 4rem\) !important/);
  assert.match(headerIsland, /md:w-\[151px\]/);
  assert.match(headerIsland, /md:w-\[171px\]/);
});

test("R212 shared desktop containers never grow past 1462px, including product-width utilities", () => {
  const cap = storefrontStyles.slice(storefrontStyles.indexOf("/* R120/R212: widen the shared shell on large desktop displays."));
  assert.match(cap, /--jluxe-container-max:\s*1462px/);
  assert.match(cap, /\[class~="max-w-\[1320px\]"\]/);
  assert.match(cap, /max-width:\s*min\(var\(--jluxe-container-max\), 1462px\)/);
  assert.doesNotMatch(cap, /--jluxe-container-max:\s*(?:1600|1760|2048|2304)px/);
  assert.match(classicProductTemplate, /class="mx-auto w-full max-w-\[1320px\] px-3 md:px-4 py-2"/);
});

test("desktop header content stays aligned to the storefront shell rather than stretching full bleed", () => {
  assert.match(
    storefrontStyles,
    /@media \(min-width: 768px\)\s*\{\s*\/\* Keep header content aligned to the 1320px storefront shell; the bar background remains full-bleed\. \*\/\s*#masthead \.jluxe-header-row,\s*#masthead > \.hidden > nav\s*\{\s*box-sizing: border-box;\s*width: 100%;\s*max-width: min\(var\(--jluxe-container-max, 1320px\), 100%\);/,
  );
  assert.match(headerTemplate, /mx-auto grid h-\[72px\] max-w-\[1320px\]/);
  assert.match(headerTemplate, /<nav class="mx-auto flex h-16 max-w-\[1320px\]/);
});

test("R126 header controls stay aligned and mobile flex has no gaps when optional controls are disabled", () => {
  assert.match(headerIsland, /function MobileSearch\(\)/);
  assert.match(headerIsland, /className:\s*"jluxe-header-search-field h-10 w-full rounded-2xl border border-transparent bg-muted[^"]*focus:bg-surface/);
  assert.match(headerIsland, /h-14 w-full rounded-2xl border border-transparent bg-muted/);
  assert.match(headerIsland, /className: `gap-1\.5 rounded-2xl px-3 md:h-14 md:w-\[171px\]/);
  assert.match(headerIsland, /data-jluxe-header-desktop-search/);
  assert.match(headerIsland, /placeholder: searchPlaceholder/);
  assert.match(headerIsland, /show_account_mobile/);
  assert.match(headerIsland, /show_cart_mobile/);
  assert.match(headerIsland, /show_search_mobile/);
  assert.match(headerIsland, /document\.addEventListener\("pointerdown", closeOutside, true\)/);
  assert.match(headerIsland, /window\.addEventListener\("scroll", onWindowScroll, \{ passive: true \}\)/);
  assert.doesNotMatch(headerIsland, /document\.addEventListener\("scroll"/);
  assert.match(headerTemplate, /data-jluxe-island="header-mobile-search" data-jluxe-header-grid="search"/);
  assert.doesNotMatch(headerTemplate, /jluxe-header-spacer|fixed inset-x-0/);
  assert.match(settingsDefaults, /'search_placeholder'\s*=>\s*'دنبال چی می‌گردی؟'/);
  assert.match(settingsAdmin, /name="header\[search_placeholder\]"/);
  assert.match(settingsSanitize, /sanitize_text_field\( \(string\) \$posted\['search_placeholder'\] \)/);
  assert.match(headerTemplate, /get_mobile_logo_image_data/);
  assert.match(headerTemplate, /<picture>/);
  assert.match(headerTemplate, /data-no-lazy="1" data-jluxe-no-skeleton="1"/);

  assert.match(storefrontStyles, /#masthead \.jluxe-header-row\s*\{\s*display: flex;\s*align-items: center;\s*gap: \.5rem;\s*height: 72px;/);
  assert.match(storefrontStyles, /\[data-jluxe-header-grid="search"\]\s*\{\s*flex: 1 1 auto;\s*min-width: 0;/);
  assert.match(storefrontStyles, /\[data-jluxe-island="header-actions"\]\s*\{[^}]*margin-inline-start: auto;/s);
  assert.match(storefrontStyles, /#masthead \.jluxe-header-row > \[data-jluxe-island="header-actions"\]:not\(:has\(\[data-jluxe-header-grid="account"\]:not\(\.hidden\), \[data-jluxe-header-grid="cart"\]:not\(\.hidden\)\)\)\s*\{\s*display: none;/);
  assert.match(storefrontStyles, /--jluxe-product-header-row-height: 72px/);
  assert.match(storefrontStyles, /grid-template-areas: "logo spacer account cart"/);
  assert.match(storefrontStyles, /:not\(:has\(\[data-jluxe-header-desktop-search\] \.jluxe-header-search-field\)\)[\s\S]*?grid-template-columns: max-content minmax\(0, 1fr\) max-content max-content/);
  assert.match(headerTemplate, /class="hidden border-t border-transparent border-b border-border\/50 md:block"/);
});

test("1.8.88 SSR desktop logo always supplies a nonempty source srcset and preserves eager image guards", () => {
  assert.ok(headerTemplate.includes("$jluxe_header_desktop_srcset = ! empty( $jluxe_header_logo['srcset'] ) ? $jluxe_header_logo['srcset'] : $jluxe_header_desktop_src;"));
  assert.ok(headerTemplate.includes("$jluxe_header_desktop_sizes  = ! empty( $jluxe_header_logo['sizes'] ) ? $jluxe_header_logo['sizes'] : '240px';"));
  assert.ok(headerTemplate.includes('srcset="<?php echo esc_attr( $jluxe_header_desktop_srcset ); ?>" sizes="<?php echo esc_attr( $jluxe_header_desktop_sizes ); ?>"'));
  assert.doesNotMatch(headerTemplate, /\$jluxe_header_logo\['srcset'\]\s*\?\?/);
  assert.match(headerTemplate, /data-no-lazy="1" data-jluxe-no-skeleton="1"/);
});

test("live search prioritizes product suggestions, keeps category and brand groups, and surfaces spelling corrections", () => {
  const categories = headerIsland.indexOf("r.categories.map");
  const brands = headerIsland.indexOf("r.brands.map");
  const products = headerIsland.indexOf("r.products.map");

  assert.ok(products >= 0 && products < categories && categories < brands);
  assert.match(headerIsland, /setTimeout\(\(\) => \{[\s\S]*?\}, 300\)/);
  assert.match(headerIsland, /fetchLiveSearch\(i, m\)/);
  assert.match(headerIsland, /r\.correctedQuery/);
  assert.match(headerIsland, /املای جستجو از/);
  assert.match(headerIsland, /displayQuery/);
});

test("R342 desktop search results use native wheel scrolling and release it at their edges", () => {
  assert.doesNotMatch(headerIsland, /scrollSearchResultsWithWheel|addEventListener\([\"']wheel[\"']|onWheel:/);
  assert.match(
    headerIsland,
    /jluxe-header-search-results--desktop[^\"]*overflow-y-auto/,
  );
  assert.match(
    storefrontStyles,
    /\.jluxe-header-search-results--desktop\s*\{[^}]*max-height:\s*70vh;[^}]*overscroll-behavior-y:\s*auto;/s,
  );
});

test("mobile live-search results are anchored directly under the header and close on outside click or scroll", () => {
  assert.match(
    storefrontStyles,
    /\.jluxe-header-search-results--mobile\s*\{[^}]*position:\s*absolute;[^}]*inset-inline:\s*12px;[^}]*top:\s*calc\(100% \+ 6px\);[^}]*max-height:\s*min\(60dvh, calc\(100dvh - 140px\)\);[^}]*overscroll-behavior:\s*contain;/s,
  );
  assert.match(headerIsland, /document\.addEventListener\("pointerdown", closeOutside, true\)/);
  assert.match(headerIsland, /window\.addEventListener\("scroll", onWindowScroll, \{ passive: true \}\)/);
  assert.doesNotMatch(headerIsland, /document\.addEventListener\("scroll"/);
  assert.match(storefrontStyles, /#masthead \.jluxe-header-bar:has\(\.jluxe-header-search-results--mobile\) \{ z-index: 165; \}/);
});

test("R152 Enter submits a full product search from desktop and inline mobile header", () => {
  assert.equal((headerIsland.match(/action: siteUrl\("home"\)/g) ?? []).length, 2);
  assert.equal((headerIsland.match(/method: "get"/g) ?? []).length, 2);
  assert.equal((headerIsland.match(/name: "post_type", value: "product"/g) ?? []).length, 2);
  assert.equal((headerIsland.match(/type: "search"/g) ?? []).length, 2);
  assert.doesNotMatch(headerIsland, /onSubmit: \(?(?:event|a)\)? ?=> ?[^\n]*preventDefault/);
  assert.match(headerIsland, /enterKeyHint: "search"/);
});

test("R152 empty live-search state offers spelling guidance, full results, and the configured categories destination", () => {
  assert.match(headerIsland, /categoryUrl = \(settings\.megaMenu && settings\.megaMenu\.url\) \|\| siteUrl\("shop"\)/);
  assert.match(headerIsland, /املای عبارت را بررسی کنید، جستجو را کوتاه‌تر کنید/);
  assert.match(headerIsland, /نام یک برند\/دسته‌بندی را امتحان کنید/);
  assert.match(headerIsland, /مرور دسته‌بندی‌ها/);
  assert.match(headerIsland, /جستجوی کامل برای/);
  assert.match(headerIsland, /href: r\.viewAllUrl/);
});

test("1.8.87 announcement and header offsets are native sticky tokens with no scroll transform", () => {
  assert.match(storefrontStyles, /body\s*\{[^}]*--jluxe-admin-bar-sticky-offset: var\(--wp-admin--admin-bar--height, 0px\);[^}]*--jluxe-sticky-announcement-offset: 0px;/s);
  assert.match(storefrontStyles, /@media \(width <= 600px\)\s*\{\s*body\.admin-bar \{ --jluxe-admin-bar-sticky-offset: 0px; \}/);
  assert.match(storefrontStyles, /body:has\(\.jluxe-announcement-bar--sticky:not\(\[hidden\]\)\)\s*\{\s*--jluxe-sticky-announcement-offset: var\(--jluxe-announcement-height, 0px\);/);
  assert.match(storefrontStyles, /#masthead:has\(> \.jluxe-header-bar-sticky\) \{ display: contents; \}/);
  assert.match(storefrontStyles, /\.jluxe-header-bar-sticky\s*\{\s*position: sticky;\s*top: calc\(var\(--jluxe-admin-bar-sticky-offset\) \+ var\(--jluxe-sticky-announcement-offset\)\);\s*transform: none;\s*will-change: auto;/);
  assert.doesNotMatch(storefrontStyles, /translate3d\(0, var\(--jluxe-announcement-sticky-height/);
  assert.match(storefrontStyles, /#masthead \.jluxe-header-bar-sticky \{ z-index: 130; \}/);
  assert.match(storefrontStyles, /#masthead \.jluxe-header-bar:has\(\.jluxe-header-search-results--mobile\) \{ z-index: 165; \}/);
});

test("1.8.88 compiled header and main CSS contain the requested mobile regressions fixes", async () => {
  const manifest = JSON.parse(await readFile(new URL("assets/compiled/manifest.json", root), "utf8"));
  const headerBundle = await readFile(new URL(`assets/compiled/${manifest["src/islands/Header.js"].file}`, root), "utf8");
  const mainCssFile = manifest["src/main.js"].css.find((file) => file.startsWith("assets/main-"));
  const mainCss = await readFile(new URL(`assets/compiled/${mainCssFile}`, root), "utf8");

  assert.match(headerBundle, /window\.addEventListener\(`scroll`,[^,]+,\{passive:!0\}\)/);
  assert.doesNotMatch(headerBundle, /document\.addEventListener\(`scroll`/);
  assert.match(mainCss, /#masthead \.jluxe-header-row>\[data-jluxe-island=header-actions\]:not\(:has\(\[data-jluxe-header-grid=account\]:not\(\.hidden\),\[data-jluxe-header-grid=cart\]:not\(\.hidden\)\)\)\{display:none\}/);
  assert.ok(mainCss.includes("--jluxe-sticky-announcement-offset"));
  assert.ok(mainCss.includes("--jluxe-categories-panel-accent"));
});

test("R124 product breadcrumbs wrap and break unusually long category/product labels", () => {
  assert.match(classicProductTemplate, /\.cp3-bc\{display:flex;flex-wrap:wrap/);
  assert.match(classicProductTemplate, /overflow-wrap:anywhere/);
  assert.match(classicProductTemplate, /\.cp3-bc \.is-current\{[^}]*flex-basis:100%;font-size:12px/s);
  assert.match(classicProductTemplate, /\.cp3-bc\{gap:5px 7px;padding-top:10px;font-size:11\.5px\}/);
});

test("R169 header/footer brand logo uses one responsive picture and keeps LiteSpeed's no-lazy guard", () => {
  const start = headerIsland.indexOf("function K({ className: l })");
  const end = headerIsland.indexOf("export {", start);
  const brandLogo = headerIsland.slice(start, end);

  assert.match(brandLogo, /r\.logoImage/);
  assert.match(brandLogo, /r\.mobileLogoImage/);
  assert.match(brandLogo, /media: "\(min-width: 768px\)"/);
  assert.match(brandLogo, /srcSet: a\.srcset \|\| n \|\| o/);
  assert.match(brandLogo, /srcSet: m\.srcset,/);
  assert.match(brandLogo, /width: m\.width \|\| a\.width/);
  assert.match(brandLogo, /height: m\.height \|\| a\.height/);
  assert.match(brandLogo, /width: a\.width/);
  assert.match(brandLogo, /height: a\.height/);
  assert.match(brandLogo, /"data-no-lazy": "1"/);
  assert.equal((brandLogo.match(/e\.jsx\("img"/g) ?? []).length, 1);
});

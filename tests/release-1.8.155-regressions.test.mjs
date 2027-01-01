import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const manifest = JSON.parse(read("assets/compiled/manifest.json"));
const compiledCss = (source) => {
  const entry = manifest[source];
  assert.ok(entry?.file, `Vite manifest contains ${source}`);
  return read(`assets/compiled/${entry.file}`);
};
const compact = (value) => value.replace(/\s+/g, "");

test("1.8.156 invoice brand token is global to controls outside the invoice main", () => {
  const invoice = read("inc/invoice.php");
  assert.match(invoice, /:root\{--inv-primary:<\?php echo esc_attr\( \$brand_hex \); \?>\}/);
  assert.match(invoice, /\.size-selector \.active\{border-color:var\(--inv-primary\)/);
  assert.match(invoice, /\.invoice-print-button\{margin-inline-start:auto;border-color:var\(--inv-primary\);background:var\(--inv-primary\);color:#fff/);
  assert.ok(invoice.indexOf(":root{--inv-primary:") < invoice.indexOf("<nav class=\"size-selector\""));
});

test("1.8.156 shipping summary card is visually removed while layout, actions, and mobile dock remain", () => {
  const checkoutSource = read("src/styles/route-cart-checkout.css");
  const checkoutMarkup = read("woocommerce/checkout/form-checkout.php");
  const shippedRoot = '[data-jluxe-checkout-root][data-jluxe-hide-shipping-summary="1"][data-jluxe-current-step="shipping"]';
  assert.ok(checkoutSource.includes(`${shippedRoot} aside.jluxe-checkout-summary`));
  assert.equal((checkoutSource.match(/data-jluxe-hide-shipping-summary="1"\]\[data-jluxe-current-step="shipping"\] \.jluxe-checkout-layout/g) || []).length, 2);
  assert.match(checkoutMarkup, /data-jluxe-step-actions="shipping"/);
  assert.match(checkoutMarkup, /data-jluxe-hide-shipping-summary=/);
  assert.match(checkoutSource, /jluxe-checkout-layout \{ padding-block-end: calc\(13rem \+ env\(safe-area-inset-bottom, 0px\)\); \}/);

  const css = compact(compiledCss("src/styles/route-cart-checkout.css"));
  const asideRule = css.match(/\[data-jluxe-checkout-root\]\[data-jluxe-hide-shipping-summary="1"\]\[data-jluxe-current-step=shipping\]aside\.jluxe-checkout-summary\{([^}]*)\}/);
  assert.ok(asideRule, "compiled stylesheet has the shipping summary-card override");
  for (const declaration of ["border:0!important", "background:00!important", "box-shadow:none!important", "padding:0!important"]) {
    assert.ok(asideRule[1].includes(declaration), `compiled summary rule includes ${declaration}`);
  }
});

test("1.8.156 dashboard icon colors and mobile tile positioning survive compilation", () => {
  const dashboard = read("woocommerce/myaccount/dashboard.php");
  assert.match(dashboard, /'icon_style' => 'color:#d97706'/);
  assert.match(dashboard, /'icon_style' => 'color:#2563eb'/);
  assert.match(dashboard, /style="<\?php echo esc_attr\( \$card\['icon_style'\] \?\? '' \); \?>"/);

  const accountSource = read("src/styles/route-account-auth.css");
  const mobileStart = accountSource.indexOf("@media (max-width: 1023.98px)");
  const nextBreakpoint = accountSource.indexOf("@media (max-width: 360px)", mobileStart);
  const mobile = accountSource.slice(mobileStart, nextBreakpoint);
  assert.match(mobile, /\.jluxe-account-nav > ul > li > a\s*\{[^}]*position: relative;/);
  assert.match(accountSource, /\.jluxe-account-nav > ul > li > a\[aria-current="page"\]\s*\{[^}]*border: 1px solid hsl\(var\(--foreground\) \/ \.18\);[^}]*background: hsl\(var\(--foreground\) \/ \.06\);[^}]*color: hsl\(var\(--foreground\)\);[^}]*font-weight: 700;/s);

  const css = compact(compiledCss("src/styles/route-account-auth.css"));
  const tileRule = css.match(/\.jluxe-account-nav>ul>li>a\{([^}]*)\}/);
  assert.ok(tileRule && tileRule[1].includes("position:relative"), "compiled mobile tile anchors are relative positioning contexts");
  assert.match(css, /\.jluxe-account-nav>ul>li>a\[aria-current=page\]\{[^}]*border:1pxsolidhsl\(var\(--foreground\)\/.18\)[^}]*background:hsl\(var\(--foreground\)\/.06\)[^}]*color:hsl\(var\(--foreground\)\)[^}]*font-weight:700/s);
});

test("1.8.156 desktop row layout stays a horizontal row even when desktop_columns is set", () => {
  const source = read("inc/homepage/sections-catalog.php");
  assert.match(source, /\$grid_class = 'row' === \$desktop_layout \? 'jluxe-category-showcase-row' : 'jluxe-category-showcase-grid';/);
  assert.match(source, /'grid' === \$desktop_layout && \$desktop_columns > 0 \? ' jluxe-category-showcase-v2--desktop-grid' : ''/);
});

test("1.8.156 package metadata is aligned", () => {
  const pkg = JSON.parse(read("package.json"));
  const lock = JSON.parse(read("package-lock.json"));
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[""].version, pkg.version);
  assert.ok(read("style.css").includes(`Version: ${pkg.version}`));
  assert.ok(read("src/styles/route-product.css").includes(`--jluxe-product-route-release: "${pkg.version}"`));
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("phase 2 checkout return pages keep failed-order help and narrow summary cards responsive", () => {
  const thankyou = read("woocommerce/checkout/thankyou.php");
  assert.match(thankyou, /border-error\/30 bg-error\/5 px-5 py-12 text-center sm:p-8 sm:py-14/);
  const failedBlock = thankyou.slice(thankyou.indexOf("$jluxe_failed_order_message"), thankyou.indexOf("do_action( 'woocommerce_thankyou_'", thankyou.indexOf("$jluxe_failed_order_message")));
  assert.match(failedBlock, /<p class="max-w-md text-body text-text-secondary">[\s\S]*?<\/p>[\s\S]*?data-order-number-copy/);
  assert.match(thankyou, /inline-flex max-w-full flex-wrap items-center justify-center[^\"]*rounded-full/);
  assert.match(thankyou, /data-order-number-copy="<\?php echo esc_attr\( \$order->get_order_number\(\) \); \?>" class="jluxe-ty-copy-btn min-h-\[38px\] touch-manipulation[^\"]*px-3\.5/);
  const gridStart = thankyou.indexOf('<div class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">');
  const gridEnd = thankyou.indexOf("\n\t\t\t</div>", gridStart) + "\n\t\t\t</div>".length;
  const cards = thankyou.slice(gridStart, gridEnd);
  assert.equal((cards.match(/class="min-w-0 flex flex-col/g) ?? []).length, 4);
  assert.equal((cards.match(/max-w-full break-words/g) ?? []).length, 4);
});

test("order-pay return links and Persian billing state/city names use safe templates", () => {
  const page = read("page-checkout.php");
  assert.match(page, /is_checkout_pay_page\(\)[\s\S]*?wc_get_page_permalink\( 'shop' \)[\s\S]*?بازگشت به فروشگاه/);
  assert.match(page, /h-11 touch-manipulation[\s\S]*?سفارش‌های من/);

  const tracking = read("inc/order-tracking.php");
  assert.match(tracking, /function jluxe_resolve_order_state_name\( string \$raw_state \): string/);
  assert.match(tracking, /jluxe_get_state_name_from_code\( \$raw_state \)/);
  assert.match(tracking, /taxonomy_exists\( 'state_city' \)[\s\S]*?get_term\( \(int\) \$raw_state, 'state_city' \)/);
  assert.match(tracking, /jluxe_resolve_order_state_name\( \(string\) \$order->get_billing_state\(\) \)/);
  assert.match(tracking, /jluxe_resolve_order_state_name\( \(string\) \$order->get_billing_city\(\) \)/);
  const viewOrder = read("woocommerce/myaccount/view-order.php");
  assert.match(viewOrder, /jluxe_resolve_order_state_name\( \(string\) \$order->get_billing_state\(\) \)/);
  assert.match(viewOrder, /jluxe_resolve_order_state_name\( \(string\) \$order->get_billing_city\(\) \)/);
});

test("account touch navigation, OTP profile phone, and iPhone input sizing are present", () => {
  const nav = read("woocommerce/myaccount/navigation.php");
  assert.match(nav, /jluxe_checkout_identity_phone_from_meta\([\s\S]*?get_user_meta\( \$jluxe_current_user->ID, 'jluxe_phone', true \)[\s\S]*?get_user_meta\( \$jluxe_current_user->ID, 'billing_phone', true \)/);
  assert.match(nav, /dir="ltr">[\s\S]*?jluxe_fa_digits\( \$jluxe_account_phone \)/);
  const accountCss = read("src/styles/route-account-auth.css");
  assert.match(accountCss, /@media \(max-width: 1023\.98px\)[\s\S]*?\.jluxe-account-nav > ul\s*\{[^}]*flex-direction: row;[^}]*flex-wrap: nowrap;[^}]*overflow-x: auto;[^}]*-webkit-overflow-scrolling: touch;/);
  assert.match(accountCss, /\.jluxe-account-nav > ul > li\s*\{[^}]*flex: none;[^}]*min-height: 44px;[^}]*white-space: nowrap;/);
  assert.match(accountCss, /@media \(max-width: 767\.98px\)[\s\S]*?body\.woocommerce-account :is\(input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\):not\(\[type="hidden"\]\), select, textarea\)\s*\{\s*font-size: 16px !important;/);
  assert.match(accountCss, /woocommerce-Address-title a\.edit\s*\{[^}]*min-height: 40px;[^}]*padding: 8px 14px;/);
  assert.match(read("woocommerce/myaccount/form-edit-account.php"), /jluxe-account-edit-form/);
  assert.match(read("woocommerce/myaccount/view-order.php"), /inline-flex h-11 items-center gap-1\.5 px-2/);
});

test("AuthPage preserves deep links and uses the shorter OTP success transition", () => {
  const auth = read("src/islands/AuthPage.jsx");
  assert.match(auth, /path\.startsWith\(`\$\{dashboardPath\}\/`\)/);
  assert.match(auth, /bareAccountRoot[\s\S]*?!destination\.search && !destination\.hash/);
  assert.match(auth, /sessionStorage\?\.setItem\(POST_AUTH_STORAGE_KEY, safe\)/);
  assert.match(auth, /successTimer\.current = window\.setTimeout\(completeAuth, 320\)/);
  const css = read("src/styles/auth-page.css");
  assert.match(css, /\.jluxe-auth-card input\s*\{[^}]*font-size: 16px;/);
  assert.match(css, /\.jluxe-auth-back\s*\{[^}]*min-height: 44px;[^}]*touch-action: manipulation;/);
  assert.match(css, /\.jluxe-auth-text-button\s*\{[^}]*min-height: 44px;[^}]*touch-action: manipulation;/);
  assert.match(css, /animation: jluxe-auth-success-progress \.32s/);
  assert.match(css, /@media \(max-width: 420px\)[\s\S]*?\.jluxe-auth-screen \{ padding: 0\.75rem; \}[\s\S]*?\.jluxe-auth-card \{ padding: 1\.35rem 1\.15rem; border-radius: 22px; \}/);
  assert.match(css, /\.jluxe-auth-card input\.jluxe-auth-code-input\s*\{[\s\S]*?font-size: 1\.3rem;/);
});

test("phase 3 compiled utility fixes preserve MiniCart safe-area styles and checkout queue behavior", () => {
  const miniCart = read("src/islands/MiniCart.js");
  const storefront = read("src/styles/sitewide-design.css");
  const thankyou = read("woocommerce/checkout/thankyou.php");
  const checkoutCss = read("src/styles/route-cart-checkout.css");
  const checkoutJs = read("assets/js/woocommerce.js");
  assert.match(miniCart, /jluxe-minicart-scroll flex-1 overflow-y-auto p-4/);
  assert.match(miniCart, /jluxe-minicart-footer border-t border-border/);
  assert.match(miniCart, /w-full h-11 rounded-lg[^\"]*text-\[16px\] sm:text-caption/);
  assert.match(storefront, /\.jluxe-minicart-scroll\s*\{[^}]*overscroll-behavior: contain;[^}]*-webkit-overflow-scrolling: touch;/);
  assert.match(storefront, /\.jluxe-minicart-footer\s*\{\s*padding: 1rem 1rem max\(1rem, env\(safe-area-inset-bottom, 0px\)\);/);
  const manifest = JSON.parse(read("assets/compiled/manifest.json"));
  const mainCssPath = manifest["src/main.js"].css.find((file) => file.startsWith("assets/main-"));
  const compiledMainCss = readFileSync(new URL(`../assets/compiled/${mainCssPath}`, import.meta.url), "utf8");
  assert.match(compiledMainCss, /\.jluxe-minicart-scroll\s*\{/);
  assert.match(compiledMainCss, /\.jluxe-minicart-footer\s*\{/);
  assert.match(thankyou, /px-5 py-12 text-center sm:p-8 sm:py-14/);
  assert.equal((thankyou.match(/data-order-number-copy=.*?jluxe-ty-copy-btn/g) ?? []).length, 2);
  assert.match(checkoutCss, /\.jluxe-ty-copy-btn\s*\{\s*min-height: 38px;\s*touch-action: manipulation;/);
  const routeCssPath = manifest["src/styles/route-cart-checkout.css"].file;
  const compiledRouteCss = readFileSync(new URL(`../assets/compiled/${routeCssPath}`, import.meta.url), "utf8");
  assert.match(compiledRouteCss, /\.jluxe-ty-copy-btn\s*\{/);

  const emptyResponse = checkoutJs.slice(checkoutJs.indexOf("function applyCheckoutCartMutationResponse"), checkoutJs.indexOf("function cleanupCheckoutCartQuantityState"));
  const emptyBranch = emptyResponse.slice(emptyResponse.indexOf("if (data.checkoutCartEmptyHtml)"), emptyResponse.indexOf("} else if (data.checkoutCartHtml)"));
  assert.match(emptyBranch, /return data;/);
  assert.doesNotMatch(emptyBranch, /update_checkout/);
  assert.match(checkoutJs, /typeof jluxeHaptic === "function"\) jluxeHaptic\(\)/);
  assert.match(checkoutJs, /function queueCheckoutCartRemoval\(key\)/);
  assert.match(checkoutJs, /function cancelCheckoutCartQuantityForRemoval\(key\)[\s\S]*?window\.clearTimeout\(state\.timer\)[\s\S]*?checkoutCartQuantityQueues\.delete\(key\)/);
  assert.match(checkoutJs, /function expediteCheckoutCartQuantityQueues\(\)/);
});

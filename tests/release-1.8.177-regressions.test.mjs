import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");

const checkoutJs = read("../assets/js/woocommerce.js");
const checkoutFields = read("../inc/woocommerce/checkout-fields.php");
const checkoutLogin = read("../inc/checkout-login.php");
const settings = read("../inc/theme-settings.php");
const cartButton = read("../woocommerce/cart/proceed-to-checkout-button.php");
const cart = read("../woocommerce/cart/cart.php");
const pay = read("../woocommerce/checkout/form-pay.php");
const guidance = "وارد کردن کد پستی ۱۰ رقمی باعث ارسال سریع‌تر و تحویل دقیق‌تر بسته می‌شود؛ اگر الان در دسترس ندارید، می‌توانید این کادر را خالی بگذارید.";
const placeholder = "کد پستی ۱۰ رقمی (برای ارسال دقیق‌تر)";

test("R1.8.177 postcode guidance stays optional and exact across checkout and saved-address modal", () => {
  const submitHandler = checkoutJs.slice(checkoutJs.indexOf('var postcodeIssue = selectedPostcodeIssue();', checkoutJs.indexOf('"submit"')));
  assert.match(submitHandler, /if \(postcodeIssue\)\s*\{[\s\S]*?setCheckoutStep\("address", false, false\);[\s\S]*?showPostcodeIssue\(postcodeIssue\)/);
  assert.match(checkoutJs, /postcode === "" \|\| \/\^\\d\{10\}\$\//);
  assert.match(checkoutFields, /\$fields\['billing'\]\['billing_postcode'\]\['required'\]\s*=\s*false/);
  assert.ok(checkoutFields.includes(placeholder));
  assert.ok(checkoutFields.includes(guidance));
  assert.match(checkoutFields, /\$fields\[ \$address_type \]\[ \$key \]\['required'\]\s*=\s*false/);
  assert.match(checkoutFields, /\$fields\[ \$address_type \]\[ \$key \]\['desc_tip'\]\s*=\s*false/);
  assert.ok(checkoutLogin.includes(`placeholder="${placeholder}"`));
  assert.ok(checkoutLogin.includes(`<p id="jluxe-new-address-postcode-help" class="jluxe-checkout-addresses__help">${guidance}</p>`));
});

test("R1.8.177 cart label defaults and non-destructive v35 migration are wired without replacing v34", () => {
  assert.match(settings, /const JLUXE_SETTINGS_VERSION = 35;/);
  assert.match(settings, /'cart_checkout_button'\s*=>\s*'ادامه — ورود آدرس'/);
  assert.match(settings, /'cart_coupon_apply'\s*=>\s*'اعمال کد'/);
  assert.match(settings, /function jluxe_migrate_settings_v34\( array \$settings \): array/);
  assert.match(settings, /function jluxe_migrate_settings_v35\( array \$settings \): array/);
  assert.match(settings, /'cart_checkout_button'\s*=>\s*'ثبت سفارش'[\s\S]*?'cart_coupon_apply'\s*=>\s*'اعمال تخفیف'/);
  assert.match(settings, /35\s*=>\s*'jluxe_migrate_settings_v35'/);
  assert.match(cartButton, /jluxe_cart_checkout_required_copy\( 'cart_checkout_button', 'ادامه — ورود آدرس' \)/);
  assert.match(cart, /jluxe_cart_checkout_required_copy\( 'cart_coupon_apply', 'اعمال کد' \)/);
});

test("R1.8.177 order-pay subtotal uses the shared product subtotal label", () => {
  assert.match(pay, /function_exists\( 'jluxe_cart_checkout_required_copy' \) \? jluxe_cart_checkout_required_copy\( 'cart_subtotal_label', 'قیمت کالاها' \) : 'قیمت کالاها'/);
  assert.doesNotMatch(pay, /<span>جمع جزء<\/span>/);
});

test("R1.8.177 theme release version metadata is synchronized", () => {
  const pkg = JSON.parse(read("../package.json"));
  const lock = JSON.parse(read("../package-lock.json"));
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[""].version, pkg.version);
  assert.ok(read("../style.css").includes(`Build: JLUXE ${pkg.version}`));
  assert.ok(read("../style.css").includes(`Version: ${pkg.version}`));
  assert.ok(read("../README.md").includes(`نسخهٔ این بستهٔ اصلاحی **${pkg.version}**`));
  assert.ok(read("../src/styles/route-product.css").includes(`--jluxe-product-route-release: "${pkg.version}"`));
  assert.match(checkoutFields, /global \$wp_version/);
  assert.match(checkoutFields, /'1\.8\.180'/);
});

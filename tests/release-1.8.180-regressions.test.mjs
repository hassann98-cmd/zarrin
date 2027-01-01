import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("wishlist persistence treats identical normalized metadata as a successful no-op", () => {
  const php = read("inc/storefront-personalization.php");
  const handler = php.slice(php.indexOf("function jluxe_rest_wishlist_update"), php.indexOf("/**", php.indexOf("function jluxe_rest_wishlist_update")));
  assert.match(handler, /false === update_user_meta\( \$user_id, JLUXE_WISHLIST_META_KEY, \$ids \)/);
  assert.match(handler, /\$ids !== jluxe_normalize_wishlist_product_ids\( get_user_meta\( \$user_id, JLUXE_WISHLIST_META_KEY, true \) \)/);
  const phpTests = read("tests/php/run.php");
  assert.match(phpTests, /R180 duplicate\/unchanged account wishlist returns success/);
});

test("Header account anchor and pending notice support custom account slugs and deduplicate badge targets", () => {
  const header = read("src/islands/Header.js");
  const notice = read("src/pending-order-notice.js");
  assert.match(header, /href: siteUrl\(y \? "dashboard" : "login"\),\s*"data-jluxe-account-link": ""/);
  for (const selector of ["[data-jluxe-account-link]", 'a[data-jluxe-header-grid="account"]', '[data-jluxe-header-grid="account"] a', 'a[href*="account"]']) {
    assert.ok(notice.includes(selector), `pending-order notice selects ${selector}`);
  }
  assert.match(notice, /\[\.\.\.new Set\(document\.querySelectorAll\(accountLinkSelector\)\)\]/);
});

test("custom-slug account links receive the unpaid-order badge in the browser", async () => {
  const dom = new JSDOM(`<!doctype html><html><body>
    <header><a data-jluxe-account-link href="/sign/">حساب</a></header>
    <aside data-jluxe-pending-global-notice data-ajax-url="/admin-ajax.php" hidden>
      <strong data-jluxe-pending-global-title></strong><span data-jluxe-pending-global-detail></span>
      <span data-jluxe-pending-global-timer hidden></span><a class="jluxe-pending-global-notice__link" href="/orders/">Order</a>
      <button data-jluxe-pending-global-dismiss></button>
    </aside></body></html>`, { url: "https://shop.test/sign/", runScripts: "outside-only" });
  const { window } = dom;
  window.fetch = async () => ({ ok: true, json: async () => ({ success: true, data: { has_pending: true, count: 2, guest_session: false, latest: { order_id: 501, expires_timestamp: 0, url: "/pay/501/" } } }) });
  window.eval(read("src/pending-order-notice.js"));
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  await new Promise((resolve) => window.setTimeout(resolve, 0));
  assert.equal(window.document.querySelector("[data-jluxe-account-link] [data-jluxe-pending-order-badge]")?.textContent, "۲");
  dom.window.close();
});

test("expired order-pay and the guest global notice use guest-authorized order URLs and initialize guest session first", () => {
  const php = read("inc/woocommerce/pending-order-recovery.php");
  const expired = php.slice(php.indexOf("function jluxe_pending_block_expired_pay_action"), php.indexOf("add_action( 'woocommerce_before_pay_action'"));
  const notice = php.slice(php.indexOf("function jluxe_pending_global_notice_ajax"), php.indexOf("function jluxe_pending_global_notice_mount"));
  assert.match(expired, /is_user_logged_in\(\) && \(int\) \$order->get_customer_id\(\) === \(int\) get_current_user_id\(\)/);
  assert.match(expired, /get_checkout_order_received_url\(\)/);
  assert.match(notice, /\$user_id < 1 && function_exists\( 'WC' \).*?WC\(\)->initialize_session\(\)/s);
  assert.match(notice, /'order_url'\s+=> \$user_id > 0 \? \$order->get_view_order_url\(\) : .*get_checkout_order_received_url/s);
});

test("guest review form avoids cacheable nonces while upload validation allows same-origin guests only", () => {
  const php = read("inc/reviews.php");
  const render = php.slice(php.indexOf("function jluxe_review_form_criteria"), php.indexOf("add_filter( 'woocommerce_product_review_comment_form_args'"));
  const save = php.slice(php.indexOf("function jluxe_save_review_photos"), php.indexOf("add_action( 'comment_post'"));
  const validator = php.slice(php.indexOf("function jluxe_validate_review_photo_file"), php.indexOf("function jluxe_review_photo_count_allowed"));
  assert.match(render, /if \( is_user_logged_in\(\) \) \{\s*\$field \.= wp_nonce_field/s);
  assert.match(save, /is_user_logged_in\(\) \? ! \$nonce_valid : \( ! \$nonce_valid && \( ! function_exists\( 'jluxe_security_request_is_same_origin' \) \|\| ! jluxe_security_request_is_same_origin\(\) \) \)/);
  for (const validation of ["is_uploaded_file", "wp_check_filetype_and_ext"]) assert.ok(save.includes(validation));
  assert.ok(validator.includes("getimagesize"));
  assert.ok(php.includes("jluxe_review_photo_count_allowed( $count, $max_count )"));
});

test("AI quote apply rejects non-POST, cross-origin, and rate-limited calls before reading only POST quote_id", () => {
  const php = read("inc/theme-settings-ai.php");
  const handler = php.slice(php.indexOf("function jluxe_ajax_apply_ai_quote"), php.indexOf("add_action( 'wp_ajax_jluxe_ai_apply_quote'"));
  assert.ok(handler.indexOf("$_SERVER['REQUEST_METHOD']") < handler.indexOf("jluxe_security_request_is_same_origin"));
  assert.ok(handler.indexOf("jluxe_security_request_is_same_origin") < handler.indexOf("ai_apply_quote_ip"));
  assert.ok(handler.indexOf("ai_apply_quote_ip") < handler.indexOf("$_POST['quote_id']"));
  assert.match(handler, /wp_send_json_error\( array\( 'message' => 'روش درخواست مجاز نیست\.' \), 405 \)/);
  assert.match(handler, /wp_send_json_error\( array\( 'message' => 'مبدأ درخواست مجاز نیست\.' \), 403 \)/);
  assert.match(handler, /wp_send_json_error\( array\( 'message' => 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید\.' \), 429 \)/);
  assert.doesNotMatch(handler, /\$_REQUEST\['quote_id'\]/);
  assert.match(read("assets/js/ai-assistant-enhance.js"), /referrerPolicy: "same-origin", cache: "no-store"/);
});

test("AI test-connection protects saved admin passwords and provider calls validate destinations", () => {
  const ai = read("inc/theme-settings-ai.php");
  const stream = read("inc/ai-stream.php");
  const secrets = read("inc/theme-settings-secrets.php");
  assert.ok(secrets.includes("function jluxe_secret_is_current_login_password"));
  assert.match(ai, /jluxe_secret_is_current_login_password\( \$posted_key \)/);
  assert.doesNotMatch(ai, /jluxe_secret_is_login_autofill/);
  assert.match(ai, /function jluxe_ai_validate_remote_url\( string \$url \): bool/);
  assert.match(ai, /'https' !== \$scheme && ! \( \$allow_local && 'http' === \$scheme \)/);
  assert.match(ai, /wp_http_validate_url\( \$url \)/);
  assert.match(ai, /function jluxe_ai_remote_post/);
  assert.equal((ai.match(/\$response = jluxe_ai_remote_post\(/g) || []).length, 2);
  assert.match(stream, /jluxe_ai_validate_remote_url\( \$url \).*?array\( 'status' => 400 \)/s);
  assert.ok(stream.indexOf("jluxe_ai_validate_remote_url( $url )") < stream.indexOf("curl_init( $url )"));
  const phpTests = read("tests/php/run.php");
  assert.match(phpTests, /R180 SSRF validation rejects loopback/);
});

test("Mobile Admin API counts failed credentials only, preserves Basic and query compatibility, and no-stores query auth", () => {
  const source = read("inc/mobile-app-api.php");
  const permission = source.slice(source.indexOf("function jluxe_mobile_app_can_manage"), source.indexOf("add_action( 'rest_api_init'"));
  assert.match(permission, /get_param\( 'consumer_key' \)/);
  assert.match(permission, /get_param\( 'consumer_secret' \)/);
  assert.match(permission, /base64_decode\( substr\( \$auth_header, 6 \), true \)/);
  assert.match(permission, /jluxe_mobile_app_auth_ip_is_limited\(\)/);
  assert.match(permission, /jluxe_mobile_app_record_auth_failure\(\)/);
  assert.match(source, /jluxe_security_rate_limit\( 'mobile_app_auth_fail_ip', jluxe_mobile_app_auth_ip\(\), 15, 15 \* MINUTE_IN_SECONDS \)/);
  assert.match(source, /get_query_params\(\)/);
  assert.match(source, /Cache-Control: no-store, private, max-age=0/);
  assert.match(source, /wp_set_current_user\( \$user_id \)/);
});

test("OTP idempotent option writes are compared with stored value; variation reset restores parent SKU", () => {
  const sms = read("inc/theme-settings-sms.php");
  assert.equal((sms.match(/! update_option\( \$key, \$record, false \) && get_option\( \$key \) !== \$record/g) || []).length, 2);
  const js = read("assets/js/woocommerce.js");
  const gallery = js.slice(js.indexOf("function jluxeBindClassicVariationGallery"), js.indexOf("function jluxeBindQtyAvailability"));
  assert.match(gallery, /updateVariationSku\("", true\)/);
  assert.match(gallery, /display\.getAttribute\("data-parent-sku"\)/);
  assert.match(gallery, /reset_data\.jluxeClassicGallery hide_variation\.jluxeClassicGallery/);
});

test("dead product-video and homepage-exclusion fallbacks are removed", () => {
  assert.match(read("inc/seo-geo.php"), /\$video = function_exists\( 'jluxe_get_product_gallery_video' \) \? jluxe_get_product_gallery_video/);
  assert.doesNotMatch(read("inc/seo-geo.php"), /jluxe_product_gallery_video/);
  assert.doesNotMatch(read("inc/homepage/homepage-backup.php"), /jluxe_sync_homepage_banner_exclusions/);
  assert.doesNotMatch(read("inc/theme-settings-admin.php"), /jluxe_sync_homepage_banner_exclusions/);
});

test("1.8.180 version metadata is aligned", () => {
  const version = JSON.parse(read("package.json")).version;
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(JSON.parse(read("package-lock.json")).version, version);
  assert.ok(read("style.css").includes(`Build: JLUXE ${version}`));
  assert.ok(read("style.css").includes(`Version: ${version}`));
  assert.ok(read("README.md").includes(`نسخهٔ این بستهٔ اصلاحی **${version}**`));
  assert.ok(read("src/styles/route-product.css").includes(`--jluxe-product-route-release: "${version}"`));
  assert.match(read("inc/woocommerce/checkout-fields.php"), /'1\.8\.180'/);
});

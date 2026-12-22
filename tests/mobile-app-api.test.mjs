import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../inc/mobile-app-api.php', import.meta.url), 'utf8');

test('mobile API accepts only valid WooCommerce keys from request parameters or Basic Auth', () => {
  const start = source.indexOf('function jluxe_mobile_app_can_manage(');
  const end = source.indexOf("\n}\n\nadd_action( 'rest_api_init'", start);
  assert.ok(start >= 0 && end > start, 'the route permission callback accepts a REST request');
  const permission = source.slice(start, end);

  assert.match(permission, /function jluxe_mobile_app_can_manage\( WP_REST_Request \$request \): bool/);
  assert.match(permission, /\$request->get_param\( 'consumer_key' \)/);
  assert.match(permission, /\$request->get_param\( 'consumer_secret' \)/);
  assert.match(permission, /base64_decode\( substr\( \$auth_header, 6 \), true \)/);
  assert.match(permission, /wc_api_hash\( \$consumer_key \)/);
  assert.match(permission, /hash_equals\( \(string\) \$key_row->consumer_secret, \$consumer_secret \)/);
  assert.match(permission, /if \( \$is_write && ! in_array\( \$perms, array\( 'write', 'read_write' \), true \) \)/);
  assert.match(permission, /user_can\( \$user_id, 'manage_woocommerce' \)/);
  assert.match(permission, /wp_set_current_user\( \$user_id \)/);
});

test('announcement-bar REST updates use the canonical theme option and clear the static settings cache before responding', () => {
  const start = source.indexOf('function jluxe_rest_update_announcement_bar(');
  const end = source.indexOf('\n}', start);
  assert.ok(start >= 0 && end > start, 'the announcement-bar updater exists');
  const updater = source.slice(start, end);

  assert.match(updater, /\$option_key\s*=\s*defined\( 'JLUXE_SETTINGS_OPTION' \) \? JLUXE_SETTINGS_OPTION : 'jluxe_theme_settings';/);
  assert.doesNotMatch(updater, /JLUXE_THEME_SETTINGS_OPTION/);
  assert.match(updater, /jluxe_update_settings_section\( 'announcement_bar', \$bar \);/);
  assert.match(updater, /update_option\( \$option_key, \$settings, false \);/, 'the legacy fallback remains available when the standard settings writer is absent');
});

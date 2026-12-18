import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../inc/mobile-app-api.php', import.meta.url), 'utf8');

test('announcement-bar REST updates use the canonical theme option and clear the static settings cache before responding', () => {
  const start = source.indexOf('function jluxe_rest_update_announcement_bar(');
  const end = source.indexOf('\n}', start);
  assert.ok(start >= 0 && end > start, 'the announcement-bar updater exists');
  const updater = source.slice(start, end);

  assert.match(updater, /\$option_key\s*=\s*defined\( 'JLUXE_SETTINGS_OPTION' \) \? JLUXE_SETTINGS_OPTION : 'jluxe_theme_settings';/);
  assert.doesNotMatch(updater, /JLUXE_THEME_SETTINGS_OPTION/);
  assert.match(updater, /update_option\( \$option_key, \$settings, false \);\s*if \( function_exists\( 'jluxe_get_theme_settings' \) \) \{\s*jluxe_get_theme_settings\( true \);\s*\}/);
});

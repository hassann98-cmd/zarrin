import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('hero button colors stay empty by default, center positioning is physical, and hero design patches continue', () => {
  const admin = read('inc/homepage/admin-editor.php');
  const heroFields = admin.slice(admin.indexOf('function jluxe_render_hero_item_fields'), admin.indexOf('/**\n * برچسبِ فارسیِ هر یک از ۵ اسلاتِ ثابت'));
  assert.match(heroFields, /jluxe_hb_field_color_alpha\( \$hero_prefix, 'button_color'/);
  assert.match(heroFields, /jluxe_hb_field_color_alpha\( \$hero_prefix, 'button_text_color'/);
  assert.doesNotMatch(heroFields, /jluxe_hb_field_color\(/);
  const homeCss = read('src/styles/route-home.css');
  assert.match(homeCss, /\.jluxe-hero__content\[data-x-desktop="center"\] \{ left: 50%; right: auto;[^}]*transform: translateX\(-50%\);/);
  assert.match(homeCss, /\.jluxe-hero__content\[data-x-mobile="center"\] \{ left: 50%; right: auto;[^}]*transform: translateX\(-50%\);/);
  const preview = read('assets/js/builder-preview.js');
  const applyPatch = preview.slice(preview.indexOf(' function applyPatch(node,'), preview.indexOf('\n doc.addEventListener(\'DOMContentLoaded\''));
  assert.match(applyPatch, /if\(node\.type==='hero'\)patchHeroSlides\(host,node\);[\s\S]*?var target=/);
  assert.doesNotMatch(applyPatch, /if\(node\.type==='hero'\)\{patchHeroSlides\(host,node\);[^}]*return;/);
});

test('Chrome live patching, editor sync, empty-array schemas, and canvas selection retain expected behavior', () => {
  const app = read('assets/js/visual-builder-v2.js');
  assert.match(app, /chromeState = T\.copy\(config\.liveChrome \|\| chromeState\)/);
  assert.match(app, /changedAreas\.join\('\\n• '\)/);
  assert.match(app, /event\.data\.type === 'select-chrome'[\s\S]*?expandSidebar\(\); selectChrome\(/);
  assert.match(app, /function uniqueChromeMenuId\(existing\)[\s\S]*?existing\.some\(function\(item\)\{return item&&item\.id===id;\}\)/);
  assert.match(app, /if\(key==='header_nav\.items'\)return \{id:uniqueChromeMenuId\(existing\),type:'link',label:'',url:'',icon:'',children:\[\]\}/);
  assert.match(app, /arrayPath\.join\('\.'\)==='header_nav\.items'[\s\S]*?newArrayItem\.id=uniqueChromeMenuId\(arrayValue\)/);
  assert.match(app, /header_nav\\\.items\\\.\\d\+\\\.children[\s\S]*?return \{label:'',url:'',icon:'',svg:''\}/);
  assert.match(app, /footer\\\.link_columns\\\.\\d\+\\\.links[\s\S]*?return \{label:'',url:'',icon:''\}/);
  assert.match(app, /key==='footer\.trust_badges'[\s\S]*?return \{html:'',link:''\}/);
  assert.match(app, /key==='header\.trending_searches'[\s\S]*?return ''/);
  assert.match(app, /prototype=arrayValue\.length\?arrayValue\[arrayValue\.length-1\]:defaultChromeArrayItem\(arrayPath,arrayValue\)/);
  assert.match(app, /fixedArray=\['footer\.feature_cards','footer\.link_columns','footer\.background\.gradient_colors'\]/);
  assert.match(app, /if\(fixedArray&&action===2\)b\.hidden=true/);
  assert.match(app, /addArrayItem\.hidden=fixedArray/);
  const chromeInput = app.slice(app.indexOf(' function chromeInput(event)'), app.indexOf(' async function selectChrome'));
  assert.match(chromeInput, /peer\.type==='color'[\s\S]*?peer\.value=\/\^#\[a-f0-9\]\{6\}\$\/i\.test\(String\(value\)\)/);
  assert.match(chromeInput, /peer\.type==='text'\)\{peer\.value=String\(value\);\}/);
  assert.match(app, /if \(el\.dataset\.jbChromeClear\)[\s\S]*?clearPicker\.value='#ffffff'/);

  const preview = read('assets/js/builder-preview.js');
  assert.match(preview, /section==='header'\?\{background_color:'--jluxe-header-background',text_color:'--jluxe-header-text',nav_background_color:'--jluxe-header-nav-background',nav_text_color:'--jluxe-header-nav-text',nav_hover_color:'--jluxe-header-nav-hover'\}/);
  assert.match(preview, /solid_color:'--jvb-footer-bg'/);
  assert.match(preview, /background-color:var\(--jvb-announcement-bg,[^}]+!important;color:var\(--jvb-announcement-text,[^}]+!important/);
  assert.match(preview, /#jluxe-footer-root\[data-jvb-chrome-patch\]\{background-color:var\(--jvb-footer-bg,inherit\)!important;color:var\(--jvb-footer-text,inherit\)!important\}/);
  assert.match(preview, /#jluxe-announcement-bar:hover,#masthead:hover,#jluxe-footer-root:hover\{outline:2px dashed #2563eb/);
  assert.match(preview, /#jluxe-announcement-bar\[data-jb-chrome-selected\],#masthead\[data-jb-chrome-selected\],#jluxe-footer-root\[data-jb-chrome-selected\]/);
});

test('standalone header settings respond to classic color controls and non-sticky header color tokens', () => {
  const admin = read('assets/js/theme-settings-admin.js');
  const css = read('assets/css/theme-settings-admin.css');
  const storefront = read('src/styles/storefront.css');
  assert.match(admin, /target\.closest\('\.jluxe-hb-section, \.jluxe-settings-page, form'\)/);
  assert.match(css, /\.jluxe-settings-page \.jvb-color-field/);
  assert.match(css, /\.jluxe-settings-page \.jvb-color-field input\[type=color\]/);
  assert.match(storefront, /#masthead \.jluxe-header-bar,[\s\S]*?#masthead \.jluxe-header-bar-sticky\s*\{\s*background-color: var\(--jluxe-header-background,[\s\S]*?color: var\(--jluxe-header-text/);
});

test('plugin upload replay guard handles plugin overwrite types, capability, nonce, and clean landing page', () => {
  const guard = read('inc/theme-upload-overwrite-guard.php');
  assert.match(guard, /'upload-plugin' => array\( 'type' => 'plugin', 'field' => 'pluginzip', 'capability' => 'upload_plugins', 'nonce' => 'plugin-upload', 'overwrites' => array\( 'update-plugin', 'downgrade-plugin' \), 'page' => 'plugins\.php' \)/);
  assert.match(guard, /jluxe_is_theme_upload_prefetch_request\(\)[\s\S]*?status_header\( 403 \);/);
  assert.match(guard, /wp_verify_nonce\( \(string\) \$nonce, \$config\['nonce'\] \)/);
  assert.match(guard, /jluxe_record_completed_theme_upload_overwrite[\s\S]*?\$config\['overwrites'\]/);
  assert.match(guard, /admin_url\( \$config\['page'\] \)/);
  assert.match(guard, /'upload_plugins'/);
});

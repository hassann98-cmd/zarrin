import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const admin = read('../inc/theme-settings-admin.php');
const importExport = read('../inc/theme-settings-import-export.php');
const settingsRender = read('../inc/theme-settings-render.php');
const homepage = read('../inc/theme-settings-homepage.php');
const editor = read('../assets/js/visual-builder-v2.js');
const preview = read('../assets/js/builder-preview.js');

test('R162 cache invalidation covers every frontend settings section and import/reset call the shared full-page purge', () => {
  const sections = ['homepage','header','header_nav','footer','announcement_bar','colors','typography','visual_design','identity','mobile','product_card','product_page','shop','cart_checkout','categories_page','contact','social','info_pages','guide_pages','faq','performance','custom_code','ai_assistant','seo'];
  assert.ok(admin.includes(`array( '${sections.join("', '")}' )`));
  assert.match(admin, /function jluxe_purge_theme_page_caches\(\): void\s*\{[\s\S]*?do_action\( 'litespeed_purge_all' \);[\s\S]*?rocket_clean_domain[\s\S]*?w3tc_flush_all[\s\S]*?wp_cache_clear_cache/);
  assert.match(importExport, /jluxe_get_theme_settings\( true \);[\s\S]*?jluxe_purge_theme_page_caches\(\);\s*return 'imported'/);
  assert.match(importExport, /jluxe_set_ai_api_key\( '' \);[\s\S]*?jluxe_purge_theme_page_caches\(\);\s*return 'reset'/);
});

test('R162 performance form submits an explicit marker so an all-unchecked save reaches the PHP sanitizer', () => {
  const section = settingsRender.slice(settingsRender.indexOf('id="jluxe-sec-performance"'), settingsRender.indexOf('id="jluxe-sec-custom-code"'));
  assert.match(section, /<input type="hidden" name="performance\[_submitted\]" value="1"\s*\/>/);
  assert.match(admin, /function jluxe_handle_advanced_combined_save\(\): \?string\s*\{[\s\S]*?if \( isset\( \$_POST\['performance'\] \) \)/);
});

test('R162 mobile-contact reset restores both contact and social settings to defaults', () => {
  const handler = admin.slice(admin.indexOf('function jluxe_handle_mobile_contact_combined_save'), admin.indexOf('/**', admin.indexOf('function jluxe_handle_mobile_contact_combined_save')));
  assert.ok(handler.includes("if ( ! empty( $_POST['jluxe_reset_section'] )"));
  assert.ok(handler.includes("jluxe_update_settings_section( 'social', $defaults['social'] );"));
  assert.ok(handler.includes("} elseif ( isset( $_POST['social'] )"));
});

test('R162 advanced schedule and custom-class edits force a PHP-rendered preview reload', () => {
  assert.match(editor, /\['schedule_start','schedule_end','class_name'\]\.some\(function\(key\)\{return \(before\.design\|\|\{\}\)\[key\] !== \(after\.design\|\|\{\}\)\[key\];\}\)\) return false/);
});

test('R162 Chrome labels cover all requested announcement, header-nav, and footer controls', () => {
  const expected = {
    desktop_height_px:'ارتفاع دسکتاپ (px)', image_alt:'متن جایگزین تصویر', image_desktop_max_height_px:'حداکثر ارتفاع تصویر دسکتاپ (px)',
    ticker_cycle_gap_ms:'مکث بین دورها (میلی‌ثانیه)', ticker_effect:'افکت حرکت پیام', ticker_inter_message_gap_ms:'فاصلهٔ بین پیام‌ها (میلی‌ثانیه)',
    ticker_label_enabled:'نمایش برچسب نوار', ticker_layout:'چیدمان نوار', ticker_logo_enabled:'نمایش لوگو در نوار', ticker_logo_frame:'قاب لوگو',
    ticker_logo_id:'شناسهٔ لوگوی نوار', ticker_message_duration_ms:'مدت نمایش هر پیام (میلی‌ثانیه)', ticker_texture:'بافت پس‌زمینه', ticker_theme:'تم رنگی نوار',
    categories_mega_menu:'مگامنو دسته‌بندی‌ها', accent_color:'رنگ تأکید', border_color:'رنگ حاشیه', duration_ms:'مدت انیمیشن (میلی‌ثانیه)',
    hover_background_color:'پس‌زمینه هنگام هاور', hover_text_color:'رنگ متن هنگام هاور', icon_background_color:'پس‌زمینهٔ آیکون', icon_color:'رنگ آیکون', icon_svg:'کد SVG آیکون',
    panel_accent_color:'رنگ تأکید پنل', panel_background_color:'پس‌زمینهٔ پنل', panel_border_color:'حاشیهٔ پنل', panel_text_color:'رنگ متن پنل',
    copyright:'متن کپی‌رایت', feature_cards_icon_color:'رنگ آیکون کارت‌های مزیت', link_columns:'ستون‌های پیوند', links:'پیوندها',
    show_gradient_strip:'نمایش نوار گرادیان پایین', trust_badges:'نمادهای اعتماد', trust_badges_title:'عنوان بخش نمادها'
  };
  for (const [key,label] of Object.entries(expected)) assert.ok(editor.includes(`${key}:'${label}'`), `missing Persian Chrome label: ${key}`);
  assert.match(editor, /path\[0\]==='header_nav'&&path\[1\]==='items'&&\/\^\\d\+\$\/.test\(String\(path\[2\]\)\)&&\['id','type'\]\.includes\(child\)\)return/);
});

test('R162 optional builder chrome elements are null-guarded and inline radius CSS covers all requested home components', () => {
  assert.match(editor, /var nodeActions=root\.querySelector\('\[data-jb-node-actions\]'\); if\(nodeActions\)nodeActions\.hidden/);
  assert.match(editor, /var emptyState=root\.querySelector\('\[data-jb-empty\]'\); if\(emptyState\)emptyState\.hidden/);
  assert.match(editor, /var frameLoading=root\.querySelector\('\[data-jb-frame-loading\]'\); if\(frameLoading\)frameLoading\.hidden/);
  assert.match(editor, /var loadingNode=root\.querySelector\('\[data-jb-frame-loading\]'\); if\(loadingNode\)loadingNode\.hidden/);
  assert.match(editor, /var sidebarLabel=el\.querySelector\('span'\); if\(sidebarLabel\)sidebarLabel\.textContent/);
  const inlineCss = homepage.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] || '';
  const dom = new JSDOM(`<style>${inlineCss}</style>`);
  const css = dom.window.document.querySelector('style').textContent;
  for (const selector of ['.jluxe-category-grid-ref','.jluxe-tabbed-products','.jbb-promo-card','.jbb-icon-box','.jbb-faq','.jbb-stats','.jbb-testimonials','.jbb-lookbook']) {
    assert.ok(css.includes(`.jluxe-designed-section.jluxe-design-custom-radius ${selector}`), `inline PHP CSS missing ${selector}`);
  }
  dom.window.close();
});

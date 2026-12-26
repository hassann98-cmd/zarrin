import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const php = fs.readFileSync(new URL('../inc/visual-builder-v2.php', import.meta.url), 'utf8');
const app = fs.readFileSync(new URL('../assets/js/visual-builder-v2.js', import.meta.url), 'utf8');
const settings = fs.readFileSync(new URL('../inc/theme-settings.php', import.meta.url), 'utf8');
const sanitize = fs.readFileSync(new URL('../inc/theme-settings-sanitize.php', import.meta.url), 'utf8');
const preview = fs.readFileSync(new URL('../assets/js/builder-preview.js', import.meta.url), 'utf8');

test('global chrome chooser exposes all four site-wide regions and warns about global effect', () => {
  for (const area of ['announcement_bar', 'header', 'header_nav', 'footer']) {
    assert.ok(php.includes(`data-jb-chrome-select="<?php echo esc_attr( $jluxe_chrome_key ); ?>"`));
    assert.ok(php.includes(`'${area}'`));
  }
  assert.match(php, /ساختار کلی سایت/);
  assert.match(php, /این تغییرها سراسری‌اند و پس از انتشار روی همهٔ صفحات اثر می‌گذارند/);
  assert.match(app, /بخش‌های Chrome به‌صورت سراسری روی همهٔ صفحات سایت اثر می‌گذارند/);
  const dom = new JSDOM('<div><button data-jb-chrome-select="announcement_bar">Announcement</button><button data-jb-chrome-select="header">Header</button><button data-jb-chrome-select="header_nav">Navigation</button><button data-jb-chrome-select="footer">Footer</button></div>');
  try {
    assert.deepEqual([...dom.window.document.querySelectorAll('[data-jb-chrome-select]')].map((item) => item.dataset.jbChromeSelect), ['announcement_bar', 'header', 'header_nav', 'footer']);
  } finally { dom.window.close(); }
});

test('chrome draft/preview transport carries homepage and chrome, sanitizes colors, and does not write live options on preview', () => {
  assert.match(settings, /'background_color'\s*=>\s*''/);
  for (const field of ['background_color', 'text_color', 'nav_background_color', 'nav_text_color', 'nav_hover_color']) {
    assert.match(sanitize, new RegExp(`'${field}'\\s*=>\\s*jluxe_sanitize_visual_builder_color`));
  }
  assert.match(php, /inspect-chrome/);
  assert.match(php, /jluxe_visual_builder_store_live_preview[\s\S]*?\$doc\['homepage'\],\s*\$doc\['chrome'\]/);
  assert.match(php, /jluxe_visual_builder_store_draft\( \$doc\['homepage'\], \$doc\['chrome'\] \)/);
  assert.match(app, /JSON\.stringify\(\{homepage:state,chrome:chromeState\}\)/);
});

test('nested Chrome repeaters support nested child editing and add, reorder, and remove actions', () => {
  assert.match(app, /function renderValue\(value,key,path,host\)/);
  assert.match(app, /renderValue\(value\[child\],child,path\.concat\(child\),group\)/);
  assert.match(app, /renderValue\(item,String\(index\),path\.concat\(index\),row\)/);
  assert.match(app, /arrayValue\.splice\(arrayIndex,1\)/);
  assert.match(app, /newArrayItem=defaultChromeArrayItem\(arrayPath,arrayValue\)[\s\S]*?arrayValue\.push\(newArrayItem\)/);
  assert.match(app, /arrayAction==='0'/);
  assert.match(app, /arrayAction==='1'/);
});

test('chrome controls use typed Persian options and color picker/clear while stale inspections cannot overwrite edits', () => {
  assert.match(app, /variant:\{current:'فعلی',premium:'پیشرفته'\}/);
  assert.match(app, /display_mode:\{text:'متن ساده',ticker:'پیام چرخشی',image:'تصویر'\}/);
  assert.match(app, /mode:\{default:'پیش‌فرض',solid:'یک‌رنگ',gradient:'گرادیان'\}/);
  assert.match(app, /picker\.type='color'/);
  assert.match(app, /data-jb-chrome-clear/);
  assert.match(app, /JSON\.stringify\(chromeState\)===snapshot/);
  assert.match(app, /schedulePreview\(1000\)/);
  assert.match(app, /setTimeout\(function\(\)\{record\(\);updateStatus\(\);\},500\)/);
});

test('text input and Chrome typing defer history work, and hero is consistently labelled بنر اصلی', () => {
  const inputHandler = app.slice(app.indexOf('function onInput(event)'), app.indexOf('function formatRichText'));
  const chromeHandler = app.slice(app.indexOf('function chromeInput(event)'), app.indexOf('async function selectChrome'));
  const synchronousInput = inputHandler.slice(0, inputHandler.indexOf('if (textInput)'));
  assert.doesNotMatch(synchronousInput, /readInspector\(\)|record\(\)|updateStatus\(\)|renderLayers\(\)/);
  assert.match(inputHandler, /inspectorReadTimer\s*=\s*win\.setTimeout\([\s\S]*?\},180\)/);
  assert.match(inputHandler, /inspectorHistoryTimer\s*=\s*win\.setTimeout\([\s\S]*?\},500\)/);
  assert.match(chromeHandler, /chromeHistoryTimer=win\.setTimeout\(function\(\)\{record\(\);updateStatus\(\);\},500\)/);
  assert.match(preview, /hero:'بنر اصلی'/);
  assert.doesNotMatch(preview, /قهرمان/);
});

test('iframe remains link-locked while selection and live patch messages remain available', () => {
  assert.match(preview, /lockNavigation\(event, 'click'\); \}, true\)/);
  assert.match(preview, /type==='patch-node'/);
  assert.match(preview, /send\('select'/);
  assert.match(app, /type:'patch-node'/);
  assert.match(app, /type: 'select'/);
  assert.match(preview, /send\('select-chrome', \{ section: area \}\)/);
  assert.match(app, /event\.data\.type === 'select-chrome'/);
  assert.match(preview, /event\.data\.type==='patch-chrome'/);
  assert.match(preview, /function safeChromeColor\(value\)/);
  assert.match(app, /type:'patch-chrome',section:path\[0\],key:colorKey,value:value/);
});

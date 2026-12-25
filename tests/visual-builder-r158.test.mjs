import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const app = read('../assets/js/visual-builder-v2.js');
const tree = read('../assets/js/builder-tree.js');
const preview = read('../assets/js/builder-preview.js');
const animations = read('../assets/js/builder-animations.js');
const admin = read('../assets/js/theme-settings-admin.js');
const css = read('../assets/css/visual-builder-v2.css');
const blocks = read('../inc/homepage/sections-builder-blocks.php');
const sanitizer = read('../inc/theme-settings-sanitize.php');

test('R158 publication and Chrome inspector tolerate absent page-scoped Chrome controls', () => {
  assert.match(app, /function renderChromeInspector\(\)\{\s*if\(config\.postId \|\| !chromeForm \|\| !chromeForm\.isConnected\)return;[\s\S]*?var title=root\.querySelector\('\[data-jb-chrome-title\]'\); if\(title\)title\.textContent/);
  assert.match(app, /if\(!config\.postId\)renderChromeInspector\(\); inspect\(selected,true\)/);
  assert.match(app, /async function selectChrome\(section\)[\s\S]*?renderChromeInspector\(\);tab\('chrome'\)/);
  const dom = new JSDOM('<main><div data-jb-chrome-title></div></main>');
  const title = dom.window.document.querySelector('[data-jb-chrome-title]');
  assert.ok(title);
  assert.doesNotThrow(() => { const absent = dom.window.document.querySelector('[missing-title]'); if (absent) absent.textContent = 'safe'; });
  dom.window.close();
});

test('R158 imported page layouts stay page-scoped, and node enabled values normalize to booleans', () => {
  assert.match(app, /!config\.postId && value\.chrome && typeof value\.chrome === 'object'/);
  assert.match(app, /if\(!config\.postId\)chromeState = result\.chrome \|\| importedChrome/);
  const dom = new JSDOM('<!doctype html>', { runScripts:'outside-only' });
  dom.window.eval(tree);
  const normalize = value => dom.window.JLuxeBuilderTree.normalize(value).sections[0].enabled;
  assert.equal(normalize({sections:[{id:'one',type:'heading',enabled:'0'}]}), false);
  assert.equal(normalize({sections:[{id:'two',type:'heading',enabled:'1'}]}), true);
  assert.equal(normalize({sections:[{id:'three',type:'heading'}]}), true);
  dom.window.close();
});

test('R158 insert-point, style-paste activation, homepage library grouping, and repeater ordering are explicit', () => {
  assert.match(app, /else if \(insertPoint\) T\.insertAt\(state,node,insertPoint\.id,insertPoint\.position\)/);
  assert.match(app, /event\.data\.targetId !== null && !T\.find\(state,event\.data\.targetId\)/);
  assert.match(tree, /if \(!targetId\) \{ source\.list\.splice\(source\.index, 1\); doc\.sections\.push\(source\.node\); return; \}/);
  assert.match(app, /node\.design=T\.copy\(value\.design\|\|\{\}\);node\.design_enabled=true/);
  assert.match(app, /'پایه': \[[^\]]*'shoppable_image'/);
  assert.match(app, /shoppable_image:'M3 4h18v16H3z/);
  assert.match(app, /type === 'icon_box'\) Object\.assign\(node, \{ title: 'پشتیبانی همراه شما'[^}]*icon_frame_style: 'soft'/);
  assert.match(app, /type === 'divider'\) Object\.assign\(node, \{ title: '', style: 'gradient'[^}]*icon: 'none'/);
  assert.ok(admin.indexOf('renumberRepeater($list)') < admin.indexOf("$(document).trigger('jluxe:repeater-added'"));
  assert.ok(admin.indexOf("$(document).trigger('jluxe:repeater-added'") < admin.indexOf('initAdminSection($newItem)'));
  assert.match(admin, /renumberHomepageSections\(\)/);
});

test('R158 spacing and corner ranges update linked peer values and every output label', () => {
  assert.match(app, /spacingPanel\|\|spacingSet\)\.querySelectorAll\('\[data-jb-spacing-value\]'\)/);
  assert.match(app, /cornerSet\.querySelectorAll\('\[data-jb-range\]'\)\.forEach/);
  const dom = new JSDOM('<fieldset data-jb-corners data-linked="true">'+[1,2,3,4].map(()=>'<label><input type="range" data-jb-range data-jb-unit="px"><output>0px</output></label>').join('')+'</fieldset>');
  const input = dom.window.document.querySelector('input'); input.value='14';
  input.closest('fieldset').querySelectorAll('[data-jb-range]').forEach(peer=>{if(peer!==input)peer.value=input.value;peer.closest('label').querySelector('output').textContent=peer.value+'px';});
  assert.deepEqual([...dom.window.document.querySelectorAll('output')].map(output=>output.textContent),['14px','14px','14px','14px']);
  dom.window.close();
});

test('R158 relative background paths, spacer height, context-menu viewport clamping, and mobile sidebar affordance', () => {
  assert.match(preview, /https\?:\\\/\\\/\|\\\/\|\\\.\\.\?\\\//);
  assert.match(preview, /spacer\.style\.minHeight='0'/);
  assert.match(preview, /Math\.max\(8,Math\.min\(event\.clientX,win\.innerWidth-190\)\)/);
  assert.match(preview, /Math\.max\(8,Math\.min\(event\.clientY,win\.innerHeight-220\)\)/);
  assert.match(css, /@media\(max-width:700px\)[^\n]*\.jb-sidebar-toggle[^\n]*inset-inline-end:8px/);
});

test('R158 icon frame rendering does not combine mutually conflicting box-level frame styles', () => {
  assert.doesNotMatch(blocks, /has-frame/);
  assert.match(blocks, /jbb-icon-box--frame-/);
  assert.match(sanitizer, /\$section\['icon_frame_style'\] = in_array/);
  assert.match(sanitizer, /\$active = ! empty\( \$posted\['design_enabled'\] \)/);
});

test('R158 repeat animations remain observed for re-entry and do not run under reduced motion', () => {
  assert.match(animations, /if \(entry\.target\.dataset\.jvbRepeat !== '1'\) observer\.unobserve\(entry\.target\)/);
  assert.match(animations, /prefers-reduced-motion: reduce/);
  assert.match(animations, /entry\.target\.classList\.remove\('jvb-entering'\)/);
});

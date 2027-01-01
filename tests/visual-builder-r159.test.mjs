import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const app = read('../assets/js/visual-builder-v2.js');
const preview = read('../assets/js/builder-preview.js');
const admin = read('../assets/js/theme-settings-admin.js');
const animations = read('../assets/js/builder-animations.js');
const catalog = read('../inc/homepage/sections-catalog.php');
const sanitizer = read('../inc/theme-settings-sanitize.php');
const homeCss = read('../src/styles/route-home.css');
const headerCss = read('../src/styles/sitewide-design.css');

function bootAnimation(t) {
 const dom = new JSDOM('<!doctype html><html><body><section data-jvb-animation="fade-up" data-jvb-repeat="1"></section></body></html>', {runScripts:'outside-only'});
 const {window}=dom, node=window.document.querySelector('[data-jvb-animation]');
 window.matchMedia=()=>({matches:false,addEventListener(){}});
 window.IntersectionObserver=class {constructor(callback){this.callback=callback;window.__observer=this;}observe(){}disconnect(){}};
 window.eval(animations);
 t.after(()=>window.close());
 return {window,node,observer:window.__observer};
}

test('R159 bad early preset handler is gone; the confirmed preset dispatcher performs the real transaction', () => {
 assert.doesNotMatch(app, /var presetButton=event\.target\.closest\('\[data-jb-apply-preset\]'\)/);
 assert.match(app, /if \(el\.dataset\.jbApplyPreset\)[\s\S]*?win\.confirm\([\s\S]*?transaction\(function \(\) \{ state = T\.normalize\(preset\.homepage\); \}\)/);
});

test('R159 icon_box and divider have exactly one complete, non-conflicting add default each', () => {
 const add=app.slice(app.indexOf('function add(type, preset'),app.indexOf('function schedulePreview',app.indexOf('function add(type, preset')));
 assert.equal((add.match(/type === 'icon_box'\) Object\.assign/g)||[]).length,1);
 assert.equal((add.match(/type === 'divider'\) Object\.assign/g)||[]).length,1);
 assert.match(add, /title: 'پشتیبانی همراه شما', description: 'پاسخ‌گوی پرسش‌های شما در تمام مراحل خرید\.', icon: 'shield', icon_color: '#7E0820', icon_size: 40, icon_image_id: 0, frame: false, icon_frame_style: 'soft', icon_motion: 'none', layout: 'top'/);
 assert.match(add, /title: '', style: 'gradient', width: 80, thickness: 2, color: '#94A3B8', icon: 'none'/);
});

test('R159 category showcase preserves row layout and recalculates both mobile dimensions', () => {
 assert.match(preview, /classList\.toggle\('jluxe-category-showcase-v2--desktop-grid',\(node\.layout\|\|'grid'\)==='grid'&&liveDesktopColumns>0\)/);
 assert.match(preview, /--jluxe-mobile-card-width/);
 assert.match(preview, /--jluxe-mobile-image-size/);
});

test('R159 repeater is renamed before the repeater-added event and Select2 initialization', () => {
 const append=admin.indexOf('$list.append($newItem)');
 const renumber=admin.indexOf('renumberRepeater($list)',append);
 const notify=admin.indexOf("$(document).trigger('jluxe:repeater-added'",append);
 const init=admin.indexOf('initAdminSection($newItem)',append);
 assert.ok(append>=0&&append<renumber&&renumber<notify&&notify<init);
});

test('R159 Chrome DOM guards cover landing removal, save/undo/import and nullable text targets', () => {
 assert.match(app, /if\(config\.postId \|\| !chromeForm \|\| !chromeForm\.isConnected\)return/);
 assert.match(app, /if\(!config\.postId\)renderChromeInspector\(\);\s*if \(!T\.find\(state, selected\)\)/);
 assert.match(app, /if\(!config\.postId\)renderChromeInspector\(\); inspect\(selected,true\)/);
 assert.match(app, /chromeForm=null/);
 assert.match(app, /config\.postId\?'چیدمان واردشده جایگزین پیش‌نویس همین برگه شود؟'/);
 assert.match(app, /select\(null, false\); tab\('layers'\)/);
 assert.match(app, /function message\(text, error\) \{ if \(!status\) return;/);
 assert.match(app, /var selTitle=root\.querySelector\('\[data-jb-selected\]'\); if\(selTitle\)/);
 assert.match(app, /if\(previewStatus\)previewStatus\.textContent/);
});

test('R159 Chrome controls expose Persian enum labels, fresh defaults, footer live background state, and current Chrome ownership', () => {
 for (const key of ['open_mode:{hover:', 'trigger_effect:{lift:', 'panel_effect:{fade:', 'feature_cards_mobile_columns:{']) assert.ok(app.includes(key),key);
 assert.match(app, /var newArrayItem=defaultChromeArrayItem\(arrayPath,arrayValue\)/);
 assert.match(app, /chromeState\.footer\.background&&typeof chromeState\.footer\.background==='object'\?chromeState\.footer\.background:\(chromeState\.footer\.background=\{\}\)/);
 assert.match(preview, /key==='solid_color'\)root\.classList\.toggle\('jluxe-footer-has-custom-bg',Boolean\(value\)\)/);
 assert.match(preview, /#masthead:hover > \.jluxe-header-bar,#masthead:hover > \.hidden > nav/);
 assert.match(preview, /#masthead \.jluxe-header-bar\[data-jb-chrome-selected\],#masthead nav\[data-jb-chrome-selected\]/);
 assert.match(preview, /\[data-jvb-node\]:not\(\[data-jvb-type="spacer"\]\)\{min-height:24px/);
 assert.match(headerCss, /data-panel-effect="scale"/);
});

test('R159 layer rename sync, insertion points, preset reload, media background type, gradient type and linked values stay synchronized', () => {
 assert.match(app, /var renamed=T\.find\(state,id\); if\(renamed&&selected===id\)/);
 assert.match(app, /form\.dataset\.loaded===id\).*inspectorBase=T\.copy\(renamed\.node\)/);
 assert.match(app, /if\(insertPoint\)T\.insertAt\(state,clone,insertPoint\.id,insertPoint\.position\)/);
 assert.match(app, /requiresReload=.*design_enabled===false[\s\S]*?requiresReload\?'reload':'patch'/);
 assert.match(app, /bgType\.value='image';updateInspectorControls\(\);onInput\(\)/);
 assert.match(app, /bgType\.value='gradient';onInput\(\);updateInspectorControls\(\)/);
 assert.match(app, /corners\.dataset\.linked==='true'[\s\S]*?first\.dispatchEvent\(new win\.Event\('input'/);
 assert.match(app, /widthOutput\.textContent='1px'/);
 assert.match(app, /borderAlphaOutput\.textContent='100%'/);
});

test('R159 category image shape, repeated animation, sanitizer activation rules, shape clearances and section shadows are covered', t => {
 assert.match(catalog, /jluxe-cat-has-image-shape/);
 assert.match(catalog, /\.jluxe-category-grid-ref:not\(\.jluxe-cat-has-image-shape\) \.jluxe-category-grid-ref-image\{overflow:visible\}/);
 assert.match(animations, /if\(entry\.target\.dataset\.jvbRepeat==='1'\)entry\.target\.classList\.add\('jvb-anim-pending'\)/);
 assert.match(sanitizer, /! empty\( \$posted\['font_size_mobile'\] \) \|\| ! empty\( \$posted\['font_weight'\] \) \|\| 'start' !== \( \$posted\['text_align'\] \?\? 'start' \)/);
 assert.match(sanitizer, /'medium' !== \( \$posted\['button_size'\] \?\? 'medium' \) \|\| 12 !== \(int\) \( \$posted\['button_radius'\] \?\? 12 \) \|\| 'start' !== \( \$posted\['button_align'\] \?\? 'start' \)/);
 assert.match(homeCss, /\.jluxe-designed-section:not\(\.jluxe-design-custom-padding\):has\(> \.jvb-shape-divider--top\)\{padding-top:calc\(var\(--jvb-shape-height,48px\) \+ 12px\)\}/);
 for(const size of ['none','small','medium','large']) assert.ok(homeCss.includes(`.jluxe-section-shadow-${size}`));
 const {window,node,observer}=bootAnimation(t);
 observer.callback([{target:node,isIntersecting:false}]);assert.ok(node.classList.contains('jvb-anim-pending'));assert.ok(!node.classList.contains('jvb-entering'));
 observer.callback([{target:node,isIntersecting:true}]);assert.ok(!node.classList.contains('jvb-anim-pending'));assert.ok(node.classList.contains('jvb-entering'));
});

test('R159 stylesheet, package and lockfile metadata remain coherent', () => {
 const pkg=JSON.parse(read('../package.json')),lock=JSON.parse(read('../package-lock.json'));
 assert.match(pkg.version,/^\d+\.\d+\.\d+$/);assert.equal(lock.version,pkg.version);assert.equal(lock.packages[''].version,pkg.version);
 assert.ok(read('../style.css').includes(`Version: ${pkg.version}`));
});

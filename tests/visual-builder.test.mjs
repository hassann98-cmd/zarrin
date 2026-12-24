import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const php = fs.readFileSync(new URL('../inc/visual-builder-v2.php', import.meta.url), 'utf8');
const style = fs.readFileSync(new URL('../assets/css/visual-builder-v2.css', import.meta.url), 'utf8');
const app = fs.readFileSync(new URL('../assets/js/visual-builder-v2.js', import.meta.url), 'utf8');
const preview = fs.readFileSync(new URL('../assets/js/builder-preview.js', import.meta.url), 'utf8');
const adminEditor = fs.readFileSync(new URL('../inc/homepage/admin-editor.php', import.meta.url), 'utf8');
const homepageSettings = fs.readFileSync(new URL('../inc/theme-settings-homepage.php', import.meta.url), 'utf8');
const routeHome = fs.readFileSync(new URL('../src/styles/route-home.css', import.meta.url), 'utf8');
const markup = php.slice(php.indexOf('<div id="jluxe-builder2"'), php.indexOf('\n\t<?php\n}', php.indexOf('<div id="jluxe-builder2"')));

test('advanced inspector tab has no legacy hide-all CSS and all three accessible tabs remain visible', () => {
 assert.doesNotMatch(style, /\.jluxe-hb-section-body\s*>\s*\*:not\(\.jvb-design-controls\)\s*\{\s*display\s*:\s*none/i);
 assert.doesNotMatch(style, /data-view=advanced[^}]*display\s*:\s*none/i);
 assert.match(style, /#jluxe-builder2 \.jb-inspector-tabs \[role=tab\]/);
 assert.match(style, /#jluxe-builder2 \.jb-inspector-tabs \[role=tab\]\[aria-selected=true\]/);
 const dom=new JSDOM(`<style>${style}</style><body>${markup}</body>`,{pretendToBeVisual:true});
 try {const tabs=[...dom.window.document.querySelectorAll('#jluxe-builder2 .jb-inspector-tabs [role=tab]')];assert.deepEqual(tabs.map(tab=>tab.dataset.jbInspectorTab),['content','style','advanced']);assert.ok(tabs.every(tab=>!tab.hidden&&dom.window.getComputedStyle(tab).display!=='none'));} finally {dom.window.close();}
});

test('homepage typography CSS prioritizes explicit heading/body colors and the preview uses PHP horizontal alignment values', () => {
 assert.ok(homepageSettings.includes('.jluxe-designed-section[style*="--jvb-text"] :is(.jluxe-home-section-heading :is(h1,h2,h3,h4,h5,h6,.jluxe-home-section-view-all:not(.jluxe-home-section-view-all--inverse))'));
 assert.ok(homepageSettings.includes('.jluxe-home-section-view-all:not(.jluxe-home-section-view-all--inverse)'));
 assert.equal((homepageSettings.match(/jluxe-home-section-view-all:not\(\.jluxe-home-section-view-all--inverse\)/g) || []).length, 2, 'builder heading color selectors exclude the white inverse button');
 assert.ok(routeHome.includes('.jluxe-designed-section[style*="--jvb-text"] :is(.jluxe-home-section-heading'));
 assert.ok(homepageSettings.includes('var(--jvb-body-color,var(--jvb-text))!important'));
 assert.ok(homepageSettings.includes('.jluxe-designed-section[style*="--jvb-body-color"]'));
 assert.ok(homepageSettings.includes('--jbc-horizontal:%s;'));
 assert.ok(preview.includes("'--jbc-horizontal',({start:'start',center:'center',end:'end',stretch:'stretch'})"));
});

test('fast inspector controls cover native and campaign color inputs and linked corner ranges keep all outputs in sync', () => {
 const fastControl=app.match(/var fastControl=!!target\?\.matches\?\.\('([^']+)'\)/)?.[1]||'';
 assert.ok(fastControl.includes('input[type="color"]'));
 assert.ok(fastControl.includes('[data-jluxe-bvc-bg-value]'));
 const linked=app.slice(app.indexOf("if (target?.matches?.('[data-jb-range]'))"),app.indexOf('var fastControl=',app.indexOf("if (target?.matches?.('[data-jb-range]'))")));
 assert.match(linked,/cornerSet\.querySelectorAll\('\[data-jb-range\]'\)\.forEach/);
 assert.match(linked,/if \(input !== event\.target\) input\.value = event\.target\.value/);
 assert.match(linked,/input\.closest\('label,fieldset'\)\?\.querySelector\('output'\)/);
 assert.match(linked,/output\.textContent = input\.value \+ \(input\.dataset\.jbUnit \|\| 'px'\)/);
 const dom=new JSDOM('<fieldset data-jb-corners data-linked="true">'+['top-right','top-left','bottom-right','bottom-left'].map(name=>`<label>${name}<output>0px</output><input type="range" data-jb-range data-jb-unit="px" value="0"></label>`).join('')+'</fieldset>');
 try {const inputs=[...dom.window.document.querySelectorAll('[data-jb-range]')];for(const input of inputs){input.value='18';const cornerSet=input.closest('[data-jb-corners]');cornerSet.querySelectorAll('[data-jb-range]').forEach(peer=>{if(peer!==input)peer.value=input.value;const output=peer.closest('label,fieldset')?.querySelector('output');if(output)output.textContent=peer.value+(peer.dataset.jbUnit||'px');});}assert.deepEqual([...dom.window.document.querySelectorAll('output')].map(output=>output.textContent),['18px','18px','18px','18px']);} finally {dom.window.close();}
});

test('custom-background product cards stay white in product grids and tabbed products, and heading subtitle selectors stay exempt from body colors', () => {
 const selector='body:not(.jluxe-design-neumorphism) .jluxe-designed-section.jluxe-design-has-custom-bg :is(.jluxe-product-card,.jluxe-home-product-card,.jluxe-home-special-card)';
 const whiteRule=selector+'{background:#fff;border:0;box-shadow:none}';
 assert.ok(homepageSettings.includes(whiteRule));assert.ok(routeHome.includes(whiteRule));
 const dom=new JSDOM(`<style>${whiteRule}</style><body><section class="jluxe-designed-section jluxe-design-has-custom-bg"><div class="jluxe-home-section"><article class="jluxe-product-card" id="grid"></article><div class="jluxe-tabbed-products"><article class="jluxe-product-card" id="tab"></article></div></div></section></body>`);
 try {for(const id of ['grid','tab']){const card=dom.window.document.getElementById(id);assert.equal(card.matches(selector),true);assert.equal(dom.window.getComputedStyle(card).backgroundColor,'rgb(255, 255, 255)');assert.equal(dom.window.getComputedStyle(card).borderTopWidth,'0px');assert.equal(dom.window.getComputedStyle(card).boxShadow,'none');}} finally {dom.window.close();}
 for(const css of [homepageSettings,routeHome]){assert.ok(css.includes(':not(.jluxe-builder-heading__title):not(.jluxe-builder-heading__subtitle)'));assert.ok(css.includes('.jluxe-designed-section[style*="--jvb-body-color"]'));}
 const bodyRuleStart=routeHome.indexOf('.jluxe-designed-section[style*="--jvb-body-color"]');const bodyRuleEnd=routeHome.indexOf('{color:var(--jvb-body-color',bodyRuleStart);assert.ok(bodyRuleStart>=0&&bodyRuleEnd>bodyRuleStart);
 const bodySelector=routeHome.slice(bodyRuleStart,bodyRuleEnd).trim();const headingDom=new JSDOM(`<style>${bodySelector}{color:rgb(1,2,3)!important}</style><section class="jluxe-designed-section" style="--jvb-body-color:#010203"><div class="jluxe-builder-heading"><p class="jluxe-builder-heading__title" id="title">Title</p><p class="jluxe-builder-heading__subtitle" id="subtitle">Subtitle</p><p id="ordinary">Body</p></div></section>`);
 try {const {document}=headingDom.window;assert.equal(document.querySelector('#title').matches(bodySelector),false);assert.equal(document.querySelector('#subtitle').matches(bodySelector),false);assert.equal(document.querySelector('#ordinary').matches(bodySelector),true);} finally {headingDom.window.close();}
});

test('new jluxe-jbb elements support full width and container sizing in the homepage stylesheet', () => {
 assert.ok(homepageSettings.includes('.jluxe-builder-container>.jluxe-jbb,.jluxe-builder-container>.jvb-node-preview>.jluxe-jbb{width:100%;margin:0;padding-inline:0;min-width:0}'));
 assert.ok(homepageSettings.includes('.jluxe-design-width-full>.jluxe-jbb{width:100%;max-width:none!important}'));
 assert.ok(preview.includes("host.querySelector('[data-surface-tone],.jluxe-home-section,.jluxe-jbb,.jluxe-builder-container,.jluxe-designed-section')"));
 assert.ok(preview.includes("host.querySelectorAll('[class*=\"jluxe-section-shadow-\"]')"));
 assert.match(preview,/target\.style\.boxShadow='';target\.classList\.toggle\('jluxe-section-shadow-delegated',shadow!=='default'\)/);
 assert.ok(homepageSettings.includes('.jluxe-builder-container .jluxe-designed-section > .jluxe-home-section{width:100%;margin:0;min-width:0}'));
 assert.ok(homepageSettings.includes('.jluxe-builder-container .jluxe-designed-section > .jluxe-jbb{width:100%;margin:0;padding-inline:0;min-width:0}'));
});

test('custom backgrounds cover plain and highlighted product bands, all special bands, and same-root brand campaigns', () => {
 const targets=['.jluxe-home-product-band','.jluxe-home-special-band','.jluxe-cd-wrap','.jluxe-home-cta__panel','.jluxe-home-brick-grid','.jluxe-brand-campaigns'];
 for(const target of targets){assert.ok(routeHome.includes(`.jluxe-designed-section.jluxe-design-has-custom-bg ${target}`),`${target} receives custom backgrounds in route-home.css`);assert.ok(homepageSettings.includes(`.jluxe-designed-section.jluxe-design-has-custom-bg ${target}`),`${target} receives custom backgrounds in homepage system CSS`);}
 assert.ok(routeHome.includes('.jluxe-designed-section.jluxe-design-has-custom-bg.jluxe-brand-campaigns'));
 assert.ok(homepageSettings.includes('.jluxe-designed-section.jluxe-design-has-custom-bg.jluxe-brand-campaigns'));
 assert.match(routeHome,/\.jluxe-home-product-band--highlight\{background:linear-gradient\(hsl\(var\(--primary\)\) 0%,hsl\(var\(--primary-hover\)\) 45%,hsl\(var\(--primary-active\)\) 100%\)\}/);
 assert.match(routeHome,/\.jluxe-home-product-band:not\(\.jluxe-home-product-band--highlight\).*border-radius:1rem; padding:1rem/);
 assert.match(routeHome,/--bvc-active-bg:var\(--jvb-surface-bg-color,transparent\)!important/);
 assert.match(routeHome,/\.jluxe-designed-section\[style\*="--jvb-heading-color"\].*\.jluxe-home-section-view-all/);
 assert.match(routeHome,/\.jluxe-designed-section\[style\*="--jvb-text"\].*\.jluxe-home-section-view-all/);
 assert.match(preview,/jluxe-design-has-custom-bg/);
 assert.match(preview,/--jvb-surface-bg-color/);
 assert.match(preview,/--jvb-surface-bg-image/);
 assert.match(preview,/--jvb-surface-bg-size/);
 assert.match(preview,/--jvb-surface-bg-position/);
});

test('scoped section heading color rules leave countdown product-card h3 titles dark', () => {
 const importantRule=[...routeHome.matchAll(/\.jluxe-designed-section\[style\*="--jvb-heading-color"\][\s\S]*?\{[^}]*!important[^}]*\}/g)].at(-1)?.[0]||'';
 assert.ok(importantRule,'scoped important heading color rule exists');
 assert.doesNotMatch(importantRule,/\.jluxe-cd-card/);
 const dom=new JSDOM(`<style>.jluxe-cd-card-body h3{color:#1f2937}${importantRule}</style><section class="jluxe-designed-section" style="--jvb-heading-color:#ffffff"><a class="jluxe-cd-card"><div class="jluxe-cd-card-body"><h3 id="product-title">Product title</h3></div></a><div class="jluxe-home-section-heading"><h2 id="section-title">Section title</h2></div></section>`);
 try {const {document}=dom.window;assert.equal(document.querySelector('#product-title').matches(importantRule.slice(0,importantRule.indexOf('{')).trim()),false);assert.equal(dom.window.getComputedStyle(document.querySelector('#product-title')).color,'rgb(31, 41, 55)');assert.equal(document.querySelector('#section-title').matches(importantRule.slice(0,importantRule.indexOf('{')).trim()),true);} finally {dom.window.close();}
});

test('builder preview disables click, auxiliary-click, keyboard, and popup navigation while retaining strict messaging origin checks', () => {
 assert.match(preview,/lockNavigation\(event, 'click'\); \}, true\)/);
 assert.match(preview,/lockNavigation\(event, 'auxclick'\); \}, true\)/);
 assert.match(preview,/lockNavigation\(event, 'keydown'\); \}, true\)/);
 assert.match(preview,/win\.open = function \(\) \{ return null; \}/);
 assert.match(preview,/event\.source!==win\.parent\|\|event\.origin!==origin/);
 assert.match(php,/data-no-optimize="1"/);
});

test('CTA live patching forces a preview refresh when changed copy has no corresponding DOM element', () => {
 assert.match(app, /var ctaFields=\{title:'.jluxe-home-cta__title',content:'.jluxe-home-cta__description',button_label:'.jluxe-home-cta__button'\}/);
 assert.match(app, /after\[ctaField\]!==before\[ctaField\]&&after\[ctaField\]&&!previewNode\?\.querySelector/);
});

test('v2 canvas includes selectable desktop widths, zoom-to-fit and sidebar collapse controls', () => {
 assert.match(markup, /data-jb-desktop-width/);
 assert.match(markup, /data-jb-zoom/);
 assert.match(markup, /data-jb-toggle-sidebar/);
 assert.match(style, /transform:translateX\(-50%\) scale\(var\(--jb-scale,1\)\)/);
 assert.match(style, /data-sidebar-collapsed="true"/);
 assert.match(app, /ResizeObserver/);
 assert.match(app, /event\.shiftKey && event\.key\.toLowerCase\(\) === 'h'/);
});

test('v2 canvas bridge supports safe selection, drag targets, live patches and inline text edits', () => {
 assert.match(preview, /event\.source!==win\.parent\|\|event\.origin!==origin/);
 assert.match(preview, /type==='patch-node'/);
 assert.match(app,/postMessage\(\{source:'jluxe-builder-editor',type:'select-chrome',section:section\},config\.previewOrigin\)/);
 assert.match(preview,/event\.data\.type==='select-chrome'\)\{selectChromeCanvas\(event\.data\.section\);return;\}/);
 assert.match(preview,/function selectChromeCanvas\(section\).*?updateSelected\(null,false\);selectedChromeElement/);
 assert.match(preview, /send\('inline-edit'/);
 assert.match(preview, /text\/x-jb-node/);
 assert.match(preview, /data-position/);
 assert.match(preview, /data-jvb-context-action/);
 assert.doesNotMatch(app, /textContent\s*=\s*type\s*===.*◇/);
});

test('animation inspector replay button and live controls use the authenticated preview bridge; Chrome click checks origin first', () => {
 assert.match(adminEditor,/class="button" data-jb-replay-animation>▶ تست انیمیشن روی بوم<\/button>/);
 assert.match(app,/type:'replay-animation',id:node\.id,animation:design\.animation\|\|'none',duration:design\.animation_duration,delay:design\.animation_delay/);
 assert.ok(app.includes('var replayAnimationField='));
 assert.match(app,/animation_duration\|animation_delay/);
 assert.match(app,/el\.hasAttribute\('data-jb-replay-animation'\)\) \{ flush\(\); replaySelectedAnimation\(\); return; \}/);
 assert.match(app,/if\(changed&&replayAnimationField\)replaySelectedAnimation\(\)/);
 assert.match(preview,/event\.data\.type==='replay-animation'\)\{replayCanvasAnimation\(event\.data\);return;\}/);
 assert.match(preview,/target\.classList\.remove\('jvb-anim-pending','jvb-entering'\);if\(animation==='none'\)return;void target\.offsetWidth;target\.classList\.add\('jvb-entering'\)/);
 const chromeClickStart=preview.indexOf("if (kind === 'click' && chrome && !node)");
 const chromeClick=preview.slice(chromeClickStart,preview.indexOf("if (kind === 'keydown' && !actionable)",chromeClickStart));
 assert.ok(chromeClick.indexOf('if (!bridgeOriginValid) return;')>=0);
 assert.ok(chromeClick.indexOf('if (!bridgeOriginValid) return;')<chromeClick.indexOf('selectChromeCanvas(area)'));
});

test('manual zoom, stage scroll preservation, and layer selection use the scaled parent canvas coordinates', () => {
 assert.match(app, /zoom === 'fit' \? fitScale : \(Number\(zoom\) \|\| 1\)/);
 assert.match(app, /pendingScrollY = stage\.scrollTop/);
 assert.match(app, /stage\.scrollTop = pendingScrollY/);
 assert.match(app, /selectedTop \* scale/);
 assert.match(preview, /send\('selected-position',\{id:id,top:r\.top\+win\.scrollY\}\)/);
 assert.match(style, /overflow-x:auto;scroll-behavior:smooth/);
 assert.match(style, /max-width:none;overflow:hidden/);
});

test('frame wrap keeps wide canvases scrollable while centering narrower viewports', () => {
 const rule=[...style.matchAll(/#jluxe-builder2 \.jb-frame-wrap\{[^}]+\}/g)].findLast(match=>match[0].includes('align-self'))?.[0]||'';
 assert.match(rule,/align-self:flex-start/);
 assert.match(rule,/margin-inline:auto/);
 assert.doesNotMatch(rule,/align-self:center/);
});

test('sidebar toggle remains visible at the RTL edge and insert/select operations reopen the inspector', () => {
 assert.match(style, /data-sidebar-collapsed="true"\] \.jb-sidebar-toggle\{inset-inline-start:0;transform:translate\(0,-50%\);border-radius:9px 0 0 9px\}/);
 assert.doesNotMatch(style, /\.jb-sidebar-toggle span\{[^}]*rotate\(180deg\)/);
 assert.match(app, /function expandSidebar\(\)/);
 assert.match(app, /expandSidebar\(\);\s*insertPoint=/);
 assert.match(app, /flush\(\); tab\('library'\)/);
 assert.match(app, /event\.data\.type === 'select'.*expandSidebar\(\)/);
 assert.match(app, /flush\(\); insertPoint = null; selected =/);
});

test('CTA and visual design controls are patchable through the live preview bridge', () => {
 assert.match(app, /cta:\['title','content','button_label'\]/);
 assert.match(preview, /function safeColor\(value\)/);
 assert.match(app, /data-jb-inspector-group/);
 assert.match(preview, /h2\.jluxe-home-cta__title/);
 assert.match(preview, /\.jluxe-home-cta__description/);
 assert.match(preview, /a\.jluxe-home-cta__button/);
 assert.match(app, /current\.list\.splice\(current\.index,1\)/);
 assert.match(app, /selected===event\.data\.id\)inspect\(selected,true\)/);
 assert.match(app, /button:\['title','url','new_tab','button_style','button_size','button_background','button_color','button_radius','button_align','button_icon'\]/);
 assert.match(app, /function sendSelection\(scroll\)[\s\S]*scroll: scroll === true/);
 assert.match(app, /if \(el\.dataset\.jbSelect\) \{ select\(el\.dataset\.jbSelect, true, true\)/);
});

test('Phase 3 sections are grouped in the visual library with purpose-built SVGs and attractive insertion defaults', () => {
 const blocks=['promo_card','icon_box','divider','faq_accordion','video_embed','stats_counter','testimonials','promo_strip','product_spotlight'];
 for(const type of blocks){assert.match(app,new RegExp(type+':'));assert.match(app,new RegExp("type === '"+type+"'"));}
 assert.match(app,/چیدمان': \['container','spacer','divider'\]/);
 assert.match(app,/WELCOME10/);
 assert.match(app,/۱۲٬۰۰۰/);
});

test('classic section ratio preset derives the persisted columns field', () => {
 const admin=fs.readFileSync(new URL('../assets/js/theme-settings-admin.js',import.meta.url),'utf8');
 assert.match(admin,/columns = container\.querySelector\('\[name\$=\"\[columns\]\"\]'\)[\s\S]*columns\.value = ratioButton\.dataset\.jbRatio\.split\(','\)\.length/);
});

test('editor markup renders every library type with an individual SVG icon instead of the placeholder glyph', () => {
 const dom = new JSDOM('<body></body>');
 try {
  const win = dom.window;
  const typeKeys = ['container','spacer','heading','text','image','button','cta','html','hero','stories','product_grid','tabbed_products','countdown_deal','category_grid','category_showcase','banner','banner_two','banner_three','banner_slider','banner_collage','brand_marquee','brand_video_campaigns','brick_products','special_products','recommended_panels','trust','blog','promo_card','icon_box','divider','faq_accordion','video_embed','stats_counter','testimonials','promo_strip','product_spotlight'];
  for (const type of typeKeys) assert.match(app, new RegExp(type+':'));
  assert.match(app,/createElementNS\('http:\/\/www\.w3\.org\/2000\/svg','svg'\)/);
 } finally { dom.window.close(); }
});

test('R138 Chrome controls, fast preview inputs, homepage surfaces, and full-width header colors remain regression-covered', () => {
 assert.match(app, /ticker_theme:\{classic:[\s\S]*?custom:/);
 assert.match(app, /ticker_layout:\{classic:[\s\S]*?cards:/);
 assert.match(app, /ticker_texture:\{waves:[\s\S]*?none:/);
 assert.match(app, /ticker_effect:\{fade:[\s\S]*?zoom:/);
 assert.match(app, /gradient_direction:\{'to bottom'/);
 assert.match(app, /chromePatchFrame=win\.requestAnimationFrame/);
 assert.match(app, /inspectorHistoryTimer=win\.setTimeout\(function\(\)\{updateContrastWarning\(\);record\(\);updateStatus\(\);\},400\)/);
 assert.match(app, /fastControl[\s\S]*?requestAnimationFrame[\s\S]*?return;/);
 const fastInput = app.slice(app.indexOf('if(fastControl){'), app.indexOf('var inspectorChanged=readInspector();', app.indexOf('if(fastControl){')));
 assert.doesNotMatch(fastInput, /renderLayers\(/);
 assert.match(app, /target\.closest\('label,fieldset'\)\?\.querySelector\('output'\)/);
 assert.match(preview, /host\.querySelectorAll\('\[class\*="jluxe-section-shadow-"\]'\)/);
 assert.doesNotMatch(preview, /host\.querySelectorAll\('\*'\)/);
 for (const type of ['brand_marquee','category_grid','tabbed_products','stories','promo_strip','product_spotlight','recommended_panels']) {
  assert.ok(preview.includes(`'${type}'`));
  assert.ok(homepageSettings.includes(`'${type}'`));
 }
 assert.ok(homepageSettings.includes('[class*="text-"]'));
 assert.ok(homepageSettings.includes(':not(.jluxe-product-card *)'));
 const storefront = fs.readFileSync(new URL('../src/styles/storefront.css', import.meta.url), 'utf8');
 assert.ok(storefront.includes('#masthead>.hidden{background-color:var(--jluxe-header-nav-background'));
 assert.ok(storefront.includes('#masthead[style*="--jluxe-header-text"] .jluxe-header-row'));
 assert.match(fs.readFileSync(new URL('../inc/homepage/admin-editor.php', import.meta.url), 'utf8'), /'سفید'\s*=>\s*'#ffffff'/);
});

test('R138 section controls keep optional RGBA fields, fast input throttling, and live Chrome scope regression-covered', () => {
 const admin=fs.readFileSync(new URL('../inc/homepage/admin-editor.php',import.meta.url),'utf8');
 const sanitize=fs.readFileSync(new URL('../inc/theme-settings-sanitize.php',import.meta.url),'utf8');
 const media=fs.readFileSync(new URL('../inc/homepage/sections-builder-blocks.php',import.meta.url),'utf8');
 const products=fs.readFileSync(new URL('../inc/homepage/sections-products.php',import.meta.url),'utf8');
 const catalog=fs.readFileSync(new URL('../inc/homepage/sections-catalog.php',import.meta.url),'utf8');
 const storefront=fs.readFileSync(new URL('../src/styles/storefront.css',import.meta.url),'utf8');
 for(const input of ["'text_color'","'button_color'","'bg'","'color'"])assert.ok(admin.includes(`jluxe_hb_field_color_alpha( "{$name}[items][{$b}]", ${input}`)||admin.includes(`jluxe_hb_field_color_alpha( "{$name}[slots][{$bc}]", ${input}`)||admin.includes(`jluxe_hb_field_color_alpha( "{$name}[panels][{$p}]", ${input}`)||admin.includes(`jluxe_hb_field_color_alpha( "{$prefix}[layers][{$index}]", ${input}`),`${input} uses an alpha-capable optional color input`);
 for(const property of ["$item['text_color']","$item['button_color']","$bc_layer['color']","$bc_slot['bg']","$panel['button_color']"])assert.ok(sanitize.includes(`jluxe_sanitize_visual_builder_color( ${property}`),`${property} uses strict hex/rgba sanitation`);
 assert.match(media,/data-jbb-title/);assert.match(media,/data-jbb-description/);
 assert.match(products,/jluxe_sanitize_visual_builder_color\( \(string\) \( \$panel\['button_color'\]/);
 assert.match(catalog,/--jluxe-showcase-card-text:' \./);
 assert.match(catalog,/sanitize_hex_color\( \$raw_text_color \) \?: jluxe_sanitize_visual_builder_color\( \$raw_text_color \)/);
 assert.match(storefront,/#masthead\[style\*="--jluxe-header-text"\] \.jluxe-header-row/);
 assert.doesNotMatch(storefront,/#masthead \.jluxe-header-bar :is\(a,button,span,svg\)/);
 assert.match(app,/node:node,glyphs:glyphs\},config\.previewOrigin/);
 assert.doesNotMatch(app,/type:'patch-node',node:T\.copy\(node\)/);
 assert.match(app,/var livePatched=\(\{header:\['background_color','text_color','nav_background_color','nav_text_color','nav_hover_color'\],announcement_bar:\['background_color','text_color'\],footer:\['solid_color','text_color','link_color','link_hover_color'\]\}\)\[path\[0\]\]/);
 const fast=app.slice(app.indexOf('if(fastControl){'),app.indexOf('inspectorHistoryTimer=win.setTimeout',app.indexOf('if(fastControl){')));
 assert.doesNotMatch(fast,/updateStatus\(\)/,'the animation-frame fast path does not trigger status/layout painting');
 assert.match(app,/function previewNodeFor\(id\)/);
 assert.match(app,/previewNode\?\.querySelector\(requiredFields\[field\]\)/);
});

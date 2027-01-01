import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
const model = fs.readFileSync(new URL('../assets/js/builder-tree.js', import.meta.url), 'utf8');
const app = fs.readFileSync(new URL('../assets/js/visual-builder-v2.js', import.meta.url), 'utf8');
const php = fs.readFileSync(new URL('../inc/visual-builder-v2.php', import.meta.url), 'utf8');
const markup = php.slice(php.indexOf('<div id="jluxe-builder2"'), php.indexOf('\n\t<?php\n}', php.indexOf('<div id="jluxe-builder2"'))).replace(/<\?php[\s\S]*?\?>/g, '');
const types = { container: 'کانتینر', heading: 'تیتر', text: 'متن', image: 'تصویر', button: 'دکمه' };
function tree(t) { const dom = new JSDOM('<body></body>', { runScripts:'outside-only', url:'https://shop.test/wp-admin/' }); t.after(() => dom.window.close()); dom.window.eval(model); return dom.window.JLuxeBuilderTree; }
const layout = () => ({ sections: [{id:'row', type:'container', enabled:true, children:[{id:'one',type:'heading',title:'Original', enabled:true}]}, {id:'two',type:'text',title:'Second',content:'Text',enabled:true}] });

test('tree can nest, reorder across parents, duplicate with new ids and reject cycles', t => {
 const T = tree(t), doc = layout();
 T.move(doc, 'two', 'row'); assert.equal(doc.sections.length,1); assert.equal(doc.sections[0].children[1].id,'two');
 T.move(doc,'two','row','one'); assert.equal(doc.sections[0].children[0].id,'two');
 const duplicate = T.duplicate(doc,'row'); assert.notEqual(duplicate,'row'); assert.equal(T.validate(doc,types),true);
 assert.notEqual(doc.sections[1].children[0].id, doc.sections[0].children[0].id);
 assert.throws(() => T.move(doc,'row','row'), /خود/);
 T.insert(doc,{id:'inner',type:'container',children:[]},'row');
 assert.throws(() => T.move(doc,'row','inner'), /زیرمجموعه/);
});

test('moveAt and insertAt support explicit before, after and inside placement', t => {
 const T=tree(t),doc=layout();
 T.insertAt(doc,{id:'before',type:'heading'},'two','before');
 T.insertAt(doc,{id:'after',type:'heading'},'two','after');
 T.insertAt(doc,{id:'inside',type:'heading'},'row','inside');
 assert.deepEqual(doc.sections.map(node=>node.id),['row','before','two','after']);
 assert.deepEqual(doc.sections[0].children.map(node=>node.id),['one','inside']);
 T.moveAt(doc,'after','row','inside');
 assert.deepEqual(doc.sections[0].children.map(node=>node.id),['one','inside','after']);
 T.moveAt(doc,'before','two','after');
 assert.deepEqual(doc.sections.map(node=>node.id),['row','two','before']);
 T.moveAt(doc,'two','one','before');
 assert.deepEqual(doc.sections[0].children.map(node=>node.id),['two','one','inside','after']);
 assert.throws(()=>T.moveAt(doc,'row','row','inside'),/خود|زیرمجموعه/);
});

test('limits reject unknown types, duplicates, depth and node budgets', t => {
 const T=tree(t); const value=layout(); value.sections[1].id='row'; assert.throws(()=>T.validate(value,types));
 assert.throws(()=>T.validate({sections:[{id:'x',type:'evil'}]},types));
 const large={sections:Array.from({length:151},(_,i)=>({id:'x'+i,type:'heading'}))}; assert.throws(()=>T.validate(large,types));
 let node={id:'leaf',type:'heading'}; for(let i=0;i<8;i++) node={id:'d'+i,type:'container',children:[node]}; assert.throws(()=>T.validate({sections:[node]},types));
});

test('moveAt can promote a nested node back to the root list', t => {
 const T=tree(t), doc=layout();
 T.moveAt(doc,'one',null,'after');
 assert.equal(doc.sections.at(-1).id,'one');
 assert.equal(doc.sections[0].children.length,0);
 assert.equal(T.find(doc,'one').parent,null);
});

test('inspector parser preserves children, resets empty repeaters, handles unchecked inputs and blocks prototype keys', t => {
 const T=tree(t); const dom=new JSDOM('<form><input name="homepage[sections][0][title]" value="New"><input type="checkbox" name="homepage[sections][0][enabled]"><input name="homepage[sections][0][children_json]" value="stale-json"><div class="jluxe-repeater-list" data-group-path="slots[0][layers]"></div></form>'); t.after(()=>dom.window.close());
 const node=T.fields(dom.window.document.querySelector('form'),{id:'row',type:'container',children:[{id:'child'}],slots:[{layers:[{title:'last layer'}]}]});
 assert.equal(node.title,'New'); assert.equal(node.enabled,false); assert.equal(node.children[0].id,'child'); assert.equal(node.slots[0].layers.length,0); assert.equal(Object.hasOwn(node,'children_json'),false);
 const input=dom.window.document.createElement('input'); input.name='homepage[sections][0][__proto__][polluted]'; dom.window.document.querySelector('form').append(input);
 assert.throws(()=>T.fields(dom.window.document.querySelector('form'),{}), /ناامن/); assert.equal({}.polluted,undefined);
});
const wait = (ms=25)=>new Promise(resolve=>setTimeout(resolve,ms));
function boot(t, options={}) {
 const dom=new JSDOM(markup,{url:'https://shop.test/wp-admin/admin.php?page=jluxe-visual-builder',runScripts:'outside-only',pretendToBeVisual:true}); t.after(()=>dom.window.close()); const win=dom.window;
 win.eval(model); win.confirm=()=>true;
 const chrome={announcement_bar:{enabled:false,message:''},header:{variant:'current'},header_nav:{items:[]},footer:{enabled:true,link_columns:[]}};
 win.jluxeBuilder2={ajaxUrl:'https://shop.test/wp-admin/admin-ajax.php',nonce:'nonce',homepage:options.homepage||layout(),chrome,liveHomepage:options.homepage||layout(),liveChrome:JSON.parse(JSON.stringify(chrome)),types:Object.assign({},types,options.types||{}),revision:'r1',previewOrigin:'https://shop.test',postId:options.postId||0,pageTitle:options.pageTitle||''};
 const requests=[]; let revision=1;
 const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
 win.fetch=async (_url,init)=>{
  const operation=init.body.get('operation'), payload=JSON.parse(init.body.get('document')), document=payload.homepage||payload; requests.push({operation,document,payload,revision:init.body.get('revision'),postId:init.body.get('post_id')});
  if(options.reply){const override=await options.reply(operation,document,init);if(override)return override;}
  let data={};
  if(operation==='inspect') {const n=document.sections[0]; data.html=`<div class="jluxe-hb-section"><details><summary><label class="jluxe-hb-enabled"><input type="checkbox" name="homepage[sections][0][enabled]" value="1" checked></label></summary><input name="homepage[sections][0][title]" value="${esc(n.title)}"><input type="hidden" name="homepage[sections][0][type]" value="${n.type}"><input name="homepage[sections][0][editor_label]" value="${esc(n.editor_label)}"><textarea name="homepage[sections][0][content]">${esc(n.content)}</textarea></details></div>`;}
  if(operation==='inspect-chrome'||operation==='validate') data={homepage:document,chrome:payload.chrome};
  if(operation==='preview') data.url='https://shop.test/?jluxe_builder_preview=live&jvb_revision='+requests.length;
  if(operation==='save'||operation==='publish') data={homepage:document,chrome:payload.chrome,revision:'r'+(++revision)};
  return {ok:true,status:200,json:async()=>({success:true,data})};
 };
 win.eval(app); return {dom,win,document:win.document,requests,T:win.JLuxeBuilderTree};
}
function click(document, selector) {const el=document.querySelector(selector);assert.ok(el,selector);el.click();}

test('canvas notices reach both status regions and quick links close only after an outside click',t=>{const{win,document}=boot(t);const frame=document.querySelector('[data-jb-frame]'),previewStatus=document.querySelector('[data-jb-preview-status]'),status=document.querySelector('[data-jb-status]');const notice='برای ویرایش این بخش از منوی بالای ویرایشگر استفاده کنید.';win.dispatchEvent(new win.MessageEvent('message',{source:frame.contentWindow,origin:'https://shop.test',data:{source:'jluxe-builder-preview',type:'canvas-notice',message:notice}}));assert.equal(previewStatus.textContent,notice);assert.equal(status.textContent,notice);const before=previewStatus.textContent;win.dispatchEvent(new win.MessageEvent('message',{source:frame.contentWindow,origin:'https://shop.test',data:{source:'jluxe-builder-preview',type:'canvas-notice',message:{unexpected:true}}}));assert.equal(previewStatus.textContent,before);const details=document.querySelector('details.jb-quick-links');assert.ok(details);details.open=true;const inside=new win.MouseEvent('click',{bubbles:true,cancelable:true});details.querySelector('nav').dispatchEvent(inside);assert.equal(details.open,true);document.body.dispatchEvent(new win.MouseEvent('click',{bubbles:true,cancelable:true}));assert.equal(details.open,false);});

test('new PHP screen boots with every library entry and a real full-width inspector', async t=>{
 const {document}=boot(t); assert.equal(document.querySelectorAll('[data-jb-add]:not([data-jb-preset])').length,5);
 click(document,'[data-jb-select="one"]'); await wait();
 assert.equal(document.querySelector('[data-jb-panel="inspector"]').hidden,false);
 assert.equal(document.querySelector('[data-jb-inspector] details').open,true);
 assert.equal(document.querySelector('[name$="[title]"]').value,'Original');
});

test('add into container, edit fields, save full JSON and undo/redo without dropping siblings',async t=>{
 const {document,win,requests}=boot(t);
 click(document,'[data-jb-select="row"]'); await wait(); click(document,'[data-jb-add="heading"]'); await wait();
 const input=document.querySelector('[name$="[title]"]'); input.value='Edited nested'; input.dispatchEvent(new win.Event('input',{bubbles:true}));
 click(document,'[data-jb-action="save"]'); await wait();
 const saved=requests.findLast(r=>r.operation==='save').document;
 assert.equal(saved.sections[0].children.length,2); assert.equal(saved.sections[0].children[1].title,'Edited nested'); assert.equal(saved.sections[1].id,'two');
 click(document,'[data-jb-action="undo"]'); await wait(); click(document,'[data-jb-action="redo"]'); await wait();
 click(document,'[data-jb-action="save"]'); await wait();
 assert.equal(requests.findLast(r=>r.operation==='save').document.sections[0].children[1].title,'Edited nested');
});

test('duplicate subtree, move with keyboard destination and remove are recoverable through history',async t=>{
 const {document,requests}=boot(t);
 click(document,'[data-jb-select="row"]'); await wait(); click(document,'[data-jb-action="duplicate"]'); await wait();
 click(document,'[data-jb-action="save"]'); await wait();
 let value=requests.findLast(r=>r.operation==='save').document;
 assert.equal(value.sections.length,3); assert.notEqual(value.sections[1].children[0].id,'one');
 click(document,'[data-jb-select="two"]'); await wait(); document.querySelector('[data-jb-destination]').value='row';
 click(document,'[data-jb-action="move"]'); await wait(); click(document,'[data-jb-action="save"]'); await wait();
 value=requests.findLast(r=>r.operation==='save').document; assert.equal(value.sections[0].children.at(-1).id,'two');
 click(document,'[data-jb-action="remove"]'); await wait(); click(document,'[data-jb-action="undo"]'); await wait();
 click(document,'[data-jb-action="save"]'); await wait(); assert.equal(requests.findLast(r=>r.operation==='save').document.sections[0].children.at(-1).id,'two');
});

test('stale inspector responses cannot replace the selected element settings',async t=>{
 let resolveOld;
 const {document}=boot(t,{reply:async(op,value)=>{
  if(op==='inspect'&&value.sections[0].id==='one')return new Promise(resolve=>{resolveOld=resolve;});
 }});
 click(document,'[data-jb-select="one"]'); await wait(); click(document,'[data-jb-select="two"]'); await wait();
 resolveOld({ok:true,status:200,json:async()=>({success:true,data:{html:'<input value="WRONG">'}})}); await wait();
 assert.equal(document.querySelector('[name$="[title]"]').value,'Second');
});

test('save conflicts surface error and preserve editable document',async t=>{
 const {document}=boot(t,{reply:async op=>op==='save'?{ok:false,status:409,json:async()=>({success:false,data:{message:'revision conflict'}})}:null});
 click(document,'[data-jb-add="heading"]'); await wait(); click(document,'[data-jb-action="save"]'); await wait();
 assert.match(document.querySelector('[data-jb-status]').textContent,/revision conflict/);
 assert.equal(document.querySelectorAll('[data-jb-select]').length,4);
 assert.equal(document.querySelector('[data-jb-action="save"]').disabled,false);
});

test('container ratio presets persist both column_ratios and derived columns count',async t=>{
 const {document,requests}=boot(t,{reply:async(op,value)=>{
  if(op==='inspect'&&value.sections[0].type==='container')return {ok:true,status:200,json:async()=>({success:true,data:{html:'<div class="jluxe-hb-section"><details><input type="number" name="homepage[sections][0][columns]" value="2"><input name="homepage[sections][0][column_ratios]" value="1,1"><button type="button" data-jb-ratio="25,50,25">سه ستون</button></details></div>'}})};
 }});
 click(document,'[data-jb-select="row"]'); await wait(); click(document,'[data-jb-ratio="25,50,25"]');
 assert.equal(document.querySelector('[name$="[columns]"]').value,'3');assert.equal(document.querySelector('[name$="[column_ratios]"]').value,'25,50,25');
 click(document,'[data-jb-action="save"]');await wait();
 const saved=requests.findLast(r=>r.operation==='save').document.sections[0];assert.equal(saved.columns,'3');assert.equal(saved.column_ratios,'25,50,25');
});

test('color clear control removes the stored color instead of serializing the picker fallback',async t=>{
 const {document,requests}=boot(t,{reply:async(op,value)=>{
  if(op==='inspect'&&value.sections[0].id==='one')return {ok:true,status:200,json:async()=>({success:true,data:{html:'<div class="jluxe-hb-section"><details><fieldset class="jvb-color-field"><input type="hidden" name="homepage[sections][0][design][background]" value="#abcdef" data-jb-color-value><input type="color" value="#abcdef" data-jb-color><input type="range" value="100" data-jb-color-alpha><output>100%</output><button type="button" data-jb-color-clear>پاک کردن</button></fieldset></details></div>'}})};
 }});
 click(document,'[data-jb-select="one"]');await wait();click(document,'[data-jb-color-clear]');
 assert.equal(document.querySelector('[data-jb-color-value]').value,'');
 click(document,'[data-jb-action="save"]');await wait();
 assert.equal(requests.findLast(r=>r.operation==='save').document.sections[0].children[0].design.background,'');
});

test('responsive spacing controls synchronize devices and link only four sides of the active device',async t=>{
 const {document}=boot(t,{reply:async(op,value)=>{
  if(op==='inspect'&&value.sections[0].id==='one')return {ok:true,status:200,json:async()=>({success:true,data:{html:'<div class="jluxe-hb-section"><details><fieldset data-jb-spacing-link data-linked="true"><button type="button" data-jb-link-toggle>link</button><button type="button" data-jb-spacing-device="desktop">desktop</button><button type="button" data-jb-spacing-device="tablet">tablet</button><button type="button" data-jb-spacing-device="mobile">mobile</button><div data-jb-spacing-panel="desktop"><input name="homepage[sections][0][design][padding_desktop][top]" value="1" data-jb-spacing-value><input name="homepage[sections][0][design][padding_desktop][right]" value="2" data-jb-spacing-value><input name="homepage[sections][0][design][padding_desktop][bottom]" value="3" data-jb-spacing-value><input name="homepage[sections][0][design][padding_desktop][left]" value="4" data-jb-spacing-value></div><div data-jb-spacing-panel="tablet" hidden><input name="homepage[sections][0][design][padding_tablet][top]" value="7" data-jb-spacing-value><input name="homepage[sections][0][design][padding_tablet][right]" value="8" data-jb-spacing-value></div><div data-jb-spacing-panel="mobile" hidden><input name="homepage[sections][0][design][padding_mobile][top]" value="9" data-jb-spacing-value></div></fieldset></details></div>'}})};
 }});
 click(document,'[data-jb-select="one"]');await wait();
 const top=document.querySelector('[name$="[padding_desktop][top]"]');top.value='22';top.dispatchEvent(new document.defaultView.Event('input',{bubbles:true}));
 assert.equal(document.querySelector('[name$="[padding_desktop][right]"]').value,'22');assert.equal(document.querySelector('[name$="[padding_tablet][top]"]').value,'7');
 click(document,'[data-jb-spacing-device="mobile"]');
 assert.equal(document.querySelector('#jluxe-builder2 .jb-frame-wrap').dataset.jbViewport,'mobile');assert.equal(document.querySelector('[data-jb-device="mobile"]').getAttribute('aria-pressed'),'true');assert.equal(document.querySelector('[data-jb-spacing-panel="mobile"]').hidden,false);
});

test('rich-text toolbar wraps selected text in semantic markup and routes updates through input',async t=>{
 const {document,win,requests}=boot(t,{reply:async(op,value)=>{
  if(op==='inspect'&&value.sections[0].id==='two')return {ok:true,status:200,json:async()=>({success:true,data:{html:'<div class="jluxe-hb-section jvb-richtext-field"><details><textarea name="homepage[sections][0][content]" data-jb-richtext></textarea><button type="button" data-jb-richtext-command="bold">B</button><button type="button" data-jb-richtext-command="italic">I</button><button type="button" data-jb-richtext-command="link">Link</button><button type="button" data-jb-richtext-command="list">List</button></details></div>'}})};
 }});
 win.prompt=()=> 'https://example.test/?a=1&b=2';click(document,'[data-jb-select="two"]');await wait();const editor=document.querySelector('[data-jb-richtext]');
 const apply=(command)=>{editor.value='Hello';editor.setSelectionRange(0,5);click(document,'[data-jb-richtext-command="'+command+'"]');};
 apply('bold');assert.equal(editor.value,'<strong>Hello</strong>');
 apply('italic');assert.equal(editor.value,'<em>Hello</em>');
 apply('link');assert.equal(editor.value,'<a href="https://example.test/?a=1&amp;b=2">Hello</a>');
 apply('list');assert.equal(editor.value,'<ul>\n<li>Hello</li>\n</ul>');
 await wait();click(document,'[data-jb-action="save"]');await wait();assert.equal(requests.findLast(r=>r.operation==='save').document.sections[1].content,'<ul>\n<li>Hello</li>\n</ul>');
});

test('preview messages require both the expected iframe and exact origin',async t=>{
 const {document,win}=boot(t);const frame=document.querySelector('[data-jb-frame]');
 win.dispatchEvent(new win.MessageEvent('message',{source:frame.contentWindow,origin:'https://evil.test',data:{source:'jluxe-builder-preview',type:'select',id:'one'}})); await wait();
 assert.equal(document.querySelector('[data-jb-panel="inspector"]').hidden,true);
 win.dispatchEvent(new win.MessageEvent('message',{source:frame.contentWindow,origin:'https://shop.test',data:{source:'jluxe-builder-preview',type:'select',id:'one'}})); await wait();
 assert.equal(document.querySelector('[name$="[title]"]').value,'Original');
});

test('reference workspace groups searchable elements and exposes independent page/history tabs', async t=>{
 const {document,win}=boot(t);
 assert.ok(document.querySelector('.jb-library details summary'));
 click(document,'[data-jb-tab="page"]');
 assert.equal(document.querySelector('[data-jb-panel="page"]').hidden,false);
 const search=document.querySelector('[data-jb-search]'); search.value='NOT_FOUND';search.dispatchEvent(new win.Event('input',{bubbles:true}));
 assert.equal(document.querySelectorAll('[data-jb-add]').length,0);
 search.value='BUTTON';search.dispatchEvent(new win.Event('input',{bubbles:true}));assert.ok(document.querySelector('[data-jb-add="button"]'));
 search.value='';search.dispatchEvent(new win.Event('input',{bubbles:true}));assert.equal(document.querySelectorAll('[data-jb-add]:not([data-jb-preset])').length,5);
});

test('history jump restores document; branching discards future states and visibility is undoable', async t=>{
 const {document,requests}=boot(t);
 click(document,'[data-jb-toggle="two"]');
 click(document,'[data-jb-action="save"]');await wait();
 assert.equal(requests.findLast(r=>r.operation==='save').document.sections[1].enabled,false);
 click(document,'[data-jb-tab="history"]');
 assert.ok(document.querySelector('[data-jb-history]').textContent.includes('تغییر نمایش'));
 click(document,'[data-jb-history-index="0"]');await wait();
 click(document,'[data-jb-action="save"]');await wait();
 assert.equal(requests.findLast(r=>r.operation==='save').document.sections[1].enabled,true);
 click(document,'[data-jb-add="heading"]');await wait();
 assert.equal(document.querySelector('[data-jb-action="redo"]').disabled,true);
 assert.equal(document.querySelectorAll('[data-jb-history-index]').length,2);
});

test('moving a selected layer up preserves the active style inspector tab',async t=>{const{document}=boot(t);click(document,'[data-jb-select="two"]');await wait();click(document,'[data-jb-inspector-tab="style"]');click(document,'[data-jb-action="up"]');await wait();assert.equal(document.querySelector('[data-jb-inspector-tab="style"]').getAttribute('aria-selected'),'true');assert.equal(document.querySelector('[data-jb-select="two"]').getAttribute('aria-current'),'true');});

test('scale-to-fit uses logical device widths and the sidebar can collapse by button and shortcut', async t=>{
 const {document,win}=boot(t),stage=document.querySelector('.jb-stage'),wrap=document.querySelector('.jb-frame-wrap'),scale=document.querySelector('[data-jb-frame-scale]');
 Object.defineProperty(stage,'clientWidth',{configurable:true,value:1500});
 const width=document.querySelector('[data-jb-desktop-width]');width.value='1366';width.dispatchEvent(new win.Event('change',{bubbles:true}));
 const zoom=document.querySelector('[data-jb-zoom]');zoom.value='0.75';zoom.dispatchEvent(new win.Event('change',{bubbles:true}));
 assert.equal(scale.style.getPropertyValue('--jb-logical-width'),'1366px');assert.equal(scale.style.getPropertyValue('--jb-scale'),'0.75');
 click(document,'[data-jb-toggle-sidebar]');assert.equal(document.querySelector('#jluxe-builder2').dataset.sidebarCollapsed,'true');
 document.dispatchEvent(new win.KeyboardEvent('keydown',{key:'h',ctrlKey:true,shiftKey:true,bubbles:true,cancelable:true}));
 assert.equal(document.querySelector('#jluxe-builder2').dataset.sidebarCollapsed,'false');
 click(document,'[data-jb-device="tablet"]');assert.equal(wrap.dataset.jbViewport,'tablet');assert.equal(scale.style.getPropertyValue('--jb-logical-width'),'768px');
});

test('inspector content/advanced switch never removes fields or writes a draft', async t=>{
 const {document,requests}=boot(t);
 click(document,'[data-jb-select="one"]');await wait();
 const count=document.querySelector('[data-jb-inspector]').querySelectorAll('[name]').length;
 click(document,'[data-jb-inspector-tab="advanced"]');
 assert.equal(document.querySelector('[data-jb-inspector]').dataset.view,'advanced');
 click(document,'[data-jb-inspector-tab="content"]');
 assert.equal(document.querySelector('[data-jb-inspector]').querySelectorAll('[name]').length,count);
 assert.equal(requests.filter(r=>r.operation==='save'||r.operation==='publish').length,0);
});


test('layout presets create safe unequal six-column and two-column containers', async t=>{
 const {document,requests}=boot(t);
 click(document,'[data-jb-preset="66.7,33.3"]');await wait();
 click(document,'[data-jb-action="save"]');await wait();
 let saved=requests.findLast(r=>r.operation==='save').document;
 assert.equal(saved.sections.at(-1).columns,2); assert.equal(saved.sections.at(-1).column_ratios,'66.7,33.3');
 click(document,'[data-jb-action="root"]');click(document,'[data-jb-preset="1,1,1,1,1,1"]');await wait();
 click(document,'[data-jb-action="save"]');await wait();
 saved=requests.findLast(r=>r.operation==='save').document;assert.equal(saved.sections.at(-1).columns,6);
});

test('canvas resize and library drops validate messages and participate in undo/save',async t=>{
 const {document,win,requests}=boot(t); const frame=document.querySelector('[data-jb-frame]');
 const send=(data,origin='https://shop.test')=>win.dispatchEvent(new win.MessageEvent('message',{source:frame.contentWindow,origin,data:{source:'jluxe-builder-preview',...data}}));
 send({type:'resize',id:'row',ratios:[70,30]},'https://evil.test');
 send({type:'resize',id:'row',ratios:[-1,101]});
 click(document,'[data-jb-action="save"]');await wait();
 assert.equal(requests.findLast(r=>r.operation==='save').document.sections[0].column_ratios,undefined);
 send({type:'resize',id:'row',ratios:[70,30]});
 click(document,'[data-jb-action="save"]');await wait();
 assert.equal(requests.findLast(r=>r.operation==='save').document.sections[0].column_ratios,'70,30');
 click(document,'[data-jb-action="undo"]');await wait();
 send({type:'drop',id:'row',widget:'heading',preset:''});await wait();
 click(document,'[data-jb-action="save"]');await wait();
 assert.equal(requests.findLast(r=>r.operation==='save').document.sections[0].children.length,2);
 send({type:'drop',id:null,widget:'__proto__'});await wait();
 assert.equal(document.querySelectorAll('[data-jb-select]').length,4);
});

test('runtime range input outside linked corners is safe for border and gradient sliders', async t => {
 const {document,win,requests}=boot(t,{reply:async(op,value)=>{if(op==='inspect'&&value.sections[0].id==='one')return{ok:true,status:200,json:async()=>({success:true,data:{html:'<div class="jluxe-hb-section"><details><input type="hidden" name="homepage[sections][0][type]" value="heading"><input name="homepage[sections][0][design][border_width]" type="range" value="1" min="0" max="12" data-jb-range data-jb-unit="px"><output>1px</output><input name="homepage[sections][0][design][gradient_angle]" type="range" value="45" min="0" max="360" data-jb-range data-jb-unit="deg"><output>45deg</output></details></div>'}})};}});
 click(document,'[data-jb-select="one"]');await wait();for(const[selector,value]of[['[name$="[border_width]"]','4'],['[name$="[gradient_angle]"]','220']]){const slider=document.querySelector(selector);slider.value=value;assert.doesNotThrow(()=>slider.dispatchEvent(new win.Event('input',{bubbles:true})));}click(document,'[data-jb-action="save"]');await wait();const saved=requests.findLast(r=>r.operation==='save').document.sections[0].children[0].design;assert.equal(saved.border_width,'4');assert.equal(saved.gradient_angle,'220');
});
test('runtime alpha zero emits valid rgba and choosing a new color restores full opacity',async t=>{const{document,win}=boot(t,{reply:async(op,value)=>{if(op==='inspect'&&value.sections[0].id==='one')return{ok:true,status:200,json:async()=>({success:true,data:{html:'<div class="jluxe-hb-section"><fieldset class="jvb-color-field"><input type="hidden" name="homepage[sections][0][design][background]" value="#ff0000" data-jb-color-value><input type="color" value="#ff0000" data-jb-color><input type="range" value="100" data-jb-color-alpha><output>100%</output><button type="button" data-jb-color-clear>clear</button></fieldset></div>'}})};}});click(document,'[data-jb-select="one"]');await wait();const alpha=document.querySelector('[data-jb-color-alpha]'),color=document.querySelector('[data-jb-color]'),value=document.querySelector('[data-jb-color-value]');alpha.value='0';alpha.dispatchEvent(new win.Event('input',{bubbles:true}));assert.equal(value.value,'rgba(255,0,0,0)');click(document,'[data-jb-color-clear]');color.value='#123456';color.dispatchEvent(new win.Event('input',{bubbles:true}));assert.equal(alpha.value,'100');assert.equal(value.value,'#123456');});
test('runtime context toggle changes enabled from true to false and back',async t=>{const{document,win,requests}=boot(t),frame=document.querySelector('[data-jb-frame]');const toggle=()=>win.dispatchEvent(new win.MessageEvent('message',{source:frame.contentWindow,origin:'https://shop.test',data:{source:'jluxe-builder-preview',type:'context-action',id:'one',action:'toggle'}}));toggle();await wait();assert.match(document.querySelector('[data-jb-select="one"]').textContent,/خاموش/);toggle();await wait();assert.doesNotMatch(document.querySelector('[data-jb-select="one"]').textContent,/خاموش/);click(document,'[data-jb-action="save"]');await wait();assert.equal(requests.findLast(r=>r.operation==='save').document.sections[0].children[0].enabled,true);});
test('runtime inspector keeps style tab after same-element save and reset',async t=>{const{document}=boot(t,{reply:async(op,value)=>{if(op==='inspect'&&value.sections[0].id==='one')return{ok:true,status:200,json:async()=>({success:true,data:{html:'<div class="jluxe-hb-section"><details><fieldset data-jb-inspector-group="content"><input name="homepage[sections][0][title]" value="Original"></fieldset><fieldset data-jb-inspector-group="style"><button type="button" data-jb-reset-design>Reset</button><input name="homepage[sections][0][design][background]" value="#abcdef"></fieldset></details></div>'}})};}});click(document,'[data-jb-select="one"]');await wait();click(document,'[data-jb-inspector-tab="style"]');click(document,'[data-jb-action="save"]');await wait();assert.equal(document.querySelector('[data-jb-inspector-tab="style"]').getAttribute('aria-selected'),'true');click(document,'[data-jb-reset-design]');await wait();assert.equal(document.querySelector('[data-jb-inspector-tab="style"]').getAttribute('aria-selected'),'true');});
test('pasting a product-grid design onto a button preserves its button-specific style fields',async t=>{const homepage={sections:[{id:'grid',type:'product_grid',enabled:true,design:{background:'#112233'},button_style:'irrelevant'},{id:'button',type:'button',enabled:true,title:'Shop',button_style:'soft',button_icon:'arrow',design:{background:'#ffffff'}}]};const{document,requests}=boot(t,{homepage,types:{product_grid:'گرید محصولات'}});click(document,'[data-jb-select="grid"]');await wait();click(document,'[data-jb-style-action="copy"]');click(document,'[data-jb-select="button"]');await wait();click(document,'[data-jb-style-action="paste"]');await wait();click(document,'[data-jb-action="save"]');await wait();const saved=requests.findLast(r=>r.operation==='save').document.sections[1];assert.equal(saved.button_style,'soft');assert.equal(saved.button_icon,'arrow');assert.deepEqual(saved.design,{background:'#112233'});});

test('switching a border from none to a visible style auto-enables a one-pixel neutral border',async t=>{const{document,win,requests}=boot(t,{reply:async(op,value)=>{if(op==='inspect'&&value.sections[0].id==='one')return{ok:true,status:200,json:async()=>({success:true,data:{html:'<div class="jluxe-hb-section"><input type="hidden" name="homepage[sections][0][type]" value="heading"><select name="homepage[sections][0][design][border_style]"><option value="none" selected>None</option><option value="solid">Solid</option></select><input name="homepage[sections][0][design][border_width]" value="0"><fieldset class="jvb-color-field"><input name="homepage[sections][0][design][border_color]" value="" data-jb-color-value><input type="color" value="#ffffff" data-jb-color><input type="range" value="0" data-jb-color-alpha></fieldset></div>'}})};}});click(document,'[data-jb-select="one"]');await wait();const style=document.querySelector('[name$="[border_style]"]');style.dispatchEvent(new win.FocusEvent('focusin',{bubbles:true}));style.value='solid';style.dispatchEvent(new win.Event('input',{bubbles:true}));assert.equal(document.querySelector('[name$="[border_width]"]').value,'1');assert.equal(document.querySelector('[name$="[border_color]"]').value,'#d1d5db');assert.equal(document.querySelector('[data-jb-color]').value,'#d1d5db');assert.equal(document.querySelector('[data-jb-color-alpha]').value,'100');click(document,'[data-jb-action="save"]');await wait();const design=requests.findLast(r=>r.operation==='save').document.sections[0].children[0].design;assert.equal(design.border_style,'solid');assert.equal(design.border_width,'1');assert.equal(design.border_color,'#d1d5db');});

test('saved templates show their empty state and save the latest unsaved inspector value after flush',async t=>{
 const{document,win,requests}=boot(t);
 const empty=document.querySelector('[data-jb-saved-templates] .description');
 assert.equal(empty?.textContent,'هنوز الگویی ذخیره نکرده‌اید؛ هر المان را انتخاب کرده و «ذخیره در الگوهای من» را بزنید.');
 click(document,'[data-jb-select="one"]');await wait();
 const title=document.querySelector('[name$="[title]"]');
 title.value='آخرین تغییر ذخیره‌شده';title.dispatchEvent(new win.Event('input',{bubbles:true}));
 win.prompt=()=> 'الگوی تازه';
 click(document,'[data-jb-action="save-template"]');await wait();
 const request=requests.findLast(item=>item.operation==='save-template');
 assert.equal(request.document.sections[0].title,'آخرین تغییر ذخیره‌شده');
});


test('visual builder shortcuts copy whole subtree with fresh ids, undo, redo, confirm deletion and help dialog',async t=>{
 const {document,win,requests}=boot(t,{homepage:{sections:[{id:'box',type:'container',enabled:true,children:[{id:'leaf',type:'heading',title:'Leaf',enabled:true}]}]}});
 click(document,'[data-jb-select="box"]');await wait();document.body.focus();const range=document.createRange();range.selectNodeContents(document.querySelector('.jb-stage-caption'));win.getSelection().removeAllRanges();win.getSelection().addRange(range);const textCopy=new win.KeyboardEvent('keydown',{key:'c',ctrlKey:true,bubbles:true,cancelable:true});document.dispatchEvent(textCopy);assert.equal(textCopy.defaultPrevented,false);win.getSelection().removeAllRanges();document.dispatchEvent(new win.KeyboardEvent('keydown',{key:'c',ctrlKey:true,bubbles:true,cancelable:true}));assert.match(document.querySelector('[data-jb-status]').textContent,/کپی شد/);
 document.dispatchEvent(new win.KeyboardEvent('keydown',{key:'v',ctrlKey:true,bubbles:true,cancelable:true}));await wait();click(document,'[data-jb-action="save"]');await wait();
 let latest=requests.findLast(r=>r.operation==='save')?.document;const ids=[];const visit=nodes=>(nodes||[]).forEach(node=>{ids.push(node.id);visit(node.children);});visit(latest?.sections);assert.equal(ids.length,4);assert.equal(new Set(ids).size,4);
 document.dispatchEvent(new win.KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true,cancelable:true}));await wait();
 document.dispatchEvent(new win.KeyboardEvent('keydown',{key:'y',ctrlKey:true,bubbles:true,cancelable:true}));await wait();
 const cloneId=requests.findLast(r=>r.operation==='save').document.sections[0].children[1].id;click(document,`[data-jb-select="${cloneId}"]`);await wait();win.confirm=()=>false;document.dispatchEvent(new win.KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true}));click(document,'[data-jb-action="save"]');await wait();assert.equal(requests.findLast(r=>r.operation==='save').document.sections[0].children.length,2);
 win.confirm=()=>true;click(document,`[data-jb-select="${cloneId}"]`);await wait();document.dispatchEvent(new win.KeyboardEvent('keydown',{key:'Delete',bubbles:true,cancelable:true}));await wait();click(document,'[data-jb-action="save"]');await wait();assert.equal(requests.findLast(r=>r.operation==='save').document.sections[0].children.length,1);
 document.dispatchEvent(new win.KeyboardEvent('keydown',{key:'?',bubbles:true,cancelable:true}));assert.ok(document.querySelector('[role="dialog"][aria-modal="true"]'));document.dispatchEvent(new win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(document.querySelector('[role="dialog"]'),null);
});

test('layer search, collapsed containers and inline label rename preserve undo history',async t=>{
 const {document,win,requests}=boot(t,{homepage:{sections:[{id:'box',type:'container',editor_label:'Main',enabled:true,children:[{id:'leaf',type:'heading',title:'Matching title',enabled:true}]},{id:'other',type:'text',title:'Elsewhere',enabled:true}]}});
 click(document,'[data-jb-tab="layers"]');click(document,'[data-jb-select="box"]');const search=document.querySelector('[data-jb-layers-search]');search.value='matching';search.dispatchEvent(new win.Event('input',{bubbles:true}));assert.ok(document.querySelector('[data-jb-select="box"]'));assert.ok(document.querySelector('[data-jb-select="leaf"]'));assert.equal(document.querySelector('[data-jb-select="other"]'),null);
 search.value='';search.dispatchEvent(new win.Event('input',{bubbles:true}));document.querySelector('[data-jb-collapse="box"]').click();assert.equal(document.querySelector('[data-jb-select="leaf"]').closest('.jb-layer-children').hidden,true);
 const pick=document.querySelector('[data-jb-select="box"]'),name=pick.querySelector('.jb-layer-name');name.dispatchEvent(new win.MouseEvent('dblclick',{bubbles:true,cancelable:true}));const input=document.querySelector('.jb-layer-rename');assert.ok(input);assert.equal(input.parentElement.matches('button'),false);assert.equal(pick.hidden,true);input.dispatchEvent(new win.MouseEvent('click',{bubbles:true,cancelable:true}));input.dispatchEvent(new win.MouseEvent('dblclick',{bubbles:true,cancelable:true}));assert.ok(input.isConnected);input.value='Renamed box';input.dispatchEvent(new win.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));await wait();click(document,'[data-jb-action="save"]');await wait();
 assert.equal(requests.at(-1).document.sections[0].editor_label,'Renamed box');click(document,'[data-jb-action="undo"]');await wait();click(document,'[data-jb-action="save"]');await wait();assert.equal(requests.at(-1).document.sections[0].editor_label,'Main');
});

test('landing builder API pins post_id for draft save and publish without exposing site chrome UI',async t=>{
 const {document,requests}=boot(t,{postId:77,pageTitle:'Landing page'});click(document,'[data-jb-action="save"]');await wait();const saved=requests.findLast(r=>r.operation==='save');assert.equal(saved.document.sections.length,2);assert.equal(saved.postId,'77');click(document,'[data-jb-action="publish"]');await wait();const published=requests.findLast(r=>r.operation==='publish');assert.ok(published);assert.equal(published.postId,'77');assert.equal(published.document.sections.length,2);assert.equal(document.querySelector('[data-jb-panel="chrome"]'),null);assert.equal(document.querySelector('[data-jb-tab="chrome"]'),null);assert.match(document.querySelector('[data-jb-status]').textContent,/برگه منتشر شد/);assert.equal(document.querySelector('[data-jb-status]').dataset.error,'false');
});

test('homepage publication succeeds when the Chrome title element is absent',async t=>{
 const {document,requests}=boot(t);document.querySelector('[data-jb-chrome-title]')?.remove();click(document,'[data-jb-action="publish"]');await wait();const published=requests.findLast(r=>r.operation==='publish');assert.ok(published);assert.equal(published.document.sections.length,2);assert.match(document.querySelector('[data-jb-status]').textContent,/صفحهٔ اصلی/);assert.equal(document.querySelector('[data-jb-status]').dataset.error,'false');
});


test('R159 preset apply requires confirmation and updates the actual draft transaction',async t=>{
 const{document,win,requests}=boot(t);win.jluxeBuilder2.presets={fresh:{label:'Fresh',homepage:{sections:[{id:'preset-node',type:'heading',title:'Fresh layout',enabled:true}]}}};let confirms=0;win.confirm=()=>{confirms++;return true;};const apply=document.createElement('button');apply.dataset.jbApplyPreset='fresh';document.querySelector('#jluxe-builder2').appendChild(apply);apply.click();await wait();assert.equal(confirms,1);click(document,'[data-jb-action="save"]');await wait();assert.equal(requests.findLast(r=>r.operation==='save').document.sections[0].title,'Fresh layout');
});

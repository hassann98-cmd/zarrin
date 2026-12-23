import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {JSDOM} from 'jsdom';
const source=fs.readFileSync(new URL('../assets/js/builder-preview.js',import.meta.url),'utf8');
function boot(t,html='<body></body>'){
 const dom=new JSDOM('<html><head></head>'+html+'</html>',{runScripts:'outside-only',url:'https://shop.test/?preview=1',referrer:'https://shop.test/wp-admin/admin.php'});t.after(()=>dom.window.close());
 const w=dom.window,messages=[],parent={postMessage:(message,origin)=>messages.push({message,origin})};
 Object.defineProperty(w,'parent',{value:parent});w.jluxeBuilderPreview={parentOrigin:'https://shop.test'};w.eval(source);
 return {dom,w,parent,messages};
}
test('head-loaded preview bridge waits for body before ready and scrolls newly selected nodes',t=>{
 const {w,parent,messages}=boot(t,'<body></body>');
 assert.equal(messages.length,0);
 const node=w.document.createElement('div');node.dataset.jvbNode='new-image';node.getBoundingClientRect=()=>({top:250});Object.defineProperty(w,'scrollY',{value:30,configurable:true});w.document.body.appendChild(node);
 w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
 assert.equal(messages.length,1);assert.deepEqual(Array.from(messages[0].message.nodes),['new-image']);
 w.dispatchEvent(new w.MessageEvent('message',{source:parent,origin:'https://shop.test',data:{source:'jluxe-builder-editor',type:'select',id:'new-image',scroll:false}}));
 assert.equal(messages.some(item=>item.message.type==='selected-position'),false);
 w.dispatchEvent(new w.MessageEvent('message',{source:parent,origin:'https://shop.test',data:{source:'jluxe-builder-editor',type:'select',id:'new-image',scroll:true}}));
 assert.ok(messages.some(item=>item.message.type==='selected-position'&&item.message.id==='new-image'&&item.message.top===280));assert.equal(node.hasAttribute('data-jb-selected'),true);
});

test('preview selection toolbar, inline text edit and live patch use the validated parent bridge',t=>{
 const {w,parent,messages}=boot(t,'<body><div class="jvb-node-preview" data-jvb-node="heading-1" data-jvb-type="heading"><section><h2>Before</h2></section></div></body>');
 w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
 const wrapper=w.document.querySelector('[data-jvb-node]'),heading=w.document.querySelector('h2');
 w.dispatchEvent(new w.MessageEvent('message',{source:parent,origin:'https://shop.test',data:{source:'jluxe-builder-editor',type:'select',id:'heading-1'}}));
 assert.equal(wrapper.hasAttribute('data-jb-selected'),true);assert.equal(w.document.querySelector('.jvb-hover-toolbar').hidden,false);
 w.dispatchEvent(new w.MessageEvent('message',{source:parent,origin:'https://shop.test',data:{source:'jluxe-builder-editor',type:'patch-node',node:{id:'heading-1',type:'heading',title:'Patched'}}}));
 assert.equal(heading.textContent,'Patched');
 heading.dispatchEvent(new w.MouseEvent('dblclick',{bubbles:true,cancelable:true}));
 assert.equal(heading.getAttribute('contenteditable'),'plaintext-only');heading.textContent='Edited text';
 heading.dispatchEvent(new w.FocusEvent('focusout',{bubbles:true}));
 assert.ok(messages.some(item=>item.message.type==='inline-edit'&&item.message.field==='title'&&item.message.value==='Edited text'));
 const context=new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:12,clientY:15});heading.dispatchEvent(context);
 assert.equal(w.document.querySelector('.jvb-context-menu').hidden,false);
});

test('CTA inline edits route title, description and button label to distinct fields and patch the matching controls',t=>{
 const {w,parent,messages}=boot(t,'<body><div class="jvb-node-preview" data-jvb-node="cta-1" data-jvb-type="cta"><section class="jluxe-home-section jluxe-home-cta"><h2 class="jluxe-home-cta__title">Title</h2><p class="jluxe-home-cta__description">Description</p><a class="jluxe-home-cta__button">Button</a></section></div></body>');
 const wrapper=w.document.querySelector('[data-jvb-node]'),title=wrapper.querySelector('h2'),description=wrapper.querySelector('p'),button=wrapper.querySelector('a');
 for(const [element,field,value] of [[title,'title','New title'],[description,'content','New description'],[button,'button_label','New button']]){
  element.dispatchEvent(new w.MouseEvent('dblclick',{bubbles:true,cancelable:true}));
  assert.equal(element.getAttribute('contenteditable'),'plaintext-only');element.textContent=value;
  element.dispatchEvent(new w.FocusEvent('focusout',{bubbles:true}));
  assert.ok(messages.some(item=>item.message.type==='inline-edit'&&item.message.id==='cta-1'&&item.message.field===field&&item.message.value===value));
 }
 w.dispatchEvent(new w.MessageEvent('message',{source:parent,origin:'https://shop.test',data:{source:'jluxe-builder-editor',type:'patch-node',node:{id:'cta-1',type:'cta',title:'Patched title',content:'Patched description',button_label:'Patched button'}}}));
 assert.equal(title.textContent,'Patched title');assert.equal(description.textContent,'Patched description');assert.equal(button.textContent,'Patched button');
});

test('preview toolbar actions keep the toolbar node target and design patches clear stale inline styles and refresh shadow classes',t=>{
 const {w,parent,messages}=boot(t,'<body><div class="jvb-node-preview" data-jvb-node="one" data-jvb-type="heading"><section class="jluxe-home-section jluxe-section-shadow-small" style="background-color: red; color: blue; padding: 12px; margin-top: 3px; margin-bottom: 4px; border-radius: 8px; text-align: center; border: 1px solid red; max-width: 500px; --jvb-text: red"><h2>One</h2></section></div><div class="jvb-node-preview" data-jvb-node="two" data-jvb-type="heading"><h2>Two</h2></div></body>');
 const one=w.document.querySelector('[data-jvb-node="one"]'),two=w.document.querySelector('[data-jvb-node="two"]'),toolbar=w.document.querySelector('.jvb-hover-toolbar'),target=one.querySelector('section');
 two.dispatchEvent(new w.MouseEvent('mouseover',{bubbles:true}));toolbar.dataset.nodeId='one';
 toolbar.querySelector('[data-jvb-tool="up"]').dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true}));
 assert.ok(messages.some(item=>item.message.type==='context-action'&&item.message.id==='one'&&item.message.action==='up'));
 w.dispatchEvent(new w.MessageEvent('message',{source:parent,origin:'https://shop.test',data:{source:'jluxe-builder-editor',type:'patch-node',node:{id:'one',type:'heading',title:'One',design_enabled:false,section_shadow:'medium'}}}));
 for(const property of ['backgroundColor','color','padding','marginTop','marginBottom','borderRadius','textAlign','border','maxWidth'])assert.equal(target.style[property],'',property+' should clear when design is disabled');
 assert.equal(target.style.getPropertyValue('--jvb-text'),'');assert.equal(target.classList.contains('jluxe-section-shadow-small'),false);assert.equal(target.classList.contains('jluxe-section-shadow-medium'),true);
 w.dispatchEvent(new w.MessageEvent('message',{source:parent,origin:'https://shop.test',data:{source:'jluxe-builder-editor',type:'patch-node',node:{id:'one',type:'heading',title:'One',design_enabled:true,design:{background:'#ffffff',text_color:'#112233',padding:16,border_color:'#aabbcc'},section_shadow:'large'}}}));
 assert.equal(target.style.backgroundColor,'rgb(255, 255, 255)');assert.equal(target.style.color,'rgb(17, 34, 51)');assert.equal(target.style.padding,'16px');assert.equal(target.classList.contains('jluxe-section-shadow-large'),true);assert.equal(target.classList.contains('jluxe-section-shadow-medium'),false);
 w.dispatchEvent(new w.MessageEvent('message',{source:parent,origin:'https://shop.test',data:{source:'jluxe-builder-editor',type:'patch-node',node:{id:'one',type:'heading',title:'One',design_enabled:false,design:{padding_desktop:{top:24,right:12,bottom:8,left:12},padding_tablet:{top:16,right:8,bottom:8,left:8},padding_mobile:{top:8,right:4,bottom:8,left:4},radius_sides:{top_left:8,top_right:12,bottom_right:16,bottom_left:20},background_type:'gradient',gradient_start:'#123456',gradient_end:'#abcdef',gradient_angle:220,line_height:1.7}}}}));
 assert.equal(target.classList.contains('jluxe-design-custom-padding'),true);assert.equal(target.style.getPropertyValue('--jvb-padding-mobile-top'),'8px');assert.equal(target.style.getPropertyValue('--jvb-radius-bottom-left'),'20px');assert.equal(target.style.getPropertyValue('--jvb-line-height'),'1.7');assert.ok(target.style.backgroundImage.includes('linear-gradient(220deg'));
});

test('button live patches preserve the inline SVG icon and rgba overlays become valid rgba gradients',t=>{
 const {w,parent}=boot(t,'<body><div class="jvb-node-preview" data-jvb-node="button-1" data-jvb-type="button"><section><a class="jluxe-builder-button jluxe-builder-button--primary"><span>Old</span><svg class="jluxe-builder-button__icon"><path d="M0 0"></path></svg></a></section></div><div class="jvb-node-preview" data-jvb-node="image-1" data-jvb-type="image"><section class="jluxe-designed-section"></section></div></body>');
 const button=w.document.querySelector('.jluxe-builder-button'),icon=button.querySelector('svg');
 w.dispatchEvent(new w.MessageEvent('message',{source:parent,origin:'https://shop.test',data:{source:'jluxe-builder-editor',type:'patch-node',node:{id:'button-1',type:'button',title:'New label'}}}));
 assert.equal(button.querySelector('span').textContent,'New label');assert.equal(button.querySelector('svg'),icon);
 const image=w.document.querySelector('[data-jvb-node="image-1"]');
 w.dispatchEvent(new w.MessageEvent('message',{source:parent,origin:'https://shop.test',data:{source:'jluxe-builder-editor',type:'patch-node',node:{id:'image-1',type:'image',design_enabled:true,design:{background_type:'image',background_image:'https://shop.test/image.jpg',overlay_color:'rgba(12,34,56,0.5)',overlay_opacity:40}}}}));
 assert.match(image.querySelector('section').style.backgroundImage,/rgba\(12,34,56,0\.2\)/);
});

test('hero slide text, button colors, and independent desktop/mobile positions patch live without iframe reload',t=>{
 const {w,parent}=boot(t,'<body><div data-jvb-node="hero-1" data-jvb-type="hero"><section><div data-jluxe-hero-slide data-jvb-hero-index="0"><a class="jluxe-hero__card"><span data-jvb-hero-overlay></span><div data-jvb-hero-content data-x-desktop="start" data-y-desktop="center"><span data-jvb-hero-title>Old title</span><span data-jvb-hero-subtitle>Old subtitle</span><span data-jvb-hero-button>Old button</span></div></a></div></section></div></body>');
 const send=node=>w.dispatchEvent(new w.MessageEvent('message',{source:parent,origin:'https://shop.test',data:{source:'jluxe-builder-editor',type:'patch-node',node}}));
 const hero={id:'hero-1',type:'hero',items:[{title:'New title',subtitle:'New subtitle',button:'Explore',button_color:'#123456',button_text_color:'#abcdef',content_position:'start',content_x_desktop:'end',content_y_desktop:'bottom',offset_x_desktop:12,offset_y_desktop:8,content_x_mobile:'center',content_y_mobile:'top',offset_x_mobile:5,offset_y_mobile:7,button_align:'center',overlay_opacity:45}]};
 send(hero);
 const slide=w.document.querySelector('[data-jluxe-hero-slide]'),content=slide.querySelector('[data-jvb-hero-content]'),button=slide.querySelector('[data-jvb-hero-button]');
 assert.equal(slide.querySelector('[data-jvb-hero-title]').textContent,'New title');assert.equal(slide.querySelector('[data-jvb-hero-subtitle]').textContent,'New subtitle');assert.equal(button.textContent,'Explore');
 assert.equal(content.dataset.xDesktop,'end');assert.equal(content.dataset.yDesktop,'bottom');assert.equal(content.dataset.xMobile,'center');assert.equal(content.dataset.yMobile,'top');assert.equal(content.dataset.buttonAlign,'center');
 assert.equal(content.style.getPropertyValue('--jhb-offset-x-desktop'),'12%');assert.equal(content.style.getPropertyValue('--jhb-offset-y-mobile'),'7%');assert.equal(slide.querySelector('[data-jvb-hero-overlay]').style.getPropertyValue('--jhb-overlay-opacity'),'0.45');
 assert.equal(button.style.backgroundColor,'rgb(18, 52, 86)');assert.equal(button.style.color,'rgb(171, 205, 239)');
 send({...hero,items:[{...hero.items[0],title:'',subtitle:'',button:'Only button'}]});
 assert.equal(content.querySelector('[data-jvb-hero-title]'),null);assert.equal(content.querySelector('[data-jvb-hero-subtitle]'),null);assert.equal(content.querySelector('[data-jvb-hero-button]').textContent,'Only button');
 send({...hero,items:[{...hero.items[0],title:'',subtitle:'',button:''}]});
 assert.equal(slide.querySelector('[data-jvb-hero-content]'),null);assert.equal(slide.querySelector('[data-jvb-hero-overlay]'),null);
});

test('announcement bar color live patch injects shared styles without requiring a footer edit',t=>{
 const {w,parent}=boot(t,'<body><div id="jluxe-announcement-bar"></div></body>');
 const bar=w.document.getElementById('jluxe-announcement-bar');
 w.dispatchEvent(new w.MessageEvent('message',{source:parent,origin:'https://shop.test',data:{source:'jluxe-builder-editor',type:'patch-chrome',section:'announcement_bar',key:'background_color',value:'#123456'}}));
 assert.equal(bar.style.getPropertyValue('--jvb-announcement-bg'),'#123456');assert.equal(bar.dataset.jvbChromePatch,'true');
 const patchStyle=w.document.querySelector('[data-jvb-chrome-patch-style]');assert.ok(patchStyle);assert.match(patchStyle.textContent,/#jluxe-announcement-bar\[data-jvb-chrome-patch\]/);
});

test('drop indicator and drop message distinguish before, after, and inside container placement',t=>{
 const {w,messages}=boot(t,'<body><div class="jvb-node-preview" data-jvb-node="box" data-jvb-type="container"><section class="jluxe-builder-container"></section></div><div class="jvb-node-preview" data-jvb-node="other" data-jvb-type="heading"><h2>Title</h2></div></body>');
 const box=w.document.querySelector('[data-jvb-node="box"]'),other=w.document.querySelector('[data-jvb-node="other"]');
 box.getBoundingClientRect=()=>({top:100,bottom:300,left:40,right:440,width:400,height:200});other.getBoundingClientRect=()=>({top:350,bottom:450,left:40,right:440,width:400,height:100});
 const dataTransfer={types:['text/x-jb-type'],dropEffect:'',getData:type=>type==='text/x-jb-type'?'heading':'',setData(){}};
 const fire=(type,target,y)=>{const event=new w.Event(type,{bubbles:true,cancelable:true});Object.defineProperty(event,'clientY',{value:y});Object.defineProperty(event,'dataTransfer',{value:dataTransfer});target.dispatchEvent(event);};
 fire('dragover',box.querySelector('section'),200);assert.equal(w.document.querySelector('.jvb-drop-indicator').dataset.position,'inside');
 fire('drop',box.querySelector('section'),200);
 assert.ok(messages.some(item=>item.message.type==='drop'&&item.message.targetId==='box'&&item.message.position==='inside'));
 fire('dragover',other,351);assert.equal(w.document.querySelector('.jvb-drop-indicator').dataset.position,'before');
 fire('drop',other,351);assert.ok(messages.some(item=>item.message.targetId==='other'&&item.message.position==='before'));
 fire('dragover',other,449);fire('drop',other,449);assert.ok(messages.some(item=>item.message.targetId==='other'&&item.message.position==='after'));
});

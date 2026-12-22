import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {JSDOM} from 'jsdom';
const source=fs.readFileSync(new URL('../assets/js/builder-preview.js',import.meta.url),'utf8');
function boot(t,html='<body></body>'){
 const dom=new JSDOM('<html><head></head>'+html+'</html>',{runScripts:'outside-only',url:'https://shop.test/?preview=1'});t.after(()=>dom.window.close());
 const w=dom.window,messages=[],parent={postMessage:(message,origin)=>messages.push({message,origin})};
 Object.defineProperty(w,'parent',{value:parent});w.jluxeBuilderPreview={parentOrigin:'https://shop.test'};w.eval(source);
 return {dom,w,parent,messages};
}
test('head-loaded preview bridge waits for body before ready and scrolls newly selected nodes',t=>{
 const {w,parent,messages}=boot(t,'<body></body>');
 assert.equal(messages.length,0);
 const node=w.document.createElement('div');node.dataset.jvbNode='new-image';let scrolled=false;node.scrollIntoView=()=>{scrolled=true;};w.document.body.appendChild(node);
 w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
 assert.equal(messages.length,1);assert.deepEqual(Array.from(messages[0].message.nodes),['new-image']);
 w.dispatchEvent(new w.MessageEvent('message',{source:parent,origin:'https://shop.test',data:{source:'jluxe-builder-editor',type:'select',id:'new-image'}}));
 assert.equal(scrolled,true);assert.equal(node.hasAttribute('data-jb-selected'),true);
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

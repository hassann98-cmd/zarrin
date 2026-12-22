/* Private preview bridge: all editor communication is origin- and source-checked. */
(function (win, doc) {
 'use strict';
 var origin = win.jluxeBuilderPreview?.parentOrigin;
 if (!origin || win.parent === win) return;
 var style = doc.createElement('style');
 style.textContent = `
 [data-jvb-node]{min-height:24px;position:relative;outline:1px solid transparent;outline-offset:1px;transition:outline-color .12s,filter .12s,opacity .12s}
 [data-jvb-node]:hover{outline:1px dashed #0d9488;outline-offset:1px}
 [data-jvb-node][data-jb-selected]{outline:3px solid #0f766e;outline-offset:2px}
 [data-jvb-node][data-jvb-disabled="true"]{opacity:.55;filter:grayscale(.35)}
 .jluxe-builder-container:empty{min-height:100px;border:2px dashed #5eead4;background:#f0fdfa}
 .jluxe-builder-container:empty:after{content:"کانتینر خالی — از پنل المان اضافه کنید";font:13px Tahoma;color:#0f766e;padding:16px}
 .jvb-preview-placeholder{display:flex;align-items:center;gap:12px;min-height:100px;padding:20px;border:2px dashed #0d9488;background:#f0fdfa;color:#134e4a;border-radius:10px}
 .jvb-preview-placeholder__copy{display:grid;gap:8px}.jvb-preview-placeholder__badge{font-size:11px}
 .jvb-column-handle{position:fixed;z-index:2147483646;width:12px;min-height:32px;padding:0;border:0;border-radius:6px;background:#0d9488;cursor:col-resize;touch-action:none;transform:translateX(-50%)}
 .jvb-column-handle:focus-visible{outline:3px solid #111827}
 .jvb-hover-toolbar{position:fixed;z-index:2147483645;display:flex;align-items:center;gap:3px;max-width:min(96vw,620px);padding:4px 6px;border:1px solid #cceee8;border-radius:10px;background:#fff;color:#0f172a;box-shadow:0 5px 22px #0f172a26;font:12px/1.4 Tahoma,Arial,sans-serif;direction:rtl;white-space:nowrap}
 .jvb-hover-toolbar[hidden],.jvb-context-menu[hidden],.jvb-drop-indicator[hidden]{display:none}
 .jvb-hover-toolbar button,.jvb-context-menu button{border:0;border-radius:6px;background:transparent;color:inherit;padding:5px 7px;font:inherit;cursor:pointer}
 .jvb-hover-toolbar button:hover,.jvb-context-menu button:hover{background:#f0fdfa;color:#0f766e}
 .jvb-hover-toolbar__label{padding:0 6px;font-weight:700;color:#0f766e;max-width:120px;overflow:hidden;text-overflow:ellipsis}
 .jvb-hover-toolbar__handle{cursor:grab!important;touch-action:none;font-size:16px!important}
 .jvb-hover-toolbar__handle:active{cursor:grabbing!important}
 .jvb-insert-here{background:#0d9488!important;color:#fff!important;font-weight:700!important}
 .jvb-floating-insert{position:fixed;z-index:2147483644;transform:translate(-50%,-50%);padding:5px 11px;border:1px solid #0d9488;border-radius:999px;background:#fff;color:#0f766e;box-shadow:0 3px 12px #0f172a20;font:700 11px Tahoma,Arial,sans-serif;cursor:pointer;white-space:nowrap}
 .jvb-floating-insert[hidden]{display:none}
 .jvb-drop-indicator{position:fixed;z-index:2147483647;height:4px;border-radius:4px;background:#0d9488;box-shadow:0 0 0 2px #fff,0 2px 12px #0d948888;pointer-events:none}
 .jvb-drop-indicator[data-position="inside"]{height:auto;border:3px solid #0d9488;background:#0d948811;box-shadow:inset 0 0 0 1px #fff,0 0 0 3px #ccfbf1}
 .jvb-context-menu{position:fixed;z-index:2147483647;min-width:170px;padding:5px;border:1px solid #d5e7e3;border-radius:10px;background:#fff;color:#172033;box-shadow:0 12px 35px #0f172a30;font:12px Tahoma,Arial,sans-serif}
 .jvb-context-menu button{display:block;width:100%;text-align:right;padding:8px}
 [contenteditable="plaintext-only"]{outline:2px solid #0d9488!important;outline-offset:2px;cursor:text}
 `;
 doc.head.appendChild(style);
 var selectedId = null, hoverId = null, activeDrag = null, activeDrop = null, inlineEdit = null;
 var handles = doc.createElement('div'); handles.setAttribute('data-jvb-resizers', ''); doc.documentElement.appendChild(handles);
 var toolbar = doc.createElement('div'); toolbar.className='jvb-hover-toolbar'; toolbar.hidden=true; toolbar.setAttribute('role','toolbar'); toolbar.setAttribute('aria-label','ابزارهای المان انتخاب‌شده');
 toolbar.innerHTML='<button type="button" class="jvb-hover-toolbar__handle" draggable="true" data-jvb-tool="drag" title="کشیدن المان" aria-label="کشیدن المان">⠿</button><span class="jvb-hover-toolbar__label" data-jvb-toolbar-label></span><button type="button" data-jvb-tool="up" title="انتقال بالا">↑</button><button type="button" data-jvb-tool="down" title="انتقال پایین">↓</button><button type="button" data-jvb-tool="duplicate" title="تکثیر">⧉</button><button type="button" data-jvb-tool="settings" title="تنظیمات">⚙</button><button type="button" data-jvb-tool="toggle" title="خاموش/روشن">◉</button><button type="button" data-jvb-tool="remove" title="حذف">×</button><button type="button" class="jvb-insert-here" data-jvb-tool="insert">＋ افزودن اینجا</button>';
 doc.documentElement.appendChild(toolbar);
 var floatingInsert=doc.createElement('button');floatingInsert.type='button';floatingInsert.className='jvb-floating-insert';floatingInsert.textContent='+ افزودن المان اینجا';floatingInsert.hidden=true;doc.documentElement.appendChild(floatingInsert);
 var indicator=doc.createElement('div');indicator.className='jvb-drop-indicator';indicator.hidden=true;doc.documentElement.appendChild(indicator);
 var contextMenu=doc.createElement('div');contextMenu.className='jvb-context-menu';contextMenu.hidden=true;contextMenu.setAttribute('role','menu');
 [['parent','انتخاب والد'],['duplicate','تکثیر'],['toggle','مخفی / نمایش'],['copy-style','کپی استایل'],['paste-style','چسباندن استایل'],['remove','حذف']].forEach(function(item){var b=doc.createElement('button');b.type='button';b.dataset.jvbContextAction=item[0];b.setAttribute('role','menuitem');b.textContent=item[1];contextMenu.appendChild(b);});doc.documentElement.appendChild(contextMenu);
 function send(type, data) { win.parent.postMessage(Object.assign({source:'jluxe-builder-preview',type:type},data),origin); }
 function nodeFor(id){return Array.from(doc.querySelectorAll('[data-jvb-node]')).find(function(item){return item.dataset.jvbNode===id;})||null;}
 function nodeType(node){return node?.dataset.jvbType||node?.querySelector('[data-jvb-preview-type]')?.dataset.jvbPreviewType||'';}
 function persianType(type){var names={container:'کانتینر',spacer:'فاصله',heading:'تیتر',text:'متن',image:'تصویر',button:'دکمه',cta:'دعوت به اقدام',html:'کد HTML',hero:'قهرمان',stories:'داستان‌ها',product_grid:'گرید محصولات',tabbed_products:'محصولات زبانه‌ای',countdown_deal:'پیشنهاد زمان‌دار',category_grid:'گرید دسته‌ها',category_showcase:'نمایش دسته',banner:'بنر',banner_two:'دو بنر',banner_three:'سه بنر',banner_slider:'اسلایدر بنر',banner_collage:'کلاژ بنر',brand_marquee:'نوار برند',brand_video_campaigns:'ویدیوی برند',brick_products:'محصولات آجری',special_products:'محصولات ویژه',recommended_panels:'پنل پیشنهادی',trust:'اعتمادسازی',blog:'وبلاگ'};return names[type]||type||'المان';}
 function rectOf(node){return node.getBoundingClientRect();}
 function placeToolbar(node){if(!node){toolbar.hidden=true;floatingInsert.hidden=true;return;}var r=rectOf(node);toolbar.hidden=false;toolbar.querySelector('[data-jvb-toolbar-label]').textContent=persianType(nodeType(node));var top=Math.max(3,r.top-42),left=Math.min(Math.max(4,r.left),Math.max(4,win.innerWidth-toolbar.offsetWidth-4));toolbar.style.top=top+'px';toolbar.style.left=left+'px';toolbar.dataset.nodeId=node.dataset.jvbNode;
  floatingInsert.hidden=false;floatingInsert.dataset.nodeId=node.dataset.jvbNode;floatingInsert.dataset.position=nodeType(node)==='container'?'inside':'after';floatingInsert.style.left=Math.max(12,Math.min(win.innerWidth-12,r.left+r.width/2))+'px';floatingInsert.style.top=Math.min(win.innerHeight-20,Math.max(24,r.bottom+4))+'px';
 }
 function activeNode(){return nodeFor(hoverId)||nodeFor(selectedId);}
 function resizers() {
  if (activeDrag) return; handles.replaceChildren();var node=nodeFor(selectedId),grid=node?.querySelector('.jluxe-builder-container');if(!grid||!grid.getBoundingClientRect().width)return;
  var computed=win.getComputedStyle(grid),tracks=computed.gridTemplateColumns.split(/\s+/).map(parseFloat),columns=parseInt(computed.getPropertyValue('--jbc-cols'),10);
  if(tracks.length!==columns||columns<2||computed.display!=='grid'||tracks.some(function(v){return !Number.isFinite(v)||v<=0;}))return;
  var total=tracks.reduce(function(a,b){return a+b;},0),gap=parseFloat(computed.columnGap)||0,box=grid.getBoundingClientRect(),offset=0;
  for(var i=0;i<columns-1;i++){offset+=tracks[i];(function(index,edge){var handle=doc.createElement('button');handle.type='button';handle.className='jvb-column-handle';handle.setAttribute('aria-label','تغییر مرز ستون '+(index+1)+'؛ کلیدهای چپ و راست');handle.style.top=Math.max(0,box.top)+'px';handle.style.height=Math.min(160,Math.max(32,box.height))+'px';handle.style.left=(computed.direction==='rtl'?box.right-edge:box.left+edge)+'px';
   function apply(delta,commit){var values=tracks.map(function(v){return v/total*100;}),change=delta/total*100;change=Math.max(1-values[index],Math.min(values[index+1]-1,change));values[index]+=change;values[index+1]-=change;var ratios=values.map(function(v){return Number(v.toFixed(3));});grid.style.setProperty('--jbc-tracks',ratios.map(function(v){return'minmax(0,'+v+'fr)';}).join(' '));if(commit)send('resize',{id:selectedId,ratios:ratios});}
   handle.addEventListener('pointerdown',function(e){e.preventDefault();e.stopPropagation();activeDrag={x:e.clientX,id:e.pointerId};handle.setPointerCapture?.(e.pointerId);});handle.addEventListener('pointermove',function(e){if(activeDrag?.id===e.pointerId)apply((e.clientX-activeDrag.x)*(computed.direction==='rtl'?-1:1),false);});
   function finish(e){if(activeDrag?.id!==e.pointerId)return;apply((e.clientX-activeDrag.x)*(computed.direction==='rtl'?-1:1),true);activeDrag=null;resizers();}handle.addEventListener('pointerup',finish);handle.addEventListener('pointercancel',function(){activeDrag=null;resizers();});handle.addEventListener('keydown',function(e){if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;e.preventDefault();apply((e.key==='ArrowRight'?1:-1)*(computed.direction==='rtl'?-1:1)*total/100,true);resizers();});handles.appendChild(handle);
  })(i,offset+gap*(i+.5));}
 }
 function setDrop(target,position){activeDrop={target:target,position:position};if(!target){indicator.hidden=true;return;}var r=rectOf(target);indicator.hidden=false;indicator.dataset.position=position;if(position==='inside'){indicator.style.top=r.top+'px';indicator.style.left=r.left+'px';indicator.style.width=r.width+'px';indicator.style.height=r.height+'px';}else{indicator.style.top=(position==='before'?r.top:r.bottom-2)+'px';indicator.style.left=r.left+'px';indicator.style.width=r.width+'px';indicator.style.height='4px';}}
 function dropTarget(event){var target=event.target.closest?.('[data-jvb-node]');if(!target)return {target:null,position:'after'};var r=rectOf(target),ratio=(event.clientY-r.top)/Math.max(r.height,1);if(nodeType(target)==='container'&&ratio>.28&&ratio<.72)return {target:target,position:'inside'};return {target:target,position:ratio<.5?'before':'after'};}
 function updateSelected(id,scroll){selectedId=id;doc.querySelectorAll('[data-jvb-node]').forEach(function(node){node.toggleAttribute('data-jb-selected',node.dataset.jvbNode===id);});placeToolbar(activeNode());resizers();if(scroll){var selected=nodeFor(id);if(selected){var r=rectOf(selected);send('selected-position',{id:id,top:r.top+win.scrollY});}}}
 function allowedEdit(node,target){var type=nodeType(node),tag=target.tagName;if(type==='heading'&&/^H[1-6]$/.test(tag))return 'title';if(type==='text'){if(target.closest('.jluxe-product-description'))return 'content';if(/^H[1-6]$/.test(tag))return 'title';}if(type==='button'&&target.closest('a,button'))return 'title';if(type==='cta'){if(target.closest('h2.jluxe-home-cta__title'))return 'title';if(target.closest('.jluxe-home-cta__description'))return 'content';if(target.closest('a.jluxe-home-cta__button'))return 'button_label';}return null;}
 function beginInlineEdit(event,node){var target=event.target.closest?.('h1,h2,h3,h4,h5,h6,p,a,button,.jluxe-product-description');if(!target)return;var field=allowedEdit(node,target);if(!field)return;event.preventDefault();event.stopImmediatePropagation();inlineEdit={node:node,target:target,field:field,original:target.textContent||''};target.setAttribute('contenteditable','plaintext-only');target.focus();var range=doc.createRange();range.selectNodeContents(target);range.collapse(false);var selection=win.getSelection();selection?.removeAllRanges();selection?.addRange(range);}
 function finishInlineEdit(commit){if(!inlineEdit)return;var edit=inlineEdit;inlineEdit=null;edit.target.removeAttribute('contenteditable');if(commit){var value=(edit.target.textContent||'').slice(0,5000);send('inline-edit',{id:edit.node.dataset.jvbNode,field:edit.field,value:value});}else edit.target.textContent=edit.original;}
 function performTool(action,node){if(!node)return;var message={id:node.dataset.jvbNode};if(action==='settings'){send('select',{id:message.id});return;}if(action==='insert'){send('insert-here',{id:message.id,position:nodeType(node)==='container'?'inside':'after'});return;}if(action==='up'||action==='down'){send('context-action',{id:message.id,action:action});return;}send('context-action',{id:message.id,action:action==='duplicate'?'duplicate':action==='toggle'?'toggle':action==='remove'?'remove':action});}
 toolbar.addEventListener('click',function(event){var button=event.target.closest('[data-jvb-tool]');if(!button)return;event.preventDefault();event.stopPropagation();performTool(button.dataset.jvbTool,nodeFor(toolbar.dataset.nodeId)||activeNode());});
 toolbar.addEventListener('dragstart',function(event){if(event.target.dataset.jvbTool!=='drag')return;var node=nodeFor(toolbar.dataset.nodeId);if(!node)return;activeDrag={nodeId:node.dataset.jvbNode};event.dataTransfer.setData('text/x-jb-node',node.dataset.jvbNode);event.dataTransfer.effectAllowed='move';});
 floatingInsert.addEventListener('click',function(event){event.preventDefault();send('insert-here',{id:floatingInsert.dataset.nodeId,position:floatingInsert.dataset.position});});
 contextMenu.addEventListener('click',function(event){var action=event.target.closest('[data-jvb-context-action]')?.dataset.jvbContextAction;if(!action)return;send('context-action',{id:contextMenu.dataset.nodeId,action:action});contextMenu.hidden=true;});
 doc.addEventListener('mouseover',function(event){var node=event.target.closest?.('[data-jvb-node]');if(!node)return;hoverId=node.dataset.jvbNode;placeToolbar(node);});
 doc.addEventListener('mouseout',function(event){var node=event.target.closest?.('[data-jvb-node]');if(!node||node.contains(event.relatedTarget)||toolbar.contains(event.relatedTarget)||floatingInsert.contains(event.relatedTarget))return;hoverId=null;if(!selectedId)placeToolbar(null);else placeToolbar(nodeFor(selectedId));});
 doc.addEventListener('dblclick',function(event){var node=event.target.closest?.('[data-jvb-node]');if(node)beginInlineEdit(event,node);},true);
 doc.addEventListener('keydown',function(event){if(!inlineEdit)return;if(event.key==='Escape'){event.preventDefault();finishInlineEdit(false);}if(event.key==='Enter'&&!event.shiftKey&&inlineEdit.field!=='content'){event.preventDefault();finishInlineEdit(true);}});
 doc.addEventListener('focusout',function(event){if(inlineEdit&&event.target===inlineEdit.target)finishInlineEdit(true);},true);
 doc.addEventListener('contextmenu',function(event){var node=event.target.closest?.('[data-jvb-node]');if(!node)return;event.preventDefault();contextMenu.dataset.nodeId=node.dataset.jvbNode;contextMenu.hidden=false;contextMenu.style.left=Math.min(event.clientX,win.innerWidth-190)+'px';contextMenu.style.top=Math.min(event.clientY,win.innerHeight-220)+'px';});
 doc.addEventListener('pointerdown',function(event){if(!contextMenu.contains(event.target))contextMenu.hidden=true;});
 doc.addEventListener('dragover',function(event){var types=Array.from(event.dataTransfer?.types||[]),isWidget=types.includes('text/x-jb-type'),isNode=types.includes('text/x-jb-node');if(!isWidget&&!isNode)return;event.preventDefault();var hit=dropTarget(event);setDrop(hit.target,hit.position);event.dataTransfer.dropEffect=isNode?'move':'copy';});
 doc.addEventListener('dragleave',function(event){if(!doc.documentElement.contains(event.relatedTarget)){indicator.hidden=true;activeDrop=null;}});
 doc.addEventListener('drop',function(event){var widget=event.dataTransfer?.getData('text/x-jb-type'),moving=event.dataTransfer?.getData('text/x-jb-node');if(!widget&&!moving)return;event.preventDefault();event.stopPropagation();var hit=activeDrop||dropTarget(event),targetId=hit.target?.dataset.jvbNode||null;indicator.hidden=true;activeDrop=null;activeDrag=null;if(moving)send('move',{id:moving,targetId:targetId,position:hit.position});else send('drop',{id:targetId,targetId:targetId,position:hit.position,widget:widget,preset:event.dataTransfer.getData('text/x-jb-preset')});});
 doc.addEventListener('dragend',function(){activeDrag=null;indicator.hidden=true;activeDrop=null;resizers();});
 doc.addEventListener('click',function(event){if(event.target.closest?.('[data-jvb-resizers],.jvb-hover-toolbar,.jvb-floating-insert,.jvb-context-menu'))return;var node=event.target.closest?.('[data-jvb-node]');if(!node)return;event.preventDefault();event.stopImmediatePropagation();send('select',{id:node.dataset.jvbNode});},true);
 doc.addEventListener('submit',function(event){event.preventDefault();event.stopImmediatePropagation();},true);
 win.addEventListener('resize',function(){placeToolbar(activeNode());resizers();});win.addEventListener('scroll',function(){placeToolbar(activeNode());resizers();},true);
 win.addEventListener('message',function(event){if(event.source!==win.parent||event.origin!==origin||event.data?.source!=='jluxe-builder-editor')return;
  if(event.data.type==='select'){updateSelected(event.data.id,true);}
  if(event.data.type==='patch-node'&&event.data.node&&typeof event.data.node.id==='string'){applyPatch(event.data.node);}
 });
 function applyPatch(node){
  var host=nodeFor(node.id);if(!host)return;host.dataset.jvbType=node.type||host.dataset.jvbType;host.dataset.jvbDisabled=String(node.enabled===false||node.enabled==='0');
  var target=host.querySelector('[data-surface-tone],.jluxe-home-section,.jluxe-builder-container,.jluxe-designed-section')||host;
  if(node.type==='heading'){var h=host.querySelector('h1,h2,h3,h4,h5,h6');if(h&&typeof node.title==='string')h.textContent=node.title;}
  if(node.type==='text'){var title=host.querySelector('h1,h2,h3,h4,h5,h6'),content=host.querySelector('.jluxe-product-description');if(title&&typeof node.title==='string')title.textContent=node.title;if(content&&typeof node.content==='string')content.textContent=node.content;}
  if(node.type==='button'){var button=host.querySelector('a,button');if(button&&typeof node.title==='string')button.textContent=node.title;}
  if(node.type==='cta'){
   var ctaTitle=host.querySelector('h2.jluxe-home-cta__title'),ctaContent=host.querySelector('.jluxe-home-cta__description'),ctaButton=host.querySelector('a.jluxe-home-cta__button');
   if(ctaTitle&&typeof node.title==='string')ctaTitle.textContent=node.title;
   if(ctaContent&&typeof node.content==='string')ctaContent.textContent=node.content;
   if(ctaButton&&typeof node.button_label==='string')ctaButton.textContent=node.button_label;
  }
  if(node.type==='spacer'){var spacer=host.querySelector('[aria-hidden="true"]')||target;if(Number.isFinite(Number(node.height)))spacer.style.height=Math.max(0,Math.min(1000,Number(node.height)))+'px';}
  if(node.type==='container'&&typeof node.column_ratios==='string'){var ratios=node.column_ratios.split(',').map(Number);if(ratios.length>=1&&ratios.length<=6&&ratios.every(function(v){return Number.isFinite(v)&&v>0&&v<=100;})){var grid=host.querySelector('.jluxe-builder-container');if(grid){grid.style.setProperty('--jbc-cols',String(ratios.length));grid.style.setProperty('--jbc-tracks',ratios.map(function(v){return'minmax(0,'+v+'fr)';}).join(' '));}}}
  var enabled=node.design_enabled!==false&&node.design_enabled!=='0',design=enabled?(node.design||{}):{};
  var properties={background:'backgroundColor',text_color:'color',padding:'padding',margin_top:'marginTop',margin_bottom:'marginBottom',radius:'borderRadius',align:'textAlign'};
  Object.keys(properties).forEach(function(key){target.style[properties[key]]='';});
  target.style.border='';target.style.maxWidth='';target.style.removeProperty('--jvb-text');
  Object.keys(properties).forEach(function(key){if(design[key]===undefined)return;var val=design[key];if(['padding','margin_top','margin_bottom','radius'].includes(key))val=Math.max(0,Math.min(500,Number(val)||0))+'px';if(key==='align')val=({start:'start',center:'center',end:'end'})[val]||'start';target.style[properties[key]]=val||'';});
  if(design.text_color!==undefined)target.style.setProperty('--jvb-text',design.text_color||'');
  if(design.border_color)target.style.border='1px solid '+design.border_color;
  if(design.width)target.style.maxWidth=design.width==='full'?'none':design.width==='boxed'?'1320px':'';
  var shadow=node.section_shadow||(enabled?design.shadow:'')||'default',shadowNodes=[host].concat(Array.from(host.querySelectorAll('*')));
  shadowNodes.forEach(function(element){['default','none','small','medium','large'].forEach(function(value){element.classList.remove('jluxe-section-shadow-'+value);});});
  if(['none','small','medium','large'].includes(shadow)){var shadowTarget=host.querySelector('.jluxe-home-section,.jluxe-builder-container')||target;shadowTarget.classList.add('jluxe-section-shadow-'+shadow);}
  target.style.boxShadow=({none:'none',small:'0 2px 8px #0f172a14',medium:'0 8px 24px #0f172a20',large:'0 16px 48px #0f172a2e'})[shadow]||'';
  placeToolbar(activeNode());resizers();
 }

 doc.addEventListener('DOMContentLoaded',resizers);if(doc.readyState!=='loading')resizers();
 function ready(){send('ready',{url:win.location.href,nodes:Array.from(doc.querySelectorAll('[data-jvb-node]'),function(node){return node.dataset.jvbNode;})});}
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})(window,document);

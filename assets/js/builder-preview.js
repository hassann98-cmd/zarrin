/* Private preview bridge: all editor communication is origin- and source-checked. */
(function (win, doc) {
 'use strict';
 var origin = win.jluxeBuilderPreview?.parentOrigin;
 if (win.parent === win) return;
 var selectedChromeElement = null;
 var referrerOrigin = '';
 try { referrerOrigin = doc.referrer ? new URL(doc.referrer).origin : ''; } catch (ignore) {}
 var bridgeOriginValid = typeof origin === 'string' && origin.length > 0 && (referrerOrigin ? referrerOrigin === origin : win.location.origin === origin);
 win.open = function () { return null; };
 function editorControl(target) { return !!target?.closest?.('[data-jvb-resizers],.jvb-hover-toolbar,.jvb-floating-insert,.jvb-context-menu'); }
 function lockNavigation(event, kind) {
  if (editorControl(event.target)) return;
  if (inlineEdit && inlineEdit.target.contains(event.target)) return;
  var node = event.target?.closest?.('[data-jvb-node]') || null;
  var chrome = kind === 'click' ? event.target?.closest?.('#jluxe-announcement-bar,#masthead,#jluxe-footer-root') : null;
  var actionable = kind === 'keydown' ? event.target?.closest?.('a[href]') : event.target?.closest?.('a[href],button,[role="link"],[onclick]');
  if (kind === 'click' && chrome && !node) {
   event.preventDefault(); event.stopImmediatePropagation();
   var area = chrome.id === 'jluxe-announcement-bar' ? 'announcement_bar' : chrome.id === 'jluxe-footer-root' ? 'footer' : (event.target.closest('#masthead nav') ? 'header_nav' : 'header');
   if (!bridgeOriginValid) return;
   selectChromeCanvas(area);
   send('select-chrome', { section: area }); return;
  }
  if (kind === 'keydown' && !actionable) return;
  if (kind !== 'keydown' && kind !== 'click' && !node && !actionable) return;
  if (kind === 'click' && !node && !actionable) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!bridgeOriginValid) return;
  if (node) send('select', { id: node.dataset.jvbNode });
  else send('canvas-notice', { message: 'بوم در حالت ویرایش صفحهٔ اصلی است؛ برای ویرایش هدر، فوتر یا صفحهٔ محصول از منوی بالای ویرایشگر استفاده کنید.' });
 }
 doc.addEventListener('click', function (event) { lockNavigation(event, 'click'); }, true);
 doc.addEventListener('auxclick', function (event) { lockNavigation(event, 'auxclick'); }, true);
 doc.addEventListener('keydown', function (event) { if (event.key === 'Enter' || event.key === ' ') lockNavigation(event, 'keydown'); }, true);
 if (!origin || !bridgeOriginValid) return;
 var style = doc.createElement('style');
 style.textContent = `
 [data-jvb-node] a[href]{cursor:pointer}
 [data-jvb-node]:not([data-jvb-type="spacer"]){min-height:24px;position:relative;outline:1px solid transparent;outline-offset:1px;transition:outline-color .12s,filter .12s,opacity .12s}
 [data-jvb-node]:hover{outline:1px dashed #0d9488;outline-offset:1px}
 [data-jvb-node][data-jb-selected]{outline:3px solid #0f766e;outline-offset:2px}
 #jluxe-announcement-bar:hover,#masthead:hover,#jluxe-footer-root:hover{outline:2px dashed #2563eb!important;outline-offset:2px}
 #masthead:hover > .jluxe-header-bar,#masthead:hover > .hidden > nav{outline:2px dashed #2563eb!important;outline-offset:-2px}
 #jluxe-announcement-bar[data-jb-chrome-selected],#masthead[data-jb-chrome-selected],#jluxe-footer-root[data-jb-chrome-selected]{outline:3px solid #2563eb!important;outline-offset:2px}
 #masthead .jluxe-header-bar[data-jb-chrome-selected],#masthead nav[data-jb-chrome-selected]{outline:3px solid #2563eb!important;outline-offset:-2px}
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
 var selectedId = null, hoverId = null, activeDrag = null, activeDrop = null, inlineEdit = null, toolbarHideTimer = null;
 var handles = doc.createElement('div'); handles.setAttribute('data-jvb-resizers', ''); doc.documentElement.appendChild(handles);
 var toolbar = doc.createElement('div'); toolbar.className='jvb-hover-toolbar'; toolbar.hidden=true; toolbar.setAttribute('role','toolbar'); toolbar.setAttribute('aria-label','ابزارهای المان انتخاب‌شده');
 toolbar.innerHTML='<button type="button" class="jvb-hover-toolbar__handle" draggable="true" data-jvb-tool="drag" title="کشیدن المان" aria-label="کشیدن المان">⠿</button><span class="jvb-hover-toolbar__label" data-jvb-toolbar-label></span><button type="button" data-jvb-tool="up" title="انتقال بالا">↑</button><button type="button" data-jvb-tool="down" title="انتقال پایین">↓</button><button type="button" data-jvb-tool="duplicate" title="تکثیر">⧉</button><button type="button" data-jvb-tool="settings" title="تنظیمات">⚙</button><button type="button" data-jvb-tool="toggle" title="خاموش/روشن">◉</button><button type="button" data-jvb-tool="remove" title="حذف">×</button><button type="button" class="jvb-insert-here" data-jvb-tool="insert">＋ افزودن اینجا</button>';
 doc.documentElement.appendChild(toolbar);
 var floatingInsert=doc.createElement('button');floatingInsert.type='button';floatingInsert.className='jvb-floating-insert';floatingInsert.textContent='+ افزودن المان اینجا';floatingInsert.hidden=true;doc.documentElement.appendChild(floatingInsert);
 var indicator=doc.createElement('div');indicator.className='jvb-drop-indicator';indicator.hidden=true;doc.documentElement.appendChild(indicator);
 var contextMenu=doc.createElement('div');contextMenu.className='jvb-context-menu';contextMenu.hidden=true;contextMenu.setAttribute('role','menu');
 [['parent','انتخاب والد'],['duplicate','تکثیر'],['toggle','مخفی / نمایش'],['copy-style','کپی استایل'],['paste-style','چسباندن استایل'],['remove','حذف']].forEach(function(item){var b=doc.createElement('button');b.type='button';b.dataset.jvbContextAction=item[0];b.setAttribute('role','menuitem');b.textContent=item[1];contextMenu.appendChild(b);});doc.documentElement.appendChild(contextMenu);
 function send(type, data) { if (!bridgeOriginValid) return; win.parent.postMessage(Object.assign({source:'jluxe-builder-preview',type:type},data),origin); }
 function nodeFor(id){return Array.from(doc.querySelectorAll('[data-jvb-node]')).find(function(item){return item.dataset.jvbNode===id;})||null;}
 function replayCanvasAnimation(data){if(!data||typeof data.id!=='string')return;var host=nodeFor(data.id);if(!host)return;var target=host.querySelector('[data-surface-tone],.jluxe-home-section,.jluxe-jbb,.jluxe-builder-container,.jluxe-designed-section')||host,animations=['none','fade','fade-up','fade-down','slide-right','slide-left','zoom'],animation=animations.includes(data.animation)?data.animation:'none',duration=Number(data.duration),delay=Number(data.delay);target.dataset.jvbAnimation=animation;target.style.setProperty('--jvb-duration',(Number.isFinite(duration)?Math.max(200,Math.min(1500,duration)):600)+'ms');target.style.setProperty('--jvb-delay',(Number.isFinite(delay)?Math.max(0,Math.min(1500,delay)):0)+'ms');target.classList.remove('jvb-anim-pending','jvb-entering');if(animation==='none')return;void target.offsetWidth;target.classList.add('jvb-entering');}
 function nodeType(node){return node?.dataset.jvbType||node?.querySelector('[data-jvb-preview-type]')?.dataset.jvbPreviewType||'';}
 function persianType(type){var names={promo_card:'کارت تبلیغاتی',icon_box:'باکس آیکون',divider:'جداکننده',faq_accordion:'پرسش‌های متداول',video_embed:'ویدیو',stats_counter:'شمارنده آمار',testimonials:'نظرات مشتریان',promo_strip:'نوار پیشنهاد',shoppable_image:'تصویر قابل‌خرید',product_spotlight:'محصول شاخص',container:'کانتینر',spacer:'فاصله',heading:'تیتر',text:'متن',image:'تصویر',button:'دکمه',cta:'دعوت به اقدام',html:'کد HTML',hero:'بنر اصلی',stories:'داستان‌ها',product_grid:'گرید محصولات',tabbed_products:'محصولات زبانه‌ای',countdown_deal:'پیشنهاد زمان‌دار',category_grid:'گرید دسته‌ها',category_showcase:'نمایش دسته',banner:'بنر',banner_two:'دو بنر',banner_three:'سه بنر',banner_slider:'اسلایدر بنر',banner_collage:'کلاژ بنر',brand_marquee:'نوار برند',brand_video_campaigns:'ویدیوی برند',brick_products:'محصولات آجری',special_products:'محصولات ویژه',recommended_panels:'پنل پیشنهادی',trust:'اعتمادسازی',blog:'وبلاگ'};return names[type]||type||'المان';}
 function rectOf(node){return node.getBoundingClientRect();}
 function placeToolbar(node){cancelToolbarHide();if(!node){toolbar.hidden=true;floatingInsert.hidden=true;return;}var r=rectOf(node);toolbar.hidden=false;toolbar.querySelector('[data-jvb-toolbar-label]').textContent=persianType(nodeType(node));var top=Math.max(2,r.top-toolbar.offsetHeight+2),left=Math.min(Math.max(4,r.left),Math.max(4,win.innerWidth-toolbar.offsetWidth-4));toolbar.style.top=top+'px';toolbar.style.left=left+'px';toolbar.dataset.nodeId=node.dataset.jvbNode;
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
 function updateSelected(id,scroll){if(id&&selectedChromeElement){selectedChromeElement.removeAttribute('data-jb-chrome-selected');selectedChromeElement=null;}if(!id)hoverId=null;selectedId=id;doc.querySelectorAll('[data-jvb-node]').forEach(function(node){node.toggleAttribute('data-jb-selected',node.dataset.jvbNode===id);});placeToolbar(activeNode());resizers();if(scroll){var selected=nodeFor(id);if(selected){var r=rectOf(selected);send('selected-position',{id:id,top:r.top+win.scrollY});}}}
 function selectChromeCanvas(section){var targets={announcement_bar:'jluxe-announcement-bar',header:'masthead',header_nav:'masthead',footer:'jluxe-footer-root'};if(!Object.hasOwn(targets,section))return;updateSelected(null,false);selectedChromeElement?.removeAttribute('data-jb-chrome-selected');var root=doc.getElementById(targets[section]);selectedChromeElement=section==='header_nav'?(root?.querySelector('.jluxe-header-nav,nav')||root):section==='header'?(root?.querySelector('.jluxe-header-bar')||root):root;selectedChromeElement?.setAttribute('data-jb-chrome-selected','');}
 function allowedEdit(node,target){var type=nodeType(node),tag=target.tagName;if(type==='heading'){if(target.closest('.jluxe-builder-heading__title'))return 'title';if(target.closest('.jluxe-builder-heading__subtitle'))return 'subtitle';if(target.closest('.jluxe-builder-heading__eyebrow'))return 'eyebrow';if(/^H[1-6]$/.test(tag))return 'title';}if(type==='text'){if(target.closest('.jluxe-product-description'))return 'content';if(/^H[1-6]$/.test(tag))return 'title';}if(type==='button'&&target.closest('a,button'))return 'title';if(type==='cta'){if(target.closest('h2.jluxe-home-cta__title'))return 'title';if(target.closest('.jluxe-home-cta__description'))return 'content';if(target.closest('a.jluxe-home-cta__button'))return 'button_label';}if(type==='promo_card'){if(target.closest('.jbb-promo-card__content strong'))return 'title';if(target.closest('.jbb-promo-card__content .jbb-button'))return 'button';if(target.closest('.jbb-promo-card__content span:not(.jbb-badge):not(.jbb-button)'))return 'description';}if(type==='icon_box'||type==='promo_strip'){if(target.closest('[data-jbb-title]'))return 'title';if(target.closest('[data-jbb-description]'))return 'description';}if(['product_grid','special_products','brick_products','recommended_panels','trust','blog'].includes(type)){if(target.closest('.jluxe-home-section-heading h2'))return 'title';if(target.closest('.jluxe-home-section-heading p'))return 'subtitle';}return null;}
 function beginInlineEdit(event,node){var type=nodeType(node),target;if(type==='button'){var buttonTarget=event.target.closest?.('a,button');if(!buttonTarget)return;target=buttonTarget.querySelector('span')||event.target;}else target=event.target.closest?.('.jluxe-builder-heading__title,.jluxe-builder-heading__subtitle,.jluxe-builder-heading__eyebrow,h1,h2,h3,h4,h5,h6,p,a,button,.jluxe-product-description,.jbb-promo-card__content strong,.jbb-promo-card__content span:not(.jbb-badge):not(.jbb-button),.jbb-promo-card__content .jbb-button,[data-jbb-title],[data-jbb-description],.jluxe-home-section-heading h2,.jluxe-home-section-heading p');if(!target)return;var field=allowedEdit(node,target);if(!field)return;if(type==='text'&&field==='content'){var richText=target.closest('.jluxe-product-description');if(richText&&richText.querySelector('a,strong,em,ul,ol,li,b,i,br')){event.preventDefault();event.stopImmediatePropagation();send('select',{id:node.dataset.jvbNode});return;}}event.preventDefault();event.stopImmediatePropagation();inlineEdit={node:node,target:target,field:field,original:target.textContent||''};target.setAttribute('contenteditable','plaintext-only');target.focus();var range=doc.createRange();range.selectNodeContents(target);range.collapse(false);var selection=win.getSelection();selection?.removeAllRanges();selection?.addRange(range);}
 function cancelToolbarHide(){if(toolbarHideTimer!==null){win.clearTimeout(toolbarHideTimer);toolbarHideTimer=null;}}
 function scheduleToolbarHide(){cancelToolbarHide();toolbarHideTimer=win.setTimeout(function(){toolbarHideTimer=null;hoverId=null;if(!selectedId)placeToolbar(null);else placeToolbar(nodeFor(selectedId));},120);}
 function leaveToolbar(event){var related=event.relatedTarget;if(toolbar.contains(related)||floatingInsert.contains(related))return;scheduleToolbarHide();}
 function finishInlineEdit(commit){if(!inlineEdit)return;var edit=inlineEdit;inlineEdit=null;edit.target.removeAttribute('contenteditable');if(commit){var value=(edit.target.textContent||'').slice(0,5000);send('inline-edit',{id:edit.node.dataset.jvbNode,field:edit.field,value:value});}else edit.target.textContent=edit.original;}
 function performTool(action,node){if(!node)return;var message={id:node.dataset.jvbNode};if(action==='settings'){send('select',{id:message.id});return;}if(action==='insert'){send('insert-here',{id:message.id,position:nodeType(node)==='container'?'inside':'after'});return;}if(action==='up'||action==='down'){send('context-action',{id:message.id,action:action});return;}send('context-action',{id:message.id,action:action==='duplicate'?'duplicate':action==='toggle'?'toggle':action==='remove'?'remove':action});}
 toolbar.addEventListener('mouseenter',cancelToolbarHide);floatingInsert.addEventListener('mouseenter',cancelToolbarHide);toolbar.addEventListener('mouseleave',leaveToolbar);floatingInsert.addEventListener('mouseleave',leaveToolbar);toolbar.addEventListener('click',function(event){var button=event.target.closest('[data-jvb-tool]');if(!button)return;event.preventDefault();event.stopPropagation();performTool(button.dataset.jvbTool,nodeFor(toolbar.dataset.nodeId)||activeNode());});
 toolbar.addEventListener('dragstart',function(event){if(event.target.dataset.jvbTool!=='drag')return;var node=nodeFor(toolbar.dataset.nodeId);if(!node)return;activeDrag={nodeId:node.dataset.jvbNode};event.dataTransfer.setData('text/x-jb-node',node.dataset.jvbNode);event.dataTransfer.effectAllowed='move';});
 floatingInsert.addEventListener('click',function(event){event.preventDefault();send('insert-here',{id:floatingInsert.dataset.nodeId,position:floatingInsert.dataset.position});});
 contextMenu.addEventListener('click',function(event){var action=event.target.closest('[data-jvb-context-action]')?.dataset.jvbContextAction;if(!action)return;send('context-action',{id:contextMenu.dataset.nodeId,action:action});contextMenu.hidden=true;});
 doc.addEventListener('mouseover',function(event){var node=event.target.closest?.('[data-jvb-node]');if(!node)return;hoverId=node.dataset.jvbNode;placeToolbar(node);});
 doc.addEventListener('mouseout',function(event){var node=event.target.closest?.('[data-jvb-node]');if(!node||node.contains(event.relatedTarget)||toolbar.contains(event.relatedTarget)||floatingInsert.contains(event.relatedTarget))return;scheduleToolbarHide();});
 doc.addEventListener('dblclick',function(event){var node=event.target.closest?.('[data-jvb-node]');if(node)beginInlineEdit(event,node);},true);
 doc.addEventListener('keydown',function(event){if(!inlineEdit)return;if(event.key==='Escape'){event.preventDefault();finishInlineEdit(false);}if(event.key==='Enter'&&!event.shiftKey&&inlineEdit.field!=='content'){event.preventDefault();finishInlineEdit(true);}});
 doc.addEventListener('focusout',function(event){if(inlineEdit&&event.target===inlineEdit.target)finishInlineEdit(true);},true);
 doc.addEventListener('contextmenu',function(event){var node=event.target.closest?.('[data-jvb-node]');if(!node)return;event.preventDefault();contextMenu.dataset.nodeId=node.dataset.jvbNode;contextMenu.hidden=false;contextMenu.style.left=Math.max(8,Math.min(event.clientX,win.innerWidth-190))+'px';contextMenu.style.top=Math.max(8,Math.min(event.clientY,win.innerHeight-220))+'px';});
 doc.addEventListener('pointerdown',function(event){if(!contextMenu.contains(event.target))contextMenu.hidden=true;});
 doc.addEventListener('dragover',function(event){var types=Array.from(event.dataTransfer?.types||[]),isWidget=types.includes('text/x-jb-type'),isNode=types.includes('text/x-jb-node');if(!isWidget&&!isNode)return;event.preventDefault();var hit=dropTarget(event);setDrop(hit.target,hit.position);event.dataTransfer.dropEffect=isNode?'move':'copy';});
 doc.addEventListener('dragleave',function(event){if(!doc.documentElement.contains(event.relatedTarget)){indicator.hidden=true;activeDrop=null;}});
 doc.addEventListener('drop',function(event){var widget=event.dataTransfer?.getData('text/x-jb-type'),moving=event.dataTransfer?.getData('text/x-jb-node');if(!widget&&!moving)return;event.preventDefault();event.stopPropagation();var hit=activeDrop||dropTarget(event),targetId=hit.target?.dataset.jvbNode||null;indicator.hidden=true;activeDrop=null;activeDrag=null;if(moving)send('move',{id:moving,targetId:targetId,position:hit.position});else send('drop',{id:targetId,targetId:targetId,position:hit.position,widget:widget,preset:event.dataTransfer.getData('text/x-jb-preset')});});
 doc.addEventListener('dragend',function(){activeDrag=null;indicator.hidden=true;activeDrop=null;resizers();});
 doc.addEventListener('submit',function(event){event.preventDefault();event.stopImmediatePropagation();},true);
 win.addEventListener('resize',function(){placeToolbar(activeNode());resizers();});win.addEventListener('scroll',function(){placeToolbar(activeNode());resizers();},true);
 win.addEventListener('message',function(event){if(event.source!==win.parent||event.origin!==origin||event.data?.source!=='jluxe-builder-editor')return;
  if(event.data.type==='patch-chrome'){applyChromePatch(event.data);return;}
  if(event.data.type==='replay-animation'){replayCanvasAnimation(event.data);return;}
  if(event.data.type==='select-chrome'){selectChromeCanvas(event.data.section);return;}
  if(event.data.type==='select'){updateSelected(event.data.id,event.data.scroll===true);}
  if(event.data.type==='patch-node'&&event.data.node&&typeof event.data.node.id==='string'){applyPatch(event.data.node,event.data.glyphs);}
 });
 function safeChromeColor(value){if(value==='')return '';if(typeof value!=='string')return null;if(/^#[a-f0-9]{6}$/i.test(value))return value;if(!/^rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(?:0(?:\.\d+)?|1(?:\.0+)?)\s*\)$/i.test(value))return null;var numbers=value.match(/\d{1,3}/g).map(Number);return numbers.slice(0,3).every(function(number){return number<=255;})?value:null;}
 function ensureChromePatchStyle(){
  if(doc.querySelector('[data-jvb-chrome-patch-style]'))return;
  var style=doc.createElement('style');style.dataset.jvbChromePatchStyle='true';
  style.textContent='#jluxe-announcement-bar[data-jvb-chrome-patch]{background-color:var(--jvb-announcement-bg,var(--jvb-announcement-solid,inherit))!important;color:var(--jvb-announcement-text,inherit)!important}#jluxe-footer-root[data-jvb-chrome-patch]{background-color:var(--jvb-footer-bg,inherit)!important;color:var(--jvb-footer-text,inherit)!important}#jluxe-footer-root[data-jvb-chrome-patch] :is(h1,h2,h3,h4,h5,h6,p,span,small,li):not(.jluxe-site-badge-card *):not(.bg-primary):not(.bg-primary *){color:var(--jvb-footer-text,inherit)!important}#jluxe-footer-root[data-jvb-chrome-patch] a:not(.jluxe-site-badge-card *){color:var(--jvb-footer-link,var(--jvb-footer-text,inherit))!important}#jluxe-footer-root[data-jvb-chrome-patch] a:hover:not(.jluxe-site-badge-card *){color:var(--jvb-footer-link-hover,var(--jvb-footer-link,inherit))!important}';
  doc.head.appendChild(style);
 }
 function clearEmptyChromePatch(root){for(var index=0;index<root.style.length;index++){if(root.style.item(index).startsWith('--jvb-'))return;}delete root.dataset.jvbChromePatch;}
 function applyChromePatch(data){
  var value=safeChromeColor(data.value);if(value===null)return;
  var key=data.key,section=data.section,root;
  if(section==='announcement_bar'||section==='footer')ensureChromePatchStyle();
  if(section==='header'||section==='header_nav'){
   root=doc.getElementById('masthead');if(!root)return;
   var vars=section==='header'?{background_color:'--jluxe-header-background',text_color:'--jluxe-header-text',nav_background_color:'--jluxe-header-nav-background',nav_text_color:'--jluxe-header-nav-text',nav_hover_color:'--jluxe-header-nav-hover'}:{nav_background_color:'--jluxe-header-nav-background',nav_text_color:'--jluxe-header-nav-text',nav_hover_color:'--jluxe-header-nav-hover'};
   var variable=vars[key];if(variable){if(value)root.style.setProperty(variable,value);else root.style.removeProperty(variable);}return;
  }
  if(section==='announcement_bar'){
   root=doc.getElementById('jluxe-announcement-bar');if(!root)return;root.dataset.jvbChromePatch='true';
   var announcementVars={background_color:'--jvb-announcement-bg',solid_color:'--jvb-announcement-solid',text_color:'--jvb-announcement-text'};
   if(announcementVars[key]){if(value)root.style.setProperty(announcementVars[key],value);else root.style.removeProperty(announcementVars[key]);}
   if(key==='background_color'){['--jluxe-announcement-background','--jluxe-ticker-gradient-start','--jluxe-ticker-gradient-end'].forEach(function(variable){if(value)root.style.setProperty(variable,value);else root.style.removeProperty(variable);});root.dataset.tickerTheme=value?'custom':(root.dataset.tickerTheme==='custom'?'classic':root.dataset.tickerTheme);}
   if(key==='text_color'){if(value)root.style.setProperty('--jluxe-ticker-foreground',value);else root.style.removeProperty('--jluxe-ticker-foreground');}
   clearEmptyChromePatch(root);
   return;
  }
  if(section==='footer'){
   root=doc.getElementById('jluxe-footer-root');if(!root)return;root.dataset.jvbChromePatch='true';
   var footerVars={solid_color:'--jvb-footer-bg',text_color:'--jvb-footer-text',link_color:'--jvb-footer-link',link_hover_color:'--jvb-footer-link-hover'};
   if(footerVars[key]){if(value)root.style.setProperty(footerVars[key],value);else root.style.removeProperty(footerVars[key]);}if(key==='solid_color')root.classList.toggle('jluxe-footer-has-custom-bg',Boolean(value));
   clearEmptyChromePatch(root);
  }
 }
 function isTruthy(value){return value===true||value===1||value==='1'||value==='true';}
 function patchHeroSlides(host,node){
  var slides=Array.from(host.querySelectorAll('[data-jluxe-hero-slide]'));
  (Array.isArray(node.items)?node.items:[]).forEach(function(item,index){
   var slide=slides[index];if(!slide||!item)return;var overlayHost=slide.querySelector('.jluxe-hero__card')||slide;
   var oldX=['start','center','end'].includes(item.content_position)?item.content_position:'start';
   function finitePercent(value,fallback,max){var number=Number(value);return Number.isFinite(number)?Math.max(0,Math.min(max,number)):fallback;}
   var values={
    xDesktop:['start','center','end'].includes(item.content_x_desktop)?item.content_x_desktop:oldX,
    yDesktop:['top','center','bottom'].includes(item.content_y_desktop)?item.content_y_desktop:'center',
    xMobile:['start','center','end'].includes(item.content_x_mobile)?item.content_x_mobile:oldX,
    yMobile:['top','center','bottom'].includes(item.content_y_mobile)?item.content_y_mobile:'center',
    offsetXDesktop:finitePercent(item.offset_x_desktop??3,3,40),offsetYDesktop:finitePercent(item.offset_y_desktop??0,0,40),
    offsetXMobile:finitePercent(item.offset_x_mobile??6,6,40),offsetYMobile:finitePercent(item.offset_y_mobile??0,0,40),
    opacity:finitePercent(item.overlay_opacity??70,70,80)
   };
   var title=typeof item.title==='string'?item.title:'',subtitle=typeof item.subtitle==='string'?item.subtitle:'',buttonText=typeof item.button==='string'?item.button:'';
   if(!title&&!subtitle&&!buttonText){overlayHost.querySelector('[data-jvb-hero-overlay]')?.remove();overlayHost.querySelector('[data-jvb-hero-content]')?.remove();return;}
   var overlay=overlayHost.querySelector('[data-jvb-hero-overlay]');
   if(!overlay){overlay=doc.createElement('span');overlay.className='jluxe-hero__overlay';overlay.dataset.jvbHeroOverlay='true';overlay.setAttribute('aria-hidden','true');overlayHost.appendChild(overlay);}
   overlay.style.setProperty('--jhb-overlay-opacity',String(values.opacity/100));
   var content=overlayHost.querySelector('[data-jvb-hero-content]');
   if(!content){content=doc.createElement('div');content.className='jluxe-hero__content';content.dataset.jvbHeroContent='true';overlayHost.appendChild(content);}
   content.dataset.xDesktop=values.xDesktop;content.dataset.yDesktop=values.yDesktop;content.dataset.xMobile=values.xMobile;content.dataset.yMobile=values.yMobile;content.dataset.buttonAlign=['same','start','center','end'].includes(item.button_align)?item.button_align:'same';
   content.style.setProperty('--jhb-offset-x-desktop',values.offsetXDesktop+'%');content.style.setProperty('--jhb-offset-y-desktop',values.offsetYDesktop+'%');content.style.setProperty('--jhb-offset-x-mobile',values.offsetXMobile+'%');content.style.setProperty('--jhb-offset-y-mobile',values.offsetYMobile+'%');
   [['title',title,'span','jluxe-hero__title text-h2 font-extrabold text-white'],['subtitle',subtitle,'span','jluxe-hero__subtitle max-w-xs text-small text-white/85'],['button',buttonText,'span','jluxe-hero__button mt-2 rounded-lg bg-primary px-4 py-2 text-button font-bold text-primary-foreground']].forEach(function(spec){
    var element=content.querySelector('[data-jvb-hero-'+spec[0]+']');
    if(!spec[1]){element?.remove();return;}
    if(!element){element=doc.createElement(spec[2]);element.className=spec[3];element.dataset['jvbHero'+spec[0][0].toUpperCase()+spec[0].slice(1)]='true';}
    var nextElement=spec[0]==='title'?content.querySelector('[data-jvb-hero-subtitle],[data-jvb-hero-button]'):spec[0]==='subtitle'?content.querySelector('[data-jvb-hero-button]'):null;
    content.insertBefore(element,nextElement);
    element.textContent=spec[1];
    if(spec[0]==='button'){
     var background=safeChromeColor(item.button_color||''),foreground=safeChromeColor(item.button_text_color||'');
     element.style.backgroundColor=background||'';element.style.color=foreground||'';
    }
   });
   ['title','subtitle','button'].forEach(function(name){var element=content.querySelector('[data-jvb-hero-'+name+']');if(element)content.appendChild(element);});
  });
 }
 function applyPatch(node,glyphs){
  glyphs=glyphs&&typeof glyphs==='object'?glyphs:{};
  function iconMarkup(parent,name,className){var item=glyphs[name],d=typeof item==='string'?item:(item&&typeof item.d==='string'?item.d:null)||({whatsapp:'M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4.2A8 8 0 1 1 20 11.5Z M9 8c1 3 2 4 5 5'}[name]);if(typeof d!=='string'||!/^[MmZzLlHhVvCcSsQqTtAaEe0-9,.+\-\s]+$/.test(d)||!parent)return null;var svg=doc.createElementNS('http://www.w3.org/2000/svg','svg'),path=doc.createElementNS('http://www.w3.org/2000/svg','path'),line=item&&typeof item==='object'&&item.render==='line';svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('fill',line?'none':'currentColor');if(line){svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.65');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');}if(className){var classes=className.split(/\s+/).filter(Boolean);if(!line&&classes.some(function(name){return name.startsWith('jbb-');})&&!classes.includes('jbb-icon-glyph'))classes.push('jbb-icon-glyph');svg.setAttribute('class',classes.join(' '));}path.setAttribute('d',d);svg.appendChild(path);return svg;}
  function replaceGlyph(container,name,className){if(!container)return;var old=container.querySelector('svg');if(name==='none'||!name){old?.remove();return;}var fresh=iconMarkup(container,name,className);if(fresh){if(old)old.replaceWith(fresh);else container.appendChild(fresh);}else if(old)old.remove();}

  var host=nodeFor(node.id);if(!host)return;var hasDesignWrapper=!!host.querySelector('.jluxe-designed-section');if(Object.prototype.hasOwnProperty.call(node,'design_enabled')&&!!node.design_enabled!==hasDesignWrapper){send('reload-required',{id:node.id});}host.dataset.jvbType=node.type||host.dataset.jvbType;host.dataset.jvbDisabled=String(node.enabled===false||node.enabled==='0');
  if(node.type==='hero')patchHeroSlides(host,node);
  var target=host.querySelector('[data-surface-tone],.jluxe-home-section,.jluxe-jbb,.jluxe-builder-container,.jluxe-designed-section')||host;
  function safeColor(value){return typeof value==='string'&&(/^#[0-9a-f]{6}$/i.test(value)||/^rgba\(\s*(?:[0-9]{1,3}\s*,\s*){3}(?:0(?:\.[0-9]+)?|1(?:\.0+)?)\s*\)$/i.test(value))?value:'';}
  if(node.type==='cta'){
   var ctaTitle=host.querySelector('h2.jluxe-home-cta__title'),ctaContent=host.querySelector('.jluxe-home-cta__description'),ctaButton=host.querySelector('a.jluxe-home-cta__button');
   if(ctaTitle&&typeof node.title==='string')ctaTitle.textContent=node.title;
   if(ctaContent&&typeof node.content==='string')ctaContent.textContent=node.content;
   if(ctaButton&&typeof node.button_label==='string')ctaButton.textContent=node.button_label;
  }
  function patchCopy(selector,value){var element=host.querySelector(selector);if(element&&typeof value==='string')element.textContent=value;}
  if(['promo_strip','icon_box','divider'].includes(node.type)){
   if(typeof node.title==='string')patchCopy('[data-jbb-title]',node.title);
   if(typeof node.description==='string')patchCopy('[data-jbb-description]',node.description);
   if(node.type==='promo_strip'){
    var promoRoot=host.querySelector('.jluxe-jbb--promo_strip');if(promoRoot){[['background_color','--jbb-bg'],['background_end_color','--jbb-bg-end'],['accent_color','--jbb-accent']].forEach(function(pair){if(typeof node[pair[0]]==='string')promoRoot.style.setProperty(pair[1],safeColor(node[pair[0]])||'');});if(typeof node.icon==='string')replaceGlyph(promoRoot.querySelector('.jbb-strip__track > span:first-child'),node.icon,'jbb-icon-glyph');}
   }
   if(node.type==='icon_box'){
    var iconBox=host.querySelector('.jbb-icon-box__icon');if(iconBox){iconBox.style.setProperty('--jbb-icon-color',safeColor(node.icon_color)||'');iconBox.style.setProperty('--jbb-icon-size',Math.max(20,Math.min(80,Number(node.icon_size)||40))+'px');var iconRoot=host.querySelector('.jbb-icon-box'),frame=['none','soft','outline','solid','gradient'].includes(node.icon_frame_style)?node.icon_frame_style:'soft',motion=['none','float','pulse','rotate'].includes(node.icon_motion)?node.icon_motion:'none';if(iconRoot){Array.from(iconRoot.classList).forEach(function(name){if(name.startsWith('jbb-icon-box--frame-')||name.startsWith('jbb-icon-box--motion-'))iconRoot.classList.remove(name);});iconRoot.classList.add('jbb-icon-box--frame-'+frame,'jbb-icon-box--motion-'+motion);}if(typeof node.icon==='string'&&!node.icon_svg&&!Number(node.icon_image_id))replaceGlyph(iconBox,node.icon,'jbb-icon-glyph');}
   }
   if(node.type==='divider'){
    var divider=host.querySelector('.jbb-divider');if(divider){divider.style.setProperty('--jbb-divider-color',safeColor(node.color)||'hsl(var(--muted-foreground))');divider.style.setProperty('--jbb-divider-width',Math.max(10,Math.min(100,Number(node.width)||100))+'%');divider.style.setProperty('--jbb-divider-thickness',Math.max(1,Math.min(8,Number(node.thickness)||1))+'px');if(node.icon&&node.icon!=='none'){divider.querySelector('[data-jbb-title]')?.remove();var dividerIcon=iconMarkup(divider,node.icon,'jbb-icon-glyph');if(dividerIcon){var existingDividerIcon=divider.querySelector('svg');if(existingDividerIcon)existingDividerIcon.replaceWith(dividerIcon);else divider.insertBefore(dividerIcon,divider.children[1]||null);}}else if(node.icon==='none'){divider.querySelector('svg')?.remove();if(node.title&&!divider.querySelector('[data-jbb-title]')){var dividerTitle=doc.createElement('b');dividerTitle.dataset.jbbTitle='';dividerTitle.textContent=node.title;divider.insertBefore(dividerTitle,divider.children[1]||null);}}}
   }
  }
  if(node.type==='stats_counter'){
   var statsRoot=host.querySelector('.jbb-stats');if(statsRoot){statsRoot.classList.remove('jbb-stats--card','jbb-stats--plain','jbb-stats--bordered');statsRoot.classList.add('jbb-stats--'+(['card','plain','bordered'].includes(node.style)?node.style:'card'));statsRoot.style.setProperty('--jbb-cols',String(Math.max(1,Math.min(6,Number(node.columns)||3))));var articles=statsRoot.querySelectorAll('article');(Array.isArray(node.items)?node.items:[]).forEach(function(item,index){var article=articles[index];if(!article)return;var icon=article.querySelector('.jbb-stat-icon');if(icon&&typeof item.icon==='string')replaceGlyph(icon,item.icon,'jbb-icon-glyph');var value=article.querySelector('[data-jbb-counter]');if(value&&typeof item.value==='string'){var digits=String(item.value).replace(/[۰-۹]/g,function(char){return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(char));}).replace(/[^0-9]/g,'');value.dataset.target=digits;var suffix=value.querySelector('small'),number=Number(digits);value.firstChild&&(value.firstChild.textContent=Number.isFinite(number)?number.toLocaleString('fa-IR')+' ':item.value+' ');if(typeof item.suffix==='string'){if(item.suffix){if(!suffix){suffix=doc.createElement('small');value.appendChild(suffix);}suffix.textContent=item.suffix;}else if(suffix)suffix.remove();}}var label=article.querySelector(':scope > span:last-child');if(label&&typeof item.label==='string')label.textContent=item.label;});}
   var statHeading=host.querySelector('.jbb-section-title');if(statHeading&&typeof node.title==='string')statHeading.textContent=node.title;
  }
  var homepageHeaderTypes=['product_grid','special_products','brick_products','recommended_panels','trust','blog'];
  if(homepageHeaderTypes.includes(node.type)){
   if(typeof node.title==='string')patchCopy('.jluxe-home-section-heading h2',node.title);
   if(typeof node.subtitle==='string')patchCopy('.jluxe-home-section-heading p',node.subtitle);
  }
  if(node.type==='brand_video_campaigns'){
   if(typeof node.title==='string')patchCopy('.jluxe-bvc-heading h2',node.title);
   if(typeof node.eyebrow==='string'){
    var campaignEyebrow=host.querySelector('.jluxe-bvc-eyebrow');
    if(campaignEyebrow){campaignEyebrow.textContent=node.eyebrow;if(node.eyebrow){campaignEyebrow.appendChild(doc.createTextNode(' '));var bullet=doc.createElement('span');bullet.setAttribute('aria-hidden','true');bullet.textContent='•';campaignEyebrow.appendChild(bullet);}}
   }
   if(typeof node.background_color==='string'){var campaign=host.querySelector('.jluxe-brand-campaigns');if(campaign){var campaignColor=safeColor(node.background_color),previousGlobalColor=campaign.style.getPropertyValue('--bvc-background').trim();if(!previousGlobalColor)previousGlobalColor=win.getComputedStyle(campaign).getPropertyValue('--bvc-background').trim();var activeCampaignTab=host.querySelector('.jluxe-bvc-tab.is-active'),activeTabColor=activeCampaignTab?.getAttribute('data-bg-color')?.trim();campaign.style.setProperty('--bvc-background',campaignColor||'');if(!activeTabColor||activeTabColor===previousGlobalColor)campaign.style.setProperty('--bvc-active-bg',campaignColor||'');}}
  }
  if(node.type==='category_grid'){
   var categoryGrid=host.querySelector('.jluxe-category-grid-ref');
   if(categoryGrid){
    var gridTitle=categoryGrid.querySelector('.jluxe-category-grid-ref-title-wrap h2');if(gridTitle&&typeof node.title==='string')gridTitle.textContent=node.title;
    var carousel=categoryGrid.querySelector('.jluxe-category-grid-ref-carousel');if(carousel&&['row','grid'].includes(node.mobile_layout))carousel.dataset.mobileLayout=node.mobile_layout;
    var mobileCols=Math.max(2,Math.min(6,Number(node.mobile_columns)||3)),desktopGap=Math.max(4,Math.min(48,2*Math.round((Number(node.item_gap)||12)/2))),mobileGap=Math.max(4,Math.min(36,2*Math.round((Number(node.mobile_item_gap)||8)/2)));
    var cardRadius=Math.max(0,Math.min(40,Number(node.card_radius)||0)),sectionRadius=Math.max(12,Math.min(56,Number(node.section_radius)||20)),imageSize=Math.max(48,Math.min(140,Number(node.image_size)||80));
    var vars={'--jluxe-cat-item-gap':desktopGap+'px','--jluxe-cat-mobile-item-gap':mobileGap+'px','--jluxe-cat-mobile-card-width':'calc((100% - '+(mobileGap*(mobileCols-1))+'px) / '+mobileCols+')','--jluxe-cat-mobile-image-size':'min(var(--jluxe-cat-image-size),calc((100vw - 32px - '+(mobileGap*(mobileCols-1))+'px) / '+mobileCols+' - 12px))','--jluxe-cat-image-size':imageSize+'px','--jluxe-cat-section-radius':sectionRadius+'px','--jluxe-cat-card-radius':cardRadius+'px','--jluxe-cat-align':node.alignment==='start'?'flex-start':node.alignment==='end'?'flex-end':'center','--jluxe-cat-text-align':node.alignment==='start'?'right':node.alignment==='end'?'left':'center','--jluxe-cat-cards-justify':node.cards_alignment==='start'?'flex-start':node.cards_alignment==='end'?'flex-end':'center'};
    if(node.image_bg_mode==='transparent')vars['--jluxe-cat-image-bg']='transparent';else if(typeof node.image_bg_color==='string')vars['--jluxe-cat-image-bg']=safeColor(node.image_bg_color)||'';
    Object.keys(vars).forEach(function(key){categoryGrid.style.setProperty(key,vars[key]);});
    var shadow=['none','soft','medium','strong'].includes(node.card_shadow)?node.card_shadow:'soft';Array.from(categoryGrid.classList).forEach(function(name){if(name.startsWith('jluxe-category-shadow-'))categoryGrid.classList.remove(name);});categoryGrid.classList.add('jluxe-category-shadow-'+shadow);
    categoryGrid.classList.toggle('has-category-hover-lift',!!node.hover_lift);categoryGrid.classList.toggle('has-category-image-zoom',!!node.zoom_enabled);
    categoryGrid.querySelectorAll('.jluxe-category-grid-ref-image img').forEach(function(image){image.classList.toggle('is-zoom',!!node.zoom_enabled);});
    var shape=['circle','square','none'].includes(node.image_shape)?node.image_shape:'none';categoryGrid.style.setProperty('--jluxe-cat-image-radius',shape==='circle'?'9999px':shape==='square'?cardRadius+'px':'0px');
   }
  }
  if(node.type==='category_showcase'){
   var showcase=host.querySelector('.jluxe-category-showcase-v2');
   if(showcase){if(['grid','row'].includes(node.layout)){var scrollWrap=showcase.querySelector('.jluxe-category-showcase-scroll-wrap');if(scrollWrap&&['grid','row'].includes(node.mobile_layout))scrollWrap.dataset.mobileLayout=node.mobile_layout;}if(typeof node.card_text_color==='string')showcase.style.setProperty('--jluxe-showcase-card-text',safeColor(node.card_text_color)||'');if(typeof node.image_frame_color==='string')showcase.style.setProperty('--jluxe-showcase-image-frame-color',safeColor(node.image_frame_color)||'');if(Number.isFinite(Number(node.mobile_columns))){var liveMobileColumns=Math.max(1,Math.min(6,Number(node.mobile_columns))),mobileGapTotal=8*(liveMobileColumns-1);showcase.style.setProperty('--jluxe-mobile-columns',String(liveMobileColumns));showcase.style.setProperty('--jluxe-mobile-card-width','calc((100% - '+mobileGapTotal+'px) / '+liveMobileColumns+')');showcase.style.setProperty('--jluxe-mobile-image-size','min(96px,max(48px,calc((100vw - 32px - '+mobileGapTotal+'px) / '+liveMobileColumns+' - 16px)))');}if(Number.isFinite(Number(node.desktop_columns))){var liveDesktopColumns=Math.max(0,Math.min(8,Number(node.desktop_columns)));showcase.classList.toggle('jluxe-category-showcase-v2--desktop-grid',(node.layout||'grid')==='grid'&&liveDesktopColumns>0);if(liveDesktopColumns>0){showcase.style.setProperty('--jluxe-desktop-columns',String(liveDesktopColumns));showcase.style.setProperty('--jluxe-tablet-columns',String(Math.min(liveDesktopColumns,4)));}else{showcase.style.removeProperty('--jluxe-desktop-columns');showcase.style.removeProperty('--jluxe-tablet-columns');}}else{showcase.classList.toggle('jluxe-category-showcase-v2--desktop-grid',(node.layout||'grid')==='grid'&&Number(node.desktop_columns)>0);}}
  }
  if(node.type==='spacer'){var spacer=host.querySelector('[aria-hidden="true"]')||target;if(Number.isFinite(Number(node.height)))spacer.style.height=Math.max(0,Math.min(1000,Number(node.height)))+'px';spacer.style.minHeight='0';if(spacer!==target)target.style.minHeight='0';}
  if(node.type==='container'&&typeof node.column_ratios==='string'){var ratios=node.column_ratios.split(',').map(Number);if(ratios.length>=1&&ratios.length<=6&&ratios.every(function(v){return Number.isFinite(v)&&v>0&&v<=100;})){var grid=host.querySelector('.jluxe-builder-container');if(grid){grid.style.setProperty('--jbc-cols',String(ratios.length));grid.style.setProperty('--jbc-tracks',ratios.map(function(v){return'minmax(0,'+v+'fr)';}).join(' '));}}}
  var design=node.design&&typeof node.design==='object'?node.design:{};
  target.classList.add('jluxe-designed-section');
  target.dataset.surfaceTone=['transparent','soft','card','tinted','glass'].includes(design.surface_tone)?design.surface_tone:'transparent';
  target.dataset.headingGradient=design.heading_gradient?'1':'0';target.dataset.headingGradientPreset=['brand','gold','emerald','coral'].includes(design.heading_gradient_preset)?design.heading_gradient_preset:'brand';target.dataset.hoverEffect=['none','lift','glow','scale'].includes(design.hover_effect)?design.hover_effect:'none';target.dataset.buttonShine=design.button_shine?'1':'0';target.dataset.pulseBadge=design.pulse_badge?'1':'0';
  var shapePaths={wave:'M0 0H1000V18C780 90 620 0 420 56 240 108 120 42 0 78Z',curve:'M0 0H1000V52C720 120 280 120 0 52Z',angle:'M0 0H1000V72L0 0Z'};
  ['top','bottom'].forEach(function(edge){var shape=design['shape_divider_'+edge],svg=target.querySelector('.jvb-shape-divider--'+edge);if(!shapePaths[shape]){if(svg)svg.remove();return;}if(!svg){svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('jvb-shape-divider','jvb-shape-divider--'+edge);svg.setAttribute('viewBox','0 0 1000 120');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');var path=doc.createElementNS('http://www.w3.org/2000/svg','path');svg.appendChild(path);if(edge==='top')target.insertBefore(svg,target.firstChild);else target.appendChild(svg);}svg.firstElementChild?.setAttribute('d',shapePaths[shape]);});
  var shapeColor=safeColor(design.shape_divider_color);target.style.setProperty('--jvb-shape-color',shapeColor||'hsl(var(--muted-foreground,215 16% 47%))');var rawDividerHeight=design.shape_divider_height;var dividerHeight=(rawDividerHeight===''||rawDividerHeight===null||rawDividerHeight===undefined)?48:Number(rawDividerHeight);target.style.setProperty('--jvb-shape-height',(Number.isFinite(dividerHeight)&&dividerHeight>0?Math.max(20,Math.min(120,dividerHeight)):48)+'px');
  target.style.padding='';target.style.marginTop='';target.style.marginBottom='';target.style.borderRadius='';target.style.backgroundColor='';target.style.backgroundImage='';target.style.border='';target.style.maxWidth='';
  if(!design.padding_desktop&&Number(design.padding)>0)target.style.padding=Math.max(0,Math.min(240,Number(design.padding)))+'px';
  if(!design.margin_desktop){if(Number(design.margin_top))target.style.marginTop=Math.max(-200,Math.min(500,Number(design.margin_top)))+'px';if(Number(design.margin_bottom))target.style.marginBottom=Math.max(-200,Math.min(500,Number(design.margin_bottom)))+'px';}
  if(!design.radius_sides&&Number(design.radius)>0)target.style.borderRadius=Math.max(0,Math.min(100,Number(design.radius)))+'px';
  var setVarOn=function(element,name,value){if(!element)return;if(value===null||value===undefined||value==='')element.style.removeProperty(name);else element.style.setProperty(name,String(value));};var setVar=function(name,value){setVarOn(target,name,value);};
  ['--jvb-text','--jvb-heading-color','--jvb-body-color','--jvb-bg','--jvb-gradient-start','--jvb-gradient-end','--jvb-overlay-color','--jvb-border-color','--jvb-button-background','--jvb-button-color','--jvb-subtitle-color'].forEach(function(name){target.style.removeProperty(name);});
  ['background','text_color','heading_color','body_color','border_color','overlay_color','gradient_start','gradient_end'].forEach(function(key){var cssKey=key==='background'?'--jvb-bg':'--jvb-'+key.replaceAll('_','-');setVar(cssKey,safeColor(design[key]));});
  ['padding','margin'].forEach(function(kind){var active=false;['desktop','tablet','mobile'].forEach(function(device){var vals=design[kind+'_'+device]||{};['top','right','bottom','left'].forEach(function(side){var raw=Number(vals[side]);var min=kind==='margin'?-200:0;if(Number.isFinite(raw)&&raw!==0)active=true;setVar('--jvb-'+kind+'-'+device+'-'+side,Number.isFinite(raw)?kind==='margin'&&['right','left'].includes(side)&&raw===0?'auto':Math.max(min,Math.min(500,raw))+'px':'');});});target.classList.toggle(kind==='padding'?'jluxe-design-custom-padding':'jluxe-design-custom-margin',active);});
  var corners=design.radius_sides||{},hasCustomRadius=['top_left','top_right','bottom_right','bottom_left'].reduce(function(sum,side){return sum+(Number(corners[side])||0);},0)!==0;target.classList.toggle('jluxe-design-custom-radius',hasCustomRadius);Object.keys({top_left:1,top_right:1,bottom_right:1,bottom_left:1}).forEach(function(side){var n=Number(corners[side]);setVar('--jvb-radius-'+side.replace('_','-'),Number.isFinite(n)?Math.max(0,Math.min(100,n))+'px':'');});
  setVar('--jvb-font-size',Number(design.font_size)>0?Math.max(14,Math.min(64,Number(design.font_size)))+'px':'');setVar('--jvb-font-weight',[400,500,600,700,800,900].includes(Number(design.font_weight))?Number(design.font_weight):'');var lineHeight=Number(design.line_height);setVar('--jvb-line-height',Number.isFinite(lineHeight)&&lineHeight>=1.2&&lineHeight<=2.4?lineHeight:'');
  if(node.type==='heading'){var headingWrap=host.querySelector('.jluxe-builder-heading'),headingTitle=host.querySelector('.jluxe-builder-heading__title,h1,h2,h3,h4,h5,h6');if(headingWrap){setVarOn(headingWrap,'--jvb-line-height',Number(node.line_height)>=1.2&&Number(node.line_height)<=2.4?Number(node.line_height):'');setVarOn(headingWrap,'--jvb-heading-size',Number(node.font_size)>0?Math.max(14,Math.min(64,Number(node.font_size)))+'px':'');setVarOn(headingWrap,'--jvb-heading-size-mobile',Number(node.font_size_mobile)>0?Math.max(14,Math.min(64,Number(node.font_size_mobile)))+'px':'');setVarOn(headingWrap,'--jvb-heading-weight',[400,500,600,700,800,900].includes(Number(node.font_weight))?Number(node.font_weight):'');setVarOn(headingWrap,'--jvb-heading-color',safeColor(node.title_color)||safeColor(design.heading_color));setVarOn(headingWrap,'--jvb-subtitle-color',safeColor(node.subtitle_color));setVarOn(headingWrap,'--jvb-heading-align',({start:'right',center:'center',end:'left'})[node.text_align]||'right');['start','center','end'].forEach(function(v){headingWrap.classList.toggle('jluxe-builder-heading--align-'+v,node.text_align===v);});['accent-bar','underline'].forEach(function(v){headingWrap.classList.remove('jluxe-builder-heading--'+v);});if(['accent-bar','underline'].includes(node.decoration))headingWrap.classList.add('jluxe-builder-heading--'+node.decoration);}
   if(headingTitle&&['h2','h3','h4','p'].includes(node.tag)&&headingTitle.tagName.toLowerCase()!==node.tag){var replacement=doc.createElement(node.tag);replacement.className=headingTitle.className;replacement.style.cssText=headingTitle.style.cssText;replacement.textContent=headingTitle.textContent;headingTitle.replaceWith(replacement);headingTitle=replacement;}
   if(!headingTitle&&typeof node.title==='string'&&node.title){headingTitle=doc.createElement(['h1','h2','h3','h4','h5','h6','p'].includes(node.tag)?node.tag:'h2');headingTitle.className='jluxe-builder-heading__title';headingWrap?.appendChild(headingTitle);}
   if(headingTitle&&typeof node.title==='string')headingTitle.textContent=node.title;
   var eyebrow=host.querySelector('.jluxe-builder-heading__eyebrow');if(typeof node.eyebrow==='string'&&node.eyebrow){if(!eyebrow){eyebrow=doc.createElement('span');eyebrow.className='jluxe-builder-heading__eyebrow';if(headingTitle?.parentNode)headingTitle.parentNode.insertBefore(eyebrow,headingTitle);else headingWrap?.prepend(eyebrow);}eyebrow.textContent=node.eyebrow;}else if(eyebrow)eyebrow.remove();
   var subtitle=host.querySelector('.jluxe-builder-heading__subtitle');if(typeof node.subtitle==='string'&&node.subtitle){if(!subtitle){subtitle=doc.createElement('p');subtitle.className='jluxe-builder-heading__subtitle';if(headingTitle?.parentNode)headingTitle.parentNode.insertBefore(subtitle,headingTitle.nextSibling);else headingWrap?.appendChild(subtitle);}subtitle.textContent=node.subtitle;}else if(subtitle)subtitle.remove();
  }
  if(node.type==='text'){var textWrap=host.querySelector('.jluxe-builder-text'),textTitle=host.querySelector('.jluxe-builder-text__title'),content=host.querySelector('.jluxe-builder-text__content,.jluxe-product-description');if(textWrap){setVarOn(textWrap,'--jvb-line-height',Number(node.line_height)>=1.2&&Number(node.line_height)<=2.4?Number(node.line_height):'');setVarOn(textWrap,'--jvb-text-font-size',Number(node.font_size)>0?Math.max(14,Math.min(64,Number(node.font_size)))+'px':'');setVarOn(textWrap,'--jvb-text-max-width',node.max_width==='full'?'100%':Math.max(280,Math.min(1200,Number(node.max_width)||680))+'px');setVarOn(textWrap,'--jvb-body-color',safeColor(node.text_color)||safeColor(design.body_color));textWrap.style.textAlign=({start:'right',center:'center',end:'left'})[node.text_align]||'';}
   if(typeof node.title==='string'&&node.title){if(!textTitle){textTitle=doc.createElement('h2');textTitle.className='jluxe-builder-text__title';if(content?.parentNode)content.parentNode.insertBefore(textTitle,content);else textWrap?.prepend(textTitle);}textTitle.textContent=node.title;}else if(textTitle)textTitle.remove();if(content&&typeof node.content==='string')content.textContent=node.content;}
  if(node.type==='button'){var buttonWrap=host.querySelector('.jluxe-builder-button-wrap'),buttonEl=host.querySelector('a.jluxe-builder-button,button.jluxe-builder-button,.jluxe-builder-button');if(buttonWrap){buttonWrap.classList.remove('jluxe-builder-button-wrap--center','jluxe-builder-button-wrap--end');if(['center','end'].includes(node.button_align))buttonWrap.classList.add('jluxe-builder-button-wrap--'+node.button_align);}if(buttonEl){setVarOn(buttonEl,'--jvb-button-background',safeColor(node.button_background));setVarOn(buttonEl,'--jvb-button-color',safeColor(node.button_color));var rawRadius=node.button_radius===''||node.button_radius===undefined||node.button_radius===null?12:Number(node.button_radius);setVarOn(buttonEl,'--jvb-button-radius',Number.isFinite(rawRadius)?Math.max(0,Math.min(999,rawRadius))+'px':'12px');['primary','outline','soft','ghost'].forEach(function(v){buttonEl.classList.remove('jluxe-builder-button--'+v);});['small','medium','large','full'].forEach(function(v){buttonEl.classList.remove('jluxe-builder-button--'+v);});var buttonStyle=['primary','outline','soft','ghost'].includes(node.button_style)?node.button_style:'primary';buttonEl.classList.add('jluxe-builder-button--'+buttonStyle);if(['small','large','full'].includes(node.button_size))buttonEl.classList.add('jluxe-builder-button--'+node.button_size);if(typeof node.title==='string'){var buttonLabel=buttonEl.querySelector('span');if(buttonLabel)buttonLabel.textContent=node.title;}if(typeof node.url==='string'&&(node.url.indexOf('https://')===0||node.url.indexOf('http://')===0||node.url[0]==='/'||node.url[0]==='#'||node.url[0]==='?'))buttonEl.setAttribute('href',node.url);if(node.new_tab===true||node.new_tab===1||node.new_tab==='1'){buttonEl.setAttribute('target','_blank');buttonEl.setAttribute('rel','noopener noreferrer');}else{buttonEl.removeAttribute('target');buttonEl.removeAttribute('rel');}}}
  if(node.type==='button'&&typeof node.button_icon==='string'){var buttonForIcon=host.querySelector('.jluxe-builder-button'),buttonGlyph=buttonForIcon?.querySelector('.jluxe-builder-button__icon');if(node.button_icon==='none'){buttonGlyph?.remove();}else{var nextGlyph=iconMarkup(buttonForIcon,node.button_icon,'jluxe-builder-button__icon');if(nextGlyph){if(buttonGlyph)buttonGlyph.replaceWith(nextGlyph);else if(buttonForIcon)buttonForIcon.insertBefore(nextGlyph,buttonForIcon.firstChild);}}}
  var cleanAnchor=design.anchor?String(design.anchor).replace(/[^A-Za-z0-9_-]/g,'').slice(0,80):'';
  if(cleanAnchor){if(!target.dataset.jvbAnchorApplied&&target.id)target.dataset.jvbNativeId=target.id;target.id=cleanAnchor;target.dataset.jvbAnchorApplied='1';}
  else if(target.dataset.jvbAnchorApplied==='1'){if(target.dataset.jvbNativeId)target.id=target.dataset.jvbNativeId;else target.removeAttribute('id');delete target.dataset.jvbAnchorApplied;}
  var backgroundType=['solid','gradient','image'].includes(design.background_type)?design.background_type:'solid',panelBackgroundNode=['product_grid','special_products','countdown_deal','cta','brick_products','brand_video_campaigns','brand_marquee','category_grid','tabbed_products','stories','promo_strip','product_spotlight','recommended_panels','category_showcase'].includes(node.type),surfaceBgColor='',surfaceBgImage='',surfaceBgSize='cover',surfaceBgPosition='center';
  if(backgroundType==='solid')surfaceBgColor=safeColor(design.background);
  if(backgroundType==='gradient'&&safeColor(design.gradient_start)&&safeColor(design.gradient_end)){var rawSurfaceAngle=design.gradient_angle===''||design.gradient_angle===undefined||design.gradient_angle===null?135:Number(design.gradient_angle),surfaceAngle=Number.isFinite(rawSurfaceAngle)?Math.max(0,Math.min(360,rawSurfaceAngle)):135;surfaceBgImage='linear-gradient('+surfaceAngle+'deg,'+safeColor(design.gradient_start)+','+safeColor(design.gradient_end)+')';}
  if(backgroundType==='image'&&typeof design.background_image==='string'&&/^(?:https?:\/\/|\/|\.\.?\/)/i.test(design.background_image)){var surfaceLayers=[],surfaceOpacity=Math.max(0,Math.min(90,Number(design.overlay_opacity)||0)),surfaceOverlay=safeColor(design.overlay_color)||'#000000';if(surfaceOpacity>0){var surfaceHex=surfaceOverlay.match(/^#([a-f0-9]{6})$/i),surfaceRgba=surfaceOverlay.match(/^rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(0(?:\.\d+)?|1(?:\.0+)?)\s*\)$/i),surfaceRgb=surfaceHex?[parseInt(surfaceHex[1].slice(0,2),16),parseInt(surfaceHex[1].slice(2,4),16),parseInt(surfaceHex[1].slice(4,6),16)]:surfaceRgba?surfaceRgba.slice(1,4).map(Number):null,surfaceAlpha=surfaceRgba?Number(surfaceRgba[4]):1;if(surfaceRgb){var surfaceOverlayRgba='rgba('+surfaceRgb.join(',')+','+(surfaceOpacity/100*surfaceAlpha)+')';surfaceLayers.push('linear-gradient('+surfaceOverlayRgba+','+surfaceOverlayRgba+')');}}surfaceLayers.push('url("'+design.background_image.replace(/[\"\\\n\r]/g,'')+'")');surfaceBgImage=surfaceLayers.join(',');surfaceBgSize=design.background_size==='contain'?'contain':'cover';surfaceBgPosition=['top','bottom','center'].includes(design.background_position)?design.background_position:'center';}
  var hasCustomSurfaceBg=Boolean(surfaceBgColor||surfaceBgImage);
  if(panelBackgroundNode){target.classList.toggle('jluxe-design-has-custom-bg',hasCustomSurfaceBg);setVar('--jvb-surface-bg-color',surfaceBgColor);setVar('--jvb-surface-bg-image',surfaceBgImage);setVar('--jvb-surface-bg-size',hasCustomSurfaceBg?surfaceBgSize:'');setVar('--jvb-surface-bg-position',hasCustomSurfaceBg?surfaceBgPosition:'');target.style.backgroundImage='';target.style.backgroundColor='';target.style.backgroundSize='';target.style.backgroundPosition='';}
  else{target.classList.remove('jluxe-design-has-custom-bg');['--jvb-surface-bg-color','--jvb-surface-bg-image','--jvb-surface-bg-size','--jvb-surface-bg-position'].forEach(function(name){target.style.removeProperty(name);});target.style.backgroundImage='';target.style.backgroundColor='';if(backgroundType==='gradient'&&surfaceBgImage)target.style.backgroundImage=surfaceBgImage;if(backgroundType==='image'&&surfaceBgImage){target.style.backgroundImage=surfaceBgImage;target.style.backgroundSize=surfaceBgSize;target.style.backgroundPosition=surfaceBgPosition;}if(backgroundType==='solid'){target.style.backgroundColor=surfaceBgColor;if(surfaceBgColor)target.style.backgroundImage='none';}}
  ['desktop','tablet','mobile'].forEach(function(device){target.classList.toggle('jluxe-design-hide-'+device,isTruthy(design['hide_'+device]));});
  ['default','boxed','full'].forEach(function(width){target.classList.toggle('jluxe-design-width-'+width,(design.width||'default')===width);});
  target.style.maxWidth=design.width==='full'?'none':design.width==='boxed'?'1320px':'';
  target.style.border='';var borderWidth=Math.max(0,Math.min(12,Number(design.border_width)||0)),borderColor=safeColor(design.border_color);if(['solid','dashed','dotted'].includes(design.border_style)&&borderWidth>0&&borderColor)target.style.border=borderWidth+'px '+design.border_style+' '+borderColor;target.style.color=safeColor(design.text_color);target.style.textAlign=({start:'right',center:'center',end:'left'})[design.align]||'';
  if(node.type==='container'){var grid=host.querySelector('.jluxe-builder-container');if(grid&&typeof node.column_ratios==='string'){var ratios=node.column_ratios.split(',').map(Number);if(ratios.length>=1&&ratios.length<=6&&ratios.every(function(v){return Number.isFinite(v)&&v>0&&v<=100;})){grid.style.setProperty('--jbc-cols',String(ratios.length));grid.style.setProperty('--jbc-tracks',ratios.map(function(v){return'minmax(0,'+v+'fr)';}).join(' '));}grid.style.setProperty('--jbc-min-height',Math.max(0,Math.min(1600,Number(node.min_height)||0))+'px');grid.style.setProperty('--jbc-horizontal',({start:'start',center:'center',end:'end',stretch:'stretch'})[node.horizontal_align]||'stretch');}}
  var enabled=true;var shadow=node.section_shadow||design.shadow||'default',shadowTarget=Array.from(host.querySelectorAll('.jluxe-home-section,.jluxe-jbb,.jluxe-builder-container')).find(function(element){return element.closest('[data-jvb-node]')===host;})||target;
  var shadowNodes=[host,target,shadowTarget];
  if(host.dataset.jvbAppliedShadow!==shadow){
   shadowNodes=shadowNodes.concat(Array.from(host.querySelectorAll('[class*="jluxe-section-shadow-"]')).filter(function(element){return element.closest('[data-jvb-node]')===host;}));
   shadowNodes.forEach(function(element){['default','none','small','medium','large'].forEach(function(value){element.classList.remove('jluxe-section-shadow-'+value);});});
   if(['none','small','medium','large'].includes(shadow))shadowTarget.classList.add('jluxe-section-shadow-'+shadow);
   host.dataset.jvbAppliedShadow=shadow;
  }
  if(shadowTarget!==target){target.style.boxShadow='';target.classList.toggle('jluxe-section-shadow-delegated',shadow!=='default');}
  else{target.classList.remove('jluxe-section-shadow-delegated');target.style.boxShadow=({none:'none',small:'0 2px 8px #0f172a14',medium:'0 8px 24px #0f172a20',large:'0 16px 48px #0f172a2e'})[shadow]||'';}
  placeToolbar(activeNode());resizers();
 }

 doc.addEventListener('DOMContentLoaded',resizers);if(doc.readyState!=='loading')resizers();
 function ready(){send('ready',{url:win.location.href,nodes:Array.from(doc.querySelectorAll('[data-jvb-node]'),function(node){return node.dataset.jvbNode;})});}
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})(window,document);

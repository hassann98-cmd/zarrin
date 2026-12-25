/* global jluxeBuilder2, JLuxeBuilderTree, jQuery */
(function (win, doc) {
 'use strict';
 var root = doc.getElementById('jluxe-builder2');
 if (!root) return;
 var config = win.jluxeBuilder2 || {}, T = win.JLuxeBuilderTree;
 var types = config.types || {}, state, chromeState = config.chrome || {}, selectedChrome = 'header', selected = null, inspectorId = null, inspectorRequest = 0, inspectorBase = null, inspectorPreviewMode = 'reload';
 var inspectorDirty = false;
 var revision = config.revision, generation = 0, saved, history = [], historyMeta = [], pendingLabel = 'بازکردن صفحه', cursor = -1;
 var previewTimer, previewTimeout, previewRequest = 0, previewAbort, busy = false, dragId = null;
 var form = root.querySelector('[data-jb-inspector]'), frame = root.querySelector('[data-jb-frame]');
 var stage = root.querySelector('.jb-stage'), frameWrap = root.querySelector('.jb-frame-wrap'), frameScale = root.querySelector('[data-jb-frame-scale]');
 var zoomSelect = root.querySelector('[data-jb-zoom]'), desktopWidth = root.querySelector('[data-jb-desktop-width]'), zoomReadout = root.querySelector('[data-jb-zoom-readout]');
 var pendingScrollY = 0, frameObserver = null, scaleFrame = null, frameScaleDebounce = null, lastScaleDocHeight = null, lastScaleLogical = null, lastScaleViewport = null, lastScaleFactor = null, lastScaleSignature = '', insertPoint = null, copiedStyle = null, copiedNode = null, shortcutDialog = null, collapsedContainers = new Set();
 var inspectorReadTimer, inspectorHistoryTimer, chromeHistoryTimer, chromeInspectRequest = 0, pendingFastReload = false;
 var status = root.querySelector('[data-jb-status]'), previewStatus = root.querySelector('[data-jb-preview-status]');
 var quickLinks = root.querySelector('details.jb-quick-links');
 function message(text, error) { if (!status) return; status.textContent = text; status.dataset.error = error ? 'true' : 'false'; }
 function label(node) { return node.editor_label || node.title || types[node.type] || node.type; }
 function button(text, attrs) { var el = doc.createElement('button'); el.type = 'button'; el.textContent = text; Object.keys(attrs || {}).forEach(function (key) { el.setAttribute(key, attrs[key]); }); return el; }
 function logicalViewportWidth() { var mode = frameWrap.dataset.jbViewport; return mode === 'desktop' ? Number(desktopWidth?.value || 1440) : mode === 'tablet' ? 768 : 390; }
 function updateScale() {
  if (!frameScale || !frameWrap || !stage) return;
  var logical = logicalViewportWidth(), available = Math.max(1, stage.clientWidth - 32);
  var fitScale = Math.min(1, available / logical), zoom = zoomSelect?.value || 'fit';
  var scale = Math.max(.1, zoom === 'fit' ? fitScale : (Number(zoom) || 1));
  var frameDoc = frame.contentDocument, docHeight = Math.max(frameDoc?.documentElement?.scrollHeight || 0, frameDoc?.body?.scrollHeight || 0, 720);
  var desktop = frameWrap.dataset.jbViewport === 'desktop';
  var width = Math.ceil(logical * scale + (desktop ? 0 : 14)), height = Math.ceil(docHeight * scale + (desktop ? 0 : 14));
  var readout = (desktop ? 'دسکتاپ ' + logical.toLocaleString('fa-IR') : frameWrap.dataset.jbViewport === 'tablet' ? 'تبلت ۷۶۸' : 'موبایل ۳۹۰') + 'px · ' + Math.round(scale * 100).toLocaleString('fa-IR') + '٪';
  var viewport = frameWrap.dataset.jbViewport, layoutChanged = lastScaleLogical !== logical || lastScaleViewport !== viewport || lastScaleFactor !== scale;
  var docHeightChangedEnough = lastScaleDocHeight === null || Math.abs(docHeight - lastScaleDocHeight) >= 4;
  var signature = [logical,docHeight,scale,width,height,readout].join('|');
  if (signature === lastScaleSignature) return;
  lastScaleSignature = signature;
  if (frameScale.style.getPropertyValue('--jb-logical-width') !== logical + 'px') frameScale.style.setProperty('--jb-logical-width', logical + 'px');
  if ((docHeightChangedEnough || layoutChanged) && frameScale.style.getPropertyValue('--jb-content-height') !== docHeight + 'px') frameScale.style.setProperty('--jb-content-height', docHeight + 'px');
  if (frameScale.style.getPropertyValue('--jb-scale') !== String(scale)) frameScale.style.setProperty('--jb-scale', String(scale));
  if (frameWrap.style.width !== width + 'px') frameWrap.style.width = width + 'px';
  if ((layoutChanged || docHeightChangedEnough) && frameWrap.style.height !== height + 'px') frameWrap.style.height = height + 'px';
  if (docHeightChangedEnough || layoutChanged) lastScaleDocHeight = docHeight;
  lastScaleLogical = logical; lastScaleViewport = viewport; lastScaleFactor = scale;
  if (zoomReadout && zoomReadout.textContent !== readout) zoomReadout.textContent = readout;
 }
 function scheduleScale() {
  if (scaleFrame !== null) return;
  var request = win.requestAnimationFrame || function (callback) { return win.setTimeout(callback, 16); };
  scaleFrame = request(function () { scaleFrame = null; updateScale(); });
 }
 function sendPatch(node) { if (!node || !frame.contentWindow) return;var names=[];function collect(value){if(Array.isArray(value)){value.forEach(collect);return;}if(!value||typeof value!=='object')return;if(typeof value.icon==='string')names.push(value.icon);if(typeof value.button_icon==='string')names.push(value.button_icon);Object.keys(value).forEach(function(key){if(value[key]&&typeof value[key]==='object')collect(value[key]);});}collect(node);var glyphs={};Array.from(new Set(names)).forEach(function(name){if(config.icons?.[name]?.d)glyphs[name]={d:config.icons[name].d,render:config.icons[name].render};});frame.contentWindow.postMessage({source:'jluxe-builder-editor',type:'patch-node',node:node,glyphs:glyphs},config.previewOrigin); }
 function equal(a,b) {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  var pending = [[a,b]];
  while (pending.length) {
   var pair = pending.pop(), left = pair[0], right = pair[1];
   if (left === right) continue;
   if (left === null || right === null || typeof left !== 'object' || typeof right !== 'object' || Array.isArray(left) !== Array.isArray(right)) return false;
   var leftKeys = Object.keys(left), rightKeys = Object.keys(right);
   if (leftKeys.length !== rightKeys.length) return false;
   for (var i = 0; i < leftKeys.length; i++) {
    var key = leftKeys[i];
    if (!Object.hasOwn(right,key)) return false;
    if (left[key] !== right[key]) pending.push([left[key],right[key]]);
   }
  }
  return true;
 }
 var typeStyleKeys = { heading:['font_size','font_size_mobile','font_weight','title_color','subtitle_color','text_align','decoration'], text:['font_size','font_weight','line_height','text_color','max_width','text_align'], button:['button_style','button_size','button_background','button_color','button_radius','button_align','button_icon'], container:['min_height','horizontal_align'] };
 function copyVisualStyle(node) { var value={type:node.type,design:T.copy(node.design||{}),section_shadow:node.section_shadow};(typeStyleKeys[node.type]||[]).forEach(function(key){if(Object.hasOwn(node,key))value[key]=T.copy(node[key]);});return value; }
 function pasteVisualStyle(node,value) { node.design=T.copy(value.design||{});node.design_enabled=true;node.section_shadow=value.section_shadow||'default';if(value.type===node.type)(typeStyleKeys[node.type]||[]).forEach(function(key){if(Object.hasOwn(value,key))node[key]=T.copy(value[key]);else delete node[key];}); }
 function heroItemsPatchable(beforeItems,afterItems) {
  if (!Array.isArray(beforeItems)||!Array.isArray(afterItems)||beforeItems.length!==afterItems.length) return false;
  var fields=new Set(['title','subtitle','button','button_color','button_text_color','content_position','content_x_desktop','content_y_desktop','offset_x_desktop','offset_y_desktop','content_x_mobile','content_y_mobile','offset_x_mobile','offset_y_mobile','button_align','overlay_opacity']);
  for(var i=0;i<beforeItems.length;i++){
   var before=beforeItems[i],after=afterItems[i];if(!before||!after||typeof before!=='object'||typeof after!=='object')return false;
   var keys=new Set(Object.keys(before).concat(Object.keys(after)));
   for(var key of keys)if(!equal(before[key],after[key])&&!fields.has(key))return false;
  }
  return true;
 }
 function previewNodeFor(id) { try { return Array.from(frame?.contentDocument?.querySelectorAll('[data-jvb-node]') || []).find(function (item) { return item.dataset.jvbNode === id; }) || null; } catch (_) { return null; } }
 function patchable(before, after) {
  if (!before || !after || before.type !== after.type) return false;
  if (after.type === 'text' && /<[a-z]/i.test(after.content || '')) return false;
  if (['schedule_start','schedule_end','class_name'].some(function(key){return (before.design||{})[key] !== (after.design||{})[key];})) return false;
  var previewNode=previewNodeFor(after.id);
  if(after.type==='cta'){
   var ctaFields={title:'.jluxe-home-cta__title',content:'.jluxe-home-cta__description',button_label:'.jluxe-home-cta__button'};
   for(var ctaField of Object.keys(ctaFields))if(after[ctaField]!==before[ctaField]&&after[ctaField]&&!previewNode?.querySelector(ctaFields[ctaField]))return false;
  }
  var requiredFields={
   promo_strip:{title:'[data-jbb-title]',description:'[data-jbb-description]'},
   icon_box:{title:'[data-jbb-title]',description:'[data-jbb-description]'},
   stats_counter:{title:'.jbb-section-title'},
   divider:{title:'[data-jbb-title]'},
   brand_video_campaigns:{title:'.jluxe-bvc-heading h2',eyebrow:'.jluxe-bvc-eyebrow'},
   product_grid:{title:'.jluxe-home-section-heading h2',subtitle:'.jluxe-home-section-heading p'},
   special_products:{title:'.jluxe-home-section-heading h2',subtitle:'.jluxe-home-section-heading p'},
   brick_products:{title:'.jluxe-home-section-heading h2',subtitle:'.jluxe-home-section-heading p'},
   recommended_panels:{title:'.jluxe-home-section-heading h2',subtitle:'.jluxe-home-section-heading p'},
   trust:{title:'.jluxe-home-section-heading h2',subtitle:'.jluxe-home-section-heading p'},
   blog:{title:'.jluxe-home-section-heading h2',subtitle:'.jluxe-home-section-heading p'},
   category_grid:{title:'.jluxe-category-grid-ref-title-wrap h2'}
  }[after.type]||{};
  for(var field of Object.keys(requiredFields))if(after[field]!==before[field]&&!previewNode?.querySelector(requiredFields[field]))return false;
  if(after.type==='brand_video_campaigns'&&after.background_color!==before.background_color&&((after.design?.background&&safeEqualColor(after.design.background))||['gradient','image'].includes(after.design?.background_type)))return false;
  if(after.type==='stats_counter'&&(before.items||[]).length!==(after.items||[]).length)return false;
  var typeKeys={
   heading:['title','tag','eyebrow','subtitle','font_size','font_size_mobile','font_weight','line_height','title_color','subtitle_color','decoration','text_align'],
   text:['title','content','font_size','font_weight','line_height','text_color','max_width','text_align'],
   button:['title','url','new_tab','button_style','button_size','button_background','button_color','button_radius','button_align','button_icon'],
   stats_counter:['title','style','columns','items'],
   cta:['title','content','button_label'],spacer:['height'],container:['column_ratios','min_height','horizontal_align'],hero:['items'],
   promo_strip:['title','description','icon','background_color','background_end_color','accent_color'],icon_box:['title','description','icon','icon_color','icon_size','icon_frame_style','icon_motion'],divider:['title','icon','color','width','thickness'],
   brand_video_campaigns:['title','eyebrow','background_color'],category_grid:['title','mobile_layout','mobile_columns','cards_alignment','alignment','item_gap','mobile_item_gap','section_radius','card_radius','image_size','image_shape','image_bg_mode','image_bg_color','card_shadow','hover_lift','zoom_enabled','show_section_border','card_frame_mode','icon_color','icon_bg_color','icon_frame_mode'],category_showcase:['card_text_color','image_frame_color','desktop_columns','mobile_columns','item_gap','mobile_item_gap'],
   product_grid:['title','subtitle'],special_products:['title','subtitle'],brick_products:['title','subtitle'],recommended_panels:['title','subtitle'],trust:['title','subtitle'],blog:['title','subtitle']
  };
  if(after.type==='category_grid'&&Object.keys(typeKeys.category_grid).some(function(key){return before[key]!==after[key];})&&!previewNode?.querySelector('.jluxe-category-grid-ref'))return false;
  if(after.type==='category_showcase'&&Object.keys(typeKeys.category_showcase).some(function(key){return before[key]!==after[key];})&&!previewNode?.querySelector('.jluxe-category-showcase-v2'))return false;
  var allowed=new Set(['id','type','editor_label','design_enabled','design','section_shadow'].concat(typeKeys[after.type]||[]));
  var keys=new Set(Object.keys(before).concat(Object.keys(after)));
  for(var key of keys){if(equal(before[key],after[key]))continue;if(after.type==='hero'&&key==='items'){if(!heroItemsPatchable(before.items,after.items))return false;continue;}if(!allowed.has(key))return false;}
  return true;
 }
 function safeEqualColor(value){return typeof value==='string'&&(/^#[0-9a-f]{6}$/i.test(value)||/^rgba\(/i.test(value));}
 function patchOrRefresh(before, node) { if (patchable(before,node)) sendPatch(node); else schedulePreview(); }
 function installScaleObserver() {
  if (win.ResizeObserver && stage) { var observer = new win.ResizeObserver(scheduleScale); observer.observe(stage); }
  win.addEventListener('resize', scheduleScale); frame.addEventListener('load', function () {
   if (frameObserver) frameObserver.disconnect();
   win.clearTimeout(frameScaleDebounce);
   try { if (win.ResizeObserver && frame.contentDocument?.documentElement) { frameObserver = new win.ResizeObserver(function(){win.clearTimeout(frameScaleDebounce);frameScaleDebounce=win.setTimeout(scheduleScale,120);}); frameObserver.observe(frame.contentDocument.documentElement); } } catch (_) {}
   scheduleScale();
  });
  updateScale();
 }
 function serialize() { return JSON.stringify({homepage:state,chrome:chromeState}); }
 function changedChromeSections() { return ['announcement_bar','header','header_nav','footer'].filter(function(key){return !equal(chromeState[key]||{},(config.liveChrome||{})[key]||{});}); }
 function updateStatus() { message(serialize() === saved ? 'پیش‌نویس بدون تغییر ذخیره‌نشده' : 'تغییرهای ذخیره‌نشده — سایت هنوز تغییر نکرده است'); }
 function record() {
  var value = serialize();
  if (history[cursor] !== value) { history = history.slice(0, cursor + 1); historyMeta = historyMeta.slice(0, cursor + 1); history.push(value); historyMeta.push({label: pendingLabel, time: new Date().toLocaleTimeString('fa-IR')}); if (history.length > 40) { history.shift(); historyMeta.shift(); } cursor = history.length - 1; }
  root.querySelector('[data-jb-action=undo]').disabled = cursor <= 0;
  root.querySelector('[data-jb-action=redo]').disabled = cursor >= history.length - 1;
  renderHistory();
 }
 function renderHistory() {
  var host = root.querySelector('[data-jb-history]'); if (!host) return;
  host.replaceChildren();
  for (var i = history.length - 1; i >= 0; i--) {
   var entry = historyMeta[i], item = button(entry.label, {'data-jb-history-index': String(i), 'aria-current': String(i === cursor)});
   var time = doc.createElement('small'); time.textContent = entry.time; item.appendChild(time); host.appendChild(item);
  }
 }
 var activeInspectorTab = 'content', inspectorPaintFrame = 0, chromePatchFrame = 0, pendingChromePatch = null;
 function inspectorTab(name) {
  activeInspectorTab = ['content','style','advanced'].includes(name) ? name : 'content';
  name = activeInspectorTab;
  form.dataset.view = name;
  form.querySelectorAll('[data-jb-inspector-group]').forEach(function (group) { group.hidden = group.dataset.jbInspectorGroup !== name; });
  root.querySelectorAll('[data-jb-inspector-tab]').forEach(function (item) {
   var active = item.dataset.jbInspectorTab === name;
   item.setAttribute('aria-selected', String(active));
   item.setAttribute('tabindex', active ? '0' : '-1');
  });
 }
 function updateInspectorControls() {
  form.querySelectorAll('[data-jb-range],[data-jb-color-alpha]').forEach(function (input) {
   var output = input.closest('label,fieldset')?.querySelector('output');
   if (output) output.textContent = input.value + (input.dataset.jbUnit || (input.hasAttribute('data-jb-color-alpha') ? '%' : ''));
  });
  var type = form.querySelector('[name="homepage[sections][0][design][background_type]"]')?.value || 'solid';
  form.querySelectorAll('[data-jb-background-panel]').forEach(function (panel) { panel.hidden = panel.dataset.jbBackgroundPanel !== type; });
  form.querySelectorAll('[data-jb-corners]').forEach(function (fieldset) {
   var linked = fieldset.dataset.linked !== 'false';
   fieldset.querySelector('[data-jb-link-toggle]')?.setAttribute('aria-pressed', String(linked));
  });
  var activeDevice=frameWrap?.dataset.jbViewport||'desktop';
  form.querySelectorAll('[data-jb-spacing-link]').forEach(function(fieldset){fieldset.querySelector('[data-jb-link-toggle]')?.setAttribute('aria-pressed',String(fieldset.dataset.linked!=='false'));});
  form.querySelectorAll('[data-jb-spacing-device]').forEach(function(item){item.setAttribute('aria-pressed',String(item.dataset.jbSpacingDevice===activeDevice));});
  form.querySelectorAll('[data-jb-spacing-panel]').forEach(function(panel){panel.hidden=panel.dataset.jbSpacingPanel!==activeDevice;});
  var paste = root.querySelector('[data-jb-style-action="paste"]'); if (paste) paste.disabled = !copiedStyle;
 }
 async function api(operation, documentValue, extra, signal) {
  var payload = documentValue && Object.hasOwn(documentValue, 'homepage') ? documentValue : {homepage:documentValue,chrome:chromeState};
  var body = new win.URLSearchParams({ action: 'jluxe_builder2', nonce: config.nonce, operation: operation, document: JSON.stringify(payload) });
  if (Number(config.postId) > 0) body.set('post_id', String(Number(config.postId)));
  Object.keys(extra || {}).forEach(function (key) { body.set(key, extra[key]); });
  var controller = signal ? null : new win.AbortController();
  var timeout = controller ? win.setTimeout(function () { controller.abort(); }, 25000) : null;
  var response;
  try { response = await win.fetch(config.ajaxUrl, { method: 'POST', credentials: 'same-origin', body: body, signal: signal || controller.signal }); }
  catch (error) { if (error.name === 'AbortError' && !signal) throw new Error('سرور در مهلت مقرر پاسخ نداد؛ تغییرها حفظ شدند. پیش از تکرار انتشار، وضعیت سایت را بررسی کنید.'); throw error; }
  finally { if (timeout) win.clearTimeout(timeout); }
  var result;
  try { result = await response.json(); } catch (_) { throw new Error('پاسخ سرور JSON معتبر نیست؛ اتصال یا افزونهٔ امنیتی را بررسی کنید.'); }
  if (!response.ok || !result.success) throw new Error(result.data?.message || 'خطای سرور (' + response.status + ')؛ تغییرها حفظ شدند.');
  return result.data;
 }
 function tab(name) {
  if (config.postId && name === 'chrome') { name = 'page'; message('ساختار کلی سایت در حالت طراحی برگه قابل ویرایش نیست.', true); }
  root.querySelectorAll('[data-jb-panel]').forEach(function (el) { el.hidden = el.dataset.jbPanel !== name; });
  root.querySelectorAll('.jb-tabs [data-jb-tab]').forEach(function (el) { el.setAttribute('aria-pressed', String(el.dataset.jbTab === name)); });
 }
 var chromeForm = root.querySelector('[data-jb-chrome-inspector]');
 var chromeLabels = {enabled:'فعال‌سازی',sticky:'چسبان',variant:'طرح',background_color:'رنگ پس‌زمینه',text_color:'رنگ متن',nav_background_color:'پس‌زمینهٔ ناوبری',nav_text_color:'متن ناوبری',nav_hover_color:'رنگ تأکید',message:'پیام',ticker_label:'عنوان نوار',ticker_messages:'پیام‌های چرخشی',link_text:'متن پیوند',link_url:'نشانی پیوند',search_placeholder:'متن راهنمای جستجو',trending_searches:'جستجوهای پرطرفدار',items:'آیتم‌ها',children:'زیرآیتم‌ها',label:'عنوان',url:'نشانی',icon:'آیکون',svg:'SVG سفارشی',display_mode:'شیوهٔ نمایش',mode:'حالت رنگ',solid_color:'رنگ ثابت',dismissible:'امکان بستن',show_search_desktop:'جستجو در دسکتاپ',show_search_mobile:'جستجو در موبایل',show_account_desktop:'حساب در دسکتاپ',show_account_mobile:'حساب در موبایل',show_cart_desktop:'سبد در دسکتاپ',show_cart_mobile:'سبد در موبایل',brand_description:'معرفی برند',support_hours:'ساعات پشتیبانی',support_text:'متن پشتیبانی',feature_cards:'کارت‌های مزیت',columns:'ستون‌ها',title:'عنوان',subtitle:'زیرعنوان',description:'توضیح',content:'محتوا',background:'پس‌زمینه',text_color:'رنگ متن',link_color:'رنگ پیوند',link_hover_color:'رنگ هاور پیوند',gradient_colors:'رنگ‌های گرادیان',gradient_direction:'جهت گرادیان',image_id:'تصویر نوار اعلان',open_mode:'شیوهٔ بازشدن',trigger_effect:'افکت محرک',panel_effect:'افکت پنل',feature_cards_mobile_columns:'ستون‌های کارت در موبایل',gradient_start:'رنگ آغاز گرادیان',gradient_end:'رنگ پایان گرادیان',desktop_height_px:'ارتفاع دسکتاپ (px)',image_alt:'متن جایگزین تصویر',image_desktop_max_height_px:'حداکثر ارتفاع تصویر دسکتاپ (px)',ticker_cycle_gap_ms:'مکث بین دورها (میلی‌ثانیه)',ticker_effect:'افکت حرکت پیام',ticker_inter_message_gap_ms:'فاصلهٔ بین پیام‌ها (میلی‌ثانیه)',ticker_label_enabled:'نمایش برچسب نوار',ticker_layout:'چیدمان نوار',ticker_logo_enabled:'نمایش لوگو در نوار',ticker_logo_frame:'قاب لوگو',ticker_logo_id:'شناسهٔ لوگوی نوار',ticker_message_duration_ms:'مدت نمایش هر پیام (میلی‌ثانیه)',ticker_texture:'بافت پس‌زمینه',ticker_theme:'تم رنگی نوار',categories_mega_menu:'مگامنو دسته‌بندی‌ها',accent_color:'رنگ تأکید',border_color:'رنگ حاشیه',duration_ms:'مدت انیمیشن (میلی‌ثانیه)',hover_background_color:'پس‌زمینه هنگام هاور',hover_text_color:'رنگ متن هنگام هاور',icon_background_color:'پس‌زمینهٔ آیکون',icon_color:'رنگ آیکون',icon_svg:'کد SVG آیکون',panel_accent_color:'رنگ تأکید پنل',panel_background_color:'پس‌زمینهٔ پنل',panel_border_color:'حاشیهٔ پنل',panel_text_color:'رنگ متن پنل',copyright:'متن کپی‌رایت',feature_cards_icon_color:'رنگ آیکون کارت‌های مزیت',link_columns:'ستون‌های پیوند',links:'پیوندها',show_gradient_strip:'نمایش نوار گرادیان پایین',trust_badges:'نمادهای اعتماد',trust_badges_title:'عنوان بخش نمادها'};
 function pathValue(object,path){return path.reduce(function(value,key){return value==null?undefined:value[key];},object);}
 function pathSet(object,path,value){if(!path.length)return;var target=object;for(var i=0;i<path.length-1;i++){if(!target[path[i]]||typeof target[path[i]]!=='object')target[path[i]]=typeof path[i+1]==='number'?[]:{};target=target[path[i]];}target[path[path.length-1]]=value;}
 function chromeLabel(key){return chromeLabels[key]||String(key).replace(/_/g,' ');}
 function uniqueChromeMenuId(existing){var id;do{id='menu-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);}while(existing.some(function(item){return item&&item.id===id;}));return id;}
 function defaultChromeArrayItem(path,existing){
  var key=path.join('.');
  if(key==='header.trending_searches')return 'جستجوی محبوب';
  if(key==='announcement_bar.ticker_messages')return 'پیام تازهٔ نوار اعلان';
  if(key==='announcement_bar.image_id')return 0;
  if(key==='header_nav.items')return {id:uniqueChromeMenuId(existing),type:'link',label:'پیوند تازه',url:'/',icon:'',children:[]};
  if(/^header_nav\.items\.\d+\.children$/.test(key))return {label:'زیرپیوند تازه',url:'/',icon:'',svg:''};
  if(/^footer\.link_columns\.\d+\.links$/.test(key))return {label:'پیوند تازه',url:'/',icon:''};
  if(key==='footer.trust_badges')return {html:'کد نشان را اینجا قرار دهید',link:''};
  return '';
 }
 function renderChromeInspector(){
  if(config.postId || !chromeForm || !chromeForm.isConnected)return;
  var section=chromeState[selectedChrome]||{};
  var title=root.querySelector('[data-jb-chrome-title]'); if(title)title.textContent=({announcement_bar:'نوار اعلان',header:'هدر',header_nav:'ناوبری هدر',footer:'فوتر'})[selectedChrome]||selectedChrome;
  chromeForm.replaceChildren();
  var enumOptions={variant:{current:'فعلی',premium:'پیشرفته'},display_mode:{text:'متن ساده',ticker:'پیام چرخشی',image:'تصویر'},mode:{default:'پیش‌فرض',solid:'یک‌رنگ',gradient:'گرادیان'},ticker_theme:{classic:'کلاسیک',info:'اطلاع‌رسانی',warning:'هشدار',discount:'تخفیف',success:'موفقیت',custom:'سفارشی'},ticker_layout:{classic:'نوار کلاسیک',cards:'کارت‌های اطلاع‌رسانی'},ticker_texture:{waves:'موج',glow:'درخشش',diagonal:'مورب',dots:'نقطه‌ای',grid:'شبکه',none:'بدون بافت'},ticker_effect:{fade:'محو',vertical:'عمودی',horizontal:'افقی',zoom:'بزرگ‌نمایی'},open_mode:{hover:'با بردن نشانگر',click:'با کلیک',both:'هاور یا کلیک'},trigger_effect:{lift:'بالاآمدن',glow:'درخشش',underline:'زیرخط',none:'بدون افکت'},panel_effect:{fade:'محو',slide:'لغزش',scale:'بزرگ‌نمایی',none:'بدون افکت',zoom:'بزرگ‌نمایی (قدیمی)','fade-slide':'محو و لغزش'},feature_cards_mobile_columns:{'1':'یک ستون','2':'دو ستون'},gradient_direction:{'to bottom':'پایین','to top':'بالا','to right':'راست','to left':'چپ','to bottom right':'پایین راست','to bottom left':'پایین چپ'}};
  function renderValue(value,key,path,host){
   if(Array.isArray(value)){
    var box=doc.createElement('fieldset'),legend=doc.createElement('legend'),arrayKey=path.join('.'),fixedArray=['footer.feature_cards','footer.link_columns','footer.background.gradient_colors'].includes(arrayKey);legend.textContent=chromeLabel(key);box.appendChild(legend);
    value.forEach(function(item,index){var row=doc.createElement('fieldset'),rowTitle=doc.createElement('legend');rowTitle.textContent=chromeLabel(key)+' '+(index+1);row.appendChild(rowTitle);renderValue(item,String(index),path.concat(index),row);['↑','↓','حذف'].forEach(function(label,action){var b=button(label,{'data-jb-chrome-array':JSON.stringify(path),'data-index':String(index),'data-action':String(action)});b.disabled=(action===0&&index===0)||(action===1&&index===value.length-1);if(fixedArray&&action===2)b.hidden=true;row.appendChild(b);});box.appendChild(row);});
    var addArrayItem=button('افزودن '+chromeLabel(key),{'data-jb-chrome-array':JSON.stringify(path),'data-index':String(value.length),'data-action':'add'});addArrayItem.hidden=fixedArray;box.appendChild(addArrayItem);host.appendChild(box);return;
   }
   if(value&&typeof value==='object'){
    var group=doc.createElement('fieldset'),title=doc.createElement('legend');title.textContent=chromeLabel(key);group.appendChild(title);Object.keys(value).forEach(function(child){if(path[0]==='header_nav'&&path[1]==='items'&&/^\d+$/.test(String(path[2]))&&['id','type'].includes(child))return;renderValue(value[child],child,path.concat(child),group);});host.appendChild(group);return;
   }
   var label=doc.createElement('label');label.className='jb-chrome-field';label.appendChild(doc.createTextNode(chromeLabel(key)));
   var input,choices=enumOptions[key],isColor=/_color$/.test(key)||key==='solid_color'||path.indexOf('gradient_colors')>=0;
   if(choices){
    input=doc.createElement('select');Object.keys(choices).forEach(function(choice){var option=doc.createElement('option');option.value=choice;option.textContent=choices[choice];input.appendChild(option);});input.value=String(value||Object.keys(choices)[0]);
   }else if(typeof value==='boolean'){input=doc.createElement('input');input.type='checkbox';input.checked=value;}
   else if(typeof value==='number'){input=doc.createElement('input');input.type='number';input.value=String(value);if(path.join('.')==='announcement_bar.image_id'){var mediaButton=button('انتخاب تصویر',{'data-jb-chrome-media':JSON.stringify(path)});label.appendChild(mediaButton);}}
   else if(String(value||'').length>100||['message','content','description','brand_description','support_hours','ticker_messages'].includes(key)){input=doc.createElement('textarea');input.value=value==null?'':String(value);}
   else{input=doc.createElement('input');input.type='text';input.value=value==null?'':String(value);}
   input.dataset.jbChromePath=JSON.stringify(path);label.appendChild(input);
   if(isColor){
    var colorRow=doc.createElement('span');colorRow.className='jb-chrome-color-controls';
    var picker=doc.createElement('input');picker.type='color';picker.setAttribute('aria-label','انتخاب '+chromeLabel(key));picker.value=/^#[a-f0-9]{6}$/i.test(String(value||''))?String(value):'#ffffff';picker.dataset.jbChromePath=JSON.stringify(path);colorRow.appendChild(picker);
    colorRow.appendChild(button('پاک کردن',{'data-jb-chrome-clear':JSON.stringify(path)}));label.appendChild(colorRow);
   }
   host.appendChild(label);
  }
  Object.keys(section).forEach(function(key){renderValue(section[key],key,[selectedChrome,key],chromeForm);});
 }
 function chromeInput(event){
  var input=event.target.closest('[data-jb-chrome-path]');if(!input)return;
  if(event.type==='change'&&input.tagName!=='SELECT'&&input.type!=='color')return;
  var path=JSON.parse(input.dataset.jbChromePath),value=input.type==='checkbox'?input.checked:input.type==='number'?Number(input.value):input.value;
  var colorKey=String(path[path.length-1]),isColor=/_color$/.test(colorKey)||colorKey==='solid_color'||path.indexOf('gradient_colors')>=0;
  if(isColor){
   var peers=Array.from(chromeForm.querySelectorAll('[data-jb-chrome-path]')).filter(function(field){return field!==input&&equal(JSON.parse(field.dataset.jbChromePath),path);});
   peers.forEach(function(peer){if(peer.type==='color'){peer.value=/^#[a-f0-9]{6}$/i.test(String(value))?String(value):'#ffffff';}else if(peer.type==='text'){peer.value=String(value);}});
  }
  if(equal(pathValue(chromeState,path),value))return;
  pathSet(chromeState,path,value);
  var livePatched=({header:['background_color','text_color','nav_background_color','nav_text_color','nav_hover_color'],announcement_bar:['background_color','text_color'],footer:['solid_color','text_color','link_color','link_hover_color']})[path[0]]?.includes(colorKey)||false;
  if(typeof value==='string'&&isColor&&livePatched){
   if(path[0]==='announcement_bar'&&colorKey==='background_color'){pathSet(chromeState,['announcement_bar','ticker_theme'],'custom');var themeField=Array.from(chromeForm.querySelectorAll('[data-jb-chrome-path]')).find(function(field){return equal(JSON.parse(field.dataset.jbChromePath),['announcement_bar','ticker_theme']);});if(themeField)themeField.value='custom';}
   if(path[0]==='footer'&&colorKey==='solid_color'){var bg=chromeState.footer.background&&typeof chromeState.footer.background==='object'?chromeState.footer.background:(chromeState.footer.background={});if(value&&bg.mode==='default'){bg.mode='solid';}else if(!value&&bg.mode==='solid'&&!(bg.gradient_colors||[]).some(Boolean)){bg.mode='default';}var modeField=Array.from(chromeForm.querySelectorAll('[data-jb-chrome-path]')).find(function(field){return equal(JSON.parse(field.dataset.jbChromePath),['footer','background','mode']);});if(modeField)modeField.value=bg.mode;}
   pendingChromePatch={source:'jluxe-builder-editor',type:'patch-chrome',section:path[0],key:colorKey,value:value};if(!chromePatchFrame)chromePatchFrame=win.requestAnimationFrame(function(){chromePatchFrame=0;if(pendingChromePatch)frame.contentWindow?.postMessage(pendingChromePatch,config.previewOrigin);});
  }
  generation++;pendingLabel='ویرایش '+chromeLabel(colorKey||selectedChrome);
  win.clearTimeout(chromeHistoryTimer);chromeHistoryTimer=win.setTimeout(function(){record();updateStatus();},500);
  if(isColor&&!livePatched)schedulePreview(700);else if(!isColor)schedulePreview(1000);
 }
 async function selectChrome(section){
  if(!Object.hasOwn(chromeState,section))return;
  frame.contentWindow?.postMessage({source:'jluxe-builder-editor',type:'select-chrome',section:section},config.previewOrigin);
  selectedChrome=section;var request=++chromeInspectRequest,snapshot=JSON.stringify(chromeState);
  root.querySelectorAll('[data-jb-chrome-select]').forEach(function(el){el.setAttribute('aria-pressed',String(el.dataset.jbChromeSelect===section));});
  renderChromeInspector();tab('chrome');
  try{
   var result=await api('inspect-chrome',{homepage:state,chrome:chromeState},{section:section});
   if(request===chromeInspectRequest&&selectedChrome===section&&JSON.stringify(chromeState)===snapshot&&result.chrome){chromeState=result.chrome;renderChromeInspector();}
  }catch(error){if(request===chromeInspectRequest)message(error.message,true);}
 }
 chromeForm?.addEventListener('input',chromeInput);chromeForm?.addEventListener('change',chromeInput);
 chromeForm?.addEventListener('click',function(event){var mediaButton=event.target.closest('[data-jb-chrome-media]');if(!mediaButton)return;event.preventDefault();if(!win.wp?.media){message('انتخاب‌گر رسانهٔ وردپرس در دسترس نیست.',true);return;}var picker=win.wp.media({title:'انتخاب تصویر نوار اعلان',button:{text:'استفاده از تصویر'},library:{type:'image'},multiple:false});picker.on('select',function(){var attachment=picker.state().get('selection').first()?.toJSON();if(!attachment?.id)return;var path=JSON.parse(mediaButton.dataset.jbChromeMedia),field=Array.from(chromeForm.querySelectorAll('[data-jb-chrome-path]')).find(function(item){return equal(JSON.parse(item.dataset.jbChromePath),path);});if(!field)return;field.value=String(attachment.id);field.dispatchEvent(new win.Event('change',{bubbles:true}));});picker.open();});
 function expandSidebar() {
  if (root.dataset.sidebarCollapsed !== 'true') return;
  var toggle = root.querySelector('[data-jb-toggle-sidebar]');
  root.dataset.sidebarCollapsed = 'false';
  if (toggle) { toggle.setAttribute('aria-expanded','true'); toggle.setAttribute('aria-label','جمع کردن پنل کناری'); var toggleLabel=toggle.querySelector('span');if(toggleLabel)toggleLabel.textContent='›'; }
  updateScale();
 }
 function applyFastInspectorField(target) {
  var found=T.find(state,inspectorId);if(!found||form.dataset.loaded!==inspectorId)return false;
  var field=target;
  if(!field?.name){field=target?.closest?.('.jvb-color-field')?.querySelector('[data-jb-color-value]');}
  if(!field?.name)return false;
  var suffix=field.name.replace(/^homepage\[sections\]\[0\]/,'');if(suffix===field.name)return false;
  var path=Array.from(suffix.matchAll(/\[([^\]]+)\]/g),function(match){return match[1];});
  if(!(path.length===1||(path.length===2&&path[0]==='design'))||path.some(function(part){return /^\d+$/.test(part)||['items','campaigns','children'].includes(part);}))return false;
  var previous=found.node,node=Object.assign({},previous),value=field.type==='checkbox'?(path[0]==='enabled'?!!field.checked:(field.checked?'1':'0')):field.value;
  if(path.length===2){node.design=Object.assign({},previous.design||{});node.design[path[1]]=value;}else node[path[0]]=value;
  if(previous[path[0]]===value&&path.length===1)return false;
  if(path.length===2&&previous.design?.[path[1]]===value)return false;
  found.list[found.index]=node;generation++;inspectorDirty=false;inspectorPreviewMode=patchable(previous,node)?'patch':'reload';
  if(inspectorPreviewMode==='reload')pendingFastReload=true;
  return true;
 }
 function readInspector() {
  var found = T.find(state, inspectorId);
  if (!inspectorDirty || !found || form.dataset.loaded !== inspectorId) return false;
  inspectorDirty = false;
  var previous = T.copy(found.node), node = T.fields(form, found.node);
  if (equal(node, found.node)) return false;
  found.list[found.index] = node; generation++; inspectorPreviewMode = patchable(previous,node) ? 'patch' : 'reload';
  if (inspectorPreviewMode === 'patch') sendPatch(node);
  return true;
 }
 function flush() {
  win.clearTimeout(inspectorReadTimer); win.clearTimeout(inspectorHistoryTimer); win.clearTimeout(chromeHistoryTimer);
  var didRead=readInspector();
  if(didRead){renderLayers();if(inspectorPreviewMode==='reload')schedulePreview();}
  record(); updateStatus();
 }
 function changed(previewMode) { generation++; record(); renderLayers(); updateStatus(); if (previewMode === 'patch') { var found = T.find(state,selected); if (found) sendPatch(found.node); } else schedulePreview(); }
 function transaction(action, previewMode) {
  flush(); var before = T.copy(state);
  try { action(); T.validate(state, types); changed(previewMode || 'reload'); return true; }
  catch (error) { state = before; message(error.message, true); return false; }
 }
 function sendSelection(scroll) { frame.contentWindow?.postMessage({ source: 'jluxe-builder-editor', type: 'select', id: selected, scroll: scroll === true }, config.previewOrigin); }
 function replayAnimation(node) { if(!node||!frame.contentWindow)return;var design=node.design||{};frame.contentWindow.postMessage({source:'jluxe-builder-editor',type:'replay-animation',id:node.id,animation:design.animation||'none',duration:design.animation_duration,delay:design.animation_delay},config.previewOrigin); }
 function replaySelectedAnimation() { var found=T.find(state,selected);if(found)replayAnimation(found.node); }
 async function inspect(id, keepTab) {
  var inspectorTabToRestore = keepTab && id === selected ? activeInspectorTab : 'content';
  var sequence = ++inspectorRequest;
  inspectorId = null; inspectorDirty = false; delete form.dataset.loaded;
  form.replaceChildren();
  var found = T.find(state, id);
  var selTitle=root.querySelector('[data-jb-selected]'); if(selTitle)selTitle.textContent=found?label(found.node):'المانی انتخاب نشده';
  var nodeActions=root.querySelector('[data-jb-node-actions]'); if(nodeActions)nodeActions.hidden = !found;
  if (!found) return;
  form.textContent = 'در حال دریافت تنظیمات…';
  try {
   var result = await api('inspect', { sections: [found.node] });
   if (sequence !== inspectorRequest || id !== selected) return;
   // HTML is generated by authenticated PHP field renderers, not arbitrary imported markup.
   form.innerHTML = result.html;
   form.querySelectorAll('[data-jb-icon-value]').forEach(function(field){field.disabled=false;});
   form.querySelectorAll('[data-jb-icon-fallback]').forEach(function(field){field.disabled=true;});
   if (win.jluxeInitAdminSection && win.jQuery) win.jluxeInitAdminSection(win.jQuery(form));
   var details = form.querySelector('details'); if (details) details.open = true;
   var enabled = form.querySelector('.jluxe-hb-enabled');
   if (enabled) { enabled.style.display = 'block'; form.prepend(enabled); }
   inspectorId = id; inspectorBase = T.copy(found.node); form.dataset.loaded = id; inspectorTab(inspectorTabToRestore); updateInspectorControls(); syncIconFieldPreviews(); updateContrastWarning();
   if (win.jQuery?.fn.sortable) win.jQuery(form).find('.jluxe-repeater-list').sortable({ handle: '.jluxe-repeater-handle', axis: 'y', update: function () {
    // Native manager renumbers on add/remove; sorting needs the same group-aware renumbering.
    var list = this, group = list.dataset.group;
    if (group) Array.from(list.children).forEach(function (item, index) {
     item.querySelectorAll('[name]').forEach(function (field) { field.name = field.name.replace(new RegExp('\\[' + group + '\\]\\[\\d+\\]'), '[' + group + '][' + index + ']'); });
     var idxBadge = item.querySelector('.jluxe-repeater-index'); if (idxBadge) idxBadge.textContent = String(index + 1);
    });
    onInput();
   } });
  } catch (error) {
   if (sequence !== inspectorRequest) return;
   form.textContent = '';
   var p = doc.createElement('p'); p.textContent = error.message; form.appendChild(p);
   var retry = button('تلاش مجدد', { 'data-jb-retry-inspect': id }); form.appendChild(retry);
   message(error.message, true);
  }
 }
 function select(id, openInspector, scrollPreview, keepInspectorTab) {
  flush(); insertPoint = null; selected = T.find(state, id) ? id : null;
  renderLayers(); inspect(selected, keepInspectorTab === true); sendSelection(scrollPreview === true);
  if (openInspector) tab('inspector');
 }
 function renderLayers() {
  var box = root.querySelector('[data-jb-layers]'), destination = root.querySelector('[data-jb-destination]'), searchField = root.querySelector('[data-jb-layers-search]'), collapseAll = root.querySelector('[data-jb-layers-collapse-all]');
  if (!box || !destination) return;
  box.replaceChildren(); var oldDestination = destination.value, query = String(searchField?.value || '').trim().toLocaleLowerCase(), containers = [];
  destination.replaceChildren(new win.Option(config.postId ? 'برگه' : 'صفحهٔ اصلی', ''));
  function matchesSubtree(node) {
   var own = (label(node) + ' ' + (types[node.type] || node.type)).toLocaleLowerCase().includes(query);
   if (!query || own) return true;
   return node.type === 'container' && (node.children || []).some(matchesSubtree);
  }
  function render(nodes, host) {
   nodes.forEach(function (node) {
    if (query && !matchesSubtree(node)) return;
    var row = doc.createElement('div'); row.className = 'jb-layer'; row.draggable = true; row.dataset.nodeId = node.id;
    var pick = button('', { 'data-jb-select': node.id, 'aria-current': String(node.id === selected) });
    var name = doc.createElement('span'); name.className = 'jb-layer-name'; name.textContent = (node.type === 'container' ? '▦ ' : '◦ ') + label(node);
    if (node.enabled === false || node.enabled === '0') name.append(doc.createTextNode(' — خاموش'));
    pick.appendChild(name); row.appendChild(pick);
    if (node.type === 'container') {
     containers.push(node.id);
     var collapsed = collapsedContainers.has(node.id);
     row.appendChild(button(collapsed ? '▸' : '▾', { 'data-jb-collapse': node.id, 'aria-expanded': String(!collapsed), 'aria-label': (collapsed ? 'باز کردن ' : 'جمع کردن ') + label(node) }));
     var current = T.find(state, selected);
     if (!current || !T.contains(current.node, node.id)) destination.appendChild(new win.Option(label(node), node.id));
    }
    row.appendChild(button(node.enabled === false || node.enabled === '0' ? '◌' : '◉', {'data-jb-toggle':node.id, 'aria-label':'تغییر نمایش ' + label(node), 'aria-pressed':String(!(node.enabled === false || node.enabled === '0'))})); host.appendChild(row);
    if (node.type === 'container') {
     var inner = doc.createElement('div'); inner.className = 'jb-layer-children'; inner.hidden = collapsedContainers.has(node.id) && !query; row.appendChild(inner); render(node.children || [], inner);
    }
   });
  }
  render(state.sections, box); destination.value = oldDestination;
  if (collapseAll) { var allCollapsed = containers.length > 0 && containers.every(function (id) { return collapsedContainers.has(id); }); collapseAll.textContent = allCollapsed ? 'باز کردن کانتینرها' : 'جمع کردن کانتینرها'; collapseAll.setAttribute('aria-expanded', String(!allCollapsed)); }
  var emptyState=root.querySelector('[data-jb-empty]'); if(emptyState)emptyState.hidden = state.sections.length > 0;
 }
 function editLayerLabel(nameElement) {
  var row = nameElement.closest('.jb-layer'), id = row?.dataset.nodeId, found = T.find(state, id);
  if (!found) return;
  var pick = nameElement.closest('button'); if (!pick) return;
  var input = doc.createElement('input'); input.type = 'text'; input.className = 'jb-layer-rename'; input.maxLength = 100; input.value = String(found.node.editor_label || ''); input.setAttribute('aria-label', 'نام نمایشی لایه');
  pick.hidden = true; pick.parentNode.insertBefore(input, pick); input.addEventListener('click', function (event) { event.stopPropagation(); }); input.addEventListener('dblclick', function (event) { event.stopPropagation(); }); input.focus(); input.select(); var finished = false;
  function finish(commit) {
   if (finished) return; finished = true;
   if (commit) { var value = input.value.trim().slice(0, 100); if (value !== String(found.node.editor_label || '')) { pendingLabel = 'تغییر نام لایه'; transaction(function () { var current = T.find(state, id); if (!current) throw new Error('لایه دیگر در دسترس نیست.'); if (value) current.node.editor_label = value; else delete current.node.editor_label; }); var renamed=T.find(state,id); if(renamed&&selected===id){var selectedTitle=root.querySelector('[data-jb-selected]');if(selectedTitle)selectedTitle.textContent=label(renamed.node);} if(renamed&&form.dataset.loaded===id){var labelField=form.querySelector('[name="homepage[sections][0][editor_label]"]');if(labelField)labelField.value=value;inspectorBase=T.copy(renamed.node);} } }
   renderLayers();
  }
  input.addEventListener('blur', function () { finish(true); });
  input.addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); input.blur(); } else if (event.key === 'Escape') { event.preventDefault(); finish(false); } });
 }

 var libraryIconPaths = {
  container:'M3 4h18v16H3z|M12 4v16', spacer:'M4 12h16|M8 8v8|M16 8v8', heading:'M5 5v14|M5 12h14|M19 5v14', text:'M5 6h14|M5 10h14|M5 14h10|M5 18h12', image:'M4 5h16v14H4z|M7 15l3-3 3 3 3-5 4 5|M9 9h.01', button:'M5 7h14v10H5z|M9 12h6', cta:'M4 12h10|M10 8l4 4-4 4|M16 7l4 5-4 5', html:'M8 7l-4 5 4 5|M16 7l4 5-4 5|M14 5l-4 14', hero:'M3 5h18v14H3z|M3 15l5-5 4 4 3-3 6 6', stories:'M5 4h14v16H5z|M8 8h8|M8 12h8|M8 16h5', banner:'M3 6h18v12H3z|M7 14l3-3 3 3 3-5 4 5', banner_two:'M3 5h8v14H3z|M13 5h8v14h-8z', banner_three:'M3 6h5v12H3z|M9.5 6h5v12h-5z|M16 6h5v12h-5z', banner_slider:'M4 5h16v14H4z|M9 12l4-3v6z|M2 12h2|M20 12h2', banner_collage:'M3 4h8v7H3z|M13 4h8v4h-8z|M13 10h8v10h-8z|M3 13h8v7H3z', brand_marquee:'M4 8h16v8H4z|M2 12h2|M20 12h2|M8 11h.01|M12 11h.01|M16 11h.01', brand_video_campaigns:'M4 6h16v12H4z|M10 9l5 3-5 3z|M7 3h10', product_grid:'M4 4h7v7H4z|M13 4h7v7h-7z|M4 13h7v7H4z|M13 13h7v7h-7z', tabbed_products:'M4 5h5v3H4z|M11 5h5v3h-5z|M4 11h16v9H4z|M7 14h4v4H7z', countdown_deal:'M12 3a9 9 0 1 0 9 9|M12 7v5l3 2|M17 3v4h4', category_grid:'M4 4h7v7H4z|M13 4h7v7h-7z|M4 13h7v7H4z|M13 13h7v7h-7z', category_showcase:'M3 5h18v14H3z|M3 15l5-5 4 4 3-3 6 6|M7 8h.01', brick_products:'M3 4h8v7H3z|M13 4h8v7h-8z|M3 13h5v7H3z|M10 13h11v7H10z', special_products:'M12 3l2.5 5 5.5.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.5-.8z', recommended_panels:'M4 5h7v6H4z|M13 5h7v6h-7z|M4 13h7v6H4z|M13 13h7v6h-7z|M8 8h.01|M17 8h.01', trust:'M12 3l8 3v5c0 5-3.4 8-8 10-4.6-2-8-5-8-10V6z|M8 12l3 3 5-6', blog:'M5 4h14v16H5z|M8 8h8|M8 12h8|M8 16h5', promo_card:'M3 5h18v14H3z|M3 15l5-5 4 4 3-3 6 6|M8 8h.01', icon_box:'M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z', shoppable_image:'M3 4h18v16H3z|M12 10v4|M10 12h4|M7 7h.01', divider:'M3 12h18|M8 9v6|M16 9v6', faq_accordion:'M4 5h16v5H4z|M4 14h16v5H4z|M8 7.5h8|M8 16.5h8', video_embed:'M3 5h18v14H3z|M10 8l6 4-6 4z', stats_counter:'M4 19V9|M10 19V5|M16 19v-7|M22 19H2', testimonials:'M4 5h16v12H8l-4 4z|M8 9h8|M8 13h5', promo_strip:'M3 8h18v8H3z|M6 11h12|M6 14h5', product_spotlight:'M4 4h16v16H4z|M4 14l5-5 4 4 3-3 4 4|M9 8h.01'
 };
 function libraryIcon(type) {
  var svg=doc.createElementNS('http://www.w3.org/2000/svg','svg'); svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true'); svg.setAttribute('focusable','false');
  (libraryIconPaths[type] || libraryIconPaths.text).split('|').forEach(function(pathData){var path=doc.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',pathData);svg.appendChild(path);});
  return svg;
 }
 function renderSavedTemplates(){var host=root.querySelector('[data-jb-saved-templates]');if(!host)return;host.replaceChildren();var saved=Array.isArray(config.savedBlocks)?config.savedBlocks:[];saved.forEach(function(item){if(!item||typeof item.id!=='string'||!item.node)return;var row=doc.createElement('div'),title=doc.createElement('span'),insert=button('درج',{'data-jb-template-insert':item.id}),remove=button('حذف',{'data-jb-template-delete':item.id});row.className='jb-saved-template';title.textContent=item.title||'الگوی من';row.append(title,insert,remove);host.appendChild(row);});if(!host.childElementCount){var empty=doc.createElement('p');empty.className='description';empty.textContent='هنوز الگویی ذخیره نکرده‌اید؛ هر المان را انتخاب کرده و «ذخیره در الگوهای من» را بزنید.';host.appendChild(empty);}}
 function renderLibrary(query) {
  var host = root.querySelector('[data-jb-library]'); host.replaceChildren();
  var normalizedQuery = String(query || '').toLowerCase();
  var groups = {'چیدمان': ['container','spacer','divider'], 'پایه': ['heading','text','image','button','cta','html','icon_box','shoppable_image'], 'رسانه و کمپین': ['hero','stories','banner','banner_two','banner_three','banner_slider','banner_collage','brand_marquee','brand_video_campaigns','promo_card','video_embed','promo_strip'], 'فروشگاه و اعتماد': ['product_grid','tabbed_products','countdown_deal','category_grid','category_showcase','brick_products','special_products','recommended_panels','trust','blog','faq_accordion','stats_counter','testimonials','product_spotlight']};
  var used = new Set();
  function group(title, keys) {
   keys = keys.filter(function (type) { return Object.hasOwn(types,type) && (!normalizedQuery || (types[type]+' '+type).toLowerCase().includes(normalizedQuery)); });
   if (!keys.length) return;
   var section = doc.createElement('details'); section.open = true;
   var summary = doc.createElement('summary'); summary.textContent = title + ' (' + keys.length.toLocaleString('fa-IR') + ')'; section.appendChild(summary);
   var grid = doc.createElement('div'); grid.className = 'jb-element-grid';
   keys.forEach(function (type) {
    used.add(type); var item = button(types[type], {'data-jb-add':type, draggable:'true'});
    var icon = doc.createElement('span'); icon.className = 'jb-element-icon'; icon.appendChild(libraryIcon(type)); item.prepend(icon); grid.appendChild(item);
   });
   section.appendChild(grid); host.appendChild(section);
  }
  Object.keys(groups).forEach(function (name) { group(name,groups[name]); });
  group('محتوا',Object.keys(types).filter(function (type) { return !used.has(type); }));
  if (!query && Object.hasOwn(types, 'container')) {
   var presets = doc.createElement('details'); presets.open = true;
   var title = doc.createElement('summary'); title.textContent = 'چیدمان‌های آماده'; presets.appendChild(title);
   var grid = doc.createElement('div'); grid.className = 'jb-element-grid';
   [['1','یک ستون'],['1,1','دو ستون مساوی'],['33.3,66.7','باریک + پهن'],['66.7,33.3','پهن + باریک'],['1,1,1','سه ستون مساوی'],['25,50,25','وسط پهن'],['1,1,1,1','چهار ستون'],['1,1,1,1,1,1','شش ستون']].forEach(function (preset) {
    grid.appendChild(button(preset[1], {'data-jb-add':'container','data-jb-preset':preset[0]}));
   });
   grid.querySelectorAll('button').forEach(function(item){item.draggable=true;});
   presets.appendChild(grid); host.prepend(presets);
  }
  if (!host.children.length) host.textContent = 'المانی با این عبارت پیدا نشد.';
 }
 function renderPresets() {
  var host = root.querySelector('[data-jb-presets]');
  if (!host) return;
  host.replaceChildren();
  var presets = config.presets || {};
  Object.keys(presets).forEach(function (key) {
   var p = presets[key];
   if (!p || !p.homepage) return;
   var card = doc.createElement('article'); card.className = 'jb-preset-card';
   var mini = doc.createElement('div'); mini.className = 'jb-preset-mini'; mini.setAttribute('aria-hidden', 'true');
   (p.preview || []).forEach(function (blk) {
    var row = doc.createElement('div');
    row.className = 'jb-preset-mini-block jb-preset-mini--' + (blk.kind || 'carousel') + (blk.accent ? ' is-accent' : '') + (blk.dark ? ' is-dark' : '');
    row.textContent = blk.label || '';
    mini.appendChild(row);
   });
   card.appendChild(mini);
   if (p.badge) { var badge = doc.createElement('span'); badge.className = 'jb-preset-badge'; badge.textContent = p.badge; card.appendChild(badge); }
   var title = doc.createElement('h3'); title.textContent = p.label || key; card.appendChild(title);
   if (p.audience) { var aud = doc.createElement('p'); aud.className = 'jb-preset-audience'; aud.textContent = p.audience; card.appendChild(aud); }
   if (p.description) { var desc = doc.createElement('p'); desc.className = 'description'; desc.textContent = p.description; card.appendChild(desc); }
   var applyBtn = button('بارگذاری این چیدمان در پیش‌نویس', { 'data-jb-apply-preset': key, 'class': 'jb-primary' });
   card.appendChild(applyBtn);
   host.appendChild(card);
  });
 }
 function add(type, preset, targetId, position) {
  pendingLabel = 'افزودن «' + (types[type] || type) + '»';
  if (!Object.hasOwn(types, type)) return;
  var node = { id: T.uid(), type: type, enabled: true };
  if (type === 'container') Object.assign(node, { children: [], columns: 2, mobile_columns: 1, gap: 20, max_width: 1320 });
  if (type === 'container' && preset) { var ratios = preset.split(','); node.columns = ratios.length; node.column_ratios = preset; }
  if (type === 'icon_box') Object.assign(node, { title: 'پشتیبانی همراه شما', description: 'پاسخ‌گوی پرسش‌های شما در تمام مراحل خرید.', icon: 'shield', icon_color: '#7E0820', icon_size: 40, icon_image_id: 0, frame: false, icon_frame_style: 'soft', icon_motion: 'none', layout: 'top' });
  if (type === 'divider') Object.assign(node, { title: '', style: 'gradient', width: 80, thickness: 2, color: '#94A3B8', icon: 'none' });
  if (type === 'heading') Object.assign(node, { title: 'تیتر تازه', tag: 'h2' });
  if (type === 'text') Object.assign(node, { title: 'متن تازه', content: 'متن خود را بنویسید.' });
  if (type === 'button') Object.assign(node, { title: 'مشاهده', url: '' });
  if (type === 'tabbed_products') Object.assign(node, { title: 'ویترین دسته‌بندی‌ها', layout: 'carousel', count: 8, tabs: [{ label: 'جدیدترین‌ها', category: 0, query: 'newest' }, { label: 'پرفروش‌ترین‌ها', category: 0, query: 'bestseller' }] });
  if (type === 'countdown_deal') Object.assign(node, { title: 'پیشنهاد ویژه لحظه‌ای', eyebrow: 'زمان محدود', source: 'sale_strip', count: 4, tone: 'brand' });
  if (type === 'promo_card') Object.assign(node, { title: 'یک انتخاب خاص برای خانهٔ شما', description: 'کالکشن تازه را کشف کنید و برای هر گوشه از خانه الهام بگیرید.', badge: 'تازه رسیده', button: 'مشاهدهٔ مجموعه', url: '', aspect: '16/9', radius: 24, overlay_color: '#000000', overlay_opacity: 35, zoom: true, overlay_gradient: true });
  if (type === 'faq_accordion') Object.assign(node, { title: 'پرسش‌های متداول', style: 'card', first_open: true, schema: false, items: [{question:'چطور سفارش خود را پیگیری کنم؟',answer:'پس از ثبت سفارش، وضعیت آن از حساب کاربری قابل پیگیری است.'},{question:'هزینه و زمان ارسال چقدر است؟',answer:'هزینه و زمان ارسال در مرحلهٔ تسویه‌حساب نمایش داده می‌شود.'}] });
  if (type === 'video_embed') Object.assign(node, { provider: 'aparat', video_url: '', ratio: '16/9', description: 'با محصولات و خدمات ما بیشتر آشنا شوید.' });
  if (type === 'stats_counter') Object.assign(node, { title: 'اعتماد هزاران خانواده', style: 'card', columns: 3, items: [{value:'۱۲٬۰۰۰',suffix:'+',label:'سفارش موفق',icon:'check'},{value:'۹۸٪',suffix:'',label:'رضایت مشتریان',icon:'heart'},{value:'۲۴',suffix:'ساعت',label:'پشتیبانی',icon:'clock'}] });
  if (type === 'testimonials') Object.assign(node, { title: 'مشتریان ما چه می‌گویند؟', layout: 'grid', items: [{name:'سارا محمدی',role:'خریدار تأییدشده',text:'تجربهٔ خرید خیلی خوبی داشتم؛ بسته‌بندی و کیفیت محصول عالی بود.',stars:5}] });
  if (type === 'promo_strip') Object.assign(node, { title: 'هدیه‌ای برای خرید بعدی شما', description: 'با وارد کردن این کد در سبد خرید تخفیف بگیرید.', coupon: 'WELCOME10', button: 'خرید کنید', url: '/shop/', icon: 'spark', background_color: '#7E0820', background_end_color: '#B6533C', accent_color: '#FFFFFF' });
  if (type === 'shoppable_image') Object.assign(node, { title: 'چیدمان پیشنهادی', subtitle: 'روی هر نقطه کلیک کنید تا محصول را ببینید', image_id: 0, aspect: '16/9', radius: 24, pins: [] });
  if (type === 'product_spotlight') Object.assign(node, { badge: 'انتخاب محبوب', description: 'محصول منتخب این هفته؛ جزئیات و قیمت به‌روز از فروشگاه خوانده می‌شود.', layout: 'split', product_id: 0 });
  if (transaction(function () { if (targetId !== undefined) T.insertAt(state,node,targetId,position); else if (insertPoint) T.insertAt(state,node,insertPoint.id,insertPoint.position); else T.insert(state,node,selected); })) { insertPoint=null; select(node.id,true); }
 }
 function schedulePreview(delay) { win.clearTimeout(previewTimer); previewTimer = win.setTimeout(refreshPreview, Number.isFinite(delay) ? delay : 650); }
 async function refreshPreview() {
  win.clearTimeout(previewTimer); readInspector();
  var request = ++previewRequest;
  if (previewAbort) previewAbort.abort(); previewAbort = new win.AbortController();
  if(previewStatus)previewStatus.textContent = 'در حال آماده‌سازی پیش‌نمایش…';
  try {
   var result = await api('preview', T.copy(state), {}, previewAbort.signal);
   if (request !== previewRequest) return;
   var url = new win.URL(result.url);
   if (url.origin !== config.previewOrigin || !/^https?:$/.test(url.protocol)) throw new Error('مبدأ پیش‌نمایش با سایت مطابقت ندارد.');
   pendingScrollY = stage.scrollTop;
   var frameLoading=root.querySelector('[data-jb-frame-loading]'); if(frameLoading)frameLoading.hidden = false; frame.style.opacity = '.45';
   frame.src = url.href; updateScale();
   root.querySelectorAll('[data-jb-open]').forEach(function (open) { open.href = url.href; open.hidden = false; });
   win.clearTimeout(previewTimeout);
   previewTimeout = win.setTimeout(function () { var loadingNode=root.querySelector('[data-jb-frame-loading]'); if(loadingNode)loadingNode.hidden = true; frame.style.opacity = '1'; if(previewStatus)previewStatus.textContent = 'پیش‌نمایش آماده نشد. CSP، X-Frame-Options یا نشست ورود را بررسی کنید؛ تنظیمات و خروجی پشتیبان همچنان در دسترس‌اند.'; }, 15000);
  } catch (error) { if (error.name !== 'AbortError' && request === previewRequest && previewStatus) previewStatus.textContent = error.message; }
 }
 async function save(publish) {
  if (busy) return; flush();
  if (publish) {
   var labels={homepage:config.postId?'برگهٔ «'+(config.pageTitle||'بدون عنوان')+'»':'صفحهٔ اصلی',announcement_bar:'نوار اعلان (سراسری)',header:'هدر (سراسری)',header_nav:'ناوبری هدر (سراسری)',footer:'فوتر (سراسری)'};
   var changedAreas=[]; if(!equal(state,config.liveHomepage||{}))changedAreas.push(labels.homepage);
   if(!config.postId)changedChromeSections().forEach(function(key){changedAreas.push(labels[key]);});
   if (!changedAreas.length) changedAreas.push('هیچ بخشی (مقادیر با نسخهٔ زنده یکسان‌اند)');
   if (!win.confirm(config.postId?'انتشار تغییرها روی «'+(config.pageTitle||'این برگه')+'» انجام می‌شود؛ صفحهٔ اصلی و ساختار کلی سایت دست‌نخورده می‌مانند. ادامه می‌دهید؟':'بخش‌های در حال انتشار:\n• '+changedAreas.join('\n• ')+'\n\nبخش‌های Chrome به‌صورت سراسری روی همهٔ صفحات سایت اثر می‌گذارند. ادامه می‌دهید؟')) return;
  }
  busy = true; var ticket = generation, submitted = T.copy(state);
  root.querySelectorAll('[data-jb-action=save],[data-jb-action=publish]').forEach(function (el) { el.disabled = true; });
  message('در حال ' + (publish ? 'انتشار' : 'ذخیرهٔ پیش‌نویس') + '…');
  try {
   T.validate(submitted, types);
   var result = await api(publish ? 'publish' : 'save', submitted, { revision: revision, chrome_changed: JSON.stringify(changedChromeSections()) });
   revision = result.revision;
   if (publish) { config.liveHomepage = T.copy(result.homepage); config.liveChrome = T.copy(result.chrome || chromeState); }
   if (ticket === generation) { state = result.homepage; chromeState = result.chrome || chromeState; saved = serialize(); record(); renderLayers(); if(!config.postId)renderChromeInspector(); inspect(selected,true); }
   else saved = JSON.stringify({homepage:result.homepage,chrome:result.chrome || chromeState});
   message((publish ? (config.postId?'برگه منتشر شد؛ صفحهٔ اصلی و ساختار کلی سایت تغییری نکردند.':'صفحهٔ اصلی و بخش‌های سراسریِ تغییرکرده منتشر شدند.') : (config.postId?'پیش‌نویس برگه ذخیره شد؛ صفحهٔ اصلی و ساختار کلی سایت تغییری نکردند.':'پیش‌نویس صفحه و Chrome ذخیره شد؛ سایت تغییر نکرد.')) + (ticket !== generation ? ' تغییرهای جدیدتر هنوز ذخیره نشده‌اند.' : ''));
  } catch (error) { message(error.message, true); }
  finally { busy = false; root.querySelectorAll('[data-jb-action=save],[data-jb-action=publish]').forEach(function (el) { el.disabled = false; }); }
 }
 function undo(direction) {
  flush(); var next = cursor + direction;
  if (next < 0 || next >= history.length) return;
  cursor = next; var snapshot = JSON.parse(history[cursor]); state = snapshot.homepage || snapshot; chromeState = snapshot.chrome || chromeState; generation++; if(!config.postId)renderChromeInspector();
  if (!T.find(state, selected)) selected = null;
  record(); renderLayers(); inspect(selected); sendSelection(); updateStatus(); schedulePreview();
 }
 function exportFile() {
  flush(); var blob = new win.Blob([JSON.stringify({homepage:state,chrome:chromeState}, null, 2)], { type: 'application/json' });
  var url = win.URL.createObjectURL(blob), a = doc.createElement('a'); a.href = url; a.download = 'site-layout.json'; a.click(); win.setTimeout(function () { win.URL.revokeObjectURL(url); }, 1000);
 }
 function contrastColor(value){
  if(typeof value!=='string')return null;var hex=value.trim().match(/^#([a-f0-9]{6})$/i),rgba=value.trim().match(/^rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(0(?:\.\d+)?|1(?:\.0+)?)\s*\)$/i),channels;
  if(hex)channels=[parseInt(hex[1].slice(0,2),16),parseInt(hex[1].slice(2,4),16),parseInt(hex[1].slice(4,6),16)];else if(rgba){var alpha=Math.max(0,Math.min(1,Number(rgba[4])));channels=rgba.slice(1,4).map(function(channel){return Math.max(0,Math.min(255,Number(channel)))*alpha+255*(1-alpha);});}else return null;
  return channels.map(function(channel){var v=channel/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);});
 }
 function contrastRatio(foreground,background){var fg=contrastColor(foreground),bg=contrastColor(background);if(!fg||!bg)return null;var a=fg[0]*.2126+fg[1]*.7152+fg[2]*.0722,b=bg[0]*.2126+bg[1]*.7152+bg[2]*.0722;return(Math.max(a,b)+.05)/(Math.min(a,b)+.05);}
 function updateContrastWarning(){var box=form.querySelector('[data-jb-contrast-warning]');if(!box)return;var value=function(key){return form.querySelector('[name$="['+key+']"]')?.value||'';},backgroundType=value('background_type'),background='gradient'===backgroundType?value('gradient_start'):value('background'),bodyForeground=value('text_color')||value('body_color'),headingForeground=value('heading_color')||bodyForeground,bodyRatio=contrastRatio(bodyForeground,background),headingRatio=contrastRatio(headingForeground,background),checks=[];if(bodyRatio!==null)checks.push({ratio:bodyRatio,minimum:4.5,label:'متن'});if(headingRatio!==null)checks.push({ratio:headingRatio,minimum:3,label:'تیتر'});var failed=checks.filter(function(item){return item.ratio<item.minimum;});box.dataset.level=checks.length?(failed.length?'warning':'pass'):'unknown';if(!checks.length){box.textContent='برای بررسی WCAG AA، رنگ متن و پس‌زمینهٔ یک‌دست را مشخص کنید؛ هدف متن ۴٫۵:۱ و تیتر ۳:۱ است.';return;}box.textContent=(failed.length?'هشدار کنتراست: ':'کنتراست مناسب WCAG AA: ')+checks.map(function(item){return item.label+' '+item.ratio.toFixed(2)+':1 (هدف '+item.minimum+':1)';}).join('، ');}
 function onInput(event) {
  var target = event?.target;
  var contrastField=!!target?.matches?.('[data-jb-color],[data-jb-color-alpha],[data-jb-color-value],[name$=\"[text_color]\"],[name$=\"[body_color]\"],[name$=\"[heading_color]\"],[name$=\"[background]\"],[name$=\"[gradient_start]\"],[name$=\"[background_type]\"]');
  var replayAnimationField=/\[design\]\[(?:animation|animation_duration|animation_delay)\]$/.test(target?.name||'');
  if (target?.matches?.('[data-jb-color],[data-jb-color-alpha]')) {
   var colorGroup = target.closest('.jvb-color-field'), colorPicker = colorGroup?.querySelector('[data-jb-color]'), opacity = colorGroup?.querySelector('[data-jb-color-alpha]'), valueField = colorGroup?.querySelector('[data-jb-color-value]');
   if (target.matches('[data-jb-color]') && opacity && Number(opacity.value) <= 0) { opacity.value = '100'; var alphaOutput = colorGroup?.querySelector('output'); if (alphaOutput) alphaOutput.textContent = '100%'; }
   if (colorPicker && opacity && valueField) { var rgb = colorPicker.value.match(/[a-f0-9]{2}/ig).map(function (pair) { return parseInt(pair,16); }), alpha = Number(opacity.value)/100; valueField.value = alpha >= 1 ? colorPicker.value : alpha <= 0 ? 'rgba(' + rgb.join(',') + ',0)' : 'rgba(' + rgb.join(',') + ',' + alpha.toFixed(2).replace(/0+$/,'').replace(/\.$/,'') + ')'; }
  }
  if (/\[design\]\[shape_divider_(?:top|bottom)\]$/.test(target?.name||'') && target.value !== 'none') {
   var dividerColorValue=form.querySelector('[name$="[shape_divider_color]"]'),rawDividerColor=dividerColorValue?.value?.trim()||'';
   if(!rawDividerColor||/^(?:transparent|rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0(?:\.0+)?\s*\))$/i.test(rawDividerColor)){
    var gentleDividerColor='#94A3B8';if(dividerColorValue)dividerColorValue.value=gentleDividerColor;
    var dividerColorGroup=dividerColorValue?.closest('.jvb-color-field');var dividerPicker=dividerColorGroup?.querySelector('[data-jb-color]'),dividerAlpha=dividerColorGroup?.querySelector('[data-jb-color-alpha]');
    if(dividerPicker)dividerPicker.value=gentleDividerColor;if(dividerAlpha)dividerAlpha.value='100';var dividerAlphaOutput=dividerColorGroup?.querySelector('output');if(dividerAlphaOutput)dividerAlphaOutput.textContent='100%';
   }
  }
  if(contrastField)updateContrastWarning();
  if (target?.matches?.('[data-jb-spacing-value]')) { var spacingSet=target.closest('[data-jb-spacing-link]'),spacingPanel=target.closest('[data-jb-spacing-panel]'); if(spacingSet && spacingSet.dataset.linked !== 'false') (spacingPanel||spacingSet).querySelectorAll('[data-jb-spacing-value]').forEach(function(input){if(input!==target)input.value=target.value;});var spacingOverride=form.querySelector('[name$="[spacing_override]"]');if(spacingOverride)spacingOverride.checked=true; }
  if (target?.matches?.('[name$="[border_style]"]')) {
   var previousBorderStyle = target.dataset.jbPreviousBorderStyle || 'none';
   if (previousBorderStyle === 'none' && ['solid','dashed','dotted'].includes(target.value)) {
    var borderWidthField = form.querySelector('[name$="[border_width]"]'), borderColorField = form.querySelector('[name$="[border_color]"]');
    if (borderWidthField && Number(borderWidthField.value) === 0) {borderWidthField.value='1';var widthOutput=borderWidthField.closest('label,fieldset')?.querySelector('output');if(widthOutput)widthOutput.textContent='1px';}
    if (borderColorField && !borderColorField.value) {
     borderColorField.value = '#d1d5db';
     var borderColorGroup = borderColorField.closest('.jvb-color-field'), borderColorPicker = borderColorGroup?.querySelector('[data-jb-color]'), borderColorAlpha = borderColorGroup?.querySelector('[data-jb-color-alpha]');
     if (borderColorPicker) borderColorPicker.value = '#d1d5db';
     if (borderColorAlpha) {borderColorAlpha.value='100';var borderAlphaOutput=borderColorAlpha.closest('label,fieldset')?.querySelector('output');if(borderAlphaOutput)borderAlphaOutput.textContent='100%';}
    }
   }
   target.dataset.jbPreviousBorderStyle = target.value;
  }
  if (target?.matches?.('[data-jb-range]')) {
   var cornerSet = event.target.closest('[data-jb-corners]');
   if (cornerSet && cornerSet.dataset.linked !== 'false') cornerSet.querySelectorAll('[data-jb-range]').forEach(function (input) {
    if (input !== event.target) input.value = event.target.value;
    var output = input.closest('label,fieldset')?.querySelector('output');
    if (output) output.textContent = input.value + (input.dataset.jbUnit || 'px');
   });
  }
  var fastControl=!!target?.matches?.('[data-jb-color],[data-jb-color-alpha],[data-jb-color-value],[data-jb-range],input[type="color"],input[type="number"],[data-jluxe-bvc-bg-value]');
  if(target?.matches?.('[data-jb-range],[data-jb-color-alpha]')){var ownOutput=target.closest('label,fieldset')?.querySelector('output');if(ownOutput)ownOutput.textContent=target.value+(target.dataset.jbUnit||(target.hasAttribute('data-jb-color-alpha')?'%':''));}
  pendingLabel = 'ویرایش تنظیمات المان';
  inspectorDirty = true;
  var textInput = !!target?.matches?.('input[type="text"],input[type="url"],input[type="search"],textarea');
  if (!textInput && !fastControl) updateInspectorControls();
  win.clearTimeout(inspectorReadTimer); win.clearTimeout(inspectorHistoryTimer);
  if (textInput) {
   win.clearTimeout(previewTimer);
   inspectorReadTimer = win.setTimeout(function () {
    if (readInspector() && inspectorPreviewMode === 'reload') schedulePreview(1200);
   },180);
   inspectorHistoryTimer = win.setTimeout(function () {
    if (inspectorDirty) { if (readInspector() && inspectorPreviewMode === 'reload') schedulePreview(1200); }
    updateInspectorControls(); updateContrastWarning(); record(); updateStatus(); renderLayers();
   },500);
   return;
  }
  if(fastControl){
   var fastChanged=applyFastInspectorField(target);
   if(!fastChanged){if(inspectorPaintFrame)win.cancelAnimationFrame(inspectorPaintFrame);inspectorPaintFrame=win.requestAnimationFrame(function(){inspectorPaintFrame=0;var changed=readInspector();if(changed&&replayAnimationField)replaySelectedAnimation();if(changed&&inspectorPreviewMode==='reload')schedulePreview();});}
   else if(!inspectorPaintFrame){inspectorPaintFrame=win.requestAnimationFrame(function(){inspectorPaintFrame=0;var found=T.find(state,inspectorId);if(!found)return;if(pendingFastReload){pendingFastReload=false;schedulePreview();}else sendPatch(found.node);if(replayAnimationField)replaySelectedAnimation();updateStatus();});}
   win.clearTimeout(inspectorHistoryTimer);inspectorHistoryTimer=win.setTimeout(function(){updateContrastWarning();record();updateStatus();},500);return;
  }
  var inspectorChanged=readInspector();
  if (inspectorChanged) { updateStatus(); renderLayers(); if(replayAnimationField)replaySelectedAnimation(); if (inspectorPreviewMode === 'reload') schedulePreview(); }
  inspectorHistoryTimer = win.setTimeout(function () { updateContrastWarning(); record(); renderLayers(); updateStatus(); },300);
 }
 function formatRichText(command, textarea) {
  var start=textarea.selectionStart,end=textarea.selectionEnd,selectedText=textarea.value.slice(start,end)||'متن',before=textarea.value.slice(0,start),after=textarea.value.slice(end),open='',close='';
  if(command==='bold'){open='<strong>';close='</strong>';}
  else if(command==='italic'){open='<em>';close='</em>';}
  else if(command==='link'){var href=win.prompt('نشانی پیوند را وارد کنید:','https://');if(!href)return;href=href.trim();if(!/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(href))href='https://'+href;if(!/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(href))return;open='<a href="'+href.replace(/[&"<>]/g,function(ch){return {'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[ch];})+'">';close='</a>';}
  else if(command==='list'){open='<ul>\n<li>';close='</li>\n</ul>';}
  textarea.value=before+open+selectedText+close+after;textarea.focus();textarea.setSelectionRange(start+open.length,start+open.length+selectedText.length);textarea.dispatchEvent(new win.Event('input',{bubbles:true}));
 }
 var iconDialog=null,iconTarget=null,iconSearch='',iconCategory='all';
 function styleIconSvg(svg,icon){if(icon?.render==='line'){svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.65');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');}else svg.setAttribute('fill','currentColor');}
 function syncIconFieldPreviews(scope){(scope||form).querySelectorAll('[data-jb-icon-value]').forEach(function(hidden){var wrap=hidden.closest('.jvb-icon-picker-field'),preview=wrap?.querySelector('[data-jb-icon-preview]'),caption=wrap?.querySelector('[data-jb-icon-label]'),fallback=wrap?.querySelector('[data-jb-icon-fallback]'),icon=config.icons?.[hidden.value];if(fallback)fallback.value=hidden.value;if(preview){preview.replaceChildren();if(icon){var svg=doc.createElementNS('http://www.w3.org/2000/svg','svg'),path=doc.createElementNS('http://www.w3.org/2000/svg','path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');styleIconSvg(svg,icon);path.setAttribute('d',icon.d);svg.appendChild(path);preview.appendChild(svg);}}if(caption)caption.textContent=icon?(icon.label+' · '+icon.key):(hidden.value==='none'?'بدون آیکون':'انتخاب نشده');});}
 function ensureIconDialog(){
  if(iconDialog)return iconDialog;iconDialog=doc.createElement('section');iconDialog.className='jb-icon-dialog';iconDialog.hidden=true;iconDialog.setAttribute('role','dialog');iconDialog.setAttribute('aria-modal','true');iconDialog.setAttribute('aria-label','انتخاب آیکون');
  var heading=doc.createElement('h2');heading.textContent='انتخاب آیکون';iconDialog.appendChild(heading);
  var search=doc.createElement('input');search.type='search';search.placeholder='جست‌وجوی آیکون';search.setAttribute('aria-label','جست‌وجوی آیکون');search.dataset.jbIconSearch='';iconDialog.appendChild(search);
  var category=doc.createElement('select');category.setAttribute('aria-label','دسته‌بندی آیکون');category.dataset.jbIconCategory='';[['all','همهٔ دسته‌ها']].concat(Array.from(new Set(Object.values(config.icons||{}).map(function(item){return item.category;}))).map(function(name){return[name,name];})).forEach(function(pair){var option=doc.createElement('option');option.value=pair[0];option.textContent=pair[1];category.appendChild(option);});iconDialog.appendChild(category);
  var grid=doc.createElement('div');grid.className='jb-icon-grid';grid.setAttribute('role','listbox');grid.setAttribute('aria-label','آیکون‌ها');iconDialog.appendChild(grid);
  var close=button('بستن',{'data-jb-icon-close':'','aria-label':'بستن انتخاب آیکون'});iconDialog.appendChild(close);root.appendChild(iconDialog);
  search.addEventListener('input',function(){iconSearch=search.value.trim().toLocaleLowerCase();renderIconGrid();});category.addEventListener('change',function(){iconCategory=category.value;renderIconGrid();});
  iconDialog.addEventListener('keydown',function(event){if(event.key==='Escape'){event.preventDefault();closeIconDialog();return;}if(event.key==='Tab'){var focusable=Array.from(iconDialog.querySelectorAll('input,select,button:not([disabled])'));if(focusable.length){var first=focusable[0],last=focusable[focusable.length-1];if(event.shiftKey&&doc.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&doc.activeElement===last){event.preventDefault();first.focus();}}return;}if(['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(event.key)){var items=Array.from(grid.querySelectorAll('button')),at=items.indexOf(doc.activeElement);if(at>=0){event.preventDefault();items[(at+(event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:1)+items.length)%items.length]?.focus();}}});return iconDialog;
 }
 function renderIconGrid(){if(!iconDialog)return;var grid=iconDialog.querySelector('.jb-icon-grid');grid.replaceChildren();var list=Object.values(config.icons||{}).filter(function(icon){return(iconCategory==='all'||icon.category===iconCategory)&&(!iconSearch||(icon.label+' '+icon.key+' '+icon.category).toLocaleLowerCase().includes(iconSearch));});if(iconTarget?.dataset.allowNone==='1'){var none=button('بدون آیکون',{'data-jb-icon-choice':'none','role':'option','aria-label':'بدون آیکون'});grid.appendChild(none);}list.forEach(function(icon){var item=button('',{'data-jb-icon-choice':icon.key,'role':'option','aria-label':icon.label+' ('+icon.key+')'});var svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');styleIconSvg(svg,icon);var path=doc.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',icon.d);svg.appendChild(path);item.appendChild(svg);var label=doc.createElement('span');label.textContent=icon.label;item.appendChild(label);grid.appendChild(item);});if(!list.length&&iconTarget?.dataset.allowNone!=='1'){var empty=doc.createElement('p');empty.textContent='آیکونی پیدا نشد.';grid.appendChild(empty);}}
 win.jluxeBuilder2SyncIconFieldPreviews=syncIconFieldPreviews;
 function openIconDialog(trigger){iconTarget=trigger.closest('.jvb-icon-picker-field');if(!iconTarget)return;var dialog=ensureIconDialog(),search=dialog.querySelector('[data-jb-icon-search]'),category=dialog.querySelector('[data-jb-icon-category]');iconSearch='';iconCategory='all';search.value='';category.value='all';renderIconGrid();dialog.hidden=false;search.focus();}
 function closeIconDialog(){if(!iconDialog)return;iconDialog.hidden=true;iconTarget?.querySelector('[data-jb-icon-picker]')?.focus();iconTarget=null;}
 root.addEventListener('click', function (event) {
  var el = event.target.closest('button'); if (!el) return;
  if(el.dataset.jbTemplateInsert){var template=(config.savedBlocks||[]).find(function(item){return item.id===el.dataset.jbTemplateInsert;});if(!template?.node)return;var clone=T.copy(template.node);(function rekey(node){if(!node||typeof node!=='object')return;if(Array.isArray(node)){node.forEach(rekey);return;}node.id=T.uid();if(Array.isArray(node.children))node.children.forEach(rekey);})(clone);if(transaction(function(){if(insertPoint)T.insertAt(state,clone,insertPoint.id,insertPoint.position);else T.insert(state,clone,selected);})) {insertPoint=null;select(clone.id,true);}return;}
  if(el.dataset.jbTemplateDelete){if(!win.confirm('این الگو حذف شود؟'))return;api('delete-template',T.copy(state),{template_id:el.dataset.jbTemplateDelete}).then(function(result){config.savedBlocks=result.templates||[];renderSavedTemplates();}).catch(function(error){message(error.message,true);});return;}
  if(el.dataset.jbAction==='save-template'){flush();var found=T.find(state,selected),title=win.prompt('نام الگوی ذخیره‌شده را وارد کنید:','الگوی من');if(!found||!title||!title.trim())return;api('save-template',{sections:[T.copy(found.node)]},{title:title.trim()}).then(function(result){config.savedBlocks=result.templates||[];renderSavedTemplates();message('الگو ذخیره شد.');}).catch(function(error){message(error.message,true);});return;}

  if(el.hasAttribute('data-jb-icon-picker')){openIconDialog(el);return;}
  if(el.hasAttribute('data-jb-icon-close')){closeIconDialog();return;}
  if(el.dataset.jbIconChoice&&iconTarget){var choice=el.dataset.jbIconChoice,icon=config.icons?.[choice];if(choice!=='none'&&!icon)return;var hidden=iconTarget.querySelector('[data-jb-icon-value]'),fallback=iconTarget.querySelector('[data-jb-icon-fallback]'),preview=iconTarget.querySelector('[data-jb-icon-preview]'),caption=iconTarget.querySelector('[data-jb-icon-label]');if(fallback){fallback.value=choice;fallback.disabled=true;}if(hidden){hidden.disabled=false;hidden.value=choice;hidden.dispatchEvent(new win.Event('input',{bubbles:true}));hidden.dispatchEvent(new win.Event('change',{bubbles:true}));}if(preview){preview.replaceChildren();if(icon){var selectedSvg=doc.createElementNS('http://www.w3.org/2000/svg','svg'),selectedPath=doc.createElementNS('http://www.w3.org/2000/svg','path');selectedSvg.setAttribute('viewBox','0 0 24 24');selectedSvg.setAttribute('aria-hidden','true');styleIconSvg(selectedSvg,icon);selectedPath.setAttribute('d',icon.d);selectedSvg.appendChild(selectedPath);preview.appendChild(selectedSvg);}}if(caption)caption.textContent=icon?(icon.label+' · '+icon.key):'بدون آیکون';closeIconDialog();return;}

  if (el.hasAttribute('data-jb-replay-animation')) { flush(); replaySelectedAnimation(); return; }
  if (el.dataset.jbChromeSelect) { selectChrome(el.dataset.jbChromeSelect); return; }
  if(el.dataset.jbDesignPreset){
   if(!T.find(state,selected))return;var uniformSides=function(value){return{top:value,right:value,bottom:value,left:value};},roundCorners=function(value){return{top_left:value,top_right:value,bottom_right:value,bottom_left:value};},makeDesign=function(options){var padding=options.padding||24,mobile=options.mobile||16,text=options.text;return{surface_tone:options.tone,background_type:options.type,background:options.background,gradient_start:options.start,gradient_end:options.end,gradient_angle:options.angle||135,text_color:text,body_color:text,heading_color:options.heading,padding_desktop:uniformSides(padding),padding_tablet:uniformSides(Math.max(16,padding-4)),padding_mobile:uniformSides(mobile),radius_sides:roundCorners(options.radius),};};
   var presets={'soft-minimal':{design:makeDesign({tone:'soft',type:'solid',background:'#f8fafc',start:'',end:'',text:'#1f2937',heading:'#0f172a',padding:24,mobile:16,radius:18}),shadow:'small'},'warm-editorial':{design:makeDesign({tone:'tinted',type:'gradient',background:'',start:'#fff7ed',end:'#ffedd5',angle:135,text:'#431407',heading:'#7c2d12',padding:28,mobile:18,radius:22}),shadow:'medium'},'midnight-glass':{design:makeDesign({tone:'glass',type:'solid',background:'rgba(15,23,42,0.78)',start:'',end:'',text:'#f8fafc',heading:'#ffffff',padding:28,mobile:18,radius:24}),shadow:'large'},'brand-card':{design:makeDesign({tone:'card',type:'solid',background:'#ffffff',start:'',end:'',text:'#334155',heading:'#7e0820',padding:24,mobile:16,radius:20}),shadow:'medium'},'soft-gradient':{design:makeDesign({tone:'tinted',type:'gradient',background:'',start:'#fdf2f8',end:'#eff6ff',angle:120,text:'#1f2937',heading:'#831843',padding:24,mobile:16,radius:24}),shadow:'small'}}[el.dataset.jbDesignPreset];if(!presets)return;flush();pendingLabel='اعمال پیش‌تنظیم استایل';var selectedBefore=T.find(state,selected),previewHost=previewNodeFor(selected),requiresReload=!!selectedBefore&&selectedBefore.node.design_enabled===false||!!previewHost&&!previewHost.querySelector('.jluxe-designed-section');if(transaction(function(){var current=T.find(state,selected);if(!current)throw new Error('المان دیگر در دسترس نیست.');current.node.design=Object.assign({},current.node.design||{},presets.design);current.node.section_shadow=presets.shadow;current.node.design_enabled=true;},requiresReload?'reload':'patch'))inspect(selected,true);return;
  }

  if (el.dataset.jbChromeClear) {
   var clearPath=JSON.parse(el.dataset.jbChromeClear),clearFields=Array.from(chromeForm.querySelectorAll('[data-jb-chrome-path]')).filter(function(field){return equal(JSON.parse(field.dataset.jbChromePath),clearPath);}),clearField=clearFields.find(function(field){return field.type==='text';}),clearPicker=clearFields.find(function(field){return field.type==='color';});
   if(clearPicker)clearPicker.value='#ffffff';
   if(clearField){clearField.value='';clearField.dispatchEvent(new win.Event('input',{bubbles:true}));}
   return;
  }
  if (el.dataset.jbChromeArray) { var arrayPath=JSON.parse(el.dataset.jbChromeArray),arrayValue=pathValue(chromeState,arrayPath),arrayIndex=Number(el.dataset.index),arrayAction=el.dataset.action;if(!Array.isArray(arrayValue))return;if(arrayAction==='add'){var newArrayItem=defaultChromeArrayItem(arrayPath,arrayValue);if(arrayPath.join('.')==='header_nav.items'&&newArrayItem&&typeof newArrayItem==='object')newArrayItem.id=uniqueChromeMenuId(arrayValue);arrayValue.push(newArrayItem);}else if(arrayAction==='2'){arrayValue.splice(arrayIndex,1);}else if(arrayAction==='0'&&arrayIndex>0){arrayValue.splice(arrayIndex-1,0,arrayValue.splice(arrayIndex,1)[0]);}else if(arrayAction==='1'&&arrayIndex<arrayValue.length-1){arrayValue.splice(arrayIndex+1,0,arrayValue.splice(arrayIndex,1)[0]);}generation++;pendingLabel='ویرایش فهرست '+selectedChrome;record();renderChromeInspector();updateStatus();schedulePreview();return;}
  if(el.dataset.jbRichtextCommand){var editor=el.closest('.jvb-richtext-field')?.querySelector('[data-jb-richtext]');if(editor)formatRichText(el.dataset.jbRichtextCommand,editor);return;}
  if (el.dataset.jbHistoryIndex !== undefined) {
   flush(); var target = Number(el.dataset.jbHistoryIndex);
   if (Number.isInteger(target) && target >= 0 && target < history.length) undo(target - cursor);
   return;
  }
  if (el.dataset.jbToggleSidebar !== undefined) { var collapsed = root.dataset.sidebarCollapsed !== 'true'; root.dataset.sidebarCollapsed = String(collapsed); el.setAttribute('aria-expanded',String(!collapsed)); el.setAttribute('aria-label',collapsed?'باز کردن پنل کناری':'جمع کردن پنل کناری'); var sidebarLabel=el.querySelector('span'); if(sidebarLabel)sidebarLabel.textContent = collapsed ? '‹' : '›'; updateScale(); return; }
  if (el.dataset.jbInspectorTab) { inspectorTab(el.dataset.jbInspectorTab); return; }
  if (el.dataset.jbStyleAction) {
   flush(); var current = T.find(state, selected); if (!current) return;
   if (el.dataset.jbStyleAction === 'copy') { copiedStyle = copyVisualStyle(current.node); updateInspectorControls(); message('استایل کپی شد.'); return; }
   if (el.dataset.jbStyleAction === 'paste' && copiedStyle) { pendingLabel = 'چسباندن استایل'; if (transaction(function () { pasteVisualStyle(T.find(state, selected).node, copiedStyle); })) select(selected, true, false, true); return; }
  }
  if (el.hasAttribute('data-jb-reset-design')) {
   flush(); if (!T.find(state, selected)) return;
   if (win.confirm('تمام استایل‌های این المان به حالت پیش‌فرض بازگردند؟')) {
    pendingLabel = 'بازنشانی استایل المان';
    if (transaction(function () { var node = T.find(state, selected).node; node.design = {}; node.design_enabled = false; node.section_shadow = 'default'; ['font_size','font_size_mobile','font_weight','line_height','title_color','subtitle_color','decoration','button_style','button_size','button_background','button_color','button_radius','button_align','button_icon','text_color','max_width','text_align','min_height','horizontal_align'].forEach(function (key) { delete node[key]; }); })) select(selected, true, false, true);
   }
   return;
  }
  if (el.hasAttribute('data-jb-background-clear')) {
   var clearedId=form.querySelector('[data-jb-background-id]'),clearedUrl=form.querySelector('[data-jb-background-url]'),clearedThumb=form.querySelector('[data-jb-background-thumb]'),backgroundType=form.querySelector('[name$="[background_type]"]');
   if(clearedId)clearedId.value='0';if(clearedUrl)clearedUrl.value='';if(clearedThumb){clearedThumb.hidden=true;clearedThumb.removeAttribute('src');}if(backgroundType)backgroundType.value='solid';onInput();return;
  }
  if (el.hasAttribute('data-jb-background-media')) {
   if (!win.wp?.media) { message('کتابخانه رسانه در دسترس نیست؛ صفحه را تازه کنید.', true); return; }
   var picker = win.wp.media({ title: 'انتخاب تصویر پس‌زمینه', button: { text: 'استفاده از تصویر' }, library: { type: 'image' }, multiple: false });
   picker.on('select', function () { var image = picker.state().get('selection').first().toJSON(); var idField = form.querySelector('[data-jb-background-id]'), urlField = form.querySelector('[data-jb-background-url]'), thumb = form.querySelector('[data-jb-background-thumb]'); if (idField) idField.value = image.id; if (urlField) urlField.value = image.url; if (thumb) { thumb.src = image.sizes?.thumbnail?.url || image.url; thumb.hidden = false; }var bgType=form.querySelector('[name$="[background_type]"]');if(bgType)bgType.value='image';updateInspectorControls();onInput(); }); picker.open(); return;
  }
  if (el.hasAttribute('data-jb-link-toggle')) { var corners=el.closest('[data-jb-corners],[data-jb-spacing-link]');if(corners){corners.dataset.linked=String(corners.dataset.linked==='false');if(corners.dataset.linked==='true'){var panel=corners.querySelector('[data-jb-spacing-panel]:not([hidden])')||corners,selector=corners.hasAttribute('data-jb-corners')?'[data-jb-range]':'[data-jb-spacing-value]',linkedFields=Array.from(panel.querySelectorAll(selector)),first=linkedFields[0];if(first){linkedFields.forEach(function(field){field.value=first.value;var output=field.closest('label,fieldset')?.querySelector('output');if(output)output.textContent=field.value+(field.dataset.jbUnit||(field.type==='range'?'px':''));});first.dispatchEvent(new win.Event('input',{bubbles:true}));}}updateInspectorControls();}return; }
  if (el.dataset.jbRatio) { var ratiosField=form.querySelector('[name$="[column_ratios]"]'),columnsField=form.querySelector('[name$="[columns]"]'); if(ratiosField){ratiosField.value=el.dataset.jbRatio;if(columnsField)columnsField.value=el.dataset.jbRatio.split(',').length;onInput();} return; }
  if (el.hasAttribute('data-jb-color-clear')) { var group=el.closest('.jvb-color-field'),valueField=group?.querySelector('[data-jb-color-value]'),alphaField=group?.querySelector('[data-jb-color-alpha]'),alphaOutput=group?.querySelector('output');if(valueField)valueField.value='';var clearPicker=group?.querySelector('[data-jb-color]');if(clearPicker)clearPicker.value='#ffffff';if(alphaField)alphaField.value='0';if(alphaOutput)alphaOutput.textContent='0%';if(valueField)valueField.dispatchEvent(new win.Event('input',{bubbles:true}));return; }
  if (el.dataset.jbColorSwatch) { var swatchGroup=el.closest('.jvb-color-field'),swatchValue=swatchGroup?.querySelector('[data-jb-color-value]'),swatchPicker=swatchGroup?.querySelector('[data-jb-color]'),swatchAlpha=swatchGroup?.querySelector('[data-jb-color-alpha]'),swatchOutput=swatchGroup?.querySelector('output');if(swatchValue)swatchValue.value=el.dataset.jbColorSwatch;if(swatchPicker)swatchPicker.value=el.dataset.jbColorSwatch;if(swatchAlpha)swatchAlpha.value='100';if(swatchOutput)swatchOutput.textContent='100%';if(swatchValue)swatchValue.dispatchEvent(new win.Event('input',{bubbles:true}));return; }
  if (el.dataset.jbGradientPreset) {
   var presetValues = el.dataset.jbGradientPreset.split(','),startColor=form.querySelector('[name$="[gradient_start]"]'),endColor=form.querySelector('[name$="[gradient_end]"]'),angleField=form.querySelector('[name$="[gradient_angle]"]');
   function syncColorControl(hidden,value){if(!hidden)return;hidden.value=value;var fieldset=hidden.closest('.jvb-color-field'),picker=fieldset?.querySelector('[data-jb-color]'),alpha=fieldset?.querySelector('[data-jb-color-alpha]'),output=fieldset?.querySelector('output');if(picker&&/^#[0-9a-f]{6}$/i.test(value))picker.value=value;if(alpha)alpha.value='100';if(output)output.textContent='100%';}
   if (startColor&&endColor&&angleField) { syncColorControl(startColor,presetValues[0]);syncColorControl(endColor,presetValues[1]);angleField.value=presetValues[2];var bgType=form.querySelector('[name$="[background_type]"]');if(bgType)bgType.value='gradient';onInput();updateInspectorControls(); } return;
  }
  if (el.dataset.jbToggle) {
   pendingLabel = 'تغییر نمایش المان';
   transaction(function () { var node = T.find(state, el.dataset.jbToggle).node; node.enabled = node.enabled === false || node.enabled === '0'; });
   if (selected === el.dataset.jbToggle) inspect(selected,true); return;
  }
  if (el.dataset.jbTab) { flush(); tab(el.dataset.jbTab); return; }
  if (el.dataset.jbSelect) { select(el.dataset.jbSelect, true, true); return; }
  if (el.dataset.jbApplyPreset) {
   var preset = (config.presets || {})[el.dataset.jbApplyPreset];
   if (!preset || !preset.homepage) return;
   if (!win.confirm('چیدمان «' + (preset.label || el.dataset.jbApplyPreset) + '» در پیش‌نویس بارگذاری شود؟ تا زمان انتشار، سایت زنده تغییر نمی‌کند و با واگرد قابل برگشت است.')) return;
   pendingLabel = 'بارگذاری چیدمان «' + (preset.label || '') + '»';
   if (transaction(function () { state = T.normalize(preset.homepage); })) { select(null, false); tab('layers'); message('چیدمان در پیش‌نویس بارگذاری شد — با پیش‌نمایش بررسی و سپس منتشر کنید.'); }
   return;
  }
  if (el.dataset.jbAdd) { add(el.dataset.jbAdd, el.dataset.jbPreset); return; }
  if (el.dataset.jbRetryInspect) { inspect(el.dataset.jbRetryInspect); return; }
  if (el.dataset.jbSpacingDevice) { frameWrap.dataset.jbViewport=el.dataset.jbSpacingDevice; var deviceButton=root.querySelector('[data-jb-device="'+el.dataset.jbSpacingDevice+'"]'); if(deviceButton)deviceButton.click(); updateInspectorControls(); return; }
  if (el.dataset.jbDevice) {
   frameWrap.dataset.jbViewport = el.dataset.jbDevice; updateScale(); updateInspectorControls();
   root.querySelectorAll('[data-jb-device]').forEach(function (item) { item.setAttribute('aria-pressed', String(item === el)); }); return;
  }
  var action = el.dataset.jbAction;
  pendingLabel = ({remove:'حذف المان',duplicate:'تکثیر المان',move:'انتقال المان',up:'جابه‌جایی به بالا',down:'جابه‌جایی به پایین'})[action] || 'ویرایش چیدمان';
  if (!action) return;
  if (action === 'save' || action === 'publish') { save(action === 'publish'); return; }
  if (action === 'preview') { flush(); refreshPreview(); return; }
  if (action === 'undo' || action === 'redo') { undo(action === 'undo' ? -1 : 1); return; }
  if (action === 'export') { exportFile(); return; }
  if (action === 'sync-live') {
   if (!config.liveHomepage || !Array.isArray(config.liveHomepage.sections)) { message(config.postId?'چیدمان فعال این برگه در دسترس نیست.':'چیدمان فعال سایت در دسترس نیست.', true); return; }
   if (!win.confirm(config.postId?'چیدمان منتشرشدهٔ همین برگه جایگزین پیش‌نویس شود؟':'چیدمان فعلی منتشرشده در سایت جایگزین پیش‌نویس شود؟')) return;
   pendingLabel = 'همگام‌سازی از نسخهٔ فعال سایت';var preservedTab=root.querySelector('.jb-tabs [aria-pressed="true"]')?.dataset.jbTab||'page';
   if (transaction(function () { state = T.normalize(config.liveHomepage); if(!config.postId)chromeState = T.copy(config.liveChrome || chromeState); })) { if(!config.postId){renderChromeInspector();} select(null, false, false, true);tab(preservedTab); message(config.postId?'پیش‌نویس از نسخهٔ فعال همین برگه بارگذاری شد.':'نسخهٔ فعال صفحه و بخش‌های Chrome در پیش‌نویس بارگذاری شد.'); }
   return;
  }
  if (action === 'root') { select(null, false); tab('library'); message('انتخاب پاک شد — المان بعدی به انتهای صفحه اضافه می‌شود.'); return; }
  flush(); var found = T.find(state, selected); if (!found) { message('ابتدا یک المان انتخاب کنید.', true); return; }
  if (action === 'parent') { select(found.parent?.id || null, true); return; }
  if (action === 'up' && found.index === 0) return;
  if (action === 'down' && found.index >= found.list.length - 1) return;
  if (action === 'remove' && !win.confirm('این المان و فرزندانش از پیش‌نویس حذف شوند؟ با واگرد قابل بازیابی است.')) return;
  var nextSelected = selected;
  if (transaction(function () {
   if (action === 'remove') { found.list.splice(found.index, 1); nextSelected = found.parent?.id || null; }
   if (action === 'duplicate') nextSelected = T.duplicate(state, selected);
   if (action === 'move') T.move(state, selected, root.querySelector('[data-jb-destination]').value || null);
   if (action === 'up' && found.index > 0) T.move(state, selected, found.parent?.id, found.list[found.index - 1].id);
   if (action === 'down' && found.index < found.list.length - 1) T.move(state, found.list[found.index + 1].id, found.parent?.id, selected);
  })) select(nextSelected, action !== 'move', false, action === 'move' || action === 'up' || action === 'down');
 });
 root.querySelector('[data-jb-search]').addEventListener('input', function (event) { renderLibrary(event.target.value.trim()); });
 root.querySelector('[data-jb-layers-search]')?.addEventListener('input', renderLayers);
 root.querySelector('[data-jb-layers-collapse-all]')?.addEventListener('click', function () { var ids=[]; function collect(nodes){(nodes||[]).forEach(function(node){if(node.type==='container'){ids.push(node.id);collect(node.children);}});} collect(state.sections);var allCollapsed=ids.length>0&&ids.every(function(id){return collapsedContainers.has(id);});ids.forEach(function(id){if(allCollapsed)collapsedContainers.delete(id);else collapsedContainers.add(id);});renderLayers(); });
 root.querySelector('[data-jb-layers]')?.addEventListener('click', function(event){var toggle=event.target.closest('[data-jb-collapse]');if(!toggle)return;var id=toggle.dataset.jbCollapse;if(collapsedContainers.has(id))collapsedContainers.delete(id);else collapsedContainers.add(id);renderLayers();});
 root.querySelector('[data-jb-layers]')?.addEventListener('dblclick', function(event){var name=event.target.closest('.jb-layer-name');if(!name)return;event.preventDefault();event.stopPropagation();editLayerLabel(name);});
 desktopWidth?.addEventListener('change',updateScale); zoomSelect?.addEventListener('change',updateScale); installScaleObserver();
 form.addEventListener('submit', function (event) { event.preventDefault(); });
 form.addEventListener('focusin', function (event) { if (event.target?.matches?.('[name$="[border_style]"]')) event.target.dataset.jbPreviousBorderStyle = event.target.value; });
 form.addEventListener('input', onInput); form.addEventListener('change', onInput);
 // Repeater add/remove and media selection now dispatch native change in theme-settings-admin.js.
 root.addEventListener('dragstart', function (event) {
  var layer = event.target.closest('[data-node-id]'), addButton = event.target.closest('[data-jb-add]');
  dragId = layer?.dataset.nodeId || null;
  if (event.dataTransfer) { if (dragId) event.dataTransfer.setData('text/x-jb-node', dragId); else if (addButton) { event.dataTransfer.setData('text/x-jb-type', addButton.dataset.jbAdd); event.dataTransfer.setData('text/x-jb-preset',addButton.dataset.jbPreset || ''); } }
 });
 root.addEventListener('dragend', function () { dragId = null; });
 root.querySelector('[data-jb-layers]').addEventListener('dragover', function (event) { event.preventDefault(); });
 root.querySelector('[data-jb-layers]').addEventListener('drop', function (event) {
  event.preventDefault(); var target = event.target.closest('[data-node-id]'); if (!target) return;
  var found = T.find(state, target.dataset.nodeId); if (!found) return;
  var type = event.dataTransfer?.getData('text/x-jb-type');
  if (type) { select(found.node.id, false); add(type, event.dataTransfer.getData('text/x-jb-preset') || undefined); return; }
  var id = dragId || event.dataTransfer?.getData('text/x-jb-node'); if (!id) return;
  if (transaction(function () { T.move(state, id, found.node.type === 'container' ? found.node.id : found.parent?.id, found.node.type === 'container' ? null : found.node.id); })) select(id, false);
  dragId = null;
 });
 root.querySelector('[data-jb-import]').addEventListener('change', async function (event) {
  var file = event.target.files[0]; if (!file) return;
  try {
   if (file.size > 1048576) throw new Error('حداکثر حجم چیدمان یک مگابایت است.');
   var value = JSON.parse(await file.text()); var importedChrome = !config.postId && value.chrome && typeof value.chrome === 'object' ? value.chrome : chromeState; value = T.normalize(value.homepage || value); T.validate(value, types);
   var result = await api('validate', {homepage:value,chrome:importedChrome});
   if (!win.confirm(config.postId?'چیدمان واردشده جایگزین پیش‌نویس همین برگه شود؟':'چیدمان صفحه و Chrome واردشده جایگزین پیش‌نویس شوند؟ سایت تا انتشار تغییر نمی‌کند.')) return;
   transaction(function () { state = result.homepage; if(!config.postId)chromeState = result.chrome || importedChrome; }); if(!config.postId)renderChromeInspector(); select(null, false); tab('layers');
  } catch (error) { message(error.message, true); }
  finally { event.target.value = ''; }
 });
 win.addEventListener('message', function (event) {
  if (event.source !== frame.contentWindow || event.origin !== config.previewOrigin || event.data?.source !== 'jluxe-builder-preview') return;
  if (event.data.type === 'select-chrome') {
   if (typeof event.data.section === 'string' && ['announcement_bar','header','header_nav','footer'].includes(event.data.section)) { expandSidebar(); selectChrome(event.data.section); message('بخش سراسری برای ویرایش انتخاب شد.'); }
   return;
  }
  if (event.data.type === 'reload-required') { schedulePreview(0); return; }
  if (event.data.type === 'canvas-notice') {
   if (typeof event.data.message === 'string' && event.data.message.trim()) {
    message(event.data.message);
    if(previewStatus)previewStatus.textContent = event.data.message;
   }
   return;
  }
  if (event.data.type === 'resize') {
   flush(); var target = T.find(state,event.data.id), ratios=event.data.ratios;
   if (!target || target.node.type!=='container' || !Array.isArray(ratios) || ratios.length!==Number(target.node.columns || 2) || ratios.some(function(value){return typeof value!=='number' || !Number.isFinite(value) || value<1 || value>100;})) return;
   pendingLabel='تغییر عرض ستون‌ها روی بوم';
   if(transaction(function(){target.node.column_ratios=ratios.join(',');},'patch')) { if(selected===target.node.id)inspect(selected,true); }
   return;
  }
  if (event.data.type === 'drop') {
   var rawTarget = typeof event.data.targetId === 'string' ? event.data.targetId : (typeof event.data.id === 'string' ? event.data.id : null);
   var targetId = rawTarget && T.find(state,rawTarget) ? rawTarget : null;
   if (!Object.hasOwn(types,event.data.widget) || (rawTarget!==null && !targetId)) return;
   var preset=typeof event.data.preset==='string' && /^\d+(?:\.\d+)?(?:,\d+(?:\.\d+)?){0,5}$/.test(event.data.preset)?event.data.preset:null;
   var dropPosition=['before','after','inside'].includes(event.data.position)?event.data.position:(targetId&&T.find(state,targetId).node.type==='container'?'inside':'after');
   add(event.data.widget,preset,targetId,dropPosition);return;
  }
  if (event.data.type === 'insert-here') {
   if (event.data.id !== null && (typeof event.data.id !== 'string' || !T.find(state,event.data.id))) return;
   expandSidebar();
   insertPoint={id:event.data.id,position:['before','after','inside'].includes(event.data.position)?event.data.position:'after'};
   flush(); tab('library');
   message('محل درج انتخاب شد؛ المان را از کتابخانه اضافه کنید.'); return;
  }
  if (event.data.type === 'move') {
   if (!T.find(state,event.data.id) || (event.data.targetId !== null && !T.find(state,event.data.targetId)) || !['before','after','inside'].includes(event.data.position)) return;
   pendingLabel='جابه‌جایی المان روی بوم';
   if(transaction(function(){T.moveAt(state,event.data.id,event.data.targetId,event.data.position);})) select(event.data.id,false);
   return;
  }
  if (event.data.type === 'inline-edit') {
   var inlineTarget=T.find(state,event.data.id), fieldMap={heading:['title','eyebrow','subtitle'],text:['title','content'],button:['title'],cta:['title','content','button_label'],promo_card:['title','description','button'],icon_box:['title','description'],promo_strip:['title','description'],product_grid:['title','subtitle'],special_products:['title','subtitle'],brick_products:['title','subtitle'],recommended_panels:['title','subtitle'],trust:['title','subtitle'],blog:['title','subtitle']};
   if(!inlineTarget || !fieldMap[inlineTarget.node.type]?.includes(event.data.field) || typeof event.data.value!=='string' || event.data.value.length>5000) return;
   var fieldLabel={title:'عنوان',content:'توضیح',button_label:'متن دکمه'}[event.data.field] || 'متن';
   pendingLabel='ویرایش درجا: '+fieldLabel;
   if(!transaction(function(){var current=T.find(state,event.data.id);if(!current)throw new Error('المان دیگر در دسترس نیست.');current.node[event.data.field]=event.data.value;},inlineTarget.node.type==='promo_card'?'reload':'patch')) return;
   inlineTarget=T.find(state,event.data.id);
   if(selected===event.data.id && form.dataset.loaded===selected){var textField=form.querySelector('[name="homepage[sections][0]['+event.data.field+']"]'); if(textField)textField.value=event.data.value; inspectorBase=T.copy(inlineTarget.node);}
   return;
  }
  if(event.data.type==='context-action') {
   var contextNode=T.find(state,event.data.id); if(!contextNode) return;
   var actionName=event.data.action;
   pendingLabel=({parent:'انتخاب والد',duplicate:'تکثیر المان',up:'جابه‌جایی به بالا',down:'جابه‌جایی به پایین',toggle:'تغییر نمایش المان','copy-style':'کپی استایل المان','paste-style':'چسباندن استایل المان',remove:'حذف المان'})[actionName]||'ویرایش المان روی بوم';
   if(actionName==='parent'){select(contextNode.parent?.id||null,true);return;}
   if(actionName==='duplicate'){var duplicateId=null;if(transaction(function(){duplicateId=T.duplicate(state,event.data.id);}))select(duplicateId,false);return;}
   if(actionName==='up'||actionName==='down'){var neighbor=contextNode.list[contextNode.index+(actionName==='up'?-1:1)];if(neighbor&&transaction(function(){if(actionName==='up')T.move(state,event.data.id,contextNode.parent?.id,neighbor.id);else T.move(state,neighbor.id,contextNode.parent?.id,event.data.id);}))select(event.data.id,false);return;}
   if(actionName==='toggle'){if(transaction(function(){var current=T.find(state,event.data.id);if(!current)throw new Error('المان دیگر در دسترس نیست.');current.node.enabled=(current.node.enabled===false||current.node.enabled==='0');})&&selected===event.data.id)inspect(selected,true);return;}
   if(actionName==='copy-style'){copiedStyle=copyVisualStyle(contextNode.node);updateInspectorControls();message('استایل کپی شد.');return;}
   if(actionName==='paste-style'&&copiedStyle){if(transaction(function(){var current=T.find(state,event.data.id);if(!current)throw new Error('المان دیگر در دسترس نیست.');pasteVisualStyle(current.node,copiedStyle);}))select(event.data.id,true,false,true);return;}
   if(actionName==='remove'){if(!win.confirm('این المان و فرزندانش حذف شوند؟'))return;var parentId=contextNode.parent?.id||null;if(transaction(function(){var current=T.find(state,event.data.id);if(!current)throw new Error('المان دیگر در دسترس نیست.');current.list.splice(current.index,1);}))select(parentId,false);return;}
  }
  if (event.data.type === 'selected-position') {
   var selectedTop = Number(event.data.top);
   if (Number.isFinite(selectedTop) && selectedTop >= 0) {
    var scale = Number(frameScale.style.getPropertyValue('--jb-scale')) || 1;
    stage.scrollTop = Math.max(0, frameWrap.offsetTop + selectedTop * scale - 48);
   }
   return;
  }
  if (event.data.type === 'select' && T.find(state, event.data.id)) { expandSidebar(); select(event.data.id, true, false); }
  if (event.data.type === 'ready' && event.data.url === frame.src) { win.clearTimeout(previewTimeout); if(previewStatus)previewStatus.textContent = 'پیش‌نمایش آماده است؛ برای انتخاب روی المان کلیک کنید.'; var loadingNode=root.querySelector('[data-jb-frame-loading]'); if(loadingNode)loadingNode.hidden = true; frame.style.opacity = '1'; updateScale(); stage.scrollTop = pendingScrollY;
   if (selected && Array.isArray(event.data.nodes) && !event.data.nodes.includes(selected) && previewStatus) previewStatus.textContent = 'المان در سند اضافه شده ولی در خروجی پیش‌نمایش پیدا نشد؛ چیدمان را ذخیره و پاسخ پیش‌نمایش/کش را بررسی کنید.';
   sendSelection(false); }
 });
 doc.addEventListener('click', function (event) {
  if (quickLinks?.open && !quickLinks.contains(event.target)) quickLinks.open = false;
 });
 function rekeyCopiedNode(node) { if (!node || typeof node !== 'object') return; node.id = T.uid(); if (Array.isArray(node.children)) node.children.forEach(rekeyCopiedNode); }
 function duplicateSelected() { flush(); if (!T.find(state, selected)) return; pendingLabel = 'تکثیر المان'; var id = null; if (transaction(function () { id = T.duplicate(state, selected); })) select(id, true); }
 function openShortcutDialog() {
  if (shortcutDialog) { shortcutDialog.querySelector('button')?.focus(); return; }
  var dialog = doc.createElement('section'); dialog.className = 'jb-shortcuts-dialog'; dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', 'jb-shortcuts-title');
  var title = doc.createElement('h2'); title.id = 'jb-shortcuts-title'; title.textContent = 'راهنمای میانبرها';
  var list = doc.createElement('ul'); [['Ctrl/Cmd + C','کپی المان'],['Ctrl/Cmd + V','درج کپی'],['Ctrl/Cmd + D','تکثیر المان'],['Ctrl/Cmd + Z','واگرد'],['Ctrl/Cmd + Y یا Ctrl/Cmd + Shift + Z','ازنو'],['Delete / Backspace','حذف المان انتخاب‌شده'],['Ctrl/Cmd + S','ذخیرهٔ پیش‌نویس'],['?','نمایش این راهنما']].forEach(function(pair){var item=doc.createElement('li'),key=doc.createElement('kbd'),text=doc.createElement('span');key.textContent=pair[0];text.textContent=pair[1];item.append(key,text);list.appendChild(item);});
  var close=button('بستن',{'data-jb-shortcuts-close':'','aria-label':'بستن راهنمای میانبرها'}); dialog.append(title,list,close); shortcutDialog=dialog; root.appendChild(dialog); close.focus();
 }
 function closeShortcutDialog() { if (!shortcutDialog) return; var dialog=shortcutDialog; shortcutDialog=null; dialog.remove(); }
 doc.addEventListener('keydown', function (event) {
  if (shortcutDialog) {
   if (event.key === 'Escape') { event.preventDefault(); closeShortcutDialog(); return; }
   if (event.key === 'Tab') { event.preventDefault(); shortcutDialog.querySelector('[data-jb-shortcuts-close]')?.focus(); return; }
  }
  var editing = !!event.target?.closest?.('input,textarea,select,[contenteditable]');
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); save(false); return; }
  if (editing) return;
  if (!event.ctrlKey && !event.metaKey && event.key === '?') { event.preventDefault(); openShortcutDialog(); return; }
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'h') { event.preventDefault(); root.querySelector('[data-jb-toggle-sidebar]')?.click(); return; }
  if (event.key === 'Delete' || event.key === 'Backspace') {
   if (event.ctrlKey || event.metaKey || event.altKey || doc.querySelector('[role="dialog"]:not([hidden]),dialog[open]')) return;
   if (!selected) return; event.preventDefault(); flush(); var remove=T.find(state,selected); if(!remove)return;
   if(!win.confirm('این المان و فرزندانش از پیش‌نویس حذف شوند؟ با واگرد قابل بازیابی است.'))return;
   pendingLabel='حذف المان';var next=remove.parent?.id||null;if(transaction(function(){var current=T.find(state,selected);if(!current)throw new Error('المان پیدا نشد.');current.list.splice(current.index,1);}))select(next,Boolean(next));return;
  }
  if (!(event.ctrlKey || event.metaKey)) return;
  var key=event.key.toLowerCase();
  if (key === 'c') { if (win.getSelection && String(win.getSelection().toString() || '').trim()) return; var selectedNode=T.find(state,selected);if(!selectedNode)return;event.preventDefault();flush();selectedNode=T.find(state,selected);if(selectedNode){copiedNode=T.copy(selectedNode.node);message('المان کپی شد');}return; }
  if (key === 'v') { if(!copiedNode)return;event.preventDefault();var clone=T.copy(copiedNode);rekeyCopiedNode(clone);pendingLabel='چسباندن المان';if(transaction(function(){T.insert(state,clone,selected);}))select(clone.id,true);return; }
  if (key === 'd') { event.preventDefault();duplicateSelected();return; }
  if (key === 'y') { event.preventDefault();undo(1);return; }
  if (key === 'z') { event.preventDefault();undo(event.shiftKey?1:-1); }
 });
 root.addEventListener('click', function(event){if(event.target.closest('[data-jb-shortcuts-close]'))closeShortcutDialog();});
 win.addEventListener('beforeunload', function (event) { if (!state) return; readInspector(); if (serialize() !== saved) { event.preventDefault(); event.returnValue = ''; } });
 try { state = T.normalize(config.homepage); chromeState = config.chrome || {}; T.validate(state, types); if(config.postId){root.querySelectorAll('[data-jb-tab="chrome"],[data-jb-panel="chrome"]').forEach(function(el){el.remove();});chromeForm=null;} saved = serialize(); record(); renderLibrary(''); renderSavedTemplates(); renderPresets(); renderLayers(); if(!config.postId)renderChromeInspector(); inspect(null); updateStatus(); schedulePreview(); }
 catch (error) { message('بارگذاری چیدمان متوقف شد: ' + error.message + ' داده‌های ذخیره‌شده تغییر نکردند.', true); }
})(window, document);

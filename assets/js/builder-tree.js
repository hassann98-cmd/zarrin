/* Document model: the DOM is a view, never the saved source of truth. */
(function (win) {
 'use strict';
 function copy(value) { return JSON.parse(JSON.stringify(value)); }
 function uid() { return ('node-' + (win.crypto?.randomUUID ? win.crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2))).toLowerCase(); }
 function walk(nodes, visit, parent) { (nodes || []).forEach(function (node, index) { visit(node, nodes, index, parent || null); if (node.type === 'container') walk(node.children || [], visit, node); }); }
 function find(doc, id) { var found; walk(doc.sections, function (node, list, index, parent) { if (node.id === id) found = { node: node, list: list, index: index, parent: parent }; }); return found; }
 function validate(doc, types) {
  if (!doc || !Array.isArray(doc.sections)) throw new Error('ساختار صفحه معتبر نیست.');
  var seen = new Set(), count = 0;
  function check(nodes, depth) {
   if (depth > 6) throw new Error('حداکثر عمق کانتینر ۶ است.');
   nodes.forEach(function (node) {
    if (!node || typeof node !== 'object' || !Object.hasOwn(types, node.type) || typeof node.id !== 'string' || !/^[\w-]{1,80}$/.test(node.id) || seen.has(node.id)) throw new Error('نوع یا شناسهٔ المان معتبر نیست.');
    seen.add(node.id); if (++count > 150) throw new Error('حداکثر ۱۵۰ المان مجاز است.');
    if (node.type === 'container') { if (!Array.isArray(node.children)) throw new Error('فرزندان کانتینر معتبر نیست.'); check(node.children, depth + 1); }
    else if (node.children && node.children.length) throw new Error('فقط کانتینر می‌تواند فرزند داشته باشد.');
   });
  }
  check(doc.sections, 0); return true;
 }
 function normalize(doc) {
  doc = copy(doc); var ids = new Set();
  walk(doc.sections, function (node) { if (!node.id || ids.has(node.id)) node.id = uid(); ids.add(node.id); if (node.type === 'container' && !Array.isArray(node.children)) node.children = []; node.enabled = !(node.enabled === false || node.enabled === 0 || node.enabled === '0' || node.enabled === 'false' || node.enabled === ''); });
  return doc;
 }
 function contains(node, id) { var yes = node.id === id; walk(node.children, function (child) { if (child.id === id) yes = true; }); return yes; }
 function destination(doc, parentId) {
  if (!parentId) return doc.sections;
  var target = find(doc, parentId);
  if (!target || target.node.type !== 'container') throw new Error('مقصد باید کانتینر باشد.');
  return target.node.children;
 }
 function move(doc, id, parentId, beforeId) {
  var source = find(doc, id); if (!source) throw new Error('المان پیدا نشد.');
  if (id === beforeId) return;
  if (parentId && contains(source.node, parentId)) throw new Error('انتقال به خود یا زیرمجموعه مجاز نیست.');
  var list = destination(doc, parentId);
  if (beforeId && !list.some(function (node) { return node.id === beforeId; })) throw new Error('محل درج معتبر نیست.');
  source.list.splice(source.index, 1);
  var index = beforeId ? list.findIndex(function (node) { return node.id === beforeId; }) : list.length;
  list.splice(index, 0, source.node);
 }
 function moveAt(doc, id, targetId, position) {
  var source = find(doc, id); if (!source) throw new Error('المان پیدا نشد.');
  position = ['before', 'after', 'inside'].includes(position) ? position : 'after';
  if (!targetId) { source.list.splice(source.index, 1); doc.sections.push(source.node); return; }
  var target = find(doc, targetId); if (!target) throw new Error('محل درج پیدا نشد.');
  if (targetId === id && position !== 'inside') return;
  if (contains(source.node, targetId)) throw new Error('انتقال به خود یا زیرمجموعه مجاز نیست.');
  var list, index;
  if (position === 'inside') {
   if (target.node.type !== 'container') throw new Error('درج داخل فقط در کانتینر مجاز است.');
   list = target.node.children; index = list.length;
  } else {
   list = target.list; index = target.index + (position === 'after' ? 1 : 0);
  }
  source.list.splice(source.index, 1);
  if (source.list === list && source.index < index) index--;
  list.splice(Math.max(0, index), 0, source.node);
 }
 function duplicate(doc, id) {
  var source = find(doc, id); if (!source) throw new Error('المان پیدا نشد.');
  var node = copy(source.node); node.id = uid(); walk(node.children, function (child) { child.id = uid(); });
  source.list.splice(source.index + 1, 0, node); return node.id;
 }
 function insertAt(doc, node, targetId, position) {
  position = ['before', 'after', 'inside'].includes(position) ? position : 'after';
  if (!targetId) { doc.sections.push(node); return; }
  var target = find(doc, targetId); if (!target) throw new Error('محل درج پیدا نشد.');
  if (position === 'inside') {
   if (target.node.type !== 'container') throw new Error('درج داخل فقط در کانتینر مجاز است.');
   target.node.children.push(node); return;
  }
  target.list.splice(target.index + (position === 'after' ? 1 : 0), 0, node);
 }
 function insert(doc, node, selected) {
  var target = find(doc, selected);
  if (!target) doc.sections.push(node);
  else if (target.node.type === 'container') insertAt(doc, node, selected, 'inside');
  else insertAt(doc, node, selected, 'after');
 }
 function fields(form, base) {
  var out = copy(base), paths = [];
  function put(path, value) {
   var obj = out;
   path.forEach(function (key, index) {
    if (['__proto__', 'constructor', 'prototype'].indexOf(key) >= 0) throw new Error('نام فیلد ناامن است.');
    if (index === path.length - 1) obj[key] = value;
    else { if (!obj[key] || typeof obj[key] !== 'object') obj[key] = /^\d+$/.test(path[index + 1]) ? [] : {}; obj = obj[key]; }
   });
  }
  form.querySelectorAll('.jluxe-repeater-list[data-group],.jluxe-repeater-list[data-group-path]').forEach(function (list) {
   var groupPath = list.getAttribute('data-group-path') || list.getAttribute('data-group');
   if (!groupPath) return;
   var resetKeys = groupPath.includes('[') ? groupPath.replace(/\]/g, '').split('[').filter(Boolean) : [groupPath];
   if (!resetKeys.length) return;
   var target = out;
   for (var i = 0; i < resetKeys.length - 1; i++) { if (!target || typeof target !== 'object') return; target = target[resetKeys[i]]; }
   var lastKey = resetKeys[resetKeys.length - 1];
   if (target && typeof target === 'object' && Array.isArray(target[lastKey])) target[lastKey] = [];
  });
  Array.from(form.elements).forEach(function (field) {
   if (!field.name || field.disabled || /^(button|submit|file)$/.test(field.type)) return;
   if (field.type === 'radio' && !field.checked) return;
   var suffix = field.name.replace(/^homepage\[sections\]\[0\]/, ''); if (suffix === field.name) return;
   var isMulti = field.tagName === 'SELECT' && field.multiple;
   var cleanSuffix = isMulti ? suffix.replace(/\[\]$/, '') : suffix;
   if (out.type === 'container' && cleanSuffix === '[children_json]') return;
   var path = Array.from(cleanSuffix.matchAll(/\[([^\]]+)\]/g), function (match) { return match[1]; });
   if (!path.length) return;
   paths.push(path);
   if (isMulti) { put(path, Array.from(field.selectedOptions || [], function (opt) { return opt.value; })); return; }
   put(path, field.type === 'checkbox' ? (path[path.length - 1] === 'enabled' ? !!field.checked : (field.checked ? '1' : '0')) : field.value);
  });
  out.id = base.id; out.type = base.type; return out;
 }
 win.JLuxeBuilderTree = { copy: copy, uid: uid, walk: walk, find: find, validate: validate, normalize: normalize, move: move, moveAt: moveAt, duplicate: duplicate, insert: insert, insertAt: insertAt, fields: fields, contains: contains };
})(window);

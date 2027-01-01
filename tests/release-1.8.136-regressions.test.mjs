import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('Chrome array helpers are in the outer inspector scope used by the click handler', () => {
  const app = read('assets/js/visual-builder-v2.js');
  const uniqueAt = app.indexOf('function uniqueChromeMenuId(existing)');
  const defaultAt = app.indexOf('function defaultChromeArrayItem(path,existing)');
  const inspectorAt = app.indexOf('function renderChromeInspector()');
  const handlerAt = app.indexOf('if (el.dataset.jbChromeArray)');
  const handlerEnd = app.indexOf("if(el.dataset.jbRichtextCommand)", handlerAt);

  assert.ok(uniqueAt >= 0 && uniqueAt < defaultAt && defaultAt < inspectorAt,
    'both array helpers must be declared at outer scope immediately before renderChromeInspector');
  const handler = app.slice(handlerAt, handlerEnd);
  assert.match(handler, /defaultChromeArrayItem\(arrayPath,arrayValue\)/);
  assert.match(handler, /uniqueChromeMenuId\(arrayValue\)/);
  const inspector = app.slice(inspectorAt, handlerAt);
  assert.doesNotMatch(inspector, /function (?:uniqueChromeMenuId|defaultChromeArrayItem)\(/,
    'array helpers must not be function-local to renderChromeInspector');
});

test('body-node selection clears any active Chrome selection outline', () => {
  const preview = read('assets/js/builder-preview.js');
  const start = preview.indexOf('function updateSelected(id,scroll)');
  const end = preview.indexOf('\n function allowedEdit', start);
  const updateSelected = preview.slice(start, end);
  assert.match(updateSelected,
    /^function updateSelected\(id,scroll\)\{if\(id&&selectedChromeElement\)\{selectedChromeElement\.removeAttribute\('data-jb-chrome-selected'\);selectedChromeElement=null;\}/);
});

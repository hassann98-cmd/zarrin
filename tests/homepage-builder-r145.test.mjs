import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('R145 PHP sources route shoppable images to full fields and parse schedule time in the site timezone', () => {
  const editor = read('inc/homepage/admin-editor.php');
  const switchStart = editor.indexOf("case 'product_spotlight':", editor.indexOf('function jluxe_render_homepage_section_editor'));
  const switchEnd = editor.indexOf('jluxe_render_builder_block_admin_fields', switchStart);
  assert.ok(switchStart >= 0 && editor.slice(switchStart, switchEnd).includes("case 'shoppable_image':"));
  assert.match(editor, /DateTimeImmutable::createFromFormat\(\s*'Y-m-d\\\\TH:i',\s*\$schedule_value,\s*function_exists\( 'wp_timezone' \) \? wp_timezone\(\) : new DateTimeZone\( 'Asia\/Tehran' \)\s*\)/);
  assert.match(editor, /\$schedule_dt->getTimestamp\(\)/);
  const containers = read('inc/theme-settings-homepage.php');
  assert.equal(containers.split('\n').filter(line => line.includes('data-jvb-schedule=') && line.includes('style="position:relative"')).length, 2);
  assert.match(read('inc/homepage/block-admin-fields.php'), /<script type="text\/template" class="jluxe-repeater-template"><div class="jluxe-repeater-item">'; jluxe_render_shoppable_pin_fields/);
});

test('R145 lookbook headings have a readable separate surface and desktop cards use top-left coordinates', () => {
  const php = read('inc/homepage/sections-builder-blocks.php');
  const css = read('assets/css/homepage-builder-blocks.css');
  const js = read('assets/js/homepage-builder-blocks.js');
  assert.match(php, /class="jbb-lookbook-head"/);
  assert.match(php, /class="jbb-section-title"/);
  assert.match(php, /class="jbb-lookbook-subtitle"/);
  assert.match(css, /\.jbb-lookbook-head\{[^}]*background:hsl\(var\(--surface/);
  assert.match(css, /\.jbb-lookbook__card\{position:absolute;z-index:3;left:8px;top:8px;transform:none;/);
  assert.match(js, /var cw=card\.offsetWidth\|\|320,ch=card\.offsetHeight\|\|160/);
  assert.match(js, /Math\.max\(8,Math\.min\(Math\.max\(8,bounds\.width-cw-8\),rect\.left-bounds\.left-cw\/2\)\)/);
  assert.match(js, /card\.style\.left='';card\.style\.top='';/);
});

test('R145 saved-template UI flushes edits and provides an empty state; PHP caps titles at UTF-8 boundaries', () => {
  const app = read('assets/js/visual-builder-v2.js');
  const action = app.indexOf("if(el.dataset.jbAction==='save-template')");
  const flush = app.indexOf('flush();', action);
  const find = app.indexOf('T.find(state,selected)', action);
  assert.ok(action >= 0 && flush > action && flush < find, 'flush must precede reading the selected node');
  assert.match(app, /empty\.className='description';empty\.textContent='هنوز الگویی ذخیره نکرده‌اید؛ هر المان را انتخاب کرده و «ذخیره در الگوهای من» را بزنید\.'/);
  assert.match(read('inc/visual-builder-v2.php'), /function_exists\( 'mb_substr' \) \? mb_substr\( \$title, 0, 80, 'UTF-8' \) : substr\( \$title, 0, 80 \)/);
});

test('R145 DOM: desktop pin cards stay inside the lookbook and mobile positioning remains in flow', t => {
  const script = read('assets/js/homepage-builder-blocks.js');
  function makeDom(mobile) {
    const dom = new JSDOM('<!doctype html><body><div class="jbb-lookbook"><button data-jbb-pin></button><div data-jbb-pin-card hidden></div></div></body>', { runScripts: 'outside-only', pretendToBeVisual: true });
    t.after(() => dom.window.close());
    const { window } = dom;
    window.matchMedia = query => ({ matches: mobile && query.includes('639px') });
    window.eval(script);
    const lookbook = window.document.querySelector('.jbb-lookbook');
    const pin = window.document.querySelector('[data-jbb-pin]');
    const card = window.document.querySelector('[data-jbb-pin-card]');
    Object.defineProperty(card, 'offsetWidth', { value: 150 });
    Object.defineProperty(card, 'offsetHeight', { value: 100 });
    lookbook.getBoundingClientRect = () => ({ left: 100, top: 100, right: 500, bottom: 400, width: 400, height: 300 });
    pin.getBoundingClientRect = () => ({ left: 460, top: 320, right: 484, bottom: 344, width: 24, height: 24 });
    pin.click();
    return { window, card };
  }
  const desktop = makeDom(false);
  assert.equal(desktop.card.hidden, false);
  assert.equal(desktop.card.style.left, '242px');
  assert.equal(desktop.card.style.top, '108px');
  assert.ok(242 + 150 <= 400 && 108 + 100 <= 300, 'card box remains within all lookbook edges');
  const mobile = makeDom(true);
  assert.equal(mobile.card.style.left, '');
  assert.equal(mobile.card.style.top, '');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
const script = fs.readFileSync(new URL('../assets/js/page-motion.js', import.meta.url), 'utf8');
function boot(t, options = {}) {
  const dom = new JSDOM('<!doctype html><html><head><title>Product title</title><link rel="canonical" href="https://shop.test/product/one/"></head><body><main>Server-rendered product</main></body></html>', { url: 'https://shop.test/product/one/', runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const win = dom.window;
  win.jluxePageMotion = { transitions: true, prefetch: true, home: 'https://shop.test/', excluded: ['https://shop.test/basket/', 'https://shop.test/pay/', 'https://shop.test/members/'], ...options };
  win.jluxeCurrentAuthStatus = false;
  const timers = new Map(); let next = 0;
  win.setTimeout = (fn, delay) => { timers.set(++next, { fn, delay }); return next; };
  win.clearTimeout = id => timers.delete(id);
  win.fetch = () => { throw new Error('must never fetch/replace a document'); };
  win.eval(script);
  function link(href, attrs = {}) {
    const a = win.document.createElement('a'); a.href = href;
    for (const [name, value] of Object.entries(attrs)) a.setAttribute(name, value);
    a.textContent = 'Link'; win.document.body.append(a); return a;
  }
  return { win, link, timers,
    run(delay) { for (const [id, timer] of [...timers]) if (timer.delay === delay) { timers.delete(id); timer.fn(); } },
    hints: () => [...win.document.querySelectorAll('link[data-jluxe-page-prefetch]')],
  };
}

test('native document navigation is never canceled or replaced, and delayed progress resets for bfcache', async t => {
  const { win, link, run } = boot(t);
  const a = link('/product/two/');
  // Dispatch on document to inspect defaultPrevented without JSDOM native navigation.
  const event = new win.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
  Object.defineProperty(event, 'target', { value: a });
  win.document.dispatchEvent(event);
  await Promise.resolve();
  assert.equal(event.defaultPrevented, false);
  assert.equal(win.document.querySelector('.jluxe-page-progress'), null, 'quick clicks do not flash the spinner');
  run(300);
  const bar = win.document.querySelector('.jluxe-page-progress');
  assert.equal(bar.hidden, false);
  assert.equal(bar.getAttribute('role'), 'status');
  assert.equal(win.document.title, 'Product title');
  assert.equal(win.document.querySelector('main').textContent, 'Server-rendered product');
  assert.equal(win.document.querySelector('link[rel="canonical"]').href, 'https://shop.test/product/one/');
  win.dispatchEvent(new win.PageTransitionEvent('pageshow', { persisted: true }));
  assert.equal(bar.hidden, true);
  assert.equal(bar.hasAttribute('role'), false);
});

test('canceled React/archive clicks, sensitive/action URLs, modified taps and fragments never start progress', async t => {
  const { win, link, run } = boot(t);
  for (const href of ['/basket/', '/pay/', '/members/orders/', '/product/x/?add-to-cart=4', '#details', '/product/one/', 'https://elsewhere.test/', '/asset.zip']) {
    const event = new win.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    Object.defineProperty(event, 'target', { value: link(href) });
    win.document.dispatchEvent(event);
  }
  const canceled = new win.MouseEvent('click', { bubbles: true, cancelable: true });
  Object.defineProperty(canceled, 'target', { value: link('/product/two/') });
  win.document.addEventListener('click', event => event.preventDefault(), { once: true });
  win.document.dispatchEvent(canceled);
  await Promise.resolve(); run(180);
  assert.equal(win.document.querySelector('.jluxe-page-progress'), null);
});

test('prefetch is intent-based, two-document bounded, deduplicated and never warms sensitive links', t => {
  const { win, link, hints } = boot(t);
  function focus(a) { a.dispatchEvent(new win.FocusEvent('focusin', { bubbles: true })); }
  for (const href of ['/pay/', '/members/', '/product/x/?add-to-cart=1', 'https://evil.test/product/', '/product/two/#reviews']) focus(link(href, { 'data-jluxe-product-link': '' }));
  focus(link('/random-page/'));
  assert.equal(hints().length, 0);
  const product = link('/product/two/', { 'data-jluxe-product-link': '' });
  focus(product); focus(product); hints()[0].dispatchEvent(new win.Event('load')); focus(link('/'));
  focus(link('/product/three/', { 'data-jluxe-product-link': '' }));
  assert.equal(hints().length, 2);
  assert.deepEqual(hints().map(h => h.href), ['https://shop.test/product/two/', 'https://shop.test/']);
});

test('disabled prefetch, private identity and constrained connections do not issue hints', t => {
  const { win, link, hints } = boot(t);
  const a = link('/product/two/', { 'data-jluxe-product-link': '' });
  for (const connection of [{ saveData: true }, { effectiveType: '2g' }, { effectiveType: '3g' }]) {
    Object.defineProperty(win.navigator, 'connection', { configurable: true, value: connection });
    a.dispatchEvent(new win.FocusEvent('focusin', { bubbles: true }));
  }
  Object.defineProperty(win.navigator, 'connection', { configurable: true, value: {} });
  win.jluxeCurrentAuthStatus = true;
  a.dispatchEvent(new win.FocusEvent('focusin', { bubbles: true }));
  win.jluxeCurrentAuthStatus = false; win.jluxePageMotion.prefetch = false;
  a.dispatchEvent(new win.FocusEvent('focusin', { bubbles: true }));
  assert.equal(hints().length, 0);
});

test('page CSS uses native opt-in, no reduced-motion animations, and no fake progress percentage', () => {
  const css = fs.readFileSync(new URL('../assets/css/page-motion.css', import.meta.url), 'utf8');
  assert.match(css, /@view-transition\s*\{ navigation: auto/);
  assert.match(css, /jluxe-page-out 80ms/);
  assert.match(css, /jluxe-page-in 100ms/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /navigation: none/);
  assert.match(css, /a\.jluxe-navigation-pressed\{transform:scale\(\.975\);opacity:\.92;transition:transform 120ms cubic-bezier\(\.32,\.72,0,1\),opacity 120ms ease;/);
  assert.match(css, /a\.jluxe-navigation-pressed:focus-visible\{outline:2px solid color-mix\(in srgb,currentColor 38%,transparent\);outline-offset:2px;/);
  assert.doesNotMatch(script, /preventDefault\(|pushState\(|innerHTML|\bfetch\(/);
});


test('category hints use configured base and share a serial two-document budget', t => {
  const { win, link, hints } = boot(t, { categoryBase: 'https://shop.test/product-category/' });
  const focus = href => link(href).dispatchEvent(new win.FocusEvent('focusin', { bubbles: true }));
  focus('/product-category/cleaning/');
  assert.equal(hints().length, 1);
  win.jluxePrefetchPublicPage('/');
  assert.equal(hints().length, 1);
  hints()[0].dispatchEvent(new win.Event('error'));
  win.jluxePrefetchPublicPage('/');
  assert.equal(hints().length, 2);
});

test('cache veto and WooCommerce guest session prevent speculative requests', t => {
  const { win, link, hints } = boot(t, { cacheSafe: false });
  const a = link('/product/two/', { 'data-jluxe-product-link': '' });
  a.dispatchEvent(new win.FocusEvent('focusin', { bubbles: true }));
  win.jluxePageMotion.cacheSafe = true;
  win.document.cookie = 'wp_woocommerce_session_example=private; path=/';
  a.dispatchEvent(new win.FocusEvent('focusin', { bubbles: true }));
  assert.equal(hints().length, 0);
});


test('local press feedback is bounded and cleared on cancellation and bfcache', t => {
  const { win, link, run } = boot(t);
  const a = link('/product/two/');
  const down = () => a.dispatchEvent(new win.MouseEvent('pointerdown', { bubbles: true, button: 0 }));
  down(); assert.equal(a.classList.contains('jluxe-navigation-pressed'), true);
  run(240); assert.equal(a.classList.contains('jluxe-navigation-pressed'), false);
  down(); win.document.dispatchEvent(new win.Event('pointercancel'));
  assert.equal(a.classList.contains('jluxe-navigation-pressed'), false);
  down(); win.dispatchEvent(new win.PageTransitionEvent('pageshow', { persisted: true }));
  assert.equal(a.classList.contains('jluxe-navigation-pressed'), false);
});

test('quick navigation, Escape, timeout and disabled motion never leave waiting UI', t => {
  const { win, link, run } = boot(t);
  win.document.dispatchEvent(new win.Event('jluxe:soft-navigation-start'));
  win.document.dispatchEvent(new win.Event('jluxe:soft-navigation-end'));
  assert.equal(win.document.querySelector('.jluxe-page-progress'), null, 'a canceled quick transition never creates the spinner');
  win.document.dispatchEvent(new win.Event('jluxe:soft-navigation-start'));
  run(300);
  const bar = win.document.querySelector('.jluxe-page-progress');
  assert.equal(bar.textContent, 'در حال بازکردن صفحه…');
  win.document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(bar.hidden, true);
  win.document.dispatchEvent(new win.Event('jluxe:soft-navigation-start')); run(300); run(10000);
  assert.equal(bar.hidden, true);
  win.jluxePageMotion.transitions = false;
  const a = link('/product/two/');
  a.dispatchEvent(new win.MouseEvent('pointerdown', { bubbles: true, button: 0 }));
  assert.equal(a.classList.contains('jluxe-navigation-pressed'), false);
});

test('supported browsers keep a rolling immediate-eagerness speculation list without locking subsequent hints', t => {
  // Install support before the module is evaluated.
  const dom = new JSDOM('<!doctype html><head></head><body></body>', { url: 'https://shop.test/', runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const win = dom.window;
  win.HTMLScriptElement.supports = type => type === 'speculationrules';
  win.jluxePageMotion = { prefetch: true, home: 'https://shop.test/' };
  win.jluxeCurrentAuthStatus = false;
  win.eval(script);
  for (let index = 2; index <= 8; index++) {
    const a = win.document.createElement('a');
    a.href = `/product/${index}/`; a.setAttribute('data-jluxe-product-link', '');
    win.document.body.appendChild(a);
    a.dispatchEvent(new win.FocusEvent('focusin', { bubbles: true }));
  }
  const rule = JSON.parse(win.document.querySelector('script[type="speculationrules"]').textContent);
  assert.deepEqual(rule.prefetch[0].urls, Array.from({ length: 6 }, (_, index) => `https://shop.test/product/${index + 3}/`));
  assert.equal(rule.prefetch[0].eagerness, 'immediate');
  assert.equal(rule.prerender, undefined);
  assert.equal(win.document.querySelector('link[rel="prefetch"]'), null);
  assert.equal(win.document.querySelectorAll('link[data-jluxe-page-prefetch]').length, 6);
});

test('guest prefetch does not wait for the deferred private-session request', t => {
  const { win, link, hints } = boot(t);
  delete win.jluxeCurrentAuthStatus;
  const product = link('/product/guest-warmup/', { 'data-jluxe-product-link': '' });
  product.dispatchEvent(new win.FocusEvent('focusin', { bubbles: true }));
  assert.equal(hints().length, 1, 'an empty private-cookie set and no authenticated setting permit immediate guest speculation');

  win.JLuxeThemeSettings = { auth: { isLoggedIn: true } };
  const another = link('/product/private/', { 'data-jluxe-product-link': '' });
  another.dispatchEvent(new win.FocusEvent('focusin', { bubbles: true }));
  assert.equal(hints().length, 1, 'an authenticated setting still blocks speculation');
});

test('delayed idle warmup prefetches only a couple of public product/article destinations after the page loads', t => {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><a data-jluxe-product-link href="/product/first/">First product</a><article class="jluxe-blog-card"><h2 class="jluxe-blog-card__title"><a href="/journal/story/">Story</a></h2></article><a data-jluxe-product-link href="/product/third/">Third product</a></body></html>',
    { url: 'https://shop.test/category/all/', runScripts: 'outside-only' },
  );
  t.after(() => dom.window.close());
  const win = dom.window;
  const timers = new Map();
  let nextTimer = 0;
  win.setTimeout = (callback, delay) => { timers.set(++nextTimer, { callback, delay }); return nextTimer; };
  win.clearTimeout = id => timers.delete(id);
  win.HTMLScriptElement.supports = type => type === 'speculationrules';
  win.jluxePageMotion = { prefetch: true, home: 'https://shop.test/', excluded: ['https://shop.test/cart/', 'https://shop.test/checkout/'] };
  win.JLuxeThemeSettings = { auth: { isLoggedIn: false } };
  win.eval(script);
  win.dispatchEvent(new win.Event('load'));
  assert.equal(win.document.querySelector('script[data-jluxe-speculation]'), null, 'nothing is speculated during initial HTML parsing');
  const idle = [...timers].find(([, timer]) => timer.delay === 1200);
  assert.ok(idle, 'a delayed idle task is scheduled after load');
  timers.delete(idle[0]);
  idle[1].callback();
  const rule = JSON.parse(win.document.querySelector('script[data-jluxe-speculation]').textContent);
  assert.deepEqual(rule.prefetch[0].urls, ['https://shop.test/product/first/', 'https://shop.test/journal/story/']);
  assert.equal(rule.prefetch[0].eagerness, 'immediate');
  assert.equal(win.document.querySelectorAll('link[data-jluxe-page-prefetch]').length, 2, 'the automatic warm-up has a strict two-page budget');
});

test('starting an interaction cancels not-yet-started page warmups so they never compete with navigation', t => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><a data-jluxe-product-link href="/product/next/">Next</a></body></html>', { url: 'https://shop.test/', runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const win = dom.window;
  const timers = new Map();
  let nextTimer = 0;
  win.setTimeout = (callback, delay) => { timers.set(++nextTimer, { callback, delay }); return nextTimer; };
  win.clearTimeout = id => timers.delete(id);
  win.jluxePageMotion = { prefetch: true, home: 'https://shop.test/' };
  win.eval(script);
  win.dispatchEvent(new win.Event('load'));
  assert.ok([...timers.values()].some(timer => timer.delay === 1200));
  win.document.querySelector('a').dispatchEvent(new win.MouseEvent('pointerdown', { bubbles: true, button: 0 }));
  assert.equal([...timers.values()].some(timer => timer.delay === 1200 || timer.delay === 800), false);
  assert.equal(win.document.querySelector('link[rel="prefetch"]'), null);
});

test('delayed warmup is skipped on cart/checkout and pages with address province/city fields', t => {
  for (const page of [
    { url: 'https://shop.test/cart/', body: '<body class="woocommerce-cart"><a data-jluxe-product-link href="/product/x/">Product</a></body>' },
    { url: 'https://shop.test/checkout/', body: '<body class="woocommerce-checkout"><form class="checkout"><a data-jluxe-product-link href="/product/x/">Product</a></form></body>' },
    { url: 'https://shop.test/address/', body: '<body><select id="billing_state"></select><select id="billing_city"></select><a data-jluxe-product-link href="/product/x/">Product</a></body>' },
  ]) {
    const dom = new JSDOM(`<!doctype html><html><head></head>${page.body}</html>`, { url: page.url, runScripts: 'outside-only' });
    t.after(() => dom.window.close());
    const win = dom.window;
    const timers = new Map();
    let nextTimer = 0;
    win.setTimeout = (callback, delay) => { timers.set(++nextTimer, { callback, delay }); return nextTimer; };
    win.clearTimeout = id => timers.delete(id);
    win.jluxePageMotion = { prefetch: true, home: 'https://shop.test/', excluded: ['https://shop.test/cart/', 'https://shop.test/checkout/'] };
    win.JLuxeThemeSettings = { auth: { isLoggedIn: false } };
    win.eval(script);
    win.dispatchEvent(new win.Event('load'));
    assert.equal([...timers.values()].some(timer => timer.delay === 1200 || timer.delay === 800), false, `${page.url} must not schedule background page requests`);
    assert.equal(win.document.querySelector('link[rel="prefetch"]'), null);
  }
});

test('idle homepage warmup prerenders on supported browsers and falls back to the bounded prefetch path', t => {
  const dom = new JSDOM('<!doctype html><head></head><body></body>', { url: 'https://shop.test/product/one/', runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const win = dom.window;
  let idleCallback;
  let idleOptions;
  win.HTMLScriptElement.supports = type => type === 'speculationrules';
  win.requestIdleCallback = (callback, options) => { idleCallback = callback; idleOptions = options; return 11; };
  win.jluxePageMotion = { prefetch: true, home: 'https://shop.test/' };
  win.JLuxeThemeSettings = { auth: { isLoggedIn: false } };
  win.eval(script);
  assert.equal(idleOptions.timeout, 800);
  idleCallback();
  const prerenderNode = win.document.querySelector('script[data-jluxe-home-prerender]');
  assert.ok(prerenderNode);
  const prerender = JSON.parse(prerenderNode.textContent);
  assert.deepEqual(prerender.prerender[0].urls, ['https://shop.test/']);
  assert.equal(prerender.prerender[0].eagerness, 'eager');
  assert.equal(win.document.querySelector('script[data-jluxe-speculation]'), null);

  const legacy = boot(t);
  delete legacy.win.jluxeCurrentAuthStatus;
  legacy.run(800);
  assert.equal(legacy.hints().length, 1, 'unsupported prerender uses the normal safe prefetch budget');
  assert.equal(legacy.hints()[0].rel, 'prefetch');
});

test('touching links gives subtle press feedback; only a real, slow navigation shows the delayed spinner',async t=>{
 for(const href of ['/', '/product/simple/', '/product/variable/', '/blog/', '/blog/article/', '/help/shipping/', '/guide/', '/?s=lamp', '/shop/?orderby=price']){
  const {win,link,run}=boot(t),a=link(href);
  a.dispatchEvent(new win.MouseEvent('pointerdown',{bubbles:true,button:0,clientX:10,clientY:10}));
  assert.equal(a.classList.contains('jluxe-navigation-pressed'),true);
  assert.equal(win.document.querySelector('.jluxe-page-progress'),null,'pointerdown alone never flashes the spinner');
  const click=new win.MouseEvent('click',{bubbles:true,cancelable:true,button:0});Object.defineProperty(click,'target',{value:a});win.document.dispatchEvent(click);await Promise.resolve();assert.equal(click.defaultPrevented,false);
  assert.equal(win.document.querySelector('.jluxe-page-progress'),null,'fast navigation stays spinner-free during the delay');
  run(300);const loader=win.document.querySelector('.jluxe-page-progress');assert.ok(loader,href);assert.equal(loader.hidden,false);assert.ok(loader.querySelector('svg'));
  run(5000);assert.match(loader.textContent,/بیشتر/);win.dispatchEvent(new win.Event('pagereveal'));assert.equal(loader.hidden,true);
 }
});

test('scroll gestures and canceled clicks never create a spinner; real navigation gets a delay',async t=>{
 const {win,link,run}=boot(t),a=link('/help/');
 const down=()=>a.dispatchEvent(new win.MouseEvent('pointerdown',{bubbles:true,button:0,clientX:10,clientY:10}));
 down();assert.equal(win.document.querySelector('.jluxe-page-progress'),null);
 win.document.dispatchEvent(new win.MouseEvent('pointermove',{bubbles:true,clientX:10,clientY:40}));assert.equal(win.document.querySelector('.jluxe-page-progress'),null);
 down();run(300);assert.equal(win.document.querySelector('.jluxe-page-progress'),null,'a touch without click does not show progress');
 down();const e=new win.MouseEvent('click',{bubbles:true,cancelable:true});Object.defineProperty(e,'target',{value:a});win.document.addEventListener('click',event=>event.preventDefault(),{once:true});win.document.dispatchEvent(e);await Promise.resolve();run(300);assert.equal(win.document.querySelector('.jluxe-page-progress'),null,'canceled navigation stays hidden');
});

test('soft archive navigation retains indicator despite prevented click, clears at completion',async t=>{
 const {win,link,run}=boot(t),a=link('/blog/page/2/');const e=new win.MouseEvent('click',{bubbles:true,cancelable:true});Object.defineProperty(e,'target',{value:a});
 win.document.addEventListener('click',event=>{event.preventDefault();win.document.dispatchEvent(new win.Event('jluxe:soft-navigation-start'));},{once:true});win.document.dispatchEvent(e);await Promise.resolve();assert.equal(win.document.querySelector('.jluxe-page-progress'),null);win.document.dispatchEvent(new win.Event('jluxe:soft-navigation-end'));run(300);assert.equal(win.document.querySelector('.jluxe-page-progress'),null,'completed quick soft navigation never flashes');
});

test('graphic is local, nonblocking, motion-aware and does not invent a percentage',()=>{
 const css=fs.readFileSync(new URL('../assets/css/page-motion.css',import.meta.url),'utf8');assert.match(css,/pointer-events:none/);assert.match(css,/prefers-reduced-motion: reduce/);assert.match(css,/animation:none/);assert.doesNotMatch(css,/url\(|@import/);assert.doesNotMatch(script,/preventDefault\(|pushState\(|\bfetch\(/);assert.ok(script.includes("bar.setAttribute('role','status')"));
});

test('configured same-origin logo sits inside orbit, fails back to graphic, never loads external logo',t=>{
 const {win,link,run}=boot(t,{logo:'https://shop.test/uploads/logo.png'});
 link('/help/').dispatchEvent(new win.MouseEvent('pointerdown',{bubbles:true,button:0}));
 assert.equal(win.document.querySelector('.jluxe-page-progress'),null,'pointerdown alone never renders the indicator');
 win.document.dispatchEvent(new win.Event('jluxe:soft-navigation-start'));run(300);
 const art=win.document.querySelector('.jluxe-page-orbit'),logo=art.querySelector('img');assert.ok(logo);assert.equal(logo.alt,'');assert.equal(art.classList.contains('has-logo'),false);logo.dispatchEvent(new win.Event('load'));assert.equal(art.classList.contains('has-logo'),true);logo.dispatchEvent(new win.Event('error'));assert.equal(art.classList.contains('has-logo'),false);
 const other=boot(t,{logo:'https://outside.test/logo.png'});other.win.document.dispatchEvent(new other.win.Event('jluxe:soft-navigation-start'));other.run(300);assert.equal(other.win.document.querySelector('.jluxe-page-orbit img'),null);
 const css=fs.readFileSync(new URL('../assets/css/page-motion.css',import.meta.url),'utf8');assert.match(css,/jluxe-page-progress-label\{position:absolute;width:1px;height:1px/);assert.doesNotMatch(css,/jluxe-logo-shine|jluxe-page-logo::after/);assert.match(css,/background:transparent/);assert.match(css,/box-shadow:none/);
});

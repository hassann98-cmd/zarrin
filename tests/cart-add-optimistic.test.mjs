import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';

const confirmed = (count) => ({
  items: count ? [{ key: 'confirmed-line', qty: count, maxQty: 9 }] : [],
  itemCount: count,
  subtotalHtml: `confirmed-total-${count}`,
});

test('add-to-cart previews only the count, confirms from the server, and rolls back rejected adds', async (t) => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://shop.test/' });
  const keys = ['window', 'document', 'navigator', 'fetch', 'IS_REACT_ACT_ENVIRONMENT'];
  const saved = keys.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  for (const [key, value] of Object.entries({
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  dom.window.JLuxeThemeSettings = { cart: { ajaxUrl: '/cart-ajax', nonce: 'test', initialCount: 1 } };
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ success: true, data: confirmed(1) }) });
  const api = await import(`../src/lib/use-cart.js?optimistic=${Math.random()}`);
  let root;
  let current;
  t.after(async () => {
    if (root) await act(async () => root.unmount());
    dom.window.close();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  function Consumer() {
    current = api.u();
    return React.createElement('output', null, String(current.snapshot.itemCount));
  }
  root = createRoot(document.getElementById('root'));
  await act(async () => root.render(React.createElement(Consumer)));
  assert.equal(current.snapshot.itemCount, 1);

  await act(async () => {
    window.dispatchEvent(new window.CustomEvent('jluxe:cart-add-pending', {
      detail: { id: 'rejected-add', quantity: 2 },
    }));
  });
  assert.equal(current.snapshot.itemCount, 3, 'header and mini-cart count react immediately to the requested quantity');
  assert.equal(current.snapshot.subtotalHtml, 'confirmed-total-1', 'optimistic state never invents price or totals');
  assert.equal(current.snapshot.items.length, 1, 'the pending product is not inserted as a fake cart row');

  await act(async () => {
    window.dispatchEvent(new window.CustomEvent('jluxe:cart-add-settled', {
      detail: { id: 'rejected-add', snapshot: null },
    }));
  });
  assert.equal(current.snapshot.itemCount, 1, 'a definite rejection removes only its own temporary count');

  await act(async () => {
    window.dispatchEvent(new window.CustomEvent('jluxe:cart-add-pending', {
      detail: { id: 'confirmed-add', quantity: 1 },
    }));
  });
  assert.equal(current.snapshot.itemCount, 2);
  await act(async () => {
    window.dispatchEvent(new window.CustomEvent('jluxe:cart-add-settled', {
      detail: { id: 'confirmed-add', snapshot: confirmed(2) },
    }));
  });
  assert.equal(current.snapshot.itemCount, 2);
  assert.equal(current.snapshot.subtotalHtml, 'confirmed-total-2');
});

test('product-add handler publishes the submitted quantity and settles only with server truth', (t) => {
  const dom = new JSDOM('<form><button class="single_add_to_cart_button">Add</button></form>', {
    url: 'https://shop.test/product/widget', runScripts: 'outside-only',
  });
  t.after(() => dom.window.close());
  const w = dom.window;
  w.JLuxeThemeSettings = { cart: { cartUrl: '/basket/' } };
  const source = readFileSync(new URL('../assets/js/woocommerce.js', import.meta.url), 'utf8');
  const start = source.indexOf('/** Immediate, truthful product-add feedback;');
  const end = source.indexOf('/** Retry a cart request', start);
  assert.ok(start >= 0 && end > start);
  w.eval(source.slice(start, end));
  const events = [];
  w.addEventListener('jluxe:cart-add-pending', (event) => events.push(['pending', event.detail]));
  w.addEventListener('jluxe:cart-add-settled', (event) => events.push(['settled', event.detail]));
  const form = w.document.querySelector('form');
  const button = form.querySelector('button');
  const operation = w.jluxeBeginProductAdd(form, button, new w.URLSearchParams({ quantity: '2' }));
  assert.equal(button.classList.contains('is-loading'), true, 'the clicked button enters loading immediately');
  assert.equal(button.textContent, 'در حال افزودن…');
  assert.equal(events[0][0], 'pending');
  assert.equal(events[0][1].quantity, 2);
  const snapshot = { items: [{ key: 'line', qty: 2 }], itemCount: 2, subtotalHtml: 'server-total' };
  operation.finish('success', 'به سبد اضافه شد ✓', snapshot);
  assert.equal(button.classList.contains('is-loading'), false);
  assert.equal(button.textContent, 'به سبد اضافه شد ✓');
  assert.equal(events[1][0], 'settled');
  assert.equal(events[1][1].id, events[0][1].id);
  assert.equal(events[1][1].snapshot, snapshot);
});

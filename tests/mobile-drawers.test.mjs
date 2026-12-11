import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";
import test from "node:test";
import {
  closeMobileDrawer,
  getActiveMobileDrawer,
  hasMobileDrawerRegistration,
  openMobileDrawer,
  registerMobileDrawer,
  setMobileDrawerScrollLock,
  subscribeMobileDrawerState,
  toggleMobileDrawer,
} from "../src/lib/mobile-drawers.js";

test("rapid cart taps before the asynchronous drawer mounts keep the open request pending", (t) => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>");
  const { window } = dom;
  let opens = 0;
  let closes = 0;
  t.after(() => window.close());

  assert.equal(toggleMobileDrawer("cart", window), "cart");
  assert.equal(toggleMobileDrawer("cart", window), "cart", "a second tap retries the pending request instead of cancelling it");
  assert.equal(getActiveMobileDrawer(window), "cart");

  const unregister = registerMobileDrawer("cart", {
    open: () => opens++,
    close: () => closes++,
  }, window);
  t.after(unregister);
  assert.equal(opens, 1, "the cart opens as soon as its lazy island registers");
  window.document.body.insertAdjacentHTML("beforeend", '<div id="jluxe-cart-drawer-dialog" role="dialog"></div>');
  assert.equal(toggleMobileDrawer("cart", window), null, "after registration the same tap properly closes the visible drawer");
  assert.equal(closes, 1);
});

test("R245 an immediate cart retry after close starts opens the drawer instead of leaving it inactive", (t) => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>");
  const { window } = dom;
  const calls = [];
  const unregister = registerMobileDrawer("cart", {
    open: () => calls.push("open"),
    close: () => calls.push("close"),
  }, window);
  t.after(() => {
    unregister();
    window.close();
  });
  window.document.body.insertAdjacentHTML("beforeend", '<div id="jluxe-cart-drawer-dialog" role="dialog"></div>');

  assert.equal(toggleMobileDrawer("cart", window), "cart");
  assert.equal(toggleMobileDrawer("cart", window), null);
  assert.equal(toggleMobileDrawer("cart", window), "cart");
  assert.equal(getActiveMobileDrawer(window), "cart");
  assert.deepEqual(calls, ["open", "close", "open"]);
});

test("mobile drawer requests survive late mounting and same-drawer requests close the panel", () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>");
  const { window } = dom;
  const states = [];
  let opens = 0;
  let closes = 0;
  const unsubscribeState = subscribeMobileDrawerState((active) => states.push(active), window);

  assert.equal(toggleMobileDrawer("categories", window), "categories");
  assert.equal(getActiveMobileDrawer(window), "categories");
  assert.equal(
    window.document.documentElement.dataset.jluxeMobileDrawer,
    "categories",
  );

  const unregister = registerMobileDrawer(
    "categories",
    { open: () => opens++, close: () => closes++ },
    window,
  );
  assert.equal(opens, 1, "the requested drawer opens when its island mounts");
  window.document.body.insertAdjacentHTML("beforeend", '<div id="jluxe-category-drawer-dialog" role="dialog"></div>');

  assert.equal(toggleMobileDrawer("categories", window), null);
  assert.equal(closes, 1, "a same-drawer toggle request closes the active category panel");
  assert.equal(getActiveMobileDrawer(window), null);
  assert.equal(
    window.document.documentElement.hasAttribute("data-jluxe-mobile-drawer"),
    false,
  );
  assert.deepEqual(states, [null, "categories", null]);

  unregister();
  unsubscribeState();
  window.close();
});

test("category and cart drawers are mutually exclusive and legacy open/close events stay synchronized", (t) => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>");
  const { window } = dom;
  const calls = [];
  const unregisterCategories = registerMobileDrawer(
    "categories",
    { open: () => calls.push("categories:open"), close: () => calls.push("categories:close") },
    window,
  );
  const unregisterCart = registerMobileDrawer(
    "cart",
    { open: () => calls.push("cart:open"), close: () => calls.push("cart:close") },
    window,
  );
  t.after(() => {
    unregisterCategories();
    unregisterCart();
    window.close();
  });

  openMobileDrawer("categories", window);
  assert.equal(getActiveMobileDrawer(window), "categories");
  openMobileDrawer("cart", window);
  assert.equal(getActiveMobileDrawer(window), "cart");
  assert.deepEqual(calls, [
    "categories:open",
    "categories:close",
    "cart:open",
  ]);

  window.dispatchEvent(new window.CustomEvent("jluxe:close-cart"));
  assert.equal(getActiveMobileDrawer(window), null, "the drawer's own close path clears the active navigation state");
  window.dispatchEvent(new window.CustomEvent("jluxe:open-categories"));
  assert.equal(getActiveMobileDrawer(window), "categories", "pre-existing open events remain supported");
  assert.equal(closeMobileDrawer("categories", window), true);
  assert.equal(getActiveMobileDrawer(window), null);
});

test("drawer scroll lock remains active through overlapping exit/entry transitions and restores prior body style", (t) => {
  const dom = new JSDOM("<!doctype html><html><body style='overflow:auto'></body></html>");
  const { window } = dom;
  const { body } = window.document;
  t.after(() => window.close());

  setMobileDrawerScrollLock("cart", true, window);
  assert.equal(body.style.overflow, "hidden");
  setMobileDrawerScrollLock("categories", true, window);
  setMobileDrawerScrollLock("cart", false, window);
  assert.equal(body.style.overflow, "hidden", "one drawer's exit cannot unlock the other drawer");
  setMobileDrawerScrollLock("categories", false, window);
  assert.equal(body.style.overflow, "auto", "the original overflow style is restored after the final close");
});

test("a drawer opened while a modal owns overflow restores the modal's original scroll baseline", (t) => {
  const dom = new JSDOM("<!doctype html><html><body style='overflow:hidden'></body></html>");
  const { window } = dom;
  t.after(() => window.close());
  window.document.body._jluxeModalPreviousOverflow = "";
  window.document.documentElement.setAttribute("data-jluxe-mobile-drawer", "cart");
  setMobileDrawerScrollLock("cart", true, window);
  setMobileDrawerScrollLock("cart", false, window);
  assert.equal(window.document.body.style.overflow, "", "the drawer does not preserve a stale hidden value from the modal it just closed");
  assert.equal(window.document.body._jluxeModalPreviousOverflow, undefined);
});

test('a switch release never opens the cart, but the next intentional cart action is never time-blocked',async(t)=>{
 const fs=await import('node:fs');
 const dom=new JSDOM('<button data-jluxe-mobile-bar-toggle>Switch</button><button id="cart">Cart</button>',{runScripts:'outside-only'});t.after(()=>dom.window.close());const w=dom.window,d=w.document,b=d.querySelector('button');
 w.eval(fs.readFileSync(new URL('../assets/js/storefront-utils.js',import.meta.url),'utf8'));
 w.JLuxeStorefrontUtils.protectDockSwitch(b);let opened=0;registerMobileDrawer('cart',{open:()=>opened++},w);
 const fire=(el,type)=>el.dispatchEvent(new w.MouseEvent(type,{bubbles:true,cancelable:true,button:0,detail:1,clientX:20,clientY:30}));
 fire(b,'pointerdown');fire(b,'pointerup');
 assert.equal(opened,0,'the switch gesture itself does not request a cart drawer');
 assert.equal(getActiveMobileDrawer(w),null);
 assert.equal(openMobileDrawer('cart',w),true,'a deliberate cart action immediately after switching remains available');
 assert.equal(opened,1);assert.equal(getActiveMobileDrawer(w),'cart');
 closeMobileDrawer('cart',w);w.dispatchEvent(new w.CustomEvent('jluxe:open-cart'));assert.equal(opened,2,'legacy open events remain compatible');
 closeMobileDrawer('cart',w);b.click();assert.equal(openMobileDrawer('cart',w),true);
});

test("the shared modal focus trap does not steal the first mobile-navigation tap", (t) => {
  const dom = new JSDOM('<!doctype html><html><body><div id="dialog"><button id="inside">Inside</button></div><nav class="jluxe-mobile-nav"><button id="menu">Menu</button></nav></body></html>', { runScripts: "outside-only", pretendToBeVisual: true });
  const { window } = dom;
  t.after(() => window.close());
  window.eval(fs.readFileSync(new URL("../assets/js/storefront-utils.js", import.meta.url), "utf8"));
  window.JLuxeStorefrontUtils.activateDialog(window.document.getElementById("dialog"), () => {});
  let taps = 0;
  const menu = window.document.getElementById("menu");
  menu.addEventListener("click", () => taps++);
  menu.focus();
  menu.click();
  assert.equal(window.document.activeElement, menu, "focus can leave the dialog for the navigation control");
  assert.equal(taps, 1, "the menu receives the first tap instead of the trap redirecting focus");
});

test("drawer registration and the DOM attribute reconcile stale visual state", (t) => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>");
  const { window } = dom;
  t.after(() => window.close());
  assert.equal(hasMobileDrawerRegistration("cart", window), false);
  const events = [];
  const unregister = registerMobileDrawer("cart", { open: () => events.push("open") }, window);
  assert.equal(hasMobileDrawerRegistration("cart", window), true);
  window.document.documentElement.setAttribute("data-jluxe-mobile-drawer", "cart");
  assert.equal(getActiveMobileDrawer(window), "cart", "actual DOM state wins over stale internal state");
  assert.equal(toggleMobileDrawer("cart", window, null), "cart");
  assert.deepEqual(events, ["open"], "a seemingly closed cart tap opens rather than toggling the visible drawer shut");
  unregister();
});

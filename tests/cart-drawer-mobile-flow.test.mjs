import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";

let caseId = 0;

test("cart drawer item removal and close leave the mobile navigation interactive", async (t) => {
  const dom = new JSDOM(
    '<!doctype html><html><body style="overflow:auto"><div id="nav-root"></div><div id="cart-root"></div><div id="categories-root"></div></body></html>',
    { url: "https://shop.test/store/", pretendToBeVisual: true },
  );
  const { window } = dom;
  const keys = ["window", "document", "requestAnimationFrame", "cancelAnimationFrame", "IS_REACT_ACT_ENVIRONMENT", "fetch"];
  const previous = keys.map((key) => globalThis[key]);
  let cartItems = [{
    key: "product-line-1",
    name: "نمونه کالا",
    url: "/store/product/sample/",
    image: "/sample.jpg",
    qty: 2,
    maxQty: 8,
    variation: "",
    lineTotalHtml: "۱۰۰٬۰۰۰ تومان",
  }];
  const cartSnapshot = () => ({
    items: cartItems,
    itemCount: cartItems.reduce((count, item) => count + item.qty, 0),
    subtotalHtml: cartItems.length ? "۱۰۰٬۰۰۰ تومان" : "۰ تومان",
    coupons: [],
    discountHtml: null,
    freeShipping: null,
    cartUrl: "/store/cart/",
    checkoutUrl: "/store/checkout/",
    shareCartEnabled: false,
    shareCartUrl: "",
  });
  Object.assign(globalThis, {
    window,
    document: window.document,
    requestAnimationFrame: window.requestAnimationFrame.bind(window),
    cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
    IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (_url, options) => {
      const fields = new URLSearchParams(options.body);
      if (fields.get("op") === "remove") cartItems = [];
      if (fields.get("op") === "update_qty") {
        const item = cartItems.find((entry) => entry.key === fields.get("key"));
        if (item) item.qty = Number(fields.get("qty"));
        cartItems = cartItems.filter((item) => item.qty > 0);
      }
      return new Response(JSON.stringify({ success: true, data: cartSnapshot() }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  window.JLuxeThemeSettings = {
    urls: {
      home: "/store/",
      shop: "/store/shop/",
      cart: "/store/cart/",
      checkout: "/store/checkout/",
      dashboard: "/store/account/",
      login: "/store/login/",
      track_order: "/store/track-order/",
    },
    cart: { ajaxUrl: "/store/wp-admin/admin-ajax.php", nonce: "test-nonce", initialCount: 1 },
    mobile: {
      nav_items: [
        { id: "shop", enabled: true, label: "دسته‌بندی‌ها", icon: "grid" },
        { id: "cart", enabled: true, label: "سبد خرید", icon: "cart" },
      ],
      nav_style: {},
    },
    megaMenu: { categories: [] },
  };
  t.after(async () => {
    for (const root of roots.reverse()) await act(async () => root.unmount());
    window.close();
    keys.forEach((key, index) => {
      if (previous[index] === undefined) delete globalThis[key];
      else globalThis[key] = previous[index];
    });
  });

  const React = await import("react");
  const { act } = React;
  const { createRoot } = await import("react-dom/client");
  const { default: MiniCart } = await import(`../src/islands/MiniCart.js?cart-drawer-flow=${++caseId}`);
  const { default: MobileNav } = await import(`../src/islands/MobileNav.js?cart-drawer-flow=${caseId}`);
  const { default: CategoryDrawer } = await import(`../src/islands/CategoryDrawer.js?cart-drawer-flow=${caseId}`);
  const roots = [
    createRoot(window.document.getElementById("nav-root")),
    createRoot(window.document.getElementById("cart-root")),
    createRoot(window.document.getElementById("categories-root")),
  ];
  await act(async () => {
    roots[0].render(React.createElement(MobileNav));
    roots[1].render(React.createElement(MiniCart));
    roots[2].render(React.createElement(CategoryDrawer));
  });

  const tap = (element) => element.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
  const waitForDrawerTransition = () => act(async () => new Promise((resolve) => window.setTimeout(resolve, 340)));
  const cartToggle = window.document.querySelector('[data-jluxe-drawer-toggle="cart"]');
  assert.ok(cartToggle, "the mounted mobile cart action is present");
  await act(async () => tap(cartToggle));
  await waitForDrawerTransition();
  assert.equal(window.document.documentElement.getAttribute("data-jluxe-mobile-drawer"), "cart");
  assert.ok(window.document.querySelector("#jluxe-cart-drawer-dialog")?.textContent.includes("نمونه کالا"), "the server cart item renders in the drawer");
  assert.equal(window.document.querySelector("[data-jluxe-cart-icon-mobile] > span")?.textContent, "2", "mobile navigation starts with the confirmed cart count");

  await act(async () => tap(window.document.querySelector('[aria-label="افزایش تعداد"]')));
  await act(async () => new Promise((resolve) => window.setTimeout(resolve, 240)));
  assert.match(window.document.querySelector("#jluxe-cart-drawer-dialog").textContent, /۳/, "quantity controls remain usable and render the confirmed updated quantity");
  assert.equal(window.document.querySelector("[data-jluxe-cart-icon-mobile] > span")?.textContent, "3", "the mobile cart badge follows the completed cart mutation");
  await act(async () => tap(window.document.querySelector('[aria-label="کاهش تعداد"]')));
  await act(async () => new Promise((resolve) => window.setTimeout(resolve, 240)));
  assert.match(window.document.querySelector("#jluxe-cart-drawer-dialog").textContent, /۲/, "decreasing quantity remains functional too");
  assert.equal(window.document.querySelector("[data-jluxe-cart-icon-mobile] > span")?.textContent, "2", "the count badge returns to the server-confirmed quantity");
  await act(async () => tap(window.document.querySelector('[aria-label="کاهش تعداد"]')));
  await act(async () => new Promise((resolve) => window.setTimeout(resolve, 240)));
  assert.match(window.document.querySelector("#jluxe-cart-drawer-dialog").textContent, /۱/);
  assert.equal(window.document.querySelectorAll('#jluxe-cart-drawer-dialog [aria-label="حذف از سبد خرید"]').length, 1, "quantity one shows a single deletion control in the quantity stepper and hides the duplicate row X");

  await act(async () => tap(window.document.querySelector('[aria-label="حذف از سبد خرید"]')));
  await act(async () => new Promise((resolve) => window.setTimeout(resolve, 240)));
  assert.equal(window.document.querySelector("#jluxe-cart-drawer-dialog")?.textContent.includes("نمونه کالا"), false, "removing the item updates the live drawer contents");

  await act(async () => tap(window.document.querySelector('[aria-label="بستن سبد خرید"]')));
  await waitForDrawerTransition();
  assert.equal(window.document.documentElement.hasAttribute("data-jluxe-mobile-drawer"), false, "closing the cart clears the shared drawer state");
  assert.equal(window.document.body.style.overflow, "auto", "closing the drawer restores the body's prior scroll style");
  assert.equal(window.document.querySelector("#jluxe-cart-drawer-dialog"), null, "the finished exit transition removes the overlay portal");

  const categoryToggle = window.document.querySelector('[data-jluxe-drawer-toggle="categories"]');
  await act(async () => tap(categoryToggle));
  assert.equal(window.document.documentElement.getAttribute("data-jluxe-mobile-drawer"), "categories", "the next mobile menu tap opens categories after cart removal and close");
  assert.ok(window.document.querySelector("#jluxe-category-drawer-dialog"));

  await act(async () => tap(window.document.querySelector(".jluxe-mobile-drawer-backdrop")));
  await waitForDrawerTransition();
  await act(async () => tap(window.document.querySelector('[data-jluxe-drawer-toggle="cart"]')));
  assert.equal(window.document.documentElement.getAttribute("data-jluxe-mobile-drawer"), "cart", "the cart remains reachable after closing categories by backdrop");
});

import { mountIsland } from "./islands.js";

const VIEW_SELECTOR = "[data-jluxe-journey-content][data-route-content]";
const ROUTE_CLASS_NAMES = ["woocommerce-cart", "woocommerce-checkout", "woocommerce-order-received"];
const SCRIPT_HANDLE_PATTERN = /^(?:wc-|woocommerce|jluxe-checkout|checkout-|checkout_|wc_)/i;

function isOrderResult(url) {
  return /order-received/i.test(url.pathname) || url.searchParams.has("order-received");
}

function routeScriptRelevant(script, gatewaySlugs) {
  const id = String(script.id || "");
  const src = String(script.getAttribute("src") || "");
  if (/^(?:jluxe-main|vite-client|main-js)/i.test(id) || /@vite\/client|\/assets\/compiled\/assets\/main-/i.test(src)) return false;
  if (SCRIPT_HANDLE_PATTERN.test(id)) return true;
  const identity = `${id} ${src}`.toLowerCase();
  return gatewaySlugs.some((slug) => slug && identity.includes(slug));
}

function checkoutGatewaySlugs(doc) {
  return [...doc.querySelectorAll('form.checkout input[name="payment_method"]')]
    .map((input) => String(input.value || "").toLowerCase())
    .filter(Boolean);
}

function hasLoadedSource(doc, src) {
  const expected = new URL(src, doc.baseURI).href;
  return [...doc.querySelectorAll("script[src]")].some((script) => {
    try { return new URL(script.src, doc.baseURI).href === expected; } catch { return false; }
  });
}

function loadScript(doc, source) {
  if (source.src && hasLoadedSource(document, source.src)) return Promise.resolve();
  if (source.id && document.getElementById(source.id)) return Promise.resolve();
  const script = document.createElement("script");
  for (const attribute of source.attributes) {
    if (attribute.name === "src" || attribute.name === "async" || attribute.name === "defer") continue;
    script.setAttribute(attribute.name, attribute.value);
  }
  if (source.id) script.id = source.id;
  if (source.src) {
    script.src = new URL(source.src, doc.baseURI).href;
    script.async = false;
    return new Promise((resolve, reject) => {
      script.addEventListener("load", resolve, { once: true });
      script.addEventListener("error", () => reject(new Error(`Checkout dependency failed: ${source.id || source.src}`)), { once: true });
      document.head.append(script);
    });
  }
  const type = source.getAttribute("type") || "";
  if (type && !["text/javascript", "application/javascript"].includes(type)) return Promise.resolve();
  script.textContent = source.textContent;
  document.head.append(script);
  return Promise.resolve();
}

async function loadCheckoutResources(doc) {
  for (const link of doc.querySelectorAll('link[rel="stylesheet"][href]')) {
    const href = new URL(link.href, doc.baseURI).href;
    const exists = [...document.querySelectorAll('link[rel="stylesheet"][href]')]
      .some((current) => current.href === href);
    if (exists || !/woocommerce|checkout|select2/i.test(`${link.id} ${href}`)) continue;
    const copy = document.createElement("link");
    for (const attribute of link.attributes) copy.setAttribute(attribute.name, attribute.value);
    copy.href = href;
    document.head.append(copy);
  }

  const gateways = checkoutGatewaySlugs(doc);
  for (const script of doc.scripts) {
    if (!routeScriptRelevant(script, gateways)) continue;
    await loadScript(doc, script);
  }
  if (window.wc_checkout_params) window.wc_checkout_params.is_checkout = 1;
}

function mountCheckoutIslands(view) {
  view.querySelectorAll('[data-jluxe-island="checkout-auth"]').forEach((element) => {
    if (element.dataset.jluxeMounted) return;
    element.dataset.jluxeMounted = "true";
    mountIsland(element, () => import("../islands/CheckoutAuth.jsx"));
  });
}

function setBodyRoute(route) {
  ROUTE_CLASS_NAMES.forEach((className) => document.body.classList.remove(className));
  if (route === "cart") document.body.classList.add("woocommerce-cart");
  if (route === "checkout") document.body.classList.add("woocommerce-checkout");
  if (route === "thankyou") document.body.classList.add("woocommerce-checkout", "woocommerce-order-received");
}

function pushRoute(root, route, url, replace = false) {
  const state = { ...(history.state || {}), jluxeCheckoutRoute: route };
  if (replace) history.replaceState(state, "", url);
  else history.pushState(state, "", url);
  root.dataset.route = route;
  setBodyRoute(route);
  window.dispatchEvent(new CustomEvent("jluxe:checkout-route", { detail: { route } }));
}

/** Add a parsed, server-rendered WooCommerce route while keeping the React root alive. */
function addView(sourceView, route, views, activeView) {
  const existing = views.get(route);
  if (existing) return existing;
  const view = document.createElement("div");
  view.className = sourceView.className;
  view.dataset.jluxeJourneyContent = "";
  view.dataset.routeContent = route;
  view.innerHTML = sourceView.innerHTML;
  view.hidden = true;
  view.style.display = "none";
  activeView.after(view);
  views.set(route, view);
  return view;
}

/**
 * Mount the browser-history bridge for the Woo cart/checkout/thank-you views.
 * Server-rendered templates and WooCommerce's own submit/AJAX handlers remain
 * authoritative; this only swaps their same-origin HTML between internal routes.
 */
export function mountCheckoutSpa(root, initialRoute) {
  if (!root || root.dataset.jluxeSpaMounted === "true") return () => {};
  root.dataset.jluxeSpaMounted = "true";
  const views = new Map([...document.querySelectorAll(VIEW_SELECTOR)].map((view) => [view.dataset.routeContent, view]));
  const titles = new Map([[initialRoute, document.title]]);
  let activeRoute = initialRoute;
  let activeView = views.get(activeRoute) || document.querySelector(VIEW_SELECTOR);
  if (!activeView) return () => {};
  const cartUrl = root.dataset.cartUrl || [...document.querySelectorAll('a[href]')]
    .find((link) => /cart|basket|سبد/i.test(`${link.href} ${link.textContent}`))?.href || location.href;
  let navigationPending = false;
  let disposed = false;

  const showRoute = (route, url, replaceHistory = false) => {
    const view = views.get(route);
    if (!view) return false;
    views.forEach((node, key) => {
      const hidden = key !== route;
      node.hidden = hidden;
      node.style.display = hidden ? "none" : "";
    });
    activeRoute = route;
    activeView = view;
    if (titles.has(route)) document.title = titles.get(route);
    if (url) pushRoute(root, route, url, replaceHistory);
    else {
      root.dataset.route = route;
      setBodyRoute(route);
      window.dispatchEvent(new CustomEvent("jluxe:checkout-route", { detail: { route } }));
    }
    return true;
  };

  const handleGatewaySuccess = (event, result) => {
    if (!result?.redirect) return;
    let destination;
    try { destination = new URL(result.redirect, window.location.href); } catch { return; }
    if (destination.origin !== window.location.origin || !isOrderResult(destination)) return;
    const samePage = new URL(window.location.href);
    samePage.hash = `jluxe-order-result=${encodeURIComponent(destination.href)}`;
    result.redirect = samePage.href;
  };

  const bindGatewayResult = () => {
    const $ = window.jQuery;
    const form = document.querySelector("form.checkout");
    if (!$ || !form || form.dataset.jluxeSpaResultBound === "true") return;
    form.dataset.jluxeSpaResultBound = "true";
    $(form).on("checkout_place_order_success.jluxeCheckoutSpa", handleGatewaySuccess);
  };

  const renderResponseRoute = async (url, route, replaceHistory = false) => {
    const response = await fetch(url.href, { credentials: "same-origin", headers: { "X-Requested-With": "XMLHttpRequest" } });
    if (!response.ok) throw new Error(`Checkout route returned ${response.status}`);
    const html = await response.text();
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const targetView = parsed.querySelector(`${VIEW_SELECTOR}[data-route-content="${route}"]`);
    if (!targetView) throw new Error(`The ${route} view marker is missing from the WooCommerce response`);

    const view = addView(targetView, route, views, activeView);
    if (views.get(route) === view && view !== targetView) view.innerHTML = targetView.innerHTML;
    if (parsed.title) titles.set(route, parsed.title);
    showRoute(route, url.href, replaceHistory);
    if (route === "checkout") {
      await loadCheckoutResources(parsed);
      mountCheckoutIslands(view);
      bindGatewayResult();
      const $ = window.jQuery;
      if ($) $(document.body).trigger("init_checkout");
      window.dispatchEvent(new CustomEvent("jluxe:checkout-mounted", { detail: { view } }));
    }
    if (route === "thankyou") {
      mountCheckoutIslands(view);
      window.dispatchEvent(new CustomEvent("jluxe:checkout-result", { detail: { view } }));
    }
    window.scrollTo({ top: 0, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const checkoutHref = () => root.dataset.checkoutUrl || document.querySelector(".cart_totals .checkout-button")?.href || "";

  const onDocumentClick = (event) => {
    const checkoutLink = event.target.closest?.(".cart_totals .checkout-button");
    if (checkoutLink && activeRoute === "cart" && checkoutLink.origin === window.location.origin && !event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) {
      event.preventDefault();
      if (navigationPending) return;
      navigationPending = true;
      const href = checkoutHref() || checkoutLink.href;
      renderResponseRoute(new URL(href, window.location.href), "checkout").catch(() => { window.location.assign(href); })
        .finally(() => { navigationPending = false; });
      return;
    }

    const cartLink = event.target.closest?.('a[href]');
    if (!cartLink || !["checkout", "thankyou"].includes(activeRoute) || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    let destination;
    try { destination = new URL(cartLink.href, window.location.href); } catch { return; }
    const cart = new URL(cartUrl, window.location.href);
    if (destination.origin !== cart.origin || destination.pathname !== cart.pathname || destination.search) return;
    event.preventDefault();
    if (navigationPending) return;
    navigationPending = true;
    renderResponseRoute(destination, "cart").catch(() => { window.location.assign(destination.href); })
      .finally(() => { navigationPending = false; });
  };

  const onHashChange = () => {
    const match = /^#jluxe-order-result=(.*)$/.exec(window.location.hash);
    if (!match || navigationPending) return;
    let destination;
    try { destination = new URL(decodeURIComponent(match[1]), window.location.href); } catch { return; }
    if (destination.origin !== window.location.origin || !isOrderResult(destination)) return;
    navigationPending = true;
    renderResponseRoute(destination, "thankyou", true).catch(() => { window.location.assign(destination.href); })
      .finally(() => { navigationPending = false; });
  };

  const onPopState = (event) => {
    const route = event.state?.jluxeCheckoutRoute;
    if (route && views.has(route)) {
      showRoute(route);
      return;
    }
    let current;
    let cart;
    try { current = new URL(window.location.href); cart = new URL(cartUrl, window.location.href); } catch { return; }
    if (current.origin === cart.origin && current.pathname === cart.pathname && views.has("cart")) showRoute("cart");
    else if (activeRoute === "checkout" && views.has("checkout")) showRoute("checkout");
  };

  document.addEventListener("click", onDocumentClick, true);
  window.addEventListener("hashchange", onHashChange);
  window.addEventListener("popstate", onPopState);
  bindGatewayResult();
  onHashChange();

  return () => {
    if (disposed) return;
    disposed = true;
    document.removeEventListener("click", onDocumentClick, true);
    window.removeEventListener("hashchange", onHashChange);
    window.removeEventListener("popstate", onPopState);
    const form = document.querySelector("form.checkout");
    if (form && window.jQuery) window.jQuery(form).off(".jluxeCheckoutSpa");
    delete root.dataset.jluxeSpaMounted;
  };
}

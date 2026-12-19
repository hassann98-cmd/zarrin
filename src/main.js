import { scheduleResponsiveIsland } from "./lib/responsive-island.js";
import {
  markLiteDevice,
  mountIsland,
  startSmoothScrolling,
} from "./lib/islands.js";
import { setupAuthNavigation } from "./lib/auth-navigation.js";
markLiteDevice(window);
document.addEventListener("click", (event) => {
  const button = event.target.closest(".jluxe-archive-description__toggle");
  if (!button) return;
  const box = button.closest(".jluxe-archive-description");
  const expanded = button.getAttribute("aria-expanded") === "true";
  box.classList.toggle("is-collapsed", expanded);
  box.classList.toggle("is-open", !expanded);
  button.setAttribute("aria-expanded", String(!expanded));
  button.textContent = expanded ? "نمایش بیشتر" : "نمایش کمتر";
});

setupAuthNavigation(window);
import "./styles/storefront.css";
// Bundle the WordPress theme stylesheet here too, so it shares the compiled
// CSS request instead of creating a second render-blocking stylesheet request.
import "../style.css";
import "./styles/sitewide-design.css";

// In development the route/variant CSS is loaded after the shared stylesheet,
// matching production's conditional stylesheet dependencies and cascade order.
if (import.meta.env.DEV) {
  const assetConfig = window.JLUXEAssetConfig || {};
  const devStyles = [];
  if (assetConfig.context === "home") {
    devStyles.push(import("./styles/route-home.css"));
  }
  if (["shop", "search"].includes(assetConfig.context)) {
    devStyles.push(import("./styles/catalog-filter-chips.css"));
  }
  if (assetConfig.context === "product") {
    devStyles.push(import("./styles/route-product.css"));
  } else if (assetConfig.context === "cart" || assetConfig.context === "checkout") {
    devStyles.push(import("./styles/route-cart-checkout.css"));
  } else if (assetConfig.context === "account") {
    devStyles.push(import("./styles/route-account-auth.css"));
  }
  if (assetConfig.premiumChrome || assetConfig.visualVariant === "canva_home") {
    devStyles.push(import("./styles/design-variants.css"));
  }
  if (assetConfig.visualVariant === "canva_home") {
    devStyles.push(import("./styles/variant-canva-home.css"));
  } else if (assetConfig.visualVariant === "neumorphism") {
    devStyles.push(import("./styles/neumorphism-refinements.css"));
  } else if (assetConfig.visualVariant === "warm_sage_walnut") {
    devStyles.push(import("./styles/variant-warm-sage-walnut.css"));
  }
  if (devStyles.length) Promise.all(devStyles).catch((error) => console.error("[jluxe] route CSS failed to load", error));
}
import { setupPwa } from "./lib/pwa.js";
// R88 — PWAِ امن: ثبت بعد از load؛ هیچ HTMLی کش نمی‌شود (inc/pwa.php).
setupPwa(window, window.JLuxeThemeSettings?.pwa);
// Keep the configurable categories panel and click-only controls outside the
// initial shell; MegaMenu requests these chunks only when the menu is engaged.
window.JLuxeMegaMenuChunks = {
  clickToggle: () => import("./islands/MegaMenuClickToggle.js"),
  panel: () => import("./islands/MegaMenuPanel.js"),
};
// Search discovery and its local-history helpers are fetched only on search focus.
window.JLuxeSearchDiscovery = () => import("./islands/SearchDiscovery.js");
const islands = {
  footer: () => import("./islands/Footer.js"),
  "header-logo": () =>
    import("./islands/Header.js").then((m) => ({ default: m.BrandLogo })),
  "header-mobile-search": () =>
    import("./islands/Header.js").then((m) => ({ default: m.MobileHeaderSearch })),
  "header-actions": () => import("./islands/Header.js"),
  "mega-menu": () => import("./islands/MegaMenu.js"),
  "mini-cart": () => import("./islands/MiniCart.js"),
  "category-drawer": () => import("./islands/CategoryDrawer.js"),
  "mobile-nav": () => import("./islands/MobileNav.js"),
  "mobile-nav-floating": () => import("./islands/FloatingMobileNav.js"),
  "ai-assistant": () => import("./islands/AiAssistant.js"),
  "auth-page": () => import("./islands/AuthPage.jsx"),
  "categories-browser": () => import("./islands/CategoriesBrowser.js"),
};
// R88 — Lenis فقط روی دستگاهِ دارای ماوس، به‌صورتِ chunkِ جدا و بعد از بیکار شدنِ مرورگر.
const whenIdle = window.requestIdleCallback
  ? (cb) => window.requestIdleCallback(cb, { timeout: 2500 })
  : (cb) => setTimeout(cb, 200);
const pageContext = window.JLUXEAssetConfig?.context || "";
const isCartOrCheckout = ["cart", "checkout"].includes(pageContext)
  || document.body.classList.contains("woocommerce-cart")
  || document.body.classList.contains("woocommerce-checkout");
if (!isCartOrCheckout) {
  whenIdle(() =>
    startSmoothScrolling(window, () =>
      import("lenis").then((module) => module.default),
    ),
  );
}
for (const element of document.querySelectorAll("[data-jluxe-island]")) {
  const name = element.dataset.jluxeIsland;
  if (["cart", "checkout"].includes(window.JLUXEAssetConfig?.context) && name === "footer") continue;
  const load = islands[name];
  if (!load) continue;
  if (name === "ai-assistant") {
    // The optional floating support UI is not part of first paint. Skip its
    // chunk entirely when disabled; when enabled, fetch/mount it after eager
    // content (especially the LCP image) has finished loading.
    if (!window.JLuxeThemeSettings?.aiAssistant?.enabled) continue;
    const mountAssistant = () => mountIsland(element, load);
    if (document.readyState === "complete") window.setTimeout(mountAssistant, 0);
    else window.addEventListener("load", mountAssistant, { once: true });
    continue;
  }
  if (name !== "footer" || !("IntersectionObserver" in window)) {
    scheduleResponsiveIsland(element, () => mountIsland(element, load), window);
    continue;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        mountIsland(element, load);
      }
    },
    { rootMargin: "1200px 0px" },
  );
  // R88 — ریشهٔ آیلند داخلِ پوستهٔ سمتِ سرورِ فوتر خالی (بدونِ ارتفاع) است؛ خودِ فوتر مشاهده می‌شود.
  observer.observe(element.closest("[data-jluxe-footer]") || element);
}

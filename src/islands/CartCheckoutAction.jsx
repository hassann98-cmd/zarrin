import React, { useCallback, useEffect, useState } from "react";
import CheckoutJourney from "./CheckoutJourney.jsx";

function amountText(route) {
  const selector = route === "cart" ? "[data-jluxe-cart-total]" : "[data-jluxe-order-total-value]";
  return document.querySelector(selector)?.textContent?.trim() || "";
}

function actionElement(route) {
  return route === "cart"
    ? document.querySelector(".cart_totals .checkout-button")
    : document.getElementById("place_order");
}

function isKeyboardLikelyOpen(win) {
  const active = win.document.activeElement;
  if (active?.matches?.("input, textarea, select, [contenteditable='true']")) return true;
  const viewport = win.visualViewport;
  return Boolean(viewport && win.innerHeight - viewport.height > 120);
}

export default function CartCheckoutAction({ root }) {
  const [route, setRoute] = useState(() => ["cart", "checkout", "thankyou"].includes(root?.dataset.route)
    ? root.dataset.route
    : "checkout");
  const [total, setTotal] = useState(() => amountText(route));
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hasAction, setHasAction] = useState(() => Boolean(actionElement(route)));

  const refresh = useCallback(() => {
    setTotal(amountText(route));
    const action = actionElement(route);
    setHasAction(Boolean(action));
    const mobile = window.matchMedia?.("(max-width: 1023px)").matches ?? window.innerWidth <= 1023;
    const actionVisible = action && action.getClientRects().length && (() => {
      const rect = action.getBoundingClientRect();
      return rect.top < window.innerHeight && rect.bottom > 0;
    })();
    const shouldShow = mobile && Boolean(action) && !actionVisible && !isKeyboardLikelyOpen(window);
    setVisible(shouldShow);
    document.body.classList.toggle("jluxe-mobile-action-visible", shouldShow);
  }, [route]);

  useEffect(() => {
    let cancelled = false;
    let unmount;
    import("../lib/checkout-spa.js")
      .then(({ mountCheckoutSpa }) => {
        if (!cancelled) unmount = mountCheckoutSpa(root, root.dataset.route || route);
      })
      .catch(() => {}); // Native route links remain usable if the optional bridge chunk fails.
    return () => {
      cancelled = true;
      unmount?.();
    };
  }, [root]);

  useEffect(() => {
    const onRoute = (event) => {
      const nextRoute = event.detail?.route;
      if (["cart", "checkout", "thankyou"].includes(nextRoute)) setRoute(nextRoute);
    };
    window.addEventListener("jluxe:checkout-route", onRoute);
    return () => window.removeEventListener("jluxe:checkout-route", onRoute);
  }, []);

  useEffect(() => {
    const update = () => refresh();
    const observer = new MutationObserver(update);
    const observedTotals = route === "cart"
      ? document.querySelector(".cart_totals")
      : document.querySelector("#order_review");
    if (observedTotals) observer.observe(observedTotals, { childList: true, subtree: true, characterData: true });
    const onFocusOut = () => window.setTimeout(update, 120);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    document.addEventListener("focusin", update, true);
    document.addEventListener("focusout", onFocusOut, true);
    window.visualViewport?.addEventListener("resize", update, { passive: true });
    window.visualViewport?.addEventListener("scroll", update, { passive: true });
    const $ = window.jQuery;
    if ($) {
      $(document.body).on("updated_cart_totals.jluxeMobileAction updated_checkout.jluxeMobileAction checkout_error.jluxeMobileAction", update);
      $(document.body).on("checkout_error.jluxeMobileAction", () => setBusy(false));
    }
    window.setTimeout(update, 0);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      document.removeEventListener("focusin", update, true);
      document.removeEventListener("focusout", onFocusOut, true);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
      if ($) $(document.body).off(".jluxeMobileAction");
      document.body.classList.remove("jluxe-mobile-action-visible");
    };
  }, [refresh]);

  useEffect(() => {
    if (!visible || !hasAction) return undefined;
    const action = actionElement(route);
    if (!action || !("IntersectionObserver" in window)) return undefined;
    const observer = new IntersectionObserver(refresh, { threshold: 0.08 });
    observer.observe(action);
    return () => observer.disconnect();
  }, [hasAction, refresh, route, visible]);

  const proceed = () => {
    const action = actionElement(route);
    if (!action || action.disabled || busy) return;
    if (route === "checkout") setBusy(true);
    action.click();
    if (route === "checkout") {
      window.setTimeout(() => {
        if (!document.querySelector("form.checkout.processing")) setBusy(false);
      }, 1800);
    }
  };

  return (
    <>
      <CheckoutJourney root={root} />
      {visible && hasAction && (
        <aside className="jluxe-mobile-action" dir="rtl" aria-label={route === "cart" ? "ادامه خرید" : "ثبت سفارش"}>
          <div className="jluxe-mobile-action__amount">
            <span className="jluxe-mobile-action__label">مبلغ قابل پرداخت</span>
            <strong className="jluxe-mobile-action__total" aria-live="polite" aria-atomic="true">{total || "—"}</strong>
          </div>
          <button
            className="jluxe-mobile-action__button"
            type="button"
            onClick={proceed}
            disabled={busy}
            aria-busy={busy}
          >
            {busy && <span className="jluxe-mobile-action__spinner" aria-hidden="true" />}
            <span>{route === "cart" ? "ادامه و تکمیل خرید" : "پرداخت و ثبت سفارش"}</span>
          </button>
        </aside>
      )}
    </>
  );
}

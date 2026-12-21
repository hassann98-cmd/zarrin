(() => {
  "use strict";
  const boot = () => {
const fa = (value) => String(value).replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
const getModal = () => document.querySelector("[data-jluxe-cancel-modal]");
const getToast = () => document.querySelector("[data-jluxe-toast]");
let sourceForm = null;
let previousFocus = null;
let toastTimer = 0;

function announce(message) {
  let toast = getToast();
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "jluxe-pending-toast";
    toast.dataset.jluxeToast = "";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.append(toast);
  }
  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toast.hidden = true; }, 4200);
}

function closeModal() {
  const modal = getModal();
  if (!modal) return;
  modal.hidden = true;
  document.body.classList.remove("jluxe-pending-modal-open");
  if (previousFocus?.isConnected) previousFocus.focus();
  sourceForm = null;
}

function openModal(form) {
  const modal = getModal();
  if (!modal) return false;
  sourceForm = form;
  previousFocus = document.activeElement;
  modal.hidden = false;
  document.body.classList.add("jluxe-pending-modal-open");
  modal.querySelector("[data-jluxe-modal-choice='restore']")?.focus();
  return true;
}

function submitNative(form, action) {
  const actionField = form.querySelector('input[name="action"]');
  if (actionField) actionField.value = action;
  const preserveForm = action === "jluxe_cancel_unpaid_order" && form.dataset.preserveForm;
  let preserveField = form.querySelector('input[name="preserve_form"]');
  if (preserveForm && !preserveField) {
    preserveField = document.createElement("input");
    preserveField.type = "hidden";
    preserveField.name = "preserve_form";
    form.append(preserveField);
  }
  if (preserveField) {
    if (preserveForm) preserveField.value = "1";
    else preserveField.remove();
  }
  window.HTMLFormElement.prototype.submit.call(form);
}

async function submitAjax(form, actionOverride = "") {
  const data = new FormData(form);
  const actionField = data.get("action");
  const action = actionOverride || actionField;
  if (!action) return;
  const requestAction = action.replace(/^wp_ajax_/, "");
  data.set("action", requestAction);
  if (requestAction === "jluxe_cancel_unpaid_order" && form.dataset.preserveForm) data.set("preserve_form", "1");
  else data.delete("preserve_form");
  if (!window.fetch) {
    submitNative(form, requestAction);
    return;
  }
  const buttons = [...form.querySelectorAll("button[type='submit']")];
  buttons.forEach((button) => { button.disabled = true; button.setAttribute("aria-busy", "true"); });
  try {
    const response = await fetch(getModal()?.dataset.ajaxUrl || form.action.replace("admin-post.php", "admin-ajax.php"), {
      method: "POST", body: data, credentials: "same-origin", cache: "no-store", headers: { "X-Requested-With": "XMLHttpRequest", Accept: "application/json" },
    });
    let payload;
    try { payload = await response.json(); } catch { throw new TypeError("پاسخ سرور قابل‌خواندن نبود؛ دوباره تلاش کنید."); }
    if (!response.ok || !payload.success) throw new Error(payload?.data?.message || "انجام درخواست ممکن نشد.");
    const result = payload.data || {};
    announce(result.message || "درخواست انجام شد.");
    if (result.redirect) {
      window.location.assign(result.redirect);
      return;
    }
    const container = form.closest("[data-jluxe-preserve-checkout]");
    if (container) container.remove();
    else if (result.order_id) {
      const card = form.closest("[data-jluxe-pending-order]") || form.closest(".jluxe-pending-order-action-box");
      if (card) card.classList.add("is-dismissing");
      window.setTimeout(() => {
        if (!card?.isConnected) return;
        const dashboard = card.closest("[data-jluxe-pending-dashboard]");
        card.remove();
        if (dashboard && !dashboard.querySelector("details")) dashboard.remove();
      }, 260);
    }
  } catch (error) {
    if (error instanceof TypeError || error instanceof SyntaxError) {
      // If the AJAX route is unreachable or returns a non-JSON error page, fall
      // back to the authenticated admin-post endpoint rather than swallowing the action.
      submitNative(form, requestAction);
      return;
    }
    announce(error instanceof Error ? error.message : "ارتباط برقرار نشد؛ دوباره تلاش کنید.");
  } finally {
    buttons.forEach((button) => { button.disabled = false; button.removeAttribute("aria-busy"); });
  }
}

document.addEventListener("submit", (event) => {
  const form = event.target.closest("[data-jluxe-action-form], [data-jluxe-cancel-form]");
  if (!form) return;
  if (form.hasAttribute("data-jluxe-cancel-form") && !form.dataset.modalConfirmed) {
    if (openModal(form)) event.preventDefault();
    return;
  }
  if (!getModal() || !window.fetch) return;
  event.preventDefault();
  form.dataset.modalConfirmed = "";
  submitAjax(form);
});

document.addEventListener("click", (event) => {
  const close = event.target.closest("[data-jluxe-modal-close]");
  if (close && getModal()) { closeModal(); return; }
  const choice = event.target.closest("[data-jluxe-modal-choice]");
  if (!choice || !sourceForm) return;
  const action = choice.dataset.jluxeModalChoice === "restore" ? "jluxe_cancel_and_restore_cart" : "jluxe_cancel_unpaid_order";
  const form = sourceForm;
  closeModal();
  submitAjax(form, action);
});

document.addEventListener("keydown", (event) => {
  const modal = getModal();
  if (!modal || modal.hidden) return;
  if (event.key === "Escape") { event.preventDefault(); closeModal(); return; }
  if (event.key !== "Tab") return;
  const focusable = [...modal.querySelectorAll("button:not([disabled]), a[href], [tabindex='0']")];
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable.at(-1);
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
});

function initializeOrderPayGateways() {
  const review = document.querySelector("#order_review");
  if (!review) return;
  const radios = [...review.querySelectorAll('input[name="payment_method"]')];
  if (!radios.length) return;
  const page = review.closest(".jluxe-pending-pay-page");
  const orderPayExpired = () => {
    const expires = Number(page?.querySelector("[data-jluxe-countdown][data-expires]")?.dataset.expires || 0);
    return page?.dataset.jluxeExpired === "1" || (expires > 0 && expires <= Math.floor(Date.now() / 1000));
  };

  const syncPaymentBoxes = () => {
    const selected = radios.find((radio) => radio.checked);
    radios.forEach((radio) => {
      const row = radio.closest("li") || radio.parentElement;
      const box = row?.querySelector(".payment_box");
      row?.classList.toggle("is-selected", radio.checked);
      if (!box) return;
      box.hidden = radio !== selected;
      box.style.display = radio === selected ? "block" : "none";
    });
  };

  radios.forEach((radio) => {
    radio.setAttribute("aria-required", "true");
    radio.addEventListener("change", syncPaymentBoxes);
  });
  const form = review.closest("form");
  form?.addEventListener("submit", (event) => {
    const error = review.querySelector("[data-jluxe-pay-validation]");
    if (!radios.some((radio) => radio.checked)) {
      event.preventDefault();
      if (error) error.hidden = false;
      radios[0]?.focus();
      return;
    }
    if (error) error.hidden = true;
    const button = form.querySelector("#place_order");
    if (button) {
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      window.setTimeout(() => { if (button.isConnected && !orderPayExpired() && radios.some((radio) => radio.checked)) { button.disabled = false; button.removeAttribute("aria-busy"); } }, 15000);
    }
  });
  window.addEventListener("pageshow", () => {
    const button = form.querySelector("#place_order");
    if (button) {
      button.disabled = !radios.some((radio) => radio.checked) || orderPayExpired();
      if (!button.disabled) button.removeAttribute("aria-busy");
    }
  });
  radios.forEach((radio) => radio.addEventListener("change", () => {
    const error = review.querySelector("[data-jluxe-pay-validation]");
    if (error) error.hidden = true;
  }));
  if (!radios.some((radio) => radio.checked)) {
    const preferred = radios.find((radio) => radio.value === review.dataset.defaultGateway) || radios[0];
    preferred.checked = true;
    preferred.dispatchEvent(new Event("change", { bubbles: true }));
  } else {
    syncPaymentBoxes();
  }
}

initializeOrderPayGateways();

function updateTimers() {
  const now = Math.floor(Date.now() / 1000);
  document.querySelectorAll("[data-jluxe-countdown][data-expires]").forEach((timer) => {
    const expires = Number(timer.dataset.expires || 0);
    const remaining = Math.max(0, expires - now);
    const value = timer.querySelector("[data-jluxe-countdown-value]");
    if (value) value.textContent = fa(`${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`);
    timer.classList.toggle("is-urgent", remaining <= 900);
    if (remaining > 0) return;
    const card = timer.closest("[data-jluxe-pending-order], [data-jluxe-pay-order], .jluxe-pending-order-action-box, .jluxe-pending-thankyou");
    if (!card || card.dataset.jluxeExpired === "1") return;
    card.dataset.jluxeExpired = "1";
    card.querySelectorAll("[data-jluxe-pay-link], #place_order").forEach((button) => {
      if (button.matches("a")) button.remove(); else button.disabled = true;
    });
    const message = document.createElement("p");
    message.className = "jluxe-pending-expired";
    message.textContent = "مهلت پرداخت این سفارش به پایان رسید";
    timer.replaceWith(message);
    const actionArea = card.querySelector(".jluxe-pending-order-actions, .jluxe-pending-pay-summary, .jluxe-pending-banner > .flex") || card;
    if (!actionArea.querySelector("[data-jluxe-expired-cart-link]")) {
      const link = document.createElement("a");
      link.className = "jluxe-pending-button jluxe-pending-button--secondary";
      link.href = getModal()?.dataset.cartUrl || "/cart/";
      link.dataset.jluxeExpiredCartLink = "1";
      link.textContent = "بازگشت به سبد / ثبت سفارش جدید";
      actionArea.append(link);
    }
  });
}
updateTimers();
window.setInterval(updateTimers, 1000);

  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();

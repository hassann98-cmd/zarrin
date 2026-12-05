import React, { useCallback, useEffect, useState } from "react";

const STEPS = ["سبد خرید", "مشخصات و ارسال", "پرداخت", "نتیجه نهایی"];

function getInitialStep(route) {
  if (route === "cart") return 0;
  if (route === "thankyou") return 3;
  return 1;
}

function firstInvalidField(container) {
  if (!container) return null;
  return [...container.querySelectorAll("input, select, textarea")].find((field) => {
    return !field.disabled && field.type !== "hidden" && field.getClientRects().length > 0 && !field.checkValidity();
  }) || null;
}

function validateCheckoutDetails() {
  const details = document.getElementById("customer_details");
  const address = document.querySelector("[data-jluxe-address-selector]");
  let invalid = firstInvalidField(details);
  if (!invalid && address) {
    const identity = ["first_name", "last_name", "phone"].map((name) =>
      address.querySelector(`[data-jluxe-identity-field="${name}"]`),
    );
    invalid = identity.find((field) => field && !field.value.trim()) || null;
    if (!invalid) {
      const addressValues = ["billing_state", "billing_city", "billing_address_1"];
      invalid = addressValues.map((id) => document.getElementById(id)).find((field) => field && !String(field.value || "").trim()) || null;
    }
  }
  if (!invalid) return true;
  const dialog = invalid.closest("dialog[data-jluxe-address-form]");
  if (dialog && !dialog.open) document.querySelector("[data-jluxe-address-toggle]")?.click();
  const picker = invalid.id && document.querySelector(`[data-state-id="${invalid.id}"], [data-city-id="${invalid.id}"]`);
  const focusTarget = picker?.querySelector("[role=combobox]") || invalid;
  focusTarget.scrollIntoView?.({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  focusTarget.focus?.({ preventScroll: true });
  invalid.reportValidity?.();
  return false;
}

function readCheckoutSummary() {
  const value = (id) => String(document.getElementById(id)?.value || "").trim();
  const selectedLabel = (id) => {
    const field = document.getElementById(id);
    return field?.selectedOptions?.[0]?.textContent?.trim() || value(id);
  };
  return {
    name: [value("billing_first_name"), value("billing_last_name")].filter(Boolean).join(" "),
    phone: value("billing_phone"),
    address: value("billing_address_1"),
    city: selectedLabel("billing_city"),
    state: selectedLabel("billing_state"),
    postcode: value("billing_postcode"),
  };
}

function applyStep(step) {
  const form = document.querySelector("form.checkout");
  const customerDetails = document.getElementById("customer_details");
  const addressSelector = document.querySelector(".jluxe-checkout-addresses");
  const inlineAuth = document.querySelector(".jluxe-checkout-inline-auth");
  const paymentColumn = document.getElementById("jluxe-payment-column");
  const submitRegion = document.getElementById("jluxe-payment-submit");
  const summary = document.querySelector(".jluxe-checkout-summary");
  if (!form || !customerDetails) return;

  const isDetails = step === 1;
  customerDetails.hidden = !isDetails;
  customerDetails.setAttribute("aria-hidden", String(!isDetails));
  [addressSelector, inlineAuth].filter(Boolean).forEach((region) => {
    region.hidden = !isDetails;
    region.setAttribute("aria-hidden", String(!isDetails));
  });
  if (paymentColumn) {
    paymentColumn.hidden = isDetails;
    paymentColumn.setAttribute("aria-hidden", String(isDetails));
  }
  if (submitRegion) {
    submitRegion.hidden = isDetails;
    submitRegion.setAttribute("aria-hidden", String(isDetails));
  }
  if (summary) summary.hidden = false;
  form.dataset.jluxeCheckoutStep = String(step + 1);
}

export default function CheckoutJourney({ root }) {
  const route = root?.dataset.route || "checkout";
  const [step, setStep] = useState(() => getInitialStep(route));
  const [error, setError] = useState("");
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [addressSummary, setAddressSummary] = useState(() => readCheckoutSummary());
  const isCheckout = route === "checkout";
  const isThankyou = route === "thankyou";
  const resultHeading = isThankyou ? document.querySelector(".text-error h1, h1")?.textContent || "" : "";
  const cancelled = isThankyou && resultHeading.includes("لغو");
  const failed = isThankyou && /ناموفق|لغو/.test(resultHeading);

  useEffect(() => {
    if (!isCheckout) return undefined;
    applyStep(step);
    const $ = window.jQuery;
    const refresh = () => {
      applyStep(step);
      setAddressSummary(readCheckoutSummary());
    };
    const form = document.querySelector("form.checkout");
    const placeOrder = document.getElementById("place_order");
    const clearPaymentBusy = () => {
      setPaymentBusy(false);
      if (placeOrder) {
        placeOrder.disabled = false;
        placeOrder.removeAttribute("aria-busy");
      }
    };
    const onSubmit = () => {
      if (step !== 2 || !placeOrder) return;
      setPaymentBusy(true);
      placeOrder.disabled = true;
      placeOrder.setAttribute("aria-busy", "true");
      window.setTimeout(() => {
        if (!form?.classList.contains("processing")) clearPaymentBusy();
      }, 1800);
    };
    form?.addEventListener("input", refresh);
    form?.addEventListener("change", refresh);
    form?.addEventListener("submit", onSubmit, true);
    if ($) {
      $(document.body).on("updated_checkout.jluxeJourney", refresh);
      $(document.body).on("checkout_error.jluxeJourney", clearPaymentBusy);
    }
    return () => {
      if ($) $(document.body).off(".jluxeJourney");
      const form = document.querySelector("form.checkout");
      form?.removeEventListener("input", refresh);
      form?.removeEventListener("change", refresh);
      form?.removeEventListener("submit", onSubmit, true);
      clearPaymentBusy();
      if (form) delete form.dataset.jluxeCheckoutStep;
      ["customer_details", "jluxe-payment-column", "jluxe-payment-submit"].forEach((id) => {
        const region = document.getElementById(id);
        if (region) {
          region.hidden = false;
          region.removeAttribute("aria-hidden");
        }
      });
      [".jluxe-checkout-addresses", ".jluxe-checkout-inline-auth"].forEach((selector) => {
        const region = document.querySelector(selector);
        if (region) {
          region.hidden = false;
          region.removeAttribute("aria-hidden");
        }
      });
    };
  }, [isCheckout, step]);

  const changeStep = useCallback((next) => {
    if (!isCheckout || next < 1 || next > 2) return;
    if (next === 2 && !validateCheckoutDetails()) {
      setError("لطفاً فیلدهای ضروری مشخصات، تلفن و نشانی را بررسی کنید.");
      return;
    }
    setError("");
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [isCheckout]);

  return (
    <section className="jluxe-checkout-journey" dir="rtl" aria-label="مراحل خرید" data-payment-busy={paymentBusy ? "true" : "false"}>
      <ol className="jluxe-checkout-steps">
        {STEPS.map((label, index) => {
          const active = index === step;
          const complete = index < step;
          return (
            <li key={label} className={`jluxe-checkout-step${active ? " is-active" : ""}${complete ? " is-complete" : ""}`} aria-current={active ? "step" : undefined}>
              <span className="jluxe-checkout-step__circle" aria-hidden="true">{complete ? "✓" : index + 1}</span>
              <span className="jluxe-checkout-step__label">{label}</span>
            </li>
          );
        })}
      </ol>
      {isCheckout && (
        <div className="jluxe-checkout-step-controls">
          {step === 1 ? (
            <button type="button" className="jluxe-checkout-step-button" onClick={() => changeStep(2)}>ادامه به پرداخت</button>
          ) : (
            <button type="button" className="jluxe-checkout-step-button jluxe-checkout-step-button--back" onClick={() => changeStep(1)}>بازگشت به مشخصات و ارسال</button>
          )}
          {error && <p className="jluxe-checkout-step-error" role="alert">{error}</p>}
          {step === 2 && (
            <div className="jluxe-checkout-address-summary" aria-label="خلاصه نشانی ارسال">
              <strong>نشانی تحویل</strong>
              <span>{[addressSummary.name, addressSummary.phone, addressSummary.address, addressSummary.city, addressSummary.state, addressSummary.postcode].filter(Boolean).join("، ") || "اطلاعات نشانی سفارش را بررسی کنید."}</span>
            </div>
          )}
        </div>
      )}
      {isThankyou && <p className="jluxe-checkout-result-status" role="status">{cancelled ? "پرداخت لغو شد؛ می‌توانید دوباره از سبد خرید اقدام کنید." : failed ? "پرداخت ناموفق بود؛ امکان تلاش دوباره برای پرداخت وجود دارد." : "نتیجهٔ سفارش در اطلاعات واقعی ووکامرس نمایش داده شده است."}</p>}
    </section>
  );
}

import React, { useCallback, useEffect, useState } from "react";

const STEPS = ["سبد خرید", "مشخصات و آدرس", "روش ارسال", "نتیجه نهایی"];

function getInitialStep(route) {
  if (route === "cart") return 0;
  if (route === "thankyou") return 3;
  return 1;
}

function visibleFieldsAreValid(container) {
  if (!container) return true;
  const fields = [...container.querySelectorAll("input, select, textarea")].filter((field) => {
    return !field.disabled && field.type !== "hidden" && field.getClientRects().length > 0;
  });
  const invalid = fields.find((field) => !field.checkValidity());
  if (invalid) {
    invalid.reportValidity();
    invalid.focus({ preventScroll: false });
    return false;
  }
  return true;
}

function applyStep(step) {
  const form = document.querySelector("form.checkout");
  const customerDetails = document.getElementById("customer_details");
  const paymentColumn = document.getElementById("jluxe-payment-column");
  const submitRegion = document.getElementById("jluxe-payment-submit");
  const summary = document.querySelector(".jluxe-checkout-summary");
  if (!form || !customerDetails) return;

  const isDetails = step === 1;
  customerDetails.hidden = !isDetails;
  customerDetails.setAttribute("aria-hidden", String(!isDetails));
  if (paymentColumn) {
    paymentColumn.hidden = isDetails;
    paymentColumn.setAttribute("aria-hidden", String(isDetails));
  }
  if (submitRegion) {
    submitRegion.hidden = isDetails;
    submitRegion.setAttribute("aria-hidden", String(isDetails));
  }
  if (summary) summary.hidden = false;
  document.querySelectorAll("#order_review .woocommerce-shipping-totals, #order_review .shipping").forEach((row) => {
    row.hidden = isDetails;
    row.setAttribute("aria-hidden", String(isDetails));
  });
  form.dataset.jluxeCheckoutStep = String(step + 1);
}

export default function CheckoutJourney({ root }) {
  const route = root?.dataset.route || "checkout";
  const [step, setStep] = useState(() => getInitialStep(route));
  const [error, setError] = useState("");
  const isCheckout = route === "checkout";
  const isThankyou = route === "thankyou";
  const failed = isThankyou && Boolean(document.querySelector(".text-error h1, h1")?.textContent?.includes("ناموفق"));

  useEffect(() => {
    if (!isCheckout) return undefined;
    applyStep(step);
    const $ = window.jQuery;
    const refresh = () => applyStep(step);
    if ($) $(document.body).on("updated_checkout.jluxeJourney", refresh);
    return () => {
      if ($) $(document.body).off(".jluxeJourney");
      const form = document.querySelector("form.checkout");
      if (form) delete form.dataset.jluxeCheckoutStep;
      ["customer_details", "jluxe-payment-column"].forEach((id) => {
        const region = document.getElementById(id);
        if (region) {
          region.hidden = false;
          region.removeAttribute("aria-hidden");
        }
      });
    };
  }, [isCheckout, step]);

  const changeStep = useCallback((next) => {
    if (!isCheckout || next < 1 || next > 2) return;
    if (next === 2 && !visibleFieldsAreValid(document.getElementById("customer_details"))) {
      setError("لطفاً فیلدهای ضروری نشانی و مشخصات را بررسی کنید.");
      return;
    }
    setError("");
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [isCheckout]);

  return (
    <section className="jluxe-checkout-journey" dir="rtl" aria-label="مراحل خرید">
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
            <button type="button" className="jluxe-checkout-step-button" onClick={() => changeStep(2)}>ادامه به انتخاب روش ارسال</button>
          ) : (
            <button type="button" className="jluxe-checkout-step-button jluxe-checkout-step-button--back" onClick={() => changeStep(1)}>بازگشت به مشخصات و آدرس</button>
          )}
          {error && <p className="jluxe-checkout-step-error" role="alert">{error}</p>}
        </div>
      )}
      {isThankyou && <p className="jluxe-checkout-result-status" role="status">{failed ? "پرداخت ناموفق بود؛ می‌توانید دوباره برای پرداخت اقدام کنید." : "نتیجهٔ سفارش در اطلاعات واقعی ووکامرس نمایش داده شده است."}</p>}
    </section>
  );
}

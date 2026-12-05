import React, { useState } from "react";
import AuthPage from "./AuthPage.jsx";
import { IRAN_STATE_LABELS, normalizeIranPlaceName } from "../lib/iran-location-index.js";

function field(id) {
  return document.getElementById(id);
}

function writeField(id, value, { silent = false } = {}) {
  const control = field(id);
  if (!control || value == null) return;
  const next = String(value);
  if (control.tagName === "SELECT" && next && !Array.from(control.options).some((option) => option.value === next)) {
    const label = Object.entries(IRAN_STATE_LABELS).find(([, name]) => normalizeIranPlaceName(name) === normalizeIranPlaceName(next));
    const canonical = label?.[0];
    const byLabel = Array.from(control.options).find((option) => normalizeIranPlaceName(option.textContent) === normalizeIranPlaceName(next));
    if (canonical && Array.from(control.options).some((option) => option.value === canonical)) control.value = canonical;
    else if (byLabel) control.value = byLabel.value;
    else if (id.endsWith("_city")) {
      const option = document.createElement("option");
      option.value = next;
      option.textContent = next;
      control.appendChild(option);
      control.value = next;
    } else control.value = next;
  } else {
    control.value = next;
  }
  if (!silent) {
    control.dispatchEvent(new Event("input", { bubbles: true }));
    control.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

function applyAddress(address, fallback = {}) {
  if (!address) return;
  const firstName = address.first_name || fallback.first_name || "";
  const lastName = address.last_name || fallback.last_name || "";
  const phone = address.phone || fallback.phone || "";
  const prefix = "billing_";
  writeField(prefix + "country", address.country || "IR");
  writeField(prefix + "first_name", firstName);
  writeField(prefix + "last_name", lastName);
  writeField(prefix + "company", address.company || "");
  writeField(prefix + "phone", phone);
  writeField(prefix + "email", fallback.email || "");
  writeField(prefix + "address_1", address.address_1 || "");
  writeField(prefix + "address_2", address.address_2 || "");
  writeField(prefix + "postcode", address.postcode || "");
  // Province change rebuilds the canonical WooCommerce city select synchronously;
  // an unknown saved/rural city is appended as text instead of being discarded.
  writeField(prefix + "state", address.state || "");
  writeField(prefix + "city", address.city || "");

  const shipDifferent = field("ship-to-different-address-checkbox");
  if (shipDifferent?.checked) {
    writeField("shipping_country", address.country || "IR");
    writeField("shipping_first_name", firstName);
    writeField("shipping_last_name", lastName);
    writeField("shipping_address_1", address.address_1 || "");
    writeField("shipping_address_2", address.address_2 || "");
    writeField("shipping_postcode", address.postcode || "");
    writeField("shipping_state", address.state || "");
    writeField("shipping_city", address.city || "");
  }
}

function displayAddress(address = {}) {
  return [address.address_1, address.city, address.state, address.postcode ? `کدپستی ${address.postcode}` : ""]
    .filter(Boolean).join("، ");
}

export default function CheckoutAuth({ root }) {
  const forceLogin = root?.dataset.forceLogin === "1";
  const [open, setOpen] = useState(forceLogin);
  const [profile, setProfile] = useState(null);
  const [selected, setSelected] = useState(0);
  const [message, setMessage] = useState("");
  const addresses = profile?.addresses ?? [];

  async function onAuthenticated(_session, phone) {
    const body = new URLSearchParams({ action: "jluxe_checkout_profile" });
    const response = await fetch(root?.dataset.ajaxUrl || "/wp-admin/admin-ajax.php", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
      body,
    });
    const result = await response.json();
    if (!response.ok || !result?.success || !result.data) {
      throw new Error(result?.data?.message || "ورود انجام شد، اما دریافت آدرس‌های حساب ناموفق بود. دوباره تلاش کنید.");
    }
    const customer = result.data;
    if (window.JLUXE_CHECKOUT_ADDRESS && customer.nonce) window.JLUXE_CHECKOUT_ADDRESS.nonce = customer.nonce;
    const nextProfile = { ...customer, phone: customer.phone || phone || "" };
    setProfile(nextProfile);
    setOpen(false);
    if (nextProfile.addresses.length) {
      setSelected(0);
      applyAddress(nextProfile.addresses[0].address, nextProfile);
      setMessage("آدرس ذخیره‌شده انتخاب شد؛ اطلاعات فرم تسویه‌حساب به‌روز شد.");
    } else {
      ["first_name", "last_name", "phone", "email"].forEach((key) => {
        const id = key === "phone" ? "billing_phone" : `billing_${key}`;
        writeField(id, nextProfile[key] || "");
      });
      setMessage("ورود انجام شد. آدرس تحویل را در فرم ووکامرس وارد کنید.");
    }
  }

  function chooseAddress(index) {
    const entry = addresses[index];
    if (!entry?.address) return;
    setSelected(index);
    applyAddress(entry.address, profile);
    setMessage("آدرس انتخاب شد و فیلدهای ووکامرس به‌روز شدند.");
  }

  function addAddress() {
    setSelected(-1);
    ["billing_address_1", "billing_address_2", "billing_postcode", "billing_state", "billing_city"].forEach((id) => writeField(id, ""));
    if (field("ship-to-different-address-checkbox")?.checked) {
      ["shipping_address_1", "shipping_address_2", "shipping_postcode", "shipping_state", "shipping_city"].forEach((id) => writeField(id, ""));
    }
    field("billing_address_1")?.scrollIntoView({ behavior: "smooth", block: "center" });
    field("billing_address_1")?.focus({ preventScroll: true });
    setMessage("آدرس جدید را در فرم تسویه‌حساب وارد کنید.");
  }

  return (
    <section className="jluxe-checkout-inline-auth__panel" dir="rtl" aria-label="ورود و انتخاب آدرس">
      {!profile ? (
        <>
          {!open ? (
            <button type="button" className="jluxe-checkout-inline-auth__toggle" onClick={() => setOpen(true)}>
              قبلاً خرید کرده‌اید؟ <strong>ورود با شماره موبایل</strong>
            </button>
          ) : (
            <div className="jluxe-checkout-inline-auth__login">
              <AuthPage onAuthenticated={onAuthenticated} onClose={forceLogin ? undefined : () => setOpen(false)} />
            </div>
          )}
        </>
      ) : (
        <>
          <header className="jluxe-checkout-inline-auth__header">
            <div>
              <h2>اطلاعات حساب شما</h2>
              <p dir="ltr">{profile.phone}</p>
            </div>
            <span className="jluxe-checkout-inline-auth__verified">شماره تأیید شد</span>
          </header>
          {addresses.length > 0 && (
            <div className="jluxe-checkout-inline-auth__addresses" role="radiogroup" aria-label="انتخاب آدرس ذخیره‌شده">
              {addresses.map((entry, index) => (
                <label className={`jluxe-checkout-inline-auth__address${selected === index ? " is-selected" : ""}`} key={entry.address?.id || `${entry.type}-${index}`}>
                  <input type="radio" name="jluxe-inline-address" checked={selected === index} onChange={() => chooseAddress(index)} />
                  <span><strong>{entry.label || "آدرس ذخیره‌شده"}</strong><small>{displayAddress(entry.address)}</small></span>
                </label>
              ))}
            </div>
          )}
          <button type="button" className="jluxe-checkout-inline-auth__add" onClick={addAddress}>+ افزودن آدرس جدید</button>
          <p className="jluxe-checkout-inline-auth__status" role="status" aria-live="polite">{message}</p>
        </>
      )}
    </section>
  );
}

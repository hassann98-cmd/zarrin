import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { JSDOM } from "jsdom";

const source = await readFile(new URL("../assets/js/checkout-login.js", import.meta.url), "utf8");

test("new-address dialog opens on request and closes by Escape or backdrop while restoring page scroll", async (t) => {
  const dom = new JSDOM(`<!doctype html><body><form class="checkout">
    <select id="billing_state"><option value="">استان</option><option value="THR">تهران</option></select>
    <select id="billing_city"><option value="">شهر</option></select>
    <section data-jluxe-address-selector data-jluxe-address-nonce="nonce">
      <div data-jluxe-address-list></div>
      <button type="button" data-jluxe-address-toggle aria-expanded="false">+ افزودن نشانی</button>
      <dialog data-jluxe-address-form>
        <input data-jluxe-new-field="first_name"><input data-jluxe-new-field="last_name">
        <input data-jluxe-new-field="phone"><textarea data-jluxe-new-field="address_1"></textarea>
        <input data-jluxe-new-field="postcode"><input data-jluxe-new-field="landline">
        <p data-jluxe-address-status hidden></p>
        <button type="button" data-jluxe-address-close>بستن</button>
        <button type="button" data-jluxe-address-save>ذخیره</button>
      </dialog>
    </section>
  </form></body>`, { url: "https://shop.test/checkout/", runScripts: "outside-only", pretendToBeVisual: true });
  t.after(() => dom.window.close());
  const { window } = dom;
  const dialog = window.document.querySelector("dialog");
  window.HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute("open", ""); };
  window.HTMLDialogElement.prototype.close = function close() { this.removeAttribute("open"); };
  window.JLUXE_CHECKOUT_ADDRESS = { ajaxUrl: "/wp-admin/admin-ajax.php", nonce: "nonce" };
  window.eval(source);
  if (window.document.readyState === "loading") {
    await new Promise((resolve) => window.document.addEventListener("DOMContentLoaded", resolve, { once: true }));
  }
  const toggle = window.document.querySelector("[data-jluxe-address-toggle]");

  assert.equal(dialog.open, false, "the address dialog is initially closed");
  toggle.click();
  assert.equal(dialog.open, true, "explicit activation opens the modal");
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  assert.equal(window.document.body.classList.contains("jluxe-address-modal-open"), true);

  const cancel = new window.Event("cancel", { bubbles: false, cancelable: true });
  dialog.dispatchEvent(cancel);
  assert.equal(cancel.defaultPrevented, true, "Escape is handled through the native dialog cancel event");
  assert.equal(dialog.open, false);
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  assert.equal(window.document.body.classList.contains("jluxe-address-modal-open"), false);

  toggle.click();
  dialog.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  assert.equal(dialog.open, false, "clicking the modal backdrop closes the dialog");
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
});

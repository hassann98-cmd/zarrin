import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [cartTemplate, cartCss] = await Promise.all([
  readFile(new URL("../woocommerce/cart/cart.php", import.meta.url), "utf8"),
  readFile(new URL("../src/styles/route-cart-checkout.css", import.meta.url), "utf8"),
]);

test("cart product thumbnails fill and clip to their rounded frame", () => {
  assert.match(cartTemplate, /class="jluxe-cart-item-thumbnail[^\"]*size-16[^\"]*overflow-hidden[^\"]*rounded-xl/);
  assert.match(cartCss, /\.jluxe-cart-item-thumbnail\s*\{[^}]*display:\s*block;[^}]*width:\s*4rem;[^}]*height:\s*4rem;[^}]*overflow:\s*hidden;[^}]*border-radius:\s*0\.75rem;/s);
  assert.match(cartCss, /\.jluxe-cart-item-thumbnail\s*>\s*img\s*\{[^}]*width:\s*100%;[^}]*height:\s*100%;[^}]*object-fit:\s*cover;[^}]*border-radius:\s*inherit;/s);
});

test("full-size cart, checkout and payment action buttons share a radius", () => {
  for (const selector of [
    "body.woocommerce-cart .cart_totals .jluxe-cart-actions .jluxe-checkout-btn-wrap .checkout-button",
    ".jluxe-checkout-action-button",
    "body.woocommerce-checkout #place_order",
    "body.woocommerce-order-pay #payment #place_order",
  ]) {
    const escaped = selector.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&");
    const rule = new RegExp(`${escaped}\\s*\\{[^}]*border-radius:\\s*var\\(--jluxe-action-button-radius, 1rem\\)`, "s");
    assert.match(cartCss, rule, `${selector} should use the shared action radius`);
  }
});

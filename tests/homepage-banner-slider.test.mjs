import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { JSDOM } from "jsdom";

const script = await readFile(new URL("../assets/js/homepage.js", import.meta.url), "utf8");
const mediaSource = await readFile(new URL("../inc/homepage/sections-media.php", import.meta.url), "utf8");

test("banner slider keeps inactive linked slides out of keyboard and accessibility navigation", async () => {
  assert.match(mediaSource, /data-jluxe-bs-slide aria-hidden=.* inert/);
  const dom = new JSDOM(`<!doctype html><html><body>
    <div class="relative" data-jluxe-banner-slider>
      <a href="/first" data-jluxe-bs-slide aria-hidden="false">First slide</a>
      <a href="/second" data-jluxe-bs-slide aria-hidden="true" inert>Second slide</a>
      <button type="button" data-jluxe-bs-next>Next</button>
    </div>
  </body></html>`, { url: "https://shop.test/", runScripts: "outside-only", pretendToBeVisual: true });
  const { window } = dom;
  window.matchMedia = () => ({ matches: false });
  window.eval(script);
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  await new Promise((resolve) => window.setTimeout(resolve, 0));

  const slides = window.document.querySelectorAll("[data-jluxe-bs-slide]");
  assert.equal(slides[0].getAttribute("aria-hidden"), "false");
  assert.equal(slides[0].hasAttribute("inert"), false);
  assert.equal(slides[1].getAttribute("aria-hidden"), "true");
  assert.equal(slides[1].hasAttribute("inert"), true);

  window.document.querySelector("[data-jluxe-bs-next]").click();
  assert.equal(slides[0].getAttribute("aria-hidden"), "true");
  assert.equal(slides[0].hasAttribute("inert"), true);
  assert.equal(slides[1].getAttribute("aria-hidden"), "false");
  assert.equal(slides[1].hasAttribute("inert"), false);
  dom.window.close();
});

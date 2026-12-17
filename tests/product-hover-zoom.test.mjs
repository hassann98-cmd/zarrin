import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import test from "node:test";

const templates = [
  ["reference", await readFile(new URL("../woocommerce/content-single-product-reference.php", import.meta.url), "utf8")],
  ["classic", await readFile(new URL("../woocommerce/content-single-product-classic.php", import.meta.url), "utf8")],
];

function extractZoomBlock(template) {
  const start = template.indexOf("if ( zoomBox && zoomImg && motionOk && window.matchMedia");
  const end = template.indexOf("/* قرص‌های تنوع", start);
  assert.ok(start >= 0 && end > start, "desktop hover zoom block exists");
  return template.slice(start, end);
}

for (const [layout, template] of templates) {
  test(`${layout} hover zoom reuses an in-flight full image and ignores stale image completions`, () => {
    const dom = new JSDOM(
      '<div class="jluxe-cp3"><button data-cp3-zoom-box><img data-cp3-zoom-img src="/preview-a.jpg" data-full="/full-a.jpg"><span class="cp3-zoom-lens"></span></button></div>',
      { url: "https://shop.test/product/", runScripts: "outside-only", pretendToBeVisual: true },
    );
    const { window } = dom;
    const requests = [];
    window.matchMedia = () => ({ matches: true });
    window.Image = class {
      constructor() {
        this.complete = false;
        this.naturalWidth = 0;
        this.naturalHeight = 0;
        this.currentSrc = "";
        this._src = "";
        requests.push(this);
      }
      get src() { return this._src; }
      set src(value) { this._src = value; this.currentSrc = value; }
      resolve(width = 1600, height = 1200) {
        this.complete = true;
        this.naturalWidth = width;
        this.naturalHeight = height;
        this.onload?.();
      }
    };
    try {
      const box = window.document.querySelector("[data-cp3-zoom-box]");
      const image = window.document.querySelector("[data-cp3-zoom-img]");
      const lens = window.document.querySelector(".cp3-zoom-lens");
      box.getBoundingClientRect = () => ({ left: 0, top: 0, width: 420, height: 420 });
      Object.defineProperty(image, "complete", { configurable: true, value: true });
      Object.defineProperty(image, "naturalWidth", { configurable: true, value: 800 });
      Object.defineProperty(image, "naturalHeight", { configurable: true, value: 600 });
      window.eval(`(function () { var zoomBox = document.querySelector('[data-cp3-zoom-box]'); var zoomImg = document.querySelector('[data-cp3-zoom-img]'); var motionOk = true; ${extractZoomBlock(template)} })();`);

      const move = (type, x, y) => box.dispatchEvent(new window.MouseEvent(type, { bubbles: true, clientX: x, clientY: y }));
      move("mouseenter", 80, 100);
      assert.equal(requests.length, 1, "mouseenter creates exactly one full-image request");
      for (let i = 0; i < 25; i += 1) move("mousemove", 100 + i, 120 + i);
      assert.equal(requests.length, 1, "mousemove does not create duplicate Image instances while full is loading");
      assert.match(lens.style.backgroundImage, /preview-a\.jpg/, "the existing preview appears immediately");

      image.setAttribute("data-full", "/full-b.jpg");
      image.src = "/preview-b.jpg";
      move("mousemove", 200, 180);
      assert.equal(requests.length, 2, "a changed data-full URL starts exactly one replacement request");
      requests[0].resolve();
      assert.match(lens.style.backgroundImage, /preview-b\.jpg/, "a stale prior full image cannot overwrite the new preview");
      requests[1].resolve();
      assert.match(lens.style.backgroundImage, /full-b\.jpg/, "the current full source replaces the preview when ready");

      move("mouseleave", 200, 180);
      assert.equal(box.classList.contains("is-zoom-ready"), false);
      assert.equal(lens.style.backgroundImage, "");
      move("mouseenter", 210, 190);
      assert.equal(requests.length, 2, "re-hovering the same image reuses its loaded full image");
      assert.match(lens.style.backgroundImage, /full-b\.jpg/);
    } finally {
      dom.window.close();
    }
  });
}

test("article hero declares its container-aware sizes and variation code has one modal src promotion", async () => {
  const single = await readFile(new URL("../single.php", import.meta.url), "utf8");
  const woo = await readFile(new URL("../assets/js/woocommerce.js", import.meta.url), "utf8");
  const minified = await readFile(new URL("../assets/compiled/woocommerce.min.js", import.meta.url), "utf8");
  const start = woo.indexOf("function showVariationImage(variation)");
  const end = woo.indexOf("$form.on(\"found_variation.jluxeClassicGallery\"", start);
  const variationBlock = woo.slice(start, end);
  const minifiedStart = minified.indexOf("data-srcset`,``),h(o,`data-sizes`,`95vw`");
  const minifiedEnd = minified.indexOf("v()}}", minifiedStart);
  const minifiedVariation = minified.slice(minifiedStart, minifiedEnd);
  assert.match(single, /'sizes'\s*=>\s*'\(max-width: 1320px\) calc\(100vw - 24px\), 1288px'/);
  assert.equal((variationBlock.match(/modalImage\.hasAttribute\("src"\)/g) || []).length, 1);
  assert.ok(minifiedStart >= 0 && minifiedEnd > minifiedStart, "minified variation update is present");
  assert.equal((minifiedVariation.match(/o\.hasAttribute\(`src`\)/g) || []).length, 1, "minified variation only promotes a loaded modal image once");
});

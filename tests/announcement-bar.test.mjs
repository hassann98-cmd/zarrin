import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";

const phpModule = fs.readFileSync(new URL("../inc/announcement-bar.php", import.meta.url), "utf8");
const inlineScript = phpModule.match(/<script>\s*([\s\S]*?)\s*<\/script>/)?.[1];
assert.ok(inlineScript, "announcement initializer exists in the PHP renderer");

function createDom({ dismissible = "1", withButton = true, sticky = "1" } = {}) {
  const button = withButton ? '<button type="button" data-jluxe-announcement-dismiss>close</button>' : "";
  const dom = new JSDOM(
    `<!doctype html><html><body><div id="jluxe-announcement-bar" data-sticky="${sticky}" data-dismissible="${dismissible}" data-dismiss-key="test-key">${button}</div></body></html>`,
    { url: "https://shop.test/", pretendToBeVisual: true, runScripts: "outside-only" },
  );
  const { window } = dom;
  const bar = window.document.getElementById("jluxe-announcement-bar");
  let height = 47.5;
  const frames = [];
  window.requestAnimationFrame = (callback) => { frames.push(callback); return frames.length; };
  bar.getBoundingClientRect = () => ({ height });
  const flushFrame = () => { const pending = frames.splice(0); pending.forEach((callback) => callback()); };
  return { dom, window, bar, setHeight: (next) => { height = next; }, flushFrame };
}

test("announcement height is rounded and updated without introducing scroll listeners or legacy offsets", () => {
  const { dom, window, flushFrame } = createDom();
  window.eval(inlineScript);
  assert.equal(window.document.documentElement.style.getPropertyValue("--jluxe-announcement-height"), "");
  flushFrame();
  assert.equal(window.document.documentElement.style.getPropertyValue("--jluxe-announcement-height"), "48px");
  assert.doesNotMatch(phpModule, /addEventListener\(['\"]scroll['\"]/);
  assert.doesNotMatch(phpModule, /--jluxe-announcement-sticky-height|jluxe-has-announcement|jluxe-announcement-ready|scheduleHeaderOffsetUpdate|updateHeaderOffset|jluxe_announcement_body_classes/);
  assert.match(phpModule, /loading="eager" data-no-lazy="1" data-jluxe-no-skeleton="1"/);
  assert.doesNotMatch(inlineScript, /scroll/);
  dom.window.close();
});

test("ResizeObserver and viewport resize update the rounded height token", () => {
  const { dom, window, bar, setHeight, flushFrame } = createDom();
  let onResizeObserver;
  let observed;
  window.ResizeObserver = class {
    constructor(callback) { onResizeObserver = callback; }
    observe(element) { observed = element; }
  };
  window.eval(inlineScript);
  assert.equal(observed, bar);
  setHeight(83.4);
  onResizeObserver([{ borderBoxSize: [{ blockSize: 83.4 }], contentRect: { height: 83.4 } }]);
  assert.equal(window.document.documentElement.style.getPropertyValue("--jluxe-announcement-height"), "83px");
  setHeight(91.6);
  window.dispatchEvent(new window.Event("resize"));
  flushFrame();
  assert.equal(window.document.documentElement.style.getPropertyValue("--jluxe-announcement-height"), "92px");
  dom.window.close();
});

test("image load recalculates a subpixel height to the nearest pixel", () => {
  const { dom, window, bar, setHeight, flushFrame } = createDom();
  const image = window.document.createElement("img");
  bar.append(image);
  window.eval(inlineScript);
  setHeight(47.4);
  image.dispatchEvent(new window.Event("load"));
  flushFrame();
  assert.equal(window.document.documentElement.style.getPropertyValue("--jluxe-announcement-height"), "47px");
  dom.window.close();
});

test("dismiss hides immediately, clears height, and persists only for this session", () => {
  const { dom, window, bar } = createDom();
  window.eval(inlineScript);
  bar.querySelector("[data-jluxe-announcement-dismiss]").click();
  assert.equal(bar.hidden, true);
  assert.equal(window.document.documentElement.style.getPropertyValue("--jluxe-announcement-height"), "0px");
  assert.equal(window.sessionStorage.getItem("jluxe-announcement:test-key"), "1");
  dom.window.close();
});

test("non-sticky notices retain dismiss state without measuring or creating a ResizeObserver", () => {
  const { dom, window, bar, flushFrame } = createDom({ sticky: "0" });
  let observed = false;
  window.ResizeObserver = class { observe() { observed = true; } };
  window.eval(inlineScript);
  flushFrame();
  assert.equal(observed, false);
  assert.equal(window.document.documentElement.style.getPropertyValue("--jluxe-announcement-height"), "");
  bar.querySelector("[data-jluxe-announcement-dismiss]").click();
  assert.equal(bar.hidden, true);
  assert.equal(window.sessionStorage.getItem("jluxe-announcement:test-key"), "1");
  assert.equal(window.document.documentElement.style.getPropertyValue("--jluxe-announcement-height"), "");
  dom.window.close();
});

test("previously dismissed announcements are hidden before measuring; non-dismissible bars ignore storage", () => {
  const dismissed = createDom();
  dismissed.window.sessionStorage.setItem("jluxe-announcement:test-key", "1");
  dismissed.window.eval(inlineScript);
  assert.equal(dismissed.bar.hidden, true);
  dismissed.flushFrame();
  assert.equal(dismissed.window.document.documentElement.style.getPropertyValue("--jluxe-announcement-height"), "0px");
  dismissed.dom.window.close();

  const permanent = createDom({ dismissible: "0", withButton: false });
  permanent.window.sessionStorage.setItem("jluxe-announcement:test-key", "1");
  permanent.window.eval(inlineScript);
  assert.equal(permanent.bar.hidden, false);
  permanent.flushFrame();
  assert.equal(permanent.window.document.documentElement.style.getPropertyValue("--jluxe-announcement-height"), "48px");
  permanent.dom.window.close();
});

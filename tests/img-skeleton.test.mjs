import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import test from "node:test";

const source = await readFile(new URL("../assets/js/img-skeleton.js", import.meta.url), "utf8");

async function setup(markup) {
  const dom = new JSDOM(`<!doctype html><html><body>${markup}</body></html>`, { runScripts: "outside-only", pretendToBeVisual: true });
  const { window } = dom;
  window.eval(source);
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  await new Promise((resolve) => setImmediate(resolve));
  return { dom, window };
}

test("images without a real src do not clear the skeleton and begin listening after src is assigned", async () => {
  const { dom, window } = await setup('<img id="later">');
  try {
    const image = window.document.querySelector("#later");
    assert.equal(image.classList.contains("jluxe-img-loaded"), false);
    image.setAttribute("src", "/loaded-later.jpg");
    await new Promise((resolve) => setImmediate(resolve));
    Object.defineProperty(image, "naturalWidth", { configurable: true, value: 320 });
    image.dispatchEvent(new window.Event("load"));
    assert.equal(image.classList.contains("jluxe-img-loaded"), true);
  } finally {
    dom.window.close();
  }
});

test("an empty src and its error do not mark loaded; a real source error settles the skeleton", async () => {
  const { dom, window } = await setup('<img id="empty" src="">');
  try {
    const image = window.document.querySelector("#empty");
    image.dispatchEvent(new window.Event("error"));
    assert.equal(image.classList.contains("jluxe-img-loaded"), false);
    image.setAttribute("src", "/missing-image.jpg");
    await new Promise((resolve) => setImmediate(resolve));
    image.dispatchEvent(new window.Event("error"));
    assert.equal(image.classList.contains("jluxe-img-loaded"), true);
  } finally {
    dom.window.close();
  }
});

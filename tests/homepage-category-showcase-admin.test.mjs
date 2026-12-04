import { readHomepageSource } from "./helpers/theme-source.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { JSDOM } from "jsdom";
import jquery from "jquery";

const source = await readFile(
  new URL("../assets/js/theme-settings-admin.js", import.meta.url),
  "utf8",
);
const homepageSettingsSource = await Promise.resolve(readHomepageSource());

test("R305 homepage settings expose an obvious enabled-by-default mobile category swipe-hint switch", () => {
  assert.match(
    homepageSettingsSource,
    /jluxe_hb_field_checkbox\(\s*'homepage',\s*'mobile_category_swipe_hint_enabled'/,
  );
  assert.match(
    homepageSettingsSource,
    /! array_key_exists\( 'mobile_category_swipe_hint_enabled', \$settings\['homepage'\] \) \|\| ! empty\( \$settings\['homepage'\]\['mobile_category_swipe_hint_enabled'\] \)/,
    "the homepage-wide control defaults to on while respecting an explicit opt-out",
  );
  assert.match(homepageSettingsSource, /mobile_category_swipe_hint_enabled/);
  assert.match(homepageSettingsSource, /data-jluxe-category-swipe-hint/);
});

test("homepage section duplication assigns fresh IDs to sections and nested container children", async () => {
  const children = [{ id: "child-original", type: "heading", children: [{ id: "grandchild-original", type: "text" }] }];
  const dom = new JSDOM(
    `<!doctype html><html><body>
      <div id="jluxe-hb-sections">
        <div class="jluxe-hb-section" data-type="container">
          <input type="hidden" name="homepage[sections][0][id]" value="section-original">
          <input type="hidden" name="homepage[sections][0][children_json]" value='${JSON.stringify(children)}'>
          <button type="button" class="jluxe-hb-duplicate">Duplicate</button>
        </div>
      </div>
    </body></html>`,
    { url: "https://shop.test/wp-admin/", pretendToBeVisual: true, runScripts: "outside-only" },
  );
  const { window } = dom;
  const $ = jquery(window);
  $.fn.wpColorPicker = function () { return this; };
  $.fn.sortable = function () { return this; };
  window.confirm = () => true;
  window.jQuery = $;
  window.$ = $;
  window.eval(source);
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  await new Promise((resolve) => window.setTimeout(resolve, 0));

  window.document.querySelector(".jluxe-hb-duplicate").click();
  const sections = Array.from(window.document.querySelectorAll("#jluxe-hb-sections > .jluxe-hb-section"));
  const ids = sections.map((section) => section.querySelector('input[name$="[id]"]').value);
  const childData = sections.map((section) => JSON.parse(section.querySelector('input[name$="[children_json]"]').value));
  assert.equal(new Set(ids).size, 2);
  assert.notEqual(childData[0][0].id, childData[1][0].id);
  assert.notEqual(childData[0][0].children[0].id, childData[1][0].children[0].id);
  dom.window.close();
});

test("homepage sections can be reordered with accessible move buttons and submitted indexes follow the visible order", async () => {
  const dom = new JSDOM(
    `<!doctype html><html><body><div id="jluxe-hb-sections">
      <div class="jluxe-hb-section"><input name="homepage[sections][0][title]" value="A"><button class="jluxe-hb-move-up" type="button">↑</button><button class="jluxe-hb-move-down" type="button">↓</button></div>
      <div class="jluxe-hb-section"><input name="homepage[sections][1][title]" value="B"><button class="jluxe-hb-move-up" type="button">↑</button><button class="jluxe-hb-move-down" type="button">↓</button></div>
    </div></body></html>`,
    { url: "https://shop.test/wp-admin/", pretendToBeVisual: true, runScripts: "outside-only" },
  );
  const { window } = dom;
  const $ = jquery(window);
  $.fn.wpColorPicker = function () { return this; };
  $.fn.sortable = function () { return this; };
  window.jQuery = $;
  window.$ = $;
  window.eval(source);
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  await new Promise((resolve) => window.setTimeout(resolve, 0));

  const list = window.document.querySelector("#jluxe-hb-sections");
  const items = () => Array.from(list.querySelectorAll(":scope > .jluxe-hb-section"));
  assert.equal(items()[0].querySelector(".jluxe-hb-move-up").disabled, true);
  assert.equal(items()[1].querySelector(".jluxe-hb-move-down").disabled, true);
  items()[1].querySelector(".jluxe-hb-move-up").click();
  assert.deepEqual(items().map((item) => item.querySelector("input").value), ["B", "A"]);
  assert.equal(items()[0].querySelector("input").name, "homepage[sections][0][title]");
  assert.equal(items()[1].querySelector("input").name, "homepage[sections][1][title]");
  items()[0].querySelector(".jluxe-hb-move-down").click();
  assert.deepEqual(items().map((item) => item.querySelector("input").value), ["A", "B"]);
  dom.window.close();
});

test("homepage section toolbar summarizes titles and enabled state and supports bulk accordion controls", async () => {
  const dom = new JSDOM(`<!doctype html><html><body>
    <span data-hb-section-count></span>
    <button class="jluxe-hb-expand-all" type="button">Expand</button>
    <button class="jluxe-hb-collapse-all" type="button">Collapse</button>
    <div id="jluxe-hb-sections">
      <div class="jluxe-hb-section">
        <input type="hidden" name="homepage[sections][0][id]" value="first">
        <details class="jluxe-hb-section-details"><summary><span data-hb-index></span><span data-hb-title-preview></span><span data-hb-state></span><label class="jluxe-hb-enabled"><input type="checkbox" name="homepage[sections][0][enabled]" checked></label></summary><input name="homepage[sections][0][title]" value="پرفروش‌ها"></details>
      </div>
      <div class="jluxe-hb-section">
        <input type="hidden" name="homepage[sections][1][id]" value="second">
        <details class="jluxe-hb-section-details"><summary><span data-hb-index></span><span data-hb-title-preview></span><span data-hb-state></span><label class="jluxe-hb-enabled"><input type="checkbox" name="homepage[sections][1][enabled]"></label></summary><input name="homepage[sections][1][title]" value=""></details>
      </div>
    </div>
  </body></html>`, { url: "https://shop.test/wp-admin/", pretendToBeVisual: true, runScripts: "outside-only" });
  const { window } = dom;
  const $ = jquery(window);
  $.fn.wpColorPicker = function () { return this; };
  $.fn.sortable = function () { return this; };
  window.jQuery = $;
  window.$ = $;
  window.eval(source);
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  await new Promise((resolve) => window.setTimeout(resolve, 0));

  const sections = Array.from(window.document.querySelectorAll(".jluxe-hb-section"));
  assert.equal(sections[0].querySelector("[data-hb-index]").textContent, "۱");
  assert.equal(sections[0].querySelector("[data-hb-title-preview]").textContent, "پرفروش‌ها");
  assert.equal(sections[0].querySelector("[data-hb-state]").textContent, "فعال");
  assert.equal(sections[1].querySelector("[data-hb-state]").textContent, "غیرفعال");
  assert.match(window.document.querySelector("[data-hb-section-count]").textContent, /۱ فعال از ۲ سکشن/);

  window.document.querySelector(".jluxe-hb-expand-all").click();
  assert.equal(sections.every((section) => section.querySelector("details").open), true);
  window.document.querySelector(".jluxe-hb-collapse-all").click();
  assert.equal(sections.every((section) => !section.querySelector("details").open), true);

  const title = sections[0].querySelector('input[name$="[title]"]');
  title.value = "انتخاب زرین";
  title.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(sections[0].querySelector("[data-hb-title-preview]").textContent, "انتخاب زرین");
  const enabled = sections[1].querySelector('input[name$="[enabled]"]');
  enabled.checked = true;
  enabled.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.match(window.document.querySelector("[data-hb-section-count]").textContent, /۲ فعال از ۲ سکشن/);
  dom.window.close();
});

test("category showcase admin toggles category/image fields and optional frame color", async () => {
  const dom = new JSDOM(
    `<!doctype html><html><body>
      <section class="jluxe-hb-section" data-type="category_showcase">
        <select name="homepage[sections][0][image_frame_mode]">
          <option value="none" selected>none</option><option value="color">color</option>
        </select>
        <div data-showcase-frame-mode="color">frame color</div>
        <div class="jluxe-category-showcase-item">
          <select name="homepage[sections][0][items][0][mode]">
            <option value="category" selected>category</option><option value="image">image</option>
          </select>
          <div data-showcase-mode="category">category selector</div>
          <div data-showcase-mode="image">custom link</div>
        </div>
      </section>
    </body></html>`,
    { url: "https://shop.test/wp-admin/", pretendToBeVisual: true, runScripts: "outside-only" },
  );

  const { window } = dom;
  const $ = jquery(window);
  $.fn.wpColorPicker = function () { return this; };
  $.fn.sortable = function () { return this; };
  window.jQuery = $;
  window.$ = $;
  window.eval(source);
  window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  await new Promise((resolve) => window.setTimeout(resolve, 0));

  const category = window.document.querySelector('[data-showcase-mode="category"]');
  const image = window.document.querySelector('[data-showcase-mode="image"]');
  const frameColor = window.document.querySelector('[data-showcase-frame-mode="color"]');
  const modeSelect = window.document.querySelector('select[name$="[mode]"]');
  const frameSelect = window.document.querySelector('select[name$="[image_frame_mode]"]');

  assert.notEqual(category.style.display, "none");
  assert.equal(image.style.display, "none");
  assert.equal(frameColor.style.display, "none");

  modeSelect.value = "image";
  modeSelect.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(category.style.display, "none");
  assert.notEqual(image.style.display, "none");

  frameSelect.value = "color";
  frameSelect.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.notEqual(frameColor.style.display, "none");

  dom.window.close();
});

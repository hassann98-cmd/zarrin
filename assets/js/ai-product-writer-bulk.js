(function () {
  "use strict";
  var cfg = window.jluxeAiWriterBulk;
  var root = document.getElementById("jluxe-ai-bulk-writer");
  var button = document.getElementById("jluxe-ai-bulk-start");
  var stopButton = document.getElementById("jluxe-ai-bulk-stop");
  var progress = document.getElementById("jluxe-ai-bulk-progress");
  if (!cfg || !root || !button || !stopButton || !progress) return;

  var running = false;
  var stopRequested = false;
  function selectedSections() {
    return Array.from(root.querySelectorAll('input[name="jluxe-ai-bulk-sections[]"]:checked')).map(function (input) { return input.value; });
  }
  function request(ids, options) {
    options = options || {};
    var body = new URLSearchParams();
    body.append("action", "jluxe_ai_writer_bulk_queue");
    body.append("nonce", cfg.nonce || "");
    if (Array.isArray(ids)) ids.forEach(function (id) { body.append("product_ids[]", String(id)); });
    if (!options.clear) (options.sections || selectedSections()).forEach(function (section) { body.append("sections[]", section); });
    if (options.reset) body.append("reset_queue", "1");
    if (options.clear) body.append("clear_only", "1");
    return fetch(cfg.ajaxUrl, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
      body: body.toString(),
    }).then(function (response) {
      return response.json().then(function (json) {
        if (!response.ok || !json || json.success !== true || !json.data) {
          throw new Error((json && json.data && json.data.message) || "اجرای صف ناموفق بود.");
        }
        return json.data;
      });
    });
  }
  function setProgress(done, total, detail) {
    progress.textContent = done + " از " + total + " محصول" + (detail ? " — " + detail : "");
  }
  function report(result, state) {
    if (result.processed || result.skipped || result.failed) {
      state.completed += 1;
      if (result.failed) state.failed += 1;
      setProgress(state.completed, state.total, result.failed ? "خطا در محصول #" + result.product_id : "در حال پردازش محصول #" + (result.processed || result.product_id || ""));
    }
  }

  button.addEventListener("click", async function () {
    if (running) return;
    var sections = selectedSections();
    if (!sections.length) {
      progress.textContent = "حداقل یک بخش را انتخاب کنید.";
      return;
    }
    var ids = Array.isArray(cfg.productIds) ? cfg.productIds.slice() : [];
    var state = { total: Number(cfg.total) || ids.length, completed: 0, failed: 0 };
    if (!ids.length) {
      setProgress(0, state.total, "محصول ناقصی برای پردازش پیدا نشد.");
      return;
    }
    running = true;
    stopRequested = false;
    button.disabled = true;
    stopButton.disabled = false;
    progress.textContent = "صف آماده‌سازی شد…";
    try {
      for (var offset = 0; offset < ids.length; offset += 100) {
        var result = await request(ids.slice(offset, offset + 100), { reset: 0 === offset, sections: sections });
        while (true) {
          report(result, state);
          if (stopRequested) {
            await request(null, { clear: true, sections: sections });
            setProgress(state.completed, state.total, "صف متوقف و پاک‌سازی شد.");
            return;
          }
          if (result.done) break;
          result = await request(null, { sections: sections });
        }
      }
      setProgress(state.completed, state.total, state.failed ? state.failed + " مورد نیازمند بررسی دستی است." : "با موفقیت تمام شد.");
      button.textContent = "صف تکمیل شد";
    } catch (error) {
      setProgress(state.completed, state.total, "متوقف شد: " + (error.message || "خطای ارتباط"));
      button.disabled = false;
    } finally {
      running = false;
      stopButton.disabled = false;
    }
  });

  stopButton.addEventListener("click", async function () {
    if (running) {
      stopRequested = true;
      stopButton.disabled = true;
      progress.textContent = "پس از پایان درخواست جاری، صف پاک‌سازی می‌شود…";
      return;
    }
    stopButton.disabled = true;
    try {
      await request(null, { clear: true });
      progress.textContent = "صف پاک‌سازی شد.";
    } catch (error) {
      progress.textContent = "پاک‌سازی ناموفق بود: " + (error.message || "خطای ارتباط");
    } finally {
      stopButton.disabled = false;
    }
  });
})();

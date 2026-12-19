(function () {
  "use strict";
  var cfg = window.jluxeAiWriterBulk;
  var root = document.getElementById("jluxe-ai-bulk-writer");
  var button = document.getElementById("jluxe-ai-bulk-start");
  var progress = document.getElementById("jluxe-ai-bulk-progress");
  if (!cfg || !root || !button || !progress) return;

  function request(ids) {
    var body = new URLSearchParams();
    body.append("action", "jluxe_ai_writer_bulk_queue");
    body.append("nonce", cfg.nonce || "");
    if (Array.isArray(ids)) ids.forEach(function (id) { body.append("product_ids[]", String(id)); });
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

  button.addEventListener("click", async function () {
    var ids = Array.isArray(cfg.productIds) ? cfg.productIds.slice() : [];
    var total = Number(cfg.total) || ids.length;
    if (!ids.length) {
      setProgress(0, total, "محصول ناقصی برای پردازش پیدا نشد.");
      return;
    }
    var completed = 0;
    var failed = 0;
    button.disabled = true;
    progress.textContent = "صف آماده‌سازی شد…";
    try {
      for (var offset = 0; offset < ids.length; offset += 100) {
        var chunk = ids.slice(offset, offset + 100);
        var result = await request(chunk);
        while (true) {
          if (result.done) break;
          if (result.processed || result.skipped || result.failed) {
            completed += 1;
            if (result.failed) failed += 1;
            setProgress(completed, total, result.failed ? "خطا در محصول #" + result.product_id : "در حال پردازش محصول #" + (result.processed || result.product_id || ""));
          }
          result = await request(null);
        }
      }
      setProgress(completed, total, failed ? failed + " مورد نیازمند بررسی دستی است." : "با موفقیت تمام شد.");
      button.textContent = "صف تکمیل شد";
    } catch (error) {
      setProgress(completed, total, "متوقف شد: " + (error.message || "خطای ارتباط"));
      button.disabled = false;
    }
  });
})();

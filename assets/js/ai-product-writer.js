(function () {
	"use strict";
	var cfg = window.jluxeAiWriter;
	var studio = document.getElementById("jluxe-ai-studio");
	if (!cfg || !studio) return;

	var generateBtn = document.getElementById("jluxe-aiw-generate");
	var fillBtn = document.getElementById("jluxe-aiw-fill-editor");
	var saveDirectBtn = document.getElementById("jluxe-aiw-save-direct");
	var statusEl = document.getElementById("jluxe-aiw-status");
	var previewEl = document.getElementById("jluxe-aiw-preview");
	var lastGenerated = null;

	function setStatus(text, color) {
		if (!statusEl) return;
		statusEl.textContent = text || "";
		statusEl.style.color = color || "#1d2327";
	}

	function setNativeInputValue(input, value) {
		if (!input) return;
		var proto = input.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
		var descriptor = Object.getOwnPropertyDescriptor(proto, "value");
		if (descriptor && typeof descriptor.set === "function") {
			descriptor.set.call(input, value);
		} else {
			input.value = value;
		}
		input.dispatchEvent(new Event("input", { bubbles: true }));
		input.dispatchEvent(new Event("change", { bubbles: true }));
	}

	function setEditorContent(editorId, htmlOrText, fallbackSelector) {
		if (window.tinymce) {
			var ed = window.tinymce.get(editorId);
			if (ed && !ed.isHidden()) {
				ed.setContent(htmlOrText || "");
				ed.fire("change");
			}
		}
		var textarea = document.getElementById(editorId) || (fallbackSelector ? document.querySelector(fallbackSelector) : null);
		if (textarea) {
			setNativeInputValue(textarea, htmlOrText || "");
		}
	}

	function readProductTitle() {
		var titleEl = document.getElementById("title") || document.querySelector(".editor-post-title__input");
		return titleEl ? String(titleEl.value || titleEl.textContent || "").trim() : "";
	}

	function selectedSections() {
		var list = [];
		studio.querySelectorAll("[data-aiw-sec]:checked").forEach(function (cb) {
			list.push(cb.value);
		});
		return list;
	}

	function renderSpecsPreview(specs) {
		if (!Array.isArray(specs) || !specs.length) return "— (بدون تغییر یا مورد جدیدی استخراج نشد)";
		return specs.map(function (group) {
			var rows = (group.items || []).map(function (r) {
				return "  • " + (r.label || "") + ": " + (r.value || "");
			}).join("\n");
			return "【" + (group.title || "مشخصات فنی") + "】\n" + rows;
		}).join("\n\n");
	}

	function renderFaqPreview(faq) {
		if (!Array.isArray(faq) || !faq.length) return "— (بدون پرسش جدید)";
		return faq.map(function (item, idx) {
			return (idx + 1) + ") " + (item.question || "") + "\n   پاسخ: " + (item.answer || "");
		}).join("\n\n");
	}

	function refreshHealthBadges(health) {
		if (!health || !Array.isArray(health.checks)) return;
		health.checks.forEach(function (chk) {
			var badge = studio.querySelector("[data-ai-health-key='" + chk.key + "']");
			if (!badge) return;
			badge.style.borderColor = chk.ok ? "#a7f3d0" : "#fecaca";
			badge.style.background = chk.ok ? "#ecfdf5" : "#fef2f2";
			badge.style.color = chk.ok ? "#065f46" : "#991b1b";
			badge.textContent = (chk.ok ? "✓ " : "○ ") + chk.label;
		});
	}

	function populatePreview(data) {
		lastGenerated = data;
		document.getElementById("jluxe-aiw-out-kw").value = (data.seo && data.seo.focus_keyword) || "";
		document.getElementById("jluxe-aiw-out-seotitle").value = (data.seo && data.seo.title) || "";
		document.getElementById("jluxe-aiw-out-seodesc").value = (data.seo && data.seo.description) || "";
		document.getElementById("jluxe-aiw-out-alt").value = data.image_alt || "";
		document.getElementById("jluxe-aiw-out-short").value = data.short_description || "";
		document.getElementById("jluxe-aiw-out-desc").value = data.description_html || "";
		document.getElementById("jluxe-aiw-out-specs").textContent = renderSpecsPreview(data.specs);
		document.getElementById("jluxe-aiw-out-faq").textContent = renderFaqPreview(data.faq);
		document.getElementById("jluxe-aiw-out-tags").value = Array.isArray(data.tags) ? data.tags.join("، ") : "";
		if (previewEl) previewEl.hidden = false;
	}

	function readEditedData() {
		var rawTags = document.getElementById("jluxe-aiw-out-tags").value || "";
		var tags = rawTags.split(/[\n,،]+/).map(function (s) { return s.trim(); }).filter(Boolean);
		return {
			short_description: document.getElementById("jluxe-aiw-out-short").value || "",
			description_html: document.getElementById("jluxe-aiw-out-desc").value || "",
			seo: {
				focus_keyword: document.getElementById("jluxe-aiw-out-kw").value.trim(),
				title: document.getElementById("jluxe-aiw-out-seotitle").value.trim(),
				description: document.getElementById("jluxe-aiw-out-seodesc").value.trim(),
			},
			specs: lastGenerated && Array.isArray(lastGenerated.specs) ? lastGenerated.specs : [],
			faq: lastGenerated && Array.isArray(lastGenerated.faq) ? lastGenerated.faq : [],
			tags: tags,
			image_alt: document.getElementById("jluxe-aiw-out-alt").value.trim(),
		};
	}

	function collectApplyFlags() {
		var flags = {};
		studio.querySelectorAll("[data-aiw-apply]").forEach(function (cb) {
			flags[cb.getAttribute("data-aiw-apply")] = !!cb.checked;
		});
		return flags;
	}

	function postAjax(action, fields) {
		var body = new URLSearchParams();
		body.append("action", action);
		body.append("nonce", cfg.nonce);
		Object.keys(fields).forEach(function (k) {
			var v = fields[k];
			if (Array.isArray(v)) {
				v.forEach(function (item) { body.append(k + "[]", item); });
			} else {
				body.append(k, typeof v === "object" ? JSON.stringify(v) : String(v == null ? "" : v));
			}
		});
		return fetch(cfg.ajaxUrl, {
			method: "POST",
			credentials: "same-origin",
			headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
			body: body.toString(),
		}).then(function (r) { return r.json(); }).then(function (json) {
			if (!json || !json.success) {
				throw new Error((json && json.data && json.data.message) || "خطای نامشخص در ارتباط با سرور");
			}
			return json.data;
		});
	}

	if (generateBtn) {
		generateBtn.addEventListener("click", function () {
			var sections = selectedSections();
			if (!sections.length) {
				setStatus("حداقل یک بخش برای تولید انتخاب کنید.", "#b32d2e");
				return;
			}
			generateBtn.disabled = true;
			setStatus("⏳ در حال تحلیل محصول و نگارش محتوا با هوش مصنوعی…", "#1d2327");
			postAjax("jluxe_ai_generate_product_content", {
				product_id: cfg.postId || 0,
				title: readProductTitle(),
				notes: (document.getElementById("jluxe-aiw-notes") || {}).value || "",
				tone: (document.getElementById("jluxe-aiw-tone") || {}).value || "luxury_trust",
				sections: sections,
			}).then(function (res) {
				populatePreview(res.generated || {});
				if (res.health) refreshHealthBadges(res.health);
				setStatus("✅ پیش‌نمایش آماده شد؛ بررسی کنید و روی محصول اعمال نمایید.", "#067d3a");
			}).catch(function (err) {
				setStatus("❌ " + err.message, "#b32d2e");
			}).finally(function () {
				generateBtn.disabled = false;
			});
		});
	}

	function syncEditorFields(data, flags) {
		if (flags.description && data.description_html) {
			setEditorContent("content", data.description_html, "textarea#content");
		}
		if (flags.short_description && data.short_description) {
			setEditorContent("excerpt", data.short_description, "textarea#excerpt");
		}
		if (flags.seo) {
			var themeSeoTitle = document.getElementById("jluxe-seo-title");
			var themeSeoDesc = document.getElementById("jluxe-seo-description");
			if (themeSeoTitle && data.seo.title) setNativeInputValue(themeSeoTitle, data.seo.title);
			if (themeSeoDesc && data.seo.description) setNativeInputValue(themeSeoDesc, data.seo.description);

			var rmTitle = document.querySelector("#rank-math-editor-title, input[name='rank_math_title']");
			var rmDesc = document.querySelector("#rank-math-editor-description, textarea[name='rank_math_description']");
			var rmKw = document.querySelector("input[name='rank_math_focus_keyword'], .rank-math-focus-keyword input.tagify__input, .rank-math-focus-keyword input");
			if (rmTitle && data.seo.title) setNativeInputValue(rmTitle, data.seo.title);
			if (rmDesc && data.seo.description) setNativeInputValue(rmDesc, data.seo.description);
			if (rmKw && data.seo.focus_keyword) setNativeInputValue(rmKw, data.seo.focus_keyword);

			var yTitle = document.querySelector("#yoast_wpseo_title, input[name='yoast_wpseo_title']");
			var yDesc = document.querySelector("#yoast_wpseo_metadesc, textarea[name='yoast_wpseo_metadesc']");
			var yKw = document.querySelector("#focus-keyword-input-metabox, input[name='yoast_wpseo_focuskw']");
			if (yTitle && data.seo.title) setNativeInputValue(yTitle, data.seo.title);
			if (yDesc && data.seo.description) setNativeInputValue(yDesc, data.seo.description);
			if (yKw && data.seo.focus_keyword) setNativeInputValue(yKw, data.seo.focus_keyword);

			if (window.wp && window.wp.data && window.wp.data.dispatch) {
				try {
					var rmDispatch = window.wp.data.dispatch("rank-math");
					if (rmDispatch) {
						if (data.seo.title) {
							if (typeof rmDispatch.updateSerpTitle === "function") rmDispatch.updateSerpTitle(data.seo.title);
							if (typeof rmDispatch.updateTitle === "function") rmDispatch.updateTitle(data.seo.title);
						}
						if (data.seo.description) {
							if (typeof rmDispatch.updateSerpDescription === "function") rmDispatch.updateSerpDescription(data.seo.description);
							if (typeof rmDispatch.updateDescription === "function") rmDispatch.updateDescription(data.seo.description);
						}
						if (data.seo.focus_keyword && typeof rmDispatch.updateKeywords === "function") {
							rmDispatch.updateKeywords(data.seo.focus_keyword);
						}
					}
				} catch (_) {}
			}
		}
		if (flags.tags && data.tags.length) {
			var newTagInput = document.getElementById("new-tag-product_tag");
			var addTagBtn = document.querySelector("#product_tag .tagadd");
			if (newTagInput) {
				setNativeInputValue(newTagInput, data.tags.join(", "));
				if (addTagBtn) addTagBtn.click();
			}
		}
	}

	if (fillBtn) {
		fillBtn.addEventListener("click", function () {
			syncEditorFields(readEditedData(), collectApplyFlags());
			setStatus("✅ فیلدهای ویرایشگر پر شدند. برای ذخیره روی محصول، از دکمهٔ به‌روزرسانی وردپرس استفاده کنید.", "#067d3a");
		});
	}

	if (saveDirectBtn) {
		saveDirectBtn.addEventListener("click", function () {
			if (!cfg.postId) {
				setStatus("⚠️ برای ذخیره مستقیم با AJAX، ابتدا محصول را یک‌بار به عنوان پیش‌نویس یا منتشر ذخیره کنید یا از «اعمال در فیلدهای صفحه» استفاده نمایید.", "#b45309");
				return;
			}
			saveDirectBtn.disabled = true;
			setStatus("⏳ در حال ذخیرهٔ بخش‌های انتخاب‌شده روی محصول…", "#1d2327");
			postAjax("jluxe_ai_apply_product_content", {
				payload: {
					product_id: cfg.postId,
					apply: collectApplyFlags(),
					data: readEditedData(),
				},
			}).then(function (res) {
				if (res.health) refreshHealthBadges(res.health);
				// Keep the editor's pending form state aligned with the saved values,
				// so a later native WordPress Update cannot overwrite them with stale data.
				syncEditorFields(readEditedData(), collectApplyFlags());
				setStatus("✅ " + (res.message || "ذخیره شد.") + " برای دیدن مشخصات فنی و FAQ تازه‌ذخیره‌شده در متاباکس‌های پایین صفحه، صفحه را یک‌بار تازه کنید.", "#067d3a");
			}).catch(function (err) {
				setStatus("❌ " + err.message, "#b32d2e");
			}).finally(function () {
				saveDirectBtn.disabled = false;
			});
		});
	}
})();

/**
 * Progressive enhancements for the Zarrin AI Assistant widget:
 * - Highlights invoice quick-reply starter chip with dedicated receipt icon & emerald badge
 * - Enhances cart/checkout/pay action buttons inside assistant replies
 * - Adds one-click "کپی شماره کارت" copy pills next to 16-digit card numbers
 */
(function () {
	"use strict";

	var SVG_NS = "http://www.w3.org/2000/svg";

	function toLatinDigits(str) {
		return String(str || "")
			.replace(/[۰-۹]/g, function (d) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)); })
			.replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); });
	}

	function createReceiptIcon(existingSvg) {
		var svg = existingSvg && existingSvg.tagName && existingSvg.tagName.toLowerCase() === "svg"
			? existingSvg
			: document.createElementNS(SVG_NS, "svg");
		svg.setAttribute("viewBox", "0 0 24 24");
		svg.setAttribute("fill", "none");
		svg.setAttribute("stroke", "currentColor");
		svg.setAttribute("stroke-width", "2");
		svg.setAttribute("stroke-linecap", "round");
		svg.setAttribute("stroke-linejoin", "round");
		svg.setAttribute("aria-hidden", "true");
		while (svg.firstChild) svg.removeChild(svg.firstChild);

		[
			"M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z",
			"M8 7h8",
			"M8 11h8",
			"M8 15h5"
		].forEach(function (d) {
			var p = document.createElementNS(SVG_NS, "path");
			p.setAttribute("d", d);
			svg.appendChild(p);
		});
		return svg;
	}

	function enhanceQuickReplies(root) {
		var chips = root.querySelectorAll(".jluxe-ai-quick-reply");
		for (var i = 0; i < chips.length; i++) {
			var btn = chips[i];
			if (btn.dataset.jluxeEnhanced === "1") continue;
			var labelEl = btn.querySelector(".jluxe-ai-quick-reply-text");
			var text = (labelEl ? labelEl.textContent : btn.textContent || "").trim();
			if (/فاکتور|پیش[\s\u200c]*فاکتور/i.test(text)) {
				btn.classList.add("jluxe-ai-quick-reply--invoice");
				var icon = btn.querySelector(".jluxe-ai-quick-reply-icon");
				if (icon) createReceiptIcon(icon);
				if (labelEl && !labelEl.querySelector(".jluxe-ai-qr-badge")) {
					var badge = document.createElement("span");
					badge.className = "jluxe-ai-qr-badge";
					badge.textContent = "سفارش سریع";
					labelEl.appendChild(badge);
				}
			}
			btn.dataset.jluxeEnhanced = "1";
		}
	}

	function enhanceActionLinks(root) {
		var links = root.querySelectorAll(".jluxe-ai-link-btn");
		for (var i = 0; i < links.length; i++) {
			var a = links[i];
			if (a.dataset.jluxeLinkEnhanced === "1") continue;
			var href = a.getAttribute("href") || "";
			var txt = (a.textContent || "").trim();
			if (/order-pay|پرداخت\s*آنلاین|ورود\s*مستقیم\s*به\s*صفحه\s*پرداخت|انتقال\s*این\s*پیش/i.test(txt) || href.indexOf("order-pay") !== -1) {
				a.classList.add("jluxe-ai-cta-primary");
			} else if (href.indexOf("jluxe_ai_quote=") !== -1 || /سبد\s*خرید|تسویه|تکمیل/i.test(txt)) {
				a.classList.add("jluxe-ai-cta-secondary");
			}
			a.dataset.jluxeLinkEnhanced = "1";
		}
	}

	function fallbackCopy(text) {
		var area = document.createElement("textarea");
		area.value = text;
		area.setAttribute("readonly", "");
		area.style.position = "fixed";
		area.style.opacity = "0";
		document.body.appendChild(area);
		area.select();
		try { document.execCommand("copy"); } catch (_) {}
		document.body.removeChild(area);
	}

	function enhanceCardCopyButtons(root) {
		var bubbles = root.querySelectorAll(".jluxe-ai-bubble--assistant");
		for (var i = 0; i < bubbles.length; i++) {
			var bubble = bubbles[i];
			var rawText = toLatinDigits(bubble.textContent || "");
			var match = rawText.match(/(?:^|[^\d])(\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4})(?:[^\d]|$)/);
			if (!match) continue;
			var digitsOnly = match[1].replace(/\D/g, "");
			if (digitsOnly.length !== 16) continue;
			if (bubble.dataset.jluxeCardDigits === digitsOnly && bubble.querySelector(".jluxe-ai-copy-card-btn")) {
				continue;
			}
			bubble.dataset.jluxeCardDigits = digitsOnly;
			var existingWrap = bubble.querySelector(".jluxe-ai-card-copy-wrap");
			if (existingWrap) existingWrap.remove();

			var wrap = document.createElement("div");
			wrap.className = "jluxe-ai-card-copy-wrap";
			var copyBtn = document.createElement("button");
			copyBtn.type = "button";
			copyBtn.className = "jluxe-ai-copy-card-btn";
			copyBtn.textContent = "کپی شماره کارت (" + digitsOnly.replace(/(\d{4})(?=\d)/g, "$1-") + ")";
			copyBtn.addEventListener("click", (function (cardDigits, targetBtn) {
				return function () {
					var labelDefault = "کپی شماره کارت (" + cardDigits.replace(/(\d{4})(?=\d)/g, "$1-") + ")";
					var onDone = function () {
						targetBtn.classList.add("is-copied");
						targetBtn.textContent = "✓ شماره کارت کپی شد";
						window.setTimeout(function () {
							targetBtn.classList.remove("is-copied");
							targetBtn.textContent = labelDefault;
						}, 2400);
					};
					if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
						navigator.clipboard.writeText(cardDigits).then(onDone).catch(function () {
							fallbackCopy(cardDigits);
							onDone();
						});
					} else {
						fallbackCopy(cardDigits);
						onDone();
					}
				};
			})(digitsOnly, copyBtn));
			wrap.appendChild(copyBtn);
			bubble.appendChild(wrap);
		}
	}

	function processRoot(root) {
		if (!root) return;
		enhanceQuickReplies(root);
		enhanceActionLinks(root);
		enhanceCardCopyButtons(root);
	}

	function handleQuoteLinks() {
		if (document.documentElement.dataset.jluxeQuoteAjax === "1") return;
		document.documentElement.dataset.jluxeQuoteAjax = "1";
		document.addEventListener("click", function (event) {
			var link = event.target && event.target.closest ? event.target.closest("a.jluxe-ai-link-btn[href*='jluxe_ai_quote=']") : null;
			if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			var href;
			try { href = new URL(link.href, window.location.href); } catch (_) { return; }
			var token = href.searchParams.get("jluxe_ai_quote");
			var ajaxUrl = window.JLuxeThemeSettings && window.JLuxeThemeSettings.cart && window.JLuxeThemeSettings.cart.ajaxUrl;
			if (!token || !ajaxUrl || !/^[a-f0-9]{16,40}$/i.test(token) || typeof window.fetch !== "function") return;
			event.preventDefault();
			link.setAttribute("aria-busy", "true");
			var body = new URLSearchParams({ action: "jluxe_ai_apply_quote", quote_id: token });
			window.fetch(ajaxUrl, { method: "POST", credentials: "same-origin", referrerPolicy: "same-origin", cache: "no-store", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" }, body: body.toString() })
				.then(function (response) { return response.json(); })
				.then(function (result) {
					if (!result || result.success !== true || !result.data) throw new Error("Quote could not be applied");
					var target = href.pathname === new URL(result.data.checkout_url, window.location.href).pathname ? result.data.checkout_url : result.data.cart_url;
					window.location.assign(target);
				})
				.catch(function () { window.location.assign(href.href); })
				.finally(function () { link.removeAttribute("aria-busy"); });
		}, true);
	}

	function initObserver() {
		handleQuoteLinks();
		var target = document.querySelector(".jluxe-ai-root") || document.body;
		if (!target) return;
		processRoot(target);
		if (typeof MutationObserver === "function") {
			var scheduled = false;
			var obs = new MutationObserver(function () {
				if (scheduled) return;
				scheduled = true;
				window.requestAnimationFrame(function () {
					scheduled = false;
					var aiRoot = document.querySelector(".jluxe-ai-root");
					if (aiRoot) processRoot(aiRoot);
				});
			});
			obs.observe(target, { childList: true, subtree: true, characterData: true });
		}
	}

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", initObserver);
	} else {
		initObserver();
	}
})();

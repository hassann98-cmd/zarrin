function syncPersianQty(input) {
	if (!input || !input.matches || !input.matches(".jluxe-qty-fa-input")) return;
	var wrapper = input.closest("[data-jluxe-qty-fa-wrap]") || input.closest(".quantity");
	var overlay = wrapper && wrapper.querySelector("[data-jluxe-qty-fa]");
	if (!overlay) return;
	overlay.textContent = String(input.value || "0").replace(/[0-9]/g, function (digit) {
		return String.fromCharCode(0x06f0 + Number(digit));
	});
}

(function () {
	["input", "change"].forEach(function (eventName) {
		document.addEventListener(eventName, function (event) {
			if (event.target && event.target.matches && event.target.matches(".jluxe-qty-fa-input")) {
				syncPersianQty(event.target);
			}
		});
	});
	function syncAll() {
		document.querySelectorAll(".jluxe-qty-fa-input").forEach(syncPersianQty);
	}
	syncAll();
	if (window.jQuery) {
		window.jQuery(document.body).on("updated_cart_totals updated_wc_div", syncAll);
	}
})();

function jluxeHaptic() {
	try {
		if (window.JLuxeStorefrontUtils && typeof window.JLuxeStorefrontUtils.haptic === "function") {
			window.JLuxeStorefrontUtils.haptic();
		}
	} catch (e) { /* Haptics are optional and must never block the interaction. */ }
}

/**
 * دکمه‌های +/- تعداد در صفحهٔ محصول و سبد خرید. در سبدِ صفحهٔ کامل، رویدادِ
 * change به مسیرِ AJAX سبکِ jluxe_cart می‌رسد؛ اگر endpoint در دسترس نبود،
 * همان submit استانداردِ فرم WooCommerce باقی می‌ماند. فرم‌های صفحهٔ محصول
 * فقط مقدار را تغییر می‌دهند و جریان رسمی خودشان را حفظ می‌کنند.
 */
(function () {
	document.addEventListener("click", function (event) {
		var button = event.target.closest("[data-jluxe-qty-step]");
		if (!button) {
			return;
		}

		var wrapper = button.closest(".quantity");
		var input = wrapper && wrapper.querySelector("input.qty");
		var cartRow = button.closest("[data-jluxe-cart-item-key]");
		if (!input || (cartRow && cartRow.hasAttribute("data-jluxe-cart-removing"))) {
			return;
		}
		if (typeof jluxeHaptic === "function") { jluxeHaptic(); }

		var step = parseFloat(input.step) || 1;
		var min = input.min !== "" ? parseFloat(input.min) : 0;
		var max = input.max !== "" ? parseFloat(input.max) : Infinity;
		var current = parseFloat(input.value) || 0;
		var direction = button.getAttribute("data-jluxe-qty-step") === "increase" ? 1 : -1;
		var next = Math.min(max, Math.max(min, current + direction * step));

		if (next === current) {
			return;
		}

		input.value = next;
		syncPersianQty(input);
		input.dispatchEvent(new Event("change", { bubbles: true }));

		var form = input.closest("form.woocommerce-cart-form");
		var updateCartButton = form && form.querySelector('[name="update_cart"]');
		var cartSettings = window.JLuxeThemeSettings && window.JLuxeThemeSettings.cart;
		var hasFastCartEndpoint = !!(
			form && cartRow && cartSettings && cartSettings.ajaxUrl &&
			typeof window.jluxeCartPost === "function"
		);
		if (updateCartButton && !hasFastCartEndpoint) {
			updateCartButton.disabled = false;
			updateCartButton.click();
		}
	});
})();



/** Immediate, truthful product-add feedback; confirmed cart totals stay server-owned. */
(function () {
	var operations = new Map();
	var queue = Promise.resolve();
	var sequence = 0;
	var descriptions = new WeakMap();
	var originalButtonHtml = new WeakMap();
	function notifyCartAdd(eventName, detail) {
		try { window.dispatchEvent(new CustomEvent(eventName, { detail: detail })); }
		catch (error) { /* Cart previews are optional; never block WooCommerce mutations. */ }
	}
	function identity(data) {
		return JSON.stringify(Array.from(data.entries()).filter(function (entry) {
			return !/^(nonce|action|op|quantity|add-to-cart)$/.test(entry[0]);
		}).sort(function (a, b) { return a[0].localeCompare(b[0]); }));
	}
	window.jluxeProductAddsPending = function () { return Array.from(operations.values()).some(function (entry) { return entry.state === 'pending'; }); };
	window.jluxePlaceAddConfirmation = function (modal, button) {
		if (!modal || modal.hidden || modal.classList.contains('hidden') || modal.getAttribute('aria-hidden') === 'true' || window.getComputedStyle(modal).display === 'none') { return false; }
		var sheet = modal.querySelector('.jluxe-pa-sheet, [role="dialog"]');
		if (!sheet) { return false; }
		modal.querySelectorAll('[data-jluxe-inline-confirmation]').forEach(function (old) { old.remove(); });
		// Build from the confirmed success event, not a toast that may have expired.
		var banner = document.createElement('p');
		banner.setAttribute('data-jluxe-inline-confirmation', '');
		banner.setAttribute('role', 'status');
		banner.className = 'jluxe-suggested-confirmation';
		banner.textContent = 'به سبد اضافه شد';
		var header = sheet.querySelector('.jluxe-pa-head');
		if (header) { header.insertAdjacentElement('afterend', banner); } else { sheet.prepend(banner); }
		var row = button && document.getElementById(button.dataset.jluxeAddOperation || '');
		if (row && row.dataset.state === 'success') {
			var panel = row.parentElement;
			row.remove();
			panel.hidden = !panel.querySelector('p:not([hidden])');
		}
		return true;
	};
	window.jluxeEnsureAddConfirmation = function (button) {
		if (!button) { return; }
		var current = document.getElementById(button.dataset.jluxeAddOperation || '');
		if (current && current.dataset.state === 'success') { return; }
		var panel = document.querySelector('[data-jluxe-add-progress]');
		if (!panel) { return; }
		panel.querySelectorAll('[data-state="success"]').forEach(function (old) { old.remove(); });
		var row = document.createElement('p');
		row.id = 'jluxe-add-operation-' + (++sequence);
		row.dataset.state = 'success'; row.setAttribute('role', 'status'); row.textContent = 'به سبد اضافه شد';
		button.dataset.jluxeAddOperation = row.id;
		panel.appendChild(row); panel.hidden = false;
		window.setTimeout(function () { row.remove(); panel.hidden = !panel.querySelector('p:not([hidden])'); }, 2600);
	};
	window.jluxeBeginProductAdd = function (form, button, data) {
		var key = identity(data);
		if (operations.has(key)) { return null; }
		var entry = { state: 'pending', button: button };
		operations.set(key, entry);
		var panel = document.querySelector('[data-jluxe-add-progress]');
		if (!panel) {
			panel = document.createElement('section');
			panel.setAttribute('data-jluxe-add-progress', '');
			panel.setAttribute('aria-label', 'وضعیت افزودن به سبد خرید');
			panel.className = 'jluxe-add-progress';
			form.appendChild(panel);
		}
		document.querySelectorAll('[data-jluxe-inline-confirmation]').forEach(function (old) { old.remove(); });
		// A fresh action replaces old confirmations, never unresolved errors.
		panel.querySelectorAll('[data-state="success"], [data-state="error"]').forEach(function (node) { node.remove(); });
		var row = document.createElement('p');
		row.hidden = true;
		row.dataset.state = 'pending';
		row.setAttribute('role', 'status');
		row.id = 'jluxe-add-operation-' + (++sequence);
		panel.appendChild(row);
		panel.hidden = !panel.querySelector('p:not([hidden])');
		var rawQuantity = data && typeof data.get === 'function' ? data.get('quantity') : null;
		var requestedQuantity = rawQuantity === null || rawQuantity === '' ? 1 : Number(rawQuantity);
		if (Number.isFinite(requestedQuantity) && requestedQuantity > 0) {
			notifyCartAdd('jluxe:cart-add-pending', { id: row.id, quantity: requestedQuantity });
		}
		if (button) {
			button.dataset.jluxeCompactAdd = '1';
			if (!originalButtonHtml.has(button)) originalButtonHtml.set(button, button.innerHTML);
		}
		var controls = [button].concat(Array.from(document.querySelectorAll('[data-jluxe-mobile-bar-add], [data-jluxe-sticky-add]'))).filter(Boolean);
		controls.forEach(function (control) {
			if (!originalButtonHtml.has(control)) originalButtonHtml.set(control, control.innerHTML);
			control.dataset.jluxeAddOperation = row.id;
			control.dataset.jluxeAddState = 'pending';
			control.classList.add('is-loading');
			control.setAttribute('aria-busy', 'true');
			control.textContent = 'در حال افزودن…';
		});
		if (button && !descriptions.has(button)) { descriptions.set(button, button.getAttribute('aria-describedby')); }
		if (button) { button.setAttribute('aria-describedby', row.id); }
		row.textContent = 'در حال افزودن…';
		var settled = false;
		var slow = window.setTimeout(function () {
			if (settled) { return; }
			row.hidden = false;
			panel.hidden = false;
			row.textContent = 'افزودن طول کشیده؛ دوباره دکمه را نزنید.';
			var link = document.createElement('a');
			link.href = (window.JLuxeThemeSettings.cart || {}).cartUrl || '/cart/';
			link.textContent = ' بررسی سبد خرید';
			row.appendChild(link);
		}, 8000);
		function finish(state, message, confirmedSnapshot) {
			if (settled) { return; }
			settled = true;
			window.clearTimeout(slow);
			entry.state = state;
			if (state !== 'uncertain') { operations.delete(key); }
			notifyCartAdd('jluxe:cart-add-settled', { id: row.id, snapshot: state === 'success' ? confirmedSnapshot : null });
			row.dataset.state = state;
			if (state === 'success') { panel.querySelectorAll('[data-state="success"]').forEach(function (node) { if (node !== row) node.remove(); }); }
			row.hidden = false;
			panel.hidden = false;
			row.textContent = state === 'success' ? 'به سبد اضافه شد' : message;
			controls.forEach(function (control) {
				if (control.dataset.jluxeAddOperation !== row.id) { return; }
				control.removeAttribute('aria-busy');
				control.classList.remove('is-loading');
				control.dataset.jluxeAddState = state;
				control.textContent = state === 'success' ? 'به سبد اضافه شد ✓' : 'افزودن ناموفق بود';
				window.setTimeout(function () {
					if (control.dataset.jluxeAddState === state) {
						delete control.dataset.jluxeAddState;
						if (originalButtonHtml.has(control)) control.innerHTML = originalButtonHtml.get(control);
					}
				}, 1600);
			});
			if (button && button.dataset.jluxeAddOperation === row.id) {
				var original = descriptions.get(button);
				if (original !== null && original !== undefined) button.setAttribute('aria-describedby', original); else button.removeAttribute('aria-describedby');
				descriptions.delete(button);
			}
			if (state === 'success') window.setTimeout(function () {
				row.remove();
				panel.hidden = !panel.querySelector('p:not([hidden])');
			}, 2600);
			if (state === 'uncertain') {
				var link = document.createElement('a');
				link.href = (window.JLuxeThemeSettings.cart || {}).cartUrl || '/cart/';
				link.textContent = ' بررسی سبد خرید';
				row.appendChild(link);
			}
		}
		return {
			run: function (send) { var result = queue.then(send, send); queue = result.catch(function () {}); return result; },
			finish: finish
		};
	};
})();

/** Retry a cart request only when WordPress explicitly rejects its nonce before mutation. */
(function () {
	var nonceRefresh = null;

	// The deadline covers headers AND body parsing. Abort is not proof of rollback.
	function boundedCartJson(url, options) {
		var controller = typeof AbortController === 'function' ? new AbortController() : null;
		if (controller) { options.signal = controller.signal; }
		return new Promise(function (resolve, reject) {
			var settled = false;
			var timer = window.setTimeout(function () {
				if (settled) { return; }
				settled = true;
				if (controller) { controller.abort(); }
				reject(new Error('Cart response deadline exceeded; result unknown'));
			}, 20000);
			Promise.resolve().then(function () { return fetch(url, options); }).then(function (response) {
				return response.json().then(function (payload) { return { status: response.status, payload: payload }; });
			}).then(function (result) {
				if (settled) { return; }
				settled = true; window.clearTimeout(timer); resolve(result);
			}, function (error) {
				if (settled) { return; }
				settled = true; window.clearTimeout(timer); reject(error);
			});
		});
	}


	function refreshCartNonce(cartSettings) {
		if (nonceRefresh) { return nonceRefresh; }
		var themeSettings = window.JLuxeThemeSettings || {};
		var sessionUrl = (themeSettings.rest && themeSettings.rest.sessionUrl) || (cartSettings && cartSettings.sessionUrl) || (cartSettings && cartSettings.ajaxUrl);
		if (!sessionUrl) { return Promise.resolve(""); }

		nonceRefresh = boundedCartJson(sessionUrl, {
			method: "POST",
			credentials: "same-origin",
			cache: "no-store",
			body: new URLSearchParams({ action: "jluxe_session" }),
		}).then(function (result) {
			var payload = result.payload;
			return payload && payload.success && payload.data && payload.data.cartNonce
				? String(payload.data.cartNonce)
				: "";
		}).catch(function () {
			return "";
		}).then(function (nonce) {
			nonceRefresh = null;
			return nonce;
		}, function () {
			nonceRefresh = null;
			return "";
		});
		return nonceRefresh;
	}

	window.jluxeCartPost = function (url, body, cartSettings) {
		function checked(result) {
			if (!result || !result.payload || typeof result.payload.success !== 'boolean' || (result.payload.success && (!result.payload.data || typeof result.payload.data !== 'object')) || result.status >= 500 || result.status < 200 || (result.status >= 300 && result.payload.success)) {
				throw new Error('Ambiguous cart HTTP response');
			}
			return result.payload;
		}
		function send() {
			return boundedCartJson(url, {
				method: "POST", body: body, credentials: "same-origin", cache: "no-store"
			});
		}

		return send().then(function (result) {
			if (!result || result.status !== 403 || !result.payload || !result.payload.data || result.payload.data.code !== "jluxe_cart_invalid_nonce") {
				return checked(result);
			}
			return refreshCartNonce(cartSettings).then(function (nonce) {
				if (!nonce || !body || typeof body.set !== "function") {
					return result.payload;
				}
				if (cartSettings) { cartSettings.nonce = nonce; }
				body.set("nonce", nonce);
				return send().then(checked);
			});
		});
	};
})();

/* @jluxe-bundle:cart-checkout:start */
/**
 * Show a clear, reversible loading state while cart/checkout links navigate.
 */
(function () {
	var selectors = [
		{
			selector: "body.woocommerce-cart .jluxe-checkout-btn-wrap .checkout-button[href]",
			label: "در حال انتقال"
		},
		{
			selector: "body.woocommerce-checkout [data-jluxe-checkout-to-cart][href]",
			label: "در حال بازگشت"
		}
	];

	function reset(link) {
		if (!link || !link.hasAttribute("data-jluxe-checkout-navigation-loading")) {
			return;
		}
		link.textContent = link.getAttribute("data-jluxe-checkout-navigation-original-label") || "";
		link.removeAttribute("data-jluxe-checkout-navigation-original-label");
		link.removeAttribute("data-jluxe-checkout-navigation-loading");
		link.removeAttribute("aria-busy");
		link.removeAttribute("aria-disabled");
		link.removeAttribute("data-jluxe-checkout-navigation-queued");
		link.classList.remove("is-loading");
	}

	function resetAll() {
		document.querySelectorAll("[data-jluxe-checkout-navigation-loading]").forEach(reset);
	}

	document.addEventListener("click", function (event) {
		if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
			return;
		}
		var link = event.target.closest("a[href]");
		if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) {
			return;
		}
		var config = selectors.find(function (item) { return link.matches(item.selector); });
		if (!config) {
			return;
		}
		try {
			if (new URL(link.href, window.location.href).origin !== window.location.origin) {
				return;
			}
		} catch (error) {
			return;
		}
		if (link.hasAttribute("data-jluxe-checkout-navigation-loading")) {
			event.preventDefault();
			return;
		}

		link.setAttribute("data-jluxe-checkout-navigation-original-label", link.textContent.trim());
		link.textContent = config.label;
		link.setAttribute("data-jluxe-checkout-navigation-loading", "");
		link.setAttribute("aria-busy", "true");
		link.setAttribute("aria-disabled", "true");
		link.classList.add("is-loading");

		// If another handler cancels navigation, do not leave the CTA stuck.
		window.setTimeout(function () {
			if (event.defaultPrevented && !link.hasAttribute("data-jluxe-checkout-navigation-queued")) {
				reset(link);
			}
		}, 0);
	});

	// pageshow also fires when Back restores this page from the browser cache.
	// Clear the stale spinner then so the customer can use the CTA again.
	window.addEventListener("pageshow", resetAll);
})();

/**
 * Fast cart-page mutations. WooCommerce still validates and calculates the cart
 * on the server; the response carries only the changed cart fragments instead
 * of forcing a navigation or parsing a full checkout page.
 */
(function () {
	var initialForm = document.querySelector("form.woocommerce-cart-form");
	var themeSettings = window.JLuxeThemeSettings || {};
	var cartSettings = themeSettings.cart || null;
	if (!initialForm || !cartSettings || !cartSettings.ajaxUrl || typeof window.jluxeCartPost !== "function") {
		return;
	}

	var quantityDebounceMs = 200;
	var quantityTimers = new WeakMap();
	var lineStates = new Map();
	var requestQueue = Promise.resolve();
	var intentRevision = 0;
	var queuedSnapshot = null;
	var queuedMessages = [];
	var pendingCheckoutUrl = "";
	var pendingCheckoutLink = null;

	function resetPendingCheckoutNavigation() {
		var links = Array.prototype.slice.call(document.querySelectorAll("body.woocommerce-cart .jluxe-checkout-btn-wrap .checkout-button[data-jluxe-checkout-navigation-loading]"));
		if (pendingCheckoutLink && links.indexOf(pendingCheckoutLink) < 0) links.push(pendingCheckoutLink);
		links.forEach(function (link) {
			link.textContent = link.getAttribute("data-jluxe-checkout-navigation-original-label") || "";
			link.removeAttribute("data-jluxe-checkout-navigation-original-label");
			link.removeAttribute("data-jluxe-checkout-navigation-loading");
			link.removeAttribute("data-jluxe-checkout-navigation-queued");
			link.removeAttribute("aria-busy");
			link.removeAttribute("aria-disabled");
			link.classList.remove("is-loading");
		});
		pendingCheckoutLink = null;
	}

	function setPendingCheckoutNavigationBusy(link) {
		if (!link) return;
		if (!link.hasAttribute("data-jluxe-checkout-navigation-original-label")) {
			link.setAttribute("data-jluxe-checkout-navigation-original-label", link.textContent.trim());
		}
		link.textContent = "در حال انتقال";
		link.setAttribute("data-jluxe-checkout-navigation-loading", "");
		link.setAttribute("data-jluxe-checkout-navigation-queued", "");
		link.setAttribute("aria-busy", "true");
		link.setAttribute("aria-disabled", "true");
		link.classList.add("is-loading");
		pendingCheckoutLink = link;
	}

	function finishPendingCheckoutNavigation(canNavigate) {
		if (!pendingCheckoutUrl) return;
		var destination = pendingCheckoutUrl;
		pendingCheckoutUrl = "";
		resetPendingCheckoutNavigation();
		if (canNavigate) window.location.assign(destination);
	}

	function hasPendingCartMutations() {
		var busy = false;
		lineStates.forEach(function (state) { if (state.pending || state.timer) busy = true; });
		return busy;
	}

	function lineKey(row) {
		return row && row.getAttribute("data-jluxe-cart-item-key");
	}

	function isCartQuantityInput(input) {
		return !!(
			input && input.matches && input.matches("form.woocommerce-cart-form .cart_item input.qty") &&
			input.closest("[data-jluxe-cart-item-key]")
		);
	}

	function lineState(row, key) {
		var state = lineStates.get(key);
		if (!state) {
			state = { row: row, timer: null, pending: 0, removing: false };
			lineStates.set(key, state);
		} else {
			state.row = row;
		}
		return state;
	}

	function markBusy(state) {
		if (state.row && state.row.isConnected) {
			state.row.setAttribute("aria-busy", "true");
			state.row.setAttribute("data-jluxe-cart-pending", "");
		}
	}

	function clearBusyIfIdle(state) {
		if (state.timer || state.pending || state.removing || !state.row || !state.row.isConnected) {
			return;
		}
		state.row.removeAttribute("aria-busy");
		state.row.removeAttribute("data-jluxe-cart-pending");
	}

	function toPersianDigits(value) {
		var digits = { "0": "۰", "1": "۱", "2": "۲", "3": "۳", "4": "۴", "5": "۵", "6": "۶", "7": "۷", "8": "۸", "9": "۹" };
		return String(value).replace(/[0-9]/g, function (digit) { return digits[digit]; });
	}

	function setInputQuantity(input, quantity) {
		if (!input) { return; }
		var value = String(quantity);
		input.value = value;
		input.setAttribute("data-jluxe-cart-confirmed-qty", value);
		var wrapper = input.closest(".quantity");
		var overlay = wrapper && wrapper.querySelector("[data-jluxe-qty-fa]");
		var readOnlyValue = wrapper && wrapper.querySelector(".qty[aria-hidden='true']");
		if (overlay) { overlay.textContent = toPersianDigits(value); }
		if (readOnlyValue && readOnlyValue !== input) { readOnlyValue.textContent = toPersianDigits(value); }
	}

	function itemsByKey(snapshot) {
		var items = new Map();
		snapshot.items.forEach(function (item) { items.set(String(item.key), item); });
		return items;
	}

	function seedConfirmedQuantities(root) {
		(root || document).querySelectorAll("[data-jluxe-cart-item-key] input.qty").forEach(function (input) {
			if (!input.hasAttribute("data-jluxe-cart-confirmed-qty")) {
				input.setAttribute("data-jluxe-cart-confirmed-qty", input.value);
			}
		});
	}

	function rememberConfirmedSnapshot(snapshot) {
		if (!snapshot || !Array.isArray(snapshot.items)) { return; }
		var knownItems = itemsByKey(snapshot);
		document.querySelectorAll("[data-jluxe-cart-item-key]").forEach(function (row) {
			var item = knownItems.get(String(lineKey(row)));
			var input = row.querySelector("input.qty");
			if (item && input) {
				input.setAttribute("data-jluxe-cart-confirmed-qty", String(item.qty));
			}
		});
	}

	function clearCartMessage() {
		var message = document.querySelector("[data-jluxe-cart-ajax-message]");
		if (message) { message.remove(); }
	}

	function showCartMessage(text, isError) {
		var message = document.querySelector("[data-jluxe-cart-ajax-message]");
		if (!message) {
			message = document.createElement("div");
			message.setAttribute("data-jluxe-cart-ajax-message", "");
			var form = document.querySelector("form.woocommerce-cart-form");
			var host = form && form.parentNode;
			if (host && form) { host.insertBefore(message, form); }
		}
		if (message) {
			message.className = isError === false ? "woocommerce-message" : "woocommerce-error";
			message.setAttribute("role", isError === false ? "status" : "alert");
			message.textContent = text;
		}
	}

	function restoreConfirmedQuantity(row) {
		var input = row && row.querySelector("input.qty");
		if (input && input.hasAttribute("data-jluxe-cart-confirmed-qty")) {
			setInputQuantity(input, input.getAttribute("data-jluxe-cart-confirmed-qty"));
		}
	}

	function replaceTotals(html) {
		var current = document.querySelector(".cart_totals");
		if (!current || typeof html !== "string" || !html) { return false; }
		var holder = document.createElement("div");
		holder.innerHTML = html;
		var replacement = holder.querySelector(".cart_totals");
		if (!replacement) { return false; }
		current.replaceWith(replacement);
		if (pendingCheckoutUrl) {
			setPendingCheckoutNavigationBusy(replacement.querySelector(".jluxe-checkout-btn-wrap .checkout-button[href]"));
		}
		return true;
	}

	function replaceCartContent(html) {
		if (typeof html !== "string" || !html) { return false; }
		var holder = document.createElement("div");
		holder.innerHTML = html;
		var replacement = holder.querySelector("[data-jluxe-cart-page-content]");
		var current = document.querySelector("[data-jluxe-cart-page-content]");
		if (!replacement || !current) { return false; }
		current.replaceWith(replacement);
		return true;
	}

	function publishCartUpdate(snapshot, emptied) {
		var publicSnapshot = Object.assign({}, snapshot);
		delete publicSnapshot.cartPage;
		window.dispatchEvent(new CustomEvent("jluxe:cart-updated", { detail: publicSnapshot }));
		if (window.jQuery) {
			if (emptied) {
				window.jQuery(document.body).trigger("wc_cart_emptied");
			} else {
				window.jQuery(document.body).trigger("updated_cart_totals");
			}
			// The theme disables Woo's background cart-fragment poll by default.
			// If a plugin explicitly re-enables it, preserve its refresh lifecycle;
			// otherwise updated_wc_div would launch a redundant second AJAX call.
			if (window.wc_cart_fragments_params) {
				window.jQuery(document.body).trigger("updated_wc_div");
			}
		}
	}

	function isValidCartPageSnapshot(snapshot) {
		if (!snapshot || !Array.isArray(snapshot.items) ||
			!Number.isInteger(snapshot.itemCount) || snapshot.itemCount < 0 ||
			typeof snapshot.subtotalHtml !== "string" || !snapshot.cartPage ||
			typeof snapshot.cartPage.isEmpty !== "boolean") { return false; }
		if (!snapshot.items.every(function (item) {
			return item && typeof item.key === "string" && item.key.length > 0 &&
				Number.isFinite(item.qty) && item.qty > 0;
		})) { return false; }
		var empty = snapshot.items.length === 0;
		if (snapshot.cartPage.isEmpty !== empty || (empty && snapshot.itemCount !== 0)) { return false; }
		var html = empty ? snapshot.cartPage.emptyHtml : snapshot.cartPage.totalsHtml;
		if (typeof html !== "string" || !html.trim()) { return false; }
		var holder = document.createElement("div");
		holder.innerHTML = html;
		return !!holder.querySelector(empty ? "[data-jluxe-cart-page-content]" : ".cart_totals");
	}

	function applyCartSnapshot(snapshot) {
		if (!snapshot || !Array.isArray(snapshot.items) || !snapshot.cartPage) {
			window.location.reload();
			return false;
		}
		rememberConfirmedSnapshot(snapshot);
		clearCartMessage();
		if (typeof snapshot.cartPage.noticesHtml === "string") {
			var noticeHost = document.querySelector(".woocommerce-notices-wrapper");
			if (!noticeHost) {
				noticeHost = document.createElement("div");
				noticeHost.className = "woocommerce-notices-wrapper";
				var cartForm = document.querySelector("form.woocommerce-cart-form");
				if (cartForm && cartForm.parentNode) cartForm.parentNode.insertBefore(noticeHost, cartForm);
			}
			if (noticeHost) noticeHost.innerHTML = snapshot.cartPage.noticesHtml;
		}

		var emptied = snapshot.cartPage.isEmpty === true || snapshot.items.length === 0;
		if (emptied) {
			if (!replaceCartContent(snapshot.cartPage.emptyHtml)) {
				window.location.reload();
				return false;
			}
		} else {
			var knownItems = itemsByKey(snapshot);
			document.querySelectorAll("[data-jluxe-cart-item-key]").forEach(function (row) {
				var item = knownItems.get(String(lineKey(row)));
				if (!item) {
					row.remove();
					return;
				}
				var input = row.querySelector("input.qty");
				if (input) { setInputQuantity(input, item.qty); }
				if (typeof item.lineTotalHtml === "string") {
					row.querySelectorAll("[data-jluxe-cart-item-total]").forEach(function (total) {
						total.innerHTML = item.lineTotalHtml;
					});
				}
			});
			if (!replaceTotals(snapshot.cartPage.totalsHtml)) {
				window.location.reload();
				return false;
			}
		}

		document.querySelectorAll("[data-jluxe-cart-item-key]").forEach(function (row) {
			row.removeAttribute("aria-busy");
			row.removeAttribute("data-jluxe-cart-pending");
		});
		seedConfirmedQuantities(document);
		publishCartUpdate(snapshot, emptied);
		return true;
	}

	function requestBody(operation, key, quantity) {
		var body = new URLSearchParams({
			action: "jluxe_cart",
			nonce: cartSettings.nonce || "",
			op: operation,
			key: String(key),
			cart_page: "1",
		});
		if (quantity !== null && quantity !== undefined) { body.set("qty", String(quantity)); }
		return body;
	}

	function flushCartQueue() {
		if (hasPendingCartMutations()) { return; }
		var latest = queuedSnapshot;
		var messages = queuedMessages.join(" ");
		queuedSnapshot = null;
		queuedMessages = [];
		var applied = true;
		if (latest) { applied = applyCartSnapshot(latest); }
		if (messages) { showCartMessage(messages); }
		if (pendingCheckoutUrl) {
			var hasItems = latest
				? latest.items.length > 0 && latest.cartPage && latest.cartPage.isEmpty !== true
				: !!document.querySelector("body.woocommerce-cart .cart_totals");
			finishPendingCheckoutNavigation(applied && !messages && hasItems);
		}
	}

	function finishMutation(state) {
		state.pending = Math.max(0, state.pending - 1);
		clearBusyIfIdle(state);
		if (state.removing && state.row && !state.row.isConnected && !state.pending && !state.timer) {
			lineStates.delete(lineKey(state.row));
		}
		flushCartQueue();
	}

	function enqueueMutation(operation, key, quantity, row, state, revision) {
		state.pending += 1;
		markBusy(state);

		function execute() {
			var body = requestBody(operation, key, quantity);
			var request;
			try {
				request = window.jluxeCartPost(cartSettings.ajaxUrl, body, cartSettings);
			} catch (error) {
				request = Promise.reject(error);
			}
			function recordFailure(message, knownRejected) {
				queuedMessages.push(message);
				if ("remove" === operation) {
					state.removing = false;
					row.removeAttribute("data-jluxe-cart-removing");
				}
				// Never erase a newer edit to this same line.
				if (knownRejected && state.intentRevision === revision) { restoreConfirmedQuantity(row); }
			}
			return Promise.resolve(request).then(function (payload) {
				if (!payload || payload.success !== true || !isValidCartPageSnapshot(payload.data)) {
					var rejected = !!payload && payload.success === false;
					recordFailure(rejected
						? (payload.data && payload.data.message ? payload.data.message : "تغییر سبد خرید انجام نشد؛ دوباره تلاش کنید.")
						: "وضعیت تغییر سبد مشخص نیست؛ برای اطمینان صفحه را تازه کنید.", rejected);
					return;
				}
				rememberConfirmedSnapshot(payload.data);
				queuedSnapshot = payload.data;
			}, function () {
				recordFailure("وضعیت تغییر سبد مشخص نیست؛ برای اطمینان صفحه را تازه کنید.", false);
			}).then(function (result) {
				finishMutation(state);
				return result;
			}, function (error) {
				finishMutation(state);
				throw error;
			});
		}

		var task = requestQueue.then(execute, execute);
		requestQueue = task.then(function () {}, function () {});
		return task;
	}

	function clearQuantityTimer(input, state) {
		var timer = quantityTimers.get(input);
		if (timer) {
			window.clearTimeout(timer);
			quantityTimers.delete(input);
			if (state.timer === timer) { state.timer = null; }
		}
	}

	function scheduleQuantity(input, immediate) {
		var row = input && input.closest("[data-jluxe-cart-item-key]");
		var key = lineKey(row);
		if (!row || !key) { return false; }
		var state = lineState(row, key);
		if (state.removing) { return true; }
		clearQuantityTimer(input, state);
		var revision = ++intentRevision;
		state.intentRevision = revision;
		state.timer = window.setTimeout(function () {
			state.timer = null;
			quantityTimers.delete(input);
			enqueueMutation("update_qty", key, input.value, row, state, revision);
		}, immediate ? 0 : quantityDebounceMs);
		quantityTimers.set(input, state.timer);
		markBusy(state);
		return true;
	}

	seedConfirmedQuantities(document);
	if (window.jQuery) {
		window.jQuery(document.body).on("updated_wc_div", function () { seedConfirmedQuantities(document); });
	}

	document.addEventListener("click", function (event) {
		if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		var link = event.target.closest && event.target.closest("body.woocommerce-cart .jluxe-checkout-btn-wrap .checkout-button[href]");
		if (!link || (link.target && link.target !== "_self") || !hasPendingCartMutations()) return;
		try {
			if (new URL(link.href, window.location.href).origin !== window.location.origin) return;
		} catch (error) { return; }
		event.preventDefault();
		pendingCheckoutUrl = link.href;
		setPendingCheckoutNavigationBusy(link);
	});

	document.addEventListener("change", function (event) {
		if (isCartQuantityInput(event.target)) { scheduleQuantity(event.target, false); }
	});

	["keydown", "keypress"].forEach(function (eventName) {
		document.addEventListener(eventName, function (event) {
			if ("Enter" !== event.key && 13 !== event.keyCode) { return; }
			if (!isCartQuantityInput(event.target)) { return; }
			event.preventDefault();
			event.stopImmediatePropagation();
			scheduleQuantity(event.target, true);
		}, true);
	});

	document.addEventListener("click", function (event) {
		var link = event.target.closest && event.target.closest("[data-jluxe-cart-remove]");
		if (!link) { return; }
		var row = link.closest("[data-jluxe-cart-item-key]");
		var key = lineKey(row);
		if (!row || !key) { return; }
		event.preventDefault();
		var state = lineState(row, key);
		if (state.removing) { return; }
		state.removing = true;
		row.setAttribute("data-jluxe-cart-removing", "");
		markBusy(state);
		row.querySelectorAll("input.qty").forEach(function (input) { clearQuantityTimer(input, state); });
		var revision = ++intentRevision;
		state.intentRevision = revision;
		enqueueMutation("remove", key, null, row, state, revision);
	});

	function enqueueCouponMutation(operation, code) {
		var form = document.querySelector("form.woocommerce-cart-form");
		if (!form || !code) return false;
		var body = new URLSearchParams({
			action: "jluxe_cart",
			nonce: cartSettings.nonce || "",
			op: operation,
			coupon_code: code,
			cart_page: "1",
		});
		form.setAttribute("aria-busy", "true");
		function execute() {
			return window.jluxeCartPost(cartSettings.ajaxUrl, body, cartSettings).then(function (payload) {
				if (!payload || payload.success !== true || !isValidCartPageSnapshot(payload.data)) {
					var message = payload && payload.data && payload.data.message
						? payload.data.message
						: "اعمال کد تخفیف تأیید نشد؛ وضعیت سبد را تازه‌سازی کنید.";
					showCartMessage(message);
					if (!payload || payload.success !== false) window.location.reload();
					return;
				}
				if (applyCartSnapshot(payload.data) && typeof payload.data.cartPage.noticesHtml !== "string") {
					showCartMessage("apply_coupon" === operation ? "کد تخفیف با موفقیت اعمال شد." : "کد تخفیف از سبد حذف شد.", false);
				}
			}, function () {
				showCartMessage("وضعیت تغییر کد تخفیف مشخص نیست؛ صفحه را تازه کنید و سبد را بررسی کنید.");
				window.location.reload();
			});
		}
		var task = requestQueue.then(execute, execute);
		requestQueue = task.then(function () {}, function () {});
		return task.finally(function () { if (form.isConnected) form.removeAttribute("aria-busy"); });
	}

	document.addEventListener("submit", function (event) {
		var form = event.target;
		if (!form || !form.matches || !form.matches("form.woocommerce-cart-form")) return;
		var submitter = event.submitter;
		if (submitter && "update_cart" === submitter.name) return;
		var couponInput = form.querySelector("#coupon_code[name='coupon_code']");
		if (!couponInput) return;
		if (submitter && "apply_coupon" !== submitter.name) return;
		var code = String(couponInput.value || "").trim();
		if (!code) return; // Keep WooCommerce's native validation/fallback for an empty field.
		event.preventDefault();
		enqueueCouponMutation("apply_coupon", code);
	}, true);

	document.addEventListener("click", function (event) {
		var remove = event.target.closest && event.target.closest("a.woocommerce-remove-coupon");
		if (!remove || !document.querySelector("form.woocommerce-cart-form")) return;
		var code = remove.getAttribute("data-coupon") || "";
		if (!code) {
			try { code = new URL(remove.href, window.location.href).searchParams.get("remove_coupon") || ""; } catch (error) {}
		}
		if (!code) return;
		event.preventDefault();
		enqueueCouponMutation("remove_coupon", code);
	});
})();

/* @jluxe-bundle:cart-checkout:end */

/* @jluxe-bundle:product:start */
/**
 * گالری تصویر صفحه‌ی محصول (woocommerce/single-product/product-image.php):
 * جابه‌جایی بین تصاویر با opacity + به‌روزرسانی شمارنده‌ی فعال. ناوبری هم با
 * دو دکمه‌ی قبلی/بعدی و هم با کلیکِ مستقیم روی هر تامبنیلِ ردیفِ زیرِ عکس
 * (data-jluxe-gallery-thumb) ممکنه — کلیکِ تامبنیل مستقیم ایندکسِ همون
 * تامبنیل رو ست می‌کنه (نه relative مثلِ prev/next).
 */
(function () {
	document.addEventListener("click", function (event) {
		var gallery = event.target.closest("[data-jluxe-gallery]");
		if (!gallery) {
			return;
		}

		var images = gallery.querySelectorAll("[data-jluxe-gallery-image]");
		if (images.length < 2) {
			return;
		}

		/*
		 * باگِ واقعیِ پیدا‌شده: قبلاً «تصویرِ فعلی» با چک‌کردنِ img.style.opacity
		 * (فقط استایلِ inline) تشخیص داده می‌شد؛ ولی رنگِ اولیه‌ی هر تصویر
		 * (opacity-100/opacity-0) با کلاسِ Tailwind تویِ خودِ PHP ست می‌شه،
		 * نه inline style — پس تا قبل از اولین کلیک، style.opacity همه‌ی
		 * عکس‌ها رشته‌ی خالیه، که "" !== "0" همیشه true می‌ده و حلقه با آخرین
		 * عکس (نه عکسِ واقعاً نمایان) تموم می‌شد. قبلاً چون کلیک روی تامبنیل
		 * ایندکس رو مستقیم از data-attribute می‌گرفت (نه از رویِ این تشخیص)
		 * دیده نمی‌شد؛ با حذفِ تامبنیل‌ها، اولین کلیکِ روی فلش همیشه به‌جای
		 * تصویرِ درست، تصویرِ آخر رو مبنا می‌گرفت. حالا ایندکسِ فعلی مستقیم
		 * رو خودِ گالری نگه‌داری می‌شه (data-jluxe-gallery-current)، نه از
		 * حدسِ رویِ استایل.
		 */
		var current = parseInt(gallery.getAttribute("data-jluxe-gallery-current"), 10);
		if (isNaN(current)) {
			current = 0;
		}

		var next = current;
		var prevButton = event.target.closest("[data-jluxe-gallery-prev]");
		var nextButton = event.target.closest("[data-jluxe-gallery-next]");
		var thumbButton = event.target.closest("[data-jluxe-gallery-thumb]");

		if (prevButton) {
			next = (current - 1 + images.length) % images.length;
		} else if (nextButton) {
			next = (current + 1) % images.length;
		} else if (thumbButton) {
			next = parseInt(thumbButton.getAttribute("data-jluxe-gallery-thumb"), 10);
			if (isNaN(next) || next === current) {
				return;
			}
		} else {
			return;
		}

		gallery.setAttribute("data-jluxe-gallery-current", String(next));

		images.forEach(function (img, i) {
			img.style.opacity = i === next ? "1" : "0";
		});

		var thumbs = gallery.querySelectorAll("[data-jluxe-gallery-thumb]");
		thumbs.forEach(function (thumb, i) {
			thumb.classList.toggle("border-primary", i === next);
			thumb.classList.toggle("border-border", i !== next);
		});

		var counter = gallery.querySelector("[data-jluxe-gallery-counter]");
		if (counter) {
			var faDigits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
			var toFa = function (n) {
				return String(n)
					.split("")
					.map(function (d) {
						return faDigits[d] || d;
					})
					.join("");
			};
			counter.textContent = toFa(next + 1) + " / " + toFa(images.length);
		}
	});
})();
/* @jluxe-bundle:product:end */

/**
 * جعبه‌ی قیمتِ صفحه‌ی محصولِ متغیر (woocommerce/single-product/price.php):
 * چون قیمت/تخفیف/موجودیِ واقعی مالِ variation انتخاب‌شده‌ست، به رویدادهای
 * واقعیِ found_variation/reset_data که خودِ assets/js/frontend/add-to-cart-variation.js
 * ووکامرس روی .variations_form دیسپچ می‌کنه گوش می‌دیم — نه polling.
 * قیمتِ فعلی/خط‌خورده مستقیم از HTML واقعیِ ووکامرس (variation.price_html که
 * خودش با wc_price() و تنظیماتِ واقعیِ سایت — تومان/جداکننده/رقم فارسی —
 * ساخته شده) گرفته می‌شه؛ این‌جوری نیازی به بازسازیِ فرمتِ عدد در JS نیست.
 *
 * این تابع برای هر .variations_form که واقعاً وجود داره صدا زده می‌شه —
 * هم برای فرمِ ایستای صفحه‌ی محصول (رندرشده هنگام بارگذاری صفحه) هم برای
 * فرمِ مودالِ افزودنِ سریع (که با AJAX بعد از بارگذاریِ صفحه به DOM اضافه
 * می‌شه؛ قبلاً این بایندینگ فقط یک‌بار روی اولین .variations_form موجودِ
 * لحظه‌ی بارگذاریِ اسکریپت انجام می‌شد، پس فرمِ مودال که دیرتر تزریق می‌شه
 * اصلاً این listener رو نمی‌گرفت و قیمت بعد از انتخابِ سایز/رنگ در مودال
 * برای همیشه مخفی می‌موند — باگِ واقعیِ گزارش‌شده). محلِ صدا زدنش رو در
 * پایینِ همین فایل (برای فرمِ ایستا) و در بخشِ مودال (بعد از تزریقِ HTML
 * و wc_variation_form()) ببین.
 */
function jluxeBindPriceBox(form) {
	var $ = window.jQuery;
	if (!$ || !form) {
		return;
	}
	var $form = $(form);
	var $priceBox = $form.find("[data-jluxe-price-box]").first();
	if (!$form.length || !$priceBox.length || $form.data("jluxePriceBoxBound")) {
		return;
	}
	$form.data("jluxePriceBoxBound", true);

	var faDigitsMap = { "0": "۰", "1": "۱", "2": "۲", "3": "۳", "4": "۴", "5": "۵", "6": "۶", "7": "۷", "8": "۸", "9": "۹" };
	function jluxeFaDigits(str) {
		return String(str).replace(/[0-9]/g, function (d) {
			return faDigitsMap[d];
		});
	}
	var stockIcon =
		'<svg class="size-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>';

	var $discountRow = $priceBox.find("[data-jluxe-price-discount-row]");
	var $badge = $priceBox.find("[data-jluxe-price-badge]");
	var $strike = $priceBox.find("[data-jluxe-price-strike]");
	var $current = $priceBox.find("[data-jluxe-price-current]");
	var $saving = $priceBox.find("[data-jluxe-price-saving]");
	var $stock = $priceBox.find("[data-jluxe-price-stock]");
	var defaultCurrentHtml = $current.html();
	var defaultStockHtml = $stock.html();
	var priceBoxEl = $priceBox[0];

	/*
	 * وقتی قیمت/بج‌تخفیف/موجودی یهو ظاهر می‌شن، ارتفاعِ priceBoxEl یهو
	 * زیاد می‌شه و کل مودال (باگِ واقعیِ گزارش‌شده: «کادر دراز می‌شه») به‌جای
	 * جابه‌جاییِ نرم، با یک پرش دیده می‌شه. با تکنیکِ FLIP (ارتفاعِ قبل رو
	 * اندازه می‌گیریم، محتوا رو آپدیت می‌کنیم، ارتفاعِ بعد رو اندازه می‌گیریم،
	 * از قبل به بعد با transition انیمیت می‌کنیم، بعدش height رو auto
	 * برمی‌گردونیم که تغییراتِ بعدی/ریسپانسیو گیر نکنن) این پرش حذف می‌شه.
	 */
	function jluxeAnimateBoxHeight(mutate) {
		if (!priceBoxEl) {
			mutate();
			return;
		}
		// ووکامرس گاهی reset_data و found_variation رو پشت‌سرِ هم/سینکرون
		// (بدون فرصتِ paint بینشون) dispatch می‌کنه؛ اگه انیمیشنِ قبلی هنوز
		// در جریانه، callback معلقش رو لغو می‌کنیم تا فقط مقصدِ نهایی (آخرین
		// mutate) اعمال بشه، نه دو انیمیشنِ رقیب که با هم تداخل کنن.
		if (priceBoxEl._jluxeAnimCancel) {
			priceBoxEl._jluxeAnimCancel();
		}

		var startHeight = priceBoxEl.getBoundingClientRect().height;
		mutate();
		var endHeight = priceBoxEl.scrollHeight;
		if (startHeight === endHeight) {
			return;
		}

		priceBoxEl.style.height = startHeight + "px";
		priceBoxEl.style.overflow = "hidden";
		// eslint-disable-next-line no-unused-expressions
		priceBoxEl.offsetHeight;

		var cancelled = false;
		priceBoxEl._jluxeAnimCancel = function () {
			cancelled = true;
		};

		function grow() {
			if (cancelled) {
				return;
			}
			priceBoxEl.style.transition = "height 260ms ease";
			priceBoxEl.style.height = endHeight + "px";
		}
		function finish() {
			if (cancelled) {
				return;
			}
			cancelled = true;
			clearTimeout(growTimeoutId);
			clearTimeout(settleTimeoutId);
			priceBoxEl.removeEventListener("transitionend", onTransitionEnd);
			priceBoxEl.style.height = "";
			priceBoxEl.style.overflow = "";
			priceBoxEl.style.transition = "";
			priceBoxEl._jluxeAnimCancel = null;
		}
		function onTransitionEnd(event) {
			if (event.propertyName === "height") {
				finish();
			}
		}

		// هم rAF (مسیرِ نرمِ معمولی وقتی تب دیده می‌شه) هم یک fallback با
		// setTimeout (چون rAF توی تبِ پس‌زمینه/غیرِ‌قابل‌مشاهده اصلاً اجرا
		// نمی‌شه و انیمیشن برای همیشه با overflow:hidden گیر می‌کرد — تستِ
		// همین محیطِ خودکار دقیقاً همین حالت رو نشون داد، document.hidden
		// true بود و rAF هیچ‌وقت صدا زده نشد).
		requestAnimationFrame(grow);
		var growTimeoutId = setTimeout(grow, 50);
		var settleTimeoutId = setTimeout(finish, 450);
		priceBoxEl.addEventListener("transitionend", onTransitionEnd);
	}

	$form.on("found_variation", function (event, variation) {
		jluxeAnimateBoxHeight(function () {
			var $parsed = $("<div></div>").html(variation.price_html || "");
			var $del = $parsed.find("del").first();
			var $ins = $parsed.find("ins").first();

			if ($del.length && $ins.length) {
				var pct = 0;
				if (variation.display_regular_price > 0) {
					pct = Math.round(100 - (variation.display_price / variation.display_regular_price) * 100);
				}
				$badge.text(jluxeFaDigits(String(pct)));
				$strike.html($del.html());
				$current.html($ins.html());
				$discountRow.removeClass("hidden").addClass("flex");
			} else {
				$current.html(variation.price_html || "");
				$discountRow.addClass("hidden").removeClass("flex");
			}
			// طبقِ درخواستِ کاربر: قیمت تا وقتی سواچی واقعاً انتخاب/found_variation
			// نشده مخفیه (price.php: hidden پیش‌فرض روی data-jluxe-price-current) —
			// همین‌جا که یک variation واقعی پیدا شده، نمایش داده می‌شه.
			$current.removeClass("hidden");
			// خطِ سود سبز طبقِ درخواستِ صریحِ کاربر («روی محصولِ متغیر هم نشون
			// بده») حالا از jluxe_saving_html استفاده می‌کنه — یک رشته‌ی
			// آماده‌ی سرور (inc/woocommerce.php: jluxe_variation_saving_html)
			// که با wc_price() واقعیِ خودِ سایت ساخته شده، نه بازسازیِ عدد در JS.
			if ($del.length && $ins.length && variation.jluxe_saving_html) {
				$saving.html(variation.jluxe_saving_html).removeClass("hidden");
			} else {
				$saving.addClass("hidden").text("");
			}

			var stockText = $("<div></div>").html(variation.availability_html || "").text().trim();
			if (stockText) {
				$stock.html('<p class="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-text-muted">' + stockIcon + jluxeFaDigits(stockText) + "</p>");
			} else {
				$stock.empty();
			}
		});
	});

	$form.on("reset_data", function () {
		jluxeAnimateBoxHeight(function () {
			$current.html(defaultCurrentHtml).addClass("hidden");
			$discountRow.addClass("hidden").removeClass("flex");
			$saving.addClass("hidden").text("");
			$stock.html(defaultStockHtml);
		});
	});
}
jluxeBindPriceBox(document.querySelector(".variations_form[data-product_variations]"));

/**
 * The classic product layout owns a custom gallery rather than WooCommerce's
 * .woocommerce-product-gallery. Mirror the selected variation image into its
 * main image, first thumbnail, and full-screen slide; the default layout stays
 * on WooCommerce's native variation-image handler.
 */
function jluxeBindClassicVariationGallery(form) {
	var $ = window.jQuery;
	if (!$ || !form) {
		return;
	}
	var root = form.closest(".jluxe-cp3");
	var gallery = root && root.querySelector("[data-cp3-gallery]");
	if (!gallery) {
		return;
	}
	var $form = $(form);
	if ($form.data("jluxeClassicGalleryBound")) {
		return;
	}
	var mainImage = gallery.querySelector("[data-cp3-zoom-img]");
	var modalImage = root.querySelector("[data-jluxe-gallery-modal-image]");
	if (!mainImage || !modalImage) {
		return;
	}
	$form.data("jluxeClassicGalleryBound", true);

	var firstThumb = gallery.querySelector("[data-cp3-thumb]");
	var firstThumbImage = firstThumb && firstThumb.querySelector("img");
	var imageAttributes = ["src", "srcset", "sizes", "width", "height", "alt", "data-full"];
	var thumbAttributes = ["data-full"];
	var thumbImageAttributes = ["src", "srcset", "sizes", "alt"];
	var modalAttributes = ["data-src", "data-srcset", "data-sizes", "src", "srcset", "sizes", "alt"];

	function rememberAttributes(element, names) {
		var saved = {};
		if (!element) {
			return saved;
		}
		names.forEach(function (name) {
			saved[name] = element.hasAttribute(name) ? element.getAttribute(name) : null;
		});
		return saved;
	}
	function restoreAttributes(element, saved) {
		if (!element) {
			return;
		}
		Object.keys(saved).forEach(function (name) {
			if (saved[name] === null) {
				element.removeAttribute(name);
			} else {
				element.setAttribute(name, saved[name]);
			}
		});
	}
	function setOrRemove(element, name, value) {
		if (!element) {
			return;
		}
		if (value === undefined || value === null || value === "") {
			element.removeAttribute(name);
		} else {
			element.setAttribute(name, String(value));
		}
	}

	var original = {
		main: rememberAttributes(mainImage, imageAttributes),
		thumb: rememberAttributes(firstThumb, thumbAttributes),
		thumbImage: rememberAttributes(firstThumbImage, thumbImageAttributes),
		modal: rememberAttributes(modalImage, modalAttributes),
		galleryIndex: gallery.getAttribute("data-jluxe-gallery-current") || "0",
	};

	function syncGalleryThumbs(activeIndex) {
		var thumbs = gallery.querySelectorAll("[data-cp3-thumb]");
		if (!gallery.querySelector("[data-reference-gallery-index]")) {
			/* Preserve the existing Classic layout's index-based behavior unchanged. */
			thumbs.forEach(function (thumb, index) {
				thumb.classList.toggle("is-active", index === activeIndex);
			});
			return;
		}
		thumbs.forEach(function (thumb, fallbackIndex) {
			var rawIndex = thumb.getAttribute("data-reference-gallery-index") || thumb.getAttribute("data-cp3-thumb-index");
			var thumbIndex = parseInt(rawIndex, 10);
			if (isNaN(thumbIndex)) { thumbIndex = fallbackIndex; }
			var selected = thumbIndex === activeIndex;
			thumb.classList.toggle("is-active", selected);
			thumb.setAttribute("aria-pressed", selected ? "true" : "false");
		});
	}
	function selectFirstGalleryImage() {
		gallery.setAttribute("data-jluxe-gallery-current", "0");
		syncGalleryThumbs(0);
	}
	function updateMainImageSwitchingState(previousSource) {
		if (previousSource !== mainImage.getAttribute("src")) {
			mainImage.classList.add("is-switching");
		}
		if (mainImage.complete && mainImage.naturalWidth) {
			mainImage.classList.remove("is-switching");
		}
	}
	var skuDisplays = Array.prototype.slice.call(root.querySelectorAll(".cp3-sku[data-cp3-sku], [data-reference-sku]"));
	var originalSku = skuDisplays.length ? (skuDisplays[0].querySelector("bdi") || skuDisplays[0]).textContent.trim() : "";
	function updateVariationSku(sku, fallbackToOriginal) {
		var nextSku = String(sku || "").trim();
		skuDisplays.forEach(function (display) {
			var parentSku = String(display.getAttribute("data-parent-sku") || "").trim();
			var value = nextSku || parentSku || (fallbackToOriginal ? originalSku : "");
			var target = display.querySelector("bdi") || display;
			if (target === display) {
				display.textContent = "کد محصول: " + value;
			} else {
				target.textContent = value;
			}
		});
	}
	function restoreGalleryImage() {
		var previousSource = mainImage.getAttribute("src");
		restoreAttributes(mainImage, original.main);
		restoreAttributes(firstThumb, original.thumb);
		restoreAttributes(firstThumbImage, original.thumbImage);
		restoreAttributes(modalImage, original.modal);
		updateMainImageSwitchingState(previousSource);
		gallery.setAttribute("data-jluxe-gallery-current", original.galleryIndex);
		syncGalleryThumbs(Number(original.galleryIndex));
	}
	function showVariationImage(variation) {
		var image = variation && variation.image;
		updateVariationSku(variation && variation.sku || "");
		if (!image || !image.src) {
			restoreGalleryImage();
			updateVariationSku(variation && variation.sku || "");
			return;
		}

		var fullSrc = image.full_src || image.src;
		var previousSource = mainImage.getAttribute("src");
		setOrRemove(mainImage, "src", image.src);
		setOrRemove(mainImage, "srcset", image.srcset);
		setOrRemove(mainImage, "sizes", image.sizes);
		setOrRemove(mainImage, "width", image.src_w);
		setOrRemove(mainImage, "height", image.src_h);
		setOrRemove(mainImage, "alt", image.alt || original.main.alt || "");
		setOrRemove(mainImage, "data-full", fullSrc);
		updateMainImageSwitchingState(previousSource);

		if (firstThumb) {
			setOrRemove(firstThumb, "data-full", fullSrc);
		}
		if (firstThumbImage) {
			setOrRemove(firstThumbImage, "src", image.thumb_src || image.gallery_thumbnail_src || image.src);
			if (image.srcset) { setOrRemove(firstThumbImage, "srcset", image.srcset); setOrRemove(firstThumbImage, "sizes", "96px"); } else { firstThumbImage.removeAttribute("srcset"); firstThumbImage.removeAttribute("sizes"); }
		}

		setOrRemove(modalImage, "data-src", fullSrc);
		setOrRemove(modalImage, "data-srcset", "");
		setOrRemove(modalImage, "data-sizes", "95vw");
		setOrRemove(modalImage, "alt", image.alt || original.modal.alt || "");
		// showImage() lazy-loads from data-src, but keep an already-open/loaded
		// first slide in sync as well, without eagerly loading an unopened modal.
		if (modalImage.hasAttribute("src")) {
			setOrRemove(modalImage, "src", fullSrc);
			modalImage.removeAttribute("srcset");
			setOrRemove(modalImage, "sizes", "95vw");
		}
		selectFirstGalleryImage();
	}

	$form.on("found_variation.jluxeClassicGallery", function (event, variation) {
		showVariationImage(variation);
	});
	$form.on("reset_data.jluxeClassicGallery hide_variation.jluxeClassicGallery", function () {
		restoreGalleryImage();
		updateVariationSku("", true);
	});
}

/**
 * ردیفِ «تعداد»ی صفحه‌ی محصولِ متغیر (woocommerce/single-product/
 * add-to-cart/variation-add-to-cart-button.php: data-jluxe-qty-row) —
 * باگِ واقعیِ گزارش‌شده: برای تنوعی که «فروش تکی» (sold individually) یا
 * موجودیش دقیقاً ۱ عدده، خودِ اسکریپتِ هسته‌ی ووکامرس
 * (add-to-cart-variation.js: onFoundVariation) کلِ .quantity رو با
 * jQuery .hide() مخفی می‌کنه (فرضش: چیزی برای تغییر نیست) — یعنی مشتری
 * اصلاً نمی‌دید داره چند عدد می‌خره. این تابع روی همون رویدادِ
 * found_variation (بعد از هسته‌ی ووکامرس، دقیقاً همون ترتیبی که
 * jluxeBindPriceBox هم ازش استفاده می‌کنه) دوباره ردیف رو نمایان می‌کنه؛
 * اگه تنوع واقعاً ثابت روی ۱ عدده، دکمه‌های +/- رو غیرفعال می‌کنه (نه
 * پنهان) تا مشتری «۱ عدد» رو ببینه ولی نتونه زیادش کنه. اگه تنوع واقعاً
 * ناموجود/غیرقابل‌خرید باشه، کلِ ردیف با یک نشانِ «ناموجود» جایگزین می‌شه.
 */
function jluxeBindQtyAvailability(form) {
	var $ = window.jQuery;
	if (!$ || !form) {
		return;
	}
	var $form = $(form);
	var qtyRow = form.querySelector("[data-jluxe-qty-row]");
	if (!qtyRow || $form.data("jluxeQtyAvailabilityBound")) {
		return;
	}
	$form.data("jluxeQtyAvailabilityBound", true);

	var oosEl = form.querySelector("[data-jluxe-qty-oos]");
	var decBtn = qtyRow.querySelector('[data-jluxe-qty-step="decrease"]');
	var incBtn = qtyRow.querySelector('[data-jluxe-qty-step="increase"]');
	var qtyInput = qtyRow.querySelector("input.qty");
	var qtyInner = qtyRow.querySelector(".quantity");
	var faOverlay = qtyRow.querySelector("[data-jluxe-qty-fa]");

	/*
	 * باگِ واقعیِ گزارش‌شده (با تستِ زنده روی همین انگشتر پیدا شد): این‌جا
	 * از attribute واقعیِ hidden برای مخفی‌کردنِ qtyRow/oosEl استفاده
	 * می‌کردیم، ولی چون خودِ این عنصرها کلاسِ Tailwindِ flex هم دارن، قانونِ
	 * پیش‌فرضِ [hidden]{display:none} مرورگر با قانونِ .flex هم‌اختصاصیته و
	 * چون .flex در stylesheet دیرتر میاد (لایه‌ی utility بعد از base)، برنده
	 * می‌شه — یعنی با وجودِ hidden=true، عنصر همچنان به‌صورتِ flex دیده
	 * می‌شد (دقیقاً همون الگویی که .jluxe-checkout-step-actions [hidden]
	 * قبلاً برایِ همین مشکل !important گرفته بود). راه‌حل این‌جا: مستقیم
	 * style.display رو ست می‌کنیم، نه فقط attribute رو.
	 */
	function setRowVisible(el, visible) {
		if (!el) {
			return;
		}
		el.hidden = !visible;
		el.style.display = visible ? "" : "none";
	}
	var faDigitsMap = { "0": "۰", "1": "۱", "2": "۲", "3": "۳", "4": "۴", "5": "۵", "6": "۶", "7": "۷", "8": "۸", "9": "۹" };

	function setFixedQty(value) {
		if (!qtyInput) {
			return;
		}
		qtyInput.value = value;
		qtyInput.dispatchEvent(new Event("change", { bubbles: true }));
		if (faOverlay) {
			faOverlay.textContent = String(value).replace(/[0-9]/g, function (d) {
				return faDigitsMap[d];
			});
		}
	}

	$form.on("found_variation", function (event, variation) {
		var purchasable = variation.is_purchasable && variation.is_in_stock && variation.variation_is_visible;
		if (!purchasable) {
			setRowVisible(qtyRow, false);
			setRowVisible(oosEl, true);
			return;
		}
		setRowVisible(qtyRow, true);
		setRowVisible(oosEl, false);
		// باگِ واقعیِ گزارش‌شده: برای تنوعِ «فروش تکی» خودِ ووکامرس همین‌جا
		// (add-to-cart-variation.js: onFoundVariation) .quantity رو با
		// jQuery .hide() (یعنی style.display=none) مخفی می‌کنه — چون بعد از
		// اجرای اون کد به این‌جا می‌رسیم، این‌جا صریحاً دوباره نمایانش
		// می‌کنیم؛ فقط دکمه‌های +/- (نه خودِ ردیف) غیرفعال می‌شن.
		if (qtyInner) {
			qtyInner.style.display = "";
		}

		var maxQty = parseFloat(variation.max_qty);
		var fixed = "yes" === variation.is_sold_individually || (!isNaN(maxQty) && maxQty <= 1);
		if (decBtn) {
			decBtn.disabled = fixed;
		}
		if (incBtn) {
			incBtn.disabled = fixed;
		}
		if (fixed) {
			setFixedQty(1);
		}
	});

	$form.on("reset_data", function () {
		setRowVisible(qtyRow, true);
		setRowVisible(oosEl, false);
		if (qtyInner) {
			qtyInner.style.display = "";
		}
		if (decBtn) {
			decBtn.disabled = false;
		}
		if (incBtn) {
			incBtn.disabled = false;
		}
	});
}
jluxeBindQtyAvailability(document.querySelector(".variations_form[data-product_variations]"));

/** Keep the CP3 buy-box price in sync with WooCommerce's resolved variation. */
function jluxeBindCp3VariationPrice(form) {
	var $ = window.jQuery;
	if (!$ || !form) {
		return;
	}
	var root = form.closest(".jluxe-cp3");
	var priceBox = root && root.querySelector("[data-cp3-price]");
	if (!priceBox || form.jluxeCp3VariationPriceBound) {
		return;
	}

	form.jluxeCp3VariationPriceBound = true;
	var $form = $(form);
	var emptyPrice = priceBox.getAttribute("data-cp3-empty-text") || "";
	var initialPriceHtml = priceBox.innerHTML;
	var initialPriceIsPlaceholder = priceBox.classList.contains("is-placeholder");
	var attributeSelects = Array.prototype.slice.call(form.querySelectorAll('select[name^="attribute_"]'));
	var initialAttributes = attributeSelects.map(function (select) { return select.value; });

	function stillHasInitialSelection() {
		var currentSelects = form.querySelectorAll('select[name^="attribute_"]');
		if (!initialAttributes.length || currentSelects.length !== initialAttributes.length) {
			return false;
		}
		for (var index = 0; index < currentSelects.length; index++) {
			if (!initialAttributes[index] || currentSelects[index].value !== initialAttributes[index]) {
				return false;
			}
		}
		return true;
	}

	function restoreInitialPriceOrPrompt() {
		/* WooCommerce can emit reset_data while initializing a preselected form.
		 * Keep the server-rendered exact default price if the real selects still
		 * represent that same default; a shopper reset/change still clears it. */
		if (stillHasInitialSelection() && initialPriceHtml.trim() && !initialPriceIsPlaceholder) {
			priceBox.innerHTML = initialPriceHtml;
			priceBox.classList.remove("is-placeholder");
			return;
		}
		priceBox.textContent = emptyPrice;
		priceBox.classList.toggle("is-placeholder", emptyPrice !== "");
	}

	function showVariationPrice(variation) {
		if (!variation || !(parseInt(variation.variation_id, 10) > 0)) {
			restoreInitialPriceOrPrompt();
			return;
		}
		if (variation.is_in_stock === false) {
			priceBox.textContent = "ناموجود";
			priceBox.classList.add("is-placeholder");
			return;
		}
		if (variation.is_purchasable === false) {
			priceBox.textContent = "در حال حاضر قابل خرید نیست";
			priceBox.classList.add("is-placeholder");
			return;
		}
		var priceHtml = typeof variation.price_html === "string" ? variation.price_html : "";
		if (!priceHtml.trim()) {
			priceBox.textContent = "قیمت این تنوع ثبت نشده است";
			priceBox.classList.add("is-placeholder");
			return;
		}
		priceBox.innerHTML = priceHtml;
		priceBox.classList.remove("is-placeholder");
	}

	$form.on("found_variation.jluxeCp3Price", function (event, variation) {
		showVariationPrice(variation);
	}).on("reset_data.jluxeCp3Price hide_variation.jluxeCp3Price", restoreInitialPriceOrPrompt);
}

/** Keep low-stock warnings in both CP3 layouts in sync with the selected variation. */
function jluxeBindCp3StockWarning(form) {
	var $ = window.jQuery;
	if (!$ || !form) {
		return;
	}
	var root = form.closest(".jluxe-cp3");
	var stockSlots = root && root.querySelectorAll("[data-cp3-low-stock]");
	if (!stockSlots || !stockSlots.length || form.jluxeCp3StockWarningBound) {
		return;
	}

	form.jluxeCp3StockWarningBound = true;
	var $form = $(form);
	var initialValue = form.getAttribute("data-cp3-low-stock-initial-quantity");
	var initialQuantity = initialValue !== null && initialValue !== "" && isFinite(Number(initialValue)) ? Number(initialValue) : null;
	var selects = Array.prototype.slice.call(form.querySelectorAll('select[name^="attribute_"]'));
	var initialAttributes = selects.map(function (select) { return select.value; });
	var threshold = parseInt(form.getAttribute("data-cp3-low-stock-threshold") || "10", 10);
	if (isNaN(threshold) || threshold < 1) {
		threshold = 10;
	}
	var faDigitsMap = { "0": "۰", "1": "۱", "2": "۲", "3": "۳", "4": "۴", "5": "۵", "6": "۶", "7": "۷", "8": "۸", "9": "۹" };

	function formatFaDigits(value) {
		return String(value).replace(/[0-9]/g, function (digit) { return faDigitsMap[digit]; });
	}

	function stillHasInitialSelection() {
		var currentSelects = form.querySelectorAll('select[name^="attribute_"]');
		if (!initialAttributes.length || currentSelects.length !== initialAttributes.length) {
			return false;
		}
		for (var index = 0; index < currentSelects.length; index++) {
			if (!initialAttributes[index] || currentSelects[index].value !== initialAttributes[index]) {
				return false;
			}
		}
		return true;
	}

	function setLowStockQuantity(quantity, available) {
		var numericQuantity = quantity !== null && quantity !== undefined && quantity !== "" ? Number(quantity) : NaN;
		var showWarning = available && isFinite(numericQuantity) && numericQuantity > 0 && numericQuantity <= threshold;
		for (var slotIndex = 0; slotIndex < stockSlots.length; slotIndex++) {
			var slot = stockSlots[slotIndex];
			slot.hidden = !showWarning;
			slot.style.display = showWarning ? "" : "none";
			var quantityNode = slot.querySelector("[data-cp3-stock-quantity]");
			if (!showWarning) {
				if (quantityNode) {
					quantityNode.textContent = "";
				}
				continue;
			}
			if (quantityNode) {
				quantityNode.textContent = formatFaDigits(numericQuantity);
			}
		}
	}

	function updateFromVariation(variation) {
		if (!variation || variation.is_in_stock === false || variation.is_purchasable === false || !Object.prototype.hasOwnProperty.call(variation, "jluxe_stock_quantity")) {
			setLowStockQuantity(null, false);
			return;
		}
		setLowStockQuantity(variation.jluxe_stock_quantity, true);
	}

	$form.on("found_variation.jluxeCp3StockWarning", function (event, variation) {
		updateFromVariation(variation);
	}).on("reset_data.jluxeCp3StockWarning hide_variation.jluxeCp3StockWarning", function () {
		if (stillHasInitialSelection()) {
			setLowStockQuantity(initialQuantity, true);
		} else {
			setLowStockQuantity(null, false);
		}
	});
}

/**
 * R65: unavailable variations are never selectable in any UI.
 *
 * The WooCommerce data-product_variations payload is authoritative: it
 * includes out-of-stock rows with is_in_stock=false. An option is selectable
 * only if an in-stock variation supports its value (or a wildcard) and is
 * compatible with the other currently selected attributes. Apply that rule to
 * the native select, visible swatches, and CP3 pills alike.
 */
function jluxeSyncVariationAvailability(form) {
	var raw = form.getAttribute("data-product_variations") || "[]";
	var variations;
	try { variations = JSON.parse(raw) || []; } catch (e) { variations = []; }
	var hideOutOfStock = form.getAttribute("data-jluxe-hide-oos-variations") === "1";
	if (hideOutOfStock && (!Array.isArray(variations) || !variations.length)) {
		try { variations = JSON.parse(form.getAttribute("data-jluxe-stock-variations") || "[]") || []; } catch (e) { variations = []; }
	}
	if (!Array.isArray(variations) || !variations.length) { return; }

	/* R68: کلیدِ ویژگی در data-product_variations و name ی select هر دو
	sanitize_title اند ولی برای نام‌های فارسی percent-encoded ذخیره می‌شوند —
	تطبیق با decodeURIComponent تا طرفین حتی با تفاوتِ encode بخوانند. */
	var decodeKey = function (key) { return (key || "").replace(/^attribute_/, ""); };
	var sameKey = function (a, b) {
		if (a === b) { return true; }
		try { return decodeURIComponent(a) === decodeURIComponent(b); } catch (e) { return false; }
	};
	var selects = form.querySelectorAll("select[name^=\"attribute_\"]");
	var optionValuesBySelect = Object.create(null);
	selects.forEach(function (select) {
		var name = decodeKey(select.getAttribute("name"));
		var current = {};
		selects.forEach(function (other) {
			if (other !== select && other.value) { current[decodeKey(other.getAttribute("name"))] = other.value; }
		});
		var optionValues = {};
		Array.prototype.forEach.call(select.options, function (opt) {
			if (!opt.value) { return; }
			var selectable = variations.some(function (v) {
				if (!v || v.is_in_stock === false) { return false; }
				var attrs = v.attributes || {};
				var suffixes = {};
				Object.keys(attrs).forEach(function (k) { suffixes[decodeKey(k)] = attrs[k]; });
				var own = null;
				Object.keys(suffixes).forEach(function (k) { if (sameKey(k, name)) { own = suffixes[k]; } });
				if (own !== null && own !== "" && own !== opt.value) { return false; }
				for (var otherName in current) {
					if (!Object.prototype.hasOwnProperty.call(current, otherName)) { continue; }
					var otherVal = null;
					Object.keys(suffixes).forEach(function (k) { if (sameKey(k, otherName)) { otherVal = suffixes[k]; } });
					if (otherVal !== null && otherVal !== "" && otherVal !== current[otherName]) { return false; }
				}
				return true;
			});
			optionValues[select.name + "|" + opt.value] = selectable;
			opt.disabled = !selectable;
			if (hideOutOfStock) { opt.hidden = !selectable; }
		});
		optionValuesBySelect[select.name] = optionValues;

		// سواچ‌های همان ویژگی (چیدمان پیش‌فرض/مودال انتخاب سریع).
		var group = select.closest("[data-jluxe-variation-group]");
		if (group) {
			group.querySelectorAll("[data-jluxe-variation-value]").forEach(function (btn) {
				var value = btn.getAttribute("data-jluxe-variation-value");
				/* R71: رگرسیونِ R68 — کلیدِ optionValues با پیشوندِ select.name
				ساخته می‌شود؛ خواندنِ بدونِ پیشوند همیشه undefined برمی‌گرداند
				و «همهٔ» سواچ‌ها (چیدمانِ پیش‌فرض + مودالِ انتخابِ سریع)
				برایِ همیشه disable می‌شدند — همان که کاربر دید. مثلِ قرص‌ها:
				=== true فقط وقتی واقعاً موجود است. */
				var selectable = optionValues[select.name + "|" + value] === true;
				btn.disabled = !selectable;
				if (hideOutOfStock) { btn.hidden = !selectable; }
				btn.classList.toggle("jluxe-swatch-disabled", !selectable);
				if (!selectable) { btn.removeAttribute("data-active"); }
			});
		}
	});

	// قرص‌های چیدمان classic — نگاشتِ دقیق با data-cp3-select روی خودِ select
	// و وضعیت از optionValues (منبعِ موجودی) نه از opt.disabled — تا فیلترِ
	// «بدونِ انتخاب همه فعال» ووکامرس نتواند آن را پاک کند.
	form.querySelectorAll("select[name^=\"attribute_\"]").forEach(function (select) {
		var slug = select.getAttribute("data-cp3-select");
		if (!slug) { return; }
		var root = form.closest(".jluxe-cp3") || document;
		var cssEscape = function (value) { return (window.CSS && CSS.escape) ? CSS.escape(value) : value; };
		var pillGroup = root.querySelector('[data-cp3-pills="' + cssEscape(slug) + '"]');
		if (!pillGroup) { return; }
		var optionValues = optionValuesBySelect[select.name] || Object.create(null);
		pillGroup.querySelectorAll(".cp3-pill").forEach(function (pill) {
			var value = pill.getAttribute("data-value") || "";
			var selectable = optionValues[select.name + "|" + value] === true;
			pill.disabled = !selectable;
			if (hideOutOfStock) { pill.hidden = !selectable; }
			pill.setAttribute("aria-disabled", selectable ? "false" : "true");
			pill.classList.toggle("is-disabled", !selectable);
			pill.title = pill.textContent.trim() + (selectable ? "" : " (ناموجود)");
			if (pill.classList.contains("is-active") && !selectable) { pill.classList.remove("is-active"); }
		});
	});
}

function jluxeSyncAllVariationForms() {
	document.querySelectorAll(".variations_form[data-product_variations]").forEach(function (form) {
		jluxeBindClassicVariationGallery(form);
		jluxeBindCp3VariationPrice(form);
		jluxeBindCp3StockWarning(form);
		if (form.jluxeAvailabilityBound) { return; }
		form.jluxeAvailabilityBound = true;
		form.addEventListener("change", function () {
			window.setTimeout(function () { jluxeSyncVariationAvailability(form); }, 0);
		});
		/* R68: ووکامرس در init «همه فعال» را منتشر می‌کند و اسکریپتِ
		درون‌خطیِ classic طبق آن کلاس‌ها را پاک می‌کند — این قلابِ بعد از
		رویدادِ وو، وضعیتِ موجودیِ درست را دوباره می‌نشاند (+ تاخیرِ اطمینان). */
		if (window.jQuery) {
			window.jQuery(form).on("woocommerce_update_variation_values", function () {
				window.setTimeout(function () { jluxeSyncVariationAvailability(form); }, 0);
			});
		}
		window.setTimeout(function () { jluxeSyncVariationAvailability(form); }, 0);
		window.setTimeout(function () { jluxeSyncVariationAvailability(form); }, 600);
	});
}
jluxeSyncAllVariationForms();
document.addEventListener("DOMContentLoaded", jluxeSyncAllVariationForms);
window.jluxeSyncAllVariationForms = jluxeSyncAllVariationForms;

/**
 * Keep the localized choice beside every variation attribute title. The
 * option's visible text is used intentionally; select values remain WooCommerce
 * slugs/internal keys and must never leak into the shopper-facing label.
 */
(function () {
	function updateSelectedLabel(select) {
		if (!select || !select.name || select.name.indexOf("attribute_") !== 0) {
			return;
		}
		var group = select;
		while (group && group !== document && !(group.nodeType === 1 && group.hasAttribute("data-jluxe-variation-group"))) {
			group = group.parentElement;
		}
		if (!group || group === document) {
			return;
		}
		var label = group.querySelector("[data-jluxe-variation-selected]");
		if (!label) {
			return;
		}
		var option = select.selectedIndex >= 0 ? select.options[select.selectedIndex] : null;
		label.textContent = select.value && option ? option.textContent.trim() : "";
	}

	function syncAllSelectedLabels() {
		var selects = document.querySelectorAll('select[name^="attribute_"]');
		for (var i = 0; i < selects.length; i++) {
			updateSelectedLabel(selects[i]);
		}
	}

	document.addEventListener("change", function (event) {
		var select = event.target;
		if (select && "SELECT" === select.tagName) {
			updateSelectedLabel(select);
		}
	});
	syncAllSelectedLabels();
	document.addEventListener("DOMContentLoaded", syncAllSelectedLabels);
})();

/**
 * سواچ‌های pill محصول متغیر (woocommerce/single-product/add-to-cart/variable.php):
 * کلیک روی دکمه، مقدار select واقعی (مخفی، sr-only) رو ست کرده و change
 * واقعی dispatch می‌کنه تا wc-add-to-cart-variation.js خودِ ووکامرس
 * (تطبیق قیمت/موجودی/دکمه‌ی خرید) دقیقاً مثل حالت select عادی کار کنه.
 */
(function () {
	document.addEventListener("click", function (event) {
		var swatch = event.target.closest("[data-jluxe-variation-value]");
		if (!swatch) {
			return;
		}

		var group = swatch.closest("[data-jluxe-variation-group]");
		if (!group) {
			return;
		}

		var select = group.querySelector("select");
		if (!select) {
			return;
		}

		/* R65: سواچِ غیرقابل‌انتخاب (تنوعِ ناموجود) کلیک را نمی‌پذیرد. */
		if (swatch.disabled || swatch.classList.contains("jluxe-swatch-disabled")) {
			return;
		}

		var value = swatch.getAttribute("data-jluxe-variation-value");
		select.value = value;
		select.dispatchEvent(new Event("change", { bubbles: true }));

		group.querySelectorAll("[data-jluxe-variation-value]").forEach(function (btn) {
			if (btn === swatch) {
				btn.setAttribute("data-active", "");
			} else {
				btn.removeAttribute("data-active");
			}
		});

		/*
		 * برای گروه‌های رنگ (variable.php: data-jluxe-variation-label فقط
		 * روی ویژگی‌های رنگ رندر می‌شه)، اسمِ رنگِ انتخاب‌شده هم توی عنوانِ
		 * بالای سواچ‌ها («انتخاب رنگ: قهوه‌ای») و هم توی ردیفِ متناظرش در
		 * «ویژگی‌های کلیدی» (که قبلاً همیشه لیستِ کاملِ همه‌ی رنگ‌های ممکن
		 * رو نشون می‌داد، نه فقط رنگِ واقعاً انتخاب‌شده) به‌روزرسانی می‌شه.
		 */
		var selectedLabel = swatch.getAttribute("title") || swatch.getAttribute("aria-label") || value;
		var labelSpan = group.querySelector("[data-jluxe-variation-selected]");
		if (labelSpan) {
			labelSpan.textContent = selectedLabel;
		}
		var groupAttr = group.getAttribute("data-jluxe-variation-group");
		var keyspecValue = document.querySelector('[data-jluxe-keyspec-attr="' + groupAttr + '"] [data-jluxe-keyspec-value]');
		if (keyspecValue) {
			keyspecValue.textContent = selectedLabel;
		}
	});

	// «پاک کردن گزینه‌ها» (reset_variations) که خودِ ووکامرس با JS تزریق می‌کنه —
	// باید data-active همه‌ی سواچ‌ها هم پاک بشه، چون فقط select واقعی رو ریست می‌کنه؛
	// عنوانِ «انتخاب رنگ» و ردیفِ «ویژگی‌های کلیدی» هم به حالتِ پیش‌فرض (لیستِ
	// کاملِ گزینه‌ها) برمی‌گردن.
	document.addEventListener("click", function (event) {
		if (!event.target.closest(".reset_variations")) {
			return;
		}
		document.querySelectorAll("[data-jluxe-variation-value]").forEach(function (btn) {
			btn.removeAttribute("data-active");
		});
		document.querySelectorAll("[data-jluxe-variation-selected]").forEach(function (span) {
			span.textContent = "";
		});
		document.querySelectorAll("[data-jluxe-keyspec-value]").forEach(function (span) {
			span.textContent = span.getAttribute("data-jluxe-keyspec-default") || span.textContent;
		});
	});



})();

/* @jluxe-bundle:catalog:start */
(function () {
	/**
	 * پنل فیلتر صفحه‌ی فروشگاه (inc/woocommerce.php: jluxe_render_shop_toolbar).
	 * باز/بسته‌شدنِ پنل صرفاً UI محلیه؛ اعمال واقعیِ فیلترها با ناوبری به
	 * URL جدید انجام می‌شه: انتخاب دسته/برند به permalink واقعیِ همون ترم
	 * می‌ره (data-url روی <option>)، قیمت/موجودی به‌صورت querystring
	 * (min_price/max_price بومیِ ووکامرسه، filter_stock رو خودمون در
	 * inc/woocommerce.php با pre_get_posts اضافه کردیم).
	 */
	// کلاس‌های flex/justify-start عمداً همراه با toggle شدنِ hidden اضافه/حذف
	// می‌شن (نه استاتیک روی خودِ عنصر) — چون Tailwind این‌ها رو در لایه‌ی
	// utilities می‌سازه که همیشه روی [hidden] (لایه‌ی base) برنده می‌شه؛
	// اگه استاتیک می‌بودن، panel با وجود hidden=true همچنان display:flex
	// می‌موند و پاپ‌آپ عملاً نه باز می‌شد نه بسته.
	// جلوی flex/justify-start + reflow اجباری (panel.offsetWidth خوندنِ صرف)
	// لازمه تا مرورگر حالتِ اولیه (بسته/hidden) رو واقعاً رسم کنه قبل از
	// اضافه‌شدنِ jluxe-open — وگرنه دو تغییرِ کلاس تو یک فریم ادغام می‌شن و
	// ترنزیشنِ CSS اصلاً اجرا نمی‌شه (پاپ‌آپ یهویی ظاهر می‌شه، نه اسلاید).
	function jluxeOpenFilterPanel(panel) {
		panel.hidden = false;
		panel.classList.add("flex", "justify-start");
		void panel.offsetWidth;
		panel.classList.add("jluxe-open");
		document.body.style.overflow = "hidden";
	}
	// بستن هم متقارنه: اول jluxe-open برداشته می‌شه (اسلاید/فید به بیرون
	// شروع می‌شه) و hidden فقط بعدِ تمومِ ترنزیشنِ درارو اضافه می‌شه — با یک
	// safety timeout (همون الگویِ img-skeleton.js) برای مواقعی که
	// transitionend به هر دلیلی فایر نشه.
	function jluxeCloseFilterPanel(panel) {
		panel.classList.remove("jluxe-open");
		document.body.style.overflow = "";
		var drawer = panel.querySelector("[data-jluxe-filter-drawer]");
		var finished = false;
		function finish() {
			if (finished) {
				return;
			}
			finished = true;
			panel.hidden = true;
			panel.classList.remove("flex", "justify-start");
		}
		if (drawer) {
			drawer.addEventListener("transitionend", finish, { once: true });
			window.setTimeout(finish, 400);
		} else {
			finish();
		}
	}

	document.addEventListener("click", function (event) {
		var panel = document.querySelector("[data-jluxe-filter-panel]");
		if (!panel) {
			return;
		}
		if (event.target.closest("[data-jluxe-filter-toggle]")) {
			jluxeOpenFilterPanel(panel);
			return;
		}
		if (event.target.closest("[data-jluxe-filter-close]")) {
			jluxeCloseFilterPanel(panel);
		}
	});

	document.addEventListener("keydown", function (event) {
		if (event.key !== "Escape") {
			return;
		}
		var panel = document.querySelector("[data-jluxe-filter-panel]");
		if (panel && !panel.hidden) {
			jluxeCloseFilterPanel(panel);
		}
	});

	function jluxeSubmitCatalogFilters(jluxeFilterForm, event) {
		event.preventDefault();

		var catSelect = jluxeFilterForm.querySelector('[name="filter_cat"]');
		var brandSelect = jluxeFilterForm.querySelector('[name="filter_brand"]');
		var minPrice = jluxeFilterForm.querySelector('[name="min_price"]');
		var maxPrice = jluxeFilterForm.querySelector('[name="max_price"]');
		var inStock = jluxeFilterForm.querySelector('[name="filter_stock"]');
		var onSale = jluxeFilterForm.querySelector('[name="on_sale"]');
		var settings = window.JLuxeThemeSettings || {};
		var baseUrl = settings.shopUrl || (settings.urls && settings.urls.shop);
		if (!baseUrl) {
			window.location.href = jluxeFilterForm.getAttribute("action") || window.location.href;
			return;
		}

		function priceValue(input) {
			if (!input) return "";
			var value = JLuxeStorefrontUtils.normalizeDigits(input.value).replace(/[,،٬]/g, "").trim();
			input.setCustomValidity("");
			if (value && (!/^\d+(?:\.\d+)?$/.test(value) || !Number.isFinite(Number(value)))) {
				input.setCustomValidity("مبلغ معتبر وارد کنید.");
				input.reportValidity();
				return null;
			}
			return value;
		}

		var minimum = priceValue(minPrice);
		var maximum = priceValue(maxPrice);
		if (minimum === null || maximum === null) return;
		if (minimum && maximum && Number(minimum) > Number(maximum)) {
			maxPrice.setCustomValidity("حداکثر قیمت باید از حداقل کمتر نباشد.");
			maxPrice.reportValidity();
			return;
		}

		var destination = JLuxeStorefrontUtils.buildFilterUrl(baseUrl, window.location.href, {
			product_cat: catSelect ? catSelect.value : "",
			product_brand: brandSelect ? brandSelect.value : "",
			min_price: minimum,
			max_price: maximum,
			filter_stock: inStock && inStock.checked ? "instock" : "",
			on_sale: onSale && onSale.checked ? "1" : ""
		});
		var softNavigation = window.JLuxeSoftNavigation;
		if (softNavigation && typeof softNavigation.navigate === "function" && softNavigation.isEnabled()) {
			Promise.resolve(softNavigation.navigate(destination)).then(function (handled) {
				if (handled === false) window.location.href = destination;
			}).catch(function () {
				window.location.href = destination;
			});
			return;
		}
		window.location.href = destination;
	}

	document.addEventListener("input", function (event) {
		var form = event.target.closest && event.target.closest("[data-jluxe-filter-form]");
		if (form && event.target.setCustomValidity) event.target.setCustomValidity("");
	});
	document.addEventListener("submit", function (event) {
		var jluxeFilterForm = event.target.closest && event.target.closest("[data-jluxe-filter-form]");
		if (jluxeFilterForm) jluxeSubmitCatalogFilters(jluxeFilterForm, event);
	});


/**
 * لیستِ کرکره‌ایِ مرتب‌سازی (.jluxe-shop-sort select.orderby) — خودِ
 * <option>های مرورگر (پاپ‌آپِ بومیِ سیستم‌عامل) با CSS قابلِ استایل‌دهی
 * نیستن؛ برای اینکه واقعاً «زیبا» بشه (طبقِ درخواستِ کاربر)، یک
 * لیست‌باکسِ سفارشی روی همون سلکتِ واقعی enhance می‌شه. خودِ <select>
 * تویِ DOM و کاملاً فعال می‌مونه (فقط با display:none مخفی می‌شه، نه
 * remove) — یعنی اگه به هر دلیلی این اسکریپت اجرا نشه یا خطا بده، فرمِ
 * اصلیِ ووکامرس دست‌نخورده و قابلِ استفاده‌ست (progressive enhancement).
 * انتخابِ یک گزینه‌ی سفارشی، value ی سلکتِ واقعی رو ست می‌کنه و یک
 * رویدادِ change واقعی dispatch می‌کنه — خودِ اسکریپتِ هسته‌یِ ووکامرس
 * (assets/js/frontend/woocommerce.js: تغییرِ .woocommerce-ordering
 * select.orderby) از همون رویداد برای submit خودکارِ فرم استفاده می‌کنه،
 * پس نیازی به بازنویسیِ منطقِ ارسال نیست.
 */
function jluxeEnhanceShopSort(root) {
	root = root || document;
	var wraps = [];
	if (root.matches && root.matches(".jluxe-shop-sort")) wraps.push(root);
	if (root.querySelectorAll) {
		Array.prototype.forEach.call(root.querySelectorAll(".jluxe-shop-sort"), function (wrap) { wraps.push(wrap); });
	}
	wraps.forEach(function (wrap) {
		if (wrap.getAttribute("data-jluxe-sort-enhanced") === "1") return;
		var select = wrap.querySelector("select.orderby");
		if (!select) {
			return;
		}

		select.classList.add("jluxe-sort-select-native");

		var trigger = document.createElement("button");
		trigger.type = "button";
		trigger.className = "jluxe-sort-trigger";
		trigger.setAttribute("aria-haspopup", "listbox");
		trigger.setAttribute("aria-expanded", "false");

		var label = document.createElement("span");
		label.className = "jluxe-sort-trigger-label";

		var chevron = wrap.querySelector("svg");
		trigger.appendChild(label);
		if (chevron) {
			trigger.appendChild(chevron);
		}

		var listbox = document.createElement("ul");
		listbox.className = "jluxe-sort-listbox";
		listbox.setAttribute("role", "listbox");
		listbox.hidden = true;

		function currentOption() {
			return select.options[select.selectedIndex];
		}

		function cleanOptionLabel(text) {
			return String(text || "").replace(/^\s*مرتب[\u200c\s]*سازی(?:\s+بر\s+اساس)?\s*[:：]?\s*/, "").trim();
		}

		function buildOptions() {
			listbox.innerHTML = "";
			Array.prototype.forEach.call(select.options, function (opt) {
				var li = document.createElement("li");
				li.setAttribute("role", "option");
				li.dataset.value = opt.value;
				var selected = opt.value === select.value;
				li.setAttribute("aria-selected", selected ? "true" : "false");
				li.className = "jluxe-sort-option" + (selected ? " jluxe-sort-option-active" : "");
				li.innerHTML = '<svg class="jluxe-sort-option-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
				var optionLabel = document.createElement("span");
				optionLabel.textContent = cleanOptionLabel(opt.textContent);
				li.appendChild(optionLabel);
				li.tabIndex = -1;
				listbox.appendChild(li);
			});
		}

		function syncLabel() {
			var opt = currentOption();
			label.textContent = opt ? cleanOptionLabel(opt.textContent) : "";
		}

		// باز/بسته‌شدنِ لیست دو‌مرحله‌ایه (دقیقاً هم‌الگو با پنلِ فیلتر بالاتر
		// در همین فایل): چون display:none (از خودِ hidden attribute) و
		// کلاسِ ترانزیشن‌دارِ jluxe-sort-listbox-open نمی‌تونن تویِ یک فریم
		// با هم عوض بشن — وگرنه مرورگر ترانزیشن رو اصلاً اجرا نمی‌کنه و
		// لیست یهو ظاهر/محو می‌شه، نه نرم.
		function closeListbox() {
			listbox.classList.remove("jluxe-sort-listbox-open");
			trigger.setAttribute("aria-expanded", "false");
			trigger.classList.remove("jluxe-sort-trigger-open");
			var finished = false;
			function finish() {
				if (finished) {
					return;
				}
				finished = true;
				listbox.hidden = true;
			}
			listbox.addEventListener("transitionend", finish, { once: true });
			window.setTimeout(finish, 250);
		}

		function openListbox() {
			buildOptions();
			listbox.hidden = false;
			void listbox.offsetWidth;
			listbox.classList.add("jluxe-sort-listbox-open");
			trigger.setAttribute("aria-expanded", "true");
			trigger.classList.add("jluxe-sort-trigger-open");
			var active = listbox.querySelector(".jluxe-sort-option-active");
			if (active) {
				active.focus();
			}
		}

		trigger.addEventListener("click", function () {
			if (listbox.hidden) {
				openListbox();
			} else {
				closeListbox();
			}
		});

		listbox.addEventListener("click", function (event) {
			var li = event.target.closest(".jluxe-sort-option");
			if (!li) {
				return;
			}
			if (select.value !== li.dataset.value) {
				select.value = li.dataset.value;
				select.dispatchEvent(new Event("change", { bubbles: true }));
			}
			syncLabel();
			closeListbox();
			trigger.focus();
		});

		listbox.addEventListener("keydown", function (event) {
			var items = Array.prototype.slice.call(listbox.querySelectorAll(".jluxe-sort-option"));
			var currentIndex = items.indexOf(document.activeElement);
			if (event.key === "ArrowDown") {
				event.preventDefault();
				var next = items[Math.min(items.length - 1, currentIndex + 1)];
				if (next) {
					next.focus();
				}
			} else if (event.key === "ArrowUp") {
				event.preventDefault();
				var prev = items[Math.max(0, currentIndex - 1)];
				if (prev) {
					prev.focus();
				}
			} else if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				document.activeElement.click();
			} else if (event.key === "Escape") {
				event.preventDefault();
				closeListbox();
				trigger.focus();
			} else if (event.key === "Tab") {
				closeListbox();
			}
		});

		listbox.addEventListener("focusout", function () {
			// اجازه می‌ده کلیک/فوکوسِ داخلِ همون لیست (بینِ گزینه‌ها) بدونِ
			// بسته‌شدن زودهنگام اتفاق بیفته — فقط وقتی فوکوس کاملاً از کلِ
			// wrap خارج شد ببندیم.
			window.setTimeout(function () {
				if (!wrap.contains(document.activeElement)) {
					closeListbox();
				}
			}, 0);
		});

		syncLabel();
		wrap._jluxeCloseSortListbox = closeListbox;
		wrap.appendChild(trigger);
		wrap.appendChild(listbox);
		wrap.setAttribute("data-jluxe-sort-enhanced", "1");
	});
}

(function () {
	// One delegated listener avoids retaining removed archive nodes after navigation.
	document.addEventListener("click", function (event) {
		var listbox = document.querySelector(".jluxe-sort-listbox:not([hidden])");
		var wrap = listbox && listbox.closest(".jluxe-shop-sort");
		if (wrap && !wrap.contains(event.target) && typeof wrap._jluxeCloseSortListbox === "function") {
			wrap._jluxeCloseSortListbox();
		}
	});
	window.jluxeEnhanceShopSort = jluxeEnhanceShopSort;
	jluxeEnhanceShopSort(document);
})();
})();
/* @jluxe-bundle:catalog:end */

/**
 * Province→city sync for native WooCommerce selects. Require a deliberate
 * province choice at checkout, while preserving explicitly posted/saved
 * locations and provider AJAX lists until the selected city's list is known.
 */
(function () {
	var locationSettings = window.JLuxeThemeSettings || {};
	var cities = locationSettings.iranCities;
	if (!cities || typeof cities !== "object") cities = {};
	var checkoutCopy = locationSettings.cartCheckout && locationSettings.cartCheckout.copy || {};
	var cacheVersion = "jluxe-checkout-city-options:v1:";
	var locationMapVersion = String(locationSettings.locationDataVersion || "1");
	var locationMapStoragePrefix = "jluxe_loc_v_";
	var locationMapStorageKey = locationMapStoragePrefix + locationMapVersion;
	var locationDataUrl = String(locationSettings.locationDataUrl || "");
	var cityCache = Object.create(null);
	var pwsCityMaps = Object.create(null);
	var locationMapListeners = [];
	var locationMapLoaded = false;
	var locationMapPromise = null;
	var hasLocalizedCityMap = Object.keys(cities).length > 0;
	var provinceCodeByName = {
		"تهران":"THR", "البرز":"ABZ", "آذربایجانشرقی":"EAZ", "آذربایجانغربی":"WAZ", "اردبیل":"ADL", "اصفهان":"ESF", "ایلام":"ILM", "بوشهر":"BHR",
		"چهارمحالوبختیاری":"CHB", "چهارمحالبختیاری":"CHB", "خوزستان":"KHZ", "فارس":"FRS", "قزوین":"GZN", "گیلان":"GIL", "گلستان":"GLS", "لرستان":"LRS", "مرکزی":"MKZ",
		"مازندران":"MZN", "هرمزگان":"HRZ", "همدان":"HDN", "یزد":"YZD", "کرمانشاه":"KRH", "کرمان":"KRN", "کردستان":"KRD", "کهگیلویهوبویراحمد":"KBD",
		"خراسانجنوبی":"SKH", "خراسانرضوی":"RKH", "خراسانشمالی":"NKH", "سمنان":"SMN", "سیستانوبلوچستان":"SBN", "زنجان":"ZJN", "قم":"QHM"
	};
	function installLocationMap(payload) {
		if (!payload || typeof payload !== "object") return false;
		var rawMap = payload.fallback && typeof payload.fallback === "object" ? payload.fallback : payload;
		var mapped = Object.create(null);
		Object.keys(rawMap).forEach(function (provinceName) {
			var code = provinceCodeByName[normalizeLocationName(provinceName)];
			if (!code || !Array.isArray(rawMap[provinceName])) return;
			mapped[code] = rawMap[provinceName].map(cityLabel).filter(Boolean);
		});
		var numericMaps = Object.create(null);
		if (payload.states && typeof payload.states === "object") {
			Object.keys(payload.states).forEach(function (stateId) {
				if (!/^\d+$/.test(String(stateId)) || !Array.isArray(payload.states[stateId])) return;
				numericMaps[String(stateId)] = payload.states[stateId].map(function (city) {
					if (!city || typeof city !== "object") return null;
					var value = String(city.value == null ? "" : city.value);
					var label = String(city.label || city.name || "").trim();
					return /^\d+$/.test(value) && label ? { value: value, label: label } : null;
				}).filter(Boolean);
			});
		}
		if (!Object.keys(mapped).length && !Object.keys(numericMaps).length) return false;
		cities = Object.assign({}, cities, mapped);
		pwsCityMaps = Object.assign(Object.create(null), pwsCityMaps, numericMaps);
		locationMapLoaded = true;
		locationMapListeners.forEach(function (listener) { try { listener(); } catch (error) { /* Keep one checkout pair from blocking the rest. */ } });
		return true;
	}
	try {
		var cachedLocationMap = JSON.parse(window.localStorage.getItem(locationMapStorageKey) || "null");
		if (cachedLocationMap && installLocationMap(cachedLocationMap)) {
			locationMapLoaded = true;
		}
	} catch (error) { /* localStorage can be disabled, unavailable in Safari private mode, or full. */ }
	function cacheLocationMap(data) {
		try {
			var storage = window.localStorage;
			for (var index = storage.length - 1; index >= 0; index -= 1) {
				var key = storage.key(index);
				if (key && key.indexOf(locationMapStoragePrefix) === 0 && key !== locationMapStorageKey) storage.removeItem(key);
			}
			storage.setItem(locationMapStorageKey, JSON.stringify(data));
		} catch (error) { /* Keep the in-memory map when browser storage is unavailable. */ }
	}
	function preloadLocationMap() {
		if (!locationDataUrl || locationMapPromise || locationMapLoaded) return locationMapPromise || Promise.resolve(cities);
		locationMapPromise = window.fetch(locationDataUrl, { credentials: "same-origin", cache: "force-cache" })
			.then(function (response) { if (!response.ok) throw new Error("Location data unavailable"); return response.json(); })
			.then(function (data) {
				if (installLocationMap(data)) cacheLocationMap(data);
				return cities;
			})
			.catch(function () { locationMapPromise = null; return cities; });
		return locationMapPromise;
	}
	function scheduleLocationPrefetch() {
		if (!locationDataUrl || (!document.body.classList.contains("woocommerce-cart") && !document.getElementById("billing_state") && !document.getElementById("shipping_state"))) return;
		var schedule = function () { preloadLocationMap(); };
		if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(schedule, { timeout: 500 });
		else window.setTimeout(schedule, 250);
	}
	scheduleLocationPrefetch();
	function getCheckoutText(key, fallback) {
		var settings = window.JLuxeThemeSettings || {};
		var copy = settings.cartCheckout && settings.cartCheckout.copy || checkoutCopy;
		return typeof copy[key] === "string" && copy[key].trim() ? copy[key] : fallback;
	}
	function normalizeLocationName(value) {
		return String(value == null ? "" : value).replace(/[يى]/g, "ی").replace(/ك/g, "ک")
			.replace(/[\s\u200c\u200d\u200e\u200f\ufeff]+/g, "").toLowerCase();
	}
	function cityLabel(city) {
		if (city && typeof city === "object") return String(city.text || city.label || city.name || city.value || "");
		return String(city == null ? "" : city);
	}
	function cacheKey(province) { return cacheVersion + encodeURIComponent(String(province || "")); }
	function readCityCache(province) {
		if (cityCache[province]) return cityCache[province];
		try {
			var saved = JSON.parse(window.localStorage.getItem(cacheKey(province)) || "null");
			if (Array.isArray(saved) && saved.length && saved.every(function (item) {
				return item && typeof item.value === "string" && typeof item.text === "string";
			})) {
				cityCache[province] = saved;
				return saved;
			}
		} catch (error) { /* Storage may be disabled in private browsing. */ }
		return [];
	}
	function writeCityCache(province, options) {
		if (!province || !options || !options.length) return;
		var snapshot = options.map(function (option) { return { value: String(option.value), text: String(option.text) }; });
		cityCache[province] = snapshot;
		try { window.localStorage.setItem(cacheKey(province), JSON.stringify(snapshot)); } catch (error) { /* Keep the in-memory cache. */ }
	}
	var addressPairs = [{ stateId: "billing_state", cityId: "billing_city" }];
	if (document.body && document.body.classList.contains("woocommerce-account") && document.querySelector(".woocommerce-address-fields")) {
		addressPairs.push({ stateId: "shipping_state", cityId: "shipping_city" });
	}
	addressPairs.forEach(function (pair) {
		var stateSelect = document.getElementById(pair.stateId);
		var citySelect = document.getElementById(pair.cityId);
		if (!stateSelect || !citySelect || stateSelect.tagName !== "SELECT" || citySelect.tagName !== "SELECT") return;
		var checkoutForm = stateSelect.closest("form.checkout");
		var cityRow = citySelect.closest(".form-row") || citySelect.parentElement;
		var preservePosted = !!(stateSelect.hasAttribute("data-jluxe-preserve-checkout-location") || citySelect.hasAttribute("data-jluxe-preserve-checkout-location"));
		var provinceCodesByName = provinceCodeByName;
		function province() { return String(stateSelect.value || "").trim().toUpperCase(); }
		var lastTrackedProvince = province();
		var stateAwaitingCitySelection = false;
		var applyingSavedLocation = false;
		function installCheckoutUpdateGate() {
			if (!checkoutForm || !window.jQuery || checkoutForm._jluxeProvinceCityGate) return;
			checkoutForm._jluxeProvinceCityGate = true;
			// WooCommerce keeps its checkout form object private. Gate the public
			// event before wc-checkout's ready handler can start update_order_review.
			window.jQuery(document.body).on("update_checkout.jluxeProvinceCityGate", function (event) {
				if (applyingSavedLocation || (stateAwaitingCitySelection && !captureCity())) {
					event.stopImmediatePropagation();
					event.stopPropagation();
				}
			});
		}
		stateSelect.addEventListener("change", function () {
			var nextProvince = province();
			if (nextProvince !== lastTrackedProvince) {
				lastTrackedProvince = nextProvince;
				stateAwaitingCitySelection = !!nextProvince;
			}
		}, true);
		citySelect.addEventListener("change", function (event) {
			if (stateAwaitingCitySelection && event.isTrusted && captureCity()) stateAwaitingCitySelection = false;
		}, true);
		installCheckoutUpdateGate();
		if (window.jQuery) {
			window.jQuery(document.body).on("init_checkout.jluxeProvinceCityGate", installCheckoutUpdateGate);
			window.jQuery(installCheckoutUpdateGate);
		}
		function isNumericProvince(code) { return /^\d+$/.test(String(code || "").trim()); }
		function provinceMapKey(code) {
			var settings = window.JLuxeThemeSettings || {};
			if (settings.iranCities && typeof settings.iranCities === "object" && Object.keys(settings.iranCities).length) {
				cities = Object.assign({}, cities, settings.iranCities);
			}
			if (Array.isArray(cities[code])) return code;
			var option = stateSelect.options[stateSelect.selectedIndex];
			return option ? provinceCodesByName[normalizeLocationName(option.textContent)] || "" : "";
		}
		function provinceCities(code) {
			var key = provinceMapKey(code);
			return key && Array.isArray(cities[key]) ? cities[key].map(cityLabel) : [];
		}
		function pwsProvinceCities(code) {
			return Array.isArray(pwsCityMaps[String(code || "")]) ? pwsCityMaps[String(code)] : [];
		}
		function refreshSelect(select) {
			if (!window.jQuery) return;
			try { window.jQuery(select).trigger("change.select2"); } catch (error) { /* SelectWoo is optional. */ }
		}
		function dispatchChange(select) {
			try { select.dispatchEvent(new Event("change", { bubbles: true })); } catch (error) { /* Keep the native value. */ }
		}
		function dispatchCityChange() {
			// A native bubbling event reaches both native listeners and jQuery's
			// delegated handlers; dispatching both forms used to refresh checkout twice.
			dispatchChange(citySelect);
		}
		function triggerProviderCityLoad() {
			if (window.jQuery) {
				window.jQuery(stateSelect).trigger("change");
				window.jQuery(stateSelect).trigger("select2:select");
			}
			dispatchChange(stateSelect);
		}
		function citySignature() {
			return Array.prototype.map.call(citySelect.options, function (option) {
				return String(option.value) + "\u0001" + String(option.textContent || "");
			}).join("\u0000");
		}
		function isKnownCityLabel(text) {
			var normalized = normalizeLocationName(text);
			return !!normalized && Object.keys(cities || {}).some(function (key) {
				return Array.isArray(cities[key]) && cities[key].some(function (city) {
					return normalizeLocationName(cityLabel(city)) === normalized;
				});
			});
		}
		function isPrompt(option) {
			var text = normalizeLocationName(option.textContent);
			var value = String(option.value || "");
			var temporaryProviderText = /درحال(?:بارگذاری|دریافت)|لطفا(?:صبرکنید)?|صبرکنید|loading|pleasewait/.test(text);
			var nonCityZeroValue = /^0$/.test(value) && !isKnownCityLabel(text);
			return !value || option.hasAttribute("data-jluxe-city-placeholder") ||
				temporaryProviderText || nonCityZeroValue ||
				/^(ابتدااستان|انتخابشهر|انتخابشهرستان|درحالبارگذاریشهرها|فهرستشهرستانهایایناستاندردسترسنیست)/.test(text);
		}
		function realOptions() {
			return Array.prototype.slice.call(citySelect.options).filter(function (option) { return !isPrompt(option); });
		}
		function optionsMatchProvince(list) {
			if (!list.length) return false;
			var expected = Object.create(null);
			list.forEach(function (name) { expected[normalizeLocationName(name)] = true; });
			return realOptions().some(function (option) { return !!expected[normalizeLocationName(option.textContent)]; });
		}
		function externalControl(code) {
			if (/^\d+$/.test(String(code || ""))) return true;
			return Array.prototype.slice.call(citySelect.options, 1).some(function (option) {
				return /^\d+$/.test(String(option.value || "")) && !/^\d+$/.test(String(option.textContent || "").trim());
			});
		}
		function captureCity() {
			var option = citySelect.options[citySelect.selectedIndex];
			var value = String(citySelect.value || "");
			var text = option ? String(option.textContent || "") : "";
			return value && !(option && isPrompt(option)) ? { value: value, text: text } : null;
		}
		function findOption(options, candidates) {
			var normalized = (candidates || []).map(normalizeLocationName).filter(Boolean);
			return options.find(function (option) {
				return normalized.indexOf(normalizeLocationName(option.value)) >= 0 || normalized.indexOf(normalizeLocationName(option.textContent)) >= 0;
			}) || null;
		}
		function findProviderCityOption(options, candidate) {
			if (!candidate) return null;
			var names = [candidate.text, candidate.value].map(normalizeLocationName).filter(Boolean);
			var numericProviderOption = options.find(function (option) {
				return /^\d+$/.test(String(option.value || "")) && names.indexOf(normalizeLocationName(option.textContent)) >= 0;
			});
			return numericProviderOption || findOption(options, [candidate.value, candidate.text]);
		}
		function cityBelongsElsewhere(candidate, targetKey) {
			if (!candidate) return false;
			var names = [candidate.value, candidate.text].map(normalizeLocationName).filter(Boolean);
			return Object.keys(cities || {}).some(function (key) {
				if (key === targetKey || !Array.isArray(cities[key])) return false;
				return cities[key].some(function (city) { return names.indexOf(normalizeLocationName(cityLabel(city))) >= 0; });
			});
		}
		var externalAwaiting = null;
		var externalProvinceChange = null;
		var lastKnownCity = null;
		var savedCityAwaiting = null;
		var activeProvince = "";
		var observedProvince = String(stateSelect.value || "").trim().toUpperCase();
		var observedCityValue = String(citySelect.value || "");
		var renderedProvince = null;
		var renderedSignature = null;
		var renderedPwsProvince = null;
		var handledProvinceEvents = new WeakSet();
		var stateExplicitlyChosen = !checkoutForm || stateSelect.hasAttribute("data-jluxe-preserve-checkout-location");
		var explicitStateInteractionPending = false;
		var lastSearchInputs = Object.create(null);
		function hasProvinceValue() {
			var value = province();
			return !!value && (!/^\d+$/.test(value) || Number(value) !== 0);
		}
		function clearCityNeedsState() {
			document.querySelectorAll("[data-jluxe-city-needs-state]").forEach(function (warning) { warning.remove(); });
			var trigger = document.querySelector('[data-jluxe-location-trigger="state"]');
			if (trigger) trigger.removeAttribute("aria-invalid");
			stateSelect.removeAttribute("aria-invalid");
		}
		function showCityNeedsState() {
			if (hasProvinceValue()) { clearCityNeedsState(); return true; }
			var warning = document.querySelector("[data-jluxe-city-needs-state]");
			if (!warning) {
				warning = document.createElement("p");
				warning.className = "jluxe-city-needs-state";
				warning.setAttribute("role", "alert");
				warning.setAttribute("data-jluxe-city-needs-state", "");
				warning.textContent = "ابتدا استان را انتخاب کنید.";
				if (cityRow && cityRow.parentNode) cityRow.parentNode.insertBefore(warning, cityRow.nextSibling);
			}
			var stateTrigger = document.querySelector('[data-jluxe-location-trigger="state"]');
			var focusTarget = stateTrigger || stateSelect;
			focusTarget.setAttribute("aria-invalid", "true");
			if (typeof focusTarget.scrollIntoView === "function") focusTarget.scrollIntoView({ behavior: "smooth", block: "center" });
			if (typeof focusTarget.focus === "function") focusTarget.focus();
			return false;
		}
		stateSelect.addEventListener("change", function () {
			if (hasProvinceValue()) clearCityNeedsState();
		}, true);
		function isStateResultsTarget(target) {
			if (!target || !target.closest) return false;
			var results = document.getElementById("select2-" + pair.stateId + "-results");
			return !!(results && results.contains(target));
		}
		function isStateInteractionTarget(target) {
			if (!target || !target.closest) return target === stateSelect;
			if (target === stateSelect || isStateResultsTarget(target)) return true;
			var selection = document.getElementById("select2-" + pair.stateId + "-container");
			var container = selection && selection.closest(".select2-container");
			return !!(container && container.contains(target));
		}
		function markExplicitStateInteraction(event) {
			if (!checkoutForm) return;
			var target = event && event.target;
			// A tap on the native select or an actual results option can commit a
			// value. Tapping only the SelectWoo control opens it, but is not a choice.
			if (target === stateSelect || isStateResultsTarget(target)) explicitStateInteractionPending = true;
		}
		function markKeyboardStateInteraction(event) {
			var key = String(event && event.key || "");
			if (!event || event.ctrlKey || event.metaKey || event.altKey || key.toLowerCase() === "v") return;
			if ((/^(ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End|PageUp|PageDown|Enter| )$/.test(key) || key.length === 1) && isStateInteractionTarget(event.target)) {
				explicitStateInteractionPending = true;
			}
		}
		function ensureProvincePlaceholder() {
			var blank = Array.prototype.slice.call(stateSelect.options).find(function (option) { return option.value === ""; });
			if (!blank) {
				blank = document.createElement("option");
				blank.value = "";
				blank.textContent = getCheckoutText("checkout_state_placeholder", "انتخاب استان");
				stateSelect.insertBefore(blank, stateSelect.firstChild);
			} else if (stateSelect.options[0] !== blank) {
				stateSelect.insertBefore(blank, stateSelect.firstChild);
			}
			blank.textContent = getCheckoutText("checkout_state_placeholder", "انتخاب استان");
			return blank;
		}
		function resetCityToProvincePrompt() {
			externalAwaiting = null;
			externalProvinceChange = null;
			savedCityAwaiting = null;
			lastKnownCity = null;
			activeProvince = "";
			renderedProvince = null;
			renderedSignature = null;
			if (cityRow) cityRow.removeAttribute("data-jluxe-city-open-pending");
			citySelect.innerHTML = "";
			var placeholder = document.createElement("option");
			placeholder.value = "";
			placeholder.textContent = getCheckoutText("checkout_city_prompt", "انتخاب شهر");
			placeholder.setAttribute("data-jluxe-city-placeholder", "");
			citySelect.appendChild(placeholder);
			citySelect.removeAttribute("aria-busy");
			setDisabled(true);
			observedCityValue = "";
			refreshSelect(citySelect);
		}
		function rejectSilentProvince(event) {
			if (event && event.target === stateSelect && event.stopImmediatePropagation) event.stopImmediatePropagation();
			explicitStateInteractionPending = false;
			ensureProvincePlaceholder();
			stateSelect.value = "";
			stateSelect.selectedIndex = 0;
			observedProvince = "";
			resetCityToProvincePrompt();
			refreshSelect(stateSelect);
		}
		function acceptStateEvent(event) {
			if (!checkoutForm) return true;
			if (!hasProvinceValue()) {
				explicitStateInteractionPending = false;
				return true;
			}
			if (!stateExplicitlyChosen && explicitStateInteractionPending) stateExplicitlyChosen = true;
			if (!stateExplicitlyChosen) {
				rejectSilentProvince(event);
				return false;
			}
			explicitStateInteractionPending = false;
			return true;
		}
		function checkSilentProvince() {
			if (checkoutForm && !stateExplicitlyChosen && hasProvinceValue()) {
				rejectSilentProvince();
				return true;
			}
			return false;
		}
		function isTouchDevice() {
			try {
				return !!((window.matchMedia && (window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(hover: none)").matches)) || (window.navigator && window.navigator.maxTouchPoints > 0));
			} catch (error) { return !!(window.navigator && window.navigator.maxTouchPoints > 0); }
		}
		function searchInputFor(select) {
			var inputs = Array.prototype.slice.call(document.querySelectorAll(".select2-container--open .select2-search--dropdown .select2-search__field"));
			if (!inputs.length) inputs = Array.prototype.slice.call(document.querySelectorAll(".select2-search--dropdown .select2-search__field"));
			if (!inputs.length) return null;
			var resultsId = "select2-" + select.id + "-results";
			var selectionId = "select2-" + select.id + "-container";
			return inputs.find(function (input) {
				var region = input.closest(".select2-container--open");
				var controls = input.getAttribute("aria-controls") || "";
				var labelledBy = region && (region.getAttribute("aria-labelledby") || "");
				return controls === resultsId || input.id === "select2-" + select.id + "-search" || labelledBy.indexOf(selectionId) >= 0 || !!(region && region.querySelector("#" + resultsId));
			}) || (inputs.length === 1 ? inputs[0] : null);
		}
		function searchKind(input, fallbackSelect) {
			var controls = input && input.getAttribute("aria-controls") || "";
			if (controls.indexOf(pair.stateId) >= 0 || (input && input.id.indexOf(pair.stateId) >= 0)) return "استان";
			if (controls.indexOf(pair.cityId) >= 0 || (input && input.id.indexOf(pair.cityId) >= 0)) return "شهر";
			return fallbackSelect === stateSelect ? "استان" : "شهر";
		}
		function lockSearchInput(input, select) {
			if (!input) return;
			input.readOnly = true;
			input.inputMode = "none";
			input.tabIndex = -1;
			input.classList.add("jluxe-select2-search-locked");
			input.placeholder = "جستجوی " + searchKind(input, select) + "...";
			input.removeAttribute("data-jluxe-search-unlocked");
			if (select) lastSearchInputs[select.id] = input;
		}
		function lockSearchFor(select) {
			if (!isTouchDevice()) return;
			var input = searchInputFor(select) || lastSearchInputs[select.id];
			lockSearchInput(input, select);
			window.setTimeout(function () {
				lockSearchInput(searchInputFor(select), select);
			}, 0);
		}
		function unlockSearchInput(input, select) {
			if (!input) return;
			input.readOnly = false;
			input.inputMode = "search";
			input.tabIndex = 0;
			input.classList.remove("jluxe-select2-search-locked");
			input.setAttribute("data-jluxe-search-unlocked", "true");
			if (input.focus) input.focus();
			if (select) lastSearchInputs[select.id] = input;
		}
		function selectForSearchInput(input) {
			var controls = input && input.getAttribute("aria-controls") || "";
			if (controls.indexOf(pair.stateId) >= 0 || (input && input.id.indexOf(pair.stateId) >= 0) || lastSearchInputs[stateSelect.id] === input) return stateSelect;
			return citySelect;
		}
		function onSearchInteraction(event) {
			if (!isTouchDevice()) return;
			var target = event.target;
			var region = target && target.closest && target.closest(".select2-search--dropdown");
			if (!region) return;
			var input = region.querySelector(".select2-search__field");
			if (!input) return;
			unlockSearchInput(input, selectForSearchInput(input));
		}
		function bindSelect2Search(select) {
			if (!window.jQuery) return;
			window.jQuery(select).on("select2:opening select2:open", function () { lockSearchFor(select); });
			window.jQuery(select).on("select2:close", function () {
				if (isTouchDevice()) lockSearchInput(lastSearchInputs[select.id] || searchInputFor(select), select);
			});
		}
		document.addEventListener("focusin", function (event) {
			var input = event.target;
			if (!isTouchDevice() || !input || !input.matches || !input.matches(".select2-search--dropdown .select2-search__field")) return;
			if (input.getAttribute("data-jluxe-search-unlocked") === "true") return;
			var select = selectForSearchInput(input);
			lockSearchInput(input, select);
			event.stopImmediatePropagation();
			if (input.blur) input.blur();
		}, true);
		document.addEventListener("pointerdown", onSearchInteraction, true);
		document.addEventListener("click", onSearchInteraction, true);
		document.addEventListener("touchstart", onSearchInteraction, { capture: true, passive: true });
		document.addEventListener("pointerdown", markExplicitStateInteraction, true);
		document.addEventListener("touchstart", markExplicitStateInteraction, { capture: true, passive: true });
		document.addEventListener("click", markExplicitStateInteraction, true);
		function setDisabled(disabled) {
			citySelect.disabled = !!disabled;
			if (locationPickerRefresh) locationPickerRefresh();
		}
		var locationPickerRefresh = null;
		function setPlaceholder(text) {
			citySelect.innerHTML = "";
			var option = document.createElement("option");
			option.value = "";
			option.textContent = text;
			option.setAttribute("data-jluxe-city-placeholder", "");
			citySelect.appendChild(option);
			refreshSelect(citySelect);
		}
		function selectedOption(candidates) { return findOption(Array.prototype.slice.call(citySelect.options), candidates || []); }
		function selectCandidate(candidate, notify) {
			if (!candidate) return false;
			var match = selectedOption([candidate.value, candidate.text]);
			if (!match) return false;
			var changed = citySelect.value !== match.value;
			citySelect.value = match.value;
			refreshSelect(citySelect);
			if (changed && notify) dispatchCityChange();
			return true;
		}
		function installCachedOptions(code, cached, candidate) {
			if (!cached || !cached.length) return false;
			citySelect.innerHTML = "";
			var placeholder = document.createElement("option");
			placeholder.value = "";
			placeholder.textContent = getCheckoutText("checkout_city_placeholder", "انتخاب شهر");
			placeholder.setAttribute("data-jluxe-city-placeholder", "");
			citySelect.appendChild(placeholder);
			cached.forEach(function (item) {
				var option = document.createElement("option");
				option.value = item.value;
				option.textContent = item.text;
				option.setAttribute("data-jluxe-city-cache", "");
				citySelect.appendChild(option);
			});
			var match = findOption(Array.prototype.slice.call(citySelect.options), candidate ? [candidate.value, candidate.text] : []);
			citySelect.value = match ? match.value : "";
			lastKnownCity = captureCity();
			renderedProvince = code;
			renderedSignature = provinceCities(code).join("\u0000");
			setDisabled(false);
			refreshSelect(citySelect);
			if (candidate && match && candidate.value !== match.value) dispatchCityChange();
			return true;
		}
		function citySelect2IsOpen() {
			var open = document.querySelector(".select2-container--open");
			if (!open) return false;
			if (citySelect.nextElementSibling && citySelect.nextElementSibling.classList.contains("select2-container--open")) return true;
			var active = document.activeElement;
			return !!(active && active.getAttribute && /billing_city.*results|shipping_city.*results/.test(active.getAttribute("aria-controls") || ""));
		}
		function openCity() {
			try {
				if (window.jQuery && window.jQuery.fn && window.jQuery.fn.select2) { window.jQuery(citySelect).select2("open"); return; }
				if (window.jQuery && window.jQuery.fn && window.jQuery.fn.selectWoo) { window.jQuery(citySelect).selectWoo("open"); return; }
			} catch (error) { /* Native control fallback. */ }
			try { citySelect.focus(); } catch (error) { /* Keep the control usable. */ }
		}
		function refreshOpenCity(wasOpen) {
			refreshSelect(citySelect);
			if (wasOpen) {
				try { if (window.jQuery && window.jQuery.fn && window.jQuery.fn.select2) window.jQuery(citySelect).select2("close"); } catch (error) { /* Optional SelectWoo. */ }
				window.setTimeout(openCity, 0);
			}

		}
		function realOptionSnapshot() {
			var options = realOptions().filter(function (option) {
				return !option.hasAttribute("data-jluxe-city-cache") && !option.hasAttribute("data-jluxe-saved-location");
			});
			var numericProviderOptions = options.filter(function (option) {
				return /^\d+$/.test(String(option.value || "")) && !/^\d+$/.test(String(option.textContent || "").trim());
			});
			if (numericProviderOptions.length) options = numericProviderOptions;
			return options.map(function (option) { return { value: String(option.value), text: String(option.textContent || "").trim() }; })
				.filter(function (item) { return item.value && item.text; });
		}
		function finishExternalLoad(code, candidate) {
			candidate = candidate || lastKnownCity || captureCity();
			var wasOpen = citySelect2IsOpen();
			var options = realOptions();
			if (!options.length) return false;
			Array.prototype.slice.call(citySelect.options).forEach(function (option) {
				if (option.hasAttribute("data-jluxe-city-placeholder")) option.remove();
			});
			writeCityCache(code, realOptionSnapshot());
			externalAwaiting = null;
			var match = findProviderCityOption(Array.prototype.slice.call(citySelect.options), candidate);
			var changed = citySelect.value !== (match ? match.value : "");
			citySelect.value = match ? match.value : "";
			lastKnownCity = captureCity();
			setDisabled(false);
			refreshOpenCity(wasOpen);
			if (changed && candidate) dispatchCityChange();
			return true;
		}
		function startExternalLoad(code, candidate) {
			if (externalAwaiting && externalAwaiting.province === code) return true;
			var cached = readCityCache(code);
			if (cached.length) {
				externalAwaiting = null;
				return installCachedOptions(code, cached, candidate);
			}
			setPlaceholder(getCheckoutText("checkout_city_placeholder", "انتخاب شهر"));
			if (candidate && candidate.value) {
				var saved = document.createElement("option");
				saved.value = candidate.value;
				saved.textContent = candidate.text || candidate.value;
				saved.setAttribute("data-jluxe-saved-location", "");
				citySelect.appendChild(saved);
				citySelect.value = saved.value;
			}
			setDisabled(false);
			refreshSelect(citySelect);
			externalAwaiting = { province: code, signature: citySignature(), candidate: candidate };
			triggerProviderCityLoad();
			return true;
		}
		function restoreSavedCityWhenReady() {
			if (!savedCityAwaiting || savedCityAwaiting.province !== province()) return false;
			var match = selectedOption([savedCityAwaiting.city, savedCityAwaiting.cityName]);
			if (!match || isPrompt(match)) return false;
			var changed = citySelect.value !== match.value;
			citySelect.value = match.value;
			lastKnownCity = captureCity();
			savedCityAwaiting = null;
			setDisabled(false);
			refreshSelect(citySelect);
			if (changed) dispatchCityChange();
			return true;
		}
		function syncExternalOptions() {
			var code = province();
			if (!code || !externalControl(code)) return;
			if (externalAwaiting && externalAwaiting.province === code) {
				if (citySignature() !== externalAwaiting.signature && realOptions().length) {
					finishExternalLoad(code, externalAwaiting.candidate);
					return;
				}
			}
			var snapshot = realOptionSnapshot();
			if (snapshot.length) {
				var wasOpen = citySelect2IsOpen();
				var candidate = lastKnownCity || captureCity();
				var previousValue = String(citySelect.value || "");
				writeCityCache(code, snapshot);
				Array.prototype.slice.call(citySelect.options).forEach(function (option) {
					if (option.hasAttribute("data-jluxe-city-cache")) option.remove();
				});
				var refreshedOptions = Array.prototype.slice.call(citySelect.options);
				var match = findProviderCityOption(refreshedOptions, candidate);
				if (match) citySelect.value = match.value;
				else if (candidate && cityBelongsElsewhere(candidate, provinceMapKey(code))) citySelect.value = "";
				else if (candidate && !selectedOption([candidate.value])) {
					var legacy = document.createElement("option");
					legacy.value = candidate.value;
					legacy.textContent = candidate.text || candidate.value;
					legacy.setAttribute("data-jluxe-saved-location", "");
					citySelect.appendChild(legacy);
					citySelect.value = legacy.value;
				}
				setDisabled(false);
					refreshOpenCity(wasOpen);
				lastKnownCity = captureCity();
				observedCityValue = String(citySelect.value || "");
				if (previousValue !== citySelect.value) dispatchCityChange();
				restoreSavedCityWhenReady();
			}
		}
		function rebuildPwsOptions(code, candidate, mode) {
			var options = pwsProvinceCities(code);
			var previousValue = String(citySelect.value || "");
			citySelect.innerHTML = "";
			var placeholder = document.createElement("option");
			placeholder.value = "";
			placeholder.textContent = getCheckoutText("checkout_city_placeholder", "انتخاب شهر");
			placeholder.setAttribute("data-jluxe-city-placeholder", "");
			citySelect.appendChild(placeholder);
			options.forEach(function (city) {
				var option = document.createElement("option");
				option.value = city.value;
				option.textContent = city.label;
				citySelect.appendChild(option);
			});
			var match = candidate && findOption(Array.prototype.slice.call(citySelect.options), [candidate.value, candidate.text]);
			citySelect.value = match ? match.value : "";
			renderedProvince = code;
			renderedPwsProvince = code;
			renderedSignature = options.map(function (city) { return city.value + "\u0001" + city.label; }).join("\u0000");
			lastKnownCity = captureCity();
			setDisabled(false);
			refreshSelect(stateSelect);
			refreshSelect(citySelect);
			if (candidate && match && previousValue !== match.value && mode !== "initial") dispatchCityChange();
			return options;
		}
		function rebuildLocal(code, candidate, mode) {
			var list = provinceCities(code);
			var mapKey = provinceMapKey(code);
			renderedProvince = code;
			renderedPwsProvince = null;
			renderedSignature = list.join("\u0000");
			externalAwaiting = null;
			citySelect.innerHTML = "";
			var placeholder = document.createElement("option");
			placeholder.value = "";
			placeholder.textContent = list.length ? getCheckoutText("checkout_city_placeholder", "انتخاب شهر") : code ? getCheckoutText("checkout_city_unavailable", "فهرست شهرستان‌های این استان در دسترس نیست") : getCheckoutText("checkout_city_prompt", "انتخاب شهر");
			placeholder.setAttribute("data-jluxe-city-placeholder", "");
			citySelect.appendChild(placeholder);
			list.forEach(function (name) {
				var option = document.createElement("option");
				option.value = name;
				option.textContent = name;
				citySelect.appendChild(option);
			});
			var match = candidate && findOption(Array.prototype.slice.call(citySelect.options), [candidate.value, candidate.text]);
			if (match) citySelect.value = match.value;
			else if (candidate && !cityBelongsElsewhere(candidate, mapKey)) {
				var legacy = document.createElement("option");
				legacy.value = candidate.value;
				legacy.textContent = candidate.text || candidate.value;
				legacy.setAttribute("data-jluxe-saved-location", "");
				citySelect.appendChild(legacy);
				citySelect.value = legacy.value;
			}
			lastKnownCity = captureCity();
			setDisabled(!code || citySelect.options.length < 2);
			refreshSelect(stateSelect);
			refreshSelect(citySelect);
			var cityValueChanged = !!(candidate && candidate.value !== citySelect.value);
			if ((cityValueChanged && mode !== "initial") || (!checkoutForm && mode !== "initial")) dispatchChange(citySelect);
			return list;
		}
		function syncProvince(mode, candidateOverride) {
			var code = province();
			var priorCandidate = candidateOverride || captureCity();
			var list = provinceCities(code);
			var signature = list.join("\u0000");
			var numericCities = pwsProvinceCities(code);
			var changed = code !== activeProvince;
			if (numericCities.length && renderedPwsProvince === code) {
				refreshSelect(stateSelect);
				restoreSavedCityWhenReady();
				return false;
			}
			if (numericCities.length && renderedPwsProvince !== code) {
				activeProvince = code;
				externalAwaiting = null;
				rebuildPwsOptions(code, priorCandidate, mode || "valid");
				restoreSavedCityWhenReady();
				return true;
			}
			if (!changed && code === renderedProvince && signature === renderedSignature) {
				refreshSelect(stateSelect);
				restoreSavedCityWhenReady();
				return false;
			}
			activeProvince = code;
			if (code && isNumericProvince(code) && !numericCities.length) {
				if (realOptions().length) {
					externalAwaiting = null;
					setDisabled(false);
					renderedProvince = code;
					renderedPwsProvince = null;
					renderedSignature = signature;
					if (priorCandidate) selectCandidate(priorCandidate, true);
					refreshSelect(citySelect);
				} else {
					rebuildLocal(code, priorCandidate, mode || "valid");
					setDisabled(false);
				}
				externalAwaiting = { province: code, signature: citySignature(), candidate: priorCandidate || captureCity() };
				triggerProviderCityLoad();
			} else if (code && externalControl(code)) {
				if (optionsMatchProvince(list) || (externalProvinceChange && externalProvinceChange.province === code && citySignature() !== externalProvinceChange.signature && realOptions().length)) {
					writeCityCache(code, realOptionSnapshot());
					externalAwaiting = null;
					setDisabled(false);
					renderedProvince = code;
					renderedSignature = signature;
					if (priorCandidate && !selectCandidate(priorCandidate, true)) {
						var candidateIsOtherProvince = cityBelongsElsewhere(priorCandidate, provinceMapKey(code));
						if (candidateIsOtherProvince) citySelect.value = "";
					}
					refreshSelect(stateSelect);
					restoreSavedCityWhenReady();
					refreshOpenCity(false);
				} else {
					startExternalLoad(code, priorCandidate);
				}
			} else if (code && readCityCache(code).length && externalControl(code)) {
				installCachedOptions(code, readCityCache(code), priorCandidate);
			} else {
				rebuildLocal(code, priorCandidate, mode || "valid");
				restoreSavedCityWhenReady();
			}
			externalProvinceChange = null;
			return true;
		}
		function handleProvinceEvent(event) {
			var identity = event && event.originalEvent || event;
			if (identity && (typeof identity === "object" || typeof identity === "function")) {
				if (handledProvinceEvents.has(identity)) return;
				handledProvinceEvents.add(identity);
			}
			observedProvince = province();
			refreshSelect(stateSelect);
			if (savedCityAwaiting && savedCityAwaiting.province !== observedProvince) savedCityAwaiting = null;
			syncProvince("valid");
			observedCityValue = String(citySelect.value || "");
		}
		function reconcileSilentCityValue(forceDispatch) {
			var code = province();
			var candidate = captureCity();
			if (!code) return false;
			if (!candidate) {
				lastKnownCity = null;
				observedCityValue = String(citySelect.value || "");
				refreshSelect(citySelect);
				if (forceDispatch) dispatchChange(citySelect);
				return true;
			}
			if (externalAwaiting && externalAwaiting.province === code) {
				externalAwaiting.candidate = candidate;
				return true;
			}
			var before = String(citySelect.value || "");
			var match = selectedOption([candidate.value, candidate.text]);
			if (match) citySelect.value = match.value;
			else if (cityBelongsElsewhere(candidate, provinceMapKey(code))) citySelect.value = "";
			else if (!selectedOption([candidate.value])) {
				var legacy = document.createElement("option");
				legacy.value = candidate.value;
				legacy.textContent = candidate.text || candidate.value;
				legacy.setAttribute("data-jluxe-saved-location", "");
				citySelect.appendChild(legacy);
				citySelect.value = legacy.value;
			}
			refreshSelect(citySelect);
			observedCityValue = String(citySelect.value || "");
			if (forceDispatch || before !== observedCityValue) dispatchChange(citySelect);
			return true;
		}
		function detectSilentAutofill(forceDispatch) {
			var value = province();
			var cityValue = String(citySelect.value || "");
			if (value !== observedProvince) {
				if (checkoutForm && value && !stateExplicitlyChosen) {
					rejectSilentProvince();
					return true;
				}
				observedProvince = value;
				var candidate = captureCity();
				syncProvince("valid", candidate);
				refreshSelect(stateSelect);
				observedCityValue = String(citySelect.value || "");
				if (forceDispatch) dispatchChange(stateSelect);
				return true;
			}
			if (cityValue !== observedCityValue) {
				observedCityValue = cityValue;
				reconcileSilentCityValue(true);
			}
			if (value) {
				if (externalAwaiting && externalAwaiting.province === value) return false;
				if (externalControl(value) && !realOptions().length && !readCityCache(value).length) startExternalLoad(value, captureCity());
				else if (!externalControl(value)) syncProvince("valid", captureCity());
				else syncExternalOptions();
			}
			return false;
		}
		function ensureBeforeCityOpen() {
			detectSilentAutofill(true);
			var code = province();
			if (code) syncProvince("valid", lastKnownCity || captureCity());
		}
		function onCityInteraction(event) {
			var target = event.target;
			if (!(target === citySelect || target === cityRow || (target && target.closest && target.closest(".select2-container")))) return;
			ensureBeforeCityOpen(event);
			if (!hasProvinceValue()) {
				if (event.cancelable) event.preventDefault();
				showCityNeedsState();
			}
		}
		function createLocationPicker() {
			if (!checkoutForm || pair.stateId !== "billing_state" || !stateSelect.parentNode || !citySelect.parentNode) return null;
			if (stateSelect.getAttribute("data-jluxe-location-picker") === "1") return window.jluxeLocationPicker || null;
			stateSelect.setAttribute("data-jluxe-location-picker", "1");
			citySelect.setAttribute("data-jluxe-location-picker", "1");
			[stateSelect, citySelect].forEach(function (select) {
				select.classList.add("jluxe-location-native-select");
				select.setAttribute("autocomplete", "new-password");
				select.setAttribute("tabindex", "-1");
				select.setAttribute("aria-hidden", "true");
				select.setAttribute("data-jluxe-location-autofill-guard", "");
				var adjacent = select.nextElementSibling;
				if (adjacent && adjacent.classList.contains("select2-container")) {
					adjacent.setAttribute("data-jluxe-location-select2-hidden", "");
					adjacent.hidden = true;
				}
			});

			function rowFor(select) { return select.closest(".form-row") || select.parentElement; }
			function insertAfterField(select, button) {
				var row = rowFor(select);
				var wrapper = select.closest(".woocommerce-input-wrapper");
				var anchor = wrapper || select;
				if (anchor.parentNode) anchor.parentNode.insertBefore(button, anchor.nextSibling);
				if (row) row.classList.add("jluxe-location-picker-row");
			}
			function makeTrigger(kind, select, label) {
				var button = document.createElement("button");
				button.type = "button";
				button.className = "jluxe-location-trigger";
				button.setAttribute("data-jluxe-location-trigger", kind);
				button.setAttribute("aria-haspopup", "dialog");
				button.setAttribute("aria-expanded", "false");
				button.setAttribute("aria-label", "انتخاب " + label);
				button.setAttribute("aria-required", select.required ? "true" : "false");
				button.innerHTML = '<span data-jluxe-location-value></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
				insertAfterField(select, button);
				return button;
			}
			var stateTrigger = makeTrigger("state", stateSelect, "استان");
			var cityTrigger = makeTrigger("city", citySelect, "شهر");
			var layer = document.createElement("div");
			layer.className = "jluxe-location-picker-layer";
			layer.hidden = true;
			layer.setAttribute("data-jluxe-location-picker-panel", "");
			layer.innerHTML = '<div class="jluxe-location-picker-backdrop" data-jluxe-location-close></div><section class="jluxe-location-picker-panel" role="dialog" aria-modal="true" aria-labelledby="jluxe-location-picker-title"><header class="jluxe-location-picker-header"><h2 id="jluxe-location-picker-title" data-jluxe-location-title></h2><button type="button" class="jluxe-location-picker-close" aria-label="بستن" data-jluxe-location-close>×</button></header><label class="jluxe-location-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path></svg><input type="search" autocomplete="off" inputmode="search" enterkeyhint="search" data-jluxe-location-search></label><div class="jluxe-location-picker-list" role="listbox" data-jluxe-location-options></div><p class="jluxe-location-empty" hidden data-jluxe-location-empty>موردی پیدا نشد.</p><p class="jluxe-location-loading" hidden data-jluxe-location-loading role="status" aria-live="polite">در حال بارگذاری فهرست شهرها…</p></section>';
			document.body.appendChild(layer);
			var panel = layer.querySelector(".jluxe-location-picker-panel");
			var title = layer.querySelector("[data-jluxe-location-title]");
			var search = layer.querySelector("[data-jluxe-location-search]");
			var optionsHost = layer.querySelector("[data-jluxe-location-options]");
			var emptyState = layer.querySelector("[data-jluxe-location-empty]");
			var loadingState = layer.querySelector("[data-jluxe-location-loading]");
			var activeKind = "state";
			var activeTrigger = null;
			var pickerOptions = [];
			var previousOverflow = "";
			function fieldOptions(select, kind) {
				var list = Array.prototype.slice.call(select.options || []).filter(function (option) {
					return String(option.value || "") && !isPrompt(option);
				}).map(function (option) { return { value: String(option.value), label: String(option.textContent || option.value).trim() }; });
				if (kind === "city" && !list.length) {
					list = provinceCities(province()).map(function (name) { return { value: name, label: name }; });
				}
				return list;
			}
			function cityMapPending() {
				var currentState = province();
				return hasProvinceValue() && !isNumericProvince(currentState) && !fieldOptions(citySelect, "city").length && !locationMapLoaded && !hasLocalizedCityMap && !!locationDataUrl;
			}
			function refreshButtons() {
				var stateOption = stateSelect.options[stateSelect.selectedIndex];
				var cityOption = citySelect.options[citySelect.selectedIndex];
				stateTrigger.querySelector("[data-jluxe-location-value]").textContent = stateOption && stateSelect.value ? stateOption.textContent.trim() : "انتخاب استان";
				cityTrigger.querySelector("[data-jluxe-location-value]").textContent = cityOption && citySelect.value && !isPrompt(cityOption) ? cityOption.textContent.trim() : "انتخاب شهر";
				var needsState = !hasProvinceValue();
				cityTrigger.disabled = !needsState && citySelect.disabled && !cityMapPending();
				cityTrigger.setAttribute("aria-disabled", cityTrigger.disabled ? "true" : "false");
				cityTrigger.classList.toggle("is-awaiting-state", needsState);
				if (needsState && cityRow.parentElement && cityRow.parentElement.querySelector("[data-jluxe-city-needs-state]")) stateTrigger.setAttribute("aria-invalid", "true");
				else stateTrigger.setAttribute("aria-invalid", rowFor(stateSelect).classList.contains("woocommerce-invalid") ? "true" : "false");
				cityTrigger.setAttribute("aria-invalid", rowFor(citySelect).classList.contains("woocommerce-invalid") ? "true" : "false");
			}
			function renderOptions() {
				var query = normalizeLocationName(search.value);
				var filtered = pickerOptions.filter(function (item) { return !query || normalizeLocationName(item.label).indexOf(query) !== -1; });
				optionsHost.textContent = "";
				filtered.forEach(function (item) {
					var option = document.createElement("button");
					option.type = "button";
					option.className = "jluxe-location-picker-option";
					option.setAttribute("role", "option");
					option.setAttribute("aria-selected", String(item.value === (activeKind === "state" ? stateSelect.value : citySelect.value)));
					option.textContent = item.label;
					option.addEventListener("click", function () { choose(item); });
					optionsHost.appendChild(option);
				});
				emptyState.hidden = filtered.length > 0 || optionsHost.dataset.loading === "1";
				loadingState.hidden = optionsHost.dataset.loading !== "1";
			}
			function closePicker(restoreFocus) {
				if (layer.hidden) return;
				layer.hidden = true;
				document.body.classList.remove("jluxe-location-picker-open");
				document.body.style.overflow = previousOverflow;
				if (activeTrigger) activeTrigger.setAttribute("aria-expanded", "false");
				var trigger = activeTrigger;
				activeTrigger = null;
				search.value = "";
				if (restoreFocus && trigger && trigger.focus) trigger.focus();
			}
			function openPicker(kind, trigger) {
				if (kind === "city" && !hasProvinceValue()) { showCityNeedsState(); return; }
				if (kind === "city" && citySelect.disabled && !cityMapPending()) return;
				activeKind = kind;
				activeTrigger = trigger;
				var select = kind === "state" ? stateSelect : citySelect;
				title.textContent = kind === "state" ? "انتخاب استان" : "انتخاب شهر";
				search.placeholder = kind === "state" ? "جستجوی استان..." : "جستجوی شهر...";
				search.setAttribute("aria-label", search.placeholder);
				pickerOptions = fieldOptions(select, kind);
				if (kind === "state" && !pickerOptions.length) {
					pickerOptions = Object.keys(provinceCodeByName).map(function (normalizedName) {
						var code = provinceCodesByName[normalizedName];
						return { value: code, label: normalizedName };
					});
				}
				var mapPending = kind === "city" && cityMapPending();
				if (mapPending) {
					optionsHost.dataset.loading = "1";
					loadingState.hidden = false;
					emptyState.hidden = true;
					preloadLocationMap().then(function () {
						if (!layer.hidden && activeKind === "city") {
							delete optionsHost.dataset.loading;
							pickerOptions = fieldOptions(citySelect, "city");
							renderOptions();
						}
					});
				} else { delete optionsHost.dataset.loading; }
				search.value = "";
				renderOptions();
				layer.hidden = false;
				previousOverflow = document.body.style.overflow;
				document.body.style.overflow = "hidden";
				document.body.classList.add("jluxe-location-picker-open");
				trigger.setAttribute("aria-expanded", "true");
				// Deliberately do not focus the search input: the mobile keyboard opens
				// only after the shopper taps that field themselves.
				var selected = optionsHost.querySelector('[aria-selected="true"]');
				if (selected && selected.focus) selected.focus({ preventScroll: true });
			}
			function addOption(select, value, label) {
				var option = document.createElement("option");
				option.value = String(value);
				option.textContent = String(label || value);
				option.setAttribute("data-jluxe-saved-location", "");
				select.appendChild(option);
				return option;
			}
			function choose(item) {
				var kind = activeKind;
				var select = kind === "state" ? stateSelect : citySelect;
				var previous = select.value;
				if (kind === "state") {
					clearCityNeedsState();
					stateExplicitlyChosen = true;
					explicitStateInteractionPending = false;
					savedCityAwaiting = null;
				}
				if (!Array.prototype.some.call(select.options, function (option) { return option.value === item.value; })) addOption(select, item.value, item.label);
				select.value = item.value;
				if (kind === "city") {
					setDisabled(false);
					lastKnownCity = captureCity();
					observedCityValue = String(citySelect.value || "");
					stateAwaitingCitySelection = false;
				}
				refreshSelect(select);
				if (kind === "city") dispatchCityChange();
				else if (previous !== select.value || kind === "state") dispatchChange(select);
				refreshButtons();
				renderOptions();
				closePicker(true);
			}
			stateTrigger.addEventListener("click", function () { openPicker("state", stateTrigger); });
			cityTrigger.addEventListener("click", function () { openPicker("city", cityTrigger); });
			search.addEventListener("input", renderOptions);
			layer.addEventListener("click", function (event) {
				if (event.target && event.target.hasAttribute("data-jluxe-location-close")) closePicker(true);
			});
			document.addEventListener("keydown", function (event) {
				if (!layer.hidden && event.key === "Escape") { event.preventDefault(); closePicker(true); }
			});
			locationPickerRefresh = refreshButtons;
			refreshButtons();
			var pickerRefreshFrame = null;
			var schedulePickerMutationRefresh = function () {
				if (pickerRefreshFrame !== null) return;
				var requestFrame = window.requestAnimationFrame || function (callback) { return window.setTimeout(callback, 16); };
				pickerRefreshFrame = requestFrame(function () {
					pickerRefreshFrame = null;
					refreshButtons();
					if (!layer.hidden) { pickerOptions = fieldOptions(activeKind === "state" ? stateSelect : citySelect, activeKind); renderOptions(); }
				});
			};
			var observer = window.MutationObserver ? new MutationObserver(schedulePickerMutationRefresh) : null;
			if (observer) {
				observer.observe(stateSelect, { childList: true, attributes: true });
				observer.observe(citySelect, { childList: true, attributes: true });
			}
			return {
				refresh: refreshButtons,
				clearCityNeedsState: clearCityNeedsState,
				setSavedLocation: function (location) {
					location = location || {};
					var stateValue = String(location.state == null ? "" : location.state).trim();
					var stateName = String(location.stateName == null ? "" : location.stateName).trim();
					var stateMatch = findOption(Array.prototype.slice.call(stateSelect.options), [stateValue, stateName]);
					if (!stateMatch && (stateValue || stateName)) stateMatch = addOption(stateSelect, stateValue || stateName, stateName || stateValue);
					var cityValue = String(location.city == null ? "" : location.city).trim();
					var cityName = String(location.cityName == null ? "" : location.cityName).trim();
					var stateValueBefore = String(stateSelect.value || "");
					var cityValueBefore = String(citySelect.value || "");
					applyingSavedLocation = true;
					stateExplicitlyChosen = true;
					explicitStateInteractionPending = false;
					savedCityAwaiting = { province: stateMatch ? String(stateMatch.value).toUpperCase() : "", city: cityValue, cityName: cityName };
					if (stateMatch) {
						var stateChanged = stateSelect.value !== stateMatch.value;
						stateSelect.value = stateMatch.value;
						observedProvince = province();
						activeProvince = "";
						// Build the dependent options only after the country and state values
						// have settled, then notify integrations once with the completed pair.
						syncProvince("valid", cityValue || cityName ? { value: cityValue, text: cityName || cityValue } : null);
						if (stateChanged) dispatchChange(stateSelect);
					}
					var cityMatch = findOption(Array.prototype.slice.call(citySelect.options), [cityValue, cityName]);
					if (!cityMatch && (cityValue || cityName)) cityMatch = addOption(citySelect, cityValue || cityName, cityName || cityValue);
					if (cityMatch) {
						var cityChanged = citySelect.value !== cityMatch.value;
						citySelect.value = cityMatch.value;
						savedCityAwaiting = null;
									externalAwaiting = null;
						setDisabled(false);
						if (cityChanged || cityValueBefore !== cityMatch.value) dispatchCityChange();
					}
					// The saved pair is already complete; do not let the state change
					// listener restart a provider wait after the synthetic saved option
					// has made the real form value valid.
					if (stateMatch && cityMatch) {
						var completedProvince = province();
					activeProvince = completedProvince;
					renderedProvince = completedProvince;
					renderedSignature = provinceCities(completedProvince).join("\u0000");
							externalAwaiting = null;
				}
					refreshSelect(stateSelect);
					refreshSelect(citySelect);
					refreshButtons();
					applyingSavedLocation = false;
					var locationChanged = stateValueBefore !== String(stateSelect.value || "") || cityValueBefore !== String(citySelect.value || "");
					if (stateMatch && cityMatch && locationChanged) {
						// Suppressed intermediate state/city events are replaced by one
						// refresh only after the saved pair is fully settled.
						stateAwaitingCitySelection = false;
						if (window.jQuery) window.jQuery(document.body).trigger("update_checkout");
						else document.body.dispatchEvent(new CustomEvent("update_checkout", { bubbles: true }));
					}
					return !!(stateMatch && (cityMatch || !cityValue));
				},
			};
		}
		var pickerApi = createLocationPicker();
		if (pickerApi && pickerApi.setSavedLocation) {
			window.jluxeLocationPicker = pickerApi;
		}
		stateSelect.setAttribute("autocomplete", checkoutForm ? "new-password" : "off");
		citySelect.setAttribute("autocomplete", checkoutForm ? "new-password" : "off");
		function guardStateChange(event) {
			if (acceptStateEvent(event) && event && event.type === "change") {
				var code = province();
				externalProvinceChange = code ? { province: code, signature: citySignature() } : null;
				return true;
			}
			return !checkoutForm || !hasProvinceValue() || stateExplicitlyChosen;
		}
		stateSelect.addEventListener("input", guardStateChange, true);
		stateSelect.addEventListener("change", guardStateChange, true);
		stateSelect.addEventListener("keydown", markKeyboardStateInteraction, true);
		if (checkoutForm) {
			["input", "change", "paste", "focusout"].forEach(function (eventName) {
				checkoutForm.addEventListener(eventName, function (event) {
					if (event.target === stateSelect) {
						guardStateChange(event);
						return;
					}
					if (event.target === citySelect) return;
					checkSilentProvince();
					if (eventName === "input" || eventName === "paste") {
						window.setTimeout(checkSilentProvince, 60);
						window.setTimeout(checkSilentProvince, 250);
					}
				}, true);
			});
			checkoutForm.addEventListener("animationstart", function (event) {
				if (event.animationName !== "jluxe-checkout-autofill-detect") return;
				if (event.target === stateSelect) guardStateChange(event);
				else if (event.target === citySelect) detectSilentAutofill(true);
				else checkSilentProvince();
			}, true);
		}
		document.addEventListener("paste", function (event) {
			var target = event.target;
			if (target && target.matches && target.matches('.select2-search__field[aria-controls*="billing_state-results"], .select2-search__field[aria-controls*="shipping_state-results"]')) {
				event.preventDefault();
			}
		}, true);
		document.addEventListener("beforeinput", function (event) {
			var target = event.target;
			if (event.inputType === "insertFromPaste" && target && target.matches && target.matches('.select2-search__field[aria-controls*="billing_state-results"], .select2-search__field[aria-controls*="shipping_state-results"]')) {
				event.preventDefault();
			}
		}, true);
		document.addEventListener("keydown", function (event) {
			var target = event.target;
			if ((event.ctrlKey || event.metaKey) && String(event.key || "").toLowerCase() === "v" && target && target.matches && target.matches('.select2-search__field[aria-controls*="billing_state-results"], .select2-search__field[aria-controls*="shipping_state-results"]')) {
				event.preventDefault();
			}
		}, true);
		citySelect.addEventListener("change", function () {
			observedCityValue = String(citySelect.value || "");
			lastKnownCity = captureCity();
			refreshSelect(citySelect);
		});
		stateSelect.addEventListener("change", handleProvinceEvent);
		stateSelect.addEventListener("input", handleProvinceEvent);
		stateSelect.addEventListener("jluxe:apply-saved-location", function (event) {
			stateExplicitlyChosen = true;
			explicitStateInteractionPending = false;
			var detail = event && event.detail || {};
			savedCityAwaiting = { province: province(), city: detail.city, cityName: detail.cityName };
			syncProvince("valid", captureCity());
			restoreSavedCityWhenReady();
		});
		if (window.jQuery) {
			window.jQuery(citySelect).on("change", function () {
				observedCityValue = String(citySelect.value || "");
				lastKnownCity = captureCity();
			});
			window.jQuery(stateSelect).on("change.jluxeProvinceGuard", function (event) {
				if (!guardStateChange(event)) {
					event.stopImmediatePropagation();
					return;
				}
				handleProvinceEvent(event);
			});
			window.jQuery(stateSelect).on("select2:opening", function () { lockSearchFor(stateSelect); });
			window.jQuery(stateSelect).on("select2:open", function () { lockSearchFor(stateSelect); });
			window.jQuery(stateSelect).on("select2:close", function () {
				explicitStateInteractionPending = false;
				if (isTouchDevice()) lockSearchInput(lastSearchInputs[stateSelect.id] || searchInputFor(stateSelect), stateSelect);
			});
			window.jQuery(stateSelect).on("select2:select", function () {
				// The change guard authorizes an actual result tap/key selection;
				// a synthetic select2:select alone must not unlock autofilled data.
				if (checkoutForm && !stateExplicitlyChosen) {
					if (hasProvinceValue()) rejectSilentProvince();
					return;
				}
				handleProvinceEvent();
			});
			window.jQuery(citySelect).on("select2:opening", function (event) { ensureBeforeCityOpen(event); lockSearchFor(citySelect); });
			window.jQuery(citySelect).on("select2:open", function () { lockSearchFor(citySelect); });
			window.jQuery(citySelect).on("select2:close", function () {
				if (isTouchDevice()) lockSearchInput(lastSearchInputs[citySelect.id] || searchInputFor(citySelect), citySelect);
			});
		}
		if (checkoutForm) {
			["pointerdown", "touchstart", "mousedown", "focus", "focusin"].forEach(function (eventName) {
				cityRow.addEventListener(eventName, onCityInteraction, true);
			});
		}
		if (window.MutationObserver) {
			var cityObserverFrame = null;
			var scheduleCityMutationRefresh = function () {
				if (cityObserverFrame !== null) return;
				var requestFrame = window.requestAnimationFrame || function (callback) { return window.setTimeout(callback, 16); };
				cityObserverFrame = requestFrame(function () {
					cityObserverFrame = null;
					syncExternalOptions();
					restoreSavedCityWhenReady();
					if (locationPickerRefresh) locationPickerRefresh();
				});
			};
			var cityObserver = new MutationObserver(scheduleCityMutationRefresh);
			cityObserver.observe(citySelect, { childList: true, attributes: true });
		}
		locationMapListeners.push(function () {
			if (province()) syncProvince("valid", lastKnownCity || captureCity());
			if (locationPickerRefresh) locationPickerRefresh();
		});
		if (checkoutForm && !stateExplicitlyChosen && hasProvinceValue()) {
			// Ignore values silently filled by the mobile keyboard/address clipboard.
			// Saved-address cards re-apply their own province through the explicit
			// jluxe:apply-saved-location event after this script initializes.
			rejectSilentProvince();
		}
		if (province()) {
			syncProvince("initial", captureCity());
			if (externalAwaiting && !realOptions().length) dispatchChange(stateSelect);
		} else {
			rebuildLocal("", null, "initial");
		}
		observedCityValue = String(citySelect.value || "");
		lastKnownCity = captureCity();
		if (checkoutForm) {
			window.addEventListener("pageshow", function (event) {
				if (event && event.persisted) {
					observedProvince = province();
					if (observedProvince) {
						syncProvince("valid", captureCity());
					}
				}
			});
		}
	});
})();
/** Build the optional product-card gallery only after a real desktop mouse enters the card. */
(function () {
	function getCard(el) {
		return el && el.closest ? el.closest(".product") : null;
	}

	function canHover(event) {
		if (event && event.pointerType && event.pointerType !== "mouse") { return false; }
		return !!(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
	}

	function buildThumbs(card) {
		if (!card || card.hasAttribute("data-jluxe-thumbs-built") || !canHover()) { return; }
		card.setAttribute("data-jluxe-thumbs-built", "1");
		var raw = card.getAttribute("data-jluxe-card-thumbs-data");
		if (!raw) { return; }
		var payload;
		try { payload = JSON.parse(raw); } catch (error) { return; }
		var items = payload && Array.isArray(payload.items) ? payload.items : [];
		if (!items.length) { return; }
		var row = document.createElement("div");
		row.setAttribute("data-jluxe-card-thumbs", "");
		row.className = "pointer-events-none absolute inset-x-1.5 bottom-1.5 flex gap-1 opacity-0 transition-opacity duration-200";
		items.slice(0, 4).forEach(function (item) {
			if (!item || !item.t || !item.f) { return; }
			var thumb = document.createElement("span");
			thumb.setAttribute("data-jluxe-card-thumb", "");
			thumb.setAttribute("data-full", String(item.f));
			thumb.className = "size-8 shrink-0 overflow-hidden rounded-md border-2 border-white/90 bg-white/90 shadow-sm";
			var image = document.createElement("img");
			image.src = String(item.t);
			image.alt = "";
			image.loading = "lazy";
			image.decoding = "async";
			image.className = "size-full object-contain";
			thumb.appendChild(image);
			row.appendChild(thumb);
		});
		var more = Number(payload.more) || 0;
		if (more > 0) {
			var overflow = document.createElement("span");
			overflow.className = "flex size-8 shrink-0 items-center justify-center rounded-md border-2 border-white/90 bg-black/60 text-caption font-medium text-white";
			overflow.textContent = "+" + String(more).replace(/\d/g, function (digit) { return "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]; });
			row.appendChild(overflow);
		}
		var imageLink = card.querySelector("[data-jluxe-product-link]");
		if (imageLink && imageLink.tagName === "A") {
			var swatches = imageLink.querySelector(".jluxe-product-card-swatches");
			if (swatches) { imageLink.insertBefore(row, swatches); } else { imageLink.appendChild(row); }
			card.setAttribute("data-thumbs-active", "");
		}
	}

	function onCardEnter(event) {
		if (!canHover(event)) { return; }
		var card = getCard(event.target);
		if (!card || (event.relatedTarget && card.contains(event.relatedTarget))) { return; }
		buildThumbs(card);
	}
	// pointerenter/mouseenter do not bubble; capture keeps this delegated and cache-safe.
	document.addEventListener("pointerenter", onCardEnter, true);
	document.addEventListener("mouseenter", onCardEnter, true);
	// Some older engines do not expose enter events through an ancestor capture listener.
	document.addEventListener("pointerover", onCardEnter, { passive: true });

	document.addEventListener("mouseover", function (event) {
		var thumb = event.target.closest && event.target.closest("[data-jluxe-card-thumb]");
		if (!thumb) { return; }
		var card = getCard(thumb);
		var img = card && card.querySelector("[data-jluxe-card-main-img]");
		if (!img) { return; }
		if (!img.dataset.jluxeOriginalSrc) {
			img.dataset.jluxeOriginalSrc = img.getAttribute("src") || "";
			img.dataset.jluxeOriginalSrcset = img.getAttribute("srcset") || "";
			img.dataset.jluxeOriginalSizes = img.getAttribute("sizes") || "";
		}
		img.removeAttribute("srcset");
		img.removeAttribute("sizes");
		img.src = thumb.getAttribute("data-full") || "";
	});

	document.addEventListener("click", function (event) {
		if (event.target.closest && event.target.closest("[data-jluxe-card-thumb]")) {
			event.preventDefault();
			event.stopPropagation();
		}
	});

	document.addEventListener("mouseout", function (event) {
		var card = getCard(event.target);
		if (!card || getCard(event.relatedTarget) === card) { return; }
		var img = card.querySelector("[data-jluxe-card-main-img]");
		if (img && img.dataset.jluxeOriginalSrc) {
			img.removeAttribute("srcset");
			img.removeAttribute("sizes");
			if (img.dataset.jluxeOriginalSrcset) { img.setAttribute("srcset", img.dataset.jluxeOriginalSrcset); }
			if (img.dataset.jluxeOriginalSizes) { img.setAttribute("sizes", img.dataset.jluxeOriginalSizes); }
			img.src = img.dataset.jluxeOriginalSrc;
		}
		card.removeAttribute("data-thumbs-active");
	});
})();

/**
 * فیدبکِ افزودن به سبد جایگزینِ نوتیس استاندارد ووکامرس است. رویدادِ
 * added_to_cart از گرید، مودالِ انتخاب تنوع یا فرمِ محصول دریافت می‌شود.
 * دسکتاپ توست را می‌بیند؛ موبایل به‌جای کادرِ مشکی، پالسِ دکمه و در صورت
 * وجود، پنلِ پیشنهادها را می‌بیند تا نوارِ ناوبریِ پایین پوشانده نشود.
 * jluxe:cart-updated هم شمارنده و دراور سبد را تازه می‌کند.
 */
(function () {
	if (typeof window.jQuery === "undefined") {
		return;
	}

	function productNameFromButton(button) {
		if (!button) {
			return null;
		}
		// انتخابِ تنوعِ یک پیشنهاد، داخلِ یک فرمِ .cart قرار دارد؛ عنوانِ
		// مودالِ تنوع را بخوان تا توست نامِ محصولِ اصلیِ صفحه را اشتباه نگوید.
		var variantModal = button.closest(".jluxe-variant-modal");
		var variantTitle = variantModal && variantModal.querySelector(".jluxe-variant-modal-title");
		if (variantTitle && variantTitle.textContent.trim()) {
			return variantTitle.textContent.trim();
		}
		/*
		 * ترتیب عمداً مهمه: اول صفحه‌ی تکیِ محصول (marker اختصاصیِ
		 * data-jluxe-product-title در content-single-product.php) چک
		 * می‌شه؛ فقط اگه اون نبود (یعنی واقعاً از کارتِ گرید/مودالِ quick-add
		 * میایم) سراغِ عنوانِ کارت می‌ریم. قبلاً برعکس بود — روی صفحه‌ی تکیِ
		 * محصول، button.closest(".product") خودِ wrapperِ کلِ صفحه رو
		 * می‌گرفت (نه یک کارتِ گرید) و anchorِ اولِ منطبق با
		 * a[href][class*='text-foreground'] داخلش لینکِ بردکرامبِ «خانه»
		 * بود، نه عنوانِ محصول — باگِ واقعیِ گزارش‌شده («خانه به سبد خرید
		 * اضافه شد»).
		 */
		var singleTitle = document.querySelector("[data-jluxe-product-title]");
		if (singleTitle && button.closest("form.cart")) {
			return singleTitle.textContent.trim();
		}
		var card = button.closest(".product");
		var titleEl = card && card.querySelector(".woocommerce-loop-product__title, a[href][class*='text-foreground']");
		return titleEl && titleEl.textContent.trim() ? titleEl.textContent.trim() : null;
	}

	function productIdFromButton(button) {
		if (!button) { return ""; }
		var form = button.closest("form.cart");
		var addField = form && form.querySelector('[name="add-to-cart"]');
		var productRoot = button.closest("[data-jluxe-product-id]");
		return button.getAttribute("data-product_id") || button.getAttribute("data-product-id") || button.value ||
			(addField && addField.value) || (form && form.getAttribute("data-product_id")) ||
			(productRoot && productRoot.getAttribute("data-jluxe-product-id")) || "";
	}

	var cartFeedbackRevision = 0;
	["jluxe:open-cart", "jluxe:open-categories"].forEach(function (eventName) {
		window.addEventListener(eventName, function () {
			// Invalidate any deferred auto-open and stop a visible sheet's timer
			// before the drawer interaction begins. A commit already in flight is
			// allowed to finish, but its sheet cannot dismiss itself underneath.
			cartFeedbackRevision++;
			var current = document.querySelector("[data-jluxe-suggested-modal]");
			if (current && typeof current._jluxeClearSuggestedAutoCloseTimer === "function") {
				current._jluxeClearSuggestedAutoCloseTimer();
			}
			if (current && !current.classList.contains("hidden") && typeof window.jluxeCloseSuggestedProductsModal === "function") {
				window.jluxeCloseSuggestedProductsModal();
			}
		});
	});

	function isConnectedElement(element) {
		if (!element) { return false; }
		if (typeof element.isConnected === "boolean") { return element.isConnected; }
		return !!(document.documentElement && document.documentElement.contains(element));
	}

	function isVisibleElement(element) {
		if (!isConnectedElement(element)) { return false; }
		var current = element;
		while (current && 1 === current.nodeType) {
			if (current.hidden || current.hasAttribute("hidden") || current.hasAttribute("inert") || current.getAttribute("aria-hidden") === "true" || current.classList.contains("hidden")) {
				return false;
			}
			var style = window.getComputedStyle(current);
			if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || style.opacity === "0") {
				return false;
			}
			current = current.parentElement;
		}
		var rect = element.getBoundingClientRect();
		var viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0;
		var viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
		var right = typeof rect.right === "number" ? rect.right : rect.left + rect.width;
		var bottom = typeof rect.bottom === "number" ? rect.bottom : rect.top + rect.height;
		return rect.width > 0 && rect.height > 0 && right > 0 && bottom > 0 && rect.left < viewportWidth && rect.top < viewportHeight;
	}

	function cartGlyphInside(control) {
		if (!control) { return null; }
		var glyph = control.matches && control.matches("svg")
			? control
			: (control.querySelector && (control.querySelector("[data-jluxe-cart-icon-glyph]") || control.querySelector("svg")));
		if (glyph && isVisibleElement(glyph)) { return glyph; }
		return isVisibleElement(control) ? control : null;
	}

	function externalMobileCartLink() {
		var navigation = document.querySelector("#bottom-navigation");
		if (!isVisibleElement(navigation)) { return null; }
		var links = navigation.querySelectorAll("a[href], button, [role='link'], [role='button']");
		for (var linkIndex = 0; linkIndex < links.length; linkIndex++) {
			var link = links[linkIndex];
			if (!isVisibleElement(link)) { continue; }
			var href = (link.getAttribute("href") || "").toLowerCase();
			var label = [link.getAttribute("aria-label"), link.getAttribute("title"), link.textContent]
				.filter(Boolean).join(" ").toLowerCase();
			if (/(?:cart|basket)/.test(href) || /سبد/.test(label)) { return link; }
		}
		return null;
	}

	function findCartFeedbackTarget(isMobile) {
		var selectors = isMobile
			? [
				"[data-jluxe-mobile-price-bar] [data-jluxe-mobile-bar-add]",
				"[data-jluxe-sticky-cta].is-visible [data-jluxe-sticky-add]",
				"[data-jluxe-cart-icon-mobile]",
			]
			: ["[data-jluxe-cart-icon-desktop]"];
		for (var selectorIndex = 0; selectorIndex < selectors.length; selectorIndex++) {
			var controls = document.querySelectorAll(selectors[selectorIndex]);
			for (var controlIndex = 0; controlIndex < controls.length; controlIndex++) {
				var glyph = cartGlyphInside(controls[controlIndex]);
				if (glyph) { return glyph; }
			}
		}
		if (isMobile) {
			var oldDockCart = externalMobileCartLink();
			if (oldDockCart) { return cartGlyphInside(oldDockCart); }
			var priceBar = document.querySelector("[data-jluxe-mobile-price-bar]");
			if (isVisibleElement(priceBar)) { return cartGlyphInside(priceBar); }
		}
		return null;
	}

	document.addEventListener("click", function (event) {
		var target = event.target && 1 === event.target.nodeType ? event.target : event.target && event.target.parentElement;
		var origin = target && target.closest
			? target.closest("[data-jluxe-mobile-bar-add], [data-jluxe-sticky-add]")
			: null;
		if (!origin || !isVisibleElement(origin) || origin.disabled) { return; }
		if (origin.getAttribute("data-jluxe-mobile-bar-mode") === "scroll" || origin.getAttribute("data-jluxe-sticky-mode") === "scroll") { return; }
		var realButton = document.querySelector("form.cart .single_add_to_cart_button");
		if (realButton && !realButton.disabled) {
			realButton._jluxeCartFeedbackOrigin = { element: origin, time: Date.now() };
		}
	}, true);

	function takeCartFeedbackOrigin(button) {
		if (!button || !button._jluxeCartFeedbackOrigin) { return button; }
		var pending = button._jluxeCartFeedbackOrigin;
		delete button._jluxeCartFeedbackOrigin;
		return Date.now() - pending.time <= 30000 && isVisibleElement(pending.element)
			? pending.element
			: button;
	}

	function discardSuggestedModal() {
		var stale = document.querySelector("[data-jluxe-suggested-modal]");
		if (stale && !stale.classList.contains("hidden") && typeof window.jluxeCloseSuggestedProductsModal === "function") {
			window.jluxeCloseSuggestedProductsModal();
		}
		if (stale && typeof stale._jluxeClearSuggestedAutoCloseTimer === "function") {
			stale._jluxeClearSuggestedAutoCloseTimer();
		}
		if (stale && stale.parentNode) { stale.parentNode.removeChild(stale); }
		window.jluxeOpenSuggestedProductsModal = null;
		window.jluxeCloseSuggestedProductsModal = null;
	}

	function shouldAutoOpenSuggestions(button) {
		// Suggestions belong only to the single-product purchase flow. Loop/card
		// additions never open a blocking sheet, regardless of viewport width.
		if (!document.body || !document.body.classList.contains("single-product")) { return false; }
		if (!button) { return false; }
		var suggestedFlow = button.closest && button.closest("[data-jluxe-suggested-modal], [data-jluxe-from-suggested='1']");
		var primaryForm = button.closest && button.closest("form.cart");
		return !!(suggestedFlow || (primaryForm && !button.closest(".jluxe-variant-modal")));
	}

	function mountAndOpenSuggestedModal(html, revision, sourceButton, queueError) {
		if (!html) { discardSuggestedModal(); return null; }
		if (typeof window.jluxeMountSuggestedModal !== "function") { return null; }
		var fresh;
		try { fresh = window.jluxeMountSuggestedModal(html); } catch (error) { return null; }
		if (!fresh) { return null; }
		window.setTimeout(function () {
			if (revision === cartFeedbackRevision && fresh.isConnected && document.querySelector("[data-jluxe-suggested-modal]") === fresh && typeof window.jluxeOpenSuggestedProductsModal === "function") {
				try {
					window.jluxeOpenSuggestedProductsModal();
					if (typeof window.jluxePlaceAddConfirmation === 'function') { window.jluxePlaceAddConfirmation(fresh, sourceButton); }
					if (queueError) {
						var sheet = fresh.querySelector('.jluxe-pa-sheet, [role="dialog"]');
						if (sheet) { var warning = document.createElement('p'); warning.className = 'jluxe-queue-add-warning'; warning.setAttribute('role', 'alert'); warning.textContent = 'همهٔ انتخاب‌ها اضافه نشدند: ' + queueError; sheet.prepend(warning); }
					}
				} catch (error) { /* Keep the standalone confirmation if opening fails. */ }
			}
		}, 0);
		return fresh;
	}

	function refreshNativeAddSnapshot(productId, revision, sourceButton) {
		var cart = window.JLuxeThemeSettings && window.JLuxeThemeSettings.cart;
		if (!cart || !cart.ajaxUrl || !productId || typeof window.jluxeCartPost !== "function") {
			if (revision === cartFeedbackRevision) {
				discardSuggestedModal();
				window.dispatchEvent(new CustomEvent("jluxe:cart-updated", { detail: null }));
			}
			return;
		}
		var isSinglePrimaryAdd = !!(document.body && document.body.classList.contains("single-product") && sourceButton && sourceButton.closest && sourceButton.closest("form.cart") && !sourceButton.closest(".jluxe-variant-modal"));
		var body = new URLSearchParams({
			action: "jluxe_cart",
			nonce: cart.nonce,
			op: "get",
			product_id: String(productId),
			include_suggested: isSinglePrimaryAdd ? "1" : "0",
		});
		window.jluxeCartPost(cart.ajaxUrl, body, cart).then(function (response) {
			if (revision !== cartFeedbackRevision) { return; }
			if (!response || !response.success || !response.data) {
				discardSuggestedModal();
				window.dispatchEvent(new CustomEvent("jluxe:cart-updated", { detail: null }));
				return;
			}
			var snapshot = response.data;
			window.dispatchEvent(new CustomEvent("jluxe:cart-updated", { detail: snapshot }));
			if (typeof snapshot.suggested_html === "string" && snapshot.suggested_html && shouldAutoOpenSuggestions(sourceButton)) {
				mountAndOpenSuggestedModal(snapshot.suggested_html, revision, sourceButton);
			} else {
				discardSuggestedModal();
			}
		}).catch(function () {
			if (revision === cartFeedbackRevision) {
				discardSuggestedModal();
				window.dispatchEvent(new CustomEvent("jluxe:cart-updated", { detail: null }));
			}
		});
	}

	function suggestedProductNames(html) {
		if (!html) { return []; }
		var wrapper = document.createElement("div");
		wrapper.innerHTML = String(html);
		var names = [];
		wrapper.querySelectorAll("[data-pa-product], [data-pa-service]").forEach(function (row) {
			var name = row.querySelector(".jluxe-pa-name");
			var text = name && name.textContent ? name.textContent.trim() : "";
			if (text && names.indexOf(text) === -1) { names.push(text); }
		});
		return names.slice(0, 2);
	}

	function showToast(message, options) {
		options = options || {};
		var existing = document.querySelector(".jluxe-toast");
		if (existing) { existing.remove(); }
		// The mobile button pulse and suggestion sheet are the success feedback;
		// never leave a success toast sitting over the fixed bottom navigation.
		if (window.innerWidth < 768) { return; }
		var toast = document.createElement("section");
		toast.className = "jluxe-toast";
		toast.setAttribute("role", "status");
		toast.setAttribute("aria-live", "polite");
		toast.setAttribute("aria-atomic", "true");
		toast.setAttribute("dir", "rtl");
		toast.innerHTML =
			'<div class="jluxe-toast-main">' +
				'<span class="jluxe-toast-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span>' +
				'<div class="jluxe-toast-copy"><strong class="jluxe-toast-msg"></strong><span class="jluxe-toast-product"></span><p class="jluxe-toast-suggestions" hidden></p></div>' +
				'<button type="button" class="jluxe-toast-close" aria-label="بستن پیام">×</button>' +
			'</div>' +
			'<div class="jluxe-toast-actions">' +
				'<a class="jluxe-toast-cta jluxe-toast-cta-primary" href="#">مشاهده سبد</a>' +
				'<button type="button" class="jluxe-toast-continue">ادامه خرید</button>' +
				'<button type="button" class="jluxe-toast-suggestions-cta" hidden>دیدن پیشنهادها</button>' +
			'</div>';
		toast.querySelector(".jluxe-toast-msg").textContent = message || "✓ به سبد اضافه شد";
		var productLine = toast.querySelector(".jluxe-toast-product");
		if (options.productName) { productLine.textContent = options.productName; }
		else { productLine.hidden = true; }
		var cartUrl = (window.jluxeWcSettings && window.jluxeWcSettings.cartUrl) || "/cart/";
		toast.querySelector(".jluxe-toast-cta-primary").href = cartUrl;

		var names = suggestedProductNames(options.suggestedHtml);
		var suggestionLine = toast.querySelector(".jluxe-toast-suggestions");
		var suggestionButton = toast.querySelector(".jluxe-toast-suggestions-cta");
		if (names.length) {
			suggestionLine.hidden = false;
			suggestionLine.textContent = "ممکن است این‌ها را هم لازم داشته باشید: " + names.join("، ");
			suggestionButton.hidden = false;
			suggestionButton.addEventListener("click", function () {
				if (typeof window.jluxeOpenSuggestedProductsModal === "function") {
					window.jluxeOpenSuggestedProductsModal();
					dismiss();
				}
			});
		}

		document.body.appendChild(toast);
		window.requestAnimationFrame(function () { toast.classList.add("jluxe-toast-visible"); });

		var timeout = null;
		var remaining = 8000;
		var startedAt = Date.now();
		function clearTimer() {
			if (timeout !== null) { window.clearTimeout(timeout); timeout = null; }
		}
		function startTimer() {
			clearTimer();
			startedAt = Date.now();
			timeout = window.setTimeout(dismiss, remaining);
		}
		function pauseTimer() {
			if (timeout === null) { return; }
			remaining = Math.max(1000, remaining - (Date.now() - startedAt));
			clearTimer();
		}
		function dismiss() {
			clearTimer();
			toast.classList.remove("jluxe-toast-visible");
			window.setTimeout(function () { toast.remove(); }, 220);
		}
		toast.addEventListener("mouseenter", pauseTimer);
		toast.addEventListener("mouseleave", startTimer);
		toast.addEventListener("focusin", pauseTimer);
		toast.addEventListener("focusout", function (event) {
			if (!toast.contains(event.relatedTarget)) { startTimer(); }
		});
		toast.querySelector(".jluxe-toast-close").addEventListener("click", dismiss);
		toast.querySelector(".jluxe-toast-cta-primary").addEventListener("click", function (event) {
			if (document.querySelector('[data-jluxe-island="mini-cart"]')) {
				event.preventDefault();
				window.dispatchEvent(new CustomEvent("jluxe:open-cart"));
			}
			dismiss();
		});
		toast.querySelector(".jluxe-toast-continue").addEventListener("click", function () {
			dismiss();
			if (options.sourceButton && options.sourceButton.isConnected && typeof options.sourceButton.focus === "function") {
				try { options.sourceButton.focus({ preventScroll: true }); } catch (error) { options.sourceButton.focus(); }
			}
		});
		startTimer();
	}

	/**
	 * انیمیشنِ سبکِ سبد (یک span و CSS transform/opacity، بدونِ rAF loop).
	 * مبدأ از کنترلِ stickyای می‌آید که مشتری واقعاً زده—نوارِ Boom یا
	 * Classic—نه دکمهٔ واقعیِ فرم که ممکن است بالاتر و بیرونِ دید باشد؛ مقصد
	 * هم آیکونِ قابل‌مشاهدهٔ dock فعال است: CTA خرید، MobileNav یا dock قدیمی.
	 * نقطهٔ پرواز بالاتر از نوار خرید و sheet پیشنهادها قرار می‌گیرد.
	 */
	function animateAddToCart(button, visualOrigin) {
		if (!button) {
			return;
		}
		var isMobile = window.innerWidth < 768;
		var target = findCartFeedbackTarget(isMobile);
		if (!target) { return; }
		// The proxy sticky CTA is what the customer actually tapped. Prefer it
		// over the often-offscreen WooCommerce form button for the animation start.
		var origin = visualOrigin || button;
		if (!isVisibleElement(origin)) { origin = target; }

		var startRect = origin.getBoundingClientRect();
		var endRect = target.getBoundingClientRect();
		var startX = startRect.left + startRect.width / 2;
		var startY = startRect.top + startRect.height / 2;
		var endX = endRect.left + endRect.width / 2;
		var endY = endRect.top + endRect.height / 2;
		var deltaX = endX - startX;
		var deltaY = endY - startY;
		// نقطه‌ی میانیِ مسیرِ کمانی — کمی بالاترِ خطِ راست تا حرکت به‌جای
		// خطِ صاف، یک قوسِ طبیعی داشته باشه (طبقِ درخواستِ کاربر: انیمیشنِ
		// قبلی چندان قشنگ نبود).
		var midX = deltaX / 2;
		var midY = deltaY / 2 - Math.max(50, Math.abs(deltaY) * 0.35);

		var dot = document.createElement("span");
		dot.className = "jluxe-cart-fly-dot";
		dot.style.left = startX + "px";
		dot.style.top = startY + "px";
		dot.style.setProperty("--jluxe-fly-mid-x", midX + "px");
		dot.style.setProperty("--jluxe-fly-mid-y", midY + "px");
		dot.style.setProperty("--jluxe-fly-end-x", deltaX + "px");
		dot.style.setProperty("--jluxe-fly-end-y", deltaY + "px");
		dot.innerHTML =
			'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="21" r="1"></circle><circle cx="19" cy="21" r="1"></circle><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"></path></svg>';
		document.body.appendChild(dot);

		var cleaned = false;
		function cleanup() {
			if (cleaned) {
				return;
			}
			cleaned = true;
			if (dot.parentNode) {
				dot.remove();
			}
			target.classList.add("jluxe-cart-bump");
			window.setTimeout(function () {
				target.classList.remove("jluxe-cart-bump");
			}, 380);
		}

		dot.addEventListener("animationend", cleanup, { once: true });
		// fallback: اگه animationend به هر دلیلی (مثلاً تب پس‌زمینه) فایر نشه.
		window.setTimeout(cleanup, 900);
	}

	/**
	 * محوشدنِ لحظه‌ایِ خودِ دکمه — جایگزینِ توستِ متنی روی موبایل (طبقِ
	 * درخواستِ کاربر: توی موبایل پیغامِ «به سبد اضافه شد» حذف بشه، به‌جاش
	 * خودِ دکمه یک لحظه محو بشه و دایره از روش به سمتِ سبد بپره) — فقط
	 * opacity/transform، سبک و GPU-composited.
	 */
	function fadeButtonPulse(button) {
		if (!button) {
			return;
		}
		button.classList.add("jluxe-btn-added-pulse");
		window.setTimeout(function () {
			button.classList.remove("jluxe-btn-added-pulse");
		}, 420);
	}

	document.addEventListener("click", function (event) {
		var target = event.target && event.target.closest ? event.target.closest(".jluxe-product-card-cta.add_to_cart_button") : null;
		if (!target || window.innerWidth >= 768 || target.classList.contains("is-unavailable") || target.classList.contains("disabled") || target.disabled || target.getAttribute("aria-disabled") === "true") return;
		if (target._jluxeBusyTimer) { window.clearTimeout(target._jluxeBusyTimer); target._jluxeBusyTimer = null; }
		if (target._jluxeBusyObserver) { target._jluxeBusyObserver.disconnect(); target._jluxeBusyObserver = null; }
		target.setAttribute("aria-busy", "true");
		if (window.MutationObserver) {
			target._jluxeBusyObserver = new MutationObserver(function () {
				if (!target.classList.contains("loading")) {
					target.removeAttribute("aria-busy");
					target._jluxeBusyObserver.disconnect();
					target._jluxeBusyObserver = null;
				}
			});
			target._jluxeBusyObserver.observe(target, { attributes: true, attributeFilter: ["class"] });
		}
		target._jluxeBusyTimer = window.setTimeout(function () {
			target.removeAttribute("aria-busy");
			if (target._jluxeBusyObserver) { target._jluxeBusyObserver.disconnect(); target._jluxeBusyObserver = null; }
			target._jluxeBusyTimer = null;
		}, 6000);
	}, true);

	window.jQuery(document.body).on("added_to_cart", function (event, fragments, cartHash, $button, cartSnapshot) {
		var feedbackRevision = ++cartFeedbackRevision;
		var button = $button && $button.length ? $button[0] : null;
		// خودِ اسکریپتِ هسته‌ی ووکامرس (assets/js/frontend/add-to-cart.js) روی
		// همین رویداد یک لینکِ خامِ «مشاهده سبد خرید» (.added_to_cart.wc-forward)
		// درست کنارِ دکمه اضافه می‌کنه — چیزی که توستِ سفارشیِ پایین جایگزینش
		// نمی‌کنه چون یک مکانیزمِ کاملاً جداست (تزریقِ DOM، نه نوتیس/session).
		// داخلِ کارتِ گرید چون فضایی براش دیده نشده، همین لینکِ اضافه باعثِ
		// بلندشدنِ ناگهانیِ کارت می‌شد (باگِ واقعیِ گزارش‌شده). چون خودمون
		// فیدبکِ معادل (توستِ دسکتاپ یا پالسِ موبایل + انیمیشنِ پرواز)
		// را داریم؛ این لینک همه‌جا حذف می‌شود.
		//
		// نکته‌ی مهم: این هندلر (روی همین رویدادِ added_to_cart) زودتر از
		// هندلرِ خودِ ووکامرس (که واقعاً لینک رو می‌سازه — با تستِ زنده تأیید
		// شد: jQuery._data(body,'events').added_to_cart لیستِ هندلرها رو به
		// همون ترتیبِ ثبت اجرا می‌کنه) صدا زده می‌شه، پس حذفِ مستقیم این‌جا
		// همیشه یک قدم دیر بود — لینک هنوز ساخته نشده. با setTimeout صفر
		// حذف به انتهای صفِ اجرای همین Tick می‌ره، بعدِ اینکه هندلرِ ووکامرس
		// (که خودش هم روی همین رویداده) لینک رو ساخته باشه.
		window.setTimeout(function () {
			document.querySelectorAll(".added_to_cart.wc-forward").forEach(function (el) {
				el.remove();
			});
		}, 0);
		var isMobile = window.innerWidth < 768;
		var visualOrigin = takeCartFeedbackOrigin(button);
		// On mobile pulse the control the customer actually tapped (the form
		// button can be off-screen behind the fixed product dock).
		if (isMobile && isVisibleElement(visualOrigin)) { fadeButtonPulse(visualOrigin); }
		var name = productNameFromButton(button);
		var fromSuggestion = !!(button && button.closest("[data-jluxe-suggested-modal], .jluxe-variant-modal-backdrop[data-jluxe-from-suggested='1']"));
		var hasSuggestionPayload = !!(cartSnapshot && typeof cartSnapshot.suggested_html === "string");
		var suggestedHtml = !fromSuggestion && hasSuggestionPayload ? cartSnapshot.suggested_html : "";
		if (suggestedHtml && shouldAutoOpenSuggestions(button)) {
			mountAndOpenSuggestedModal(suggestedHtml, feedbackRevision, button, cartSnapshot.queued_add_error);
		} else if ((suggestedHtml || hasSuggestionPayload) && !fromSuggestion) {
			discardSuggestedModal();
		}
		if (!button || button.dataset.jluxeCompactAdd !== "1") showToast("✓ به سبد اضافه شد", {
			productName: name,
			suggestedHtml: suggestedHtml,
			sourceButton: button,
		});
		animateAddToCart(button, visualOrigin);
		/* R63 (فاز ۲): Quick Add واقعی روی دکمهٔ دایره‌ای کارت — آیکون +
		تبدیل به تیک و برچسبِ «به سبد اضافه شد»، بعدِ ~۲ ثانیه بازگشت.
		(بجِ سبد/مینی‌کارت توسطِ رویدادِ jluxe:cart-updatedِ همین هندلر —
		چند خط پایین‌تر — از مسیرِ REST رفرش می‌شود.) */
		if (button && button.classList && button.classList.contains("add_to_cart_button")) {
			if (button._jluxeBusyTimer) { window.clearTimeout(button._jluxeBusyTimer); button._jluxeBusyTimer = null; }
			if (button._jluxeBusyObserver) { button._jluxeBusyObserver.disconnect(); button._jluxeBusyObserver = null; }
			button.removeAttribute("aria-busy");
			if (button._jluxeAddedTimer) { window.clearTimeout(button._jluxeAddedTimer); button._jluxeAddedTimer = null; }
			if (button.dataset.jluxeOrigHtml === undefined) { button.dataset.jluxeOrigHtml = button.innerHTML; }
			button.classList.add("jluxe-btn-added");
			button.setAttribute("aria-label", "به سبد اضافه شد");
			button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="size-4"><path d="m5 12 5 5 9-10"/></svg>';
			button._jluxeAddedTimer = window.setTimeout(function () {
				button.classList.remove("jluxe-btn-added");
				button.setAttribute("aria-label", "افزودن به سبد خرید");
				button.innerHTML = button.dataset.jluxeOrigHtml;
				button._jluxeAddedTimer = null;
			}, 1800);
		}
		/* Our endpoint already returns the post-add cart snapshot and fresh suggestions.
		 * Native WooCommerce loop adds have no such payload, so one read-only op=get
		 * returns both in a single request; it never adds the product a second time. */
		if (!fromSuggestion && !hasSuggestionPayload) {
			refreshNativeAddSnapshot(productIdFromButton(button), feedbackRevision, button);
		} else {
			window.dispatchEvent(new CustomEvent("jluxe:cart-updated", { detail: cartSnapshot || null }));
		}
	});
})();

/* @jluxe-bundle:product:start */
/*
 * R73: پاپ‌آپِ «ثبت دیدگاه» — فرمِ واقعیِ ووکامرس (#review_form_wrapper با
 * ستارهٔ کلی + ستاره‌های معیارها از تنظیماتِ پوسته) به‌صورتِ Progressive
 * Enhancement به داخلِ مودال منتقل می‌شود؛ بدونِ JS همان فرمِ درون‌خطیِ
 * همیشگی می‌ماند. ارسال با fetch و redirect:"manual" به wp-comments-post.php
 * خودِ وردپرس انجام می‌شود (ریدایرکتِ 302 یعنی موفق؛ wp-die های هسته — فیلدِ
 * خالی/تکراری/سیلاب — متنشان استخراج و داخلِ مودال نشان داده می‌شود)؛ پس از
 * موفقیت: پیامِ «ثبت شد، منتظرِ تأییدِ مدیر» — چون دیدگاه‌ها طبقِ قانونِ
 * پوسته همیشه مودِارت می‌شوند. تلهٔ فوکوس + Escape + قفلِ اسکرول مثل بقیهٔ
 * مودال‌ها.
 */
(function () {
	var modalRoot = null;
	var reviewCloseTimer = null;
	var reviewFlights = new WeakSet();
	var releaseDialogFocus = null;
	var lastFocused = null;
	var formNode = null;
	/* R73.1: فرمِ وو قرضی است — هنگامِ بستن باید به خانه‌اش (#review_form)
	برگردد، وگرنه با remove() مودال برای همیشه از DOM حذف می‌شد و باز
	کردنِ دومِ پاپ‌آپ ممکن نبود. */
	var reviewWrapper = null;
	var reviewFormHome = null;
	var reviewPhotoUrls = [];
	var reviewPhotoFiles = [];

	function clearReviewPhotoPreviews() {
		reviewPhotoUrls.forEach(function (url) { URL.revokeObjectURL(url); });
		reviewPhotoUrls = [];
		reviewPhotoFiles = [];
		if (formNode) {
			var input = formNode.querySelector('#jluxe-review-photos');
			if (input) { try { input.value = ''; } catch (error) {} }
			var previews = formNode.querySelector('.jluxe-review-upload-previews');
			if (previews) { previews.textContent = ''; }
			var errorBox = formNode.querySelector('.jluxe-review-upload-error');
			if (errorBox) { errorBox.hidden = true; errorBox.textContent = ''; }
		}
	}

	function closeReviewModal() {
		if (reviewCloseTimer !== null) { window.clearTimeout(reviewCloseTimer); reviewCloseTimer = null; }
		if (!modalRoot) { return; }
		clearReviewPhotoPreviews();
		if (releaseDialogFocus) { releaseDialogFocus(); releaseDialogFocus = null; }
		document.body.style.overflow = modalRoot._jluxePreviousOverflow || "";
		if (reviewWrapper && reviewFormHome && reviewFormHome.parentNode) {
			reviewFormHome.insertBefore(reviewWrapper, reviewFormHome.firstChild);
		}
		modalRoot.remove();
		modalRoot = null;
		if (lastFocused && lastFocused.focus) { lastFocused.focus(); }
	}

	function showReviewSuccess() {
		if (!modalRoot) { return; }
		var body = modalRoot.querySelector(".jluxe-review-modal-body");
		if (body) {
			body.innerHTML = '<div class="jluxe-review-modal-success" role="status">' +
				'<span class="jluxe-review-modal-check" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>' +
				'<strong>دیدگاه شما ثبت شد</strong>' +
				'<span>پس از بررسی و تأیید مدیر منتشر می‌شود؛ از همراهی شما سپاسگزاریم.</span>' +
				"</div>";
		}
		if (formNode) { clearReviewPhotoPreviews(); formNode.reset(); }
		var owner = modalRoot;
		reviewCloseTimer = window.setTimeout(function () { if (modalRoot === owner) { closeReviewModal(); } }, 3200);
	}

	function showReviewError(message) {
		if (!modalRoot) { return; }
		var body = modalRoot.querySelector(".jluxe-review-modal-body");
		if (!body) { return; }
		var box = modalRoot.querySelector(".jluxe-review-modal-error");
		if (!box) {
			box = document.createElement("p");
			box.className = "jluxe-review-modal-error";
			box.setAttribute("role", "alert");
			body.insertBefore(box, body.firstChild);
		}
		box.textContent = message;
	}

	function showReviewUnavailable(trigger) {
		var toolbar = trigger && trigger.closest(".cp3-reviewtoolbar");
		if (!toolbar) { return; }
		var message = toolbar.querySelector(".cp3-review-unavailable");
		if (!message) {
			message = document.createElement("p");
			message.className = "cp3-review-unavailable";
			message.setAttribute("role", "status");
			toolbar.appendChild(message);
		}
		message.textContent = "فرم ثبت دیدگاه برای این محصول در دسترس نیست؛ ممکن است دیدگاه‌ها بسته باشند.";
	}

	function openReviewModal(trigger) {
		var wrapper = document.getElementById("review_form_wrapper");
		if (!wrapper || !wrapper.querySelector("form#commentform")) {
			showReviewUnavailable(trigger);
			return;
		}
		if (modalRoot) { closeReviewModal(); return; }
		lastFocused = document.activeElement;
		modalRoot = document.createElement("div");
		modalRoot._jluxePreviousOverflow = document.body.style.overflow;
		modalRoot.className = "jluxe-review-modal-backdrop";
		modalRoot.innerHTML =
			'<div class="jluxe-review-modal" role="dialog" aria-modal="true" aria-labelledby="jluxe-review-modal-title">' +
			'<button type="button" class="jluxe-review-modal-close" aria-label="بستن">' +
			'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>' +
			"</button>" +
			'<div class="jluxe-review-modal-head"><h2 id="jluxe-review-modal-title">ثبت دیدگاه</h2><p>به هر معیار امتیازِ ستاره بدهید؛ دیدگاه شما پس از تأیید مدیر منتشر می‌شود.</p></div>' +
			'<div class="jluxe-review-modal-body"></div>' +
			"</div>";
		document.body.appendChild(modalRoot);
		formNode = wrapper.querySelector("form#commentform") || null;
		if (formNode) { formNode.enctype = 'multipart/form-data'; formNode.setAttribute('enctype', 'multipart/form-data'); }
		reviewWrapper = wrapper;
		reviewFormHome = wrapper.parentNode;
		modalRoot.querySelector(".jluxe-review-modal-body").appendChild(wrapper);
		document.body.style.overflow = "hidden";
		if (window.JLuxeStorefrontUtils && typeof window.JLuxeStorefrontUtils.activateDialog === "function") {
			releaseDialogFocus = window.JLuxeStorefrontUtils.activateDialog(modalRoot.querySelector("[role=dialog]"), closeReviewModal);
		}
		modalRoot.addEventListener("click", function (event) {
			if (event.target === modalRoot || event.target.closest(".jluxe-review-modal-close")) {
				closeReviewModal();
			}
		});
	}

	document.addEventListener("click", function (event) {
		var trigger = event.target.closest("[data-jluxe-review-modal]");
		if (!trigger) { return; }
		event.preventDefault();
		openReviewModal(trigger);
	});

	document.addEventListener("keydown", function (event) {
		if (event.key === "Escape" && modalRoot) { closeReviewModal(); }
	});

	document.addEventListener('change', function (event) {
		var input = event.target.closest && event.target.closest('#jluxe-review-photos');
		if (!input) return;
		var box = input.closest('.jluxe-review-photo-upload');
		var errorBox = box && box.querySelector('.jluxe-review-upload-error');
		var previews = box && box.querySelector('.jluxe-review-upload-previews');
		var maxCount = Math.max(1, Number(input.dataset.maxCount || 3));
		var maxBytes = Math.max(1, Number(input.dataset.maxBytes || 2097152));
		var allowed = ['image/jpeg', 'image/png', 'image/webp'];
		if (errorBox) { errorBox.textContent = ''; errorBox.hidden = true; }
		var next = reviewPhotoFiles.slice();
		Array.from(input.files || []).forEach(function (file) {
			if (next.length >= maxCount) { if (errorBox) { errorBox.textContent = 'حداکثر ' + maxCount + ' عکس مجاز است.'; errorBox.hidden = false; } return; }
			if (!allowed.includes(file.type) || file.size > maxBytes || file.size < 1) { if (errorBox) { errorBox.textContent = 'فقط عکس JPG، PNG یا WebP تا حجم مجاز انتخاب کنید.'; errorBox.hidden = false; } return; }
			next.push(file);
		});
		reviewPhotoFiles = next;
		if (errorBox && !errorBox.textContent) errorBox.hidden = true;
		if (previews) previews.textContent = '';
		reviewPhotoUrls.forEach(function (url) { URL.revokeObjectURL(url); });
		reviewPhotoUrls = [];
		reviewPhotoFiles.forEach(function (file, index) {
			var url = URL.createObjectURL(file); reviewPhotoUrls.push(url);
			var item = document.createElement('div'); item.className = 'jluxe-review-upload-preview';
			var image = document.createElement('img'); image.src = url; image.alt = file.name; image.width = 72; image.height = 72;
			var remove = document.createElement('button'); remove.type = 'button'; remove.textContent = '×'; remove.setAttribute('aria-label', 'حذف ' + file.name); remove.dataset.removeReviewPhoto = String(index);
			item.appendChild(image); item.appendChild(remove); previews.appendChild(item);
		});
		try { var transfer = new DataTransfer(); reviewPhotoFiles.forEach(function (file) { transfer.items.add(file); }); input.files = transfer.files; } catch (error) {}
	});
	document.addEventListener('click', function (event) {
		var remove = event.target.closest && event.target.closest('[data-remove-review-photo]');
		if (!remove) return;
		var index = Number(remove.dataset.removeReviewPhoto);
		reviewPhotoFiles.splice(index, 1);
		var input = remove.closest('.jluxe-review-photo-upload').querySelector('#jluxe-review-photos');
		// Repaint using the selected-file list while preserving only approved files.
		var box = remove.closest('.jluxe-review-photo-upload');
		var previews = box.querySelector('.jluxe-review-upload-previews'); previews.textContent = '';
		var errorBox = box.querySelector('.jluxe-review-upload-error'); if (errorBox) { errorBox.textContent = ''; errorBox.hidden = true; }
		reviewPhotoUrls.forEach(function (url) { URL.revokeObjectURL(url); }); reviewPhotoUrls = [];
		reviewPhotoFiles.forEach(function (file, i) { var url=URL.createObjectURL(file);reviewPhotoUrls.push(url);var item=document.createElement('div');item.className='jluxe-review-upload-preview';var image=document.createElement('img');image.src=url;image.alt=file.name;image.width=72;image.height=72;var button=document.createElement('button');button.type='button';button.textContent='×';button.dataset.removeReviewPhoto=String(i);button.setAttribute('aria-label','حذف '+file.name);item.appendChild(image);item.appendChild(button);previews.appendChild(item); });
		try { var transfer = new DataTransfer(); reviewPhotoFiles.forEach(function (file) { transfer.items.add(file); }); input.files = transfer.files; } catch (error) {}
	});

	document.addEventListener("submit", function (event) {
		var form = event.target.closest(".jluxe-review-modal form#commentform");
		if (!form || !window.fetch) { return; }
		var actionUrl;
		try {
			actionUrl = new URL(form.getAttribute("action") || window.location.href, window.location.href);
		} catch (error) {
			return; // Keep the browser's native POST as the safe fallback.
		}
		/* A cross-origin wp-comments-post.php action cannot receive same-origin
		 * login cookies through fetch. Let the browser's ordinary form POST handle it. */
		if (actionUrl.origin !== window.location.origin) { return; }
		event.preventDefault();
		if (reviewFlights.has(form)) { return; }
		reviewFlights.add(form);
		var requestModal = modalRoot;
		var submit = form.querySelector("[type=submit]");
		if (submit) { submit.disabled = true; }
		fetch(form.getAttribute("action") || window.location.href, {
			method: "POST",
			body: new FormData(form),
			redirect: "manual",
			credentials: "same-origin",
		}).then(function (res) {
			if (modalRoot !== requestModal) { return null; }
			if (res.type === "opaqueredirect" || 0 === res.status) { showReviewSuccess(); return null; }
			return res.text().then(function (html) {
				if (modalRoot !== requestModal) { return; }
				if (res.ok && -1 === html.indexOf("wp-die-message")) {
					/* پاسخِ پیش‌بینی‌نشده — صفحهٔ کامل نتیجه را نشان می‌دهد. */
					window.location.reload();
					return null;
				}
				var doc = new DOMParser().parseFromString(html, "text/html");
				var el = doc.querySelector(".wp-die-message");
				var msg = el ? String(el.textContent || "").replace(/\s+/g, " ").trim() : "";
				showReviewError(msg ? msg.slice(0, 240) : "ثبت دیدگاه انجام نشد؛ دوباره تلاش کنید.");
			});
		}).catch(function () {
			if (modalRoot !== requestModal) { return; }
			showReviewError("ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید.");
		}).finally(function () {
			reviewFlights.delete(form);
			if (submit) { submit.disabled = false; }
		});
	});

	/* Hide the inline form only after the modal handler is ready; without JS the anchor falls back to it. */
	var availableReviewForm = document.getElementById("review_form_wrapper");
	if (availableReviewForm && availableReviewForm.querySelector("form#commentform")) {
		document.querySelectorAll("[data-jluxe-review-modal]").forEach(function (trigger) {
			var productRoot = trigger.closest(".jluxe-cp3");
			if (productRoot) { productRoot.classList.add("jluxe-review-modal-ready"); }
		});
	}
})();
/* @jluxe-bundle:product:end */

/**
 * پاپ‌آپِ «محصولات پیشنهادی» — HTML سمتِ سرور رندر می‌شود، اما این ماژول
 * انتخاب‌ها و ثبتِ ترتیبیِ آن‌ها را مدیریت می‌کند. بعد از افزودنِ موفقِ
 * تنوع از picker، انتخاب‌های باقی‌مانده این‌جا ثبت می‌شوند؛ موفقیت‌ها از
 * انتخاب حذف می‌شوند و شکست‌ها برای تلاشِ آگاهانهٔ بعدی باقی می‌مانند.
 */
(function () {
	/* R61 — بازسازی به‌صورتِ بایندِ تابعی: مودال می‌تواند (۱) در لودِ صفحه به‌صورتِ
	SSR حاضر باشد (رفتارِ قبلی) یا (۲) بعدِ افزودنِ موفق، با HTML تازه‌ای که
	خودِ endpoint افزودن در پاسخ برمی‌گرداند سوار شود (موجودی/قابل‌خریدِ لحظه‌ای).
	keydown به‌صورتِ سراسری یک‌بار بسته می‌شود و همیشه «مودالِ فعلیِ DOM» را
	می‌بندد — وگرنه بعد از جایگزینیِ مودال، Escape گره‌ی قدیمیِ حذف‌شده را
	می‌بست و مودالِ تازه با Esc بسته نمی‌شد. */
	// Survives recommendation remounts on this page; unknown add results are never replayed.
	var uncertainSuggestedAdds = new Set();
	function jluxeBindSuggestedModal(modal) {
		if (!modal || modal.getAttribute("data-cp3-pa-bound") === "1") { return; }
		modal.setAttribute("data-cp3-pa-bound", "1");

		var releaseDialogFocus = null;
		var previousBodyOverflow = "";
		var autoCloseTimer = null;
		var autoCloseCountdownTimer = null;
		var autoCloseDeadline = 0;
		var countdownDisplay = modal.querySelector("[data-pa-countdown]");
		var countdownValue = countdownDisplay && countdownDisplay.querySelector("[data-pa-countdown-value]");
		var autoCloseEnabled = modal.getAttribute("data-pa-auto-close") === "1" && modal._jluxeAutoCloseSuppressed !== true;
		var autoCloseSeconds = parseInt(modal.getAttribute("data-pa-auto-close-seconds"), 10);
		if (!isFinite(autoCloseSeconds)) { autoCloseSeconds = 15; }
		autoCloseSeconds = Math.max(3, Math.min(300, autoCloseSeconds));

		function clearSuggestedAutoCloseTimer() {
			if (autoCloseTimer !== null) {
				window.clearTimeout(autoCloseTimer);
				autoCloseTimer = null;
			}
			if (autoCloseCountdownTimer !== null) {
				window.clearInterval(autoCloseCountdownTimer);
				autoCloseCountdownTimer = null;
			}
			autoCloseDeadline = 0;
		}

		function cancelSuggestedAutoCloseForInteraction() {
			if (!autoCloseEnabled) { return; }
			autoCloseEnabled = false;
			modal._jluxeAutoCloseSuppressed = true;
			modal.setAttribute("data-pa-auto-close", "0");
			clearSuggestedAutoCloseTimer();
			if (countdownDisplay && countdownDisplay.parentNode) {
				countdownDisplay.parentNode.removeChild(countdownDisplay);
			}
			countdownDisplay = null;
			countdownValue = null;
		}

		function formatSuggestedCountdown(seconds) {
			var minutes = Math.floor(seconds / 60);
			var remainder = seconds % 60;
			var value = (minutes < 10 ? "0" : "") + minutes + ":" + (remainder < 10 ? "0" : "") + remainder;
			return value.replace(/[0-9]/g, function (digit) { return "۰۱۲۳۴۵۶۷۸۹".charAt(Number(digit)); });
		}

		function updateSuggestedCountdown() {
			if (!countdownValue || !autoCloseDeadline) { return; }
			var remaining = Math.max(0, Math.ceil((autoCloseDeadline - Date.now()) / 1000));
			countdownValue.textContent = formatSuggestedCountdown(remaining);
			if (remaining === 0 && autoCloseCountdownTimer !== null) {
				window.clearInterval(autoCloseCountdownTimer);
				autoCloseCountdownTimer = null;
			}
		}

		function scheduleSuggestedAutoClose() {
			clearSuggestedAutoCloseTimer();
			if (!autoCloseEnabled || modal.classList.contains("hidden")) {
				if (countdownDisplay) { countdownDisplay.hidden = true; }
				return;
			}
			autoCloseDeadline = Date.now() + autoCloseSeconds * 1000;
			if (countdownDisplay) { countdownDisplay.hidden = false; }
			updateSuggestedCountdown();
			if (countdownValue) { autoCloseCountdownTimer = window.setInterval(updateSuggestedCountdown, 1000); }
			autoCloseTimer = window.setTimeout(function () {
				autoCloseTimer = null;
				// Never dismiss the sheet in the middle of a WooCommerce mutation.
				if (isCommitting) { scheduleSuggestedAutoClose(); return; }
				closeSuggestedProductsModal();
			}, autoCloseSeconds * 1000);
		}
		modal._jluxeClearSuggestedAutoCloseTimer = clearSuggestedAutoCloseTimer;

		window.jluxeOpenSuggestedProductsModal = function () {
			var wasHidden = modal.classList.contains("hidden");
			if (wasHidden) {
				previousBodyOverflow = document.body.style.overflow;
				if (!document.documentElement.hasAttribute("data-jluxe-mobile-drawer") && typeof document.body._jluxeModalPreviousOverflow !== "string") {
					document.body._jluxeModalPreviousOverflow = previousBodyOverflow;
				}
			}
			modal.classList.remove("hidden");
			modal.setAttribute("aria-hidden", "false");
			document.body.style.overflow = "hidden";
			window.jluxeCloseSuggestedProductsModal = closeSuggestedProductsModal;
			/* R63 (فاز ۶): تلهٔ فوکوسِ مشترک (storefront-utils.js) — Tab داخل
			شیت می‌ماند، فوکوس اول به خودِ مودال می‌رود و بعد از بستن به
			عنصرِ قبلی برمی‌گردد. */
			if (!releaseDialogFocus && window.JLuxeStorefrontUtils && typeof window.JLuxeStorefrontUtils.activateDialog === "function") {
				releaseDialogFocus = window.JLuxeStorefrontUtils.activateDialog(modal.querySelector(".jluxe-pa-sheet") || modal, function () {
					if (typeof window.jluxeCloseSuggestedProductsModal === "function") { window.jluxeCloseSuggestedProductsModal(); }
				});
			}
			if (wasHidden) { scheduleSuggestedAutoClose(); }
		};

		function closeSuggestedProductsModal() {
			if (isCommitting || modal.classList.contains("hidden")) { return false; }
			clearSuggestedAutoCloseTimer();
			if (countdownDisplay) { countdownDisplay.hidden = true; }
			modal.classList.add("hidden");
			modal.setAttribute("aria-hidden", "true");
			var drawerStillOpen = document.documentElement && document.documentElement.hasAttribute("data-jluxe-mobile-drawer");
			document.body.style.overflow = drawerStillOpen ? "hidden" : previousBodyOverflow;
			if (!drawerStillOpen) { delete document.body._jluxeModalPreviousOverflow; }
			if (releaseDialogFocus) { releaseDialogFocus(); releaseDialogFocus = null; }
			if (window.jluxeCloseSuggestedProductsModal === closeSuggestedProductsModal) {
				window.jluxeCloseSuggestedProductsModal = null;
			}
			return true;
		}

		modal.querySelectorAll("[data-jluxe-suggested-close]").forEach(function (el) {
			el.addEventListener("click", closeSuggestedProductsModal);
		});

		var paTotal = modal.querySelector("[data-pa-total]");
		var paConfirm = modal.querySelector("[data-pa-confirm]");
		var paConfirmLabel = paConfirm && paConfirm.querySelector("[data-pa-confirm-label]");
		var paMainAmount = parseFloat(modal.getAttribute("data-pa-main")) || 0;

		function paFormat(amount) {
			/* R64: اعدادِ مبلغِ مودال همیشه فارسی — قبلاً به window.jluxeFaDigits
			تکیه می‌کرد که سراسری تعریف نشده بود و بعدِ اولین بازمحاسبهٔ JS،
			ارقامِ لاتین («795,000») جای ارقامِ فارسیِ سرور می‌نشست. */
			var rounded = Math.max(0, Math.round(amount));
			var withSeparators = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
			return withSeparators.replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".charAt(+d); });
		}

		function paUpdateTotal() {
			var total = paMainAmount;
			var selectedRows = modal.querySelectorAll("[data-pa-service][aria-pressed='true'], [data-pa-product][aria-pressed='true']");
			selectedRows.forEach(function (row) {
				total += parseFloat(row.getAttribute("data-pa-amount")) || 0;
			});
			if (paTotal) { paTotal.textContent = paFormat(total); }
			if (paConfirmLabel && paConfirm) {
				var labelAttribute = selectedRows.length ? "data-pa-confirm-selected" : "data-pa-confirm-empty";
				paConfirmLabel.textContent = paConfirm.getAttribute(labelAttribute) || "ادامه بدون افزودن";
			}
		}

		function clearSuggestedError() {
			var error = modal.querySelector("[data-pa-error]");
			if (error) { error.remove(); }
		}

		function showSuggestedError(message) {
			var error = modal.querySelector("[data-pa-error]");
			if (!error) {
				error = document.createElement("div");
				error.className = "jluxe-pa-error";
				error.setAttribute("data-pa-error", "");
				error.setAttribute("role", "alert");
				var body = modal.querySelector(".jluxe-pa-body");
				if (body) { body.insertBefore(error, body.firstChild); }
			}
			var decoder = new DOMParser().parseFromString(String(message || "خطا در ثبتِ انتخاب‌ها. دوباره تلاش کنید."), "text/html");
			error.textContent = String(decoder.body.textContent || "").trim();
		}

		function showUncertainSuggestedError(message) {
			showSuggestedError(message);
			var error = modal.querySelector('[data-pa-error]');
			if (error) {
				var link = document.createElement('a');
				link.href = (window.JLuxeThemeSettings.cart || {}).cartUrl || '/cart/';
				link.textContent = ' بررسی سبد خرید';
				error.appendChild(link);
			}
		}

		function restorePaConfirm() {
			if (!paConfirm) { return; }
			paConfirm.disabled = false;
			paConfirm.classList.remove("opacity-60", "pointer-events-none");
		}

		function releaseAddedProducts(productIds) {
			if (!productIds.length) { return; }
			modal.querySelectorAll("[data-pa-product][aria-pressed='true']").forEach(function (row) {
				if (productIds.indexOf(row.getAttribute("data-pa-product")) === -1) { return; }
				row.setAttribute("aria-pressed", "false");
				row.classList.remove("is-selected");
			});
			paUpdateTotal();
		}

		modal.querySelectorAll(".jluxe-pa-row, [data-pa-service], [data-pa-product], [data-jluxe-quick-variant]").forEach(function (row) {
			row.addEventListener("click", cancelSuggestedAutoCloseForInteraction);
		});
		modal.querySelectorAll("[data-pa-service], [data-pa-product]").forEach(function (row) {
			row.addEventListener("click", function () {
				if (isCommitting) { return; }
				var pressed = row.getAttribute("aria-pressed") === "true";
				row.setAttribute("aria-pressed", pressed ? "false" : "true");
				row.classList.toggle("is-selected", !pressed);
				clearSuggestedError();
				paUpdateTotal();
			});
		});
		modal.addEventListener("jluxe:pa-refresh", paUpdateTotal);
		paUpdateTotal();

		var cartCfg = window.JLuxeThemeSettings && window.JLuxeThemeSettings.cart;
		var isCommitting = false;
		var busyButtons = [];
		var activeOperation = null;

		function clearSuggestedStatus() {
			var status = modal.querySelector("[data-pa-status]");
			if (status) { status.remove(); }
		}

		function showSuggestedStatus(message) {
			var status = modal.querySelector("[data-pa-status]");
			if (!status) {
				status = document.createElement("p");
				status.className = "jluxe-pa-status";
				status.setAttribute("data-pa-status", "");
				status.setAttribute("role", "status");
				status.setAttribute("aria-live", "polite");
				status.setAttribute("tabindex", "-1");
				var body = modal.querySelector(".jluxe-pa-body");
				if (body) { body.insertBefore(status, body.firstChild); }
			}
			status.textContent = message;
			try { status.focus({ preventScroll: true }); } catch (error) { status.focus(); }
			return status;
		}

		function setModalBusy(busy) {
			modal.setAttribute("aria-busy", busy ? "true" : "false");
			if (busy) {
				busyButtons = [];
				modal.querySelectorAll("button").forEach(function (button) {
					busyButtons.push({ button: button, wasDisabled: button.disabled });
					button.disabled = true;
				});
				return;
			}
			busyButtons.forEach(function (entry) {
				if (entry.button && entry.button.isConnected) { entry.button.disabled = entry.wasDisabled; }
			});
			busyButtons = [];
		}

		function updateSuggestedModalSnapshot(snapshot) {
			var html = snapshot && typeof snapshot.suggested_html === "string" ? snapshot.suggested_html : "";
			if (!html) { return; }
			var wrapper = document.createElement("div");
			wrapper.innerHTML = html;
			var fresh = wrapper.querySelector("[data-jluxe-suggested-modal]");
			if (!fresh) { return; }
			var freshBase = parseFloat(fresh.getAttribute("data-pa-main"));
			if (Number.isFinite(freshBase)) {
				paMainAmount = Math.max(0, freshBase);
				modal.setAttribute("data-pa-main", String(paMainAmount));
			}
			var freshSummary = fresh.querySelector(".jluxe-pa-cartinfo");
			var currentSummary = modal.querySelector(".jluxe-pa-cartinfo");
			if (freshSummary && currentSummary) { currentSummary.textContent = freshSummary.textContent; }
			modal.dispatchEvent(new Event("jluxe:pa-refresh"));
		}

		function publishCartSnapshot(snapshot) {
			if (!snapshot || typeof snapshot !== "object") { return; }
			updateSuggestedModalSnapshot(snapshot);
			window.dispatchEvent(new CustomEvent("jluxe:cart-updated", { detail: snapshot }));
		}

		function disposeSuggestedModal() {
			var isCurrent = document.querySelector("[data-jluxe-suggested-modal]") === modal;
			closeSuggestedProductsModal();
			if (modal.parentNode) { modal.parentNode.removeChild(modal); }
			if (isCurrent) {
				window.jluxeOpenSuggestedProductsModal = null;
				window.jluxeCloseSuggestedProductsModal = null;
				window.jluxeCommitSuggestedSelection = null;
				window.jluxeSyncSuggestedModalCart = null;
				window.jluxeShowSuggestedAddWarning = null;
			}
		}

		function selectedIds(selector, attribute) {
			return Array.prototype.map.call(modal.querySelectorAll(selector), function (row) {
				return row.getAttribute(attribute) || "";
			}).filter(function (value, index, all) {
				return value && all.indexOf(value) === index;
			});
		}

		function postOp(fields) {
			if (!cartCfg || !cartCfg.ajaxUrl || typeof window.jluxeCartPost !== "function") {
				return Promise.reject(new Error("Cart endpoint is unavailable"));
			}
			var body = new FormData();
			body.set("action", "jluxe_cart");
			body.set("nonce", cartCfg.nonce);
			Object.keys(fields).forEach(function (key) { body.set(key, fields[key]); });
			var contextId = modal.getAttribute("data-pa-context");
			if (contextId) { body.set("pa_context_id", contextId); }
			body.set("include_suggested", document.body.classList.contains("single-product") ? "1" : "0");
			return window.jluxeCartPost(cartCfg.ajaxUrl, body, cartCfg);
		}

		function commitSelectedSuggestions(options) {
			options = options || {};
			if (isCommitting) { return Promise.resolve({ success: false, busy: true }); }
			var productIds = selectedIds("[data-pa-product][aria-pressed='true']", "data-pa-product");
			if (productIds.some(function (id) { return uncertainSuggestedAdds.has(String(id)); })) {
				showUncertainSuggestedError('نتیجهٔ افزودن قبلی این پیشنهاد مشخص نیست؛ برای جلوگیری از تکرار، ابتدا سبد را بررسی کنید یا انتخاب نامشخص را بردارید.');
				return Promise.resolve({success:false, uncertain:true});
			}
			var serviceKeys = selectedIds("[data-pa-service][aria-pressed='true']", "data-pa-service");
			var hasModalServices = modal.querySelector("[data-pa-service]") !== null;
			var removeAfterCommit = !!options.removeOnSuccess || modal.getAttribute("data-pa-variation-committed") === "1";
			var removeIfEmpty = !!options.removeWhenEmpty || removeAfterCommit;

			if (!productIds.length && !serviceKeys.length && !hasModalServices) {
				if (removeIfEmpty) { disposeSuggestedModal(); }
				else { closeSuggestedProductsModal(); }
				return Promise.resolve({ success: true, empty: true });
			}

			if (options.openOnStart && modal.classList.contains("hidden") && typeof window.jluxeOpenSuggestedProductsModal === "function") {
				window.jluxeOpenSuggestedProductsModal();
			}
			clearSuggestedError();
			clearSuggestedStatus();
			isCommitting = true;
			setModalBusy(true);
			showSuggestedStatus(options.source === "variation"
				? "تنوع به سبد اضافه شد؛ در حال ثبت انتخاب‌های قبلی…"
				: "در حال افزودن انتخاب‌ها به سبد…");
			if (paConfirmLabel) { paConfirmLabel.textContent = "در حال ثبت انتخاب‌ها…"; }

			var addedProductIds = [];
			var errors = [];
			var lastSnapshot = null;
			var chain = Promise.resolve();
			productIds.forEach(function (productId) {
				chain = chain.then(function () {
					// WooCommerce revalidates every selected offer on the server.
					activeOperation = { type: "add", productId: String(productId) };
					return postOp({ op: "add", product_id: productId, quantity: 1 }).then(function (response) {
						activeOperation = null;
						if (!response || !response.success) {
							var message = response && response.data && response.data.message ? response.data.message : "افزودنِ پیشنهاد انجام نشد.";
							errors.push(message);
							return null;
						}
						addedProductIds.push(String(productId));
						releaseAddedProducts([String(productId)]);
						lastSnapshot = response.data || lastSnapshot;
						publishCartSnapshot(response.data);
						return response.data;
					});
				});
			});
			chain = chain.then(function () {
				// A hidden services section must never overwrite its saved session state.
				if (!hasModalServices) { return null; }
				activeOperation = { type: "services" };
				return postOp({ op: "pa_services", pa_services: serviceKeys.join(",") }).then(function (response) {
					activeOperation = null;
					if (!response || !response.success) {
						var message = response && response.data && response.data.message ? response.data.message : "ثبتِ خدمات انتخاب‌شده انجام نشد.";
						errors.push(message);
						return null;
					}
					lastSnapshot = response.data || lastSnapshot;
					publishCartSnapshot(response.data);
					return response.data;
				});
			});

			function finishFailure(message) {
				releaseAddedProducts(addedProductIds);
				setModalBusy(false);
				isCommitting = false;
				restorePaConfirm();
				clearSuggestedStatus();
				paUpdateTotal();
				showSuggestedError(message);
				return { success: false, addedProductIds: addedProductIds.slice(), snapshot: lastSnapshot };
			}

			return chain.then(function () {
				setModalBusy(false);
				isCommitting = false;
				restorePaConfirm();
				releaseAddedProducts(addedProductIds);
				clearSuggestedStatus();
				paUpdateTotal();
				if (errors.length) { return finishFailure(errors.join(" ")); }
				if (removeAfterCommit) { disposeSuggestedModal(); }
				else { closeSuggestedProductsModal(); }
				return { success: true, addedProductIds: addedProductIds.slice(), snapshot: lastSnapshot };
			}).catch(function () {
				var uncertainty = "ارتباط با سرور برقرار نشد؛ نتیجهٔ یکی از درخواست‌ها تأیید نشد. پیش از تلاشِ دوباره، سبد را بررسی کنید.";
				if (activeOperation && activeOperation.type === "add") {
					uncertainSuggestedAdds.add(String(activeOperation.productId));
					uncertainty = "ارتباط با سرور برقرار نشد؛ وضعیتِ افزودنِ این پیشنهاد مشخص نیست و ممکن است به سبد اضافه شده باشد. پیش از تلاشِ دوباره، سبد را بررسی کنید.";
				} else if (activeOperation && activeOperation.type === "services") {
					uncertainty = "ارتباط با سرور برقرار نشد؛ وضعیتِ ثبتِ خدمات مشخص نیست. پیش از تلاشِ دوباره، سبد را بررسی کنید.";
				}
				var failure = finishFailure(errors.concat([uncertainty]).join(" "));
				showUncertainSuggestedError(errors.concat([uncertainty]).join(" "));
				return failure;
			});
		}

		window.jluxeCommitSuggestedSelection = function (targetModal, options) {
			if (targetModal && targetModal !== modal) { return Promise.resolve({ success: false, stale: true }); }
			return commitSelectedSuggestions(options);
		};
		window.jluxeSyncSuggestedModalCart = function (targetModal, snapshot) {
			if (targetModal && targetModal !== modal) { return; }
			updateSuggestedModalSnapshot(snapshot);
		};
		window.jluxeShowSuggestedAddWarning = function (targetModal, message) {
			if (targetModal && targetModal !== modal) { return; }
			showSuggestedError(message);
		};

		if (paConfirm && cartCfg && cartCfg.ajaxUrl) {
			paConfirm.addEventListener("click", function () { commitSelectedSuggestions(); });
		}
		modal.addEventListener("click", function (event) {
			if (isCommitting) {
				event.preventDefault();
				event.stopImmediatePropagation();
			}
		}, true);
}

	jluxeBindSuggestedModal(document.querySelector("[data-jluxe-suggested-modal]"));

	window.jluxeCaptureSuggestedModalSelections = function (modal) {
		var selections = {};
		if (!modal) { return selections; }
		modal.querySelectorAll("[data-pa-service], [data-pa-product]").forEach(function (row) {
			var productId = row.getAttribute("data-pa-product");
			var key;
			if (productId) {
				key = "product:" + productId;
			} else {
				var serviceTitle = row.querySelector(".jluxe-pa-name");
				key = "service:" + row.getAttribute("data-pa-service") + ":" + (row.getAttribute("data-pa-amount") || "") + ":" + (serviceTitle ? serviceTitle.textContent.trim() : "");
			}
			selections[key] = row.getAttribute("aria-pressed") === "true";
		});
		return selections;
	};

	window.jluxeMountSuggestedModal = function (html, selectionState) {
		var old = document.querySelector("[data-jluxe-suggested-modal]");
		var suppressAutoClose = !!(old && old._jluxeAutoCloseSuppressed === true);
		if (old && typeof old._jluxeClearSuggestedAutoCloseTimer === "function") {
			old._jluxeClearSuggestedAutoCloseTimer();
		}
		if (old && !old.classList.contains("hidden") && typeof window.jluxeCloseSuggestedProductsModal === "function") {
			window.jluxeCloseSuggestedProductsModal();
		}
		if (old && old.parentNode) { old.parentNode.removeChild(old); }
		var wrap = document.createElement("div");
		wrap.innerHTML = html;
		var fresh = wrap.firstElementChild;
		if (!fresh) { return null; }
		if (suppressAutoClose) {
			fresh._jluxeAutoCloseSuppressed = true;
			fresh.setAttribute("data-pa-auto-close", "0");
			var freshCountdown = fresh.querySelector("[data-pa-countdown]");
			if (freshCountdown && freshCountdown.parentNode) { freshCountdown.parentNode.removeChild(freshCountdown); }
		}
		document.body.appendChild(fresh);
		jluxeBindSuggestedModal(fresh);
		if (selectionState && typeof selectionState === "object") {
			fresh.querySelectorAll("[data-pa-service], [data-pa-product]").forEach(function (row) {
				var productId = row.getAttribute("data-pa-product");
				var key;
				if (productId) {
					key = "product:" + productId;
				} else {
					var serviceTitle = row.querySelector(".jluxe-pa-name");
					key = "service:" + row.getAttribute("data-pa-service") + ":" + (row.getAttribute("data-pa-amount") || "") + ":" + (serviceTitle ? serviceTitle.textContent.trim() : "");
				}
				if (!Object.prototype.hasOwnProperty.call(selectionState, key)) { return; }
				var selected = !!selectionState[key];
				row.setAttribute("aria-pressed", selected ? "true" : "false");
				row.classList.toggle("is-selected", selected);
			});
			fresh.dispatchEvent(new Event("jluxe:pa-refresh"));
		}
		return fresh;
	};

	document.addEventListener("keydown", function (event) {
		if (event.key !== "Escape") { return; }
		var current = document.querySelector("[data-jluxe-suggested-modal]");
		if (current && !current.classList.contains("hidden") && typeof window.jluxeCloseSuggestedProductsModal === "function") {
			window.jluxeCloseSuggestedProductsModal();
		}
	});
})();

/* @jluxe-bundle:product:start */
/**
 * افزودن به سبد در فرمِ صفحه‌ی تکیِ محصول (woocommerce/single-product/add-to-cart/{simple,variation-add-to-cart-button}.php)
 * پیش‌فرضِ ووکامرس submit واقعیِ فرم (رفرش کامل صفحه) بود — بعدش همون نوتیسِ
 * رنگیِ قدیمیِ خودِ ووکامرس (wc_print_notices، از هوکِ woocommerce_before_single_product)
 * بالای صفحه ظاهر می‌شد که با توستِ سفارشیِ بالای همین فایل ناهماهنگه (باگ
 * گزارش‌شده — گاهی حتی همزمان با پیامِ موفقیتِ تکراری). اینجا submit رو
 * می‌گیریم و AJAX می‌فرستیم.
 *
 * باگِ واقعیِ بعدی (کاربر دقیقاً همین رو گزارش کرد — با یک سایتِ دیگه‌ای که
 * همین تمِ زرین رو داره، ولی چون کدش عیناً همینه، خودِ jluxe.ir هم موقعِ
 * لانچ می‌گرفتش): این‌جا قبلاً مستقیم به endpoint خامِ ووکامرس
 * (wc-ajax=add_to_cart) می‌زد و برای محصولِ متغیر، product_id رو با
 * variation_id عوض می‌کرد (استدلال: «endpoint خودش تشخیص می‌ده»). آیتم
 * واقعاً درست به سبد اضافه می‌شد (session سمتِ سرور mutate می‌شد) ولی
 * WC_AJAX::add_to_cart بعدش status رو هنوز روی همون ID (که تنوعه، نه
 * والد) چک می‌کرد و {error:true} برمی‌گردوند — یعنی کاربر توستِ خطا
 * («لطفاً گزینه‌های محصول را انتخاب کنید») می‌دید ولی با رفتن به صفحه‌ی
 * دیگه می‌دید واقعاً به سبد اضافه شده. راه‌حل: به‌جایِ endpoint خامِ
 * ووکامرس، از endpoint خودمون (inc/cart-ux.php: jluxe_ajax_cart_add،
 * op=add) استفاده می‌کنیم که product_id (والد) و variation_id رو جدا جدا
 * می‌فرسته و دقیقاً امضای ۴تاییِ استانداردِ WC()->cart->add_to_cart() رو
 * صدا می‌زنه — بدونِ حدس‌زدن.
 */
(function () {
	var form = document.querySelector("form.cart");
	var cartCfg = window.JLuxeThemeSettings && window.JLuxeThemeSettings.cart;
	if (!form || !cartCfg || !cartCfg.ajaxUrl || !window.jQuery) {
		return;
	}
	/*
	 * باگِ واقعیِ دیگه‌ای که همینِ‌جا کشف شد (گزارشِ کاربر: «پاپ‌آپِ
	 * محصولاتِ پیشنهادی فقط برایِ محصولِ ساده میاد، برایِ متغیر نه»):
	 * قبلاً این‌جا form.querySelector('[name="add-to-cart"]') رو یک‌بار،
	 * همین اول (موقعِ لودِ صفحه) می‌خوند و اگه null بود (خیلی معمول برایِ
	 * محصولِ متغیر — دکمه‌ی افزودن اصلاً توی DOM نیست تا وقتی کاربر یک
	 * تنوعِ معتبر انتخاب کنه؛ فقط اگه ووکامرس مقدارِ پیش‌فرضی برایِ
	 * ویژگی‌ها تنظیم کرده باشه از اول توی DOMه) کلِ IIFE (بدونِ اتصالِ هیچ
	 * listenerی) return می‌کرد — یعنی برایِ اکثرِ محصولاتِ متغیر، این
	 * فایل هیچ‌وقت submit رو نمی‌گرفت، حتی بعدِ اینکه کاربر بعداً یک
	 * تنوع انتخاب می‌کرد؛ فرم با submit خامِ خودِ مرورگر (رفرشِ کامل
	 * صفحه) می‌رفت، پس نه AJAX ما نه توست نه پاپ‌آپِ پیشنهادی هیچ‌کدوم
	 * اجرا نمی‌شدن (هرچند خودِ افزودن به سبد از راهِ رفرشِ کامل درست
	 * کار می‌کرد — برای همین کاربر خطایی نمی‌دید، فقط پاپ‌آپ رو نمی‌دید).
	 * الان listener مستقیم رو خودِ form وصل می‌شه (که همیشه توی DOMه)،
	 * و دکمه/product_id هر بار توی خودِ submit (وقتی حتماً یک تنوعِ
	 * معتبر انتخاب شده و دکمه حتماً ساخته شده) دوباره خونده می‌شن.
	 */

	// پیام‌های خطای خودِ ووکامرس (مثلاً «...&mdash; ما مجموعا...») نویسه‌ی
	// HTML خام (نه یک خط‌تیره‌ی واقعی) دارن — چون این متن‌ها برای چاپِ مستقیمِ
	// HTML (wc_print_notices) نوشته شدن. با textContent decode نمی‌شن (باگِ
	// واقعیِ گزارش‌شده: کاربر عیناً «&mdash;» رو روی توست می‌دید)، پس این‌جا
	// یک بار از مرورگر خودش decode گرفته می‌شه.
	function decodeHtmlEntities(text) {
		var el = document.createElement("textarea");
		el.innerHTML = text;
		return el.value;
	}

	function showErrorToast(message) {
		var existing = document.querySelector(".jluxe-toast");
		if (existing) {
			existing.remove();
		}
		var toast = document.createElement("div");
		toast.className = "jluxe-toast jluxe-toast-error";
		toast.innerHTML =
			'<span class="jluxe-toast-icon" aria-hidden="true">' +
			'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/></svg>' +
			"</span>" +
			'<span class="jluxe-toast-msg"></span>';
		toast.querySelector(".jluxe-toast-msg").textContent = decodeHtmlEntities(message);
		document.body.appendChild(toast);
		requestAnimationFrame(function () {
			toast.classList.add("jluxe-toast-visible");
		});
		window.setTimeout(function () {
			toast.classList.remove("jluxe-toast-visible");
			window.setTimeout(function () {
				toast.remove();
			}, 250);
		}, 4500);
	}

	var lastQueuedSuccess = null;
	var queuedFailures = [];
	function flushQueuedSuccess(failureMessage) {
		if (failureMessage) { queuedFailures.push(failureMessage); }
		if (window.jluxeProductAddsPending()) { return; }
		if (!lastQueuedSuccess) { queuedFailures = []; return; }
		failureMessage = queuedFailures.join(' ');
		queuedFailures = [];
		var confirmed = lastQueuedSuccess;
		lastQueuedSuccess = null;
		if (typeof window.jluxeEnsureAddConfirmation === 'function') { window.jluxeEnsureAddConfirmation(confirmed.button); }
		var snapshot = failureMessage ? Object.assign({}, confirmed.snapshot, {queued_add_error: failureMessage}) : confirmed.snapshot;
		try {
			window.jQuery(document.body).trigger("added_to_cart", [null, null, window.jQuery(confirmed.button), snapshot]);
		} catch (error) {
			console.warn('[jluxe] Cart confirmed; feedback listener failed.', error);
			window.dispatchEvent(new CustomEvent('jluxe:cart-updated', {detail:confirmed.snapshot}));
		}
	}

	form.addEventListener("submit", function (event) {
		var button = form.querySelector('[name="add-to-cart"], .single_add_to_cart_button');
		// This custom AJAX protocol owns this submit. Stop delegated WooCommerce
		// submit handlers so a second native/legacy add request cannot race it.
		event.preventDefault();
		event.stopPropagation();
		if (button && (button.disabled || button.classList.contains('disabled') || button.classList.contains('wc-variation-selection-needed'))) { return; }
		var variation = form.querySelector('input[name="variation_id"]');
		if (form.classList.contains('variations_form') && (!variation || !(Number(variation.value) > 0))) {
			showErrorToast('لطفاً گزینه‌های محصول را انتخاب کنید.'); return;
		}

		// آیدیِ والدِ محصول: تا این‌جا (داخلِ submit) حتماً یک تنوعِ معتبر
		// انتخاب شده، پس button (که همین بالا از رویِ خودِ فرم دوباره
		// خونده شد) حتماً وجود داره و button.value همیشه آیدیِ واقعیِ
		// محصولِ والده (چه ساده چه متغیر — قالبِ ووکامرس این‌جوری
		// می‌سازتش). form.dataset.product_id فقط fallback برایِ حالتِ
		// نادرِ نبودِ دکمه‌ست (content-single-product.php: data-product_id
		// رویِ خودِ <form> — نامِ attribute زیرخط داره نه خط‌تیره، پس
		// dataset اسمش رو camelCase نمی‌کنه، دقیقاً product_id می‌مونه).
		// variation_id (اگه محصول متغیره) از فیلدِ جداگونه‌ی خودِ فرم میاد،
		// همون فیلدی که اسکریپتِ سواچِ ووکامرس (wc-add-to-cart-variation)
		// موقعِ انتخابِ یک تنوعِ معتبر مقدارش رو ست می‌کنه.
		var formData = new FormData(form);
		// Keep the native field in the DOM, but never send it to our AJAX protocol.
		formData.delete("add-to-cart");
		formData.set("action", "jluxe_cart");
		formData.set("nonce", cartCfg.nonce);
		formData.set("op", "add");
		formData.set("include_suggested", "0");
		formData.set("product_id", (button && button.value) || form.dataset.product_id || "");

		var operation = window.jluxeBeginProductAdd(form, button, formData);
		if (!operation) { return; }
		var serverConfirmed = false;
		var confirmedSnapshot;
		operation.run(function () { return window.jluxeCartPost(cartCfg.ajaxUrl, formData, cartCfg); })
			.then(function (response) {
				if (!response || typeof response.success !== "boolean") { throw new Error("Ambiguous cart response"); }
				if (!response || !response.success) {
					var message = response && response.data && response.data.message ? response.data.message : "لطفاً گزینه‌های محصول را انتخاب کنید.";
					operation.finish('error', message);
					showErrorToast(message);
					flushQueuedSuccess(message);
					return;
				}
				serverConfirmed = true;
				confirmedSnapshot = response.data;
				operation.finish('success', 'به سبد اضافه شد ✓', response.data);
				lastQueuedSuccess = {button:button, snapshot:response.data};
				if (window.jluxeProductAddsPending()) {
					window.dispatchEvent(new CustomEvent('jluxe:cart-updated', {detail:response.data}));
				} else {
				flushQueuedSuccess();
				}
				/* The shared success handler mounts and opens only the fresh, enabled server suggestions. */
			})
			.catch(function (error) {
				if (serverConfirmed) {
					console.warn('[jluxe] Cart confirmed; feedback listener failed.', error);
					window.dispatchEvent(new CustomEvent('jluxe:cart-updated', {detail:confirmedSnapshot}));
					return;
				}
				operation.finish('uncertain', 'وضعیت ثبت مشخص نیست؛ پیش از تلاش مجدد سبد را بررسی کنید.');
				window.dispatchEvent(new CustomEvent('jluxe:cart-updated', { detail: null }));
				showErrorToast('پاسخ سرور دریافت نشد؛ ممکن است محصول ثبت شده باشد. سبد را بررسی کنید.');
				flushQueuedSuccess('وضعیت آخرین انتخاب مشخص نیست؛ سبد را بررسی کنید.');
			});
	});
})();

/* @jluxe-bundle:product:end */

/**
 * مودالِ انتخاب سریعِ تنوع — کلیک روی [data-jluxe-quick-variant] (دکمه‌ی
 * افزودن سریع/دکمه‌ی پایین کارت برای محصولِ متغیر، woocommerce/
 * content-product.php) به‌جای رفتن به صفحه‌ی محصول، سواچ‌ها + جعبه‌ی
 * خرید همون محصول رو (inc/cart-ux.php: jluxe_ajax_variation_picker) در
 * یک مودال باز می‌کنه. فرمِ داخلِ مودال با submit عادی navigate می‌کنه
 * (single_add_to_cart_button کلاسِ ajax_add_to_cart نداره)، پس submit
 * دستی گرفته و به endpoint امنِ پوسته برای افزودن به سبد
 * (jluxe_cart با op=add) فرستاده می‌شود.
 */
(function () {
	var modalRoot = null;
	var pickerPreviousOverflow = "";
	var lastFocused = null;
	var releaseDialogFocus = null;
	/* باز شدنِ picker از پیشنهاد، مودالِ زیرین را می‌بندد تا بک‌دراپ‌ها
	روی‌هم نیفتند. لغو/خطا شیت را برمی‌گرداند؛ پس از افزودنِ موفق، انتخاب‌های
	ثابت/خدماتِ تیک‌خورده نیز در همان مسیر خرید ثبت می‌شوند. */
	var pickerFromSuggested = false;
	var pickerAdded = false;
	var pickerAddInProgress = false;
	var pickerSuggestedContext = "";
	var pickerProductId = "";
	var pickerTriggerEl = null;
	var pickerUncertaintyMessage = "";
	var pickerGeneration = 0;
	var pickerInterruptedByDrawer = false;
	var variationFormScriptPromise = null;

	function ensureQuickVariationForm() {
		if (window.jQuery && window.jQuery.fn.wc_variation_form) { return Promise.resolve(); }
		if (variationFormScriptPromise) { return variationFormScriptPromise; }
		var settings = window.jluxeWcSettings || {};
		var assets = settings.variationAssets || {};
		if (!window._wpUtilSettings) { window._wpUtilSettings = { ajax: { url: settings.wpUtilAjaxUrl || '/wp-admin/admin-ajax.php' } }; }
		window.wc_add_to_cart_variation_params = settings.variationParams || window.wc_add_to_cart_variation_params || {};
		var sequence = [
			{ handle: "underscore", ready: function () { return !!window._; } },
			{ handle: "wp-util", ready: function () { return !!(window.wp && window.wp.template); } },
			{ handle: "wc-add-to-cart-variation", ready: function () { return !!(window.jQuery && window.jQuery.fn.wc_variation_form); } }
		];
		var loadPromise = sequence.reduce(function (promise, asset) {
			return promise.then(function () {
				if (asset.ready()) { return; }
				var src = assets[asset.handle];
				if (!src) { throw new Error("Missing WooCommerce variation asset: " + asset.handle); }
				return new Promise(function (resolve, reject) {
					var script = document.createElement("script");
					script.src = src;
					script.async = false;
					script.onload = resolve;
					script.onerror = function () { reject(new Error("Unable to load " + asset.handle)); };
					document.head.appendChild(script);
				});
			});
		}, Promise.resolve()).then(function () {
			if (!window.jQuery || !window.jQuery.fn.wc_variation_form) { throw new Error("WooCommerce variation form is unavailable"); }
		});
		variationFormScriptPromise = loadPromise.catch(function (error) {
			// Keep one in-flight loader, but allow the next open to retry after a transient asset failure.
			variationFormScriptPromise = null;
			throw error;
		});
		return variationFormScriptPromise;
	}

	function closeModal() {
		if (pickerAddInProgress) { return; }
		if (!modalRoot) {
			return;
		}
		if (releaseDialogFocus) { releaseDialogFocus(); releaseDialogFocus = null; }
		modalRoot.remove();
		modalRoot = null;
		var drawerStillOpen = document.documentElement && document.documentElement.hasAttribute("data-jluxe-mobile-drawer");
		document.body.style.overflow = drawerStillOpen ? "hidden" : pickerPreviousOverflow;
		if (!drawerStillOpen) { delete document.body._jluxeModalPreviousOverflow; }
		if (!pickerFromSuggested && lastFocused && lastFocused.focus) {
			lastFocused.focus();
		}
		if (pickerFromSuggested && !pickerAdded) {
			var staleSuggested = document.querySelector("[data-jluxe-suggested-modal]");
			if (staleSuggested && typeof window.jluxeOpenSuggestedProductsModal === "function") {
				window.jluxeOpenSuggestedProductsModal();
			}
		}
		// A successful recommendation add keeps the old sheet alive briefly so
		// its checked fixed products/services can be committed as one selection.
		pickerFromSuggested = false;
		pickerAdded = false;
		pickerAddInProgress = false;
		pickerSuggestedContext = "";
		pickerProductId = "";
		pickerTriggerEl = null;
		pickerUncertaintyMessage = "";
	}

	["jluxe:open-cart", "jluxe:open-categories"].forEach(function (eventName) {
		window.addEventListener(eventName, function () {
			// Invalidate delayed picker/recommendation opens on drawer navigation.
			pickerInterruptedByDrawer = true;
			pickerGeneration++;
			// The drawer sits above this picker. If no mutation is underway, remove
			// the picker now so a pending fetch cannot mount into a stale dialog.
			if (modalRoot && !pickerAddInProgress) { closeModal(); }
		});
	});

	function openModal(productId, triggerEl) {
		var cart = window.JLuxeThemeSettings && window.JLuxeThemeSettings.cart;
		if (!cart || !cart.ajaxUrl) {
			return;
		}
		// جلوگیری از باگِ واقعیِ گزارش‌شده («صفحه هی مشکی و تیره‌تر می‌شه»):
		// اگه از قبل یک نمونه از همین مودال باز مونده (مثلاً کاربر دوبار
		// پشتِ‌هم روی [data-jluxe-quick-variant] زده)، اول بسته می‌شه — وگرنه
		// modalRoot قبلی هیچ‌وقت remove نمی‌شد و بک‌دراپِ ۵۰٪-سیاهش زیرِ
		// نمونه‌ی جدید می‌موند، با هر کلیک یک لایه‌ی تیره‌ی دیگه روی هم.
		if (modalRoot) {
			if (pickerAddInProgress) { return; }
			pickerFromSuggested = false;
			pickerAdded = false;
			closeModal();
		}
		pickerFromSuggested = !!(triggerEl && triggerEl.closest && triggerEl.closest("[data-jluxe-suggested-modal]"));
		pickerAdded = false;
		pickerAddInProgress = false;
		pickerSuggestedContext = "";
		pickerProductId = String(productId || "");
		pickerTriggerEl = triggerEl || null;
		pickerUncertaintyMessage = triggerEl && triggerEl.getAttribute("data-jluxe-add-uncertain") === "1"
			? (triggerEl.getAttribute("data-jluxe-add-uncertain-message") || "وضعیتِ افزودنِ قبلی مشخص نیست؛ پیش از تلاشِ دوباره، سبد را بررسی کنید.")
			: "";
		var requestedGeneration = ++pickerGeneration;
		pickerInterruptedByDrawer = false;
		if (pickerFromSuggested) {
			var suggestedSource = triggerEl.closest("[data-jluxe-suggested-modal]");
			pickerSuggestedContext = suggestedSource.getAttribute("data-pa-context") || "";
		}
		// If this picker was opened from the suggested-products sheet, close
		// the sheet first so the two full-screen backdrops never stack. The
		// picker has its own higher overlay layer and focus trap.
		if (typeof window.jluxeCloseSuggestedProductsModal === "function") {
			window.jluxeCloseSuggestedProductsModal();
		}

		lastFocused = triggerEl || document.activeElement;
		modalRoot = document.createElement("div");
		modalRoot.className = "jluxe-variant-modal-backdrop";
		if (pickerFromSuggested) { modalRoot.setAttribute("data-jluxe-from-suggested", "1"); }
		modalRoot.innerHTML =
			'<div class="jluxe-variant-modal" role="dialog" aria-modal="true" aria-label="انتخاب گزینه‌های محصول">' +
			'<button type="button" class="jluxe-variant-modal-close" aria-label="بستن">' +
			'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>' +
			"</button>" +
			'<div class="jluxe-variant-modal-body"><div class="jluxe-variant-modal-loading">در حال بارگذاری...</div></div>' +
			"</div>";
		var modalHeader = document.createElement("div");
		modalHeader.className = "jluxe-variant-modal-head";
		var modalBody = modalRoot.querySelector(".jluxe-variant-modal-body");
		if (modalBody && modalBody.parentNode) { modalBody.parentNode.insertBefore(modalHeader, modalBody); }
		document.body.appendChild(modalRoot);
		releaseDialogFocus = JLuxeStorefrontUtils.activateDialog(modalRoot.querySelector("[role=dialog]"), closeModal);
		pickerPreviousOverflow = document.body.style.overflow;
		if (!document.documentElement.hasAttribute("data-jluxe-mobile-drawer") && typeof document.body._jluxeModalPreviousOverflow !== "string") {
			document.body._jluxeModalPreviousOverflow = pickerPreviousOverflow;
		}
		document.body.style.overflow = "hidden";

		modalRoot.addEventListener("click", function (event) {
			if (event.target === modalRoot || event.target.closest(".jluxe-variant-modal-close")) {
				closeModal();
			}
		});

		var requestedModal = modalRoot;
		var body = new URLSearchParams({ action: "jluxe_variation_picker", nonce: cart.nonce, product_id: String(productId) });
		window.jluxeCartPost(cart.ajaxUrl, body, cart)
			.then(function (response) {
				if (!modalRoot || modalRoot !== requestedModal || requestedGeneration !== pickerGeneration) {
					return;
				}
				if (!response.success) {
					modalRoot.querySelector(".jluxe-variant-modal-body").innerHTML =
						'<p class="jluxe-variant-modal-error">مشکلی پیش آمد، دوباره تلاش کنید.</p>';
					return;
				}
				var data = response.data;
				var modalHead = modalRoot.querySelector(".jluxe-variant-modal-head");
				if (modalHead) {
					while (modalHead.firstChild) { modalHead.removeChild(modalHead.firstChild); }
					var productImage = document.createElement("img");
					productImage.className = "jluxe-variant-modal-img";
					productImage.alt = "";
					productImage.src = String(data.image || "");
					var productTitle = document.createElement("a");
					productTitle.className = "jluxe-variant-modal-title";
					productTitle.href = String(data.url || "#");
					productTitle.textContent = String(data.name || "");
					var productInfo = document.createElement("div");
					productInfo.className = "jluxe-variant-modal-info";
					var livePrice = document.createElement("div");
					livePrice.className = "jluxe-variant-modal-price";
					livePrice.setAttribute("data-jluxe-modal-price", "");
					livePrice.innerHTML = String(data.priceHtml || "");
					productInfo.appendChild(productTitle);
					productInfo.appendChild(livePrice);
					modalHead.appendChild(productImage);
					modalHead.appendChild(productInfo);
				}
				var pickerBody = modalRoot.querySelector(".jluxe-variant-modal-body");
				pickerBody.innerHTML = data.html;
				if (pickerUncertaintyMessage) {
					var uncertaintyNotice = document.createElement("p");
					uncertaintyNotice.className = "jluxe-variant-modal-error";
					uncertaintyNotice.setAttribute("role", "alert");
					uncertaintyNotice.textContent = pickerUncertaintyMessage;
					pickerBody.prepend(uncertaintyNotice);
				}
				/* R65: مودالِ تازه‌تزریق‌شده هم بلافاصله گیتِ «ناموجود = غیرقابل‌انتخاب» می‌گیرد. */
				if (typeof window.jluxeSyncAllVariationForms === "function") { window.jluxeSyncAllVariationForms(); }

				var form = modalRoot.querySelector("form.variations_form");
				if (form) {
					ensureQuickVariationForm().then(function () {
						if (!modalRoot || modalRoot !== requestedModal || !form.isConnected) { return; }
						var $form = window.jQuery(form);
						var modalPrice = modalRoot.querySelector("[data-jluxe-modal-price]");
						$form.on("found_variation.jluxeModalPrice", function (_event, variation) {
							if (modalPrice) { modalPrice.innerHTML = String(variation && variation.price_html || ""); }
						});
						$form.on("reset_data.jluxeModalPrice", function () {
							if (modalPrice) { modalPrice.innerHTML = String(data.priceHtml || ""); }
						});
						$form.wc_variation_form();
						jluxeBindPriceBox(form);
						jluxeBindQtyAvailability(form);
					}).catch(function () {
						if (modalRoot && modalRoot === requestedModal) {
							modalRoot.querySelector(".jluxe-variant-modal-body").innerHTML = '<p class="jluxe-variant-modal-error">امکان بارگذاری فرم تنوع فراهم نشد؛ صفحه را تازه‌سازی کنید.</p>';
						}
					});
				}
			})
			.catch(function () {
				if (modalRoot && modalRoot === requestedModal) {
					modalRoot.querySelector(".jluxe-variant-modal-body").innerHTML =
						'<p class="jluxe-variant-modal-error">مشکلی پیش آمد، دوباره تلاش کنید.</p>';
				}
			});
	}

	document.addEventListener("click", function (event) {
		var trigger = event.target.closest("[data-jluxe-quick-variant]");
		if (!trigger) {
			return;
		}
		event.preventDefault();
		openModal(trigger.getAttribute("data-jluxe-quick-variant"), trigger);
	});

	document.addEventListener("keydown", function (event) {
		if (event.key === "Escape" && modalRoot) {
			closeModal();
		}
	});

	document.addEventListener("submit", function (event) {
		var form = event.target.closest(".jluxe-variant-modal form.variations_form");
		if (!form) {
			return;
		}
		event.preventDefault();
		if (pickerAddInProgress) { return; }

		var addButton = form.querySelector(".single_add_to_cart_button");
		if (addButton && addButton.classList.contains("disabled")) {
			return;
		}

		var cart = window.JLuxeThemeSettings && window.JLuxeThemeSettings.cart;
		if (!cart || !cart.ajaxUrl) {
			return;
		}

		/*
		 * همون باگِ خامِ wc-ajax=add_to_cart که در فرمِ صفحه‌ی تکیِ محصول
		 * پیدا شد این‌جا هم بود — با یک شکلِ حتی بدتر: این فرم (خروجیِ
		 * jluxe_ajax_variation_picker در inc/cart-ux.php، کپیِ ساختارِ
		 * variable.php خودِ ووکامرس) اصلاً input جدایی به نامِ product_id
		 * نداره، فقط data-product_id روی خودِ <form> (که FormData ازش چیزی
		 * نمی‌خونه، چون attribute دیتاسته نه فیلدِ فرم). یعنی $_POST['product_id']
		 * سمتِ سرور اصلاً ست نمی‌شد و WC_AJAX::add_to_cart بی‌سروصدا wp_die(0)
		 * می‌کرد — پاسخِ خام "0" هم چون هیچ‌وقت response.error نداره، کدِ قبلی
		 * این رو موفقیت حساب می‌کرد و مودال رو می‌بست، در حالی که هیچ‌چیزی
		 * واقعاً به سبد اضافه نشده بود. حالا از همون endpoint خودمون
		 * (jluxe_ajax_cart_add) استفاده می‌کنیم که product_id/variation_id
		 * رو جدا جدا و صریح می‌گیره.
		 */
		var formData = new FormData(form);
		// Keep the native field in the DOM, but never send it to our AJAX protocol.
		formData.delete("add-to-cart");
		formData.set("action", "jluxe_cart");
		formData.set("nonce", cart.nonce);
		formData.set("op", "add");
		formData.set("include_suggested", pickerFromSuggested && document.body.classList.contains("single-product") ? "1" : "0");
		formData.set("product_id", form.dataset.product_id || "");
		if (pickerFromSuggested && pickerSuggestedContext) {
			formData.set("pa_context_id", pickerSuggestedContext);
		}

		pickerAddInProgress = true;
		if (addButton) {
			addButton.disabled = true;
			addButton.setAttribute("aria-busy", "true");
			addButton.classList.add("jluxe-loading");
		}
		function restorePickerAdd(keepSubmitGuard) {
			if (!keepSubmitGuard) { pickerAddInProgress = false; }
			if (addButton) {
				addButton.disabled = false;
				addButton.removeAttribute("aria-busy");
				addButton.classList.remove("jluxe-loading");
			}
		}

		function showPickerError(message) {
			var errorEl = modalRoot && modalRoot.querySelector(".jluxe-variant-modal-error");
			if (!errorEl && modalRoot) {
				errorEl = document.createElement("p");
				errorEl.className = "jluxe-variant-modal-error";
				errorEl.setAttribute("role", "alert");
				var formBody = modalRoot.querySelector(".jluxe-variant-modal-body");
				if (formBody) { formBody.prepend(errorEl); }
			}
			if (errorEl) {
				var decoder = document.createElement("textarea");
				decoder.innerHTML = String(message || "افزودن انجام نشد؛ دوباره تلاش کنید.");
				errorEl.textContent = decoder.value;
			}
		}

		window.jluxeCartPost(cart.ajaxUrl, formData, cart)
			.then(function (response) {
				if (!response || !response.success) {
					var message = response && response.data && response.data.message ? response.data.message : "لطفاً یک گزینه انتخاب کنید.";
					restorePickerAdd();
					showPickerError(message);
					return;
				}

				var wasFromSuggested = pickerFromSuggested;
				var suggestedModal = wasFromSuggested ? document.querySelector("[data-jluxe-suggested-modal]") : null;
				var addedProductId = String(form.dataset.product_id || pickerProductId || "");
				var snapshot = response.data || null;
				restorePickerAdd(true);
				// Feedback callbacks must never turn a confirmed mutation into an
				// ambiguous network failure or prevent the picker from completing.
				try {
					if (window.jQuery) {
						window.jQuery(document.body).trigger("added_to_cart", [null, null, window.jQuery(addButton), snapshot]);
					} else if (snapshot) {
						window.dispatchEvent(new CustomEvent("jluxe:cart-updated", { detail: snapshot }));
					}
				} catch (feedbackError) {
					if (snapshot) { window.dispatchEvent(new CustomEvent("jluxe:cart-updated", { detail: snapshot })); }
				}
				if (pickerTriggerEl) {
					pickerTriggerEl.removeAttribute("data-jluxe-add-uncertain");
					pickerTriggerEl.removeAttribute("data-jluxe-add-uncertain-message");
				}
				pickerAdded = true;
				pickerAddInProgress = false;
				closeModal();

				if (wasFromSuggested && suggestedModal && suggestedModal.isConnected) {
					suggestedModal.setAttribute("data-pa-variation-committed", "1");
					suggestedModal.querySelectorAll("[data-jluxe-quick-variant]").forEach(function (row) {
						if (row.getAttribute("data-jluxe-quick-variant") === addedProductId) { row.remove(); }
					});
					if (typeof window.jluxeSyncSuggestedModalCart === "function") {
						window.jluxeSyncSuggestedModalCart(suggestedModal, snapshot);
					}
					if (typeof window.jluxeCommitSuggestedSelection === "function") {
						window.jluxeCommitSuggestedSelection(suggestedModal, {
							source: "variation",
							openOnStart: !pickerInterruptedByDrawer,
							removeOnSuccess: true,
							removeWhenEmpty: true,
						});
					} else if (typeof window.jluxeOpenSuggestedProductsModal === "function") {
						// Fallback keeps selected offers visible rather than discarding them.
						window.jluxeOpenSuggestedProductsModal();
					}
				}
			})
			.catch(function () {
				restorePickerAdd();
				var uncertainty = "ارتباط با سرور برقرار نشد؛ وضعیتِ افزودنِ این تنوع مشخص نیست و ممکن است به سبد اضافه شده باشد. پیش از تلاشِ دوباره، سبد را بررسی کنید.";
				pickerUncertaintyMessage = uncertainty;
				if (pickerTriggerEl) {
					pickerTriggerEl.setAttribute("data-jluxe-add-uncertain", "1");
					pickerTriggerEl.setAttribute("data-jluxe-add-uncertain-message", uncertainty);
				}
				if (pickerFromSuggested) {
					var suggestedModal = document.querySelector("[data-jluxe-suggested-modal]");
					if (suggestedModal && typeof window.jluxeShowSuggestedAddWarning === "function") {
						window.jluxeShowSuggestedAddWarning(suggestedModal, uncertainty);
					}
				}
				showPickerError(uncertainty);
			});
	});
})();

/* @jluxe-bundle:product:start */
/**
 * توضیحاتِ کوتاهِ محصول (content-single-product.php، زیرِ «ویژگی‌های کلیدی»):
 * ۳ خط با CSS کلمپ می‌شه؛ این‌جا فقط اگه واقعاً بیشتر از ۳ خط باشه (scrollHeight
 * بزرگ‌تر از clientHeight) دکمه‌ی «بیشتر» نشون داده می‌شه — طبق درخواستِ کاربر
 * («اگه توضیحات کوتاه زیاد بود... از یه جایی سه‌نقطه بزنه، با کلیکِ بیشتر
 * بقیه رو نشون بده»)، نه همیشه/بی‌ربط به طول واقعیِ متن.
 */
(function () {
	document.querySelectorAll("[data-jluxe-short-desc]").forEach(function (wrap) {
		var text = wrap.querySelector("[data-jluxe-short-desc-text]");
		var toggle = wrap.querySelector("[data-jluxe-short-desc-toggle]");
		if (!text || !toggle) {
			return;
		}
		if (text.scrollHeight - text.clientHeight <= 1) {
			return;
		}
		toggle.classList.remove("hidden");
		toggle.addEventListener("click", function () {
			var expanded = text.classList.toggle("jluxe-clamp-expanded");
			toggle.textContent = expanded ? "کمتر" : "بیشتر";
		});
	});
})();



/**
 * کنترلِ تعدادِ نوارهای چسبانِ موبایل (چیدمانِ پیش‌فرض و classic).
 * نمایشگر و دکمه‌ها فقط proxy هستند؛ تنها input[name=quantity] داخلِ فرمِ
 * واقعیِ cart تغییر می‌کند. برایِ تنوع، min_qty/max_qty و فروشِ تکی از
 * همان payload رویدادِ رسمیِ found_variation ووکامرس خوانده می‌شود.
 */
(function ($) {
	var controls = document.querySelectorAll("[data-jluxe-mobile-qty-control]");
	var form = document.querySelector("form.cart");
	if (!controls.length || !form) {
		return;
	}

	var isVariableForm = form.classList.contains("variations_form");
	var activeVariation = null;
	var writingQuantity = false;
	var epsilon = 0.00000001;
	var faDigitsMap = { "0": "۰", "1": "۱", "2": "۲", "3": "۳", "4": "۴", "5": "۵", "6": "۶", "7": "۷", "8": "۸", "9": "۹" };

	function quantityInput() {
		return form.querySelector(".quantity input.qty") || form.querySelector("input.qty") || form.querySelector('input[name="quantity"]');
	}

	function numberOr(value, fallback) {
		if (value === null || value === undefined || value === "") {
			return fallback;
		}
		var number = Number(value);
		return Number.isFinite(number) ? number : fallback;
	}

	function hasOwn(object, key) {
		return !!object && Object.prototype.hasOwnProperty.call(object, key);
	}

	function isSoldIndividually(variation) {
		return !!variation && (variation.is_sold_individually === true || variation.is_sold_individually === 1 || variation.is_sold_individually === "1" || variation.is_sold_individually === "yes");
	}

	function quantityRules(input) {
		var min = numberOr(input.getAttribute("min"), 0);
		var max = numberOr(input.getAttribute("max"), Infinity);
		if (max <= 0) {
			max = Infinity;
		}
		var step = numberOr(input.getAttribute("step"), 1);
		if (!(step > 0)) {
			step = 1;
		}

		if (activeVariation) {
			if (hasOwn(activeVariation, "min_qty")) {
				min = numberOr(activeVariation.min_qty, min);
			}
			if (hasOwn(activeVariation, "max_qty")) {
				var variationMax = numberOr(activeVariation.max_qty, Infinity);
				max = variationMax > 0 ? variationMax : Infinity;
			}
			if (isSoldIndividually(activeVariation)) {
				min = 1;
				max = 1;
			}
		}

		return {
			min: min,
			max: max,
			step: step,
			fixed: input.readOnly || max <= min + epsilon,
			valid: max + epsilon >= min,
		};
	}

	function variationIsPurchasable() {
		if (!activeVariation) {
			return true;
		}
		return activeVariation.is_purchasable !== false && activeVariation.is_in_stock !== false && activeVariation.variation_is_visible !== false;
	}

	function isReady(input) {
		if (!input || input.disabled) {
			return false;
		}
		if (!isVariableForm) {
			return true;
		}

		var variationIdInput = form.querySelector("input.variation_id");
		var variationId = variationIdInput ? parseInt(variationIdInput.value, 10) : 0;
		if (!(variationId > 0) && !(activeVariation && parseInt(activeVariation.variation_id, 10) > 0)) {
			return false;
		}
		var addButton = form.querySelector(".single_add_to_cart_button");
		if (!addButton || addButton.disabled || addButton.classList.contains("disabled") || addButton.classList.contains("wc-variation-selection-needed")) {
			return false;
		}
		return variationIsPurchasable();
	}

	function decimalPlaces(value) {
		var text = String(Math.abs(value));
		var dot = text.indexOf(".");
		return dot < 0 ? 0 : Math.min(8, text.length - dot - 1);
	}

	function roundQuantity(value, rules) {
		var places = Math.max(decimalPlaces(rules.min), decimalPlaces(rules.step));
		if (Number.isFinite(rules.max)) {
			places = Math.max(places, decimalPlaces(rules.max));
		}
		var scale = Math.pow(10, Math.min(8, places));
		return Math.round((value + Number.EPSILON) * scale) / scale;
	}

	function normalizeQuantity(value, rules) {
		/* max_qty is only an availability ceiling; keep the user's actual
		 * quantity (normally one) unless it falls outside WooCommerce bounds. */
		if (!Number.isFinite(value)) {
			value = rules.min > 0 ? rules.min : 1;
		}
		value = Math.min(rules.max, Math.max(rules.min, value));
		value = roundQuantity(value, rules);
		return Math.min(rules.max, Math.max(rules.min, value));
	}

	function toFaDigits(value) {
		return String(value).replace(/[0-9]/g, function (digit) {
			return faDigitsMap[digit];
		});
	}

	function setSourceQuantity(input, value) {
		var current = numberOr(input.value, NaN);
		if (Number.isFinite(current) && Math.abs(current - value) <= epsilon) {
			return;
		}
		writingQuantity = true;
		try {
			input.value = String(value);
			input.dispatchEvent(new Event("input", { bubbles: true }));
			input.dispatchEvent(new Event("change", { bubbles: true }));
		} finally {
			writingQuantity = false;
		}
	}

	function setControlVisible(control, visible) {
		control.hidden = !visible;
		control.style.display = visible ? "" : "none";
	}

	function refresh(clampValue) {
		var input = quantityInput();
		if (!input || !isReady(input)) {
			for (var hiddenIndex = 0; hiddenIndex < controls.length; hiddenIndex++) {
				setControlVisible(controls[hiddenIndex], false);
			}
			return;
		}

		var rules = quantityRules(input);
		if (!rules.valid) {
			for (var invalidIndex = 0; invalidIndex < controls.length; invalidIndex++) {
				setControlVisible(controls[invalidIndex], false);
			}
			return;
		}

		var value = numberOr(input.value, NaN);
		if (clampValue) {
			value = normalizeQuantity(value, rules);
			setSourceQuantity(input, value);
		} else if (!Number.isFinite(value)) {
			value = rules.min > 0 ? rules.min : 1;
		}

		for (var controlIndex = 0; controlIndex < controls.length; controlIndex++) {
			var control = controls[controlIndex];
			setControlVisible(control, true);
			var output = control.querySelector("[data-jluxe-mobile-qty-value]");
			var decrease = control.querySelector('[data-jluxe-mobile-qty-step="decrease"]');
			var increase = control.querySelector('[data-jluxe-mobile-qty-step="increase"]');
			if (output) {
				output.textContent = toFaDigits(value);
			}
			if (decrease) {
				decrease.disabled = rules.fixed || input.readOnly || value <= rules.min + epsilon;
			}
			if (increase) {
				increase.disabled = rules.fixed || input.readOnly || value >= rules.max - epsilon;
			}
		}
	}

	function findPreselectedVariation() {
		if (!isVariableForm) {
			return null;
		}
		var variationIdInput = form.querySelector("input.variation_id");
		var selectedId = variationIdInput ? parseInt(variationIdInput.value, 10) : 0;
		var raw = form.getAttribute("data-product_variations") || "";
		if (!(selectedId > 0) || !raw || raw === "false") {
			return null;
		}
		try {
			var variations = JSON.parse(raw);
			if (Array.isArray(variations)) {
				for (var variationIndex = 0; variationIndex < variations.length; variationIndex++) {
					if (parseInt(variations[variationIndex].variation_id, 10) === selectedId) {
						return variations[variationIndex];
					}
				}
			}
		} catch (error) {
			return null;
		}
		return null;
	}

	for (var controlIndex = 0; controlIndex < controls.length; controlIndex++) {
		controls[controlIndex].addEventListener("click", function (event) {
			var button = event.target.closest("[data-jluxe-mobile-qty-step]");
			if (!button || !event.currentTarget.contains(button) || button.disabled) {
				return;
			}
			if (typeof jluxeHaptic === "function") { jluxeHaptic(); }
			event.preventDefault();
			var input = quantityInput();
			if (!isReady(input)) {
				refresh(false);
				return;
			}
			var rules = quantityRules(input);
			if (!rules.valid || rules.fixed || input.readOnly) {
				refresh(true);
				return;
			}
			var current = numberOr(input.value, rules.min > 0 ? rules.min : 1);
			var direction = button.getAttribute("data-jluxe-mobile-qty-step") === "increase" ? 1 : -1;
			var next = normalizeQuantity(current + direction * rules.step, rules);
			if (Math.abs(next - current) <= epsilon) {
				refresh(true);
				return;
			}
			setSourceQuantity(input, next);
			refresh(true);
		});
	}

	document.addEventListener("input", function (event) {
		if (!writingQuantity && event.target === quantityInput()) {
			refresh(false);
		}
	});
	document.addEventListener("change", function (event) {
		if (!writingQuantity && event.target === quantityInput()) {
			refresh(true);
		}
	});

	if (isVariableForm) {
		activeVariation = findPreselectedVariation();
		if ($) {
			$(form).on("found_variation.jluxeMobileQty", function (event, variation) {
				activeVariation = variation || null;
				refresh(true);
			});
			$(form).on("reset_data.jluxeMobileQty hide_variation.jluxeMobileQty woocommerce_variation_has_changed.jluxeMobileQty", function () {
				activeVariation = null;
				refresh(false);
				window.setTimeout(function () { refresh(true); }, 0);
			});
		}
		form.addEventListener("change", function (event) {
			if (event.target !== quantityInput() && !event.target.matches(".variation_id")) {
				activeVariation = null;
				refresh(false);
				window.setTimeout(function () { refresh(true); }, 0);
			}
		});
	}

	refresh(true);
	window.setTimeout(function () { refresh(true); }, 0);
})(window.jQuery);

/**
 * نوارِ چسبانِ موبایلِ قیمت+افزودن‌به‌سبدِ صفحه‌ی محصول (الگوی Boom) —
 * woocommerce/content-single-product.php این نوار رو رندر می‌کنه؛ این‌جا
 * فقط رفتارش وصل می‌شه: دکمه‌ی افزودن دکمه‌ی واقعیِ فرم رو کلیک می‌کنه،
 * دکمه‌ی toggle یک رویدادِ jluxe:toggle-mobile-bar می‌فرسته که هم خودِ
 * این نوار (کلاسِ hidden) هم MobileNav (React، state داخلیِ خودش) گوش می‌ده.
 * رویداد حالتِ صریح می‌فرسته، نه toggle؛ خودِ React هم هنگامِ mount و
 * pageshow دوباره state را از DOM می‌خواند تا tap پیش از hydration گم نشود.
 * اگر dock قدیمیِ #bottom-navigation روی صفحه حاضر باشد، هنگامِ نمایشِ
 * نوارِ خرید موقتاً کنار می‌رود و در حالتِ منو با وضعیتِ اصلی‌اش برمی‌گردد.
 */
(function () {
	var priceBar = document.querySelector("[data-jluxe-mobile-price-bar]");
	var toggleBtn = document.querySelector("[data-jluxe-mobile-bar-toggle]");
	if (!priceBar || !toggleBtn) {
		return;
	}
	window.JLuxeStorefrontUtils.protectDockSwitch(toggleBtn, priceBar);
	var addBtn = priceBar.querySelector("[data-jluxe-mobile-bar-add]");
	var yieldedBottomNavigation = [];

	function isPriceBarActive() {
		return priceBar.getAttribute("data-jluxe-mobile-bar-mode") === "purchase";
	}

	var originalPriceBarState = {
		inert: priceBar.hasAttribute("inert"),
		ariaHidden: priceBar.getAttribute("aria-hidden"),
	};

	function setPriceBarActive(active) {
		priceBar.setAttribute("data-jluxe-mobile-bar-mode", active ? "purchase" : "inactive");
		if (active) {
			if (originalPriceBarState.inert) { priceBar.setAttribute("inert", ""); }
			else { priceBar.removeAttribute("inert"); }
			priceBar.inert = originalPriceBarState.inert;
			if (null === originalPriceBarState.ariaHidden) { priceBar.removeAttribute("aria-hidden"); }
			else { priceBar.setAttribute("aria-hidden", originalPriceBarState.ariaHidden); }
		} else {
			priceBar.inert = true;
			priceBar.setAttribute("inert", "");
			priceBar.setAttribute("aria-hidden", "true");
		}
	}

	function bottomNavigationStateIndex(dock) {
		for (var stateIndex = 0; stateIndex < yieldedBottomNavigation.length; stateIndex++) {
			if (yieldedBottomNavigation[stateIndex].dock === dock) { return stateIndex; }
		}
		return -1;
	}

	function setBottomNavigationYielded(yielded) {
		var docks = document.querySelectorAll("#bottom-navigation");
		for (var dockIndex = 0; dockIndex < docks.length; dockIndex++) {
			var dock = docks[dockIndex];
			var dockStateIndex = bottomNavigationStateIndex(dock);
			if (yielded) {
				if (-1 === dockStateIndex) {
					var dockStyle = window.getComputedStyle(dock);
					var mobileViewport = window.innerWidth < 768;
					var available = !dock.hidden && dock.getAttribute("aria-hidden") !== "true" && !dock.hasAttribute("inert") && !!dock.querySelector("a[href], button, [role='link'], [role='button']") && (!mobileViewport || (dockStyle.display !== "none" && dockStyle.visibility !== "hidden"));
					yieldedBottomNavigation.push({
						dock: dock,
						hidden: dock.hidden,
						inert: dock.hasAttribute("inert"),
						ariaHidden: dock.getAttribute("aria-hidden"),
						available: available,
						availabilityAttribute: dock.getAttribute("data-jluxe-mobile-bar-available"),
					});
					dock.setAttribute("data-jluxe-mobile-bar-available", available ? "true" : "false");
				}
			dock.setAttribute("data-jluxe-mobile-bar-yielded", "");
			dock.inert = true;
			dock.setAttribute("inert", "");
			dock.setAttribute("aria-hidden", "true");
				continue;
			}
			if (-1 === dockStateIndex) { continue; }
			var original = yieldedBottomNavigation[dockStateIndex];
			dock.removeAttribute("data-jluxe-mobile-bar-yielded");
			dock.hidden = original.hidden;
			dock.inert = original.inert;
			if (original.inert) { dock.setAttribute("inert", ""); }
			else { dock.removeAttribute("inert"); }
			if (null === original.ariaHidden) { dock.removeAttribute("aria-hidden"); }
			else { dock.setAttribute("aria-hidden", original.ariaHidden); }
			if (null === original.availabilityAttribute) { dock.removeAttribute("data-jluxe-mobile-bar-available"); }
			else { dock.setAttribute("data-jluxe-mobile-bar-available", original.availabilityAttribute); }
			yieldedBottomNavigation.splice(dockStateIndex, 1);
		}
	}

	function hasAvailableBottomNavigation() {
		var docks = document.querySelectorAll("#bottom-navigation");
		for (var dockIndex = 0; dockIndex < docks.length; dockIndex++) {
			var dock = docks[dockIndex];
			var stateIndex = bottomNavigationStateIndex(dock);
			var original = -1 === stateIndex ? null : yieldedBottomNavigation[stateIndex];
			if (original) {
				if (original.available) { return true; }
				continue;
			}
			var dockStyle = window.getComputedStyle(dock);
			var mobileViewport = window.innerWidth < 768;
			if (!dock.hidden && !dock.classList.contains("hidden") && dock.style.display !== "none" && dock.getAttribute("aria-hidden") !== "true" && !dock.hasAttribute("inert") && dock.querySelector("a[href], button, [role='link'], [role='button']") && (!mobileViewport || (dockStyle.display !== "none" && dockStyle.visibility !== "hidden"))) {
				return true;
			}
		}
		return false;
	}

	function dispatchMobileBarMode() {
		var priceBarVisible = isPriceBarActive();
		priceBar.setAttribute("data-jluxe-mobile-bar-ready", "true");
		window.dispatchEvent(new CustomEvent("jluxe:toggle-mobile-bar", {
			detail: {
				mode: priceBarVisible ? "purchase" : "navigation",
				priceBarVisible: priceBarVisible,
				externalNavigationAvailable: hasAvailableBottomNavigation(),
			},
		}));
	}

	function guideToVariationChoice() {
		var variationForm = document.querySelector("form.variations_form.cart");
		if (!variationForm) {
			return;
		}
		var target = variationForm.querySelector("[data-cp3-pills], [data-jluxe-variation-group]") || variationForm.querySelector(".variations") || variationForm;
		var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		var behavior = reducedMotion ? "auto" : "smooth";
		if (typeof target.scrollIntoView === "function") {
			target.scrollIntoView({ behavior: behavior, block: "center" });
		} else if (typeof window.scrollTo === "function" && typeof target.getBoundingClientRect === "function") {
			var targetTop = target.getBoundingClientRect().top + (window.pageYOffset || 0) - 120;
			window.scrollTo({ top: Math.max(0, targetTop), behavior: behavior });
		}
		var choice = variationForm.querySelector("[data-cp3-pills] .cp3-pill:not(:disabled), [data-jluxe-variation-swatches] button:not(:disabled)");
		if (!choice) {
			var selects = variationForm.querySelectorAll(".variations select:not(:disabled)");
			for (var index = 0; index < selects.length; index++) {
				var style = window.getComputedStyle(selects[index]);
				if (!selects[index].hasAttribute("data-cp3-select") && style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0") {
					choice = selects[index];
					break;
				}
			}
		}
		if (choice) {
			window.setTimeout(function () {
				if (!choice.isConnected) {
					return;
				}
				try {
					choice.focus({ preventScroll: true });
				} catch (error) {
					choice.focus();
				}
			}, 350);
		}
	}

	addBtn.addEventListener("click", function () {
		var mode = addBtn.getAttribute("data-jluxe-mobile-bar-mode") || "add";
		var variationForm = document.querySelector("form.variations_form.cart");
		var realBtn = document.querySelector("form.cart .single_add_to_cart_button");
		if (mode === "scroll" || (variationForm && (!realBtn || realBtn.disabled))) {
			guideToVariationChoice();
			return;
		}
		if (realBtn && typeof realBtn.click === "function" && !realBtn.disabled) {
			realBtn.click();
		} else if (variationForm) {
			guideToVariationChoice();
		}
	});

	function updateActiveDockHeight() {
		var activeDock = isPriceBarActive() ? priceBar : null;
		if (!activeDock) {
			var navCandidates = document.querySelectorAll("#bottom-navigation, .jluxe-mobile-nav");
			for (var navIndex = 0; navIndex < navCandidates.length; navIndex++) {
				var candidate = navCandidates[navIndex];
				var style = window.getComputedStyle(candidate);
				if (!candidate.hidden && !candidate.hasAttribute("inert") && style.display !== "none" && style.visibility !== "hidden") {
					activeDock = candidate;
					break;
				}
			}
		}
		var height = activeDock ? (activeDock.offsetHeight || activeDock.getBoundingClientRect().height || 76) : 76;
		var value = Math.ceil(height) + "px";
		if (document.body.style.getPropertyValue("--jluxe-active-dock-height") !== value) {
			document.body.style.setProperty("--jluxe-active-dock-height", value);
		}
	}

	function schedulePositionToggle() {
		updateActiveDockHeight();
	}

	var dockResizeObserver = typeof window.ResizeObserver === "function" ? new window.ResizeObserver(schedulePositionToggle) : null;
	if (dockResizeObserver) {
		dockResizeObserver.observe(priceBar);
		var observedNav = document.querySelectorAll("#bottom-navigation, .jluxe-mobile-nav");
		for (var observedIndex = 0; observedIndex < observedNav.length; observedIndex++) { dockResizeObserver.observe(observedNav[observedIndex]); }
	}

	function syncToggleState() {
		var priceMode = isPriceBarActive();
		toggleBtn.setAttribute("aria-pressed", priceMode ? "true" : "false");
		toggleBtn.setAttribute("aria-label", priceMode ? "نمایش منوی موبایل" : "نمایش نوار خرید");
		var icons = toggleBtn.querySelectorAll("[data-jluxe-mobile-bar-mode-icon]");
		for (var iconIndex = 0; iconIndex < icons.length; iconIndex++) {
			icons[iconIndex].hidden = icons[iconIndex].getAttribute("data-jluxe-mobile-bar-mode-icon") !== (priceMode ? "menu" : "purchase");
		}
		setBottomNavigationYielded(priceMode);
		schedulePositionToggle();
	}

	setPriceBarActive(true);
	syncToggleState();
	dispatchMobileBarMode();

	var lastModeClick = 0;
	toggleBtn.addEventListener("click", function () {
		var now = Date.now();
		if (now - lastModeClick < 80) { return; }
		lastModeClick = now;
		if (typeof jluxeHaptic === "function") { jluxeHaptic(); }
		setPriceBarActive(!isPriceBarActive());
		syncToggleState();
		dispatchMobileBarMode();
	});

	window.addEventListener("resize", schedulePositionToggle, { passive: true });
	window.addEventListener("orientationchange", schedulePositionToggle, { passive: true });
	window.addEventListener("pageshow", schedulePositionToggle, { passive: true });
	if (window.visualViewport) {
		window.visualViewport.addEventListener("resize", schedulePositionToggle, { passive: true });
	}
	if (typeof window.MutationObserver === "function" && document.body) {
		var navObserver = new window.MutationObserver(function (mutations) {
			for (var mutationIndex = 0; mutationIndex < mutations.length; mutationIndex++) {
				var changedNodes = Array.prototype.slice.call(mutations[mutationIndex].addedNodes).concat(Array.prototype.slice.call(mutations[mutationIndex].removedNodes));
				for (var nodeIndex = 0; nodeIndex < changedNodes.length; nodeIndex++) {
					var node = changedNodes[nodeIndex];
					if (1 === node.nodeType && (node.matches("#bottom-navigation, .jluxe-mobile-nav") || node.querySelector("#bottom-navigation, .jluxe-mobile-nav"))) {
						if (dockResizeObserver) { dockResizeObserver.observe(node.matches("#bottom-navigation, .jluxe-mobile-nav") ? node : node.querySelector("#bottom-navigation, .jluxe-mobile-nav")); }
						setBottomNavigationYielded(isPriceBarActive());
						dispatchMobileBarMode();
						schedulePositionToggle();
						return;
					}
				}
			}
		});
		navObserver.observe(document.body, { childList: true, subtree: true });
	}


})();

/**
 * سینکِ قیمتِ نوارِ چسبانِ موبایل (بالا) با تنوعِ واقعاً انتخاب‌شده —
 * دقیقاً همون رویدادهای found_variation/reset_data که jluxeBindPriceBox
 * (بالاتر در همین فایل) هم گوش می‌ده، ولی جدا نگه داشته شده که به منطقِ
 * انیمیشنِ ارتفاعِ آن تابع (که مخصوصِ جعبه‌ی اصلیِ قیمته) وابسته نباشه.
 */
(function ($) {
	if (!$) {
		return;
	}
	var priceSlots = [];
	var stockSlots = document.querySelectorAll("[data-jluxe-mobile-bar-stock], [data-jluxe-sticky-stock-status]");
	var mobilePriceSlot = document.querySelector("[data-jluxe-mobile-bar-price]");
	var stickyPriceSlots = document.querySelectorAll("[data-jluxe-sticky-variation-price]");
	if (mobilePriceSlot) {
		priceSlots.push(mobilePriceSlot);
	}
	for (var slotIndex = 0; slotIndex < stickyPriceSlots.length; slotIndex++) {
		priceSlots.push(stickyPriceSlots[slotIndex]);
	}
	var stickyAddButton = document.querySelector("[data-jluxe-sticky-add]");
	var mobileAddButton = document.querySelector("[data-jluxe-mobile-bar-add]");
	var mobileOutButton = document.querySelector("[data-jluxe-mobile-bar-out]");
	var initialOut = !!(mobileOutButton && !mobileOutButton.hidden);
	if (!priceSlots.length && !stockSlots.length && !stickyAddButton && !mobileAddButton) {
		return;
	}
	var $form = $(".variations_form[data-product_variations]").first();
	if (!$form.length) {
		return;
	}
	var initialHtml = priceSlots.map(function (slot) { return slot.innerHTML; });

	function setVariationButton(button, labelSelector, ready, isSticky) {
		if (!button) {
			return;
		}
		var mode = ready ? "add" : "scroll";
		var label = ready ? "افزودن به سبد" : "انتخاب گزینه‌ها";
		button.setAttribute(isSticky ? "data-jluxe-sticky-mode" : "data-jluxe-mobile-bar-mode", mode);
		button.setAttribute("aria-label", ready ? "افزودن به سبد خرید" : "رفتن به انتخاب تنوع");
		var labelNode = button.querySelector(labelSelector);
		if (labelNode) {
			labelNode.textContent = label;
		}
	}

	function setAddState(ready, unavailable) {
		setVariationButton(stickyAddButton, "[data-jluxe-sticky-label]", ready, true);
		setVariationButton(mobileAddButton, "[data-jluxe-mobile-bar-add-label]", ready, false);
		if (mobileAddButton && typeof unavailable === "boolean") {
			mobileAddButton.hidden = unavailable;
		}
		if (mobileOutButton && typeof unavailable === "boolean") {
			mobileOutButton.hidden = !unavailable;
		}
	}

	function resetPrices() {
		priceSlots.forEach(function (slot, index) {
			var placeholder = slot.getAttribute("data-jluxe-price-placeholder");
			slot.innerHTML = placeholder !== null ? placeholder : initialHtml[index];
		});
	}

	function hasVisibleOutMarker(stockSlot) {
		if (stockSlot.hasAttribute("data-jluxe-mobile-bar-stock")) {
			return !!mobileOutButton && !mobileOutButton.hidden;
		}
		var stickyCta = stockSlot.closest("[data-jluxe-sticky-cta]");
		var stickyOut = stickyCta && stickyCta.querySelector(".jluxe-sticky-cta-out");
		return !!stickyOut && !stickyOut.hidden;
	}

	function setStockStatus(label, state) {
		for (var stockIndex = 0; stockIndex < stockSlots.length; stockIndex++) {
			var stockSlot = stockSlots[stockIndex];
			stockSlot.textContent = label;
			stockSlot.setAttribute("data-jluxe-stock-state", state);
			stockSlot.hidden = state === "out-of-stock" && hasVisibleOutMarker(stockSlot);
		}
	}

	function resetStockStatus() {
		for (var stockIndex = 0; stockIndex < stockSlots.length; stockIndex++) {
			var stockSlot = stockSlots[stockIndex];
			var placeholder = stockSlot.getAttribute("data-jluxe-stock-placeholder");
			var placeholderState = stockSlot.getAttribute("data-jluxe-stock-placeholder-state");
			if (placeholder !== null) {
				stockSlot.textContent = placeholder;
			}
			if (placeholderState !== null) {
				stockSlot.setAttribute("data-jluxe-stock-state", placeholderState);
			}
			stockSlot.hidden = stockSlot.getAttribute("data-jluxe-stock-placeholder-hidden") === "1";
		}
	}

	function updateStockStatus(variation) {
		if (!variation || !(parseInt(variation.variation_id, 10) > 0)) {
			resetStockStatus();
			return;
		}
		if (variation.is_in_stock === false) {
			setStockStatus("ناموجود", "out-of-stock");
		} else if (variation.is_purchasable === false) {
			setStockStatus("در حال حاضر قابل خرید نیست", "unavailable");
		} else if (variation.is_in_stock === true) {
			setStockStatus("", "in-stock");
		} else {
			setStockStatus("وضعیت موجودی مشخص نیست", "unknown");
		}
	}

	function isPurchasableVariation(variation) {
		return !!variation && parseInt(variation.variation_id, 10) > 0 && variation.is_purchasable !== false && variation.is_in_stock !== false;
	}

	$form.on("found_variation", function (event, variation) {
		var purchasable = isPurchasableVariation(variation);
		setAddState(purchasable, !purchasable);
		updateStockStatus(variation);
		if (!purchasable) {
			resetPrices();
			return;
		}
		var priceHtml = typeof variation.price_html === "string" ? variation.price_html : "";
		if (priceHtml) {
			priceSlots.forEach(function (slot) {
				slot.innerHTML = priceHtml;
			});
		}
		setAddState(true, false);
	});
	$form.on("reset_data hide_variation", function () {
		resetPrices();
		resetStockStatus();
		setAddState(false, initialOut);
	});

	var selectedVariationId = parseInt($form.find("input.variation_id").val(), 10);
	if (selectedVariationId > 0) {
		var availableVariations = $form.data("product_variations");
		var selectedVariation = null;
		if (Array.isArray(availableVariations)) {
			for (var variationIndex = 0; variationIndex < availableVariations.length; variationIndex++) {
				if (parseInt(availableVariations[variationIndex].variation_id, 10) === selectedVariationId) {
					selectedVariation = availableVariations[variationIndex];
					break;
				}
			}
		}
		if (selectedVariation) {
			var selectedVariationPurchasable = isPurchasableVariation(selectedVariation);
			setAddState(selectedVariationPurchasable, !selectedVariationPurchasable);
			updateStockStatus(selectedVariation);
		} else {
			setAddState(true, false);
		}
	}
})(window.jQuery);

/**
 * آکاردئونِ سوالاتِ متداولِ محصول (inc/product-faq.php →
 * jluxe_render_product_faq_section) — با کلیک/لمس روی هر سوال، پاسخش با
 * ترانزیشنِ grid-template-rows (0fr → 1fr، همون تکنیکِ رایجِ CSS-only
 * برای انیمیشنِ ارتفاعِ نامعلوم بدون اندازه‌گیریِ JS) باز/بسته می‌شه. هر
 * سوال مستقله (باز بودنِ یکی، بقیه رو نمی‌بنده) — چون این یک لیستِ
 * اطلاعاتیه نه یک ناوبریِ تک‌انتخابی.
 */
(function () {
	document.addEventListener("click", function (event) {
		var trigger = event.target.closest(".jluxe-faq-trigger");
		if (!trigger) {
			return;
		}
		var item = trigger.closest(".jluxe-faq-accordion-item");
		if (!item) {
			return;
		}
		var panel = item.querySelector(".jluxe-faq-panel");
		if (!panel) {
			return;
		}
		var isOpen = trigger.getAttribute("aria-expanded") === "true";
		trigger.setAttribute("aria-expanded", isOpen ? "false" : "true");
		panel.setAttribute("aria-hidden", isOpen ? "true" : "false");
		panel.classList.toggle("grid-rows-[0fr]", isOpen);
		panel.classList.toggle("grid-rows-[1fr]", !isOpen);
		var chevron = trigger.querySelector(".jluxe-faq-chevron");
		if (chevron) {
			chevron.style.transform = isOpen ? "" : "rotate(180deg)";
		}
	});
})();

/* @jluxe-bundle:product:end */
/* @jluxe-bundle:cart-checkout:start */

/** Keep postcode optional in every checkout state without replacing field copy. */
(function () {
	var form = document.querySelector("form.checkout");
	if (!form) return;

	function keepPostcodeOptional(input) {
		if (!input) return;
		input.required = false;
		input.removeAttribute("aria-required");
		var row = input.closest(".form-row");
		if (!row) return;
		row.classList.remove("validate-required", "woocommerce-invalid", "woocommerce-invalid-required-field");
		row.classList.add("validate-optional");
	}

	function updatePostcodeOptionality() {
		keepPostcodeOptional(form.querySelector('input[name="billing_postcode"]'));
		keepPostcodeOptional(form.querySelector('input[name="shipping_postcode"]'));
	}

	document.addEventListener("change", updatePostcodeOptionality, true);
	if (window.jQuery) {
		window.jQuery(document.body).on("updated_checkout", updatePostcodeOptionality);
		window.jQuery(document.body).on("jluxe:shipping-restored", updatePostcodeOptionality);
	}
	updatePostcodeOptionality();
})();

/**
 * R308 — با بازشدن/تغییر اندازه‌ی کیبورد موبایل، فیلد فعالِ checkout را در
 * محدوده‌ی visual viewport نگه می‌دارد؛ فقط فرم checkout هدف است و محاسبه‌ی
 * نرخ/مرحله‌های WooCommerce یا فرم‌های ویرایش نشانی حساب را تغییر نمی‌دهد.
 */
(function () {
	var form = document.querySelector("form.checkout");
	if (!form) {
		return;
	}

	var activeField = null;
	var focusTimers = [];
	var revealTimer = null;

	function isEditableCheckoutField(target) {
		if (!target || target.nodeType !== 1) {
			return false;
		}
		var isInCheckoutForm = form.contains(target);
		if (
			!isInCheckoutForm &&
			target.matches("input.select2-search__field") &&
			target.closest(".select2-container--open")
		) {
			// SelectWoo appends its searchable province/city dropdown to body,
			// outside form.checkout. Its search input still belongs to this
			// checkout if aria-controls points at a results list for a live form field.
			var resultsId = target.getAttribute("aria-controls") || "";
			var resultsMatch = resultsId.match(/^select2-(.+)-results$/);
			var sourceSelect = resultsMatch ? document.getElementById(resultsMatch[1]) : null;
			isInCheckoutForm = !!(sourceSelect && form.contains(sourceSelect));
		}
		if (!isInCheckoutForm) {
			return false;
		}
		var tagName = target.tagName;
		if ("INPUT" === tagName) {
			var type = String(target.type || "text").toLowerCase();
			if (/^(hidden|button|submit|reset|checkbox|radio|file|image|range|color)$/.test(type)) {
				return false;
			}
		} else if ("TEXTAREA" !== tagName && "SELECT" !== tagName && !target.isContentEditable) {
			return false;
		}
		if (target.disabled || target.readOnly || target.closest("[hidden], [aria-hidden='true']")) {
			return false;
		}
		return true;
	}

	function clearFocusTimers() {
		focusTimers.forEach(function (timer) {
			window.clearTimeout(timer);
		});
		focusTimers = [];
		if (null !== revealTimer) {
			window.clearTimeout(revealTimer);
			revealTimer = null;
		}
	}

	function revealActiveField() {
		revealTimer = null;
		if (!isEditableCheckoutField(activeField)) {
			return;
		}

		var rect = activeField.getBoundingClientRect();
		if (!rect || (0 === rect.top && 0 === rect.bottom)) {
			return;
		}
		var viewport = window.visualViewport;
		var viewportTop = viewport ? Math.max(0, Number(viewport.offsetTop) || 0) : 0;
		var viewportHeight = viewport && Number(viewport.height) > 0 ? Number(viewport.height) : Number(window.innerHeight);
		if (!(viewportHeight > 0)) {
			return;
		}
		var visibleBottom = viewportTop + viewportHeight;
		var safeTop = viewportTop + Math.min(72, Math.max(28, viewportHeight * 0.12));
		var safeBottom = visibleBottom - 28;
		var actionBar = document.querySelector(
			".jluxe-checkout-step-actions:not([hidden]), #jluxe-payment-submit .jluxe-checkout-place-order-row:not([hidden])"
		);
		if (actionBar && window.getComputedStyle(actionBar).position === "fixed") {
			var actionRect = actionBar.getBoundingClientRect();
			if (actionRect && actionRect.top < visibleBottom && actionRect.bottom > viewportTop) {
				safeBottom = Math.min(safeBottom, actionRect.top - 16);
			}
		}
		var delta = rect.bottom > safeBottom
			? rect.bottom - safeBottom
			: rect.top < safeTop
				? rect.top - safeTop
				: 0;
		if (delta && "function" === typeof window.scrollBy) {
			window.scrollBy(0, delta);
		}
	}

	function queueReveal() {
		if (null !== revealTimer) {
			window.clearTimeout(revealTimer);
		}
		revealTimer = window.setTimeout(revealActiveField, 32);
	}

	function handleFocusIn(event) {
		if (!isEditableCheckoutField(event.target)) {
			return;
		}
		activeField = event.target;
		clearFocusTimers();
		[0, 120, 280, 520, 850].forEach(function (delay) {
			focusTimers.push(window.setTimeout(queueReveal, delay));
		});
	}

	function handleFocusOut(event) {
		var leavingField = event.target;
		window.setTimeout(function () {
			if (document.activeElement === leavingField || isEditableCheckoutField(document.activeElement)) {
				return;
			}
			activeField = null;
			clearFocusTimers();
		}, 0);
	}

	// Use document delegation because SelectWoo's searchable dropdown lives
	// under body rather than inside form.checkout.
	document.addEventListener("focusin", handleFocusIn, true);
	document.addEventListener("focusout", handleFocusOut, true);
	if (window.visualViewport && "function" === typeof window.visualViewport.addEventListener) {
		window.visualViewport.addEventListener("resize", queueReveal);
		window.visualViewport.addEventListener("scroll", queueReveal);
	} else {
		window.addEventListener("resize", queueReveal);
	}
	if (window.jQuery) {
		window.jQuery(document.body).on("updated_checkout", function () {
			if (isEditableCheckoutField(document.activeElement)) {
				activeField = document.activeElement;
				queueReveal();
			}
		});
	}
})();

/**
 * R289 — ارقامِ فارسی/عربی را پیش از validation به مقدارِ ASCII تبدیل می‌کند.
 * خودِ input همیشه متنش را با رندر بومی مرورگر نشان می‌دهد؛ لایهٔ overlay و
 * شفاف‌کردن نوشتهٔ input حذف شده‌اند تا Address Autofill موبایل هم فوراً
 * قابل دیدن باشد و عددها بیرون/زیر کادر ظاهر نشوند.
 */
(function () {
	var form = document.querySelector("form.checkout");
	if (!form) {
		return;
	}

	var fieldSelector = [
		'form.checkout input[name="billing_postcode"]',
		'form.checkout input[name="shipping_postcode"]',
		'form.checkout input[name="billing_phone"]',
		'form.checkout input[name="shipping_phone"]',
		'form.checkout input[name="billing_landline"]',
	].join(", ");

	function normalizeDigits(value) {
		var helpers = window.JLuxeStorefrontUtils;
		if (helpers && typeof helpers.normalizeDigits === "function") {
			return helpers.normalizeDigits(value);
		}
		return String(value).replace(/[۰-۹٠-٩]/g, function (digit) {
			var code = digit.charCodeAt(0);
			return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
		});
	}

	function removeLegacyDigitDisplay(input) {
		var wrapper = input.closest(".woocommerce-input-wrapper");
		input.removeAttribute("data-jluxe-ascii-digit-input");
		if (!wrapper) {
			return;
		}
		wrapper.classList.remove("jluxe-numeric-input-wrapper");
		wrapper.querySelectorAll(".jluxe-numeric-digit-display").forEach(function (display) {
			display.remove();
		});
	}

	function updateField(input) {
		// Remove stale markup from a cached/previous version before updating the native value.
		removeLegacyDigitDisplay(input);
		var value = input.value;
		var asciiValue = normalizeDigits(value);
		if (asciiValue === value) {
			return;
		}

		var selectionStart = null;
		var selectionEnd = null;
		try {
			selectionStart = input.selectionStart;
			selectionEnd = input.selectionEnd;
		} catch (error) { /* Some browser-managed controls do not expose a selection. */ }
		input.value = asciiValue;
		if (null !== selectionStart && null !== selectionEnd && typeof input.setSelectionRange === "function") {
			try { input.setSelectionRange(selectionStart, selectionEnd); } catch (error) { /* Keep the normalized value even if caret restoration is unsupported. */ }
		}
	}

	function isNumericCheckoutField(target) {
		return !!(target && target.matches && target.matches(fieldSelector));
	}

	function normalizeEvent(event) {
		if (event.isComposing || !isNumericCheckoutField(event.target)) {
			return;
		}
		updateField(event.target);
	}

	function normalizeComposition(event) {
		if (isNumericCheckoutField(event.target)) {
			updateField(event.target);
		}
	}

	function initializeFields(root) {
		if (root && root.matches && root.matches(fieldSelector)) {
			updateField(root);
		}
		if (root && root.querySelectorAll) {
			root.querySelectorAll(fieldSelector).forEach(updateField);
		}
	}

	document.addEventListener("input", normalizeEvent, true);
	document.addEventListener("change", normalizeEvent, true);
	document.addEventListener("compositionend", normalizeComposition, true);
	document.addEventListener("submit", function (event) {
		if (event.target && event.target.matches && event.target.matches("form.checkout")) {
			initializeFields(event.target);
		}
	}, true);
	initializeFields(form);
	if (window.jQuery) {
		window.jQuery(document.body).on("updated_checkout", function () {
			initializeFields(document);
		});
	}
})();

/**
 * One-page checkout: preserve the stable shipping/payment controls across WooCommerce
 * fragments, validate the complete form before submit, and show local update progress.
 */
(function () {
	var form = document.querySelector("form.checkout");
	var orderReview = document.getElementById("order_review");
	// صفحهٔ پرداختِ سفارشِ موجود (order-pay — بازگشت از درگاه/تلاش مجدد):
	// فرمِ پیش‌فرضِ ووکامرس (pay_for_order) هم form.checkout و هم
	// #order_review دارد، ولی مرحله‌بندیِ دوگامیِ چک‌اوتِ جدید این‌جا
	// معنی ندارد؛ اگر اجرا شود، #payment را مخفی و دکمه‌های اشتباهِ
	// «بازگشت به سبد خرید»/«نهایی‌سازی سفارش» تزریق می‌کند.
	if (!form || !orderReview || !window.jQuery || form.id === "pay_for_order") {
		return;
	}

	var checkoutRefreshRequestCount = 0;
	var checkoutRefreshPending = false;
	var paymentFragmentState = null;
	var explicitlyChosenShippingMethod = new Map();
	var dispatchingDefaultShippingChange = false;
	var selectedPaymentMethod = null;
	var customerDetails = document.getElementById("customer_details");
	// آدرسِ واقعیِ سبدِ خرید — از inc/woocommerce.php (wc_get_cart_url())
	// localize شده؛ قبلاً از یک لینکِ داخلِ #payment خونده می‌شد که دیگه
	// (طبقِ همین درخواست) اونجا رندر نمی‌شه.
	var cartCheckoutSettings = (window.JLuxeThemeSettings && window.JLuxeThemeSettings.cartCheckout) || {};
	var checkoutCopy = cartCheckoutSettings.copy || {};
	var hasPaymentAdjustments = cartCheckoutSettings.hasPaymentAdjustments === true;
	var checkoutRoot = document.querySelector("[data-jluxe-checkout-root]");
	var checkoutStepNames = ["cart", "address", "shipping", "payment"];
	var currentCheckoutStep = checkoutRoot && checkoutRoot.getAttribute("data-jluxe-initial-step") === "cart" ? "cart" : "address";
	var checkoutCartMutationPending = false;
	var checkoutCartCurrentMutation = null;
	var checkoutCartDeferredMutations = [];
	var checkoutCartQuantityQueues = new Map();
	var checkoutCartQuantityRequestActive = false;
	var pendingNext = false;
	var pendingNextTimer = null;
	var pendingNextButton = null;

	function getCheckoutCopy(key, fallback) {
		var value = checkoutCopy[key];
		return typeof value === "string" && value.trim() ? value : fallback;
	}

	function clearPendingCheckoutNext() {
		pendingNext = false;
		if (pendingNextTimer !== null) {
			window.clearTimeout(pendingNextTimer);
			pendingNextTimer = null;
		}
		var buttons = document.querySelectorAll("[data-jluxe-step-next-pending]");
		Array.prototype.forEach.call(buttons, function (button) {
			button.removeAttribute("data-jluxe-step-next-pending");
			button.removeAttribute("aria-busy");
			button.classList.remove("is-loading");
		});
		if (pendingNextButton && pendingNextButton.isConnected) {
			pendingNextButton.removeAttribute("data-jluxe-step-next-pending");
			pendingNextButton.removeAttribute("aria-busy");
			pendingNextButton.classList.remove("is-loading");
		}
		pendingNextButton = null;
	}

	function queuePendingCheckoutNext() {
		pendingNext = true;
		var actions = checkoutRoot && checkoutRoot.querySelector('[data-jluxe-step-actions="' + currentCheckoutStep + '"]');
		var button = actions && actions.querySelector("[data-jluxe-step-next]");
		if (button) {
			button.setAttribute("data-jluxe-step-next-pending", "");
			button.setAttribute("aria-busy", "true");
			button.classList.add("is-loading");
			pendingNextButton = button;
		}
		if (pendingNextTimer === null) {
			pendingNextTimer = window.setTimeout(clearPendingCheckoutNext, 6000);
		}
	}

	function tryRunPendingCheckoutNext() {
		if (!pendingNext || checkoutRefreshPending || checkoutCartHasPendingMutation()) return;
		clearPendingCheckoutNext();
		nextCheckoutStep();
	}


	// Prevent a final submit while WooCommerce is recalculating shipping,
	// taxes, coupons, or gateway-specific fees. The native Woo checkout blocks
	// #order_review, but this theme renders #place_order outside that fragment.
	function isOrderReviewUpdateAjax(settings) {
		var url = settings && settings.url ? String(settings.url) : "";
		return /(?:[?&])wc-ajax=update_order_review(?:&|$)/.test(url);
	}

	function setCheckoutRefreshPending(pending) {
		checkoutRefreshPending = !!pending;
		applyStepVisibility();
		if (!checkoutRefreshPending) tryRunPendingCheckoutNext();
	}

	// Shipping rates are rendered in #jluxe-shipping-fragment from PHP; never move
	// the section in response to updated_checkout. Only restore the selected value.

	// #jluxe-shipping-section بازسازی‌شده در #order_review fragment هست؛
	// #payment هم ممکن است با هر AJAX عوض شود، پس هر دو را از DOM تازه می‌خوانیم.
	function selectDefaultShippingMethods() {
		if (!checkoutRoot || currentCheckoutStep !== "shipping") return;
		var section = document.getElementById("jluxe-shipping-section");
		if (!section) return;
		var groups = new Map();
		section.querySelectorAll("input.shipping_method").forEach(function (radio) {
			if (!radio.name) return;
			if (!groups.has(radio.name)) groups.set(radio.name, []);
			groups.get(radio.name).push(radio);
		});
		groups.forEach(function (radios) {
			var validSelection = radios.find(function (radio) { return radio.checked && !radio.disabled; });
			if (validSelection) return;
			var firstAvailable = radios.find(function (radio) { return !radio.disabled; });
			if (!firstAvailable) return;
			firstAvailable.checked = true;
			// This is only a default, not an explicit customer choice. Let WooCommerce
			// recalculate the package totals without adding it to the restore map.
			dispatchingDefaultShippingChange = true;
			firstAvailable.dispatchEvent(new Event("change", { bubbles: true }));
			dispatchingDefaultShippingChange = false;
		});
	}

	function restoreExplicitShippingMethod() {
		var section = document.getElementById("jluxe-shipping-section");
		var radios = section ? section.querySelectorAll("input.shipping_method") : [];
		var availableGroups = new Set();
		Array.prototype.forEach.call(radios, function (radio) { if (!radio.disabled) availableGroups.add(radio.name); });
		explicitlyChosenShippingMethod.forEach(function (value, name) {
			var selected = Array.prototype.find.call(radios, function (radio) {
				return radio.name === name && String(radio.value) === value && !radio.disabled;
			});
			if (selected) selected.checked = true;
			else explicitlyChosenShippingMethod.delete(name); // Never silently select a different rate.
		});
		explicitlyChosenShippingMethod.forEach(function (_value, name) {
			if (!availableGroups.has(name)) explicitlyChosenShippingMethod.delete(name);
		});
		if (currentCheckoutStep === "shipping") selectDefaultShippingMethods();
		window.jQuery(document.body).trigger("jluxe:shipping-restored");
	}

	function bindNoAdjustmentPaymentChanges() {
		if (hasPaymentAdjustments) return;
		var payment = document.getElementById("payment");
		if (!payment) return;
		payment.querySelectorAll("input.payment_method").forEach(function (radio) {
			if (radio.dataset.jluxeNoAdjustmentChange === "1") return;
			radio.dataset.jluxeNoAdjustmentChange = "1";
			radio.addEventListener("change", function (event) {
				if (!radio.checked) return;
				selectedPaymentMethod = String(radio.value || "");
				var marker = document.querySelector('[name="jluxe_payment_method_touched"]');
				if (marker) marker.value = "1";
				payment.querySelectorAll(".payment_box").forEach(function (box) {
					var row = box.closest("li");
					var method = row && row.querySelector("input.payment_method");
					box.style.display = method === radio ? "block" : "none";
				});
				toggleError('[data-jluxe-payment-error]', false);
			});
		});
	}

	function syncPaymentMethodSelection() {
		bindNoAdjustmentPaymentChanges();
		var payment = document.getElementById("payment");
		var radios = payment ? Array.prototype.filter.call(payment.querySelectorAll("input.payment_method"), function (radio) { return !radio.disabled; }) : [];
		var marker = document.querySelector('[name="jluxe_payment_method_touched"]');
		if (!radios.length) {
			if (marker) marker.value = "0";
			selectedPaymentMethod = null;
			return;
		}
		var selected = selectedPaymentMethod
			? Array.prototype.find.call(radios, function (radio) { return String(radio.value) === selectedPaymentMethod; })
			: null;
		if (!selected) selected = radios[0];
		selectedPaymentMethod = String(selected.value || "");
		radios.forEach(function (radio) {
			radio.checked = radio === selected;
			var row = radio.closest("li");
			var box = row && row.querySelector(".payment_box");
			if (box) box.style.display = radio === selected ? "block" : "none";
		});
		if (marker) marker.value = "1";
	}

	function applyStepVisibility() {
		if (checkoutRoot) updateCheckoutStepper();
		var shippingFragment = document.getElementById("jluxe-shipping-fragment");
		var orderTotal = document.querySelector("[data-jluxe-order-total]");
		var payment = document.getElementById("payment");
		var placeOrderButton = document.getElementById("place_order");
		var noPaymentMethods = payment && payment.querySelector("[data-jluxe-no-payment-methods]");
		if (shippingFragment) shippingFragment.classList.toggle("is-updating", checkoutRefreshPending);
		if (orderTotal) orderTotal.classList.toggle("is-updating", checkoutRefreshPending);
		if (placeOrderButton) {
			placeOrderButton.disabled = !!noPaymentMethods || checkoutRefreshPending;
			if (checkoutRefreshPending) placeOrderButton.setAttribute("aria-busy", "true");
			else placeOrderButton.removeAttribute("aria-busy");
		}
		var paymentSubmit = document.getElementById("jluxe-payment-submit");
		if (paymentSubmit) paymentSubmit.hidden = currentCheckoutStep !== "payment";
		var backButton = document.querySelector("#jluxe-payment-submit [data-jluxe-checkout-back]");
		if (backButton) backButton.hidden = currentCheckoutStep !== "payment";
		var paymentError = document.querySelector("[data-jluxe-payment-error]");
		if (checkoutRefreshPending) {
			paymentError = getOrCreatePaymentError();
			setCheckoutUpdateStatus(paymentError);
			paymentError.textContent = getCheckoutCopy("checkout_totals_updating", "در حال به‌روزرسانی مبلغ سفارش؛ لطفاً کمی صبر کنید.");
			paymentError.hidden = false;
			paymentError.setAttribute("data-jluxe-checkout-refresh-pending", "");
		} else if (paymentError && paymentError.hasAttribute("data-jluxe-checkout-refresh-pending")) {
			paymentError.hidden = true;
			paymentError.setAttribute("role", "alert");
			paymentError.className = "mb-2 text-caption text-error";
			paymentError.removeAttribute("data-jluxe-checkout-refresh-pending");
		}
		if (noPaymentMethods) {
			paymentError = getOrCreatePaymentError();
			paymentError.textContent = getCheckoutCopy(
				"checkout_no_payment_methods",
				"در حال حاضر روش پرداختی در دسترس نیست؛ با پشتیبانی فروشگاه تماس بگیرید."
			);
			paymentError.hidden = false;
			paymentError.setAttribute("data-jluxe-unavailable-gateway", "");
		} else if (paymentError && paymentError.hasAttribute("data-jluxe-unavailable-gateway")) {
			paymentError.hidden = true;
			paymentError.removeAttribute("data-jluxe-unavailable-gateway");
		}
	}

	function hasShippingMethodSelected() {
		var shippingSection = document.getElementById("jluxe-shipping-section");
		if (!shippingSection) {
			return true; // سبد نیازی به ارسال نداره (مثلاً کاملاً محصول دانلودی) — چیزی برای انتخاب نیست.
		}
		var radios = shippingSection.querySelectorAll("input.shipping_method");
		if (!radios.length) {
			// This section is rendered only for a shippable cart. No radios here
			// means WooCommerce found no usable rate, not that shipping is optional.
			return false;
		}
		var groups = {};
		for (var i = 0; i < radios.length; i++) {
			var name = radios[i].name;
			if (!(name in groups)) {
				groups[name] = false;
			}
			if (radios[i].checked) {
				groups[name] = true;
			}
		}
		for (var key in groups) {
			if (Object.prototype.hasOwnProperty.call(groups, key) && !groups[key]) {
				return false;
			}
		}
		return true;
	}

	function selectedPostcodeIssue() {
		var shipToDifferent = form.querySelector("#ship-to-different-address-checkbox");
		var prefix = shipToDifferent && shipToDifferent.checked ? "shipping" : "billing";
		var postcode = form.querySelector('input[name="' + prefix + '_postcode"]');
		if (!postcode) return null;
		var value = String(postcode.value || "").replace(/[۰-۹٠-٩]/g, function (digit) {
			return String("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩".indexOf(digit) % 10);
		}).replace(/[\s\-‌]+/g, "");
		if (value === "1111111111") value = "";
		if (!value || /^\d{10}$/.test(value)) return null;
		return { input: postcode, invalid: true };
	}

	function showPostcodeIssue(issue) {
		var addressSelector = form.querySelector("[data-jluxe-address-selector]");
		var selectedAddressInput = addressSelector && addressSelector.querySelector("[data-jluxe-address-option]:checked");
		var selectedAddressCard = selectedAddressInput && selectedAddressInput.closest("[data-jluxe-address-card]");
		if (selectedAddressCard) {
			var status = addressSelector.querySelector("[data-jluxe-address-selection-status]");
			if (status) {
				status.textContent = "کد پستی باید ۱۰ رقم باشد.";
				status.hidden = false;
				status.classList.add("is-error");
				status.scrollIntoView({ behavior: "smooth", block: "center" });
				return;
			}
		}
		var control = issue.input;
		if (!control) return;
		var row = control.closest(".form-row");
		var label = control.closest("label");
		var error = document.createElement("p");
		error.className = "jluxe-checkout-required-error";
		error.setAttribute("role", "alert");
		error.setAttribute("data-jluxe-required-error", "");
		error.textContent = "کد پستی باید ۱۰ رقم باشد.";
		control.setAttribute("aria-invalid", "true");
		control.setAttribute("data-jluxe-required-error-field", "");
		if (row) row.insertAdjacentElement("afterend", error);
		else if (label) label.insertAdjacentElement("afterend", error);
		else control.insertAdjacentElement("afterend", error);
		error.scrollIntoView({ behavior: "smooth", block: "center" });
		if (typeof control.focus === "function") control.focus();
	}

	function toggleError(selector, show) {
		var el = document.querySelector(selector);
		if (el) {
			el.hidden = !show;
		}
		return el;
	}

	function getOrCreatePaymentError() {
		var error = document.querySelector("[data-jluxe-payment-error]");
		if (error) {
			error.setAttribute("role", "alert");
			error.className = "mb-2 text-caption text-error";
			return error;
		}
	error = document.createElement("p");
		error.setAttribute("data-jluxe-payment-error", "");
		error.setAttribute("role", "alert");
		error.className = "mb-2 text-caption text-error";
		error.hidden = true;
		var submitArea = document.getElementById("jluxe-payment-submit");
		var form = document.querySelector("form.checkout");
		(submitArea || form || document.body).insertBefore(error, (submitArea || form || document.body).firstChild);
		return error;
	}

	function setCheckoutUpdateStatus(error) {
		if (!error) return;
		error.setAttribute("role", "status");
		error.className = "mb-2 text-caption text-text-secondary";
	}


	/*
	 * باگِ واقعیِ گزارش‌شده (با تستِ زنده پیدا شد): فیلدهای الزامیِ فرمِ آدرس
	 * رو خالی می‌ذاشتیم و «نهایی‌سازی سفارش» بدونِ هیچ مانعی به مرحله‌ی
	 * پرداخت می‌رفت. علتِ واقعی: چکِ قبلی روی pseudo-class بومیِ مرورگر
	 * (:invalid) بود، ولی خودِ ووکامرس (woocommerce_form_field در
	 * wc-template-functions.php) هیچ‌وقت attribute واقعیِ HTML5
	 * required="required" رو روی input نمی‌ذاره — فقط کلاسِ CSS
	 * validate-required روی <p class="form-row"> و aria-required روی خودِ
	 * input. یعنی هیچ فیلدی هیچ‌وقت واقعاً :invalid نمی‌شد، پس اون چک همیشه
	 * بی‌اثر بود. اصلاح: همون قراردادِ خودِ ووکامرس رو پیاده می‌کنیم —
	 * دقیقاً همون چیزی که assets/frontend/checkout.js خودِ ووکامرس موقعِ
	 * submit واقعی روی .validate-required:visible انجام می‌ده (کلاسِ
	 * woocommerce-invalid/woocommerce-invalid-required-field که CSS
	 * قرمزِ globals.css روش سوار می‌شه) — نه یک اعتبارسنجیِ ابداعیِ جدید.
	 */
	function asciiIranianMobileDigits(value) {
		return String(value || "").replace(/[۰-۹٠-٩]/g, function (digit) {
			return String("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩".indexOf(digit) % 10);
		});
	}
	function normalizeIranianMobile(value) {
		var normalized = asciiIranianMobileDigits(value).replace(/[\s()\-]+/g, "");
		if (/^09[0-9]{9}$/.test(normalized)) return normalized;
		if (/^\+989[0-9]{9}$/.test(normalized)) return "0" + normalized.slice(3);
		return "";
	}
	function isValidIranianMobile(value) { return !!normalizeIranianMobile(value); }
	function mobileInputHasImmediateError(value) {
		var compact = asciiIranianMobileDigits(value).replace(/[\s()\-]+/g, "");
		return /[^0-9+]/.test(compact) || compact.length > 13 || compact.indexOf("+") > 0 || (compact.match(/\+/g) || []).length > 1;
	}

	function updateMobileFieldFeedback(field, validationMode) {
		if (!field || field.name !== "billing_phone") return true;
		var asciiValue = asciiIranianMobileDigits(field.value);
		if (field.value !== asciiValue) field.value = asciiValue;
		var raw = String(asciiValue || "").trim();
		var normalized = normalizeIranianMobile(raw);
		if (normalized) field.value = normalized;
		var invalid = mobileInputHasImmediateError(raw) || (validationMode !== "input" && !!raw && !normalized);
		var row = field.closest(".form-row") || field.parentElement;
		var message = row && row.querySelector("[data-jluxe-mobile-validation]");
		if (!message && row) {
			message = document.createElement("span");
			message.setAttribute("data-jluxe-mobile-validation", "");
			message.className = "jluxe-mobile-validation-message";
			message.setAttribute("role", "alert");
			row.appendChild(message);
		}
		if (message) {
			message.textContent = "تلفن معتبر نیست";
			message.hidden = !invalid;
			// Some checkout integrations leave their own phone error beside ours.
			// Keep a single inline message under this field, including stale copies
			// left behind when checkout fragments are refreshed.
			if (row) {
				row.querySelectorAll("[data-jluxe-mobile-validation], [data-jluxe-phone-error]").forEach(function (duplicate) {
					if (duplicate !== message) duplicate.remove();
				});
			}
		}
		field.setAttribute("aria-invalid", invalid ? "true" : "false");
		return !invalid;
	}
	document.addEventListener("input", function (event) {
		if (event.target && event.target.name === "billing_phone") updateMobileFieldFeedback(event.target, "input");
	}, true);
	document.addEventListener("blur", function (event) {
		if (event.target && event.target.name === "billing_phone") updateMobileFieldFeedback(event.target, "blur");
	}, true);
	document.addEventListener("submit", function (event) {
		if (!event.target || !event.target.matches || !event.target.matches("form.checkout")) return;
		var phoneField = document.getElementById("billing_phone");
		if (phoneField && !updateMobileFieldFeedback(phoneField, "submit")) {
			event.preventDefault();
			phoneField.focus();
		}
	}, true);

	function revealIdentityValidationField(field) {
		var addressSelector = document.querySelector("[data-jluxe-address-selector]");
		if (!addressSelector) return field;
		var selectionStatus = addressSelector.querySelector("[data-jluxe-address-selection-status]");
		var selectedInput = addressSelector.querySelector("[data-jluxe-address-option]:checked");
		var selectedCard = selectedInput && selectedInput.closest("[data-jluxe-address-card]");
		var message = field.getAttribute("data-jluxe-identity-field") === "phone" && String(field.value || "").trim()
			? "تلفن معتبر نیست"
			: "نام، نام خانوادگی و شمارهٔ موبایل گیرنده باید کامل باشد؛ برای اصلاح، فرم نشانی را باز کنید.";
		var editButton = selectedCard && selectedCard.querySelector("[data-jluxe-address-edit]");
		var toggle = addressSelector.querySelector("[data-jluxe-address-toggle]");
		var hasSavedCards = addressSelector.querySelector("[data-jluxe-address-card]");
		if (editButton) editButton.click();
		else if (toggle && hasSavedCards) toggle.click();
		else {
			var firstAddressField = document.querySelector('[data-jluxe-full-name="checkout"]') ||
				document.querySelector("#billing_phone, #billing_state, #billing_city, #billing_address_1");
			if (firstAddressField && !firstAddressField.closest("[hidden]") && typeof firstAddressField.focus === "function") firstAddressField.focus();
		}
		if (selectionStatus) {
			selectionStatus.textContent = message;
			selectionStatus.hidden = false;
			selectionStatus.classList.add("is-error");
			selectionStatus.setAttribute("role", "alert");
		}
		if (!hasSavedCards) {
			if (firstAddressField && !firstAddressField.closest("[hidden]")) return firstAddressField;
			if (selectionStatus) { selectionStatus.tabIndex = -1; return selectionStatus; }
			return addressSelector;
		}
		return field;
	}

	function findFirstInvalidRequiredField() {
		if (!form || !window.jQuery) {
			return null;
		}
		var $ = window.jQuery;
		// The address editor moves billing fields out of #customer_details into
		// this visible inline container for logged-in customers without saved
		// addresses. Validate all visible checkout fields except the closed modal.
		var $nativeFields = $(form).find("input, select, textarea").filter(":visible").filter(function () {
			return !this.closest("[data-jluxe-address-modal]") && this.id !== "billing_state" && this.id !== "billing_city";
		});
		var fullNameField = form.querySelector('[data-jluxe-full-name="checkout"]');
		if (fullNameField && !fullNameField.closest("[data-jluxe-address-modal]") && $(fullNameField).is(":visible")) {
			var fullNameValue = String(fullNameField.value || "").trim();
			if (fullNameValue && fullNameField.getAttribute("data-jluxe-full-name-require-both") !== "0" && !/\s/.test(fullNameValue)) {
				fullNameField.setAttribute("data-jluxe-full-name-invalid", "1");
				fullNameField.setAttribute("aria-invalid", "true");
				return fullNameField;
			}
			fullNameField.removeAttribute("data-jluxe-full-name-invalid");
		}
		var billingPhone = document.getElementById("billing_phone");
		if (billingPhone && String(billingPhone.value || "").trim()) {
			var canonicalPhone = normalizeIranianMobile(billingPhone.value);
			if (canonicalPhone) billingPhone.value = canonicalPhone;
		}
		var $firstNativeInvalid = null;
		$nativeFields.each(function () {
			var field = this;
			if (field.name === "billing_phone" && String(field.value || "").trim() && !isValidIranianMobile(field.value)) {
				updateMobileFieldFeedback(field, "submit");
				field.setAttribute("aria-invalid", "true");
				field.setAttribute("data-jluxe-format-invalid", "phone");
				if (field.closest(".form-row")) field.closest(".form-row").classList.add("woocommerce-invalid");
				if (!$firstNativeInvalid) $firstNativeInvalid = field.closest(".form-row") || field;
				return;
			}
			if (field.name === "billing_phone") field.removeAttribute("data-jluxe-format-invalid");
			if (typeof field.checkValidity !== "function" || false === field.willValidate) {
				return;
			}
			var row = field.closest(".form-row");
			if (!field.checkValidity()) {
				field.setAttribute("aria-invalid", "true");
				if (row) {
					row.classList.add("woocommerce-invalid");
				}
				if (!$firstNativeInvalid) {
					$firstNativeInvalid = row || field;
				}
			} else {
				field.removeAttribute("aria-invalid");
				if (row) {
					row.classList.remove("woocommerce-invalid", "woocommerce-invalid-required-field");
				}
			}
		});
		if ($firstNativeInvalid) {
			return $firstNativeInvalid;
		}
		var $rows = $(form).find(".validate-required:visible").filter(function () {
			return !this.closest("[data-jluxe-address-modal]") && !this.querySelector("#billing_state, #billing_city");
		});
		var $firstInvalid = null;
		$rows.each(function () {
			var $row = $(this);
			var $input = $row.find("input.input-text, select, textarea, input:checkbox");
			if (!$input.length) {
				return;
			}
			var isEmpty = $input.is(":checkbox") ? !$input.is(":checked") : $input.val() === "" || $input.val() === null;
			if (isEmpty) {
				$row.addClass("woocommerce-invalid woocommerce-invalid-required-field");
				if (!$firstInvalid) {
					$firstInvalid = $row;
				}
			} else {
				$row.removeClass("woocommerce-invalid woocommerce-invalid-required-field");
			}
		});
		if ($firstInvalid) {
			return $firstInvalid[0];
		}
		// فیلدهای هویت (نام/نام خانوادگی/تلفن) در بخش «آدرس تحویل» هستند و
		// form-row نیستند؛ اگر خالی باشند، ثبت سفارش در فیلد مخفی ووکامرس
		// می‌خورد. پس این‌جا هم بررسی می‌شوند.
		var addressSelector = form.querySelector("[data-jluxe-address-selector]");
		var hasSavedAddressCard = !!(addressSelector && addressSelector.querySelector("[data-jluxe-address-card]"));
		if (hasSavedAddressCard) {
			var identityFields = addressSelector.querySelectorAll("[data-jluxe-identity-field]");
			for (var i = 0; i < identityFields.length; i++) {
				var field = identityFields[i];
				if (
					field.getAttribute("data-jluxe-identity-required") === "1" &&
					String(field.value || "").trim() === ""
				) {
					field.setAttribute("aria-invalid", "true");
					field.classList.add("jluxe-identity-invalid");
					return revealIdentityValidationField(field);
				}
				if (field.getAttribute("data-jluxe-identity-field") === "phone" && String(field.value || "").trim() && !isValidIranianMobile(field.value)) {
					field.setAttribute("aria-invalid", "true");
					field.setAttribute("data-jluxe-format-invalid", "phone");
					field.classList.add("jluxe-identity-invalid");
					return revealIdentityValidationField(field);
				}
				if (field.getAttribute("data-jluxe-identity-field") === "phone" && String(field.value || "").trim()) {
					var canonicalIdentityPhone = normalizeIranianMobile(field.value);
					if (canonicalIdentityPhone) {
						field.value = canonicalIdentityPhone;
						var billingPhoneTarget = document.getElementById("billing_phone");
						if (billingPhoneTarget) billingPhoneTarget.value = canonicalIdentityPhone;
					}
				}
				field.removeAttribute("aria-invalid");
				field.removeAttribute("data-jluxe-format-invalid");
				field.classList.remove("jluxe-identity-invalid");
			}
		}
		// استان/شهر (billing_state/billing_city) در آکاردئونِ آدرس‌اند و ممکن
		// است مخفی باشند؛ اگر خالی باشند، ثبت سفارش می‌خورد. پس صراحتاً
		// بررسی می‌شوند تا کاربر قبل از مرحلهٔ پرداخت بفهمد.
		var stateField = document.getElementById("billing_state");
		var cityField = document.getElementById("billing_city");
		function locationValidationTarget(field) {
			var row = field && field.closest(".form-row");
			if (row) row.classList.add("woocommerce-invalid", "woocommerce-invalid-required-field");
			if (field) field.setAttribute("aria-invalid", "true");
			var addressSelector = document.querySelector("[data-jluxe-address-selector]");
			if (!addressSelector) return field.closest(".form-row") || field;
			var selectedInput = addressSelector.querySelector("[data-jluxe-address-option]:checked");
			var selectedCard = selectedInput && selectedInput.closest("[data-jluxe-address-card]");
			if (!selectedCard && addressSelector.querySelector("[data-jluxe-address-card]")) {
				var selectionStatus = addressSelector.querySelector("[data-jluxe-address-selection-status]");
				if (selectionStatus) {
					selectionStatus.textContent = "برای ادامه، یک نشانی ذخیره‌شده را انتخاب کنید یا آدرس جدید وارد کنید.";
					selectionStatus.hidden = false;
					selectionStatus.classList.add("is-error");
				}
				if (typeof addressSelector.scrollIntoView === "function") addressSelector.scrollIntoView({ behavior: "smooth", block: "center" });
				return selectionStatus || addressSelector;
			}
			if (selectedCard) {
				var selectionStatus = addressSelector.querySelector("[data-jluxe-address-selection-status]");
				if (selectionStatus) {
					var hasSelectedProvince = !!(stateField && String(stateField.value || "").trim());
					selectionStatus.textContent = field.id === "billing_state" || !hasSelectedProvince
						? "ابتدا استان را انتخاب کنید."
						: "کادر «شهر» خالی است؛ برای تکمیل نشانی، دکمهٔ ویرایش همان کارت را بزنید و شهر را انتخاب کنید.";
					selectionStatus.hidden = false;
					selectionStatus.classList.add("is-error");
					return selectionStatus;
				}
			}
			var modal = addressSelector.querySelector("[data-jluxe-address-modal]");
			var toggle = addressSelector.querySelector("[data-jluxe-address-toggle]");
			var hasSavedCards = addressSelector.querySelector("[data-jluxe-address-card]");
			if (modal && modal.hidden && toggle && hasSavedCards) {
				var modalStatus = addressSelector.querySelector("[data-jluxe-address-status]");
				toggle.click();
				if (modalStatus) {
					modalStatus.textContent = "لطفاً نشانی تحویل (استان و شهر) را وارد و ذخیره کنید.";
					modalStatus.hidden = false;
					modalStatus.classList.add("is-error");
				}
				return field.closest(".form-row") || field;
			}
			if (!hasSavedCards) {
				// Missing location must point at its own visible row, never the full-name field.
				return field.closest(".form-row") || field;
			}
			return field.closest(".form-row") || field;
		}
		if (stateField && String(stateField.value || "").trim() === "") {
			return locationValidationTarget(stateField);
		}
		if (cityField && String(cityField.value || "").trim() === "") {
			return locationValidationTarget(cityField);
		}
		return null;
	}

	function clearCheckoutFieldErrors() {
		if (!form || typeof form.querySelectorAll !== "function") return;
		form.querySelectorAll("[data-jluxe-required-error]").forEach(function (message) {
			message.remove();
		});
		form.querySelectorAll("[data-jluxe-required-error-field]").forEach(function (field) {
			field.removeAttribute("data-jluxe-required-error-field");
			field.removeAttribute("aria-invalid");
		});
		form.querySelectorAll("[data-jluxe-full-name-invalid]").forEach(function (field) {
			field.removeAttribute("data-jluxe-full-name-invalid");
			field.removeAttribute("aria-invalid");
		});
		form.querySelectorAll("[data-jluxe-format-invalid]").forEach(function (field) {
			field.removeAttribute("data-jluxe-format-invalid");
		});
		form.querySelectorAll('[aria-invalid="true"]').forEach(function (field) { field.removeAttribute("aria-invalid"); });
		form.querySelectorAll(".woocommerce-invalid, .woocommerce-invalid-required-field").forEach(function (row) {
			row.classList.remove("woocommerce-invalid", "woocommerce-invalid-required-field");
		});
		form.querySelectorAll("[data-jluxe-mobile-validation]").forEach(function (message) {
			message.hidden = true;
		});
		form.querySelectorAll(".jluxe-identity-invalid").forEach(function (field) {
			field.classList.remove("jluxe-identity-invalid");
		});
		form.querySelectorAll("[data-jluxe-address-status].is-error, [data-jluxe-address-selection-status].is-error").forEach(function (status) {
			status.hidden = true;
			status.textContent = "";
			status.classList.remove("is-error");
			status.removeAttribute("aria-label");
		});
	}

	function normalizeCheckoutPostcode(value) {
		return String(value || "").replace(/[۰-۹٠-٩]/g, function (digit) {
			return String("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩".indexOf(digit) % 10);
		}).replace(/[\s\-‌]+/g, "").trim();
	}

	function checkoutFieldHasValidEditedValue(field) {
		var value = String(field.value || "").trim();
		if (field.id === "jluxe_billing_full_name" || field.getAttribute("data-jluxe-full-name") === "checkout") {
			var words = value.split(/[\s\u200c]+/).filter(function (word) { return /[\p{L}\p{M}]/u.test(word); });
			return words.length >= 2;
		}
		if (field.name === "billing_phone" || field.id === "billing_phone") return isValidIranianMobile(value);
		if (field.id === "billing_postcode" || field.id === "shipping_postcode") {
			var postcode = normalizeCheckoutPostcode(value);
			return postcode === "" || /^\d{10}$/.test(postcode);
		}
		return value !== "";
	}

	function clearEditedCheckoutFieldError(field) {
		if (!field || !field.matches || !field.matches("input,select,textarea")) return;
		var fieldRow = field.closest(".form-row");
		var hasRowError = fieldRow && fieldRow.classList.contains("woocommerce-invalid");
		if (!field.matches('[data-jluxe-required-error-field], [data-jluxe-full-name-invalid], [data-jluxe-format-invalid], [aria-invalid="true"]') && !hasRowError) return;
		if (!checkoutFieldHasValidEditedValue(field)) return;
		var containers = [fieldRow, field.closest(".jluxe-checkout-addresses__field")].filter(Boolean);
		var errors = new Set();
		containers.forEach(function (container) {
			container.querySelectorAll("[data-jluxe-required-error]").forEach(function (message) { errors.add(message); });
			if (container.nextElementSibling && container.nextElementSibling.matches("[data-jluxe-required-error]")) errors.add(container.nextElementSibling);
		});
		if (field.nextElementSibling && field.nextElementSibling.matches("[data-jluxe-required-error], [data-jluxe-postcode-error]")) errors.add(field.nextElementSibling);

		errors.forEach(function (message) { message.remove(); });
		field.removeAttribute("aria-invalid");
		field.removeAttribute("data-jluxe-required-error-field");
		field.removeAttribute("data-jluxe-full-name-invalid");
		field.removeAttribute("data-jluxe-format-invalid");
		field.classList.remove("jluxe-identity-invalid");
		if (fieldRow) fieldRow.classList.remove("woocommerce-invalid", "woocommerce-invalid-required-field");
		if (field.id === "billing_state" && String(field.value || "").trim() && window.jluxeLocationPicker && typeof window.jluxeLocationPicker.clearCityNeedsState === "function") {
			window.jluxeLocationPicker.clearCityNeedsState();
		}
		if (window.jluxeLocationPicker && typeof window.jluxeLocationPicker.refresh === "function") window.jluxeLocationPicker.refresh();
	}

	if (form) {
		["input", "change"].forEach(function (eventName) {
			form.addEventListener(eventName, function (event) {
				clearEditedCheckoutFieldError(event.target);
			});
		});
	}

	function showCheckoutFieldError(target) {
		if (!target) return;
		var field = target.matches && target.matches("input, select, textarea")
			? target
			: target.querySelector && target.querySelector("input, select, textarea");
		if (!field) return;
		var row = field.closest(".form-row");
		if (field.getAttribute("data-jluxe-full-name-invalid") === "1") {
			var fullNameError = document.createElement("div");
			fullNameError.className = "jluxe-checkout-required-error";
			fullNameError.setAttribute("role", "alert");
			fullNameError.setAttribute("data-jluxe-required-error", "");
			fullNameError.textContent = "لطفاً نام و نام خانوادگی کامل را وارد کنید.";
			var fullNameRow = field.closest(".form-row") || field.closest(".jluxe-checkout-addresses__field") || field.parentElement;
			if (fullNameRow) fullNameRow.appendChild(fullNameError);
			return;
		}
		if (field.name === "billing_phone" && field.getAttribute("data-jluxe-format-invalid") === "phone") {
			updateMobileFieldFeedback(field, "submit");
			return;
		}
		var identityWrap = field.closest(".jluxe-checkout-addresses__field");
		var container = row || identityWrap || target;
		var label = container.querySelector && container.querySelector("label");
		var labelText = label ? label.textContent.replace(/[＊*]/g, "").trim() : "";
		var error = document.createElement("div");
		error.className = "jluxe-checkout-required-error";
		error.setAttribute("role", "alert");
		error.setAttribute("data-jluxe-required-error", "");
		if (field.getAttribute("data-jluxe-format-invalid") === "phone") {
			error.textContent = "تلفن معتبر نیست";
		} else {
			error.textContent = labelText
				? "کادر «" + labelText + "» خالی است؛ لطفاً آن را تکمیل کنید."
				: "یک کادر الزامی خالی است؛ لطفاً آن را تکمیل کنید.";
		}
		field.setAttribute("aria-invalid", "true");
		field.setAttribute("data-jluxe-required-error-field", "");
		if (row) {
			row.insertAdjacentElement("afterend", error);
		} else {
			container.appendChild(error);
		}
	}


	function updateCheckoutStepper() {
		if (!checkoutRoot) return;
		checkoutRoot.setAttribute("data-jluxe-current-step", currentCheckoutStep);
		checkoutRoot.querySelectorAll("[data-jluxe-step-panel]").forEach(function (panel) {
			panel.hidden = panel.getAttribute("data-jluxe-step-panel") !== currentCheckoutStep;
		});
		checkoutRoot.querySelectorAll("[data-jluxe-step-actions]").forEach(function (actions) {
			actions.hidden = actions.getAttribute("data-jluxe-step-actions") !== currentCheckoutStep;
		});
		var backBtn = document.querySelector("#jluxe-payment-submit [data-jluxe-checkout-back]");
		if (backBtn) { backBtn.hidden = currentCheckoutStep !== "payment"; }
		var mobileTotal = checkoutRoot.querySelector("[data-jluxe-mobile-step-total]");
		var activeActions = checkoutRoot.querySelector('[data-jluxe-step-actions="' + currentCheckoutStep + '"]');
		if (mobileTotal && currentCheckoutStep !== "payment" && activeActions) {
			activeActions.insertBefore(mobileTotal, activeActions.firstChild);
			mobileTotal.hidden = false;
		} else if (mobileTotal) mobileTotal.hidden = true;
		var activeIndex = checkoutStepNames.indexOf(currentCheckoutStep);
		document.querySelectorAll(".jluxe-checkout-stepper [data-jluxe-step]").forEach(function (step) {
			var id = step.getAttribute("data-jluxe-step");
			var index = checkoutStepNames.indexOf(id);
			var done = index >= 0 && index < activeIndex;
			var active = id === currentCheckoutStep;
			step.dataset.jluxeStepState = done ? "done" : (active ? "active" : "pending");
			if (active) step.setAttribute("aria-current", "step"); else step.removeAttribute("aria-current");
			var button = step.querySelector("[data-jluxe-step-back]");
			if (button) {
				button.disabled = !done;
				button.setAttribute("aria-disabled", done ? "false" : "true");
				button.innerHTML = done ? '<span aria-hidden="true">✓</span>' : '<span>' + String(index + 1).replace(/[0-9]/g, function (d) { return String.fromCharCode(0x06f0 + Number(d)); }) + '</span>';
				button.classList.toggle("is-done", done);
				button.classList.toggle("is-active", active);
			}
		});
		updateCheckoutStepSummaries();
		updateStepMobileTotal();
	}

	function updateCheckoutStepSummaries() {
		var state = document.getElementById("billing_state");
		var city = document.getElementById("billing_city");
		var address = document.getElementById("billing_address_1");
		var parts = [];
		var selectedAddress = document.querySelector("[data-jluxe-address-option]:checked");
		var selectedCardLine = selectedAddress && selectedAddress.closest("[data-jluxe-address-card]") && selectedAddress.closest("[data-jluxe-address-card]").querySelector(".jluxe-checkout-addresses__card-line");
		if (selectedCardLine && selectedCardLine.textContent.trim()) parts.push(selectedCardLine.textContent.trim());
		else {
			[state, city, address].forEach(function (field) {
				if (!field) return;
				if (field.tagName === "SELECT" && String(field.value || "").trim() === "") return;
				var value = field.tagName === "SELECT" ? (field.options[field.selectedIndex] && field.options[field.selectedIndex].text) : field.value;
				value = String(value || "").trim();
				if (value && value !== "—") parts.push(value);
			});
		}
		var addressText = parts.join("، ") || "نشانی تحویل";
		document.querySelectorAll("[data-jluxe-address-summary-text]").forEach(function (node) { node.textContent = addressText; });
		var shipping = document.querySelector("#jluxe-shipping-section input.shipping_method:checked");
		var shippingCard = shipping && (shipping.closest(".jluxe-shipping-card") || shipping.parentElement);
		var shippingLabel = shippingCard && (shippingCard.matches(".jluxe-shipping-card__label") ? shippingCard : shippingCard.querySelector(".jluxe-shipping-card__label"));
		var shippingTitle = shipping && shipping.getAttribute("data-jluxe-shipping-title");
		var directShippingLabelText = shippingLabel
			? Array.prototype.filter.call(shippingLabel.childNodes, function (child) { return child.nodeType === 3; }).map(function (child) { return child.textContent; }).join(" ").replace(/\s+/g, " ").trim()
			: "";
		var shippingText = !shipping
			? "روش ارسال انتخاب نشده"
			: shippingTitle !== null
				? shippingTitle.replace(/\s+/g, " ").trim()
				: directShippingLabelText;
		document.querySelectorAll("[data-jluxe-shipping-summary-text]").forEach(function (node) { node.textContent = shippingText; });

	}

	function updateStepMobileTotal() {
		var source = document.querySelector("[data-jluxe-order-total-value]");
		var target = document.querySelector("[data-jluxe-step-total]");
		if (source && target) target.innerHTML = source.innerHTML;
	}

	function setCheckoutStep(step, pushHistory, focusHeading) {
		if (!checkoutRoot || checkoutStepNames.indexOf(step) < 0) return;
		currentCheckoutStep = step;
		if (step === "shipping") selectDefaultShippingMethods();
		updateCheckoutStepper();
		if (pushHistory && window.history && window.history.pushState) {
			var url = new URL(window.location.href);
			url.searchParams.set("step", step);
			window.history.pushState({ jluxeCheckoutStep: step }, "", url.toString());
		}
		if (focusHeading !== false) {
			var heading = checkoutRoot.querySelector('[data-jluxe-step-panel="' + step + '"] .jluxe-checkout-step-title');
			if (heading) {
				window.scrollTo({ top: Math.max(0, (document.querySelector(".jluxe-checkout-stepper") || heading).getBoundingClientRect().top + window.scrollY - 12), behavior: "smooth" });
				heading.focus({ preventScroll: true });
			}
		}
	}

	function navigateBackToCheckoutStep(step) {
		var targetIndex = checkoutStepNames.indexOf(step);
		if (targetIndex < 0) return;
		clearPendingCheckoutNext();
		setCheckoutStep(step, true);
	}

	function focusInvalidCheckoutField(target) {
		if (!target) return;
		showCheckoutFieldError(target);
		var control = target.matches && target.matches("input,select,textarea") ? target : target.querySelector && target.querySelector("input,select,textarea");
		var locationTrigger = target.querySelector && target.querySelector('[data-jluxe-location-trigger]');
		if (control && (control.id === "billing_state" || control.id === "billing_city")) {
			locationTrigger = document.querySelector('[data-jluxe-location-trigger="' + (control.id === "billing_state" ? "state" : "city") + '"]') || locationTrigger;
		}
		if (target.scrollIntoView) target.scrollIntoView({ behavior: "smooth", block: "center" });
		if (locationTrigger && window.jluxeLocationPicker && typeof window.jluxeLocationPicker.refresh === "function") window.jluxeLocationPicker.refresh();
		var focusTarget = locationTrigger || control;
		if (focusTarget && typeof focusTarget.focus === "function") focusTarget.focus();
	}

	function validateCheckoutAddressStep() {
		clearCheckoutFieldErrors();
		var invalid = findFirstInvalidRequiredField();
		if (invalid) { focusInvalidCheckoutField(invalid); return false; }
		var postcodeIssue = selectedPostcodeIssue();
		if (postcodeIssue) { showPostcodeIssue(postcodeIssue); return false; }
		return true;
	}


	function showCheckoutShippingError() {
		var section = document.getElementById("jluxe-shipping-section");
		if (!section) return null;
		var error = section.querySelector("[data-jluxe-shipping-error]");
		if (!error) {
			error = document.createElement("p");
			error.setAttribute("data-jluxe-shipping-error", "");
			error.setAttribute("role", "alert");
			error.className = "jluxe-checkout-shipping-error";
			section.insertBefore(error, section.firstChild);
		}
		var available = !!section.querySelector("input.shipping_method:not(:disabled)");
		error.textContent = available
			? getCheckoutCopy("checkout_shipping_error", "روش ارسال را انتخاب کنید.")
			: getCheckoutCopy("checkout_no_shipping_options", "برای این نشانی روش ارسالی در دسترس نیست؛ نشانی را بررسی کنید یا با پشتیبانی فروشگاه تماس بگیرید.");
		error.hidden = false;
		error.setAttribute("role", "alert");
		section.classList.add("is-shipping-invalid");
		error.scrollIntoView({ behavior: "smooth", block: "center" });
		return error;
	}

	function validateCheckoutShippingStep() {
		var section = document.getElementById("jluxe-shipping-section");
		if (!hasShippingMethodSelected()) {
			showCheckoutShippingError();
			var radio = section && section.querySelector("input.shipping_method:not(:disabled)");
			if (radio) radio.focus();
			return false;
		}
		return true;
	}

	function nextCheckoutStep() {
		if (checkoutRefreshPending || checkoutCartHasPendingMutation()) {
			queuePendingCheckoutNext();
			return;
		}
		if (currentCheckoutStep === "cart") {
			var items = document.querySelectorAll("[data-jluxe-step-cart-item]");
			if (!items.length) {
				var emptyMessage = document.querySelector("[data-jluxe-checkout-cart-empty]");
				if (emptyMessage) { emptyMessage.setAttribute("role", "alert"); emptyMessage.scrollIntoView({ behavior: "smooth", block: "center" }); }
				return;
			}
			setCheckoutStep("address", true);
		} else if (currentCheckoutStep === "address") {
			if (validateCheckoutAddressStep()) setCheckoutStep("shipping", true);
		} else if (currentCheckoutStep === "shipping") {
			if (validateCheckoutShippingStep()) setCheckoutStep("payment", true);
		}
	}

	function checkoutCartPersianDigits(value) {
		var digits = { "0": "۰", "1": "۱", "2": "۲", "3": "۳", "4": "۴", "5": "۵", "6": "۶", "7": "۷", "8": "۸", "9": "۹" };
		return String(value).replace(/[0-9]/g, function (digit) { return digits[digit]; });
	}

	function hasPendingCheckoutCartQuantities() {
		if (checkoutCartQuantityRequestActive) return true;
		var pending = false;
		checkoutCartQuantityQueues.forEach(function (state) {
			if (state.timer || state.ready || state.inFlight || state.desired !== state.confirmedQty) pending = true;
		});
		return pending;
	}

	function checkoutCartHasPendingMutation() {
		return checkoutCartMutationPending || checkoutCartDeferredMutations.length > 0 || hasPendingCheckoutCartQuantities();
	}

	function checkoutCartStageStatus() {
		return checkoutRoot && checkoutRoot.querySelector('[data-jluxe-step-panel="cart"] [data-jluxe-step-cart-status]');
	}

	function findCheckoutCartRow(key) {
		if (!checkoutRoot) return null;
		var rows = checkoutRoot.querySelectorAll("[data-jluxe-step-cart-item]");
		for (var i = 0; i < rows.length; i++) {
			if (rows[i].getAttribute("data-jluxe-cart-item-key") === String(key)) return rows[i];
		}
		return null;
	}

	function updateCheckoutCartQuantityUi(key, quantity, maxQty) {
		var row = findCheckoutCartRow(key);
		if (!row) return;
		var value = row.querySelector("[data-jluxe-step-qty-value]");
		var buttons = row.querySelectorAll("[data-jluxe-step-qty]");
		if (value) value.textContent = checkoutCartPersianDigits(quantity);
		Array.prototype.forEach.call(buttons, function (button) {
			button.setAttribute("data-jluxe-cart-qty", String(quantity));
			if (button.getAttribute("data-jluxe-step-qty") === "plus") {
				var currentMax = parseInt(button.getAttribute("data-jluxe-cart-max-qty"), 10);
				if (Number.isFinite(currentMax)) maxQty = currentMax;
				button.disabled = maxQty > 0 && quantity >= maxQty;
			}
		});
	}

	function reapplyCheckoutCartQuantityOptimism() {
		checkoutCartQuantityQueues.forEach(function (state, key) {
			if (state.timer || state.ready || state.inFlight || state.desired !== state.confirmedQty) {
				updateCheckoutCartQuantityUi(key, state.desired, state.maxQty);
			}
		});
	}

	function applyCheckoutCartMutationResponse(payload) {
		if (!payload || !payload.success || !payload.data) throw new Error(payload && payload.data && payload.data.message || "تغییر سبد انجام نشد.");
		var data = payload.data;
		if (data.checkoutCartEmptyHtml) {
			document.querySelectorAll(".jluxe-checkout-stepper").forEach(function (node) { node.remove(); });
			checkoutRoot.innerHTML = data.checkoutCartEmptyHtml;
			checkoutRoot.querySelectorAll("[data-jluxe-checkout-stepper]").forEach(function (node) { node.remove(); });
			var empty = checkoutRoot.querySelector("[data-jluxe-cart-page-content]");
			if (!empty) checkoutRoot.insertAdjacentHTML("afterbegin", data.checkoutCartEmptyHtml);
			checkoutRoot.querySelector("[data-jluxe-cart-page-content]")?.scrollIntoView({ behavior: "smooth", block: "start" });
			return data;
		} else if (data.checkoutCartHtml) {
			var currentStage = checkoutRoot.querySelector('[data-jluxe-step-panel="cart"] [data-jluxe-checkout-cart-stage]');
			if (currentStage) currentStage.outerHTML = data.checkoutCartHtml;
		}
		if (window.jQuery) window.jQuery(document.body).trigger("update_checkout");
		return data;
	}

	function cleanupCheckoutCartQuantityState(key, state) {
		if (state && !state.timer && !state.ready && !state.inFlight && state.desired === state.confirmedQty) {
			var row = findCheckoutCartRow(key);
			if (row) { row.removeAttribute("aria-busy"); row.removeAttribute("data-jluxe-cart-pending"); }
			checkoutCartQuantityQueues.delete(String(key));
		}
	}

	function flushCheckoutCartQuantityQueue() {
		if (checkoutCartQuantityRequestActive || checkoutCartMutationPending) return;
		var selectedKey = null;
		var selectedState = null;
		checkoutCartQuantityQueues.forEach(function (state, key) {
			if (!selectedState && !state.timer && state.ready && !state.inFlight) {
				if (state.desired === state.confirmedQty) cleanupCheckoutCartQuantityState(key, state);
				else { selectedKey = key; selectedState = state; }
			}
		});
		if (!selectedState) return;
		var settings = window.JLuxeThemeSettings && window.JLuxeThemeSettings.cart;
		if (!settings || !settings.ajaxUrl || typeof window.jluxeCartPost !== "function") return;
		var key = String(selectedKey);
		var state = selectedState;
		var sentQty = state.desired;
		var operation = sentQty <= 0 ? "remove" : "update_qty";
		state.ready = false;
		state.inFlight = true;
		state.sentQty = sentQty;
		checkoutCartQuantityRequestActive = true;
		var status = checkoutCartStageStatus();
		if (status) { status.hidden = true; status.textContent = ""; }
		var panel = checkoutRoot && checkoutRoot.querySelector('[data-jluxe-step-panel="cart"]');
		if (panel) panel.setAttribute("aria-busy", "true");
		var body = new URLSearchParams({ action: "jluxe_cart", nonce: settings.nonce || "", op: operation, checkout_step: "1" });
		body.set("key", key);
		if ("update_qty" === operation) body.set("qty", String(sentQty));
		var request;
		try { request = window.jluxeCartPost(settings.ajaxUrl, body, settings); }
		catch (error) { request = Promise.reject(error); }
		Promise.resolve(request).then(function (payload) {
			var data = applyCheckoutCartMutationResponse(payload);
			var serverItem = Array.isArray(data.items) ? data.items.find(function (item) { return item && String(item.key) === key; }) : null;
			var confirmedQty = serverItem ? Math.max(0, parseInt(serverItem.qty, 10) || 0) : (data.checkoutCartEmptyHtml ? 0 : sentQty);
			var newerIntent = state.desired !== sentQty;
			state.confirmedQty = confirmedQty;
			if (!newerIntent) state.desired = confirmedQty;
			if (status && status.isConnected) { status.hidden = true; status.textContent = ""; }
		}).catch(function (error) {
			if (state.timer) { window.clearTimeout(state.timer); state.timer = null; }
			state.ready = false;
			state.desired = state.confirmedQty;
			updateCheckoutCartQuantityUi(key, state.confirmedQty, state.maxQty);
			var message = error && error.message ? error.message : "ارتباط برقرار نشد؛ دوباره تلاش کنید.";
			if (status && status.isConnected) {
				status.textContent = /موجودی|تعداد|قابل خرید/.test(message) ? message : "تغییر تعداد انجام نشد: " + message;
				status.hidden = false;
				status.setAttribute("role", "alert");
			}
		}).finally(function () {
			state.inFlight = false;
			checkoutCartQuantityRequestActive = false;
			if (panel && panel.isConnected) panel.removeAttribute("aria-busy");
			reapplyCheckoutCartQuantityOptimism();
			cleanupCheckoutCartQuantityState(key, state);
			flushCheckoutCartQuantityQueue();
			drainCheckoutCartDeferredMutations();
			tryRunPendingCheckoutNext();
		});
	}

	function queueCheckoutCartQuantity(key, quantity, maxQty) {
		key = String(key || "");
		if (!key || checkoutCartMutationPending) return;
		var row = findCheckoutCartRow(key);
		if (!row) return;
		var state = checkoutCartQuantityQueues.get(key);
		var initialButton = row.querySelector("[data-jluxe-step-qty]");
		var confirmed = initialButton ? parseInt(initialButton.getAttribute("data-jluxe-cart-qty"), 10) : NaN;
		if (!state) {
			state = { confirmedQty: Number.isFinite(confirmed) ? confirmed : quantity, desired: Number.isFinite(confirmed) ? confirmed : quantity, maxQty: maxQty || 0, timer: null, ready: false, inFlight: false };
			checkoutCartQuantityQueues.set(key, state);
		}
		if (state.timer) window.clearTimeout(state.timer);
		state.desired = Math.max(0, parseInt(quantity, 10) || 0);
		state.maxQty = maxQty;
		if (state.maxQty > 0) state.desired = Math.min(state.desired, state.maxQty);
		state.ready = false;
		row.setAttribute("aria-busy", "true");
		row.setAttribute("data-jluxe-cart-pending", "");
		updateCheckoutCartQuantityUi(key, state.desired, state.maxQty);
		var status = checkoutCartStageStatus();
		if (status) { status.hidden = true; status.textContent = ""; }
		state.timer = window.setTimeout(function () {
			state.timer = null;
			state.ready = true;
			flushCheckoutCartQuantityQueue();
		}, 150);
	}

	function cancelCheckoutCartQuantityForRemoval(key) {
		key = String(key || "");
		var state = checkoutCartQuantityQueues.get(key);
		if (!state) return;
		if (state.timer) {
			window.clearTimeout(state.timer);
			state.timer = null;
		}
		if (state.inFlight) {
			state.ready = false;
			state.desired = state.sentQty;
			return;
		}
		checkoutCartQuantityQueues.delete(key);
		var row = findCheckoutCartRow(key);
		if (row) { row.removeAttribute("aria-busy"); row.removeAttribute("data-jluxe-cart-pending"); }
	}

	function queueCheckoutCartRemoval(key) {
		key = String(key || "");
		if (!key) return;
		if (checkoutCartCurrentMutation && checkoutCartCurrentMutation.op === "remove" && checkoutCartCurrentMutation.key === key) return;
		if (checkoutCartDeferredMutations.some(function (mutation) { return mutation.op === "remove" && mutation.key === key; })) return;
		checkoutCartDeferredMutations.push({ op: "remove", key: key });
	}

	function expediteCheckoutCartQuantityQueues() {
		checkoutCartQuantityQueues.forEach(function (state) {
			if (state.timer) {
				window.clearTimeout(state.timer);
				state.timer = null;
				state.ready = true;
			}
		});
		flushCheckoutCartQuantityQueue();
	}

	function drainCheckoutCartDeferredMutations() {
		if (checkoutCartMutationPending || checkoutCartQuantityRequestActive || hasPendingCheckoutCartQuantities()) return;
		var next = checkoutCartDeferredMutations.shift();
		if (next) checkoutCartMutation(next.op, next.key, next.qty, next.coupon);
	}

	function checkoutCartMutation(op, key, qty, coupon) {
		if (checkoutCartMutationPending) {
			if (op === "remove") queueCheckoutCartRemoval(key);
			return;
		}
		if (hasPendingCheckoutCartQuantities()) {
			if (op !== "remove") return;
			queueCheckoutCartRemoval(key);
			expediteCheckoutCartQuantityQueues();
			drainCheckoutCartDeferredMutations();
			return;
		}
		var settings = window.JLuxeThemeSettings && window.JLuxeThemeSettings.cart;
		if (!settings || !settings.ajaxUrl || typeof window.jluxeCartPost !== "function") return;
		checkoutCartMutationPending = true;
		checkoutCartCurrentMutation = { op: op, key: String(key || "") };
		var panel = checkoutRoot && checkoutRoot.querySelector('[data-jluxe-step-panel="cart"]');
		var status = checkoutCartStageStatus();
		if (status) { status.hidden = true; status.textContent = ""; }
		var body = new URLSearchParams({ action: "jluxe_cart", nonce: settings.nonce || "", op: op, checkout_step: "1" });
		if (key) body.set("key", key);
		if (typeof qty === "number") body.set("qty", String(qty));
		if (coupon) body.set("coupon_code", coupon);
		panel && panel.setAttribute("aria-busy", "true");
		window.jluxeCartPost(settings.ajaxUrl, body, settings).then(applyCheckoutCartMutationResponse).catch(function (error) {
			if (status && status.isConnected) { status.textContent = error && error.message ? error.message : "ارتباط برقرار نشد؛ دوباره تلاش کنید."; status.hidden = false; }
		}).finally(function () {
			checkoutCartMutationPending = false;
			checkoutCartCurrentMutation = null;
			if (panel && panel.isConnected) panel.removeAttribute("aria-busy");
			flushCheckoutCartQuantityQueue();
			drainCheckoutCartDeferredMutations();
			tryRunPendingCheckoutNext();
		});
	}
	if (checkoutRoot) {
		checkoutRoot.querySelectorAll('[data-jluxe-step-panel="cart"]').forEach(function (panel) {
			var status = document.createElement("p");
			status.hidden = true;
			status.setAttribute("role", "alert");
			status.setAttribute("data-jluxe-step-cart-status", "");
			panel.appendChild(status);
		});
		if (window.history && window.history.replaceState) {
			var initialUrl = new URL(window.location.href);
			initialUrl.searchParams.set("step", currentCheckoutStep);
			window.history.replaceState({ jluxeCheckoutStep: currentCheckoutStep }, "", initialUrl.toString());
		}
		setCheckoutStep(currentCheckoutStep, false, false);
		document.addEventListener("click", function (event) {
			var next = event.target.closest("[data-jluxe-step-next]");
			if (next) { event.preventDefault(); nextCheckoutStep(); return; }
			var back = event.target.closest("[data-jluxe-step-back-to]");
			if (back) { event.preventDefault(); navigateBackToCheckoutStep(back.getAttribute("data-jluxe-step-back-to")); return; }
			var stepBack = event.target.closest("[data-jluxe-step-back]");
			if (stepBack && !stepBack.disabled) { event.preventDefault(); navigateBackToCheckoutStep(stepBack.getAttribute("data-jluxe-step-back")); return; }
			var go = event.target.closest("[data-jluxe-step-go]");
			if (go) { event.preventDefault(); navigateBackToCheckoutStep(go.getAttribute("data-jluxe-step-go")); return; }
			var qtyButton = event.target.closest("[data-jluxe-step-qty]");
			if (qtyButton) {
				event.preventDefault();
				if (qtyButton.disabled || checkoutCartMutationPending) return;
				var qty = parseInt(qtyButton.getAttribute("data-jluxe-cart-qty"), 10);
				if (!Number.isFinite(qty)) qty = 1;
				var direction = qtyButton.getAttribute("data-jluxe-step-qty");
				var key = qtyButton.getAttribute("data-jluxe-cart-item-key");
				var maxQty = parseInt(qtyButton.closest("[data-jluxe-step-cart-item]")?.querySelector('[data-jluxe-step-qty="plus"]')?.getAttribute("data-jluxe-cart-max-qty") || "0", 10) || 0;
				if (direction === "plus" && maxQty > 0 && qty >= maxQty) return;
				if (typeof jluxeHaptic === "function") jluxeHaptic();
				var nextQty = direction === "plus" ? qty + 1 : Math.max(0, qty - 1);
				if (maxQty > 0) nextQty = Math.min(nextQty, maxQty);
				queueCheckoutCartQuantity(key, nextQty, maxQty);
				return;
			}
			var remove = event.target.closest("[data-jluxe-cart-remove]");
			if (remove) {
				event.preventDefault();
				var removeKey = String(remove.getAttribute("data-jluxe-cart-item-key") || "");
				cancelCheckoutCartQuantityForRemoval(removeKey);
				checkoutCartMutation("remove", removeKey);
				return;
			}
			var apply = event.target.closest("[data-jluxe-step-apply-coupon]");
			if (apply) { event.preventDefault(); var couponInput = checkoutRoot.querySelector("[data-jluxe-step-coupon]"); if (couponInput && couponInput.value.trim()) checkoutCartMutation("apply_coupon", "", undefined, couponInput.value.trim()); return; }
			var removeCoupon = event.target.closest("[data-jluxe-step-remove-coupon]");
			if (removeCoupon) { event.preventDefault(); checkoutCartMutation("remove_coupon", "", undefined, removeCoupon.getAttribute("data-jluxe-step-remove-coupon")); }
		});
		checkoutRoot.addEventListener("input", function (event) {
			if (event.target.matches("#billing_postcode, #shipping_postcode, #ship-to-different-address-checkbox, #billing_state, #billing_city, #billing_address_1, #jluxe_billing_full_name")) updateCheckoutStepSummaries();
		});
		checkoutRoot.addEventListener("change", function (event) {
			if (event.target.matches("#billing_postcode, #shipping_postcode, #ship-to-different-address-checkbox, #billing_state, #billing_city, #billing_address_1, #jluxe_billing_full_name, #jluxe-shipping-section input.shipping_method")) updateCheckoutStepSummaries();
		});
		checkoutRoot.addEventListener("keydown", function (event) {
			if (event.key !== "Enter") return;
			if (event.target.matches("[data-jluxe-step-coupon]")) {
				event.preventDefault();
				var applyCoupon = checkoutRoot.querySelector("[data-jluxe-step-apply-coupon]");
				if (applyCoupon) applyCoupon.click();
				return;
			}
			if (currentCheckoutStep === "payment" || event.target.matches("textarea, select, button, [contenteditable='true']")) return;
			event.preventDefault();
			nextCheckoutStep();
		});
		window.addEventListener("popstate", function (event) {
			var urlStep = new URL(window.location.href).searchParams.get("step");
			var nextStep = event.state && event.state.jluxeCheckoutStep ? event.state.jluxeCheckoutStep : urlStep;
			if (checkoutStepNames.indexOf(nextStep) >= 0) setCheckoutStep(nextStep, false);
		});
		if (window.jQuery) window.jQuery(document.body).on("updated_checkout jluxe:shipping-restored", updateCheckoutStepSummaries);
	}


	// با تغییر روش ارسال/پرداخت، فقط خطای قبلی پاک می‌شود؛ تغییر درگاه به‌تنهایی
	// مبلغ سفارش را عوض نمی‌کند و نباید باعث refresh یا حالتِ در حال بارگذاری شود.
	document.addEventListener("change", function (event) {
		if (event.target && event.target.id === "terms" && event.target.checked) {
			document.querySelectorAll("[data-jluxe-terms-error]").forEach(function (error) { error.remove(); });
			event.target.removeAttribute("aria-invalid");
		}
		if (!dispatchingDefaultShippingChange && checkoutRoot && currentCheckoutStep === "shipping" && event.target && event.target.matches && event.target.matches("#jluxe-shipping-section input.shipping_method") && event.target.checked && !event.target.disabled) {
			explicitlyChosenShippingMethod.set(event.target.name, String(event.target.value || ""));
		}
		if (event.target && event.target.matches && event.target.matches("#payment input.payment_method")) {
			selectedPaymentMethod = String(event.target.value || "");
			var gatewayChoice = document.querySelector("[name=\"jluxe_payment_method_touched\"]");
			if (gatewayChoice) gatewayChoice.value = "1";
		}
		if (event.target && event.target.classList && event.target.classList.contains("shipping_method")) {
			var shippingSection = document.getElementById("jluxe-shipping-section");
			if (shippingSection) shippingSection.classList.remove("is-shipping-invalid");
			toggleError('[data-jluxe-shipping-error]', false);
		}
		if (event.target && event.target.classList && event.target.classList.contains("payment_method")) {
			toggleError('[data-jluxe-payment-error]', false);
		}
	});
	/*
	 * وقتی چند درگاه در دسترس است، پیش از submit باید دست‌کم یکی انتخاب شده
	 * باشد؛ در حالت تک‌درگاه انتخاب خودکار WooCommerce معتبر است. Listener
	 * در capture اجرا می‌شود تا validationِ شرایط و درگاه‌ها پیش از handler
	 * سفارش WooCommerce تمام شود و stopImmediatePropagation بتواند submit
	 * نامعتبر را متوقف کند.
	 */
	document.addEventListener(
		"submit",
		function (event) {
			if (event.target !== form) {
				return;
			}
			if (checkoutRoot && currentCheckoutStep !== "payment") {
				event.preventDefault();
				event.stopImmediatePropagation();
				nextCheckoutStep();
				return;
			}
			if (checkoutRefreshPending) {
				event.preventDefault();
				event.stopImmediatePropagation();
				var refreshError = getOrCreatePaymentError();
				setCheckoutUpdateStatus(refreshError);
				refreshError.hidden = false;
				if (refreshError) {
					refreshError.textContent = getCheckoutCopy(
						"checkout_totals_updating",
						"در حال به‌روزرسانی مبلغ سفارش؛ لطفاً کمی صبر کنید."
					);
					refreshError.setAttribute("data-jluxe-checkout-refresh-pending", "");
					refreshError.scrollIntoView({ behavior: "smooth", block: "center" });
				}
				return;
			}
			clearCheckoutFieldErrors();
			var invalidField = findFirstInvalidRequiredField();
			if (invalidField) {
				event.preventDefault();
				event.stopImmediatePropagation();
				if (checkoutRoot && currentCheckoutStep === "payment") setCheckoutStep("address", false, false);
				showCheckoutFieldError(invalidField);
				var invalidControl = invalidField.matches && invalidField.matches("input, select, textarea")
					? invalidField
					: invalidField.querySelector && invalidField.querySelector("input, select, textarea");
				var locationTrigger = invalidField.matches && invalidField.matches("[data-jluxe-location-trigger]")
					? invalidField
					: invalidField.querySelector && invalidField.querySelector("[data-jluxe-location-trigger]");
				if (invalidControl && (invalidControl.id === "billing_state" || invalidControl.id === "billing_city")) {
					locationTrigger = document.querySelector('[data-jluxe-location-trigger="' + (invalidControl.id === "billing_state" ? "state" : "city") + '"]') || locationTrigger;
				}
				var firstControl = locationTrigger || invalidControl;
				if (invalidField.scrollIntoView) invalidField.scrollIntoView({ behavior: "smooth", block: "center" });
				if (locationTrigger && window.jluxeLocationPicker && typeof window.jluxeLocationPicker.refresh === "function") window.jluxeLocationPicker.refresh();
				if (firstControl && typeof firstControl.focus === "function") firstControl.focus();
				return;
			}
			var postcodeIssue = selectedPostcodeIssue();
			if (postcodeIssue) {
				event.preventDefault();
				event.stopImmediatePropagation();
				if (checkoutRoot && currentCheckoutStep === "payment") setCheckoutStep("address", false, false);
				showPostcodeIssue(postcodeIssue);
				return;
			}
			if (!hasShippingMethodSelected()) {
				event.preventDefault();
				event.stopImmediatePropagation();
				if (checkoutRoot && currentCheckoutStep === "payment") setCheckoutStep("shipping", false, false);
				showCheckoutShippingError();
				var firstShippingMethod = document.querySelector("#jluxe-shipping-section input.shipping_method:not(:disabled)");
				if (firstShippingMethod && typeof firstShippingMethod.focus === "function") firstShippingMethod.focus();
				return;
			}
			var terms = document.getElementById("terms");
			if (terms && !terms.checked) {
				event.preventDefault();
				event.stopImmediatePropagation();
				var termsWrap = terms.closest(".woocommerce-terms-and-conditions-wrapper") || terms.closest(".form-row") || terms.parentElement;
				var termsError = document.querySelector("[data-jluxe-terms-error]");
				if (!termsError && termsWrap) {
					termsError = document.createElement("p");
					termsError.setAttribute("data-jluxe-terms-error", "");
					termsError.setAttribute("role", "alert");
					termsError.className = "jluxe-checkout-required-error";
					termsError.textContent = "برای ادامهٔ خرید، پذیرش شرایط و قوانین الزامی است.";
					termsWrap.appendChild(termsError);
				}
				if (termsWrap && termsWrap.scrollIntoView) termsWrap.scrollIntoView({ behavior: "smooth", block: "center" });
				terms.focus();
				return;
			}
			var payment = document.getElementById("payment");
			var methodRadios = payment ? payment.querySelectorAll("input.payment_method") : [];
			if (!methodRadios.length) {
				var noPaymentMethods = payment && payment.querySelector("[data-jluxe-no-payment-methods]");
				if (noPaymentMethods) {
					event.preventDefault();
					event.stopImmediatePropagation();
					var unavailableError = getOrCreatePaymentError();
					unavailableError.textContent = getCheckoutCopy(
						"checkout_no_payment_methods",
						"در حال حاضر روش پرداختی در دسترس نیست؛ با پشتیبانی فروشگاه تماس بگیرید."
					);
					unavailableError.hidden = false;
					unavailableError.scrollIntoView({ behavior: "smooth", block: "center" });
				}
				return; // Zero-total orders need no gateway; paid orders with no methods are blocked above.
			}
				var chosen = payment.querySelectorAll("input.payment_method:checked").length > 0;
			if (methodRadios.length > 1 && !chosen) {
				event.preventDefault();
				event.stopImmediatePropagation();
				var errorEl = getOrCreatePaymentError();
				errorEl.textContent = getCheckoutCopy("checkout_payment_error", "روش پرداخت را انتخاب کنید.");
				errorEl.hidden = false;
				errorEl.scrollIntoView({ behavior: "smooth", block: "center" });
			}
		},
		true
	);

	window.jQuery(document.body).on("update_checkout.jluxeCheckoutRefresh", function () {
		var terms = document.querySelector("#terms");
		paymentFragmentState = {
			termsChecked: terms ? !!terms.checked : null,
		};
		setCheckoutRefreshPending(true);
	});
	window.jQuery(document).on("ajaxSend.jluxeCheckoutRefresh", function (_event, _xhr, settings) {
		if (!isOrderReviewUpdateAjax(settings)) {
			return;
		}
		checkoutRefreshRequestCount += 1;
		setCheckoutRefreshPending(true);
	});
	window.jQuery(document).on("ajaxComplete.jluxeCheckoutRefresh", function (_event, _xhr, settings) {
		if (!isOrderReviewUpdateAjax(settings)) {
			return;
		}
		checkoutRefreshRequestCount = Math.max(0, checkoutRefreshRequestCount - 1);
		if (0 === checkoutRefreshRequestCount) {
			setCheckoutRefreshPending(false);
		}
	});
	restoreExplicitShippingMethod();
	syncPaymentMethodSelection();
	applyStepVisibility();
	window.jQuery(document.body).on("updated_checkout", function () {
		if (paymentFragmentState) {
			var terms = document.querySelector("#terms");
			if (terms && paymentFragmentState.termsChecked !== null) terms.checked = paymentFragmentState.termsChecked;
			paymentFragmentState = null;
		}
		restoreExplicitShippingMethod();
		syncPaymentMethodSelection();
		applyStepVisibility();
		if (0 === checkoutRefreshRequestCount) {
			setCheckoutRefreshPending(false);
		} else {
			applyStepVisibility();
		}
		tryRunPendingCheckoutNext();
	});
})();

/* @jluxe-bundle:cart-checkout:end */

/* @jluxe-bundle:catalog:start */
/**
 * اینپوتِ پرشِ صفحه در پاژینیشنِ آرشیوِ محصولات (woocommerce/loop/pagination.php).
 * data-jluxe-pagination-base الگوی نهاییِ URL با placeholderِ %#% رو داره؛
 * قالبِ PHP قبلاً base/formatِ استانداردِ ووکامرس رو با هم ترکیب کرده. این‌جا
 * فقط شماره‌ی واردشده رو (چه فارسی چه لاتین) در جای خالی می‌ذاریم و ناوبری
 * می‌کنیم؛ هیچ منطقِ کوئری/صفحه‌بندیِ جدیدی ساخته نمی‌شه.
 */
(function () {
	function faToEnDigits(str) {
		var fa = "۰۱۲۳۴۵۶۷۸۹";
		return String(str).replace(/[۰-۹]/g, function (ch) {
			return String(fa.indexOf(ch));
		});
	}

	function goToPage(nav, input) {
		var total = parseInt(nav.getAttribute("data-jluxe-pagination-total"), 10) || 1;
		var base = nav.getAttribute("data-jluxe-pagination-base") || "";
		var n = parseInt(faToEnDigits(input.value), 10);
		if (!n || n < 1) {
			n = 1;
		}
		if (n > total) {
			n = total;
		}
		if (!base) {
			return;
		}
		window.location.href = base.replace("%#%", String(n));
	}

	document.addEventListener("keydown", function (event) {
		if (event.key !== "Enter") {
			return;
		}
		var input = event.target.closest("[data-jluxe-pagination-input]");
		if (!input) {
			return;
		}
		event.preventDefault();
		goToPage(input.closest(".jluxe-shop-pagination"), input);
	});

	document.addEventListener(
		"blur",
		function (event) {
			var input = event.target.closest && event.target.closest("[data-jluxe-pagination-input]");
			if (!input) {
				return;
			}
			var nav = input.closest(".jluxe-shop-pagination");
			var total = parseInt(nav.getAttribute("data-jluxe-pagination-total"), 10) || 1;
			var current = parseInt(faToEnDigits(input.value), 10);
			// اگه کاربر واقعاً عددِ متفاوتی وارد کرده، ناوبری کن؛ وگرنه (فقط
			// روی اینپوت کلیک کرده و بدونِ تغییر ازش خارج شده) کاری نکن.
			var originalMatch = input.defaultValue && parseInt(faToEnDigits(input.defaultValue), 10);
			if (current && current !== originalMatch && current >= 1 && current <= total) {
				goToPage(nav, input);
			}
		},
		true
	);
})();
/* @jluxe-bundle:catalog:end */

/* @jluxe-bundle:product:start */

// Copy shipment codes with Clipboard API and a legacy selection fallback.
document.addEventListener("click", function (event) {
	var button = event.target.closest("[data-copy-tracking]");
	if (!button) return;
	var code = button.getAttribute("data-copy-tracking") || "";
	if (!code) return;
	function feedback() {
		button.dataset.originalLabel = button.dataset.originalLabel || button.textContent;
		button.textContent = "کپی شد";
		window.setTimeout(function () { button.textContent = button.dataset.originalLabel; }, 1600);
	}
	function fallback() {
		var input = document.createElement("textarea");
		input.value = code;
		input.setAttribute("readonly", "");
		input.style.position = "fixed";
		input.style.opacity = "0";
		document.body.appendChild(input);
		input.select();
		try { document.execCommand("copy"); feedback(); } catch (error) {}
		input.remove();
	}
	if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(code).then(feedback, fallback);
	else fallback();
});

/* R321 — Product-description gallery links open in an accessible, navigable lightbox. */
(function () {
	var descriptionSelector = '.jluxe-product-description-content, [data-jluxe-short-desc-text]';
	var gallerySelector     = '.wp-block-gallery, .gallery, .blocks-gallery-grid';
	var modalSequence       = 0;

	function faNumber( value ) {
		var digits = [ '۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹' ];
		return String( value ).replace( /\d/g, function ( digit ) { return digits[ parseInt( digit, 10 ) ] || digit; } );
	}

	function normalizedUrl( value ) {
		if ( ! value ) { return ''; }
		var link = document.createElement( 'a' );
		link.href = String( value );
		var path = link.pathname || '/';
		path = path.replace( /\/+$/, '' );
		return link.protocol.toLowerCase() + '//' + link.host.toLowerCase() + path;
	}

	function sameUrl( first, second ) {
		return !!first && !!second && normalizedUrl( first ) === normalizedUrl( second );
	}

	function isImageUrl( value ) {
		return /\.(?:avif|bmp|gif|jpe?g|png|svg|webp)(?:$|[?#])/i.test( String( value || '' ) );
	}

	function isGifUrl( value ) {
		return /\.gif(?:$|[?#])/i.test( String( value || '' ) );
	}

	function largestSrcsetUrl( srcset ) {
		if ( ! srcset ) { return ''; }
		var bestUrl = '';
		var bestSize = -1;
		String( srcset ).split( ',' ).forEach( function ( candidate ) {
			var parts = candidate.trim().split( /\s+/ );
			if ( ! parts[ 0 ] ) { return; }
			var descriptor = parts[ 1 ] || '1x';
			var width = descriptor.match( /^(\d+)w$/ );
			var density = descriptor.match( /^(\d+(?:\.\d+)?)x$/ );
			var size = width ? parseInt( width[ 1 ], 10 ) : ( density ? parseFloat( density[ 1 ] ) * 1000000 : 1 );
			if ( size > bestSize ) { bestSize = size; bestUrl = parts[ 0 ]; }
		} );
		return bestUrl;
	}

	function classifyImageLink( anchor, image ) {
		if ( ! anchor || ! anchor.href ) { return { eligible: false, media: false }; }
		var href = anchor.href;
		var attachmentUrl = image.getAttribute( 'data-jluxe-attachment-url' ) || '';
		var mediaUrl = image.getAttribute( 'data-jluxe-media-url' ) || '';
		var fullUrl = image.getAttribute( 'data-jluxe-full-src' ) || '';
		var attachmentPage = sameUrl( href, attachmentUrl );
		var mediaFile = sameUrl( href, mediaUrl ) || sameUrl( href, fullUrl ) || isImageUrl( href );
		return { eligible: attachmentPage || mediaFile, media: mediaFile };
	}

	function slideSource( image, anchor, linkInfo ) {
		var mediaUrl = image.getAttribute( 'data-jluxe-media-url' ) || '';
		if ( isGifUrl( mediaUrl ) ) { return mediaUrl; }
		var fullUrl = image.getAttribute( 'data-jluxe-full-src' ) || '';
		if ( fullUrl ) { return fullUrl; }
		if ( linkInfo.media && anchor && anchor.href ) { return anchor.href; }
		var current = image.currentSrc || image.getAttribute( 'src' ) || image.getAttribute( 'data-src' ) || '';
		if ( isGifUrl( current ) ) { return current; }
		return largestSrcsetUrl( image.getAttribute( 'srcset' ) ) || current;
	}

	function imageAnchor( image, gallery ) {
		var parent = image.parentElement;
		while ( parent && parent !== gallery ) {
			if ( 'A' === parent.tagName && parent.hasAttribute( 'href' ) ) { return parent; }
			parent = parent.parentElement;
		}
		return null;
	}

	function hasGalleryClass( element ) {
		var classes = element && element.classList;
		return !!classes && ( classes.contains( 'wp-block-gallery' ) || classes.contains( 'gallery' ) || classes.contains( 'blocks-gallery-grid' ) );
	}

	function hasGalleryAncestor( element, boundary ) {
		var parent = element.parentElement;
		while ( parent && parent !== boundary ) {
			if ( hasGalleryClass( parent ) ) { return true; }
			parent = parent.parentElement;
		}
		return false;
	}

	function makeButton( action, label, path ) {
		var button = document.createElement( 'button' );
		button.type = 'button';
		button.className = 'jluxe-description-gallery-modal__button';
		button.setAttribute( 'data-jluxe-gallery-modal-' + action, '' );
		button.setAttribute( 'aria-label', label );
		if ( 'close' === action ) { button.className += ' jluxe-description-gallery-modal__close'; }
		button.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="' + path + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
		return button;
	}

	function buildModal( modalId, entries ) {
		var modal = document.createElement( 'div' );
		modal.id = modalId;
		modal.className = 'jluxe-description-gallery-modal hidden opacity-0';
		modal.setAttribute( 'data-jluxe-gallery-modal', '' );
		modal.setAttribute( 'data-jluxe-gallery-modal-current', '0' );
		modal.setAttribute( 'role', 'dialog' );
		modal.setAttribute( 'aria-modal', 'true' );
		modal.setAttribute( 'aria-label', 'گالری تصاویر توضیحات محصول' );
		modal.setAttribute( 'aria-hidden', 'true' );
		modal.setAttribute( 'tabindex', '-1' );

		var top = document.createElement( 'div' );
		top.className = 'jluxe-description-gallery-modal__top';
		var counter = document.createElement( 'span' );
		counter.className = 'jluxe-description-gallery-modal__counter';
		counter.setAttribute( 'data-jluxe-gallery-modal-counter', '' );
		counter.setAttribute( 'aria-live', 'polite' );
		counter.textContent = faNumber( 1 ) + ' / ' + faNumber( entries.length );
		top.appendChild( counter );
		top.appendChild( makeButton( 'close', 'بستن گالری', 'm6 6 12 12M18 6 6 18' ) );
		modal.appendChild( top );

		var stage = document.createElement( 'div' );
		stage.className = 'jluxe-description-gallery-modal__stage';
		if ( entries.length > 1 ) { stage.appendChild( makeButton( 'prev', 'تصویر قبلی', 'm14 6-6 6 6 6' ) ); }
		var track = document.createElement( 'div' );
		track.className = 'jluxe-description-gallery-modal__track';
		track.setAttribute( 'data-jluxe-gallery-modal-track', '' );
		entries.forEach( function ( entry, index ) {
			var slide = document.createElement( 'img' );
			slide.setAttribute( 'data-jluxe-gallery-modal-image', '' );
			slide.setAttribute( 'data-src', entry.src );
			if ( entry.srcset ) { slide.setAttribute( 'data-srcset', entry.srcset ); }
			if ( entry.sizes ) { slide.setAttribute( 'data-sizes', entry.sizes ); }
			slide.setAttribute( 'alt', entry.alt || ( 'تصویر ' + faNumber( index + 1 ) ) );
			slide.setAttribute( 'aria-hidden', 'true' );
			slide.setAttribute( 'draggable', 'false' );
			track.appendChild( slide );
		} );
		stage.appendChild( track );
		if ( entries.length > 1 ) { stage.appendChild( makeButton( 'next', 'تصویر بعدی', 'm10 6 6 6-6 6' ) ); }
		modal.appendChild( stage );
		document.body.appendChild( modal );
	}

	function initializeGallery( gallery ) {
		if ( '1' === gallery.getAttribute( 'data-jluxe-description-gallery-initialized' ) ) { return; }
		var images = gallery.querySelectorAll( 'img' );
		var entries = [];
		var hasOpenableLink = false;
		Array.prototype.forEach.call( images, function ( image ) {
			var anchor = imageAnchor( image, gallery );
			var linkInfo = classifyImageLink( anchor, image );
			var src = slideSource( image, anchor, linkInfo );
			if ( ! src ) { return; }
			if ( isGifUrl( src ) && ! image.getAttribute( 'data-jluxe-full-src' ) && !( linkInfo.media && anchor ) ) { return; }
			entries.push( {
				image: image,
				anchor: anchor,
				linkInfo: linkInfo,
				src: src,
				srcset: isGifUrl( src ) ? '' : ( image.getAttribute( 'data-jluxe-full-srcset' ) || '' ),
				sizes: isGifUrl( src ) ? '' : ( image.getAttribute( 'data-jluxe-full-sizes' ) || ( image.getAttribute( 'data-jluxe-full-srcset' ) ? '90vw' : '' ) ),
				alt: image.getAttribute( 'alt' ) || '',
			} );
			if ( linkInfo.eligible ) { hasOpenableLink = true; }
		} );
		if ( ! hasOpenableLink || ! entries.length ) { return; }

		modalSequence += 1;
		var modalId = 'jluxe-description-gallery-modal-' + modalSequence;
		while ( document.getElementById( modalId ) ) {
			modalSequence += 1;
			modalId = 'jluxe-description-gallery-modal-' + modalSequence;
		}
		gallery.setAttribute( 'data-jluxe-description-gallery-initialized', '1' );
		gallery.setAttribute( 'data-jluxe-gallery', '' );
		gallery.setAttribute( 'data-jluxe-gallery-current', '0' );
		gallery.setAttribute( 'data-jluxe-gallery-modal-id', modalId );
		entries.forEach( function ( entry, index ) {
			if ( ! entry.anchor || ! entry.linkInfo.eligible ) { return; }
			entry.anchor.setAttribute( 'data-jluxe-gallery-open', String( index ) );
			entry.anchor.setAttribute( 'data-jluxe-description-gallery-trigger', '' );
			entry.anchor.setAttribute( 'aria-haspopup', 'dialog' );
			entry.anchor.setAttribute( 'aria-controls', modalId );
			if ( ! entry.alt && ! entry.anchor.hasAttribute( 'aria-label' ) ) {
				entry.anchor.setAttribute( 'aria-label', 'باز کردن تصویر ' + faNumber( index + 1 ) + ' در گالری' );
			}
		} );
		buildModal( modalId, entries );
	}

	function initializeDescriptionGalleries() {
		if ( ! document.body ) { return; }
		var scopes = document.querySelectorAll( descriptionSelector );
		Array.prototype.forEach.call( scopes, function ( scope ) {
			var galleries = scope.querySelectorAll( gallerySelector );
			Array.prototype.forEach.call( galleries, function ( gallery ) {
				if ( hasGalleryAncestor( gallery, scope ) ) { return; }
				initializeGallery( gallery );
			} );
		} );
	}

	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', initializeDescriptionGalleries );
	} else {
		initializeDescriptionGalleries();
	}
})();
/* @jluxe-bundle:product:end */

/**
 * پاپ‌آپِ آلبومِ تصاویرِ محصول (woocommerce/single-product/product-image.php):
 * کلیک روی هر تامبنیلِ ردیفِ ثابتِ زیرِ عکس (data-jluxe-gallery-open) این
 * پاپ‌آپِ تمام‌صفحه رو دقیقاً از همون ایندکس باز می‌کنه. ناوبری با دکمه‌های
 * قبلی/بعدی، کلیدِ Escape، کلیک رویِ پس‌زمینه، و کشیدنِ لمسی (swipe) — همه
 * روی یک منبعِ حقیقتِ واحد (data-jluxe-gallery-modal-current رویِ خودِ
 * مودال) کار می‌کنن.
 */
(function () {
	/*
	 * باگِ واقعیِ گزارش‌شده (با اسکرین‌شاتِ کاربر تأیید شد): پاپ‌آپ چون
	 * همون‌جایی که تویِ HTML نوشته شده (داخلِ گریدِ ۳ستونیِ فرمِ محصول)
	 * می‌مونه، z-index:100اش فقط در برابرِ خواهروبرادرهایِ همون گرید
	 * مقایسه می‌شه، نه کلِ صفحه — عناصرِ خارج از اون گرید (نوارِ چسبانِ
	 * «معرفی/سوالات متداول/...» زیرِ گالری، حتی خودِ باکسِ قیمت) می‌تونن
	 * روش بیفتن. دقیقاً همون مشکلی که مینی‌کارت/دراورِ دسته‌بندی (کامپوننتِ
	 * React) با createPortal(..., document.body) حلش کردن؛ این‌جا چون
	 * PHP خام و JSِ ساده‌ست، همون کار رو دستی انجام می‌دیم: یک‌بار موقعِ
	 * لودِ صفحه پاپ‌آپ رو از جایِ اصلیش می‌کَنیم و مستقیم زیرِ <body>
	 * می‌ذاریم — دیگه هیچ ancestor‌ای نمی‌تونه stacking context بشکنه.
	 */
	function relocateModalsToBody() {
		document.querySelectorAll("[data-jluxe-gallery-modal]").forEach(function (modal) {
			if (modal.parentElement !== document.body) {
				document.body.appendChild(modal);
			}
		});
	}
	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", relocateModalsToBody);
	} else {
		relocateModalsToBody();
	}

	function faDigits(n) {
		var map = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
		return String(n)
			.split("")
			.map(function (d) {
				return map[d] || d;
			})
			.join("");
	}

	function imageZoomState(img) {
		return {
			scale: parseFloat(img.getAttribute("data-jluxe-zoom-scale")) || 1,
			x: parseFloat(img.getAttribute("data-jluxe-zoom-x")) || 0,
			y: parseFloat(img.getAttribute("data-jluxe-zoom-y")) || 0,
		};
	}

	function promoteGalleryImageForZoom(img) {
		var full = img && img.getAttribute("data-src");
		if (!full) return;
		if (img.getAttribute("src") !== full) img.setAttribute("src", full);
		img.removeAttribute("srcset");
		img.removeAttribute("sizes");
	}

	function setImageZoom(img, scale, x, y) {
		scale = Math.max(1, Math.min(3.5, scale));
		if (scale > 1.01) promoteGalleryImageForZoom(img);
		var width = img.offsetWidth || img.clientWidth || 0;
		var height = img.offsetHeight || img.clientHeight || 0;
		var maxX = Math.max(0, (width * (scale - 1)) / 2);
		var maxY = Math.max(0, (height * (scale - 1)) / 2);
		x = Math.max(-maxX, Math.min(maxX, x));
		y = Math.max(-maxY, Math.min(maxY, y));
		img.setAttribute("data-jluxe-zoom-scale", String(Math.round(scale * 1000) / 1000));
		img.setAttribute("data-jluxe-zoom-x", String(x));
		img.setAttribute("data-jluxe-zoom-y", String(y));
		img.style.transform = "translate3d(" + x + "px," + y + "px,0) scale(" + scale + ")";
	}

	function resetImageZoom(img) {
		img.setAttribute("data-jluxe-zoom-scale", "1");
		img.setAttribute("data-jluxe-zoom-x", "0");
		img.setAttribute("data-jluxe-zoom-y", "0");
		img.style.transform = "translate3d(0,0,0) scale(1)";
		img.style.cursor = "zoom-in";
	}

	function showImage(modal, index) {
		var images = modal.querySelectorAll("[data-jluxe-gallery-modal-image]");
		if (index < 0 || index >= images.length) {
			return;
		}
		modal.setAttribute("data-jluxe-gallery-modal-current", String(index));
		images.forEach(function (img, i) {
			var active = i === index;
			img.style.opacity = active ? "1" : "0";
			img.setAttribute("aria-hidden", active ? "false" : "true");
			img.classList.toggle("pointer-events-none", !active);
			if (active) {
				var src = img.getAttribute("data-src");
				var srcset = img.getAttribute("data-srcset");
				var sizes = img.getAttribute("data-sizes") || "95vw";
				if (src && !img.getAttribute("src")) {
					img.setAttribute("src", src);
				}
				if (srcset && !img.getAttribute("srcset")) {
					img.setAttribute("srcset", srcset);
				}
				if (sizes && !img.getAttribute("sizes")) {
					img.setAttribute("sizes", sizes);
				}
				resetImageZoom(img);
			} else {
				img.style.transform = "scale(0.96)";
			}
		});
		var counter = modal.querySelector("[data-jluxe-gallery-modal-counter]");
		if (counter) {
			counter.textContent = faDigits(index + 1) + " / " + faDigits(images.length);
		}
	}

	/*
	 * انیمیشنِ نرمِ باز/بسته‌شدن: صرفِ برداشتنِ کلاسِ hidden کافی نیست —
	 * چون transition روی opacity تعریف شده، مرورگر باید بینِ «حالتِ ۰
	 * (هنوز مخفی)» و «حالتِ ۱ (نمایان)» یک فریمِ واقعیِ paint‌شده ببینه، وگرنه
	 * مستقیم به حالتِ نهایی می‌پره (دقیقاً همون باگی که قبلاً برایِ
	 * بازوبسته‌شدنِ مینی‌کارت هم پیش اومده بود) — برای همین از double-rAF
	 * استفاده می‌شه، نه یک setTimeout ساده.
	 */
	function openModal(modal, index, returnFocusElement) {
		bindGalleryTouchTrack(modal.querySelector("[data-jluxe-gallery-modal-track]"));
		if (modal.getAttribute("aria-hidden") === "false") { showImage(modal, index); return; }
		var generation = (modal._jluxeGeneration || 0) + 1;
		modal._jluxeGeneration = generation;
		if (modal._jluxeCloseTimer) {
			window.clearTimeout(modal._jluxeCloseTimer);
			modal._jluxeCloseTimer = null;
		}
		modal._jluxeReturnFocus = returnFocusElement && returnFocusElement.focus ? returnFocusElement : document.activeElement;
		modal._jluxePreviousOverflow = document.body.style.overflow;
		modal.classList.remove("hidden");
		modal.classList.add("flex");
		modal.setAttribute("aria-hidden", "false");
		document.body.style.overflow = "hidden";
		showImage(modal, index);
		var closeButton = modal.querySelector("[data-jluxe-gallery-modal-close]");
		if (closeButton && closeButton.focus) {
			closeButton.focus();
		}
		/*
		 * باگِ واقعیِ کشف‌شده حینِ تست: تکیه‌کردنِ صرف روی double-rAF (بدونِ
		 * fallback) باعث می‌شد پاپ‌آپ ساختاری باز بشه (hidden برداشته بشه) ولی
		 * opacity-0 هیچ‌وقت برداشته نشه — یعنی کاربر چیزی نمی‌دید، انگار اصلاً
		 * باز نشده — دقیقاً همون کلاسِ باگی که قبلاً تویِ مینی‌کارت (MiniCart.tsx)
		 * هم پیش اومده بود و اونجا با یک setTimeout پشتیبان حل شده بود. همون
		 * الگو این‌جا هم تکرار شده: هرکدوم از rAF/setTimeout زودتر برسه، برنده‌ست.
		 */
		var done = false;
		function reveal() {
			if (done || modal._jluxeGeneration !== generation || modal.getAttribute("aria-hidden") !== "false") {
				return;
			}
			done = true;
			modal.classList.remove("opacity-0");
		}
		requestAnimationFrame(function () {
			requestAnimationFrame(reveal);
		});
		window.setTimeout(reveal, 60);
	}

	function closeModal(modal) {
		if (modal.getAttribute("aria-hidden") !== "false") { return; }
		modal._jluxeGeneration = (modal._jluxeGeneration || 0) + 1;
		modal.classList.add("opacity-0");
		modal.setAttribute("aria-hidden", "true");
		document.body.style.overflow = modal._jluxePreviousOverflow || "";
		modal._jluxeCloseTimer = window.setTimeout(function () {
			modal.classList.add("hidden");
			modal.classList.remove("flex");
			modal._jluxeCloseTimer = null;
			var returnFocus = modal._jluxeReturnFocus;
			if (returnFocus && document.contains(returnFocus) && returnFocus.focus) {
				returnFocus.focus();
			}
		}, 240);
	}

	function currentIndex(modal) {
		return parseInt(modal.getAttribute("data-jluxe-gallery-modal-current"), 10) || 0;
	}

	function modalForGallery(gallery) {
		var modalId = gallery && gallery.getAttribute("data-jluxe-gallery-modal-id");
		if (modalId) {
			return document.getElementById(modalId);
		}
		return document.querySelector("[data-jluxe-gallery-modal]");
	}

	document.addEventListener("click", function (event) {
		// هم تامبنیل‌های ثابتِ زیرِ عکس (data-jluxe-gallery-open) هم دکمه‌ی
		// «مشاهده گالری» رویِ خودِ تصویرِ اصلی (data-jluxe-gallery-open-current)
		// — دومی همون ایندکسِ فعلاً نمایش‌داده‌شده رو از data-jluxe-gallery-current
		// خودِ گالری (که listener جداگانه‌ی prev/next نگه‌داری‌اش می‌کنه) می‌خونه.
		// نکته: خودِ پاپ‌آپ دیگه داخلِ [data-jluxe-gallery] نیست (relocateModalsToBody
		// اون رو مستقیم زیرِ body برده)، پس دیگه نمی‌شه با gallery.querySelector
		// پیداش کرد. گالری‌های توضیحات شناسهٔ مودالِ خودشان را روی ریشه دارند؛
		// گالری اصلی همان انتخابگر سراسریِ قبلی را به‌عنوان fallback نگه می‌دارد.
		var clickTarget = event.target;
		var opener = clickTarget.closest && clickTarget.closest("[data-jluxe-gallery-open]");
		var openCurrent = clickTarget.closest && clickTarget.closest("[data-jluxe-gallery-open-current]");
		if (opener || openCurrent) {
			var trigger = opener || openCurrent;
			var gallery = trigger.closest("[data-jluxe-gallery]");
			var modal = modalForGallery(gallery);
			if (modal && gallery) {
				if ("A" === trigger.tagName) { event.preventDefault(); }
				var startIndex = opener
					? parseInt(opener.getAttribute("data-jluxe-gallery-open"), 10) || 0
					: parseInt(gallery.getAttribute("data-jluxe-gallery-current"), 10) || 0;
				openModal(modal, startIndex, trigger);
			}
			return;
		}

		var modalEl = event.target.closest("[data-jluxe-gallery-modal]");
		if (!modalEl) {
			return;
		}

		if (event.target.closest("[data-jluxe-gallery-modal-close]") || event.target === modalEl) {
			closeModal(modalEl);
			return;
		}

		var images = modalEl.querySelectorAll("[data-jluxe-gallery-modal-image]");
		if (event.target.closest("[data-jluxe-gallery-modal-prev]")) {
			showImage(modalEl, (currentIndex(modalEl) - 1 + images.length) % images.length);
		} else if (event.target.closest("[data-jluxe-gallery-modal-next]")) {
			showImage(modalEl, (currentIndex(modalEl) + 1) % images.length);
		}
	});

		document.addEventListener("keydown", function (event) {
		var openModalEl = document.querySelector('[data-jluxe-gallery-modal][aria-hidden="false"]');
		if (!openModalEl) {
			return;
		}
		if ("Escape" === event.key) {
			closeModal(openModalEl);
			return;
		}
		var images = openModalEl.querySelectorAll("[data-jluxe-gallery-modal-image]");
		if ("ArrowLeft" === event.key) {
			event.preventDefault();
			showImage(openModalEl, (currentIndex(openModalEl) - 1 + images.length) % images.length);
		} else if ("ArrowRight" === event.key) {
			event.preventDefault();
			showImage(openModalEl, (currentIndex(openModalEl) + 1) % images.length);
		} else if ("Tab" === event.key) {
			var focusable = openModalEl.querySelectorAll('button:not([disabled]), [tabindex="0"]');
			if (!focusable.length) {
				return;
			}
			var first = focusable[0];
			var last = focusable[focusable.length - 1];
			if (event.shiftKey && document.activeElement === first) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && document.activeElement === last) {
				event.preventDefault();
				first.focus();
			}
		}
	});

	// Touch gestures: swipe between slides at 1x; pinch/double-tap to zoom;
	// drag the zoomed image in either direction and clamp it inside the frame.
	var touchGesture = null;
	var lastTap = { img: null, x: 0, y: 0, time: 0 };
	var mousePan = null;

	function activeModalImage(track) {
		return track.querySelector('[data-jluxe-gallery-modal-image][aria-hidden="false"]') || track.querySelector("[data-jluxe-gallery-modal-image]");
	}

	function pointDistance(a, b) {
		var dx = b.clientX - a.clientX;
		var dy = b.clientY - a.clientY;
		return Math.sqrt(dx * dx + dy * dy);
	}

	function pointMidpoint(a, b) {
		return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
	}

	function localPoint(track, point) {
		var rect = track.getBoundingClientRect();
		return { x: point.x - rect.left - rect.width / 2, y: point.y - rect.top - rect.height / 2 };
	}

	function startPinchGesture(gesture, touches) {
		var midpoint = pointMidpoint(touches[0], touches[1]);
		var local = localPoint(gesture.track, midpoint);
		var state = imageZoomState(gesture.img);
		gesture.mode = "pinch";
		gesture.startDistance = Math.max(1, pointDistance(touches[0], touches[1]));
		gesture.startScale = state.scale;
		gesture.startPanX = state.x;
		gesture.startPanY = state.y;
		gesture.startMidX = local.x;
		gesture.startMidY = local.y;
		gesture.moved = true;
	}

	function handleGalleryTouchStart(event) {
			var track = event.currentTarget;
			var img = activeModalImage(track);
			if (!img) {
				return;
			}
			var state = imageZoomState(img);
			var touch = event.touches[0];
			touchGesture = {
				track: track,
				modal: track.closest("[data-jluxe-gallery-modal]"),
				img: img,
				mode: state.scale > 1.01 ? "pan" : "swipe",
				startX: touch ? touch.clientX : 0,
				startY: touch ? touch.clientY : 0,
				lastX: touch ? touch.clientX : 0,
				lastY: touch ? touch.clientY : 0,
				startAt: Date.now(),
				startScale: state.scale,
				startPanX: state.x,
				startPanY: state.y,
				moved: false,
				doubleTapTarget: event.target.closest("[data-jluxe-gallery-modal-image]") === img,
			};
			if (event.touches.length >= 2) {
				startPinchGesture(touchGesture, event.touches);
				if (event.cancelable) event.preventDefault();
			}
	}

	function handleGalleryTouchMove(event) {
			if (!touchGesture || touchGesture.track !== event.currentTarget) {
				return;
			}
			if (event.touches.length >= 2) {
				if (touchGesture.mode !== "pinch") {
					startPinchGesture(touchGesture, event.touches);
				}
				var midpoint = pointMidpoint(event.touches[0], event.touches[1]);
				var local = localPoint(touchGesture.track, midpoint);
				var ratio = pointDistance(event.touches[0], event.touches[1]) / touchGesture.startDistance;
				var scale = Math.max(1, Math.min(3.5, touchGesture.startScale * ratio));
				var relative = scale / touchGesture.startScale;
				setImageZoom(
					touchGesture.img,
					scale,
					local.x - relative * (touchGesture.startMidX - touchGesture.startPanX),
					local.y - relative * (touchGesture.startMidY - touchGesture.startPanY),
				);
				if (event.cancelable) event.preventDefault();
				touchGesture.moved = true;
				return;
			}
			if (event.touches.length !== 1) {
				return;
			}
			var point = event.touches[0];
			var dx = point.clientX - touchGesture.startX;
			var dy = point.clientY - touchGesture.startY;
			touchGesture.lastX = point.clientX;
			touchGesture.lastY = point.clientY;
			if (touchGesture.mode === "pan") {
				setImageZoom(touchGesture.img, touchGesture.startScale, touchGesture.startPanX + dx, touchGesture.startPanY + dy);
				if (event.cancelable) event.preventDefault();
				touchGesture.moved = Math.abs(dx) > 2 || Math.abs(dy) > 2;
			} else if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
				if (event.cancelable) event.preventDefault();
				touchGesture.moved = true;
			}
	}

	function handleGalleryTouchEnd(event) {
			if (!touchGesture || touchGesture.track !== event.currentTarget) {
				return;
			}
			if (event.touches.length > 0) {
				if (touchGesture.mode === "pinch") {
					var remaining = event.touches[0];
					var state = imageZoomState(touchGesture.img);
					touchGesture.mode = "pan";
					touchGesture.startX = remaining.clientX;
					touchGesture.startY = remaining.clientY;
					touchGesture.startScale = state.scale;
					touchGesture.startPanX = state.x;
					touchGesture.startPanY = state.y;
					touchGesture.moved = true;
				}
				return;
			}
			var gesture = touchGesture;
			touchGesture = null;
			if (!gesture.modal) {
				return;
			}
			var changed = event.changedTouches[0];
			var endX = changed ? changed.clientX : gesture.lastX;
			var endY = changed ? changed.clientY : gesture.lastY;
			var dx = endX - gesture.startX;
			var dy = endY - gesture.startY;
			if (gesture.mode === "swipe" && gesture.moved && Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
				var images = gesture.modal.querySelectorAll("[data-jluxe-gallery-modal-image]");
				// dir=rtl: کشیدن به راست (deltaX>0) یعنی «قبلی»، به چپ یعنی «بعدی».
				showImage(gesture.modal, dx > 0 ? (currentIndex(gesture.modal) - 1 + images.length) % images.length : (currentIndex(gesture.modal) + 1) % images.length);
				lastTap = { img: null, x: 0, y: 0, time: 0 };
				return;
			}
			if ((gesture.mode !== "swipe" && gesture.mode !== "pan") || gesture.moved || !gesture.doubleTapTarget || Math.abs(dx) > 16 || Math.abs(dy) > 16 || Date.now() - gesture.startAt > 350) {
				return;
			}
			var now = Date.now();
			if (lastTap.img === gesture.img && now - lastTap.time < 350 && Math.abs(endX - lastTap.x) < 32 && Math.abs(endY - lastTap.y) < 32) {
				var zoom = imageZoomState(gesture.img);
				if (zoom.scale > 1.01) {
					resetImageZoom(gesture.img);
				} else {
					setImageZoom(gesture.img, 2.5, 0, 0);
				}
				lastTap = { img: null, x: 0, y: 0, time: 0 };
				if (event.cancelable) event.preventDefault();
			} else {
				lastTap = { img: gesture.img, x: endX, y: endY, time: now };
			}
	}

	function bindGalleryTouchTrack(track) {
		if (!track || track.getAttribute("data-jluxe-touch-bound") === "1") return;
		track.setAttribute("data-jluxe-touch-bound", "1");
		track.addEventListener("touchstart", handleGalleryTouchStart, { passive: false });
		track.addEventListener("touchmove", handleGalleryTouchMove, { passive: false });
		track.addEventListener("touchend", handleGalleryTouchEnd, { passive: false });
		track.addEventListener("touchcancel", function () {
			if (touchGesture && touchGesture.track === track) touchGesture = null;
		}, { passive: true });
	}

	// Mouse drag is useful for panning a zoomed product on desktop as well.
	document.addEventListener("mousedown", function (event) {
		if (event.button !== 0) return;
		var img = event.target.closest && event.target.closest('[data-jluxe-gallery-modal-image][aria-hidden="false"]');
		if (!img) return;
		var state = imageZoomState(img);
		if (state.scale <= 1.01) return;
		event.preventDefault();
		img.style.cursor = "grabbing";
		mousePan = { img: img, x: event.clientX, y: event.clientY, panX: state.x, panY: state.y, scale: state.scale };
	});
	document.addEventListener("mousemove", function (event) {
		if (!mousePan) return;
		setImageZoom(mousePan.img, mousePan.scale, mousePan.panX + event.clientX - mousePan.x, mousePan.panY + event.clientY - mousePan.y);
	});
	document.addEventListener("mouseup", function () {
		if (mousePan) {
			mousePan.img.style.cursor = "grab";
			mousePan = null;
		}
	});
})();

/** Compact mobile variation strips; no parallel image preview or purchase state. */
(function () {
 var mobile = window.matchMedia ? window.matchMedia('(max-width:767.98px)') : {matches:window.innerWidth<768};
 var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function init() {
  document.querySelectorAll('[data-cp3-pills], [data-jluxe-variation-swatches]').forEach(function (track) {
   if (track.dataset.jluxeStripReady) return;
   track.dataset.jluxeStripReady='1';
   var wrap=document.createElement('div');wrap.className='jluxe-option-strip';
   track.parentNode.insertBefore(wrap,track);wrap.appendChild(track);
   var timer=null, cancelled=false, played=false;
   function max(){return Math.max(0,track.scrollWidth-track.clientWidth);}
   function edges(){
    var limit=max(),position=Math.min(limit,Math.abs(track.scrollLeft));
    var rtl=getComputedStyle(track).direction==='rtl';
    wrap.classList.toggle('has-overflow',limit>2);
    wrap.classList.toggle('has-more-left',mobile.matches && limit>2 && (rtl?position<limit-2:position>2));
    wrap.classList.toggle('has-more-right',mobile.matches && limit>2 && (rtl?position>2:position<limit-2));
   }
   track.addEventListener('scroll',edges,{passive:true});
   function move(value,smooth){track.scrollTo ? track.scrollTo({left:(getComputedStyle(track).direction==='rtl'?-1:1)*value,behavior:smooth?'smooth':'auto'}) : track.scrollLeft=value;}
   function cancel(){cancelled=true;window.clearTimeout(timer);move(Math.abs(track.scrollLeft),false);}
   function play(){
    edges();
    if (!mobile.matches || reduced || played || cancelled || max()<3) return;
    played=true;timer=window.setTimeout(function(){if(cancelled)return;move(max(),true);timer=window.setTimeout(function(){if(!cancelled)move(0,true);},1100);},500);
   }
   ['pointerdown','touchstart','wheel','keydown','focusin'].forEach(function(name){wrap.addEventListener(name,cancel,{passive:true});});
   [-1,1].forEach(function(dir){var button=document.createElement('button');button.type='button';button.className='jluxe-option-strip__arrow';button.textContent=dir<0?'‹':'›';button.setAttribute('aria-label',dir<0?'گزینه‌های سمت چپ':'گزینه‌های سمت راست');button.addEventListener('click',function(){cancel();var rtl=getComputedStyle(track).direction==='rtl';var delta=dir*(rtl?-1:1)*Math.max(80,track.clientWidth*.7);move(Math.max(0,Math.min(max(),Math.abs(track.scrollLeft)+delta)),!reduced);});wrap.insertBefore(button,dir<0?track:null);});
   if(window.IntersectionObserver){var observer=new IntersectionObserver(function(entries){if(entries.some(function(e){return e.isIntersecting;})){play();if(played)observer.disconnect();}});observer.observe(track);}else{play();}
   if(window.ResizeObserver){new ResizeObserver(function(){edges();}).observe(track);}
   window.addEventListener('resize',function(){if(!mobile.matches)cancel();edges();});
  });
  // Keep product facts, trust badges, and notices in their server-rendered
  // positions. Moving these blocks after first paint changes the product panel's
  // height and can shift the title, options, and content below it on mobile.
  // The template and responsive CSS provide the mobile presentation without
  // changing document flow after the page has been rendered.
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* A deliberate press on a product image gets a short haptic cue before preview opens. */
(function () {
	var pressTimer = null;
	var pressPointer = null;
	var startX = 0;
	var startY = 0;

	function cancelPress() {
		if (pressTimer !== null) { window.clearTimeout(pressTimer); }
		pressTimer = null;
		pressPointer = null;
	}

	document.addEventListener("pointerdown", function (event) {
		if (event.pointerType !== "touch" && event.pointerType !== "pen") { return; }
		var image = event.target.closest && event.target.closest(".jluxe-cp3 [data-cp3-zoom-box], .jluxe-product-reference .jluxe-mobile-gallery-slide");
		if (!image) { return; }
		cancelPress();
		pressPointer = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		pressTimer = window.setTimeout(function () {
			pressTimer = null;
			if (typeof jluxeHaptic === "function") { jluxeHaptic(); }
		}, 480);
	}, true);

	document.addEventListener("pointermove", function (event) {
		if (pressTimer === null || event.pointerId !== pressPointer) { return; }
		if (Math.abs(event.clientX - startX) > 12 || Math.abs(event.clientY - startY) > 12) { cancelPress(); }
	}, { passive: true, capture: true });
	["pointerup", "pointercancel", "pointerleave"].forEach(function (name) {
		document.addEventListener(name, function (event) {
			if (pressPointer === null || event.pointerId === pressPointer) { cancelPress(); }
		}, true);
	});
})();

/* Isolated product-video dialog: media is assigned only after an explicit user action. */
(function () {
	var root = null, video = null, release = null, returnFocus = null, previousOverflow = '';
	function close() {
		if (!root) return;
		if (release) { release(); release = null; }
		if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
		root.remove(); root = null; video = null; document.body.style.overflow = previousOverflow;
		if (returnFocus && returnFocus.focus) returnFocus.focus();
	}
	document.addEventListener('click', function (event) {
		var trigger = event.target.closest && event.target.closest('[data-jluxe-product-video-trigger]');
		if (!trigger) return;
		event.preventDefault();
		var src = trigger.dataset.videoSrc || trigger.closest('[data-jluxe-video-src]')?.dataset.jluxeVideoSrc;
		var type = trigger.dataset.videoType || trigger.closest('[data-jluxe-video-type]')?.dataset.jluxeVideoType || '';
		var poster = trigger.dataset.videoPoster || trigger.closest('[data-jluxe-video-poster]')?.dataset.jluxeVideoPoster || '';
		if (!src) return;
		if (root) close();
		returnFocus = trigger; previousOverflow = document.body.style.overflow;
		root = document.createElement('div'); root.className = 'jluxe-product-video-modal'; root.setAttribute('data-jluxe-product-video-modal', '');
		root.innerHTML = '<div class="jluxe-product-video-dialog" role="dialog" aria-modal="true" aria-label="ویدیوی محصول"><button type="button" class="jluxe-product-video-close" aria-label="بستن ویدیو">×</button><video controls playsinline preload="metadata"></video></div>';
		video = root.querySelector('video'); if (poster) video.poster = poster; video.src = src;
		if (type) video.setAttribute('type', type);
		document.body.appendChild(root); document.body.style.overflow = 'hidden';
		if (window.JLuxeStorefrontUtils && window.JLuxeStorefrontUtils.activateDialog) release = window.JLuxeStorefrontUtils.activateDialog(root.querySelector('[role="dialog"]'), close);
		root.addEventListener('click', function (e) { if (e.target === root || e.target.closest('.jluxe-product-video-close')) close(); });
		var play = video.play(); if (play && play.catch) play.catch(function () {});
	});
	document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && root) close(); });
})();

/* Approved customer-review photo lightbox with group-local previous/next navigation. */
(function () {
	var root = null, release = null, opener = null, group = [], index = 0, previousOverflow = '';
	function persianDigits(value) { return String(value).replace(/\d/g, function (digit) { return '۰۱۲۳۴۵۶۷۸۹'[digit]; }); }
	function draw() {
		var item = group[index]; if (!item || !root) return;
		var image = root.querySelector('img'); image.src = item.dataset.photoSrc; image.alt = item.dataset.photoCaption || 'تصویر خریدار';
		root.querySelector('figcaption').textContent = item.dataset.photoCaption || '';
		root.querySelector('[data-photo-count]').textContent = persianDigits(index + 1) + ' / ' + persianDigits(group.length);
		root.querySelector('[data-photo-prev]').hidden = group.length < 2; root.querySelector('[data-photo-next]').hidden = group.length < 2;
	}
	function close() { if (!root) return; if (release) { release(); release = null; } root.remove(); root = null; document.body.style.overflow = previousOverflow; if (opener && opener.focus) opener.focus(); }
	function move(delta) { index = (index + delta + group.length) % group.length; draw(); }
	document.addEventListener('click', function (event) {
		var trigger = event.target.closest && event.target.closest('[data-jluxe-review-photo]'); if (!trigger) return;
		event.preventDefault(); if (root) close(); opener = trigger; previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
		var container = trigger.closest('.jluxe-review-photo-thumbnails, .jluxe-review-photo-gallery__track') || document;
		group = Array.from(container.querySelectorAll('[data-jluxe-review-photo]')); index = Math.max(0, group.indexOf(trigger));
		root = document.createElement('div'); root.className = 'jluxe-review-photo-lightbox'; root.setAttribute('role','presentation');
		root.innerHTML = '<div class="jluxe-review-photo-lightbox__dialog" role="dialog" aria-modal="true" aria-label="تصویر دیدگاه"><button type="button" data-photo-close aria-label="بستن">×</button><button type="button" data-photo-prev aria-label="تصویر قبلی">›</button><figure><img alt=""><figcaption></figcaption></figure><button type="button" data-photo-next aria-label="تصویر بعدی">‹</button><span data-photo-count></span></div>';
		document.body.appendChild(root); draw();
		if (window.JLuxeStorefrontUtils && window.JLuxeStorefrontUtils.activateDialog) release = window.JLuxeStorefrontUtils.activateDialog(root.querySelector('[role="dialog"]'), close);
		root.addEventListener('click', function(e) { if(e.target===root || e.target.closest('[data-photo-close]'))close(); else if(e.target.closest('[data-photo-prev]'))move(-1); else if(e.target.closest('[data-photo-next]'))move(1); });
	});
	document.addEventListener('keydown', function(e) { if(!root)return;if(e.key==='Escape')close();else if(e.key==='ArrowLeft')move(1);else if(e.key==='ArrowRight')move(-1); });
})();

/* Mobile gallery: native adjacent slides, shared WooCommerce image and index. */
(function(){
 function init(){document.querySelectorAll('.jluxe-product-reference [data-cp3-gallery]').forEach(function(gallery){
  var main=gallery.querySelector('[data-cp3-zoom-box]'),original=gallery.querySelector('[data-cp3-zoom-img]');
  var dots=Array.from(gallery.querySelectorAll('[data-reference-gallery-index]'));
  if(!main || !original || gallery.querySelector('.jluxe-mobile-gallery-track'))return;
  var track=document.createElement('div');track.className='jluxe-mobile-gallery-track';track.setAttribute('aria-label','تصاویر محصول');
  main.insertAdjacentElement('afterend',track);
  var meter=document.createElement('div');meter.className='jluxe-gallery-meter';meter.setAttribute('role','img');
  meter.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 6-6 5 5 3-3 4 4"/></svg><span></span><i class="jluxe-gallery-meter__line"></i><i class="jluxe-gallery-meter__track"><i class="jluxe-gallery-meter__thumb"></i></i>';
  gallery.appendChild(meter);
  var hasVideo=!!gallery.getAttribute('data-jluxe-video-src');var count=(dots.length || 1)+(hasVideo?1:0);meter.querySelector('span').textContent=String(count).replace(/\d/g,function(n){return '۰۱۲۳۴۵۶۷۸۹'[n];});
  function updateMeter(forcedIndex){var index=Math.max(0,Math.min(count-1,Number.isFinite(forcedIndex)?forcedIndex:Number(gallery.getAttribute('data-jluxe-gallery-current')||0)));var shown=String(index+1).replace(/\d/g,function(n){return '۰۱۲۳۴۵۶۷۸۹'[n];});var total=String(count).replace(/\d/g,function(n){return '۰۱۲۳۴۵۶۷۸۹'[n];});meter.setAttribute('aria-label',hasVideo&&index===(dots.length||1)?'ویدیوی محصول، مورد '+shown+' از '+total:'تصویر '+shown+' از '+total);var thumb=meter.querySelector('.jluxe-gallery-meter__thumb');thumb.style.width=(100/count)+'%';thumb.style.right=(100*index/count)+'%';}
  var slides=[],timer=null,fromScroll=false;
  function open(){main.click();}
  (dots.length?dots:[null]).forEach(function(dot,index){
   var button=document.createElement('button');button.type='button';button.className='jluxe-mobile-gallery-slide';button.setAttribute('aria-label','نمایش تمام‌صفحه تصویر '+(index+1));
   var image=document.createElement('img');image.alt=original.alt;image.src=index===0?original.src:(dot.getAttribute('data-preview-src')||dot.getAttribute('data-full'));image.loading=index===0?'eager':'lazy';image.decoding='async';
   if(dot){[['srcset','data-preview-srcset'],['sizes','data-preview-sizes'],['width','data-preview-width'],['height','data-preview-height']].forEach(function(pair){var value=dot.getAttribute(pair[1]);if(value)image.setAttribute(pair[0],value);});}
   button.appendChild(image);track.appendChild(button);slides.push(button);button.addEventListener('click',function(){if(dot)dot.click();open();});
  });
  if(hasVideo){var videoSlide=document.createElement('button');videoSlide.type='button';videoSlide.className='jluxe-mobile-gallery-slide jluxe-mobile-gallery-video';videoSlide.setAttribute('data-jluxe-product-video-trigger','');videoSlide.setAttribute('data-video-src',gallery.getAttribute('data-jluxe-video-src'));videoSlide.setAttribute('data-video-type',gallery.getAttribute('data-jluxe-video-type')||'');videoSlide.setAttribute('data-video-poster',gallery.getAttribute('data-jluxe-video-poster')||'');videoSlide.setAttribute('data-video-title',gallery.getAttribute('data-jluxe-video-title')||'ویدیوی محصول');videoSlide.setAttribute('aria-label','پخش ویدیوی محصول');var posterUrl=gallery.getAttribute('data-jluxe-video-poster');if(posterUrl){var poster=document.createElement('img');poster.alt='';poster.loading='lazy';poster.decoding='async';poster.src=posterUrl;videoSlide.appendChild(poster);}var play=document.createElement('span');play.textContent='▶ پخش ویدیو';videoSlide.appendChild(play);track.appendChild(videoSlide);slides.push(videoSlide);}
  function step(){return slides.length>1?Math.abs(slides[1].offsetLeft-slides[0].offsetLeft):0;}
  function edges(){var max=Math.max(0,track.scrollWidth-track.clientWidth),pos=Math.abs(track.scrollLeft);track.classList.toggle('more-left',pos<max-2);track.classList.toggle('more-right',pos>2);}
  function sync(){updateMeter();if(!fromScroll){var index=Number(gallery.getAttribute('data-jluxe-gallery-current')||0),distance=step()*index;if(track.scrollTo)track.scrollTo({left:-distance,behavior:'auto'});}edges();}
  track.addEventListener('scroll',function(){edges();clearTimeout(timer);timer=setTimeout(function(){var size=step();if(!size)return;var index=Math.min(slides.length-1,Math.round(Math.abs(track.scrollLeft)/size));if(hasVideo&&index===(dots.length||1)){updateMeter(index);return;}if(index<dots.length||(!dots.length&&index===0)){updateMeter(index);if(dots[index]&&index!==Number(gallery.getAttribute('data-jluxe-gallery-current')||0)){fromScroll=true;dots[index].click();fromScroll=false;}}},120);},{passive:true});
  new MutationObserver(function(){sync();}).observe(gallery,{attributes:true,attributeFilter:['data-jluxe-gallery-current']});
  function syncFirstImage(){
   // The main image also represents slides 1..N while browsing. Only index 0
   // may update slide zero (including WooCommerce variation/reset updates).
   if(Number(gallery.getAttribute('data-jluxe-gallery-current') || 0)!==0)return;
   var image=slides[0].querySelector('img');
   ['src','srcset','sizes','width','height','alt'].forEach(function(name){if(original.hasAttribute(name))image.setAttribute(name,original.getAttribute(name));else image.removeAttribute(name);});
  }
  syncFirstImage();
  new MutationObserver(syncFirstImage).observe(original,{attributes:true,attributeFilter:['src','srcset','sizes','alt']});
  if(window.ResizeObserver)new ResizeObserver(sync).observe(track);window.addEventListener('resize',sync);sync();
 });}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* Order-number copy control on WooCommerce's order-received screen. */
(function () {
	'use strict';
	document.addEventListener('click', function (event) {
		var button = event.target.closest && event.target.closest('[data-order-number-copy]');
		if (!button) return;
		var value = button.getAttribute('data-order-number-copy') || '';
		var original = button.textContent;
		function copied() {
			button.textContent = 'کپی شد';
			window.setTimeout(function () { button.textContent = original; }, 1600);
		}
		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(value).then(copied).catch(function () {});
			return;
		}
		var field = document.createElement('textarea');
		field.value = value; field.setAttribute('readonly', ''); field.style.position = 'fixed'; field.style.opacity = '0';
		document.body.appendChild(field); field.select();
		try { if (document.execCommand('copy')) copied(); } catch (_) {}
		document.body.removeChild(field);
	});
})();

/* Share a cart without placing identity, price, or address data in the URL. */
(function () {
	'use strict';
	var copyTimers = new WeakMap();
	function showCopied(button) {
		var label = button.querySelector('[data-share-label]');
		if (!label) return;
		label.textContent = 'لینک سبد کپی شد ✓';
		if (copyTimers.has(button)) window.clearTimeout(copyTimers.get(button));
		copyTimers.set(button, window.setTimeout(function () {
			if (label.isConnected) label.textContent = 'ارسال لیست سبد برای دیگران';
			copyTimers.delete(button);
		}, 2200));
		if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches && window.JLuxeStorefrontUtils && typeof window.JLuxeStorefrontUtils.haptic === 'function') window.JLuxeStorefrontUtils.haptic();
	}
	function fallbackCopy(value) {
		var field = document.createElement('textarea');
		field.value = value; field.setAttribute('readonly', ''); field.style.position = 'fixed'; field.style.opacity = '0';
		document.body.appendChild(field); field.select();
		var copied = false;
		try { copied = document.execCommand('copy'); } catch (error) {}
		field.remove();
		return copied;
	}
	document.addEventListener('click', function (event) {
		var button = event.target.closest && event.target.closest('[data-jluxe-share-cart]');
		if (!button) return;
		event.preventDefault();
		var url = button.getAttribute('data-share-url') || '';
		if (!url) return;
		if (typeof navigator.share === 'function') {
			try {
				var sharing = navigator.share({ title: 'سبد خرید پیشنهادی', url: url });
				if (sharing && typeof sharing.then === 'function') {
					sharing.catch(function (error) { if (error && error.name !== 'AbortError' && fallbackCopy(url)) showCopied(button); });
				}
				return;
			} catch (error) { if (error && error.name === 'AbortError') return; }
		}
		if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
			navigator.clipboard.writeText(url).then(function () { showCopied(button); }).catch(function () { if (fallbackCopy(url)) showCopied(button); });
		} else if (fallbackCopy(url)) { showCopied(button); }
	});
})();

/* Server-owned gift wrapping: only selection/note cross the AJAX boundary. */
(function () {
	'use strict';
	var queue = Promise.resolve();
	var noteTimer = null;
	function persianCount(value) { return String(value).replace(/\d/g, function (digit) { return '۰۱۲۳۴۵۶۷۸۹'[digit]; }); }
	function announce(box, message) {
		var status = box.querySelector('[data-jluxe-gift-status]');
		if (status) status.textContent = message;
	}
	function request(box) {
		var settings = (window.JLuxeThemeSettings || {}).cart || {};
		if (!settings.ajaxUrl || typeof window.jluxeCartPost !== 'function') return;
		var enabled = box.querySelector('[data-jluxe-gift-enabled]');
		var note = box.querySelector('[data-jluxe-gift-note]');
		var body = new URLSearchParams({ action: 'jluxe_cart', nonce: settings.nonce || '', op: 'gift_wrap', enabled: enabled && enabled.checked ? '1' : '0', note: note ? note.value.slice(0, 200) : '' });
		var cartPage = !!document.querySelector('form.woocommerce-cart-form');
		if (cartPage) body.set('cart_page', '1');
		box.setAttribute('aria-busy', 'true');
		queue = queue.catch(function () {}).then(function () {
			return window.jluxeCartPost(settings.ajaxUrl, body, settings).then(function (result) {
				if (!result || !result.success || !result.data) throw new Error('Gift-wrap update failed');
				if (cartPage && result.data.cartPage && typeof result.data.cartPage.totalsHtml === 'string') {
					var holder = document.createElement('div'); holder.innerHTML = result.data.cartPage.totalsHtml;
					var replacement = holder.querySelector('.cart_totals');
					var current = document.querySelector('.cart_totals');
					if (replacement && current) current.replaceWith(replacement);
				}
				if (cartPage) {
					var cartUpdatedData = Object.assign({}, result.data);
					delete cartUpdatedData.cartPage;
					window.dispatchEvent(new CustomEvent('jluxe:cart-updated', { detail: cartUpdatedData }));
					if (window.jQuery) window.jQuery(document.body).trigger('updated_cart_totals');
				}
				if (!cartPage && window.jQuery) window.jQuery(document.body).trigger('update_checkout');
				announce(box, 'انتخاب بسته‌بندی هدیه ذخیره شد.');
			}).catch(function () { announce(box, 'ذخیره انجام نشد؛ لطفاً دوباره تلاش کنید.'); });
		}).finally(function () { box.removeAttribute('aria-busy'); });
	}
	document.addEventListener('change', function (event) {
		var checkbox = event.target.closest && event.target.closest('[data-jluxe-gift-enabled]');
		if (!checkbox) return;
		var box = checkbox.closest('[data-jluxe-gift-wrap]');
		if (box) request(box);
	});
	document.addEventListener('input', function (event) {
		var note = event.target.closest && event.target.closest('[data-jluxe-gift-note]');
		if (!note) return;
		var box = note.closest('[data-jluxe-gift-wrap]');
		var count = box && box.querySelector('[data-jluxe-gift-count]');
		if (count) count.textContent = persianCount(Array.from(note.value).length) + ' / ۲۰۰';
		if (!box || !box.querySelector('[data-jluxe-gift-enabled]').checked) return;
		window.clearTimeout(noteTimer);
		noteTimer = window.setTimeout(function () { request(box); }, 350);
	});
})();

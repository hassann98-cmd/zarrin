/**
 * فقط در صفحات wp-admin تنظیمات JLuxe لود می‌شه (enqueue شرطی در
 * inc/theme-settings-admin.php). ناوبری بین صفحات با لینک‌های واقعی
 * admin.php?page=... انجام می‌شه (نه تب JS)؛ این فایل فقط رفتار داخل هر
 * صفحه رو مدیریت می‌کنه: Media Uploader واقعی وردپرس، wp-color-picker، و
 * هومپیج بیلدر (drag&drop).
 */
jQuery(function ($) {
	"use strict";

	function notifyFieldChange($el) {
		if (!$el || !$el.length) {
			return;
		}
		var el = $el[0];
		if (el && typeof el.dispatchEvent === "function") {
			el.dispatchEvent(new Event("change", { bubbles: true }));
		}
		$el.trigger("change");
	}

	function initColorPickers($scope) {
		if (!$.fn.wpColorPicker) {
			return;
		}
		var $targets = $scope && $scope.length ? $scope.find(".jluxe-color-field") : $(".jluxe-color-field");
		$targets.each(function () {
			var $input = $(this);
			if ($input.closest(".wp-picker-container").length) {
				return;
			}
			$input.wpColorPicker({
				change: function () {
					window.setTimeout(function () {
						notifyFieldChange($input);
					}, 0);
				},
				clear: function () {
					window.setTimeout(function () {
						notifyFieldChange($input);
					}, 0);
				},
			});
		});
	}

	function initSelectWidgets($scope) {
		var $root = $scope && $scope.length ? $scope : $(document);
		if ($.fn.selectWoo) {
			$root.find(".jluxe-select2-search").each(function () {
				var $sel = $(this);
				if (!$sel.hasClass("select2-hidden-accessible")) {
					$sel.selectWoo({ width: "100%", dir: "rtl" });
				}
			});
		}
		if ($root.find(".wc-product-search").length) {
			$(document.body).trigger("wc-enhanced-select-init");
		}
	}

	$(document).on("select2:select select2:unselect select2:clear", ".jluxe-select2-search, .wc-product-search", function () {
		notifyFieldChange($(this));
	});

	initColorPickers($(document));

	// دکمه‌های «رنگِ پیشنهادی» (مثلاً پس‌زمینه‌ی فوتر) — کلیک روی هرکدوم
	// رنگِ inputِ متنیِ قبل از خودش رو با API واقعیِ wp-color-picker ست
	// می‌کنه (نه فقط .val()، چون پیکر مقدار رو در یک دکمه/پیش‌نمایشِ جدا
	// نشون می‌ده که با .val() ساده به‌روز نمی‌شه).
	//
	// باگِ واقعیِ گزارش‌شده («روی این رنگ‌ها کلیک می‌شه ولی کار نمی‌کنن»):
	// قبلاً رنگ از .css("background-color") خونده می‌شد — مرورگر مقدارِ
	// هگزِ inline style رو به‌صورتِ رشته‌ی rgb(r, g, b) نرمال‌سازی می‌کنه،
	// و wpColorPicker("color", ...) (روی Iris) با این فرمت به‌طورِ قابل‌اعتماد
	// کار نمی‌کرد (سکوت می‌کرد، نه خطا). الان مستقیم از data-jluxe-fill-color
	// (که PHP از قبل با همون هگزِ واقعی پر می‌کنه) خونده می‌شه — بدونِ
	// نیاز به تبدیلِ فرمتِ رنگ.
	$(document).on("click", ".jluxe-color-preset-swatch", function (event) {
		event.preventDefault();
		// عمداً prev() روی نزدیک‌ترین والدِ .jluxe-color-presets (نه
		// closest("td").find(...)) — چون در حالتِ گرادیانت چند جفتِ
		// input+presets توی یک <td> واحد کنارِ هم هستن؛ find اولی همیشه
		// اولین input رو برمی‌گردوند صرف‌نظر از این‌که کدوم سواچ کلیک شده.
		var $input = $(this).closest(".jluxe-color-presets").prev(".jluxe-color-field");
		var color = $(this).attr("data-jluxe-fill-color");
		if ($input.length && color) {
			$input.wpColorPicker("color", color);
		}
	});

	// طیف‌های گرادیانِ آماده (پس‌زمینه‌ی فوتر) — طبقِ درخواستِ کاربر. هر
	// دکمه دو رنگ (data-jluxe-fill-gradient="#hex1,#hex2") داره؛ کلیک
	// همزمان gradient_colors[0]/[1] رو با API واقعیِ wp-color-picker پر
	// می‌کنه، [2]/[3] (اگه قبلاً چیزی داشتن) خالی می‌شه، و نوعِ پس‌زمینه
	// خودکار رو «گرادیانت» می‌ره تا نتیجه بلافاصله قابل‌دیدن باشه — بدونِ
	// این‌که کاربر مجبور باشه اول خودش select رو عوض کنه.
	$(document).on("click", ".jluxe-gradient-preset-swatch", function (event) {
		event.preventDefault();
		var colors = ($(this).attr("data-jluxe-fill-gradient") || "").split(",");
		var $inputs = $(this).closest("td").find(".jluxe-color-field");
		$inputs.each(function (i) {
			var $field = $(this);
			var value = colors[i] || "";
			if (value) {
				$field.wpColorPicker("color", value);
			} else if (i >= colors.length) {
				$field.wpColorPicker("color", "").val("");
			}
		});
		var $mode = $("#jluxe-footer-bg-mode");
		if ($mode.length && $mode.val() !== "gradient") {
			$mode.val("gradient").trigger("change");
		}
	});

	// select با جستجوی محلی (selectWoo — از قبل با wc-enhanced-select لود
	// می‌شه) برای انتخاب دسته‌ی هر پنل در «پنل‌های پیشنهادی» — چون تعداد
	// دسته‌ها می‌تونه زیاد بشه، اسکرول توی یک <select> ساده اذیت‌کننده‌ست؛
	// این‌جا AJAX لازم نیست چون همه‌ی option ها از قبل سمت سرور رندر شدن،
	// فقط جستجوی محلی روی همون گزینه‌های موجوده.
	if ($.fn.selectWoo) {
		$(".jluxe-select2-search").selectWoo({ width: "100%", dir: "rtl" });
	}

	// Media Uploader واقعی وردپرس (wp.media) — با delegation روی document، چون
	// ردیف‌های repeater (اسلاید/دسته‌بندی و...) بعداً به‌صورت پویا اضافه می‌شن؛
	// اگه این‌جا مستقیم روی .jluxe-media-select بایند بشه، دکمه‌ی ردیفِ تازه‌اضافه‌شده
	// هیچ‌وقت هندلر نمی‌گیره.
	$(document).on("click", ".jluxe-media-select", function (event) {
		event.preventDefault();
		var button = $(this);
		var targetInput = $("#" + button.data("target"));
		var previewEl = button.closest(".jluxe-media-field").find(".jluxe-media-preview");

		var previewSize = button.data("previewSize") || "medium";
		var libraryType = button.data("libraryType");
		var isVideo = libraryType === "video";
		var frameOptions = {
			title: isVideo ? "انتخاب ویدیو" : (libraryType ? "انتخاب تصویر یا GIF" : "انتخاب رسانه"),
			button: { text: isVideo ? "استفاده از این ویدیو" : "استفاده از این تصویر" },
			multiple: false,
		};
		// محدودکردن رسانه به تصویر فقط برای فیلدهایی که نیاز به آن دارند
		// (از جمله بنر)؛ دیگر فیلدهای رسانه رفتار قبلی wp.media را نگه می‌دارند.
		if (libraryType) frameOptions.library = { type: libraryType };
		var frame = wp.media(frameOptions);

		frame.on("select", function () {
			var attachment = frame.state().get("selection").first().toJSON();
			targetInput.val(attachment.id);
			notifyFieldChange(targetInput);
			// برای بنر previewSize برابر full است: GIF با فایل اصلی لود می‌شود
			// تا thumbnail ثابتِ وردپرس، انیمیشن را از بین نبرد.
			var previewUrl = previewSize === "full" || !attachment.sizes || !attachment.sizes[previewSize]
				? attachment.url
				: attachment.sizes[previewSize].url;
			var maxHeight = button.data("previewMaxHeight") || "60px";
			if (attachment.type === "video") {
				previewEl.empty().append($("<span>").text(attachment.filename || "ویدیو انتخاب شد"));
				return;
			}
			var previewImage = $("<img>", { src: previewUrl, alt: "" }).css({
				maxHeight: maxHeight,
				maxWidth: "100%",
				width: "auto",
				height: "auto",
			});
			previewEl.empty().append(previewImage);
		});

		frame.open();
	});

	$(document).on("click", ".jluxe-media-remove", function (event) {
		event.preventDefault();
		var button = $(this);
		var targetInput = $("#" + button.data("target"));
		targetInput.val(0);
		notifyFieldChange(targetInput);
		var emptyLabel = button.data("empty-label") || "از پیش‌فرض تم استفاده می‌شه.";
		button
			.closest(".jluxe-media-field")
			.find(".jluxe-media-preview")
			.html('<span class="description">' + emptyLabel + "</span>");
	});

	// نمایش یکی از فرم‌های محتوای بنر: متن ثابت، پیام‌های متحرک یا تصویر/GIF.
	function syncAnnouncementMode() {
		var mode = $(".jluxe-announcement-mode:checked").val() || "text";
		$("[data-announcement-mode]").each(function () {
			var panel = $(this);
			var active = panel.data("announcementMode") === mode;
			panel.toggle(active).attr("aria-hidden", active ? "false" : "true");
		});
	}
	$(document).on("change", ".jluxe-announcement-mode", syncAnnouncementMode);
	syncAnnouncementMode();

	// Active mobile-nav editor: hidden controls remain enabled and are saved too.
	function syncMobileNavEditor() {
		var variant = $("#jluxe-mobile-nav-variant").val() === "floating" ? "floating" : "classic";
		$("[data-mobile-nav-editor]").each(function () {
			var active = $(this).attr("data-mobile-nav-editor") === variant;
			$(this).prop("hidden", !active);
		});
		$("[data-mobile-nav-editor-status]").text(variant === "floating"
			? "در حال ویرایش نوار شناور هستید؛ تغییر آیکون این بخش روی نوار شناور سایت اعمال می‌شود."
			: "در حال ویرایش نوار تمام‌عرض هستید؛ تغییر آیکون این بخش روی نوار تمام‌عرض سایت اعمال می‌شود.");
	}
	$(document).on("change", "#jluxe-mobile-nav-variant", syncMobileNavEditor);
	syncMobileNavEditor();

	// لینکِ دستی فقط وقتی لازم است که عملکردِ آیتم روی «لینک دلخواه» باشد.
	function syncMobileNavActionFields(scope) {
		var $scope = scope ? $(scope) : $(document);
		$scope.find(".jluxe-mobile-nav-action").each(function () {
			var $action = $(this);
			var isCustomLink = $action.val() === "link";
			var $options = $action.closest(".jluxe-repeater-item").find("[data-mobile-nav-link-options]").first();
			$options.toggle(isCustomLink).attr("aria-hidden", isCustomLink ? "false" : "true");
		});
	}
	$(document).on("change", ".jluxe-mobile-nav-action", function () {
		syncMobileNavActionFields($(this).closest(".jluxe-repeater-item"));
	});
	syncMobileNavActionFields(document);

	// ===================================================================
	// Repeater عمومی (اسلایدهای هیرو، آیتم‌های دسته‌بندی و هر لیست پویای
	// مشابه دیگه) — افزودن/حذف ردیف + renumber کردن index داخل name="...".
	// مستقل از renumberHomepageSections پایین (چون فقط بخش [group][N] رو
	// عوض می‌کنه، نه [sections][N] رو)، پس با جابه‌جایی/افزودن بخشِ بیرونی
	// تداخل نداره.
	// ===================================================================
	$(document).on("click", ".jluxe-repeater-add", function () {
		// find/first (نه children) عمداً غلطه وقتی repeater تودرتو داریم (مثلاً
		// ستون‌های فوتر که هرکدوم خودش یک repeaterِ لینکِ جداگونه داره): چون
		// find همه‌ی نوادگان رو می‌گرده، اگه از قبل حداقل یک آیتم به لیستِ
		// بیرونی اضافه شده باشه، اولین .jluxe-repeater-list که پیدا می‌کنه
		// می‌تونه لیستِ تودرتوی داخل همون آیتم باشه نه لیستِ خودِ این repeater.
		// چون ساختار همیشه «.jluxe-repeater > .jluxe-repeater-list» است (فرزند
		// مستقیم)، children اینجا درسته.
		var $repeater = $(this).closest(".jluxe-repeater");
		var $list = $repeater.children(".jluxe-repeater-list").first();
		var $tpl = $repeater.children(".jluxe-repeater-template").first();
		var max = parseInt($repeater.data("max"), 10) || 0;
		if (max && $list.children(".jluxe-repeater-item").length >= max) {
			return;
		}
		if (!$list.length || !$tpl.length) {
			return;
		}
		var $newItem = $($.parseHTML($.trim($tpl.html())));
		// تمپلیت یک HTML استاتیکِ سمت سرور با idهای ثابته (چون فقط یک بار
		// رندر شده)؛ اگه توی همون session چندبار «افزودن» بزنی، هر کپی همون
		// id رو داره — برای فیلد رسانه (jluxe_render_media_field) این باعث
		// می‌شه دکمه‌ی ردیف دوم به‌اشتباه روی input ردیف اول بنویسه. این‌جا
		// برای هر ردیف تازه یک id واقعاً یکتا می‌سازیم.
		$newItem.find(".jluxe-media-field").each(function () {
			var $field = $(this);
			var $hidden = $field.find('input[type="hidden"]').first();
			var uniqueId = "jluxe-media-" + Date.now() + "-" + Math.floor(Math.random() * 100000);
			$hidden.attr("id", uniqueId);
			$field.find(".jluxe-media-select, .jluxe-media-remove").attr("data-target", uniqueId);
		});
		$list.append($newItem);
		initAdminSection($newItem);
		$(document).trigger('jluxe:repeater-added', [$newItem.get(0)]);
		renumberRepeater($list);
		// اگه این ریپیتر داخلِ یک بخشِ صفحه‌ی اصلیه که همین الان (بدون رفرش)
		// اضافه شده، تمپلیتِ ردیفِ جدید هنوز placeholder ایندکسِ بخش رو داره
		// (چون renumberHomepageSections موقعِ افزودنِ خودِ بخش فقط فیلدهای
		// همون‌موقع‌موجود رو اصلاح می‌کنه، نه محتوای متنیِ خامِ تمپلیتِ
		// ریپیترِ تودرتو که تازه از توش کپی گرفتیم) — باگِ واقعیِ گزارش‌شده:
		// افزودنِ یک آیتم به ریپیترِ تودرتوی یک بخشِ تازه‌افزوده، name اش رو
		// با «__INDEX__» به‌جای شماره‌ی واقعیِ بخش ذخیره می‌کرد. صدازدنِ دوباره‌ی
		// این‌جا (idempotent و امن، حتی وقتی صفحه اصلاً هومپیج‌بیلدر نداره)
		// همیشه همه‌چی رو با شماره‌ی واقعیِ فعلی هماهنگ نگه می‌داره.
		if (typeof renumberHomepageSections === "function") {
			renumberHomepageSections();
		}
		notifyFieldChange($list);
	});

	$(document).on("click", ".jluxe-repeater-remove", function (event) {
		event.preventDefault();
		var $repeater = $(this).closest(".jluxe-repeater");
		var $list = $(this).closest(".jluxe-repeater-list");
		var min = parseInt($repeater.data("min"), 10) || 0;
		if (min && $list.children(".jluxe-repeater-item").length <= min) {
			window.alert("حداقل " + min + " ردیف برای این بخش لازم است.");
			return;
		}
		if (!confirm("این ردیف حذف بشه؟")) {
			return;
		}
		$(this).closest(".jluxe-repeater-item").remove();
		renumberRepeater($list);
		notifyFieldChange($list);
	});

	$(".jluxe-repeater-list").each(function () {
		if ($(this).closest(".jluxe-repeater").data("sortable") === false) {
			return;
		}
		$(this).sortable({
			handle: ".jluxe-repeater-handle",
			axis: "y",
			update: function () {
				renumberRepeater($(this));
			},
		});
	});

	function renumberRepeater($list) {
		var group = $list.data("group");
		if (!group) {
			return;
		}
		var re = new RegExp("\\[" + group + "\\]\\[[^\\]]*\\]");
		$list.children(".jluxe-repeater-item").each(function (index) {
			$(this)
				.find("[name]")
				.each(function () {
					var name = $(this).attr("name");
					var renamed = name.replace(re, "[" + group + "][" + index + "]");
					$(this).attr("name", renamed);
				});
			$(this)
				.find(".jluxe-repeater-index")
				.text(index + 1);
		});
	}

	// ===================================================================
	// منوی هدر — هر کارت یک آیتم کامل (همراه با شناسه و تمام زیرمنوهاست).
	// بعد از هر جابه‌جایی، فقط شماره‌ی [items][N] بازنویسی می‌شه تا آرایه‌ی
	// ارسال‌شده با ترتیبِ روی صفحه یکی باشه و فیلدهای تو‌در‌تو کنار آیتم بمانند.
	// ===================================================================
	function headerNavPersianNumber(value) {
		var digits = "۰۱۲۳۴۵۶۷۸۹";
		return String(value).replace(/[0-9]/g, function (digit) {
			return digits.charAt(parseInt(digit, 10));
		});
	}

	function renumberHeaderNavItems($list, $movedItem, announce) {
		var $items = $list.children(".jluxe-header-nav-item");
		$items.each(function (index) {
			var $item = $(this);
			var number = headerNavPersianNumber(index + 1);
			$item.find("[name]").each(function () {
				var $field = $(this);
				var name = $field.attr("name") || "";
				var renamed = name.replace(/(\[items\])\[[^\]]*\]/, "$1[" + index + "]");
				if (renamed !== name) {
					$field.attr("name", renamed);
				}
			});

			$item.find(".jluxe-header-nav-item__number").text("آیتم " + number);
			var label = $.trim(String($item.find("[data-jluxe-header-nav-label]").first().val() || ""));
			$item.find("[data-jluxe-header-nav-title]").text(label || "بدون عنوان");
			$item.find(".jluxe-header-nav-item__controls").attr("aria-label", "کنترل ترتیب آیتم " + number);
			$item.find(".jluxe-header-nav-item__drag")
				.attr("title", "برای کشیدن و جابه‌جایی آیتم " + number)
				.attr("aria-label", "دستگیرهٔ جابه‌جایی آیتم " + number);
			$item.find(".jluxe-header-nav-item__move-up")
				.prop("disabled", index === 0)
				.attr("title", "انتقال به بالا")
				.attr("aria-label", "انتقال آیتم " + number + " به بالا");
			$item.find(".jluxe-header-nav-item__move-down")
				.prop("disabled", index === $items.length - 1)
				.attr("title", "انتقال به پایین")
				.attr("aria-label", "انتقال آیتم " + number + " به پایین");
		});

		if (announce && $movedItem && $movedItem.length) {
			var newIndex = $items.index($movedItem);
			var movedLabel = $.trim(String($movedItem.find("[data-jluxe-header-nav-label]").first().val() || ""));
			$list.closest("form").find("[data-jluxe-header-nav-live]").first().text(
				"ترتیب منوی هدر تغییر کرد. «" + (movedLabel || "بدون عنوان") + "» اکنون آیتم " + headerNavPersianNumber(newIndex + 1) + " است."
			);
		}
	}

	$(".jluxe-header-nav-list").each(function () {
		var $list = $(this);
		renumberHeaderNavItems($list);
		$list.sortable({
			items: "> .jluxe-header-nav-item",
			handle: ".jluxe-header-nav-item__drag",
			axis: "y",
			// jQuery UI به‌طور پیش‌فرض دکمه‌ها را از شروع drag مستثنا می‌کند؛
			// این‌جا دستگیره خودش دکمه‌ی قابل‌دسترسی است، پس فقط فیلدهای فرم cancel شوند.
			cancel: "input,textarea,select,option",
			distance: 5,
			update: function (event, ui) {
				renumberHeaderNavItems($(this), ui.item, true);
			},
		});
		$list.closest("form").on("submit", function () {
			renumberHeaderNavItems($list);
		});
	});

	$(document).on("click", ".jluxe-header-nav-item__move-up", function (event) {
		event.preventDefault();
		var $item = $(this).closest(".jluxe-header-nav-item");
		var $previous = $item.prev(".jluxe-header-nav-item");
		if (!$previous.length) return;
		var $list = $item.parent();
		$item.insertBefore($previous);
		renumberHeaderNavItems($list, $item, true);
		var $focusButton = $item.find(".jluxe-header-nav-item__move-up");
		if ($focusButton.prop("disabled")) $focusButton = $item.find(".jluxe-header-nav-item__move-down");
		$focusButton.trigger("focus");
	});

	$(document).on("click", ".jluxe-header-nav-item__move-down", function (event) {
		event.preventDefault();
		var $item = $(this).closest(".jluxe-header-nav-item");
		var $next = $item.next(".jluxe-header-nav-item");
		if (!$next.length) return;
		var $list = $item.parent();
		$item.insertAfter($next);
		renumberHeaderNavItems($list, $item, true);
		var $focusButton = $item.find(".jluxe-header-nav-item__move-down");
		if ($focusButton.prop("disabled")) $focusButton = $item.find(".jluxe-header-nav-item__move-up");
		$focusButton.trigger("focus");
	});

	$(document).on("input change", "[data-jluxe-header-nav-label]", function () {
		var $item = $(this).closest(".jluxe-header-nav-item");
		var label = $.trim(String($(this).val() || ""));
		$item.find("[data-jluxe-header-nav-title]").text(label || "بدون عنوان");
	});

	// ===================================================================
	// هومپیج بیلدر — drag&drop، افزودن/حذف/تکثیر بخش، renumber ایندکس‌ها
	// قبل از هر submit تا name="homepage[sections][N][...]" با ترتیب واقعیِ
	// نمایش‌داده‌شده یکی بمونه (وگرنه بعد از جابه‌جایی، ترتیبِ ذخیره‌شده
	// همون ترتیب قدیمی می‌مونه چون ایندکس در name عوض نشده).
	// ===================================================================
	function syncBannerCustomAspectFields($root) {
		var $scope = $root && $root.length ? $root : $(document);
		$scope.find("[data-jluxe-custom-aspect]").each(function () {
			var $fields = $(this);
			var modeKey = $fields.attr("data-jluxe-custom-aspect") === "mobile" ? "mobile_aspect" : "desktop_aspect";
			var $item = $fields.closest(".jluxe-hb-banner-item, .jluxe-hb-section, .jvb-section, form");
			var mode = $item.find('select[name$="[' + modeKey + ']"]').val();
			$fields.prop("hidden", mode !== "custom");
		});
	}
	$(document).on("change", 'select[name$="[desktop_aspect]"], select[name$="[mobile_aspect]"]', function () {
		syncBannerCustomAspectFields($(this).closest(".jluxe-hb-banner-item, .jluxe-hb-section, .jvb-section, form"));
	});
	syncBannerCustomAspectFields($(document));

	var $hbList = $("#jluxe-hb-sections");
	if ($hbList.length) {

		$hbList.sortable({
			handle: ".jluxe-hb-handle",
			axis: "y",
			update: function () {
				renumberHomepageSections();
				syncHomepageSections();
			},
		});

		$(document).on("click", ".jluxe-hb-expand-all", function () {
			$hbList.children(".jluxe-hb-section").children(".jluxe-hb-section-details").prop("open", true);
		});
		$(document).on("click", ".jluxe-hb-collapse-all", function () {
			$hbList.children(".jluxe-hb-section").children(".jluxe-hb-section-details").prop("open", false);
		});
		$(document).on("input change", "#jluxe-hb-sections [name]", function () {
			if (/\[(enabled|title)\]$/.test(this.name || "")) syncHomepageSectionSummaries();
		});

		// هدرِ هر بخش الان <summary> یک <details> اکاردونیه (برای جلوگیری از
		// طول زیاد صفحه) — بدون این خط، کلیک روی چک‌باکس «فعال»/دکمه‌ی
		// تکثیر/حذف/دستگیره‌ی جابه‌جایی هم به‌عنوان اثر جانبیِ رفتار بومیِ
		// <summary> باعث باز/بسته‌شدن اکاردیون می‌شد.
		$(document).on("click", ".jluxe-hb-enabled, .jluxe-hb-move-up, .jluxe-hb-move-down, .jluxe-hb-duplicate, .jluxe-hb-remove, .jluxe-hb-handle", function (event) {
			event.stopPropagation();
		});

		$(document).on("click", ".jluxe-hb-move-up, .jluxe-hb-move-down", function () {
			var $button = $(this);
			var $item = $button.closest(".jluxe-hb-section");
			var movingUp = $button.hasClass("jluxe-hb-move-up");
			var $neighbor = movingUp ? $item.prev(".jluxe-hb-section") : $item.next(".jluxe-hb-section");
			if (!$neighbor.length) return;
			if (movingUp) $item.insertBefore($neighbor);
			else $item.insertAfter($neighbor);
			renumberHomepageSections();
			syncHomepageSections();
			var $focus = $item.find(movingUp ? ".jluxe-hb-move-up" : ".jluxe-hb-move-down");
			if ($focus.prop("disabled")) $focus = $item.find(movingUp ? ".jluxe-hb-move-down" : ".jluxe-hb-move-up");
			$focus.trigger("focus");
		});

		$(document).on("click", ".jluxe-hb-remove", function () {
			if (!confirm("این بخش حذف بشه؟")) {
				return;
			}
			$(this).closest(".jluxe-hb-section").remove();
			renumberHomepageSections();
			syncHomepageSections();
		});

		$(document).on("click", ".jluxe-hb-duplicate", function () {
			var $clone = $(this).closest(".jluxe-hb-section").clone();
			$(this).closest(".jluxe-hb-section").after($clone);
			assignUniqueSectionIds($clone);
			assignUniqueMediaFieldIds($clone);
			syncCategoryShowcaseFields($clone);
			syncBrandCampaignEditors($clone);
			$(document.body).trigger("wc-enhanced-select-init");
			renumberHomepageSections();
			syncHomepageSections();
		});

		$("#jluxe-hb-add").on("click", function () {
			var type = $("#jluxe-hb-add-type").val();
			var templateEl = document.querySelector('#jluxe-hb-templates template[data-hb-template="' + type + '"]');
			if (!templateEl) {
				return;
			}
			// <template>.content یک DocumentFragmentِ جداست، نه رشته‌ی HTML —
			// باید clone بشه و مستقیم append بشه (نه .html()/رشته‌سازی، که
			// معنای اون فرگمنت رو از دست می‌ده).
			var sectionFragment = templateEl.content.cloneNode(true);
			var $newSection = $(sectionFragment.firstElementChild);
			$hbList.append(sectionFragment);
			assignUniqueSectionIds($newSection);
			assignUniqueMediaFieldIds($newSection);
			syncCategoryShowcaseFields($newSection);
			syncBrandCampaignEditors($newSection);
			$(document.body).trigger("wc-enhanced-select-init");
			renumberHomepageSections();
			syncHomepageSections();
		});
		syncHomepageSections();
	}

	function syncHomepageSections() {
		syncHomepageMoveButtons();
		syncHomepageSectionSummaries();
	}

	function syncHomepageMoveButtons() {
		$hbList.children(".jluxe-hb-section").each(function (index, element) {
			var $item = $(element);
			$item.find(".jluxe-hb-move-up").prop("disabled", 0 === index);
			$item.find(".jluxe-hb-move-down").prop("disabled", index === $hbList.children(".jluxe-hb-section").length - 1);
		});
	}

	function syncHomepageSectionSummaries() {
		var $sections = $hbList.children(".jluxe-hb-section");
		var activeCount = 0;
		var formatNumber = function (value) { return new Intl.NumberFormat("fa-IR").format(value); };
		$sections.each(function (index, element) {
			var $section = $(element);
			var enabled = $section.find(".jluxe-hb-enabled input").prop("checked") === true;
			if (enabled) activeCount++;
			$section.attr("data-hb-enabled", enabled ? "true" : "false");
			$section.find("[data-hb-index]").text(formatNumber(index + 1));
			$section.find("[data-hb-state]").text(enabled ? "فعال" : "غیرفعال");
			var idName = $section.children('input[name$="[id]"]').first().attr("name") || "";
			var titleName = idName.replace(/\[id\]$/, "[title]");
			var title = "";
			if (titleName) {
				$section.find("[name]").each(function () {
					if ($(this).attr("name") === titleName) {
						title = $.trim(String($(this).val() || ""));
						return false;
					}
				});
			}
			$section.find("[data-hb-title-preview]").text(title).prop("hidden", !title);
		});
		var countLabel = $sections.length
			? formatNumber(activeCount) + " فعال از " + formatNumber($sections.length) + " سکشن"
			: "هنوز سکشنی اضافه نشده است";
		$('[data-hb-section-count]').text(countLabel);
	}

	function assignUniqueSectionIds($scope) {
		if (!$scope || !$scope.length) return;
		var used = Object.create(null);
		$("#jluxe-hb-sections input[name$='[id]']").each(function () {
			var value = String($(this).val() || "");
			if (value) used[value] = true;
		});
		function freshId() {
			var id;
			do {
				id = "sec-" + Date.now() + "-" + Math.floor(Math.random() * 1000000000);
			} while (used[id]);
			used[id] = true;
			return id;
		}
		$scope.find("input[name$='[id]']").addBack("input[name$='[id]']").each(function () {
			$(this).val(freshId());
		});
		$scope.find("input[name$='[children_json]']").each(function () {
			try {
				var children = JSON.parse($(this).val() || "[]");
				function renewNestedIds(items) {
					if (!Array.isArray(items)) return;
					items.forEach(function (item) {
						if (!item || typeof item !== "object") return;
						item.id = freshId();
						renewNestedIds(item.children);
					});
				}
				renewNestedIds(children);
				$(this).val(JSON.stringify(children));
			} catch (e) {
				// Invalid builder JSON will still be rejected by the server sanitizer.
			}
		});
	}

	function renumberHomepageSections() {
		$hbList.find(".jluxe-hb-section").each(function (index) {
			$(this)
				.find("[name]")
				.each(function () {
					var name = $(this).attr("name");
					var renamed = name.replace(/homepage\[sections\]\[[^\]]*\]/, "homepage[sections][" + index + "]");
					$(this).attr("name", renamed);
				});
		});
	}

	// ===================================================================
	// پیش‌نمایشِ زنده‌ی چیدمانِ «کلاژ بنر» — با تعویضِ select چیدمانِ
	// دسکتاپ، شکلِ واقعیِ grid رو (بدونِ رفرشِ صفحه) عوض می‌کنه؛ تعریفِ
	// همه‌ی فرمت‌ها از data-collage-layouts (که PHP همون تعریفِ واحدِ
	// jluxe_hb_collage_desktop_layouts() رو به JSON تبدیل کرده) خونده
	// می‌شه — نه یک کپیِ جداگانه‌ی این داده‌ها این‌جا در JS.
	// ===================================================================
	$(document).on("change", 'select[name*="[desktop_layout]"]', function () {
		var $select = $(this);
		var $preview = $select.closest(".jluxe-hb-section-body").find("[data-jluxe-collage-preview]").first();
		if (!$preview.length) {
			return;
		}
		var layouts;
		try {
			layouts = JSON.parse($preview.attr("data-collage-layouts"));
		} catch (e) {
			return;
		}
		var def = layouts[$select.val()];
		if (!def) {
			return;
		}
		$preview.css({
			gridTemplateColumns: def.columns,
			gridTemplateRows: def.rows,
			gridTemplateAreas: def.areas.map(function (row) { return '"' + row + '"'; }).join(" "),
			height: def.height,
		});
		$preview.find(".jxc-admin-slot").each(function (index) {
			var $slot = $(this);
			var inUse = index + 1 <= def.slot_count;
			$slot.css({ gridArea: "s" + (index + 1), display: inUse ? "" : "none" });
		});
	});

	/**
	 * فیلد‌های شرطی — یک select با data-jluxe-toggle-id="X" مقدارش رو با
	 * هر container ای که data-jluxe-show-if="X:value" داره مقایسه می‌کنه؛
	 * فقط اونی که value برابره نشون داده می‌شه (بقیه hidden). برای «منبع
	 * محصولات» در بخش «محصولات پرفروش» استفاده می‌شه (دسته/برند/دستی) ولی
	 * عمداً generic نوشته شده تا بخش‌های بعدی هم بتونن ازش استفاده کنن.
	 */
	function applyConditionalFields() {
		$("[data-jluxe-toggle-id]").each(function () {
			var id = $(this).data("jluxe-toggle-id");
			var val = $(this).val();
			$('[data-jluxe-show-if^="' + id + ':"]').each(function () {
				var cond = String($(this).data("jluxe-show-if")).split(":")[1];
				$(this).toggle(cond === val);
			});
		});
	}
	$(document).on("change", "[data-jluxe-toggle-id]", applyConditionalFields);
	applyConditionalFields();

	function syncBrandCampaignEditors($scope) {
		var $root = $scope && $scope.length ? $scope : $(document);
		$root.find(".jluxe-brand-video-campaign-admin").addBack(".jluxe-brand-video-campaign-admin").each(function () {
			var $card = $(this);
			$card.find("[data-jluxe-bvc-target-select]").each(function () {
				var select = this;
				var value = $(select).val();
				var toggleId = $(select).attr("data-jluxe-bvc-target-select");
				$card.find('[data-jluxe-bvc-for="' + toggleId + '"]').each(function () {
					$(this).prop("hidden", $(this).attr("data-jluxe-bvc-target") !== value);
				});
			});
			$card.find("[data-jluxe-bvc-media-select]").each(function () {
				var select = this;
				var value = $(select).val();
				var toggleId = $(select).attr("data-jluxe-bvc-media-select");
				var $field = $card.find('[data-jluxe-bvc-media-for="' + toggleId + '"]');
				$field.find(".jluxe-media-select").attr("data-library-type", value).data("libraryType", value);
				$field.find(".jluxe-media-select").text("video" === value ? "انتخاب ویدیو" : "انتخاب تصویر یا GIF");
				$card.find('[data-jluxe-bvc-media-poster="' + toggleId + '"]').prop("hidden", "video" !== value);
				$card.find('[data-jluxe-bvc-fit-for="' + toggleId + '"]').prop("hidden", "image" !== value);
			});
		});
	}
	$(document).on("change", "[data-jluxe-bvc-target-select], [data-jluxe-bvc-media-select]", function () {
		syncBrandCampaignEditors($(this).closest(".jluxe-brand-video-campaign-admin"));
	});
	$(document).on("input change", "[data-jluxe-bvc-bg-picker]", function () {
		var $valueInput = $(this).closest(".jluxe-brand-video-campaign-admin").find("[data-jluxe-bvc-bg-value]");
		$valueInput.val($(this).val());
		notifyFieldChange($valueInput);
	});
	$(document).on("click", "[data-jluxe-bvc-bg-reset]", function () {
		var $card = $(this).closest(".jluxe-brand-video-campaign-admin");
		var sectionColor = $card.closest(".jluxe-hb-section").find('input[name$="[background_color]"]').first().val();
		var $valueInput = $card.find("[data-jluxe-bvc-bg-value]");
		$valueInput.val("");
		$card.find("[data-jluxe-bvc-bg-picker]").val(sectionColor || $(this).attr("data-section-color") || "#7E0820");
		notifyFieldChange($valueInput);
	});
	syncBrandCampaignEditors($(document));

	function assignUniqueMediaFieldIds($scope) {
		if (!$scope || !$scope.length) return;
		$scope.find(".jluxe-media-field").each(function () {
			var $field = $(this);
			var $hidden = $field.find('input[type="hidden"]').first();
			var uniqueId = "jluxe-media-" + Date.now() + "-" + Math.floor(Math.random() * 100000);
			$hidden.attr("id", uniqueId);
			$field.find(".jluxe-media-select, .jluxe-media-remove").attr("data-target", uniqueId);
		});
	}

	function syncCategoryShowcaseFields($scope) {
		if (!$scope || !$scope.length) return;

		var $items = $scope.find(".jluxe-category-showcase-item");
		if ($scope.is(".jluxe-category-showcase-item")) $items = $items.add($scope);
		$items.each(function () {
			var $item = $(this);
			var mode = $item.find('select[name$="[mode]"]').val() || "category";
			$item.find("[data-showcase-mode]").each(function () {
				var $field = $(this);
				var active = $field.attr("data-showcase-mode") === mode;
				$field.toggle(active).attr("aria-hidden", active ? "false" : "true");
			});
		});

		var $sections = $scope.find('.jluxe-hb-section[data-type="category_showcase"]');
		if ($scope.is('.jluxe-hb-section[data-type="category_showcase"]')) $sections = $sections.add($scope);
		if (!$sections.length) $sections = $scope.closest('.jluxe-hb-section[data-type="category_showcase"]');
		$sections.each(function () {
			var $section = $(this);
			var frameMode = $section.find('select[name$="[image_frame_mode]"]').val() || "none";
			$section.find("[data-showcase-frame-mode]").each(function () {
				var $field = $(this);
				var active = $field.attr("data-showcase-frame-mode") === frameMode;
				$field.toggle(active).attr("aria-hidden", active ? "false" : "true");
			});
		});
	}
	$(document).on("change", ".jluxe-category-showcase-item select[name$=\"[mode]\"]", function () {
		syncCategoryShowcaseFields($(this).closest(".jluxe-category-showcase-item"));
	});
	$(document).on("change", '.jluxe-hb-section[data-type="category_showcase"] select[name$="[image_frame_mode]"]', function () {
		syncCategoryShowcaseFields($(this).closest('.jluxe-hb-section[data-type="category_showcase"]'));
	});
	syncCategoryShowcaseFields($(document));

	// ===================================================================
	// پیش‌تنظیم سریع ارائه‌دهندهٔ AI + تست زنده اتصال (حتی قبل از ذخیره)
	// ===================================================================
	$(document).on("change", "#jluxe-ai-preset", function () {
		var preset = $(this).val();
		if (!preset) {
			return;
		}
		var presets = {
			gapgpt:     { provider: "gapgpt",    baseUrl: "",                                                    model: "gpt-4o-mini" },
			openai:     { provider: "openai",    baseUrl: "",                                                    model: "gpt-4o-mini" },
			gemini:     { provider: "custom",    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-2.5-flash" },
			openrouter: { provider: "custom",    baseUrl: "https://openrouter.ai/api/v1",                        model: "openai/gpt-4o-mini" },
			avalai:     { provider: "custom",    baseUrl: "https://api.avalai.ir/v1",                            model: "gpt-4o-mini" },
			anthropic:  { provider: "anthropic", baseUrl: "",                                                    model: "claude-sonnet-4-5" }
		};
		var cfg = presets[preset];
		if (!cfg) {
			return;
		}
		$("#jluxe-ai-provider").val(cfg.provider).trigger("change");
		$("#jluxe-ai-baseurl").val(cfg.baseUrl);
		$("#jluxe-ai-model").val(cfg.model);
	});

	$(document).on("click", "#jluxe-ai-test-conn", function () {
		var $btn = $(this);
		var $res = $("#jluxe-ai-test-res");
		if (typeof window.jluxeSettingsAdmin === "undefined" || typeof window.ajaxurl === "undefined") {
			return;
		}
		var payload = {
			action: "jluxe_ai_test_connection",
			nonce: window.jluxeSettingsAdmin.aiTestNonce,
			provider: $("#jluxe-ai-provider").val() || "",
			base_url: $("#jluxe-ai-baseurl").val() || "",
			model: $("#jluxe-ai-model").val() || "",
			max_tokens: $("#jluxe-ai-tokens").val() || "",
			reasoning_effort: $('select[name="ai_assistant[reasoning_effort]"]').val() || ""
		};
		var $keyInput = $("#jluxe-ai-key");
		if ($keyInput.length && !$keyInput.prop("disabled")) {
			var enteredKey = $.trim($keyInput.val() || "");
			if (enteredKey) {
				payload.api_key = enteredKey;
			}
		}
		$btn.prop("disabled", true);
		$res.css("color", "#1d2327").text("⏳ در حال تست…");
		$.ajax({
			url: window.ajaxurl,
			method: "POST",
			data: payload,
		})
			.done(function (response) {
				if (response && response.success) {
					$res.css("color", "#067d3a").text("✅ موفق (" + response.data.ms + "ms): " + (response.data.message || ""));
				} else {
					var message = response && response.data && response.data.message ? response.data.message : "خطا";
					$res.css("color", "#b32d2e").text("❌ " + message);
				}
			})
			.fail(function () {
				$res.css("color", "#b32d2e").text("❌ خطای ارتباط با سرور");
			})
			.always(function () {
				$btn.prop("disabled", false);
			});
	});

	function initAdminSection($scope) {
		var $root = $scope && $scope.length ? $scope : $(document);
		assignUniqueMediaFieldIds($root);
		initColorPickers($root);
		initSelectWidgets($root);
		applyConditionalFields();
		syncBannerCustomAspectFields($root);
		syncCategoryShowcaseFields($root);
		syncBrandCampaignEditors($root);
	}
	window.jluxeInitAdminSection = initAdminSection;

});

// ===================================================================
// نمادهای سایت — مستقل از custom-list عمومی.
// این بخش عمداً Vanilla JS است تا خرابی هر اسکریپت دیگر پنل، دکمه‌های
// اینماد/نمادها را از کار نیندازد.
//
// باگِ واقعیِ گزارش‌شده («دکمه افزودن آیتم جدید کار نمی‌کنه»، و بعد
// «اصلا ذخیره نمی‌شه»): این کامنت از اول هم می‌گفت این بخش عمداً باید
// مستقل از بقیه‌ی اسکریپت باشه، ولی توی کد واقعاً این‌طور نبود — این کل
// IIFE به‌طور تصادفی داخلِ همون jQuery(function($){...}) بزرگِ بالا
// (که خودش شاملِ color-picker، Media Uploader، هومپیج‌بیلدر و غیره است)
// تعریف شده بود، نه بعد از بسته‌شدنش. یعنی اگه هر جای دیگه‌ای از اون
// تابعِ بزرگ (مثلاً initِ رنگ‌ها یا هر بخشِ دیگه‌ی پنل) قبل از رسیدن به
// این‌جا خطا می‌داد، اجرا همون‌جا متوقف می‌شد و اصلاً به ثبتِ
// event listenerهای «افزودن»/«حذف»/سینک با فرم نمی‌رسید — نه فقط دکمه
// کار نمی‌کرد، بلکه سینکِ قبل از submit هم اصلاً ثبت نمی‌شد، برای همینه
// که محتوای واقعاً واردشده هیچ‌وقت به فیلدِ JSON نمی‌رسید و «ذخیره
// نمی‌شد». راه‌حل: این IIFE رو واقعاً بعد از بسته‌شدنِ اون تابعِ بزرگ
// (نه داخلش) اجرا می‌کنیم تا هر اتفاقی برای بقیه‌ی پنل بیفته، این بخش
// همیشه کار کنه.
// ===================================================================
(function () {
	function getEditorJson(editor) {
		var jsonField = editor.closest('td') ? editor.closest('td').querySelector('textarea.jluxe-site-badges-json') : null;
		if (!jsonField) return null;
		var items = [];
		var rows = editor.querySelectorAll('.jluxe-site-badges-items > .jluxe-site-badge-item');
		rows.forEach(function (row) {
			var htmlField = row.querySelector('.field-html');
			var linkField = row.querySelector('.field-link');
			var html = htmlField ? htmlField.value : '';
			var link = linkField ? linkField.value : '';
			if (html.trim() !== '' || link.trim() !== '') {
				items.push({ html: html, link: link });
			}
		});
		jsonField.value = JSON.stringify(items);
		return jsonField;
	}

	function syncAll() {
		document.querySelectorAll('[data-jluxe-site-badges]').forEach(getEditorJson);
	}

	document.addEventListener('click', function (event) {
		var addButton = event.target.closest('.jluxe-site-badge-add');
		if (addButton) {
			event.preventDefault();
			var editor = addButton.closest('[data-jluxe-site-badges]');
			if (!editor) return;
			var items = editor.querySelector('.jluxe-site-badges-items');
			var template = editor.querySelector('.jluxe-site-badge-template');
			if (!items || !template) return;
			var fragment = template.content ? template.content.cloneNode(true) : document.createRange().createContextualFragment(template.innerHTML);
			items.appendChild(fragment);
			var newItem = items.lastElementChild;
			if (newItem) {
				newItem.setAttribute('data-id', 'jluxe-badge-' + Date.now() + '-' + Math.floor(Math.random() * 100000));
				var focusField = newItem.querySelector('.field-link') || newItem.querySelector('.field-html');
				if (focusField) focusField.focus();
			}
			getEditorJson(editor);
			return;
		}

		var removeButton = event.target.closest('.jluxe-site-badge-item .jluxe-site-badge-remove');
		if (removeButton) {
			event.preventDefault();
			var editor = removeButton.closest('[data-jluxe-site-badges]');
			var row = removeButton.closest('.jluxe-site-badge-item');
			if (row) row.remove();
			if (editor) getEditorJson(editor);
		}
	});

	document.addEventListener('input', function (event) {
		if (event.target.matches('[data-jluxe-site-badges] .field-html, [data-jluxe-site-badges] .field-link')) {
			var editor = event.target.closest('[data-jluxe-site-badges]');
			if (editor) getEditorJson(editor);
		}
	});

	document.addEventListener('change', function (event) {
		if (event.target.matches('[data-jluxe-site-badges] .field-html, [data-jluxe-site-badges] .field-link')) {
			var editor = event.target.closest('[data-jluxe-site-badges]');
			if (editor) getEditorJson(editor);
		}
	});

	document.addEventListener('click', function (event) {
		var ratioButton = event.target.closest('[data-jb-ratio]');
		if (ratioButton && !document.getElementById('jluxe-builder2')) {
			var container = ratioButton.closest('.jluxe-hb-section');
			var ratios = container && container.querySelector('[name$="[column_ratios]"]');
			if (ratios) { ratios.value = ratioButton.dataset.jbRatio; var columns = container.querySelector('[name$="[columns]"]'); if (columns) { columns.value = ratioButton.dataset.jbRatio.split(',').length; columns.dispatchEvent(new Event('input', { bubbles: true })); columns.dispatchEvent(new Event('change', { bubbles: true })); } ratios.dispatchEvent(new Event('input', { bubbles: true })); ratios.dispatchEvent(new Event('change', { bubbles: true })); }
			return;
		}
		var reset = event.target.closest('[data-jb-reset-design]');
		if (!reset || document.getElementById('jluxe-builder2')) return;
		event.preventDefault();
		if (!window.confirm('تمام استایل‌های این بخش به حالت پیش‌فرض بازگردند؟')) return;
		var section = reset.closest('.jluxe-hb-section'); if (!section) return;
		var defaults = { surface_tone:'transparent', background_type:'solid', background:'', gradient_start:'', gradient_end:'', gradient_angle:'135', background_image_id:'0', background_image:'', background_size:'cover', background_position:'center', overlay_color:'', overlay_opacity:'0', text_color:'', heading_color:'', body_color:'', border_style:'none', border_width:'0', border_color:'', shadow:'none', width:'default', align:'start', animation:'none', animation_duration:'600', animation_delay:'0', anchor:'', class_name:'', padding:'0', mobile_padding:'0', margin_top:'0', margin_bottom:'0', radius:'0', font_size:'0', font_size_mobile:'0', font_weight:'0', line_height:'0', title_color:'', subtitle_color:'', decoration:'none', text_align:'start', max_width:'680', button_style:'primary', button_size:'medium', button_background:'', button_color:'', button_radius:'12', button_align:'start', button_icon:'none', min_height:'0', horizontal_align:'stretch', section_shadow:'default' };
		section.querySelectorAll('input,select,textarea').forEach(function (field) {
			var match = field.name && field.name.match(/\[([^\]]+)\]$/); if (!match) return;
			var key = match[1], isDesign = field.name.indexOf('[design]') >= 0;
			if (field.type === 'checkbox') { field.checked = false; return; }
			if (field.hasAttribute('data-jb-color-value')) { field.value = ''; return; }
			if (field.hasAttribute('data-jb-color')) { field.value = '#ffffff'; return; }
			if (field.hasAttribute('data-jb-color-alpha')) { field.value = '100'; return; }
			if (isDesign && field.name.indexOf('[radius_sides]') >= 0) { field.value = '0'; return; }
			if (isDesign && /\[(padding|margin)_(desktop|tablet|mobile)\]\[(top|right|bottom|left)\]$/.test(field.name)) { field.value = '0'; return; }
			if (Object.prototype.hasOwnProperty.call(defaults,key)) field.value = defaults[key];
			if (field.matches('[data-jb-background-id]')) field.value = '0';
			if (field.matches('[data-jb-background-url]')) field.value = '';
			field.dispatchEvent(new Event('input',{bubbles:true})); field.dispatchEvent(new Event('change',{bubbles:true}));
		});
		section.querySelectorAll('[data-jb-background-thumb]').forEach(function (image) { image.hidden = true; image.removeAttribute('src'); });
	});

	function classicJbSection(target) {
		return document.getElementById('jluxe-builder2') ? null : target.closest('.jluxe-hb-section, .jluxe-settings-page, form');
	}
	function classicJbEmit(field) {
		if (!field) return;
		field.dispatchEvent(new Event('input', { bubbles: true }));
		field.dispatchEvent(new Event('change', { bubbles: true }));
	}
	function classicJbSyncBackground(section) {
		var type = section.querySelector('[name$="[background_type]"]')?.value || 'solid';
		section.querySelectorAll('[data-jb-background-panel]').forEach(function (panel) { panel.hidden = panel.dataset.jbBackgroundPanel !== type; });
	}
	document.querySelectorAll('.jluxe-hb-section').forEach(classicJbSyncBackground);
	function classicJbSetColor(group, color, alpha, clear) {
		if (!group) return;
		var hidden = group.querySelector('[data-jb-color-value]'), picker = group.querySelector('[data-jb-color]'), opacity = group.querySelector('[data-jb-color-alpha]'), output = group.querySelector('output');
		if (picker && /^#[0-9a-f]{6}$/i.test(color)) picker.value = color;
		if (opacity) opacity.value = String(alpha);
		if (output) output.textContent = alpha + '%';
		if (hidden) {
			if (clear === true) { hidden.value = ''; classicJbEmit(hidden); return; }
			var rgb = color.match(/[a-f0-9]{2}/ig)?.map(function (pair) { return parseInt(pair, 16); }) || [255,255,255];
			hidden.value = alpha >= 100 ? color : 'rgba(' + rgb.join(',') + ',' + (alpha <= 0 ? '0' : (alpha / 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '')) + ')';
			classicJbEmit(hidden);
		}
	}
	document.addEventListener('input', function (event) {
		var field = event.target, section = classicJbSection(field);
		if (!section) return;
		if (field.matches('[data-jb-range],[data-jb-color-alpha]')) {
			var output = field.closest('label,fieldset')?.querySelector('output');
			if (output) output.textContent = field.value + (field.dataset.jbUnit || (field.hasAttribute('data-jb-color-alpha') ? '%' : ''));
		}
		if (field.matches('[data-jb-color],[data-jb-color-alpha]')) {
			var group = field.closest('.jvb-color-field'), picker = group?.querySelector('[data-jb-color]'), alpha = group?.querySelector('[data-jb-color-alpha]'), hidden = group?.querySelector('[data-jb-color-value]'), output = group?.querySelector('output');
			if (field.matches('[data-jb-color]') && alpha && Number(alpha.value) <= 0) { alpha.value = '100'; if (output) output.textContent = '100%'; }
			if (picker && alpha && hidden) classicJbSetColor(group, picker.value, Number(alpha.value));
		}
		if (field.matches('[data-jb-spacing-value]')) {
			var spacing = field.closest('[data-jb-spacing-link]'), panel = field.closest('[data-jb-spacing-panel]');
			if (spacing && spacing.dataset.linked !== 'false') (panel || spacing).querySelectorAll('[data-jb-spacing-value]').forEach(function (peer) { if (peer !== field) peer.value = field.value; });
		}
		if (field.matches('[data-jb-range]')) {
			var corners = field.closest('[data-jb-corners]');
			if (corners && corners.dataset.linked !== 'false') corners.querySelectorAll('[data-jb-range]').forEach(function (peer) { if (peer !== field) peer.value = field.value; });
		}
		if (field.matches('[name$="[background_type]"]')) classicJbSyncBackground(section);
	});
	document.addEventListener('change', function (event) {
		var field = event.target, section = classicJbSection(field);
		if (section && field.matches('[name$="[background_type]"]')) classicJbSyncBackground(section);
	});
	document.addEventListener('click', function (event) {
		var el = event.target.closest('button');
		if (!el || !classicJbSection(el)) return;
		if (el.matches('[data-jb-color-clear]')) { event.preventDefault(); classicJbSetColor(el.closest('.jvb-color-field'), '#ffffff', 0, true); return; }
		if (el.matches('[data-jb-color-swatch]')) { event.preventDefault(); classicJbSetColor(el.closest('.jvb-color-field'), el.dataset.jbColorSwatch, 100); return; }
		if (el.matches('[data-jb-gradient-preset]')) {
			event.preventDefault(); var values = el.dataset.jbGradientPreset.split(','), section = el.closest('.jluxe-hb-section');
			var start = section.querySelector('[name$="[gradient_start]"]'), end = section.querySelector('[name$="[gradient_end]"]'), angle = section.querySelector('[name$="[gradient_angle]"]');
			if (start && end && angle && values.length === 3) {
				classicJbSetColor(start.closest('.jvb-color-field'), values[0], 100); classicJbSetColor(end.closest('.jvb-color-field'), values[1], 100);
				angle.value = values[2]; classicJbEmit(angle); var type = section.querySelector('[name$="[background_type]"]'); if (type) { type.value = 'gradient'; classicJbEmit(type); }
			} return;
		}
		if (el.matches('[data-jb-background-media]')) {
			event.preventDefault(); if (!window.wp?.media) return;
			var panel = el.closest('[data-jb-background-panel="image"]'), picker = window.wp.media({ title: 'انتخاب تصویر پس‌زمینه', button: { text: 'استفاده از تصویر' }, library: { type: 'image' }, multiple: false });
			picker.on('select', function () {
				var image = picker.state().get('selection').first().toJSON(), id = panel.querySelector('[data-jb-background-id]'), url = panel.querySelector('[data-jb-background-url]'), thumb = panel.querySelector('[data-jb-background-thumb]');
				if (id) { id.value = image.id; classicJbEmit(id); } if (url) { url.value = image.url; classicJbEmit(url); }
				if (thumb) { thumb.src = image.sizes?.thumbnail?.url || image.url; thumb.hidden = false; }
				var type = panel.closest('.jluxe-hb-section').querySelector('[name$="[background_type]"]'); if (type) { type.value = 'image'; classicJbEmit(type); }
			}); picker.open(); return;
		}
		if (el.matches('[data-jb-background-clear]')) {
			event.preventDefault(); var imagePanel = el.closest('[data-jb-background-panel="image"]'), idField = imagePanel.querySelector('[data-jb-background-id]'), urlField = imagePanel.querySelector('[data-jb-background-url]'), image = imagePanel.querySelector('[data-jb-background-thumb]');
			if (idField) { idField.value = '0'; classicJbEmit(idField); } if (urlField) { urlField.value = ''; classicJbEmit(urlField); } if (image) { image.hidden = true; image.removeAttribute('src'); } return;
		}
		if (el.matches('[data-jb-spacing-device]')) {
			event.preventDefault(); var spacing = el.closest('[data-jb-spacing-link]'), device = el.dataset.jbSpacingDevice;
			spacing.querySelectorAll('[data-jb-spacing-device]').forEach(function (button) { button.setAttribute('aria-pressed', String(button === el)); });
			spacing.querySelectorAll('[data-jb-spacing-panel]').forEach(function (item) { item.hidden = item.dataset.jbSpacingPanel !== device; }); return;
		}
		if (el.matches('[data-jb-link-toggle]')) {
			var linked = el.closest('[data-jb-spacing-link],[data-jb-corners]');
			if (linked) {
				var enableLink = linked.dataset.linked === 'false'; linked.dataset.linked = String(enableLink); el.setAttribute('aria-pressed', String(enableLink));
				if (enableLink) { var panels = linked.matches('[data-jb-spacing-link]') ? linked.querySelectorAll('[data-jb-spacing-panel]') : [linked]; panels.forEach(function (panel) { var values = panel.querySelectorAll('[data-jb-spacing-value],[data-jb-range]'); if (values.length) Array.from(values).slice(1).forEach(function (field) { field.value = values[0].value; }); }); }
			} return;
		}
		if (el.matches('[data-jb-richtext-command]')) {
			event.preventDefault(); var editor = el.closest('.jvb-richtext-field')?.querySelector('[data-jb-richtext]'); if (!editor) return;
			var command = el.dataset.jbRichtextCommand, start = editor.selectionStart, end = editor.selectionEnd, selected = editor.value.slice(start, end) || 'متن', open = '', close = '';
			if (command === 'bold') { open = '<strong>'; close = '</strong>'; } else if (command === 'italic') { open = '<em>'; close = '</em>'; }
			else if (command === 'link') { var href = window.prompt('نشانی پیوند را وارد کنید:', 'https://'); if (!href) return; href = href.trim(); if (!/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(href)) href = 'https://' + href; open = '<a href="' + href.replace(/[&"<>]/g, function (ch) { return { '&':'&amp;', '"':'&quot;', '<':'&lt;', '>':'&gt;' }[ch]; }) + '">'; close = '</a>'; }
			else if (command === 'list') { open = '<ul>\n<li>'; close = '</li>\n</ul>';  } else return;
			editor.value = editor.value.slice(0, start) + open + selected + close + editor.value.slice(end); editor.focus(); editor.dispatchEvent(new Event('input', { bubbles: true })); editor.dispatchEvent(new Event('change', { bubbles: true })); return;
		}
	});
	document.addEventListener('submit', function (event) {
		var form = event.target;
		form.querySelectorAll('[data-jluxe-site-badges]').forEach(getEditorJson);
	});

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', syncAll);
	} else {
		syncAll();
	}
})();


/* Activate icon controls only on rows created after the visual builder inspector has initialized. */
(function(){var root=document.getElementById('jluxe-builder2');if(!root||!window.jQuery)return;window.jQuery(document).on('jluxe:repeater-added',function(event,item){if(!root.contains(item))return;item.querySelectorAll('[data-jb-icon-value]').forEach(function(input){input.disabled=false;});item.querySelectorAll('[data-jb-icon-fallback]').forEach(function(select){select.disabled=true;});if(typeof window.jluxeBuilder2SyncIconFieldPreviews==='function')window.jluxeBuilder2SyncIconFieldPreviews(item);});})();

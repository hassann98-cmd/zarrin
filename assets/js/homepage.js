/**
 * رفتار سمت کاربر برای بخش‌های تازه‌ی صفحه‌ی اصلی (استوری، اسلایدر بنر،
 * پنل‌های پیشنهادی). فقط روی front-page لود می‌شه (ببین
 * jluxe_enqueue_homepage_assets در inc/theme-settings-homepage.php).
 */
(function () {
	"use strict";

	/* ---------------------------------------------------------------
	 * استوری‌ها — کلیک روی آواتار، ویوئر تمام‌صفحه (عکس یا ویدیو) رو باز می‌کنه.
	 * ------------------------------------------------------------- */
	function initStories() {
		document.querySelectorAll("[data-jluxe-stories]").forEach(function (bar) {
			var viewer = bar.querySelector("[data-jluxe-story-viewer]");
			if (!viewer) return;
			var media = viewer.querySelector("[data-jluxe-story-media]");
			var titleEl = viewer.querySelector("[data-jluxe-story-title]");
			var closeBtn = viewer.querySelector("[data-jluxe-story-close]");
			var prevBtn = viewer.querySelector("[data-jluxe-story-prev]");
			var nextBtn = viewer.querySelector("[data-jluxe-story-next]");
			var progress = viewer.querySelector("[data-jluxe-story-progress]");
			var progressFill = viewer.querySelector("[data-jluxe-story-progress-fill]");
			var cta = viewer.querySelector("[data-jluxe-story-cta]");
			var items = Array.prototype.slice.call(bar.querySelectorAll("[data-jluxe-story-avatar]")).map(function (btn) {
				return {
					src: btn.getAttribute("data-src") || "",
					srcset: btn.getAttribute("data-srcset") || "",
					sizes: btn.getAttribute("data-sizes") || "",
					type: btn.getAttribute("data-media-type") || "image",
					title: btn.getAttribute("data-title") || "",
					link: btn.getAttribute("data-link") || "",
					buttonText: btn.getAttribute("data-button-text") || ""
				};
			});
			var activeIndex = -1;

			function close() {
				viewer.setAttribute("hidden", "");
				viewer.classList.remove("grid", "place-items-center");
				media.innerHTML = "";
				activeIndex = -1;
				document.body.style.overflow = "";
			}

			function show(index) {
				if (!items.length) return;
				activeIndex = (index + items.length) % items.length;
				var item = items[activeIndex];
				media.innerHTML = "";
				if (item.type === "video") {
					var video = document.createElement("video");
					video.src = item.src;
					video.controls = true;
					video.autoplay = true;
					video.playsInline = true;
					video.className = "max-h-[80vh] max-w-full rounded-xl";
					media.appendChild(video);
				} else {
					var img = document.createElement("img");
					img.src = item.src;
					if (item.srcset) img.srcset = item.srcset;
					if (item.sizes) img.sizes = item.sizes;
					img.alt = item.title;
					img.className = "max-h-[80vh] max-w-full rounded-xl object-contain";
					media.appendChild(img);
				}
				if (titleEl) titleEl.textContent = item.title;
				if (progress) progress.setAttribute("aria-valuenow", String(Math.round(((activeIndex + 1) / items.length) * 100)));
				if (progressFill) progressFill.style.width = (((activeIndex + 1) / items.length) * 100) + "%";
				if (cta) {
					if (item.link) {
						cta.href = item.link;
						cta.textContent = item.buttonText || "مشاهده محصول";
						cta.removeAttribute("hidden");
					} else {
						cta.setAttribute("hidden", "");
					}
				}
			}

			function open(index) {
				viewer.removeAttribute("hidden");
				viewer.classList.add("grid", "place-items-center");
				document.body.style.overflow = "hidden";
				show(index);
			}

			bar.querySelectorAll("[data-jluxe-story-avatar]").forEach(function (btn, index) {
				btn.addEventListener("click", function () { open(index); });
			});
			if (closeBtn) closeBtn.addEventListener("click", close);
			if (prevBtn) prevBtn.addEventListener("click", function () { if (activeIndex >= 0) show(activeIndex - 1); });
			if (nextBtn) nextBtn.addEventListener("click", function () { if (activeIndex >= 0) show(activeIndex + 1); });
			viewer.addEventListener("click", function (e) {
				if (e.target === viewer) close();
			});
			document.addEventListener("keydown", function (e) {
				if (viewer.hasAttribute("hidden")) return;
				if (e.key === "Escape") close();
				else if (e.key === "ArrowLeft") show(activeIndex + 1);
				else if (e.key === "ArrowRight") show(activeIndex - 1);
			});
		});
	}

	/* ---------------------------------------------------------------
	 * اسلایدر بنر + اسلایدر هیرو — چرخش خودکار + دکمه قبلی/بعدی + نقطه‌ها.
	 * هر دو از یک ساختار markup مشترک (data-jluxe-bs-*) استفاده می‌کنن؛
	 * فقط سلکتور ریشه فرق داره. مدت چرخش خودکار از data-autoplay-ms خودِ
	 * هر ریشه خونده می‌شه (پیش‌فرض ۵۰۰۰ اگه ست نشده بود).
	 * ------------------------------------------------------------- */
	function initSliders(selector) {
		var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		var liteMode = document.documentElement.classList.contains("jluxe-lite");
		document.querySelectorAll(selector).forEach(function (root) {
			var slides = Array.prototype.slice.call(root.querySelectorAll("[data-jluxe-bs-slide]"));
			if (slides.length < 2) return;

			var autoplayMs = parseInt(root.getAttribute("data-autoplay-ms"), 10) || 5000;
			var dots = Array.prototype.slice.call(root.querySelectorAll("[data-jluxe-bs-dot]"));
			var prevBtn = root.querySelector("[data-jluxe-bs-prev]");
			var nextBtn = root.querySelector("[data-jluxe-bs-next]");
			var index = 0;
			var timer = null;
			var paused = false;
			var motionLimited = reducedMotion || liteMode;

			// اسلایدرِ هیرو (inc/theme-settings-homepage.php: jluxe_render_homepage_hero)
			// طبقِ درخواستِ صریحِ کاربر («بنرها با یک حالتِ نرمِ اسلاید بخورن»)
			// به یک trackِ flex واقعی (data-jluxe-bs-track) با transform:translateX
			// تغییر کرد؛ ولی همین تابع برای بنرِ اسلایدرِ دیگه‌ای هم استفاده
			// می‌شه که هنوز ساختارِ قدیمیِ absolute+opacity رو داره — پس این‌جا
			// اول چک می‌شه کدوم ساختاره، تا تغییرِ هیرو چیزِ دیگه‌ای رو نشکنه.
			var track = root.querySelector("[data-jluxe-bs-track]");

			function show(i) {
				index = (i + slides.length) % slides.length;
				if (track) {
					// track خودش dir="ltr" داره (نوشته‌شده تو PHP)، پس همیشه
					// index بیشتر = برو چپ، بدونِ توجه به جهتِ کلیِ صفحه.
					track.style.transform = "translateX(" + -index * 100 + "%)";
				} else {
					slides.forEach(function (s, si) {
						s.style.opacity = si === index ? "1" : "0";
						s.style.pointerEvents = si === index ? "auto" : "none";
					});
				}
				// وضعیت فعال را هم روی DOM و هم روی transform خود تصویر صریحاً
				// ریست می‌کنیم. این مهم است چون با جابه‌جایی سریع بین اسلایدها،
				// transform اسلاید قبلی نباید باقی بماند؛ و وقتی zoom در تنظیمات
				// خاموش است هیچ اسلایدی نباید scale بگیرد.
				var zoomEnabled = root.hasAttribute("data-jluxe-hero-zoom") && root.getAttribute("data-jluxe-hero-zoom") === "1";
				slides.forEach(function (s, si) {
					var active = si === index;
					s.setAttribute("data-active", active ? "true" : "false");
					s.setAttribute("aria-hidden", active ? "false" : "true");
					if (active) s.removeAttribute("inert");
					else s.setAttribute("inert", "");
					s.querySelectorAll("[data-jluxe-bs-kenburns]").forEach(function (img) {
						img.setAttribute("data-jluxe-hero-zoom-item", zoomEnabled ? "1" : "0");
						img.style.transform = zoomEnabled && active ? "scale(1.045)" : "scale(1)";
					});
				});
				dots.forEach(function (d, di) {
					d.setAttribute("data-active", di === index ? "true" : "false");
					d.setAttribute("aria-current", di === index ? "true" : "false");
					// نوارِ پیشرفتِ داخلِ هر نشانگر (اگه وجود داشته باشه — فقط
					// اسلایدرِ هیرو این ساختار رو داره، بنرِ اسلایدرِ قدیمی نه):
					// اسلایدهای گذشته پر، اسلایدِ فعال با همون مدتِ واقعیِ
					// autoplay پر می‌شه، اسلایدهای بعدی خالی.
					var fill = d.querySelector("[data-jluxe-bs-fill]");
					if (!fill) return;
					fill.style.transition = "none";
					fill.style.width = di < index ? "100%" : "0%";
					if (di === index) {
						// force reflow تا transition زیر واقعاً از نو شروع بشه،
						// نه اینکه مرورگر تغییرِ width رو با transition قبلی قاطی کنه.
						void fill.offsetWidth; // eslint-disable-line no-unused-expressions
						fill.style.transition = "width " + autoplayMs + "ms linear";
						fill.style.width = "100%";
					}
				});
			}

			function restart() {
				if (timer) clearInterval(timer);
				if (motionLimited) {
					timer = null;
					return;
				}
				timer = setInterval(function () {
					if (!paused && !document.hidden) show(index + 1);
				}, autoplayMs);
			}

			if (prevBtn) prevBtn.addEventListener("click", function () { show(index - 1); restart(); });
			if (nextBtn) nextBtn.addEventListener("click", function () { show(index + 1); restart(); });
			dots.forEach(function (d, di) {
				d.addEventListener("click", function () { show(di); restart(); });
			});
			root.addEventListener("mouseenter", function () { paused = true; });
			root.addEventListener("mouseleave", function () { paused = false; });
			root.addEventListener("touchstart", function () { paused = true; }, { passive: true });
			root.addEventListener("touchend", function () { paused = false; });

			show(0);
			restart();
		});
	}

	/* ---------------------------------------------------------------
	 * دکمه‌ی قبلی/بعدی برای کاروسل‌های native-scroll (گرید محصولات با
	 * چیدمان «کاروسل»، نوار دسته‌بندی). باگ واقعی که پیدا شد، دو لایه بود:
	 * ۱) بعد از مخفی‌کردن اسکرول‌بار پیش‌فرض (globals.css → .jluxe-scroll-x)،
	 *    با ماوس معمولی (بدون تاچ‌پد/لمس) هیچ راهی برای اسکرول نمونده بود.
	 * ۲) اسکرول با مقدار دلخواه (درصدی از عرض کانتینر) روی یک کاروسلِ
	 *    scroll-snap-type:proximity گاهی توی «منطقه‌ی مرده»ی بین دو نقطه‌ی
	 *    snap فرود می‌اومد و مرورگر نامتناسب/غیرقابل‌پیش‌بینی به عقب برمی‌گردوندش
	 *    (تکرار می‌شد ولی همیشه نه — دقیقاً حس «گاهی تکون نمی‌خوره»ی گزارش‌شده).
	 *    فیکس: به‌جای درصد دلخواه، دقیقاً به اندازه‌ی «یک کارت + gap واقعی»
	 *    اسکرول می‌کنیم تا همیشه دقیقاً روی نقطه‌ی snap بعدی فرود بیاد.
	 * جهت RTL-aware: scrollLeft از ۰ شروع می‌شه و برای دیدنِ آیتم‌های بعدی
	 * منفی‌تر می‌شه.
	 * ------------------------------------------------------------- */
	function initScrollArrows() {
		function stepWidth(scroller) {
			var first = scroller.children[0];
			if (!first) return scroller.clientWidth * 0.8;
			var gap = parseFloat(getComputedStyle(scroller).columnGap || getComputedStyle(scroller).gap) || 0;
			return first.getBoundingClientRect().width + gap;
		}
		function bind(selector, direction) {
			document.querySelectorAll(selector).forEach(function (btn) {
				var wrapper = btn.closest(".relative");
				var scroller = wrapper ? wrapper.querySelector("[data-jluxe-scroller]") : null;
				if (!scroller) return;
				btn.addEventListener("click", function () {
					var amount = stepWidth(scroller) * direction;
					// «smooth» این‌جا عمداً استفاده نشد: در تست زنده رفتار ناپایدار
					// داشت (گاهی روی موقعیت ۰ باقی می‌موند، انگار انیمیشن نصفه قطع
					// می‌شد) — «instant» صددرصد قابل‌اعتماد بود. اسکرول دستی با
					// تاچ‌پد/لمس همچنان به‌خاطر scroll-smooth (CSS) نرمه؛ فقط کلیکِ
					// دکمه instant شد.
					scroller.scrollBy({ left: amount, behavior: "instant" });
				});
			});
		}
		// دکمه‌ی «قبلی» همیشه سمت چپ کاروسل قرار داره (end-1 در RTL) و «بعدی»
		// سمت راست (start-1) — طبق درخواست کاربر، جهتِ اسکرول باید دقیقاً با
		// همون سمتِ بصریِ دکمه یکی باشه: کلیک روی دکمه‌ی چپ لیست رو به چپ ببره
		// (scrollLeft منفی‌تر)، کلیک روی دکمه‌ی راست لیست رو به راست ببره.
		bind("[data-jluxe-scroll-prev]", -1);
		bind("[data-jluxe-scroll-next]", 1);
	}

	/* ---------------------------------------------------------------
	 * نمایشِ هوشمندِ همون فلش‌های بالا — طبقِ درخواستِ صریحِ کاربر، هر دو
	 * دکمه با opacity-0/pointer-events-none شروع می‌شن (کلاسِ پایه توی
	 * jluxe_scroll_arrows، inc/theme-settings-homepage.php) و اینجا فقط
	 * سمتی که واقعاً چیزی برایِ رفتن داره ظاهر می‌شه: اولِ کار فقط دکمه‌ی
	 * چپ («قبلی» — طبقِ قراردادِ بالا، منفی‌ترکنندهٔ scrollLeft)، و وقتی
	 * کاربر (با کشیدن یا کلیکِ خودِ دکمه) به انتها رسید، اون محو و دکمه‌ی
	 * راست («بعدی») ظاهر می‌شه.
	 * ------------------------------------------------------------- */
	function initScrollArrowVisibility() {
		var rows = [];
		document.querySelectorAll("[data-jluxe-scroller]").forEach(function (scroller) {
			var wrapper = scroller.closest(".relative");
			if (!wrapper) return;
			var prevBtn = wrapper.querySelector("[data-jluxe-scroll-prev]");
			var nextBtn = wrapper.querySelector("[data-jluxe-scroll-next]");
			if (prevBtn || nextBtn) rows.push({ scroller: scroller, prevBtn: prevBtn, nextBtn: nextBtn });
		});

		function setVisible(btn, visible) {
			if (!btn) return;
			btn.classList.toggle("opacity-0", !visible);
			btn.classList.toggle("pointer-events-none", !visible);
		}

		function updateAll() {
			// Complete every layout read across every carousel before the first class write.
			var states = rows.map(function (row) {
				var max = row.scroller.scrollWidth - row.scroller.clientWidth;
				var overflowing = max >= 20;
				var scrolled = Math.abs(row.scroller.scrollLeft);
				return {
					row: row,
					overflowing: overflowing,
					showPrev: overflowing && scrolled < max - 4,
					showNext: overflowing && scrolled > 4,
				};
			});
			states.forEach(function (state) {
				state.row.scroller.classList.toggle("is-overflowing", state.overflowing);
				state.row.scroller.classList.toggle("is-centered", !state.overflowing);
				setVisible(state.row.prevBtn, state.showPrev);
				setVisible(state.row.nextBtn, state.showNext);
			});
		}

		rows.forEach(function (row) {
			row.scroller.addEventListener("scroll", updateAll, { passive: true });
		});
		window.addEventListener("resize", updateAll);
		updateAll();
	}

	/* ---------------------------------------------------------------
	 * درگ‌کردنِ کاروسل‌های [data-jluxe-scroller] با ماوس — طبق درخواستِ
	 * کاربر، قبلاً فقط با فلش‌ها یا لمس/تراک‌پد می‌شد چپ/راستش کرد، با
	 * ماوسِ معمولیِ دسکتاپ (که رویداد wheel افقی نداره) راهی نبود.
	 * mousemove/mouseup روی document (نه خودِ اسکرولر) بایده که اگه ماوس
	 * حینِ درگ سریع از روی اسکرولر رد بشه/بیرون بره، درگ قطع نشه.
	 * wasDragged: بعدِ یک درگِ واقعی (جابه‌جاییِ بیشتر از چند پیکسل)، رویدادِ
	 * click ای که مرورگر خودکار بعدِ mouseup می‌فرسته کنسل می‌شه — وگرنه هر
	 * درگِ ساده روی یک کارت باعثِ بازشدنِ لینکِ محصولِ زیرِ ماوس می‌شد.
	 * ------------------------------------------------------------- */
	function initDragScroll() {
		if (window.matchMedia && !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
		var drag = null;
		var wasDragged = false;

		document.querySelectorAll("[data-jluxe-scroller]").forEach(function (scroller) {
			scroller.addEventListener("mousedown", function (event) {
				if (event.button !== 0) {
					return;
				}
				drag = { scroller: scroller, startX: event.clientX, startScrollLeft: scroller.scrollLeft, moved: false };
				scroller.classList.add("jluxe-dragging");
			});
			scroller.addEventListener(
				"click",
				function (event) {
					if (wasDragged) {
						event.preventDefault();
						event.stopPropagation();
					}
				},
				true
			);
		});

		document.addEventListener("mousemove", function (event) {
			if (!drag) {
				return;
			}
			var dx = event.clientX - drag.startX;
			if (Math.abs(dx) > 4) {
				drag.moved = true;
			}
			// طبقِ تستِ زنده‌ی کاربر: درگِ ماوس به راست باید لیست رو به راست ببره
			// (نه با همون علامتِ دکمه‌های قبلی/بعدی که فرضِ اولیه‌ی اشتباه بود) —
			// یعنی جهتِ محتوا باید دقیقاً مخالفِ dx حرکت کنه، مثلِ درگِ استانداردِ
			// «گرفتنِ محتوا و کشیدنش» در بیشترِ سایت‌ها.
			drag.scroller.scrollLeft = drag.startScrollLeft - dx;
		});

		document.addEventListener("mouseup", function () {
			if (!drag) {
				return;
			}
			drag.scroller.classList.remove("jluxe-dragging");
			wasDragged = drag.moved;
			drag = null;
			setTimeout(function () {
				wasDragged = false;
			}, 0);
		});
	}

	/* ---------------------------------------------------------------
	 * کاروسلِ «محصولات فروش ویژه» — تا آخرین محصولِ واقعی (نه محتوای
	 * کپی‌شده) با سرعتِ ملایم جلو می‌ره، بعد سریع (با easing، نه اسکرولِ
	 * بومیِ مرورگر که مدتش قابل‌کنترل نیست) به اول برمی‌گرده. فقط وقتی
	 * سکشن واقعاً توی دیدِ کاربره (IntersectionObserver) فعاله — نه از
	 * همون بارگذاریِ صفحه.
	 *
	 * جهت: طبقِ همون قراردادِ initScrollArrows بالا (scrollLeft از ۰ برای
	 * دیدنِ آیتم‌های بعدی منفی‌تر می‌شه) — نسخه‌ی قبلی برعکس این بود
	 * (scrollLeft += ...) که باگِ واقعیِ گزارش‌شده‌ی «جهتش اشتباهه» رو
	 * ساخته بود.
	 *
	 * فلش‌های قبلی/بعدی (data-jluxe-scroll-prev/next) بیرونِ خودِ scroller
	 * (فرزندِ مستقیمِ wrapper) هستن، پس هاور/لمسِ scroller پوششِ کلیکِ
	 * رویِ فلش‌ها رو نمی‌داد — هر کلیکِ فلش بلافاصله با فریمِ بعدیِ
	 * اسکرولِ خودکار override می‌شد (باگِ واقعیِ گزارش‌شده‌ی «فلش‌ها کار
	 * نمی‌کنن»)؛ الان کلیکِ فلش هم چند ثانیه موقتاً متوقفش می‌کنه.
	 * ------------------------------------------------------------- */
	function initAutoScroll() {
		if (document.documentElement.classList.contains("jluxe-lite")) return;
		if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		var FORWARD_SPEED = 1.1; // پیکسل در هر فریم — کمی سریع‌تر از حالتِ قبلی طبقِ درخواست.
		var REWIND_MS = 650; // مدتِ برگشتِ سریع به اول.
		var ARROW_PAUSE_MS = 3000;

		document.querySelectorAll("[data-jluxe-autoscroll]").forEach(function (scroller) {
			var wrapper = scroller.closest(".relative") || scroller.parentElement;
			var paused = false;
			var inView = false;
			var rewinding = false;
			var resumeTimer = null;
			var originalScrollBehavior = scroller.style.scrollBehavior;
			var autoScrollBehaviorActive = false;

			function setAutoScrollBehavior(active) {
				if (active && !autoScrollBehaviorActive) {
					originalScrollBehavior = scroller.style.scrollBehavior;
					scroller.style.scrollBehavior = "auto";
					autoScrollBehaviorActive = true;
				} else if (!active && autoScrollBehaviorActive) {
					scroller.style.scrollBehavior = originalScrollBehavior;
					autoScrollBehaviorActive = false;
				}
			}

			function maxNegativeScroll() {
				return -(scroller.scrollWidth - scroller.clientWidth);
			}

			function easedScrollTo(target, duration, done) {
				setAutoScrollBehavior(true);
				var start = scroller.scrollLeft;
				var change = target - start;
				var startTime = null;
				function step(ts) {
					if (!rewinding) {
						setAutoScrollBehavior(false);
						return;
					}
					if (!startTime) {
						startTime = ts;
					}
					var t = Math.min((ts - startTime) / duration, 1);
					var eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
					scroller.scrollLeft = start + change * eased;
					if (t < 1) {
						requestAnimationFrame(step);
					} else {
						setAutoScrollBehavior(false);
						if (done) done();
					}
				}
				requestAnimationFrame(step);
			}

			function tick() {
				if (!paused && inView && !rewinding && !scroller.classList.contains("jluxe-dragging")) {
					var max = maxNegativeScroll();
					if (max < -1) {
						setAutoScrollBehavior(true);
						if (scroller.scrollLeft > max) {
							scroller.scrollLeft = Math.max(max, scroller.scrollLeft - FORWARD_SPEED);
						} else {
							rewinding = true;
							easedScrollTo(0, REWIND_MS, function () {
								rewinding = false;
							});
						}
					} else {
						setAutoScrollBehavior(false);
					}
				} else if (!rewinding) {
					setAutoScrollBehavior(false);
				}
				requestAnimationFrame(tick);
			}
			requestAnimationFrame(tick);

			if ("IntersectionObserver" in window) {
				var observer = new IntersectionObserver(
					function (entries) {
						entries.forEach(function (entry) {
							inView = entry.isIntersecting;
							if (!inView) setAutoScrollBehavior(false);
						});
					},
					{ threshold: 0.2 }
				);
				observer.observe(wrapper);
			} else {
				inView = true;
			}

			function pause() {
				paused = true;
				setAutoScrollBehavior(false);
			}
			function resume() {
				paused = false;
			}
			if (!window.matchMedia || window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
				scroller.addEventListener("mouseenter", pause);
				scroller.addEventListener("mouseleave", resume);
			}
			scroller.addEventListener("touchstart", function () {
				rewinding = false;
				pause();
				window.clearTimeout(resumeTimer);
			}, { passive: true });
			function scheduleTouchResume() {
				window.clearTimeout(resumeTimer);
				resumeTimer = window.setTimeout(resume, 3000);
			}
			scroller.addEventListener("touchend", scheduleTouchResume, { passive: true });
			scroller.addEventListener("touchcancel", scheduleTouchResume, { passive: true });

			wrapper.querySelectorAll("[data-jluxe-scroll-prev], [data-jluxe-scroll-next]").forEach(function (btn) {
				btn.addEventListener("click", function () {
					rewinding = false;
					pause();
					window.clearTimeout(resumeTimer);
					resumeTimer = window.setTimeout(resume, ARROW_PAUSE_MS);
				});
			});
		});
	}

	/* ---------------------------------------------------------------
	 * «جهشِ» ملایمِ کشفِ کاروسل (peek hint) — باگِ واقعیِ گزارش‌شده: توی
	 * پنل‌های پیشنهادیِ دسته‌بندی، هر پنل روی موبایل/تبلت دقیقاً basis-full
	 * می‌گیره (کاملِ عرض، snap-mandatory) — یعنی هیچ لبه‌ای از پنلِ بعدی
	 * دیده نمی‌شه و کاربر هیچ نشونه‌ی بصری‌ای نداره که این ردیف اصلاً
	 * قابلِ‌اسکرول‌کردنه. فقط یک‌بار، وقتی کاروسل برای اولین‌بار وارد دیدِ
	 * کاربر می‌شه (IntersectionObserver)، یک جهشِ کوتاه به چپ (منفی‌تر شدنِ
	 * scrollLeft، طبقِ همون قراردادِ RTL بالا) و برگشتِ نرم به صفر — صرفاً
	 * یک اشاره‌ی بصری، نه ناوبریِ واقعی. دسکتاپ (lg+) خودش overflow-visible/
	 * غیرقابل‌اسکرول‌ه (scrollWidth تقریباً برابرِ clientWidth)، پس خودکار رد
	 * می‌شه — نیازی به چک‌کردنِ عرضِ ویوپورت نیست.
	 * ------------------------------------------------------------- */
	function initCarouselPeekHint() {
		if (document.documentElement.classList.contains("jluxe-lite")) return;
		if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		if (!("IntersectionObserver" in window)) return;

		document.querySelectorAll("[data-jluxe-peek-hint]").forEach(function (scroller) {
			var done = false;
			var finished = false;
			var isAnimating = false;
			var timer = 0;
			var frame = 0;
			var originalScrollBehavior = "";
			var observer = null;

			function removeInteractionListeners() {
				["pointerdown", "touchstart", "wheel"].forEach(function (eventName) {
					scroller.removeEventListener(eventName, cancelHint);
				});
			}

			function finishHint() {
				if (finished) return;
				finished = true;
				window.clearTimeout(timer);
				if (frame) window.cancelAnimationFrame(frame);
				if (isAnimating) scroller.style.scrollBehavior = originalScrollBehavior;
				if (observer) observer.disconnect();
				removeInteractionListeners();
			}

			function cancelHint() {
				finishHint();
			}

			function animateTo(target, duration, complete) {
				var start = scroller.scrollLeft;
				var change = target - start;
				var startTime = null;
				function step(timestamp) {
					if (finished) return;
					if (startTime === null) startTime = timestamp;
					var progress = Math.min((timestamp - startTime) / duration, 1);
					var eased = 1 - Math.pow(1 - progress, 3);
					scroller.scrollLeft = start + change * eased;
					if (progress < 1) {
						frame = window.requestAnimationFrame(step);
					} else {
						frame = 0;
						if (complete) complete();
					}
				}
				frame = window.requestAnimationFrame(step);
			}

			["pointerdown", "touchstart", "wheel"].forEach(function (eventName) {
				scroller.addEventListener(eventName, cancelHint, { passive: true });
			});

			observer = new IntersectionObserver(function (entries) {
				entries.forEach(function (entry) {
					if (finished || done || !entry.isIntersecting) return;
					if (scroller.scrollWidth - scroller.clientWidth < 20) {
						finishHint();
						return;
					}
					done = true;
					observer.disconnect();
					timer = window.setTimeout(function () {
						if (finished) return;
						originalScrollBehavior = scroller.style.scrollBehavior;
						scroller.style.scrollBehavior = "auto";
						isAnimating = true;
						var peek = Math.min(56, scroller.clientWidth * 0.16);
						animateTo(-peek, 420, function () {
							timer = window.setTimeout(function () {
								animateTo(0, 420, finishHint);
							}, 260);
						});
					}, 400);
				});
			}, { threshold: 0.4 });
			observer.observe(scroller);
		});
	}

	/* ---------------------------------------------------------------
	 * راهنمای یک‌بارهٔ کشیدنِ ردیف دسته‌ها در موبایل. حرکت واقعیِ اسکرول
	 * کوتاه است و به نقطهٔ شروع برمی‌گردد؛ اولین لمس/تعامل آن را فوراً لغو
	 * می‌کند تا با کشیدنِ انگشت یا انتخاب دسته تداخلی نداشته باشد.
	 * ------------------------------------------------------------- */
	function initMobileCategorySwipeHint() {
		if (document.documentElement.classList.contains("jluxe-lite")) return;
		if (!window.matchMedia || !window.matchMedia("(max-width: 767.98px)").matches) return;
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		if (!("IntersectionObserver" in window)) return;

		document.querySelectorAll("[data-jluxe-category-swipe-hint]").forEach(function (scroller) {
			var observer = null;
			var started = false;
			var finished = false;
			var isAnimating = false;
			var timer = 0;
			var frame = 0;
			var originalScrollBehavior = "";
			var interactionRoot = scroller.parentElement || scroller;

			function removeInteractionListeners() {
				["pointerdown", "touchstart", "wheel", "keydown"].forEach(function (eventName) {
					interactionRoot.removeEventListener(eventName, cancelHint);
				});
			}

			function finishHint() {
				if (finished) return;
				finished = true;
				window.clearTimeout(timer);
				if (frame) window.cancelAnimationFrame(frame);
				if (isAnimating) scroller.style.scrollBehavior = originalScrollBehavior;
				if (observer) observer.disconnect();
				removeInteractionListeners();
			}

			function cancelHint() {
				finishHint();
			}

			function animateTo(target, duration, done) {
				var start = scroller.scrollLeft;
				var change = target - start;
				var startTime = null;
				function step(timestamp) {
					if (finished) return;
					if (null === startTime) startTime = timestamp;
					var progress = Math.min((timestamp - startTime) / duration, 1);
					var eased = 1 - Math.pow(1 - progress, 3);
					scroller.scrollLeft = start + change * eased;
					if (progress < 1) {
						frame = window.requestAnimationFrame(step);
					} else {
						frame = 0;
						if (done) done();
					}
				}
				frame = window.requestAnimationFrame(step);
			}

			function startHint() {
				if (started || finished) return;
				started = true;
				if (observer) observer.disconnect();
				if (scroller.scrollWidth - scroller.clientWidth < 20 || Math.abs(scroller.scrollLeft) > 1) {
					finishHint();
					return;
				}

				originalScrollBehavior = scroller.style.scrollBehavior;
				scroller.style.scrollBehavior = "auto";
				isAnimating = true;
				var start = scroller.scrollLeft;
				var peek = Math.min(44, Math.max(32, scroller.clientWidth * 0.11));
				timer = window.setTimeout(function () {
					animateTo(start - peek, 220, function () {
						timer = window.setTimeout(function () {
							animateTo(start, 620, finishHint);
						}, 100);
					});
				}, 120);
			}

			observer = new IntersectionObserver(function (entries) {
				entries.forEach(function (entry) {
					if (finished || started || !entry.isIntersecting) return;
					["pointerdown", "touchstart", "wheel", "keydown"].forEach(function (eventName) {
						interactionRoot.addEventListener(eventName, cancelHint, { passive: true });
					});
					startHint();
				});
			}, { threshold: 0.35 });
			observer.observe(scroller);
		});
	}

	function initBrandVideoCampaigns() {
		document.querySelectorAll("[data-jluxe-brand-campaigns]").forEach(function (root) {
			var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
			var panels = Array.prototype.slice.call(root.querySelectorAll('[role="tabpanel"]'));
			var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
			var mobileQuery = window.matchMedia ? window.matchMedia("(max-width: 767px)") : null;
			var activeIndex = -1;
			var rootInRange = typeof IntersectionObserver !== "function";
			var animationToken = 0;
			if (!tabs.length || tabs.length !== panels.length) return;

			function syncVideoSource(video) {
				var desktopSrc = video.getAttribute("data-desktop-src") || video.getAttribute("src");
				var mobileSrc = video.getAttribute("data-mobile-src");
				var nextSrc = mobileQuery && mobileQuery.matches && mobileSrc ? mobileSrc : desktopSrc;
				var desktopPoster = video.getAttribute("data-desktop-poster") || "";
				var mobilePoster = video.getAttribute("data-mobile-poster") || "";
				var nextPoster = mobileQuery && mobileQuery.matches && mobilePoster ? mobilePoster : desktopPoster;
				if (nextPoster) video.setAttribute("poster", nextPoster);
				else video.removeAttribute("poster");
				if (nextSrc && video.getAttribute("src") !== nextSrc) {
					video.setAttribute("src", nextSrc);
					if (typeof video.load === "function") video.load();
				}
			}

			function syncActiveVideo() {
				panels.forEach(function (panel, index) {
					var video = panel.querySelector("video");
					if (!video) return;
					if (index !== activeIndex || !rootInRange) {
						video.pause();
						return;
					}
					syncVideoSource(video);
					video.autoplay = !reducedMotion;
					video.controls = !!reducedMotion;
					if (reducedMotion) {
						video.pause();
					} else {
						var play = video.play();
						if (play && typeof play.catch === "function") play.catch(function () {});
					}
				});
			}

			var videoObserver = typeof IntersectionObserver === "function"
				? new IntersectionObserver(function (entries) {
					entries.forEach(function (entry) {
						rootInRange = entry.isIntersecting || entry.intersectionRatio > 0;
						if (!rootInRange) {
							panels.forEach(function (panel) {
								var video = panel.querySelector("video");
								if (video) video.pause();
							});
							return;
						}
						syncActiveVideo();
					});
				}, { rootMargin: "200px 0px" })
				: null;
			if (videoObserver) videoObserver.observe(root);

			function activate(index, focusTab, userInitiated) {
				index = (index + tabs.length) % tabs.length;
				var changed = index !== activeIndex;
				activeIndex = index;
				var activeTab = tabs[index];
				var activePanel = panels[index];

				tabs.forEach(function (tab, i) {
					var active = i === index;
					tab.classList.toggle("is-active", active);
					tab.setAttribute("aria-selected", active ? "true" : "false");
					tab.tabIndex = active ? 0 : -1;
				});
				panels.forEach(function (panel, i) {
					var active = i === index;
					panel.classList.toggle("is-active", active);
					if (active) panel.hidden = false;
					else {
						panel.classList.remove("is-entering");
						panel.hidden = true;
					}
				});

				var background = activeTab.getAttribute("data-bg-color");
				var foreground = activeTab.getAttribute("data-fg-color");
				if (background) root.style.setProperty("--bvc-active-bg", background);
				if (foreground) root.style.setProperty("--bvc-fg", foreground);
				var scroller = activePanel.querySelector("[data-jluxe-scroller]");
				if (scroller) scroller.scrollLeft = 0;

				if (userInitiated && changed && !reducedMotion) {
					var token = ++animationToken;
					activePanel.classList.remove("is-entering");
					window.requestAnimationFrame(function () {
						window.requestAnimationFrame(function () {
							if (token === animationToken && activeIndex === index) activePanel.classList.add("is-entering");
						});
					});
				}
				if (focusTab) activeTab.focus();
				syncActiveVideo();
				window.requestAnimationFrame(function () {
					window.dispatchEvent(new Event("resize"));
				});
			}

			if (mobileQuery) {
				var handleMediaChange = function () { syncActiveVideo(); };
				if (mobileQuery.addEventListener) mobileQuery.addEventListener("change", handleMediaChange);
				else if (mobileQuery.addListener) mobileQuery.addListener(handleMediaChange);
			}

			tabs.forEach(function (tab, index) {
				tab.addEventListener("click", function () { activate(index, false, true); });
				tab.addEventListener("keydown", function (event) {
					var next = index;
					if (event.key === "ArrowLeft" || event.key === "ArrowDown") next++;
					else if (event.key === "ArrowRight" || event.key === "ArrowUp") next--;
					else if (event.key === "Home") next = 0;
					else if (event.key === "End") next = tabs.length - 1;
					else return;
					event.preventDefault();
					activate(next, true, true);
				});
			});

			root.querySelectorAll("[data-jluxe-bvc-mute]").forEach(function (button) {
				button.addEventListener("click", function () {
					var panel = button.closest('[role="tabpanel"]');
					var video = panel ? panel.querySelector("video") : null;
					if (!video) return;
					video.muted = !video.muted;
					button.setAttribute("aria-pressed", video.muted ? "false" : "true");
					button.setAttribute("aria-label", video.muted ? "فعال‌کردن صدا" : "قطع صدا");
					var label = button.querySelector("[data-jluxe-bvc-mute-label]");
					if (label) label.textContent = video.muted ? "بی‌صدا" : "با صدا";
				});
			});

			activate(Math.max(0, tabs.findIndex(function (tab) { return tab.getAttribute("aria-selected") === "true"; })), false, false);
		});
	}

	/* Reveal only below-the-fold sections after the first initially visible section.
	 * The hero/LCP and every section visible on first paint are never hidden. */
	function initHomeReveal() {
		var docRoot = document.documentElement;
		if (
			!("IntersectionObserver" in window) ||
			!window.matchMedia ||
			window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
			docRoot.classList.contains("jluxe-lite")
		) return;

		var sections = Array.prototype.slice.call(document.querySelectorAll(".jluxe-home-section"));
		if (!sections.length) return;
		var viewportHeight = window.innerHeight || docRoot.clientHeight;
		var firstVisible = -1;
		sections.some(function (section, index) {
			var rect = section.getBoundingClientRect();
			if (rect.bottom > 0 && rect.top < viewportHeight) {
				firstVisible = index;
				return true;
			}
			return false;
		});
		if (firstVisible < 0) firstVisible = 0;

		// Read every candidate's geometry before mutating classes. Interleaving
		// getBoundingClientRect() with class writes can force repeated style/layout
		// work during homepage startup on slower mobile CPUs.
		var revealTargets = [];
		sections.forEach(function (section, index) {
			if (index <= firstVisible || section.matches(".jluxe-hero") || section.closest(".jluxe-hero") || section.querySelector(".jluxe-hero")) return;
			var rect = section.getBoundingClientRect();
			if (rect.top >= viewportHeight && rect.bottom > 0) revealTargets.push(section);
		});
		if (!revealTargets.length) return;

		var observer = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				if (!entry.isIntersecting) return;
				entry.target.classList.add("is-revealed");
				observer.unobserve(entry.target);
			});
		}, { threshold: 0.08 });

		revealTargets.forEach(function (section) {
			section.classList.add("jluxe-home-reveal");
			observer.observe(section);
		});
	}

	function initTabbedProducts() {
		document.querySelectorAll("[data-jluxe-tabbed-products]").forEach(function (root) {
			var tabs = Array.prototype.slice.call(root.querySelectorAll("[data-jluxe-tp-tab]"));
			var panels = Array.prototype.slice.call(root.querySelectorAll("[data-jluxe-tp-panel]"));
			var viewAllLink = root.querySelector("[data-jluxe-tp-view-all]");
			if (!tabs.length || !panels.length) return;

			function activate(index, moveFocus) {
				var activeIndex = Math.max(0, Math.min(tabs.length - 1, index));
				tabs.forEach(function (tab, i) {
					var isSelected = i === activeIndex;
					tab.classList.toggle("is-active", isSelected);
					tab.setAttribute("aria-selected", isSelected ? "true" : "false");
					tab.setAttribute("tabindex", isSelected ? "0" : "-1");
				});
				panels.forEach(function (panel, i) {
					var isActive = i === activeIndex;
					panel.classList.toggle("is-active", isActive);
					if (isActive) panel.removeAttribute("hidden");
					else panel.setAttribute("hidden", "");
				});
				var activeTab = tabs[activeIndex];
				if (viewAllLink && activeTab) {
					var nextUrl = activeTab.getAttribute("data-view-all-url");
					var nextLabel = activeTab.getAttribute("data-view-all-label");
					if (nextUrl) viewAllLink.setAttribute("href", nextUrl);
					if (nextLabel) viewAllLink.setAttribute("aria-label", nextLabel);
				}
				if (moveFocus && activeTab && activeTab.focus) activeTab.focus();
				window.dispatchEvent(new Event("resize"));
			}

			tabs.forEach(function (tab, i) {
				tab.addEventListener("click", function () { activate(i, false); });
				tab.addEventListener("keydown", function (event) {
					var next = null;
					if (event.key === "ArrowLeft") next = (i + 1) % tabs.length;
					else if (event.key === "ArrowRight") next = (i - 1 + tabs.length) % tabs.length;
					else if (event.key === "Home") next = 0;
					else if (event.key === "End") next = tabs.length - 1;
					if (next !== null) {
						event.preventDefault();
						activate(next, true);
					}
				});
			});
		});
	}

	function initCountdownDeals() {
		var faMap = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
		function toFaPad(num, minDigits) {
			var str = String(Math.max(0, Math.floor(num)));
			while (str.length < minDigits) str = "0" + str;
			return str.replace(/\d/g, function (d) { return faMap[Number(d)]; });
		}
		document.querySelectorAll("[data-jluxe-countdown]").forEach(function (section) {
			var endSec = parseInt(section.getAttribute("data-end-ts"), 10) || 0;
			if (!endSec) return;
			var timerEl = section.querySelector("[data-jluxe-cd-timer]");
			var expiredEl = section.querySelector("[data-jluxe-cd-expired]");
			var behavior = section.getAttribute("data-expire-behavior") || "hide";
			var daysEl = section.querySelector("[data-cd-days]");
			var hoursEl = section.querySelector("[data-cd-hours]");
			var minsEl = section.querySelector("[data-cd-minutes]");
			var secsEl = section.querySelector("[data-cd-seconds]");
			var interval = 0;

			function tick() {
				var diff = Math.floor((endSec * 1000 - Date.now()) / 1000);
				if (diff <= 0) {
					if (interval) window.clearInterval(interval);
					if (behavior === "hide") {
						section.hidden = true;
						return;
					}
					if (timerEl) timerEl.hidden = true;
					if (expiredEl) expiredEl.hidden = false;
					return;
				}
				var days = Math.floor(diff / 86400);
				var hours = Math.floor((diff % 86400) / 3600);
				var mins = Math.floor((diff % 3600) / 60);
				var secs = diff % 60;
				if (daysEl) daysEl.textContent = toFaPad(days, 1);
				if (hoursEl) hoursEl.textContent = toFaPad(hours, 2);
				if (minsEl) minsEl.textContent = toFaPad(mins, 2);
				if (secsEl) secsEl.textContent = toFaPad(secs, 2);
			}
			tick();
			interval = window.setInterval(tick, 1000);
		});
	}

	function whenDocumentReady(callback) {
		if ("loading" === document.readyState) {
			document.addEventListener("DOMContentLoaded", callback, { once: true });
			return;
		}
		callback();
	}

	whenDocumentReady(function () {
		initHomeReveal();
		initStories();
		initBrandVideoCampaigns();
		initTabbedProducts();
		initCountdownDeals();
		initSliders("[data-jluxe-banner-slider]");
		// R89 — هیرو حالا assets/js/hero-slider.js است (افکت‌ها، حلقه، کشیدن).
		initScrollArrows();
		initScrollArrowVisibility();
		initDragScroll();
		initAutoScroll();
		initCarouselPeekHint();
		initMobileCategorySwipeHint();
	});
})();

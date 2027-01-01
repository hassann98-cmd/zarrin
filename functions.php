<?php
/**
 * JLuxe theme bootstrap.
 */

defined( 'ABSPATH' ) || exit;

define( 'JLUXE_THEME_DIR', get_template_directory() );
define( 'JLUXE_THEME_URI', get_template_directory_uri() );
// Use a browser-reachable HTTPS URL in wp-config.php when enabling HMR.
if ( ! defined( 'JLUXE_VITE_DEV_SERVER' ) ) {
	define( 'JLUXE_VITE_DEV_SERVER', '' );
}
define( 'JLUXE_ASSET_DIR', JLUXE_THEME_DIR . '/assets/compiled' );
define( 'JLUXE_ASSET_URI', JLUXE_THEME_URI . '/assets/compiled' );

require_once JLUXE_THEME_DIR . '/inc/responsive-images.php';
if ( is_admin() || ( defined( 'JLUXE_TESTING' ) && JLUXE_TESTING ) ) {
	require_once JLUXE_THEME_DIR . '/inc/theme-upload-overwrite-guard.php';
}

/**
 * Theme supports.
 */
if ( ! function_exists( 'jluxe_wc_orders_admin_url' ) ) {
	/**
	 * آدرس صحیح لیست سفارش‌های ووکامرس در پیشخوان (هماهنگ با HPOS و حالت کلاسیک).
	 */
	function jluxe_wc_orders_admin_url(): string {
		if (
			class_exists( '\Automattic\WooCommerce\Utilities\OrderUtil' )
			&& method_exists( '\Automattic\WooCommerce\Utilities\OrderUtil', 'custom_orders_table_usage_is_enabled' )
			&& \Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled()
		) {
			return admin_url( 'admin.php?page=wc-orders' );
		}
		return admin_url( 'edit.php?post_type=shop_order' );
	}
}

function jluxe_setup() {
	if ( is_dir( get_template_directory() . '/languages' ) ) {
		load_theme_textdomain( 'jluxe', get_template_directory() . '/languages' );
	}
	add_theme_support( 'title-tag' );
	add_theme_support( 'post-thumbnails' );
	add_theme_support( 'html5', array( 'search-form', 'gallery', 'caption', 'style', 'script' ) );
	add_theme_support( 'responsive-embeds' );
	add_theme_support( 'align-wide' );
	add_theme_support( 'woocommerce' );
	// چیدمانِ پیش‌فرض از گالریِ رسمیِ ووکامرس استفاده می‌کند؛ این قابلیت‌ها
	// لایت‌باکسِ تمام‌صفحه، اسلاید/سوایپ و زومِ لمسی/دابل‌تپ/drag را فعال می‌کنند.
	// چیدمانِ classic گالریِ مستقلِ خودش را دارد و این کلاس‌ها روی آن اثر ندارند.
	add_theme_support( 'wc-product-gallery-zoom' );
	add_theme_support( 'wc-product-gallery-lightbox' );
	add_theme_support( 'wc-product-gallery-slider' );

	register_nav_menus(
		array(
			'primary' => __( 'منوی اصلی', 'jluxe' ),
			'footer'  => __( 'منوی فوتر', 'jluxe' ),
		)
	);

	/*
	 * اخطارِ واقعیِ PageSpeed («Improve image delivery» — کارت‌های محصول
	 * ۶۰۰×۶۰۰ دانلود می‌شن ولی فقط ۲۲۱×۲۲۱ نمایش داده می‌شن، ~۴۰۵ کیلوبایت
	 * تلف‌شده): علتش اینه که تویِ این سایت woocommerce_thumbnail (توی
	 * وردپرس ← ووکامرس ← تنظیمات ← محصولات ← نمایش) رویِ ۶۰۰×۶۰۰ ست شده،
	 * و srcset ای که wp_get_attachment_image_srcset() می‌سازه فقط از بینِ
	 * سایزهای واقعاً ثبت‌شده با همون نسبتِ تصویر انتخاب می‌کنه — چون هیچ
	 * سایزِ کوچیک‌ترِ ۱:۱ ثبت نشده بود، گزینه‌ی کوچیک‌تری برای مرورگر
	 * وجود نداشت.
	 *
	 * سایزِ مربعِ 320px پایین‌تر از woocommerce_thumbnail ثبت می‌ماند و
	 * به تنظیمِ ووکامرس دست نمی‌زند؛ برای کارتِ اصلی، اندازه‌های uncropped
	 * جداگانه اضافه شده‌اند تا نسبتِ خودِ عکس حفظ شود.
	 *
	 * نکتهٔ مهم: همهٔ این سایزها فقط برای فایل‌های تازه خودکار ساخته می‌شوند؛
	 * برای تصاویرِ موجود، یک‌بار از ابزارِ Regenerate Thumbnails اندازه‌های
	 * جدید را بسازید تا srcsetهای کوچک‌تر نیز در دسترس مرورگر قرار بگیرند.
	 */
	add_image_size( 'jluxe-product-thumb-sm', 320, 320, true );

	// اندازه‌های uncropped برای srcset؛ عرض‌های کوچک‌تر دانلودِ لوگوها،
	// تصویرهای کارت و کاندیدِ 480px برای عکس‌های محصول را کم می‌کنند.
	// ارتفاعِ صفر و crop=false نسبتِ اصلیِ هر فایل را حفظ می‌کند.
	foreach ( array( 96, 200, 320, 480, 640, 960, 1280 ) as $width ) {
		add_image_size( 'jluxe-uncropped-' . $width, $width, 0, false );
	}

	// نسخهٔ مربعی برای کارت‌های دسته‌بندی؛ GIF متحرک در helper همچنان اصل می‌ماند.
	add_image_size( 'jluxe-category-grid-ref-240', 240, 240, true );
	add_image_size( 'jluxe-category-icon', 64, 64, false );
}
add_action( 'after_setup_theme', 'jluxe_setup' );

/** Parent style.css is bundled by Vite; keep a separate child-theme override. */
function jluxe_enqueue_child_theme_stylesheet(): void {
	if ( get_stylesheet_directory() === get_template_directory() ) {
		return;
	}
	$path = get_stylesheet_directory() . '/style.css';
	if ( ! is_file( $path ) ) {
		return;
	}
	wp_enqueue_style(
		'jluxe-theme-style',
		get_stylesheet_uri(),
		array(),
		(string) filemtime( $path )
	);
}
add_action( 'wp_enqueue_scripts', 'jluxe_enqueue_child_theme_stylesheet', 25 );

function jluxe_enable_checkout_select2_wheel(): void {
	if ( ! function_exists( 'is_checkout' ) || ! is_checkout() ) {
		return;
	}
	$script = <<<'JS'
(function () {
	function enableSelect2Wheel() {
		document.querySelectorAll('.select2-results__options').forEach(function (list) {
			if (list.dataset.jluxeWheelBound) return;
			list.dataset.jluxeWheelBound = '1';
			list.style.maxHeight = 'min(18rem, 45vh)';
			list.style.overflowY = 'auto';
			list.addEventListener('wheel', function (event) {
				if (Math.abs(event.deltaY) > 0) event.stopPropagation();
			}, { passive: true });
		});
	}
	document.addEventListener('click', enableSelect2Wheel, true);
	document.addEventListener('focusin', enableSelect2Wheel, true);
	new MutationObserver(enableSelect2Wheel).observe(document.body, { childList: true, subtree: true });
	enableSelect2Wheel();
}());
JS;
	wp_add_inline_script( 'jluxe-main', $script, 'after' );
}
add_action( 'wp_enqueue_scripts', 'jluxe_enable_checkout_select2_wheel', 30 );

/**
 * URL واحدِ فروشگاه — نامکِ صفحه‌ی فروشگاه ممکن است فارسی یا سفارشی باشد؛
 * هیچ لینک frontend نباید مسیرِ hardcode شده‌ی /shop/ داشته باشد.
 */
function jluxe_shop_url(): string {
	return jluxe_route_url( 'shop' );
}



/**
 * سازگاری با لینک‌های قدیمیِ /shop/ و /فروشگاه/ — هر دو به برگه‌ی فروشگاه
 * واقعیِ ووکامرس rewrite می‌شوند تا لینک‌های ذخیره‌شده یا خارجی 404 ندهند.
 */
function jluxe_register_shop_rewrite(): void {
	$shop_page_id = absint( get_option( 'woocommerce_shop_page_id' ) );
	if ( ! $shop_page_id ) {
		return;
	}
	add_rewrite_rule( '^shop/?$', 'index.php?page_id=' . $shop_page_id, 'top' );
	add_rewrite_rule( '^فروشگاه/?$', 'index.php?page_id=' . $shop_page_id, 'top' );
}
add_action( 'init', 'jluxe_register_shop_rewrite', 1 );

function jluxe_flush_shop_rewrite_once(): void {
	if ( get_option( 'jluxe_shop_rewrite_version' ) === '1.48.4' ) {
		return;
	}
	flush_rewrite_rules( false );
	update_option( 'jluxe_shop_rewrite_version', '1.48.4', false );
}
add_action( 'init', 'jluxe_flush_shop_rewrite_once', 99 );

function jluxe_redirect_legacy_persian_shop_url(): void {
	if ( empty( $_SERVER['REQUEST_URI'] ) ) {
		return;
	}
	$path = (string) wp_parse_url( wp_unslash( $_SERVER['REQUEST_URI'] ), PHP_URL_PATH );
	$path = rawurldecode( rawurldecode( $path ) );
	$home_path = (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH );
	$relative = trim( substr( $path, strlen( rtrim( $home_path, '/' ) ) ), '/' );
	$canonical_path = rawurldecode( (string) wp_parse_url( jluxe_shop_url(), PHP_URL_PATH ) );
	if ( 'فروشگاه' !== $relative || rtrim( $path, '/' ) === rtrim( $canonical_path, '/' ) ) {
		return;
	}
	wp_safe_redirect( jluxe_shop_url(), 301 );
	exit;
}
add_action( 'template_redirect', 'jluxe_redirect_legacy_persian_shop_url', 0 );

/**
 * Whether we're running against the Vite dev server (HMR) instead of a production build.
 * Toggle only by defining JLUXE_DEV=true in wp-config.php; WP_DEBUG alone never enables the Vite dev server.
 */
function jluxe_is_dev(): bool {
	return defined( 'JLUXE_DEV' ) && (bool) JLUXE_DEV && '' !== JLUXE_VITE_DEV_SERVER;
}

/**
 * Read the Vite build manifest (production only).
 */
function jluxe_vite_manifest(): array {
	static $manifest = null;

	if ( null !== $manifest ) {
		return $manifest;
	}

	$path = JLUXE_ASSET_DIR . '/manifest.json';

	if ( ! file_exists( $path ) ) {
		$manifest = array();
		return $manifest;
	}

	$contents = file_get_contents( $path );
	$manifest = json_decode( $contents, true );

	if ( ! is_array( $manifest ) ) {
		$manifest = array();
	}

	return $manifest;
}

/** Resolve a bundled font by its Vite source key (source files need not ship). */
function jluxe_vite_font_url( string $source_key ): string {
	$manifest = jluxe_vite_manifest();
	$file     = $manifest[ $source_key ]['file'] ?? '';
	if ( ! is_string( $file ) || '' === $file || ! is_file( JLUXE_ASSET_DIR . '/' . $file ) ) {
		return '';
	}
	return JLUXE_ASSET_URI . '/' . ltrim( $file, '/' );
}

/**
 * Preload only the static module graph of the Vite entry. Dynamic island
 * imports stay lazy; their own dependency graphs are fetched when mounted.
 */
function jluxe_preload_module_dependencies(): void {
	if ( jluxe_is_dev() || ( function_exists( 'jluxe_page_context' ) && 'checkout' === jluxe_page_context() ) ) {
		return;
	}

	$manifest = jluxe_vite_manifest();
	$entry    = $manifest['src/main.js'] ?? array();
	if ( empty( $entry['file'] ) || empty( $entry['imports'] ) ) {
		return;
	}

	$seen_keys = array();
	$seen_files = array();
	$ordered_files = array();
	$visit = function ( $key ) use ( &$visit, &$seen_keys, &$seen_files, &$ordered_files, $manifest ) {
		if ( isset( $seen_keys[ $key ] ) || empty( $manifest[ $key ] ) ) {
			return;
		}
		$seen_keys[ $key ] = true;
		$module = $manifest[ $key ];
		foreach ( $module['imports'] ?? array() as $dependency ) {
			$visit( $dependency );
		}
		$file = $module['file'] ?? '';
		if ( $file && empty( $seen_files[ $file ] ) ) {
			$seen_files[ $file ] = true;
			$ordered_files[] = $file;
		}
	};

	foreach ( $entry['imports'] as $dependency ) {
		$visit( $dependency );
	}

	foreach ( $ordered_files as $file ) {
		printf(
			'<link rel="modulepreload" crossorigin href="%s">' . "\n",
			esc_url( JLUXE_ASSET_URI . '/' . ltrim( $file, '/' ) )
		);
	}
}
add_action( 'wp_head', 'jluxe_preload_module_dependencies', 4 );

/**
 * پیش‌بارگذاریِ فونتِ متنِ اصلی — طبقِ اولویتِ کاربر («Regular/Medium فقط،
 * نه همه‌ی وزن‌ها»). فقط همون دو وزنی که واقعاً برای متنِ عمومی/بالای صفحه
 * استفاده می‌شن (Regular=۴۰۰ پیش‌فرضِ body، Medium=۵۰۰ رایج‌ترین وزنِ UI —
 * ۳۶ جا در کد استفاده شده) پیش‌بارگذاری می‌شن؛ Bold/ExtraBold/Black چون
 * معمولاً روی عنوان/بج‌های کمتر-حیاتی‌ترن، دست‌نخورده و به‌روالِ عادیِ
 * font-display:swap می‌مونن — پیش‌بارگذاریِ همه‌ی ۶ وزن یعنی رقابت روی
 * پهنای‌باندِ همون بایت‌هایی که برای FCP/LCP واقعاً حیاتی‌ترن (HTML/CSS/
 * عکسِ LCP)، دقیقاً برعکسِ هدف.
 *
 * از منیفستِ خودِ Vite می‌خونه (نه یک نامِ فایلِ هاردکد) چون هش‌ها هر بیلد
 * عوض می‌شن؛ در حالتِ dev (که این منیفست اصلاً وجود نداره) کاملاً غیرفعاله.
 */
function jluxe_preload_body_fonts(): void {
	if ( jluxe_is_dev() ) {
		return;
	}
	$manifest = jluxe_vite_manifest();
	/*
	 * .woff2 نه .ttf — این دو وزن ساب‌ست شدن (فقط گلیف‌هایِ واقعاً
	 * استفاده‌شده: الفبا/ارقامِ فارسی + لاتین + علائمِ رایج) و به‌جایِ
	 * فایلِ اصلیِ ttf (~۵۹کیلوبایت) به woff2 (~۱۶کیلوبایت، ~۷۳٪ کوچیک‌تر)
	 * تبدیل شدن — همون فایلی که globals.css هم به‌عنوانِ اولویتِ اول
	 * declare می‌کنه (src بامرتبه: woff2 اول، ttf fallback بعدش)، پس این
	 * پرلود دقیقاً همون بایتی رو می‌گیره که مرورگر واقعاً دانلود می‌کنه.
	 */
	$weights = array(
		'src/assets/fonts/IRANYekanMobileRegular.woff2',
		'src/assets/fonts/IRANYekanMobileMedium.woff2',
		'src/assets/fonts/IRANYekanMobileBold.woff2',
	);
	foreach ( $weights as $src_path ) {
		if ( empty( $manifest[ $src_path ]['file'] ) ) {
			continue;
		}
		printf(
			'<link rel="preload" as="font" type="font/woff2" href="%s" crossorigin>' . "\n",
			esc_url( JLUXE_ASSET_URI . '/' . $manifest[ $src_path ]['file'] )
		);
	}
}
add_action( 'wp_head', 'jluxe_preload_body_fonts', 2 );

/** Start the shared stylesheet request before WordPress prints queued styles. */
function jluxe_preload_main_stylesheet(): void {
	if ( jluxe_is_dev() ) {
		return;
	}

	$manifest = jluxe_vite_manifest();
	$entry    = $manifest['src/main.js'] ?? array();
	foreach ( $entry['css'] ?? array() as $file ) {
		$path = JLUXE_ASSET_DIR . '/' . ltrim( (string) $file, '/' );
		if ( ! is_file( $path ) ) {
			continue;
		}

		$url = JLUXE_ASSET_URI . '/' . ltrim( (string) $file, '/' );
		$url = add_query_arg( 'ver', (string) filemtime( $path ), $url );
		printf( '<link rel="preload" as="style" href="%s">' . "\n", esc_url( $url ) );
	}
}
add_action( 'wp_head', 'jluxe_preload_main_stylesheet', 2 );

/**
 * Critical CSS — طبقِ اولویتِ کاربر («Performance واقعی»)، نسخه‌ی امنِ این
 * کار، نه بازنویسیِ کاملِ معماری. یک بازنویسیِ کاملِ CSS به‌ازایِ هر نوع
 * صفحه (چیزی که در ریویوِ اولیه پیشنهاد شده بود: global-critical.css +
 * product.css + shop.css + …) یعنی باید مشخص بشه دقیقاً کدوم کلاس‌های
 * Tailwind روی کدوم تمپلیت لازمن — بدونِ ابزارِ استخراجِ خودکار (مثلاً
 * critical/Puppeteer)، این کار با دست‌وچشم روی این حجم از کلاس‌ها واقعاً
 * پرریسکه: اگه یک کلاس از قلم بیفته، همون عنصر روی همون صفحه بی‌استایل
 * می‌مونه — یک باگِ خاموش که فقط با تستِ تک‌تکِ تمپلیت‌ها پیدا می‌شه.
 *
 * راه‌حلِ امن‌تر (همینه که پیاده شده): به‌جایِ deferکردنِ main.css (که
 * می‌تونست یک فلشِ کاملاً بی‌استایل بسازه، چون Tailwind همه‌جای صفحه‌ست)،
 * فقط همون زیرمجموعه‌ی کوچیک و ۱۰۰٪ مطمئنِ CSSِ لازم برای اولین رنگ‌آمیزیِ
 * صفحه (توکن‌های رنگ، جهتِ RTL، فونتِ پایه‌ی body) مستقیم inline می‌شه —
 * main.css هنوز عادی و بدونِ تأخیر لود می‌شه، این فقط یک لایه‌ی زودتر روش
 * اضافه می‌کنه. صفر ریسکِ «کلاسِ گم‌شده» چون هیچ کلاسِ Tailwindی این‌جا
 * کپی نشده، فقط CSSِ دستی‌نوشته‌ی خودِ globals.css (که ثابته، نه از کلاسِ
 * پویا استخراج‌شده).
 *
 * رنگ‌های قابل‌ویرایش پس از stylesheet اصلی به‌صورت inline متصل می‌شوند؛
 * این critical block فقط توکن‌های ثابت و پوستهٔ پایه را نگه می‌دارد تا متغیرهای
 * :root یک‌بار و در cascade صحیح چاپ شوند.
 */
function jluxe_output_critical_css(): void {
	if ( jluxe_is_dev() ) {
		return;
	}
	$manifest = jluxe_vite_manifest();
	echo '<style id="jluxe-critical-css">';
	// توکن‌های ثابت (غیرِقابل‌تنظیم از پنل) — عیناً از globals.css:root کپی شده.
	echo ':root{--jluxe-radius-sm:0.5rem;--jluxe-radius-md:0.75rem;--jluxe-radius-lg:1rem;--jluxe-shadow-sm:0 1px 2px rgba(15,23,42,0.05);--jluxe-shadow-card:0 4px 16px rgba(15,23,42,0.06);--radius:0.5rem}';
	echo 'html{direction:rtl}body{font-family:"IRANYekan","Tahoma",sans-serif;text-align:right;background-color:hsl(var(--background));color:hsl(var(--foreground))}';
	foreach ( array(
		'400' => 'src/assets/fonts/IRANYekanMobileRegular.woff2',
		'500' => 'src/assets/fonts/IRANYekanMobileMedium.woff2',
		'700' => 'src/assets/fonts/IRANYekanMobileBold.woff2',
	) as $weight => $src_path ) {
		if ( empty( $manifest[ $src_path ]['file'] ) ) {
			continue;
		}
		printf(
			'@font-face{font-family:"IRANYekan";src:url(%s) format("woff2");font-weight:%s;font-style:normal;font-display:swap}',
			esc_url( JLUXE_ASSET_URI . '/' . $manifest[ $src_path ]['file'] ),
			esc_attr( $weight )
		);
	}
	echo '</style>' . "\n";
}
add_action( 'wp_head', 'jluxe_output_critical_css', 3 );

/**
 * Enqueue the theme's JS/CSS entry, dev server in dev mode, hashed assets/compiled files in prod.
 */
function jluxe_enqueue_mobile_auth_status(): void {
	$file = '/assets/js/mobile-auth-status.js';
	$path = JLUXE_THEME_DIR . $file;
	wp_enqueue_script(
		'jluxe-mobile-auth-status',
		JLUXE_THEME_URI . $file,
		array(),
		file_exists( $path ) ? (string) filemtime( $path ) : null,
		array(
			'in_footer' => false,
			'strategy'  => 'defer',
		)
	);
	wp_localize_script(
		'jluxe-mobile-auth-status',
		'jluxeMobileAuthSettings',
		array(
			'sessionUrl' => esc_url_raw( admin_url( 'admin-ajax.php' ) ),
		)
	);
}
add_action( 'wp_enqueue_scripts', 'jluxe_enqueue_mobile_auth_status', 4 );

/** Enqueue one standalone Vite CSS entry after the shared main stylesheet. */
function jluxe_enqueue_manifest_stylesheet( string $entry, string $handle ): void {
	$manifest = jluxe_vite_manifest();
	$file = $manifest[ $entry ]['file'] ?? '';
	$path = $file ? JLUXE_ASSET_DIR . '/' . $file : '';
	if ( ! $file || ! is_file( $path ) ) {
		return;
	}
	wp_enqueue_style( $handle, JLUXE_ASSET_URI . '/' . $file, array( 'jluxe-main-0' ), (string) filemtime( $path ) );
}

function jluxe_enqueue_assets() {
	$entry = 'src/main.js';
	$context = function_exists( 'jluxe_page_context' ) ? jluxe_page_context() : 'generic';
	$variant = function_exists( 'jluxe_get_setting' ) ? jluxe_get_setting( 'visual_design.variant', 'current' ) : 'current';

	if ( jluxe_is_dev() ) {
		wp_enqueue_script( 'jluxe-vite-client', JLUXE_VITE_DEV_SERVER . '/@vite/client', array(), null, false );
		wp_enqueue_script( 'jluxe-main', JLUXE_VITE_DEV_SERVER . '/' . $entry, array(), null, true );
		$premium_chrome = 'premium' === jluxe_get_setting( 'header.variant', 'current' ) || 'premium' === jluxe_get_setting( 'footer.variant', 'current' );
		wp_add_inline_script(
			'jluxe-main',
			'window.JLUXEAssetConfig = ' . wp_json_encode( array( 'context' => $context, 'visualVariant' => $variant, 'premiumChrome' => $premium_chrome ) ) . ';',
			'before'
		);
		return;
	}

	$manifest = jluxe_vite_manifest();

	if ( empty( $manifest[ $entry ]['file'] ) || ! is_file( JLUXE_ASSET_DIR . '/' . $manifest[ $entry ]['file'] ) ) {
		return;
	}

	$entry_data = $manifest[ $entry ];

	/*
	 * Version = filemtime (نه null) — حتی اگه نامِ هش‌دارِ فایل ثابت بمونه
	 * (مثلاً بازنویسیِ FTP روی همون نام)، تغییرِ محتوا mtime رو عوض می‌کنه و
	 * مرورگر/کشِ سرور فایلِ تازه رو می‌گیره. این همون الگوی بقیهٔ CSSهای
	 * پوسته‌ست (checkout-login، checkout-guided و…) و لایهٔ دومِ
	 * cache-busting روی هشِ Viteـه.
	 */
	if ( ! empty( $entry_data['css'] ) ) {
		foreach ( $entry_data['css'] as $i => $css_file ) {
			$css_path = JLUXE_ASSET_DIR . '/' . $css_file;
			wp_enqueue_style( 'jluxe-main-' . $i, JLUXE_ASSET_URI . '/' . $css_file, array(), is_file( $css_path ) ? (string) filemtime( $css_path ) : null );
		}
	}

	$route_styles = array(
		'home'     => array( 'src/styles/route-home.css', 'jluxe-route-home' ),
		'product'  => array( 'src/styles/route-product.css', 'jluxe-route-product' ),
		'cart'     => array( 'src/styles/route-cart-checkout.css', 'jluxe-route-cart-checkout' ),
		'checkout' => array( 'src/styles/route-cart-checkout.css', 'jluxe-route-cart-checkout' ),
		'account'  => array( 'src/styles/route-account-auth.css', 'jluxe-route-account-auth' ),
	);
	if ( isset( $route_styles[ $context ] ) ) {
		jluxe_enqueue_manifest_stylesheet( $route_styles[ $context ][0], $route_styles[ $context ][1] );
	}
	if ( in_array( $context, array( 'shop', 'search' ), true ) ) {
		jluxe_enqueue_manifest_stylesheet( 'src/styles/catalog-filter-chips.css', 'jluxe-catalog-filter-chips' );
	}
	if ( 'account' === $context ) {
		$auth_entry = $manifest['src/islands/AuthPage.jsx'] ?? array();
		foreach ( $auth_entry['css'] ?? array() as $i => $css_file ) {
			$css_path = JLUXE_ASSET_DIR . '/' . $css_file;
			if ( is_file( $css_path ) ) {
				wp_enqueue_style( 'jluxe-auth-page-' . $i, JLUXE_ASSET_URI . '/' . $css_file, array( 'jluxe-route-account-auth' ), (string) filemtime( $css_path ) );
			}
		}
	}
	$premium_chrome = 'premium' === jluxe_get_setting( 'header.variant', 'current' ) || 'premium' === jluxe_get_setting( 'footer.variant', 'current' );
	if ( $premium_chrome || 'canva_home' === $variant ) {
		jluxe_enqueue_manifest_stylesheet( 'src/styles/design-variants.css', 'jluxe-design-variants' );
	}
	if ( 'canva_home' === $variant ) {
		jluxe_enqueue_manifest_stylesheet( 'src/styles/variant-canva-home.css', 'jluxe-variant-canva-home' );
	} elseif ( 'neumorphism' === $variant ) {
		jluxe_enqueue_manifest_stylesheet( 'src/styles/neumorphism-refinements.css', 'jluxe-neumorphism-refinements' );
	} elseif ( 'warm_sage_walnut' === $variant ) {
		jluxe_enqueue_manifest_stylesheet( 'src/styles/variant-warm-sage-walnut.css', 'jluxe-variant-warm-sage-walnut' );
	}

	$js_path = JLUXE_ASSET_DIR . '/' . $entry_data['file'];
	/*
	 * This entry is emitted as type="module" by jluxe_module_script_attrs().
	 * Module scripts are deferred by the browser, so placing the tag in head
	 * starts its download early without executing storefront code before HTML
	 * parsing completes. This shortens the JS discovery chain without making it
	 * render-blocking.
	 */
	if ( 'checkout' !== $context ) {
		wp_enqueue_script( 'jluxe-main', JLUXE_ASSET_URI . '/' . $entry_data['file'], array(), is_file( $js_path ) ? (string) filemtime( $js_path ) : null, false );
	}
}
add_action( 'wp_enqueue_scripts', 'jluxe_enqueue_assets' );

/** Fail visibly for administrators if a deployment omitted the built assets. */
function jluxe_assets_admin_notice(): void {
	if ( ! current_user_can( 'edit_theme_options' ) || jluxe_is_dev() ) {
		return;
	}
	$manifest = jluxe_vite_manifest();
	$entry = $manifest['src/main.js'] ?? array();
	$required_css_entries = array(
		'src/styles/design-variants.css',
		'src/styles/variant-canva-home.css',
		'src/styles/neumorphism-refinements.css',
		'src/styles/variant-warm-sage-walnut.css',
		'src/styles/route-product.css',
		'src/styles/route-cart-checkout.css',
		'src/styles/route-account-auth.css',
		'src/styles/catalog-filter-chips.css',
		'src/styles/route-home.css',
		'src/styles/pending-order-recovery.css',
	);
	$files = array_merge( array( $entry['file'] ?? '' ), $entry['css'] ?? array() );
	$search_discovery_css = $manifest['src/islands/SearchDiscovery.js']['css'] ?? array();
	if ( ! $search_discovery_css ) {
		$files[] = '';
	}
	$files = array_merge( $files, $search_discovery_css );
	foreach ( $required_css_entries as $css_entry ) {
		$files[] = $manifest[ $css_entry ]['file'] ?? '';
	}
	$auth_css = $manifest['src/islands/AuthPage.jsx']['css'] ?? array();
	if ( ! $auth_css ) {
		$files[] = '';
	}
	$files = array_merge( $files, $auth_css );
	$assistant_css = $manifest['src/islands/AiAssistant.js']['css'] ?? array();
	if ( ! $assistant_css ) {
		$files[] = '';
	}
	$files = array_merge( $files, $assistant_css );
	foreach ( $files as $file ) {
		if ( ! $file || ! is_file( JLUXE_ASSET_DIR . '/' . $file ) ) {
			echo '<div class="notice notice-error"><p>' . esc_html__( 'فایل‌های فرانت‌اند زرین ناقص است. خروجی کامل npm ci و npm run build (پوشهٔ assets/compiled همراه manifest.json) را بارگذاری کنید.', 'jluxe' ) . '</p></div>';
			break;
		}
	}
}
add_action( 'admin_notices', 'jluxe_assets_admin_notice' );


/**
 * اسکلتون/شیمرِ لودینگِ عکس — سراسریِ کاملِ سایت (نه فقط ووکامرس)، چون
 * قرار نیست فقط روی کارتِ محصول باشه؛ هر <img> جایی از سایت (وبلاگ،
 * صفحات ثابت، هرجا) باید تا لود شدنش این افکت رو داشته باشه. برای همین
 * این‌جا (نه inc/woocommerce.php) enqueue می‌شه — بدونِ هیچ شرطی، جدا از
 * ووکامرس فعال بودن یا نوعِ صفحه.
 */
function jluxe_enqueue_img_skeleton(): void {
	$path = JLUXE_THEME_DIR . '/assets/js/img-skeleton.js';
	wp_enqueue_script(
		'jluxe-img-skeleton',
		JLUXE_THEME_URI . '/assets/js/img-skeleton.js',
		array(),
		file_exists( $path ) ? (string) filemtime( $path ) : null,
		array( 'in_footer' => true, 'strategy' => 'defer' ) // فوتر عمداً — حالتِ «شیمر» پیش‌فرضِ خودِ CSS (img:not(.jluxe-img-loaded)) بدونِ نیاز به هیچ کلاسی از JS از همون اول برقراره؛ کارِ این اسکریپت فقط حذفِ شیمر بعدِ لودِ واقعیه، پس نیازی به بلاک‌کردنِ رندرِ صفحه در <head> نیست.
	);
}
add_action( 'wp_enqueue_scripts', 'jluxe_enqueue_img_skeleton' );

/**
 * رنگِ رابطِ مرورگر در موبایل (theme-color) — نوارِ بالای مرورگر هم‌رنگِ
 * پس‌زمینهٔ فروشگاه می‌شود (حسِ اپ). قابل تغییر با فیلتر.
 */
function jluxe_mobile_theme_color(): void {
	$settings = jluxe_get_theme_settings();
	$default  = 'warm_sage_walnut' === ( $settings['visual_design']['variant'] ?? 'current' )
		? '#FAF8F3'
		: ( sanitize_hex_color( (string) ( $settings['colors']['background'] ?? '#FAE8FD' ) ) ?: '#FAE8FD' );
	printf( '<meta name="theme-color" content="%s">' . "\n", esc_attr( (string) apply_filters( 'jluxe_theme_color', $default ) ) );
}
add_action( 'wp_head', 'jluxe_mobile_theme_color', 2 );

/**
 * فاوآیکون — اولویت با آپلودِ ادمین/آیکونِ سایتِ خودِ وردپرس
 * (jluxe_get_favicon_url در inc/theme-settings.php). اگه هیچ‌کدوم ست
 * نشده باشه (نصبِ تازه، هیچ تنظیمی هنوز انجام نشده)، دیگه به‌صورتِ ثابت
 * فاویکونِ برندِ جهیزیه لوکس تحمیل نمی‌شه — چیزی چاپ نمی‌شه، مرورگر
 * خودش fallback پیش‌فرض رو نشون می‌ده.
 */
function jluxe_favicon() {
	$url = function_exists( 'jluxe_get_favicon_url' ) ? jluxe_get_favicon_url() : '';
	if ( ! $url ) {
		return;
	}
	printf(
		'<link rel="icon" href="%1$s" sizes="any"><link rel="shortcut icon" href="%1$s">',
		esc_url( $url )
	);
}
add_action( 'wp_head', 'jluxe_favicon', 1 );

/**
 * Vite's client script and entry module must load as type="module".
 */
function jluxe_module_script_attrs( $tag, $handle ) {
	if ( in_array( $handle, array( 'jluxe-vite-client', 'jluxe-main', 'jluxe-pending-order-recovery', 'jluxe-pending-order-notice' ), true ) ) {
		$tag = preg_replace( '/\s+type=([\'\"])[^\'\"]*\1/i', '', $tag );
		$tag = str_replace( ' src=', ' type="module" src=', $tag );
	}
	return $tag;
}
add_filter( 'script_loader_tag', 'jluxe_module_script_attrs', 10, 2 );

/** Keep only the purchase-critical script chain out of optimizer delay/combine rewrites. */
function jluxe_protect_purchase_script_optimization( $tag, $handle ) {
	$purchase_handles = array( 'jluxe-main', 'jluxe-woocommerce', 'jluxe-woocommerce-product', 'jluxe-woocommerce-cart-checkout', 'jluxe-pending-order-recovery', 'jluxe-pending-order-notice', 'wc-add-to-cart', 'wc-add-to-cart-variation', 'wc-cart', 'jquery-core', 'underscore', 'wp-util' );
	if ( ! in_array( $handle, $purchase_handles, true ) ) {
		return $tag;
	}
	if ( false === strpos( $tag, 'data-no-optimize="1"' ) || false === strpos( $tag, 'data-litespeed-no-optimize="1"' ) ) {
		$tag = preg_replace_callback(
			'/<script\b[^>]*>/i',
			static function ( array $match ): string {
				$opening = preg_replace( '/\s+data-(?:litespeed-)?no-optimize=(?:"[^"]*"|\'[^\']*\')/i', '', $match[0] );
				return preg_replace( '/<script\b/i', '<script data-no-optimize="1" data-litespeed-no-optimize="1"', (string) $opening, 1 );
			},
			$tag,
			1
		);
	}
	return $tag;
}
add_filter( 'script_loader_tag', 'jluxe_protect_purchase_script_optimization', 20, 2 );

/** Mark only localized settings inline blocks; leave inline behavior scripts optimizable. */
function jluxe_protect_inline_public_settings( array $attributes, string $data ): array {
	if ( preg_match( '/\b(?:JLuxeThemeSettings|jluxeWcSettings|wc_add_to_cart_variation_params|_wpUtilSettings)\b/', $data ) ) {
		$attributes['data-no-optimize'] = '1';
		$attributes['data-litespeed-no-optimize'] = '1';
	}
	return $attributes;
}
add_filter( 'wp_inline_script_attributes', 'jluxe_protect_inline_public_settings', 10, 2 );

/**
 * اخطارِ واقعیِ Lighthouse («Render-blocking requests»، ~۱۶۵۰ میلی‌ثانیه فقط
 * برای jquery+jquery-migrate): این‌ها هنوز به‌صورتِ اسکریپتِ ساده/مسدودکننده
 * در <head> چاپ می‌شن.
 *
 * روشِ اول (جابه‌جاییِ group به فوتر) امتحان و رد شد — با تستِ زنده معلوم
 * شد اثر نداره: ووکامرس خودش wc-jquery-blockui (که به jquery وابسته‌ست) رو
 * با گروهِ ۰ (head) ثبت می‌کنه، و WP_Scripts::all_deps خودش وابستگیِ jquery
 * رو دوباره به گروهِ ۰ برمی‌گردونه تا وابستگیِ یک اسکریپتِ head همیشه زودتر
 * از خودش لود بشه — نتیجه: jquery همچنان مسدودکننده می‌موند.
 *
 * راه‌حلِ درست (تست‌شده): به‌جای جابه‌جاییِ group (موقعیتِ چاپ)، خودِ
 * strategy را defer می‌کنیم — یک ویژگیِ رسمیِ خودِ وردپرس از نسخه‌ی ۶.۳
 * («Script Loading Strategies») که مستقل از head/footer عمل می‌کنه: صفتِ
 * HTML «defer» به تگِ <script> اضافه می‌شه، پس مرورگر بدونِ مسدودکردنِ
 * رندر دانلودش می‌کنه و بعدِ پارس‌شدنِ کاملِ HTML (ولی هنوز به‌ترتیبِ درست)
 * اجراش می‌کنه — دقیقاً همون چیزی که خودِ ووکامرس برای اسکریپت‌های خودش
 * (wc-jquery-blockui و…) از قبل استفاده می‌کنه؛ این‌جا فقط همون رفتار رو
 * برای jquery/jquery-migrate/underscore/wp-util هم فعال می‌کنیم. با
 * زنده‌تست تأیید شد: افزودن‌به‌سبدِ AJAX، تغییرِ تنوع/متغیر، و مینی‌کارت
 * بدونِ مشکل کار می‌کنن (چون defer ترتیبِ اجرا رو حفظ می‌کنه، فقط دیرتر).
 */
function jluxe_defer_core_scripts_to_footer( $scripts ) {
	if ( is_admin() || empty( $scripts->registered ) ) {
		return;
	}
	foreach ( array( 'jquery-core', 'jquery-migrate', 'underscore', 'wp-util' ) as $handle ) {
		if ( isset( $scripts->registered[ $handle ] ) ) {
			$scripts->add_data( $handle, 'strategy', 'defer' );
		}
	}
}
add_action( 'wp_default_scripts', 'jluxe_defer_core_scripts_to_footer' );

/**
 * WooCommerce may register `jquery-blockui` as an alias without a source URL.
 * WordPress 6.3+ rejects loading strategies on aliases, so defer only the real
 * BlockUI script(s) with a non-empty source. Preserve dependency order/URLs.
 */
function jluxe_defer_woocommerce_blockui(): void {
	if ( is_admin() ) {
		return;
	}
	global $wp_scripts;
	if ( ! is_object( $wp_scripts ) || empty( $wp_scripts->registered ) ) {
		return;
	}
	foreach ( array( 'jquery-blockui', 'wc-jquery-blockui' ) as $handle ) {
		$registered_script = $wp_scripts->registered[ $handle ] ?? null;
		if ( is_object( $registered_script ) && ! empty( $registered_script->src ) ) {
			$wp_scripts->add_data( $handle, 'strategy', 'defer' );
		}
	}
}
add_action( 'wp_enqueue_scripts', 'jluxe_defer_woocommerce_blockui', 110 );

/**
 * اخطارِ واقعیِ Lighthouse («Render-blocking requests»، ~۱۷۷۰ میلی‌ثانیه):
 * چهار استایلِ خودِ ووکامرس (general/layout/smallscreen + wc-blocks) هنوز
 * به‌صورتِ <link rel="stylesheet"> معمولی و مسدودکننده لود می‌شن. برخلافِ
 * jquery (که فیلترِ strategy داشت)، خودِ ووکامرس برای CSS همچین فیلتری
 * نداره؛ برای همین این‌جا با فیلترِ رسمیِ style_loader_tag، فقط همین ۴
 * handleِ مشخص رو به تکنیکِ استانداردِ «media-swap» (همون کاری که پلاگین‌های
 * معروفِ بهینه‌سازی مثلِ Autoptimize/WP Rocket انجام می‌دن) تبدیل می‌کنیم:
 * media="print" باعث می‌شه مرورگر رندر رو منتظرش نذاره ولی بازم دانلودش
 * کنه، و onload خودش media رو به all برمی‌گردونه تا استایل کامل اعمال بشه —
 * محتوا/رفتار/ظاهرِ نهایی هیچ تغییری نمی‌کنه، فقط لحظه‌ی اعمال‌شدنش کمی
 * دیرتره؛ به‌جای remove/dequeue کامل (که ریسکِ شکستنِ چیزهایی مثلِ فونتِ
 * ستاره‌ی امتیاز یا overlayِ blockUI رو داره)، چیزی حذف نمی‌شه. تگِ
 * <noscript> هم fallback برای حالتِ بدونِ JS رو تضمین می‌کنه.
 */
function jluxe_defer_woocommerce_styles( $tag, $handle ) {
	/*
	 * باگِ واقعیِ دوم (بعدِ آپلود، با اندازه‌گیریِ واقعیِ network بعدِ فونت‌ساب‌ست
	 * پیدا شد): چون سایت RTLه، خودِ ووکامرس این چهار استایل رو با هندلِ
	 * پسوند-دار «-rtl» رجیستر/enqueue می‌کنه (woocommerce-general-rtl،
	 * woocommerce-layout-rtl، woocommerce-smallscreen-rtl، wc-blocks-style-rtl)
	 * نه هندلِ ساده — یعنی این فیلتر از همون اول (حتی قبل از باگِ اولِ media)
	 * هیچ‌وقت واقعاً اجرا نشده بود، چون in_array هیچ‌کدوم از این چهار هندلِ
	 * واقعی رو پیدا نمی‌کرد. الان هم نسخه‌ی ساده و هم نسخه‌ی -rtl چک می‌شن —
	 * برای سایت‌های LTR هم بی‌ضرره.
	 */
	$deferred_handles = array(
		'woocommerce-general',
		'woocommerce-layout',
		'woocommerce-smallscreen',
		'wc-blocks-style',
		'woocommerce-general-rtl',
		'woocommerce-layout-rtl',
		'woocommerce-smallscreen-rtl',
		'wc-blocks-style-rtl',
		'jluxe-page-motion',
		'jluxe-pending-order-notice',
		'jluxe-ai-assistant-enhance',
		'rank-math',
	);
	if ( ! in_array( $handle, $deferred_handles, true ) ) {
		return $tag;
	}
	/*
	 * باگِ واقعیِ نسخه‌ی اول (قبل از هر آپلودی پیدا و رفع شد): این‌جا فرض
	 * شده بود media همیشه 'all'ه، ولی woocommerce-smallscreen خودش از قبل
	 * media='only screen and (max-width: 768px)' داره — یعنی دقیقاً همون
	 * حالتی که موبایل (تنها هدفِ واقعیِ این استایل) رو تحتِ تأثیر می‌ذاره.
	 * regexِ قبلی این مقدار رو پیدا نمی‌کرد و یک attributeِ media تکراری
	 * اضافه می‌کرد (HTML نامعتبر، و onload هیچ‌وقت اجرا نمی‌شد). الان مقدارِ
	 * واقعیِ media هرچی که باشه استخراج و به‌جای هاردکد 'all'، همون توی
	 * onload برگردونده می‌شه.
	 */
	if ( ! preg_match( "/media=(['\"])([^'\"]*)\\1/", $tag, $m ) ) {
		return $tag;
	}
	$original_media = esc_attr( $m[2] );
	$deferred_tag   = preg_replace( "/media=(['\"])[^'\"]*\\1/", 'media="print" onload="this.media=\'' . $original_media . '\'"', $tag, 1 );
	return $deferred_tag . '<noscript>' . $tag . '</noscript>';
}
add_filter( 'style_loader_tag', 'jluxe_defer_woocommerce_styles', 10, 2 );

/**
 * اخطارِ واقعیِ Lighthouse («Render-blocking requests») — نسخه‌ی جدیدترِ
 * گزارش: jQuery و استایل‌های ووکامرس (بالاتر) از قبل درست‌ان، ولی چند
 * اسکریپتِ کوچیکِ دیگه با اسمِ هش‌مانند (…js/4260948….js?ver=b3216 و…)
 * هنوز مسدودکننده‌ان. این الگو (نامِ فایلِ هش‌شده + ?ver=هشِ کوتاه) دقیقاً
 * شبیهِ خروجیِ افزونه‌ی Code Snippets (هر قطعه‌کد به‌عنوانِ یک فایلِ جدا با
 * هشِ محتوا به‌عنوانِ نسخه) است — یعنی این‌ها بخشی از این پوسته نیستن، پس
 * نمی‌تونیم مستقیم فایل‌هاشون رو ویرایش کنیم؛ فقط می‌تونیم نحوه‌ی
 * لودشدنشون رو (مثلِ همون کاری که برای jQuery/ووکامرس بالاتر کردیم)
 * defer کنیم.
 *
 * چون handle این‌ها (برخلافِ jquery-core/ووکامرس) از قبل مشخص نیست و
 * می‌تونه هر بار عوض بشه، به‌جای فهرستِ ثابتِ handle، هر اسکریپتی که نه از
 * wp-includes (هسته) و نه از خودِ این پوسته (JLUXE_THEME_URI) باشه رو
 * defer می‌کنیم — یعنی دقیقاً «اسکریپت‌های افزونه‌های دیگه».
 *
 * عمداً پشتِ یک تنظیمِ خاموش-به‌طورِ-پیش‌فرض (performance.defer_third_party_scripts)
 * گذاشته شده، نه همیشه فعال — چون برخلافِ jQuery/ووکامرس که از قبل زنده‌
 * تست شدن، این‌جا نمی‌دونیم کدوم قطعه‌کد ممکنه فرضِ اجرای فوری/هم‌زمان
 * داشته باشه؛ ادمین خودش از پیشخوان ← تنظیماتِ پوسته ← عملکرد فعالش
 * می‌کنه و اگه چیزی به‌هم ریخت، از همون‌جا خاموشش می‌کنه.
 */
function jluxe_defer_third_party_scripts( $tag, $handle, $src ) {
	if ( is_admin() || ! $src ) {
		return $tag;
	}
	$perf = jluxe_get_theme_settings()['performance'] ?? array();
	if ( empty( $perf['defer_third_party_scripts'] ) ) {
		return $tag;
	}
	// از قبل defer/async/module هست — کاری نداریم.
	if ( preg_match( '/\s(defer|async)(=|\s|>)/', $tag ) || false !== strpos( $tag, 'type="module"' ) ) {
		return $tag;
	}
	// هسته‌ی خودِ وردپرس (jquery و…) از قبل با روشِ رسمیِ strategy مدیریت می‌شه.
	if ( false !== strpos( $src, '/wp-includes/' ) ) {
		return $tag;
	}
	// اسکریپت‌های خودِ این پوسته دست‌نخورده می‌مونن — چون یا از قبل type="module"ان
	// (jluxe_module_script_attrs)، یا (مثلِ homepage.js/img-skeleton.js) به ترتیبِ
	// اجرای هم‌زمانِ فعلی نیاز دارن.
	if ( false !== strpos( $src, get_template_directory_uri() ) ) {
		return $tag;
	}
	return str_replace( ' src=', ' defer src=', $tag );
}
add_filter( 'script_loader_tag', 'jluxe_defer_third_party_scripts', 10, 3 );

require_once JLUXE_THEME_DIR . '/inc/compat.php'; // R86 — هلپرهای رشته‌ای (بدونِ وابستگیِ اجباری به mbstring)
require_once JLUXE_THEME_DIR . '/inc/assets.php';
require_once JLUXE_THEME_DIR . '/inc/soft-navigation.php';
require_once JLUXE_THEME_DIR . '/inc/page-motion.php';
require_once JLUXE_THEME_DIR . '/inc/page-skeleton.php';
require_once JLUXE_THEME_DIR . '/inc/security.php';
require_once JLUXE_THEME_DIR . '/inc/icons.php';
require_once JLUXE_THEME_DIR . '/inc/urls.php';
require_once JLUXE_THEME_DIR . '/inc/qa.php';
require_once JLUXE_THEME_DIR . '/inc/woocommerce.php';
require_once JLUXE_THEME_DIR . '/inc/featured-products.php';
require_once JLUXE_THEME_DIR . '/inc/product-specifications.php';
require_once JLUXE_THEME_DIR . '/inc/product-faq.php';
require_once JLUXE_THEME_DIR . '/inc/ai-tickets.php';
require_once JLUXE_THEME_DIR . '/inc/attribute-swatches.php';
require_once JLUXE_THEME_DIR . '/inc/theme-settings.php';
require_once JLUXE_THEME_DIR . '/inc/seo-geo.php';
require_once JLUXE_THEME_DIR . '/inc/checkout-login.php';
require_once JLUXE_THEME_DIR . '/inc/dsn-address-flow/dsn-address-flow.php';
require_once JLUXE_THEME_DIR . '/inc/store-closure.php';
require_once JLUXE_THEME_DIR . '/inc/mobile-app-api.php';
require_once JLUXE_THEME_DIR . '/inc/ai-live-chat.php';
require_once JLUXE_THEME_DIR . '/inc/storefront-personalization.php';
require_once JLUXE_THEME_DIR . '/inc/stock-alert.php';
require_once JLUXE_THEME_DIR . '/inc/announcement-bar.php';
require_once JLUXE_THEME_DIR . '/inc/ai-comments.php';
require_once JLUXE_THEME_DIR . '/inc/order-tracking.php';
require_once JLUXE_THEME_DIR . '/inc/order-label.php';
require_once JLUXE_THEME_DIR . '/inc/invoice.php';
if ( is_admin() || ( defined( 'JLUXE_TESTING' ) && JLUXE_TESTING ) ) {
	// These modules register only wp-admin screens and admin-post/wp_ajax handlers.
	require_once JLUXE_THEME_DIR . '/inc/product-manager.php';
	require_once JLUXE_THEME_DIR . '/inc/ai-product-writer.php';
	require_once JLUXE_THEME_DIR . '/inc/site-diagnosis.php';
}
require_once JLUXE_THEME_DIR . '/inc/required-pages.php';
/*
 * افزونه‌ی «ویرایشگر/بهینه‌سازِ تصویر» (inc/image-optimizer.php + inc/image-optimizer/)
 * طبقِ درخواستِ صریحِ کاربر کاملاً از پوسته حذف شد — داشت تصاویرِ محصولات
 * رو بدونِ اینکه محلِ تنظیماتش مشخص/قابل‌کنترل باشه کراپ می‌کرد. اگه این
 * روی سایتِ زنده جداگانه هم به‌عنوانِ یک پلاگینِ واقعی (نه بخشی از این
 * پوسته) نصب/فعال شده باشه، باید از پیشخوان ← افزونه‌ها هم غیرفعال/حذف
 * بشه — این حذف فقط نسخه‌ی داخلِ خودِ پوسته رو برمی‌داره.
 */
/*
 * افزونه‌ی «پیامکِ رونق» (inc/sms.php + inc/sms/ — ملی‌پیامک/کاوه‌نگار +
 * ای‌بازار پست، سبد رها‌شده، اتوماسیون، کیف‌پول و...) طبقِ درخواستِ صریحِ
 * کاربر کاملاً از پوسته حذف شد تا به‌جاش پلاگینِ مستقلِ «رونق» رو خودش نصب
 * کنه — قبلاً هم‌زمان همون کدِ ادغام‌شده در تم + پلاگینِ جداگانه («ای‌بازار»
 * و «ارسالِ کد رهگیریِ رونق») هر دو در ووکامرس دیده می‌شدن، یعنی تداخل/
 * تکرار واقعی بود. هیچ فایلِ دیگه‌ای از تم به کلاس‌های JSMS_* یا jsms_get()
 * وابسته نبود (بررسی‌شده) — inc/order-tracking.php فقط کلیدهای متای
 * _jsms_tracking/_jsms_courier رو (که همچنان توسطِ پلاگینِ مستقلِ رونق نوشته
 * می‌شن، چون کدش همونه) به‌عنوانِ fallback می‌خونه، پس صفحه‌ی پیگیریِ سفارش
 * بدونِ تغییر کار می‌کنه. سیستمِ «ورود با پیامک (OTP)» (inc/theme-settings-sms.php)
 * کاملاً جداست و دست‌نخورده موند.
 */
require_once JLUXE_THEME_DIR . '/inc/search.php';
require_once JLUXE_THEME_DIR . '/inc/cart-ux.php';
require_once JLUXE_THEME_DIR . '/inc/reviews.php';
require_once JLUXE_THEME_DIR . '/inc/pwa.php'; // R88 — PWAِ امن (بدونِ کشِ HTML)

/** Identify the configured WooCommerce account page, independent of its slug. */
function jluxe_is_woocommerce_account_page(): bool {
	return function_exists( 'is_account_page' ) && is_account_page();
}

/** The account layout keeps navigation/support but omits the site-wide footer. */
function jluxe_should_render_site_footer(): bool {
	return ! jluxe_is_woocommerce_account_page() && ! empty( jluxe_get_setting( 'footer.enabled', true ) );
}

/**
 * تضمینِ اینکه صفحه‌ی «ورود» همیشه همون UI اختصاصیِ خودمون
 * (page-my-account.php → جزیره‌ی auth-page، وصل به سیستمِ پیامکی) باشه،
 * نه فرمِ پیش‌فرضِ ووکامرس.
 *
 * باگِ واقعیِ گزارش‌شده («لاگینِ اختصاصیِ ما گم شده، لاگینِ ووکامرس رو
 * می‌بینم»): page-my-account.php فقط وقتی اجرا می‌شه که اسلاگِ صفحه‌ی
 * وردپرس دقیقاً «my-account» باشه (تطبیقِ استانداردِ خودِ وردپرس بر اساسِ
 * اسلاگ). اگه صفحه‌ی «حساب کاربری» ووکامرس (پیشخوان ← ووکامرس ← تنظیمات
 * ← پیشرفته ← صفحات) هر زمانی روی یه صفحه‌ی دیگه (با اسلاگِ متفاوت) ست
 * شده باشه — که خیلی راحت با یه ویزاردِ نصبِ افزونه یا تغییرِ دستی پیش
 * میاد — page-my-account.php دیگه هیچ‌وقت اجرا نمی‌شه، و به‌جاش همون
 * فرم/تمپلیتِ پیش‌فرضِ ووکامرس (woocommerce/myaccount/my-account.php)
 * نشون داده می‌شه، که دقیقاً همون چیزیه که گزارش شد.
 *
 * راه‌حل: به‌جای تکیه‌کردن به اسلاگ، از is_account_page() خودِ ووکامرس
 * استفاده می‌کنیم — این تابع همیشه، صرف‌نظر از اسلاگ/شناسه‌ی واقعیِ
 * صفحه، درست تشخیص می‌ده که «این همون صفحه‌ی حساب کاربریِ واقعیه یا نه».
 */
function jluxe_force_my_account_template( string $template ): string {
	if ( jluxe_is_woocommerce_account_page() && ! is_admin() ) {
		$custom = JLUXE_THEME_DIR . '/page-my-account.php';
		if ( file_exists( $custom ) ) {
			return $custom;
		}
	}
	return $template;
}
add_filter( 'template_include', 'jluxe_force_my_account_template', 99 );

/**
 * Shared by classic storefront scripts. Keep it discoverable in the head but
 * defer execution: WordPress preserves dependencies, and every classic
 * consumer is deferred as well, so this small helper never blocks first paint.
 */
function jluxe_enqueue_storefront_utils(): void {
	$file = '/assets/js/storefront-utils.js';
	wp_enqueue_script(
		'jluxe-storefront-utils',
		JLUXE_THEME_URI . $file,
		array(),
		(string) filemtime( JLUXE_THEME_DIR . $file ),
		array(
			'in_footer' => false,
			'strategy'  => 'defer',
		)
	);
}
add_action( 'wp_enqueue_scripts', 'jluxe_enqueue_storefront_utils', 5 );

/** Decide whether optional editor content is safe to append to an info page. */
function jluxe_should_render_info_page_editor_content( $page, array $settings ): bool {
	if ( ! $page instanceof WP_Post || '' === trim( wp_strip_all_tags( (string) $page->post_content ) ) ) { return false; }
	$guide_sources = array(
		'shopping-guide' => array( 'guide_pages', 'shopping_guide' ),
		'payment-guide' => array( 'guide_pages', 'payment_guide' ),
		'shipping-and-order-tracking' => array( 'guide_pages', 'shipping_tracking' ),
		'returns-and-exchanges' => array( 'guide_pages', 'returns_exchanges' ),
		'faq' => array( 'faq', 'items' ),
		'jluxe-help-center' => array( 'guide_pages', 'track_order' ),
		'about-us' => array( 'info_pages', 'about' ),
		'contact-us' => array( 'info_pages', 'contact' ),
	);
	$slug = sanitize_title( (string) ( $page->post_name ?? '' ) );
	$template_sources = array(
		'page-shopping-guide.php' => 'shopping-guide', 'page-payment-guide.php' => 'payment-guide',
		'page-shipping-and-order-tracking.php' => 'shipping-and-order-tracking', 'page-returns-and-exchanges.php' => 'returns-and-exchanges',
		'page-faq.php' => 'faq', 'page-jluxe-help-center.php' => 'jluxe-help-center', 'page-about-us.php' => 'about-us', 'page-contact-us.php' => 'contact-us',
	);
	if ( function_exists( 'get_page_template_slug' ) ) {
		$template = basename( (string) get_page_template_slug( $page ) );
		if ( isset( $template_sources[ $template ] ) ) { $slug = $template_sources[ $template ]; }
	}
	if ( ! isset( $guide_sources[ $slug ] ) ) { return true; }
	if ( empty( $settings['guide_pages']['show_editor_content'] ) ) { return false; }
	list( $section, $key ) = $guide_sources[ $slug ];
	$source = $settings[ $section ][ $key ] ?? array();
	$flatten = static function ( $value ) use ( &$flatten ): array {
		if ( is_array( $value ) ) { $parts = array(); foreach ( $value as $child ) { $parts = array_merge( $parts, $flatten( $child ) ); } return $parts; }
		return is_string( $value ) || is_numeric( $value ) ? array( wp_strip_all_tags( (string) $value ) ) : array();
	};
	$normalize = static function ( string $value ): string {
		$value = html_entity_decode( $value, ENT_QUOTES | ENT_HTML5, 'UTF-8' );
		$value = strtolower( $value );
		$value = strtr( $value, array( 'ي' => 'ی', 'ى' => 'ی', 'ك' => 'ک', 'ؤ' => 'و', 'ئ' => 'ی' ) );
		return preg_replace( '/[\s\p{P}\p{S}\p{Z}]+/u', '', $value ) ?? '';
	};
	$post_text = $normalize( wp_strip_all_tags( (string) $page->post_content ) );
	if ( '' === $post_text ) { return false; }
	$source_text = $normalize( implode( ' ', $flatten( $source ) ) );
	if ( '' === $source_text ) { return true; }
	return ! ( $post_text === $source_text || false !== strpos( $source_text, $post_text ) || false !== strpos( $post_text, $source_text ) );
}

/** Print optional editor-authored copy beneath custom informational templates. */
function jluxe_render_info_page_editor_content(): void {
	global $post;
	if ( ! $post instanceof WP_Post || ! function_exists( 'jluxe_should_render_info_page_editor_content' ) ) { return; }
	if ( ! jluxe_should_render_info_page_editor_content( $post, jluxe_get_theme_settings() ) ) { return; }
	$content = apply_filters( 'the_content', (string) $post->post_content );
	echo '<section class="jluxe-info-page-editor-content mx-auto my-8 w-full max-w-[1000px] px-4" aria-label="محتوای تکمیلی صفحه"><div class="jluxe-panel rounded-2xl border border-border bg-surface p-5 md:p-8">' . $content . '</div></section>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
}

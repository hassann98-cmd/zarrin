<?php
/**
 * مدیریتِ سیستماتیکِ asset ها — یک نقطهٔ تصمیم برای «این صفحه به چه چیزی نیاز دارد».
 *
 * R62 (نقشهٔ راه فاز ۱): به‌جای enqueue/dequeue های پراکنده، بافتِ صفحه یک بار
 * با jluxe_page_context() مشخص می‌شود، برنامهٔ asset ها با jluxe_asset_plan()
 * از روی همان بافت ساخته و با فیلترِ jluxe_asset_plan قابل تغییر است، و
 * jluxe_apply_asset_plan() دیر (اولویت ۱۰۰) اجرا می‌شود و هر چیزی را که در
 * برنامه نباشد از صف حذف می‌کند.
 *
 * مرزِ تأیید: این منطق سمتِ سرور است و با مجموعهٔ ایزولهٔ tests/php/run.php
 * راستی‌آزمایی می‌شود؛ رفتارِ واقعیِ مرورگر/فروشگاهِ زنده در این محیط
 * آزمون نیست (WooCommerce نصب نیست).
 */

defined( 'ABSPATH' ) || exit;

/**
 * بافتِ فعلیِ صفحه — یکی از:
 * home | product | cart | checkout | account | shop | search | 404 | blog |
 * singular | archive | generic
 *
 * ترتیبِ شرط‌ها مهم است: صفحاتِ ووکامرس (سبد/چک‌اوت/حساب) در وردپرس «صفحه»
 * هستند و is_singular() را هم true می‌دهند؛ پس قبل از آن‌ها چک می‌شوند.
 * همهٔ conditional ها با function_exists گارد شده‌اند تا بدونِ ووکامرس هم
 * (مثل محیطِ آزمون) هیچ فیتالی رخ ندهد.
 */
/** Return the asset context for the queried route without mistaking store pages for landings. */
function jluxe_page_context(): string {
	// WooCommerce routes always win, even when they are backed by ordinary Pages.
	if ( function_exists( 'is_product' ) && is_product() ) { return 'product'; }
	if ( function_exists( 'is_cart' ) && is_cart() ) { return 'cart'; }
	if ( function_exists( 'is_checkout' ) && is_checkout() ) { return 'checkout'; }
	if ( function_exists( 'is_account_page' ) && is_account_page() ) { return 'account'; }
	if ( function_exists( 'is_shop' ) && is_shop() ) { return 'shop'; }
	if ( function_exists( 'is_product_taxonomy' ) && is_product_taxonomy() ) { return 'shop'; }
	if ( function_exists( 'is_tax' ) && is_tax() ) { return 'shop'; }
	if ( function_exists( 'is_front_page' ) && is_front_page() ) { return 'home'; }
	if ( function_exists( 'jluxe_visual_builder_preview_request_is_authorized' ) && jluxe_visual_builder_preview_request_is_authorized() ) { return 'home'; }
	if ( function_exists( 'jluxe_is_visual_builder_landing_page' ) && jluxe_is_visual_builder_landing_page() ) { return 'home'; }
	if ( function_exists( 'is_search' ) && is_search() ) { return 'search'; }
	if ( function_exists( 'is_404' ) && is_404() ) { return '404'; }
	if ( function_exists( 'is_home' ) && ( is_home() || is_category() || is_tag() || is_date() ) ) { return 'blog'; }
	if ( function_exists( 'is_singular' ) && is_singular() ) { return 'singular'; }
	if ( function_exists( 'is_post_type_archive' ) && is_post_type_archive() ) { return 'archive'; }
	return 'generic';
}

function jluxe_default_asset_plan( string $context ): array {
	$has_product_ui = in_array(
		$context,
		array( 'home', 'product', 'cart', 'checkout', 'account', 'shop', 'search', 'singular' ),
		true
	);
	$is_lean = in_array( $context, array( 'blog', '404', 'archive', 'generic' ), true );

	return array(
		'context'          => $context,
		'theme_woo_ux'     => $has_product_ui,
		'woo_core_scripts' => ! $is_lean,
		'woo_css'          => ! $is_lean,
		'cart_fragments'   => function_exists( 'jluxe_get_setting' )
			? (bool) jluxe_get_setting( 'cart_checkout.cart_fragments_compatibility', false )
			: false, // opt-in for plugins that integrate with WooCommerce fragments.
		'jquery_migrate'   => false, // The legacy shim is off by default everywhere; extensions can opt back in through jluxe_asset_plan.
	);
}

/**
 * برنامهٔ asset های صفحهٔ فعلی — قابل فیلتر از افزونه/چایلدتم:
 * add_filter( 'jluxe_asset_plan', function ( $plan, $context ) { ... } , 10, 2 );
 *
 * @return array<string, mixed>
 */
function jluxe_asset_plan(): array {
	$context = jluxe_page_context();
	$plan    = jluxe_default_asset_plan( $context );

	/**
	 * تغییرِ برنامهٔ asset هر صفحه — هر کلیدی که false شود در
	 * jluxe_apply_asset_plan() از صف حذف می‌شود.
	 */
	return apply_filters( 'jluxe_asset_plan', $plan, $context ); // phpcs:ignore WordPress.NamingConventions.ValidHookName
}

/**
 * اجرای برنامه — اولویتِ ۱۰۰ یعنی بعد از همهٔ enqueue های تم و ووکامرس،
 * پیش از چاپ صف (wp_enqueue_scripts → رندرِ قالب).
 */
function jluxe_apply_asset_plan(): void {
	$plan = jluxe_asset_plan();

	$dequeue_scripts = static function ( array $handles ): void {
		foreach ( $handles as $handle ) {
			wp_dequeue_script( $handle );
		}
	};
	$dequeue_styles = static function ( array $handles ): void {
		foreach ( $handles as $handle ) {
			wp_dequeue_style( $handle );
		}
	};

	if ( empty( $plan['theme_woo_ux'] ) ) {
		$dequeue_scripts( array( 'jluxe-woocommerce', 'jluxe-woocommerce-product', 'jluxe-woocommerce-cart-checkout', 'wc-add-to-cart-variation' ) );
	}

	if ( 'product' !== ( $plan['context'] ?? '' ) ) {
		// Quick-variant modal loads its dependencies only when opened; only a single-product form needs them up front.
		$dequeue_scripts( array( 'wc-add-to-cart-variation' ) );
	}
	if ( ! in_array( $plan['context'] ?? '', array( 'cart', 'checkout' ), true ) ) {
		$dequeue_styles( array( 'partial-payment-blocks-integration' ) );
	}

	if ( empty( $plan['cart_fragments'] ) ) {
		// مینی‌کارتِ تم REST-based است؛ fragments فقط AJAX/session اضافه می‌سازد.
		$dequeue_scripts( array( 'wc-cart-fragments' ) );
	}

	if ( empty( $plan['woo_core_scripts'] ) ) {
		$dequeue_scripts(
			array(
				'wc-add-to-cart',
				'wc-add-to-cart-variation',
				'wc-single-product',
				'wc-cart',
				'wc-checkout',
				'wc-cart-fragments',
				'wc-price-format',
				'wc-address-i18n',
				'select2',
				'selectWoo',
				'jquery-blockui',
				'prettyPhoto',
				'prettyPhoto-init',
				'zoom',
			)
		);
	}

	if ( empty( $plan['woo_css'] ) ) {
		$dequeue_styles(
			array(
				'woocommerce-general',
				'woocommerce-layout',
				'woocommerce-smallscreen',
				'woocommerce-inline',
				'wc-blocks-style',
				'wc-blocks-checkout-style',
			)
		);
	}

	if ( 'product' === ( $plan['context'] ?? '' ) && function_exists( 'jluxe_get_setting' ) && in_array( jluxe_get_setting( 'product_page.layout', 'default' ), array( 'reference', 'classic' ), true ) ) {
		// The reference/classic layouts render their own gallery and do not call Woo's gallery runtime.
		// wc-single-product only initializes gallery zoom/slider/lightbox here; variation handling is a separate handle.
		$dequeue_scripts( array(
			'zoom', 'wc-zoom', 'flexslider', 'wc-flexslider', 'photoswipe', 'wc-photoswipe',
			'photoswipe-ui-default', 'wc-photoswipe-ui-default', 'wc-single-product',
		) );
		$dequeue_styles( array( 'photoswipe', 'photoswipe-default-skin' ) );
		if ( function_exists( 'remove_action' ) ) {
			remove_action( 'wp_footer', 'woocommerce_photoswipe', 10 );
		}
	}

	if ( empty( $plan['jquery_migrate'] ) ) {
		$dequeue_scripts( array( 'jquery-migrate' ) );
	}
}
add_action( 'wp_enqueue_scripts', 'jluxe_apply_asset_plan', 100 );

/** Remove shipping-plugin Select2 assets when the cart has no shipping calculator. */
function jluxe_dequeue_cart_shipping_selectors(): void {
	if ( 'cart' !== jluxe_page_context() || 'no' !== get_option( 'woocommerce_enable_shipping_calc' ) ) {
		return;
	}

	wp_dequeue_script( 'select2' );
	wp_dequeue_script( 'selectWoo' );
	wp_dequeue_style( 'select2' );
	wp_dequeue_style( 'selectWoo' );
}
add_action( 'wp_enqueue_scripts', 'jluxe_dequeue_cart_shipping_selectors', 1100 );

/** Enqueue the tiny recovery controller only on WooCommerce's private routes. */
function jluxe_enqueue_pending_order_recovery_assets(): void {
	if ( ! function_exists( 'jluxe_pending_recovery_enabled' ) || ! jluxe_pending_recovery_enabled() ) {
		return;
	}
	$context = jluxe_page_context();
	if ( ! in_array( $context, array( 'cart', 'checkout', 'account' ), true ) ) {
		return;
	}
	if ( ! defined( 'JLUXE_ASSET_DIR' ) || ! defined( 'JLUXE_ASSET_URI' ) ) {
		return;
	}
	$manifest_path = JLUXE_ASSET_DIR . '/manifest.json';
	if ( ! is_file( $manifest_path ) ) {
		return;
	}
	$manifest = json_decode( (string) file_get_contents( $manifest_path ), true );
	$script = is_array( $manifest ) ? ( $manifest['src/pending-order-recovery.js']['file'] ?? '' ) : '';
	$style = is_array( $manifest ) ? ( $manifest['src/styles/pending-order-recovery.css']['file'] ?? '' ) : '';
	if ( $script && is_file( JLUXE_ASSET_DIR . '/' . $script ) ) {
		wp_enqueue_script( 'jluxe-pending-order-recovery', JLUXE_ASSET_URI . '/' . $script, array(), (string) filemtime( JLUXE_ASSET_DIR . '/' . $script ), array( 'in_footer' => true, 'strategy' => 'defer' ) );
	}
	if ( $style && is_file( JLUXE_ASSET_DIR . '/' . $style ) ) {
		wp_enqueue_style( 'jluxe-pending-order-recovery', JLUXE_ASSET_URI . '/' . $style, array(), (string) filemtime( JLUXE_ASSET_DIR . '/' . $style ) );
	}
}
add_action( 'wp_enqueue_scripts', 'jluxe_enqueue_pending_order_recovery_assets', 25 );

/** Lightweight global notice assets contain no customer data; the AJAX response is private/no-store. */
function jluxe_enqueue_pending_global_notice_assets(): void {
	$context = function_exists( 'jluxe_page_context' ) ? jluxe_page_context() : '';
	if ( is_admin() || in_array( $context, array( 'cart', 'checkout', 'account' ), true ) || ! function_exists( 'jluxe_pending_recovery_enabled' ) || ! jluxe_pending_recovery_enabled() || ! defined( 'JLUXE_ASSET_DIR' ) || ! defined( 'JLUXE_ASSET_URI' ) ) {
		return;
	}
	$manifest_path = JLUXE_ASSET_DIR . '/manifest.json';
	if ( ! is_file( $manifest_path ) ) {
		return;
	}
	$manifest = json_decode( (string) file_get_contents( $manifest_path ), true );
	$script = is_array( $manifest ) ? ( $manifest['src/pending-order-notice.js']['file'] ?? '' ) : '';
	$style = is_array( $manifest ) ? ( $manifest['src/styles/pending-order-notice.css']['file'] ?? '' ) : '';
	if ( $script && is_file( JLUXE_ASSET_DIR . '/' . $script ) ) {
		wp_enqueue_script( 'jluxe-pending-order-notice', JLUXE_ASSET_URI . '/' . $script, array(), (string) filemtime( JLUXE_ASSET_DIR . '/' . $script ), array( 'in_footer' => true, 'strategy' => 'defer' ) );
	}
	if ( $style && is_file( JLUXE_ASSET_DIR . '/' . $style ) ) {
		wp_enqueue_style( 'jluxe-pending-order-notice', JLUXE_ASSET_URI . '/' . $style, array(), (string) filemtime( JLUXE_ASSET_DIR . '/' . $style ) );
	}
}
add_action( 'wp_enqueue_scripts', 'jluxe_enqueue_pending_global_notice_assets', 26 );

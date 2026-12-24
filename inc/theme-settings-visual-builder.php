<?php
/**
 * صفحه‌ساز بصریِ اختیاری — یک پیش‌نویسِ مستقل از تنظیماتِ فعالِ صفحهٔ اصلی.
 * این رابط از همان انواع بخش، فیلدها و sanitizerهای بومیِ پوسته استفاده
 * می‌کند؛ فقط دکمهٔ «انتشار» تنظیماتِ فعال را تغییر می‌دهد.
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/builder-tree.php';
require_once __DIR__ . '/visual-builder-v2.php';

const JLUXE_VISUAL_BUILDER_PAGE = 'jluxe-visual-builder';
const JLUXE_VISUAL_BUILDER_DRAFT_OPTION = 'jluxe_visual_builder_draft';
const JLUXE_LANDING_BUILDER_ENABLED_META = '_jluxe_landing_builder_enabled';
const JLUXE_LANDING_BUILDER_DRAFT_META = '_jluxe_landing_builder_draft';
const JLUXE_LANDING_BUILDER_LIVE_META = '_jluxe_landing_builder_live';

/** Resolve a page-builder context only from a positive, explicit post ID. */
function jluxe_visual_builder_landing_request_id( $raw ): int {
	if ( ! is_scalar( $raw ) || ! preg_match( '/^[1-9][0-9]*$/', (string) $raw ) ) { return 0; }
	return absint( $raw );
}

/** Read and sanitize a standalone landing document without inheriting homepage sections. */
function jluxe_visual_builder_get_landing_page_homepage( int $post_id, bool $prefer_draft = true ): array {
	$empty = array( 'sections' => array(), 'mobile_category_swipe_hint_enabled' => false );
	if ( $post_id < 1 || 'page' !== get_post_type( $post_id ) ) { return $empty; }
	$draft = get_post_meta( $post_id, JLUXE_LANDING_BUILDER_DRAFT_META, true );
	$live = get_post_meta( $post_id, JLUXE_LANDING_BUILDER_LIVE_META, true );
	$source = $prefer_draft && is_array( $draft ) && is_array( $draft['sections'] ?? null ) ? $draft : ( is_array( $live ) && is_array( $live['sections'] ?? null ) ? $live : $empty );
	return jluxe_sanitize_homepage( $source, $empty );
}

/** Only ordinary, non-store pages may opt into the isolated landing renderer. */
function jluxe_is_visual_builder_landing_page( ?int $post_id = null ): bool {
	$post_id = $post_id ?? ( function_exists( 'get_queried_object_id' ) ? (int) get_queried_object_id() : ( function_exists( 'get_the_ID' ) ? (int) get_the_ID() : 0 ) );
	if ( $post_id < 1 || 'page' !== get_post_type( $post_id ) || ! function_exists( 'is_page' ) || ! is_page( $post_id ) ) { return false; }
	if ( ( function_exists( 'is_front_page' ) && is_front_page() ) || ( function_exists( 'is_product' ) && is_product() ) || ( function_exists( 'is_cart' ) && is_cart() ) || ( function_exists( 'is_checkout' ) && is_checkout() ) || ( function_exists( 'is_account_page' ) && is_account_page() ) || ( function_exists( 'is_shop' ) && is_shop() ) ) { return false; }
	if ( '1' === (string) get_post_meta( $post_id, JLUXE_LANDING_BUILDER_ENABLED_META, true ) ) { return true; }
	$preview_id = jluxe_visual_builder_landing_request_id( $_GET['jvb_post_id'] ?? 0 );
	return $preview_id === $post_id && function_exists( 'jluxe_visual_builder_preview_request_is_authorized' ) && jluxe_visual_builder_preview_request_is_authorized();
}

function jluxe_visual_builder_landing_meta_box(): void {
	add_meta_box( 'jluxe-landing-builder', 'صفحه‌ساز بصری زرین', 'jluxe_visual_builder_render_landing_meta_box', 'page', 'side', 'high' );
}
add_action( 'add_meta_boxes_page', 'jluxe_visual_builder_landing_meta_box' );

function jluxe_visual_builder_render_landing_meta_box( $post ): void {
	$post_id = isset( $post->ID ) ? absint( $post->ID ) : 0;
	if ( ! $post_id ) { return; }
	wp_nonce_field( 'jluxe_landing_builder_' . $post_id, '_jluxe_landing_builder_nonce' );
	$enabled = '1' === (string) get_post_meta( $post_id, JLUXE_LANDING_BUILDER_ENABLED_META, true );
	echo '<label><input type="checkbox" name="_jluxe_landing_builder_enabled" value="1" ' . checked( $enabled, true, false ) . ' /> فعال‌سازی حالت صفحه‌ساز بصری زرین برای این برگه</label>';
	$url = add_query_arg( array( 'page' => JLUXE_VISUAL_BUILDER_PAGE, 'post_id' => $post_id ), admin_url( 'admin.php' ) );
	echo '<p><a class="button button-primary" href="' . esc_url( $url ) . '">طراحی این برگه با صفحه‌ساز زرین</a></p>';
}

function jluxe_visual_builder_save_landing_meta( int $post_id ): void {
	if ( wp_is_post_revision( $post_id ) || ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) ) { return; }
	$nonce = is_string( $_POST['_jluxe_landing_builder_nonce'] ?? null ) ? sanitize_text_field( wp_unslash( $_POST['_jluxe_landing_builder_nonce'] ) ) : '';
	if ( '' === $nonce || ! wp_verify_nonce( $nonce, 'jluxe_landing_builder_' . $post_id ) || ! current_user_can( 'edit_post', $post_id ) || 'page' !== get_post_type( $post_id ) ) { return; }
	update_post_meta( $post_id, JLUXE_LANDING_BUILDER_ENABLED_META, isset( $_POST[ JLUXE_LANDING_BUILDER_ENABLED_META ] ) && '1' === (string) wp_unslash( $_POST[ JLUXE_LANDING_BUILDER_ENABLED_META ] ) ? '1' : '0' );
}
add_action( 'save_post_page', 'jluxe_visual_builder_save_landing_meta', 10, 1 );

function jluxe_visual_builder_landing_body_class( array $classes ): array {
	if ( jluxe_is_visual_builder_landing_page() && ! in_array( 'jluxe-landing-builder-page', $classes, true ) ) { $classes[] = 'jluxe-landing-builder-page'; }
	return $classes;
}
add_filter( 'body_class', 'jluxe_visual_builder_landing_body_class', 20, 1 );


/** query varهای preview ثبت می‌شوند تا canonical redirect امضای لینک را حذف نکند. */
function jluxe_visual_builder_register_preview_query_vars( array $vars ): array {
	foreach ( array( 'jluxe_builder_preview', 'jvb_nonce', 'jvb_revision', 'jvb_post_id' ) as $query_var ) {
		if ( ! in_array( $query_var, $vars, true ) ) {
			$vars[] = $query_var;
		}
	}
	return $vars;
}
add_filter( 'query_vars', 'jluxe_visual_builder_register_preview_query_vars' );

/** حالت تمام‌صفحه فقط روی همین route اعمال می‌شود. */
function jluxe_visual_builder_admin_body_class( string $classes ): string {
	$page = isset( $_GET['page'] ) && is_string( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : '';
	if ( JLUXE_VISUAL_BUILDER_PAGE === $page ) {
		$classes .= ' jluxe-visual-builder-screen';
	}
	return $classes;
}
add_filter( 'admin_body_class', 'jluxe_visual_builder_admin_body_class' );

/** فایل‌های builder فقط روی صفحهٔ مستقل بارگذاری می‌شوند. */
function jluxe_visual_builder_enqueue_assets( string $hook ): void {
	if ( false === strpos( $hook, 'page_' . JLUXE_VISUAL_BUILDER_PAGE ) ) {
		return;
	}

	jluxe_builder2_enqueue();
}
add_action( 'admin_enqueue_scripts', 'jluxe_visual_builder_enqueue_assets', 20 );

/**
 * خواندنِ پیش‌نویسِ جداگانه؛ در اولین بازدید فقط یک کپیِ درون‌حافظه‌ای از
 * چیدمانِ فعال ساخته می‌شود و هیچ گزینه‌ای در دیتابیس یا فرانت‌اند تغییر نمی‌کند.
 */
function jluxe_visual_builder_get_homepage(): array {
	$settings = jluxe_get_theme_settings();
	$live     = isset( $settings['homepage'] ) && is_array( $settings['homepage'] ) ? $settings['homepage'] : array();
	$stored   = get_option( JLUXE_VISUAL_BUILDER_DRAFT_OPTION, null );
	if ( ! is_array( $stored ) || ! isset( $stored['homepage'] ) || ! is_array( $stored['homepage'] ) ) { return $live; }
	return jluxe_sanitize_homepage( $stored['homepage'], $live );
}

/** Return validated global chrome draft data, falling back to the live sections. */
function jluxe_visual_builder_get_chrome(): array {
	$settings = jluxe_get_theme_settings();
	$live = array_intersect_key( $settings, array_flip( array( 'announcement_bar', 'header', 'header_nav', 'footer' ) ) );
	$stored = get_option( JLUXE_VISUAL_BUILDER_DRAFT_OPTION, array() );
	return jluxe_visual_builder_sanitize_chrome( is_array( $stored['chrome'] ?? null ) ? $stored['chrome'] : $live, $live );
}

/** Sanitize each global section through its established theme sanitizer. */
function jluxe_visual_builder_sanitize_chrome( array $chrome, array $fallback = array() ): array {
	$defaults = jluxe_theme_settings_defaults();
	$clean = array();
	$sanitizers = array( 'announcement_bar' => 'jluxe_sanitize_announcement_bar', 'header' => 'jluxe_sanitize_header', 'header_nav' => 'jluxe_sanitize_header_nav', 'footer' => 'jluxe_sanitize_footer' );
	foreach ( $sanitizers as $section => $sanitizer ) {
		$base = is_array( $fallback[ $section ] ?? null ) ? $fallback[ $section ] : $defaults[ $section ];
		$posted = is_array( $chrome[ $section ] ?? null ) ? $chrome[ $section ] : $base;
		$clean[ $section ] = $sanitizer( $posted, $defaults[ $section ] );
	}
	return $clean;
}

/** متادیتای ذخیره، بدون واردشدن به option اصلی تنظیمات. */
function jluxe_visual_builder_get_draft_metadata(): array {
	$stored = get_option( JLUXE_VISUAL_BUILDER_DRAFT_OPTION, array() );
	return is_array( $stored ) ? $stored : array();
}

function jluxe_visual_builder_store_draft( array $homepage, ?array $chrome = null ): void {
	$existing = get_option( JLUXE_VISUAL_BUILDER_DRAFT_OPTION, array() );
	$chrome = null === $chrome ? ( is_array( $existing['chrome'] ?? null ) ? $existing['chrome'] : jluxe_visual_builder_get_chrome() ) : $chrome;
	update_option( JLUXE_VISUAL_BUILDER_DRAFT_OPTION, array( 'schema' => 2, 'homepage' => $homepage, 'chrome' => $chrome, 'updated_at' => current_time( 'mysql' ) ), false );
}

/** نوع پیش‌نمایش باید در صفحهٔ اصلی و با نشستِ معتبرِ مدیر باز شود. */
function jluxe_visual_builder_preview_request_mode(): string {
	if ( ! isset( $_GET['jluxe_builder_preview'] ) || ! is_string( $_GET['jluxe_builder_preview'] ) ) {
		return '';
	}

	$mode = sanitize_key( wp_unslash( $_GET['jluxe_builder_preview'] ) );
	return in_array( $mode, array( 'draft', 'live' ), true ) ? $mode : '';
}

/**
 * مجازکردنِ مسیرِ صفحهٔ اصلی، هم وقتی WordPress آن را front page می‌داند و
 * هم وقتی صفحهٔ اصلیِ سایت، فهرست نوشته‌هاست (is_home=true). در حالت دوم،
 * تطبیقِ مسیر با home_url('/') مانع فعال‌شدنِ preview روی /blog/ می‌شود.
 */
function jluxe_visual_builder_preview_is_homepage_request(): bool {
	if ( ! function_exists( 'is_front_page' ) || ! function_exists( 'is_home' ) || ! function_exists( 'wp_parse_url' ) || ! function_exists( 'home_url' ) ) {
		return false;
	}

	$request_uri = isset( $_SERVER['REQUEST_URI'] ) && is_string( $_SERVER['REQUEST_URI'] ) ? wp_unslash( $_SERVER['REQUEST_URI'] ) : '';
	if ( '' === $request_uri ) {
		return is_front_page();
	}

	$request_path = wp_parse_url( $request_uri, PHP_URL_PATH );
	$home_path    = wp_parse_url( home_url( '/' ), PHP_URL_PATH );
	if ( ! is_string( $request_path ) || ! is_string( $home_path ) ) {
		return false;
	}

	$path_matches_home = untrailingslashit( rawurldecode( $request_path ) ) === untrailingslashit( rawurldecode( $home_path ) );
	return $path_matches_home && ( is_front_page() || is_home() );
}

function jluxe_visual_builder_preview_request_is_authorized(): bool {
	if ( is_admin() || '' === jluxe_visual_builder_preview_request_mode() || ! is_user_logged_in() || ! current_user_can( 'manage_options' ) || ! isset( $_GET['jvb_nonce'] ) || ! is_string( $_GET['jvb_nonce'] ) ) { return false; }
	$nonce = sanitize_text_field( wp_unslash( $_GET['jvb_nonce'] ) );
	if ( '' === $nonce || ! wp_verify_nonce( $nonce, 'jluxe_visual_builder_preview' ) ) { return false; }
	$raw_post_id = $_GET['jvb_post_id'] ?? null;
	if ( null !== $raw_post_id && ! is_scalar( $raw_post_id ) ) { return false; }
	$post_id = jluxe_visual_builder_landing_request_id( $raw_post_id ?? 0 );
	if ( $post_id > 0 ) {
		return function_exists( 'is_page' ) && is_page( $post_id ) && 'page' === get_post_type( $post_id ) && !( function_exists( 'is_front_page' ) && is_front_page() ) && current_user_can( 'edit_post', $post_id );
	}
	if ( null !== $raw_post_id && '0' !== (string) $raw_post_id ) { return false; }
	return jluxe_visual_builder_preview_is_homepage_request();
}

/**
 * درخواستِ preview مجاز باید همان پوستهٔ کاملِ خانه را رندر کند؛ WordPress
 * ممکن است برای فهرست نوشته‌های ریشه، قالبِ blog/index را انتخاب کرده باشد.
 */
function jluxe_visual_builder_preview_template_include( $template ) {
	if ( ! jluxe_visual_builder_preview_request_is_authorized() || ! function_exists( 'locate_template' ) ) {
		return $template;
	}

	if ( jluxe_visual_builder_landing_request_id( $_GET['jvb_post_id'] ?? 0 ) > 0 ) { return $template; }
	$homepage_template = locate_template( array( 'front-page.php' ) );
	return is_string( $homepage_template ) && '' !== $homepage_template ? $homepage_template : $template;
}
add_filter( 'template_include', 'jluxe_visual_builder_preview_template_include', 99 );

function jluxe_visual_builder_live_preview_transient_key( int $user_id = 0, string $revision = '', int $post_id = 0 ): string {
	$user_id = $user_id > 0 ? $user_id : (int) get_current_user_id();
	$key     = 'jluxe_visual_builder_live_' . absint( $user_id ) . ( $post_id > 0 ? '_page_' . absint( $post_id ) : '' );
	return '' !== $revision ? $key . '_' . hash( 'sha256', $revision ) : $key;
}

/** Keep just the newest short-lived snapshot for each manager. */
function jluxe_visual_builder_store_live_preview( int $user_id, string $revision, array $homepage, ?array $chrome = null, int $post_id = 0 ): void {
	if ( $user_id < 1 || '' === $revision ) {
		return;
	}
	$meta_key       = '_jluxe_visual_builder_last_preview_revision' . ( $post_id > 0 ? '_page_' . absint( $post_id ) : '' );
	$previous       = get_user_meta( $user_id, $meta_key, true );
	if ( is_string( $previous ) && '' !== $previous && ! hash_equals( $previous, $revision ) ) {
		delete_transient( jluxe_visual_builder_live_preview_transient_key( $user_id, $previous, $post_id ) );
	}
	set_transient(
		jluxe_visual_builder_live_preview_transient_key( $user_id, $revision, $post_id ),
		array( 'revision' => $revision, 'homepage' => $homepage, 'chrome' => $post_id > 0 ? array() : ( $chrome ?? jluxe_visual_builder_get_chrome() ), 'post_id' => $post_id ),
		15 * MINUTE_IN_SECONDS
	);
	update_user_meta( $user_id, $meta_key, $revision );
}

/** Private preview payload; no live option is written on this path. */
function jluxe_visual_builder_get_authorized_preview_document(): ?array {
	if ( ! jluxe_visual_builder_preview_request_is_authorized() ) {
		return null;
	}

	$mode = jluxe_visual_builder_preview_request_mode();
	if ( 'live' === $mode ) {
		$revision = isset( $_GET['jvb_revision'] ) && is_string( $_GET['jvb_revision'] ) ? sanitize_text_field( wp_unslash( $_GET['jvb_revision'] ) ) : '';
		if ( ! preg_match( '/^(?:[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i', $revision ) ) {
			return null;
		}

		$post_id = jluxe_visual_builder_landing_request_id( $_GET['jvb_post_id'] ?? 0 );
		$data = get_transient( jluxe_visual_builder_live_preview_transient_key( 0, $revision, $post_id ) );
		if ( ! is_array( $data ) || ! isset( $data['revision'] ) || ! is_string( $data['revision'] ) || ! hash_equals( $data['revision'], $revision ) ) {
			return null;
		}
	} else {
		$data = get_option( JLUXE_VISUAL_BUILDER_DRAFT_OPTION, array() );
	}

	if ( ! is_array( $data ) || ! isset( $data['homepage'] ) || ! is_array( $data['homepage'] ) || ! isset( $data['homepage']['sections'] ) || ! is_array( $data['homepage']['sections'] ) ) {
		return null;
	}

	$raw_post_id = $_GET['jvb_post_id'] ?? null;
	if ( null !== $raw_post_id && ! is_scalar( $raw_post_id ) ) { return false; }
	$post_id = jluxe_visual_builder_landing_request_id( $raw_post_id ?? 0 );
	if ( $post_id > 0 ) {
		if ( (int) ( $data['post_id'] ?? 0 ) !== $post_id ) { return null; }
		$empty = array( 'sections' => array(), 'mobile_category_swipe_hint_enabled' => false );
		return array( 'homepage' => jluxe_sanitize_homepage( $data['homepage'], $empty ), 'chrome' => array(), 'post_id' => $post_id );
	}
	$defaults = jluxe_theme_settings_defaults();
	$live = get_option( JLUXE_SETTINGS_OPTION, array() );
	$live = is_array( $live ) ? jluxe_array_merge_deep( $defaults, $live ) : $defaults;
	return array(
		'homepage' => jluxe_sanitize_homepage( $data['homepage'], $live['homepage'] ?? array() ),
		'chrome' => jluxe_visual_builder_sanitize_chrome( is_array( $data['chrome'] ?? null ) ? $data['chrome'] : array(), $live ),
	);
}

function jluxe_visual_builder_get_authorized_preview_homepage(): ?array {
	$document = jluxe_visual_builder_get_authorized_preview_document();
	return is_array( $document ) ? $document['homepage'] : null;
}

/**
 * لایهٔ موقتِ تنظیماتِ صفحهٔ اصلی فقط در درخواستِ مجازِ preview.
 * این لایه از jluxe_get_theme_settings() برمی‌گردد، نه از get_option()، و
 * داخل کشِ static هم ذخیره نمی‌شود؛ بنابراین خواندنِ زودهنگامِ تنظیمات پیش
 * از آماده‌شدنِ query، پیش‌نمایش را از دسترس خارج نمی‌کند. نسخه را به نسخهٔ
 * جاری می‌بریم تا migration دادهٔ پیش‌نمایش روی option اصلی نوشته نشود.
 */
function jluxe_visual_builder_filter_frontend_settings_for_preview( $settings ) {
	$document = jluxe_visual_builder_get_authorized_preview_document();
	if ( null === $document || ! empty( $document['post_id'] ) ) { return $settings; }
	$settings = is_array( $settings ) ? $settings : array();
	$settings['homepage'] = $document['homepage'];
	foreach ( $document['chrome'] as $section => $value ) { $settings[ $section ] = $value; }
	$settings['version'] = JLUXE_SETTINGS_VERSION;
	return $settings;
}

/** پیش‌نمایشِ خصوصی cache نمی‌شود و به موتورهای جست‌وجو معرفی نمی‌شود. */
function jluxe_visual_builder_prepare_preview_response(): void {
	if ( null === jluxe_visual_builder_get_authorized_preview_homepage() ) {
		return;
	}

	nocache_headers();
	if ( ! headers_sent() ) {
		header( 'X-Robots-Tag: noindex, nofollow, noarchive', true );
		header( 'X-Frame-Options: SAMEORIGIN', true );
	}
}
add_action( 'template_redirect', 'jluxe_visual_builder_prepare_preview_response', 0 );

/** بخش‌های اضافهٔ جدید را فقط در صفحه‌ساز مستقل عرضه می‌کنیم. */
function jluxe_visual_builder_section_types(): array {
	$types = jluxe_homepage_section_types();
	$types['cta'] = 'دعوت به اقدام';
	return $types;
}

/** گروه‌بندیِ سادهٔ کتابخانه بر اساس انواع واقعیِ صفحه‌سازِ موجود. */
function jluxe_visual_builder_section_group( string $type ): string {
	if ( in_array( $type, array( 'hero', 'stories', 'banner', 'banner_two', 'banner_three', 'banner_slider', 'banner_collage', 'brand_marquee', 'brand_video_campaigns', 'promo_card', 'video_embed', 'promo_strip' ), true ) ) {
		return 'بنر و رسانه';
	}
	if ( in_array( $type, array( 'product_grid', 'tabbed_products', 'countdown_deal', 'category_grid', 'category_showcase', 'brick_products', 'special_products', 'recommended_panels', 'trust', 'blog', 'product_spotlight', 'shoppable_image', 'stats_counter', 'testimonials', 'faq_accordion' ), true ) ) {
		return 'محصول و دسته‌بندی';
	}
	return 'محتوای تکمیلی';
}

function jluxe_visual_builder_section_icon( string $type ): string {
	$icons = array(
		'promo_card' => 'cover-image',
		'icon_box' => 'star-filled',
		'divider' => 'minus',
		'faq_accordion' => 'editor-help',
		'video_embed' => 'video-alt3',
		'stats_counter' => 'chart-bar',
		'testimonials' => 'format-quote',
		'promo_strip' => 'megaphone',
		'product_spotlight' => 'products',
		'shoppable_image' => 'location-alt',
		'hero'               => 'format-image',
		'stories'            => 'format-gallery',
		'product_grid'       => 'grid-view',
		'tabbed_products'    => 'table-row-after',
		'countdown_deal'     => 'clock',
		'category_grid'      => 'category',
		'category_showcase'  => 'images-alt2',
		'brand_marquee'      => 'slides',
		'brand_video_campaigns' => 'video-alt3',
		'banner'             => 'cover-image',
		'banner_two'         => 'columns',
		'banner_three'       => 'columns',
		'banner_slider'      => 'images-alt',
		'brick_products'     => 'screenoptions',
		'special_products'   => 'awards',
		'banner_collage'     => 'layout',
		'recommended_panels' => 'screenoptions',
		'trust'              => 'yes-alt',
		'blog'               => 'admin-post',
		'text'               => 'editor-paragraph',
		'html'               => 'editor-code',
		'spacer'             => 'minus',
		'cta'                 => 'megaphone',
	);
	return $icons[ $type ] ?? 'screenoptions';
}

/**
 * دادهٔ فرم را با sanitizer بومی صفحهٔ اصلی پاک‌سازی می‌کند، اما در مسیرِ
 * ذخیرهٔ پیش‌نویس فقط option مستقل را می‌نویسد.
 */
function jluxe_visual_builder_sanitize_homepage_data( array $posted ): array {
	// نبودنِ ردیف‌ها وقتی کاربر همهٔ بخش‌ها را پاک کرده، با یک فرمِ خالی
	// اشتباه نشود؛ sentinel داخل فرم می‌گوید این آرایه عمداً خالی است.
	if ( ! isset( $posted['sections'] ) && isset( $posted['sections_present'] ) ) {
		$posted['sections'] = array();
	}
	unset( $posted['sections_present'] );

	if ( isset( $posted['sections'] ) && is_array( $posted['sections'] ) ) {
		$allowed_types = jluxe_visual_builder_section_types();
		$posted['sections'] = array_values(
			array_filter(
				$posted['sections'],
				static function ( $section ) use ( $allowed_types ): bool {
					if ( ! is_array( $section ) ) {
						return false;
					}
					$type = isset( $section['type'] ) ? sanitize_key( (string) $section['type'] ) : '';
					return array_key_exists( $type, $allowed_types );
				}
			)
		);
	}

	$settings = jluxe_get_theme_settings();
	$defaults = isset( $settings['homepage'] ) && is_array( $settings['homepage'] ) ? $settings['homepage'] : array();
	return jluxe_sanitize_homepage( $posted, $defaults );
}

function jluxe_visual_builder_sanitize_posted_homepage(): array {
	if ( ! isset( $_POST['homepage'] ) || ! is_array( $_POST['homepage'] ) ) {
		wp_die( esc_html__( 'دادهٔ صفحه‌ساز معتبر نیست.', 'jluxe' ), '', array( 'response' => 400 ) );
	}

	$posted = wp_unslash( $_POST['homepage'] );
	if ( ! is_array( $posted ) ) {
		wp_die( esc_html__( 'دادهٔ صفحه‌ساز معتبر نیست.', 'jluxe' ), '', array( 'response' => 400 ) );
	}

	return jluxe_visual_builder_sanitize_homepage_data( $posted );
}

/**
 * جای خالیِ ویجت‌های بی‌محتوا فقط داخل پیش‌نمایشِ مجاز نمایش داده می‌شود؛
 * دادهٔ جعلی وارد سایت نمی‌شود و بازدیدکنندهٔ عمومی هرگز این placeholder را نمی‌بیند.
 */
function jluxe_visual_builder_render_preview_placeholder( array $section, string $state = 'empty' ): void {
	$type  = isset( $section['type'] ) ? sanitize_key( (string) $section['type'] ) : '';
	$types = jluxe_visual_builder_section_types();
	$label = $types[ $type ] ?? ( '' !== $type ? $type : 'بخش صفحه' );
	$title = isset( $section['title'] ) && is_scalar( $section['title'] ) ? sanitize_text_field( (string) $section['title'] ) : '';
	$title = '' !== $title ? $title : $label;
	$state = 'disabled' === $state ? 'disabled' : 'empty';
	$description = 'disabled' === $state
		? 'این بخش در سایت خاموش است. برای نمایش آن، گزینهٔ «فعال» را در تنظیمات بزنید.'
		: 'هنوز محتوای قابل‌نمایشی ندارد. عکس، محصول یا متن این بخش را از تنظیمات بومی اضافه کنید.';
	?>
	<section class="jvb-preview-placeholder" data-jvb-preview-placeholder="<?php echo esc_attr( $state ); ?>" data-jvb-preview-type="<?php echo esc_attr( $type ); ?>" role="note" aria-label="<?php echo esc_attr( $title . ' — پیش‌نمایش ویرایشی' ); ?>">
		<span class="jvb-preview-placeholder__icon" aria-hidden="true">＋</span>
		<span class="jvb-preview-placeholder__copy">
			<strong><?php echo esc_html( $title ); ?></strong>
			<span><?php echo esc_html( $description ); ?></span>
		</span>
		<span class="jvb-preview-placeholder__badge"><?php echo 'disabled' === $state ? 'غیرفعال' : 'آمادهٔ تنظیم'; ?></span>
	</section>
	<?php
}

/**
 * پیش‌نمایش زنده فقط در transient کوتاه‌عمرِ مدیر ذخیره می‌شود؛ option اصلی و
 * پیش‌نویسِ ذخیره‌شده با تایپ‌کردن یا افزودن یک جزء بازنویسی نمی‌شوند.
 */
function jluxe_visual_builder_handle_live_preview(): void {
	$user_id = (int) get_current_user_id();
	$nonce   = isset( $_POST['nonce'] ) && is_string( $_POST['nonce'] ) ? sanitize_text_field( wp_unslash( $_POST['nonce'] ) ) : '';

	if ( $user_id < 1 || ! current_user_can( 'manage_options' ) ) {
		wp_send_json_error( array( 'message' => 'اجازهٔ ساخت پیش‌نمایش را ندارید.' ), 403 );
	}
	if ( '' === $nonce || ! wp_verify_nonce( $nonce, 'jluxe_visual_builder_live_preview' ) ) {
		wp_send_json_error( array( 'message' => 'نشست صفحه‌ساز منقضی شده است؛ صفحه را تازه‌سازی کنید.' ), 403 );
	}
	if ( ! isset( $_POST['homepage'] ) || ! is_array( $_POST['homepage'] ) ) {
		wp_send_json_error( array( 'message' => 'دادهٔ صفحه‌ساز معتبر نیست.' ), 400 );
	}

	$posted   = wp_unslash( $_POST['homepage'] );
	$homepage = jluxe_visual_builder_sanitize_homepage_data( $posted );
	$revision = wp_generate_uuid4();
	jluxe_visual_builder_store_live_preview( $user_id, $revision, $homepage );

	$preview_url = add_query_arg(
		array(
			'jluxe_builder_preview' => 'live',
			'jvb_nonce'             => wp_create_nonce( 'jluxe_visual_builder_preview' ),
			'jvb_revision'          => $revision,
		),
		home_url( '/' )
	);
	// The URL is returned in JSON, not embedded in HTML. esc_url() entity-encodes
	// query-string ampersands as &#038;, which turns the remaining nonce into a
	// fragment when iframe.src is assigned and causes WordPress to discard it.
	wp_send_json_success( array( 'url' => esc_url_raw( $preview_url ) ) );
}
add_action( 'wp_ajax_jluxe_visual_builder_preview', 'jluxe_visual_builder_handle_live_preview' );

function jluxe_visual_builder_redirect( string $status ): void {
	$url = add_query_arg(
		'jluxe_builder_status',
		sanitize_key( $status ),
		admin_url( 'admin.php?page=' . JLUXE_VISUAL_BUILDER_PAGE )
	);
	wp_safe_redirect( $url );
	exit;
}

function jluxe_visual_builder_handle_save(): void {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'شما اجازهٔ انجام این کار را ندارید.', 'jluxe' ), '', array( 'response' => 403 ) );
	}
	check_admin_referer( 'jluxe_visual_builder_save', 'jluxe_visual_builder_save_nonce' );
	jluxe_visual_builder_store_draft( jluxe_visual_builder_sanitize_posted_homepage() );
	jluxe_visual_builder_redirect( 'saved' );
}
add_action( 'admin_post_jluxe_visual_builder_save', 'jluxe_visual_builder_handle_save' );

function jluxe_visual_builder_handle_publish(): void {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'شما اجازهٔ انجام این کار را ندارید.', 'jluxe' ), '', array( 'response' => 403 ) );
	}
	check_admin_referer( 'jluxe_visual_builder_publish', 'jluxe_visual_builder_publish_nonce' );

	$homepage = jluxe_visual_builder_sanitize_posted_homepage();
	jluxe_update_settings_section( 'homepage', $homepage );
	jluxe_visual_builder_store_draft( $homepage );
	jluxe_visual_builder_redirect( 'published' );
}
add_action( 'admin_post_jluxe_visual_builder_publish', 'jluxe_visual_builder_handle_publish' );

<?php
// Homepage banner images must not let stale square thumbnails replace wide artwork.
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
require __DIR__ . '/stubs.php';
if ( ! defined( 'JLUXE_TESTING' ) ) { define( 'JLUXE_TESTING', true ); }
require ABSPATH . 'functions.php';

function jluxe_banner_image_check( bool $condition, string $message ): void {
	if ( ! $condition ) {
		throw new RuntimeException( 'FAIL: ' . $message );
	}
	echo 'PASS: ' . $message . "\n";
}

$GLOBALS['attachment_urls'][71001] = 'https://shop.test/uploads/banner-original.webp';
$square_candidates = array(
	'src'    => 'https://shop.test/uploads/banner-original.webp',
	'srcset' => 'https://shop.test/uploads/banner-original.webp 600w, https://shop.test/uploads/banner-300x300.webp 300w, https://shop.test/uploads/banner-150x150.webp 150w',
	'sizes'  => '100vw',
);
$wide_image = jluxe_homepage_prepare_banner_image( $square_candidates, 71001, '16/5' );
jluxe_banner_image_check(
	'https://shop.test/uploads/banner-original.webp' === $wide_image['src'] && '' === $wide_image['srcset'] && '' === $wide_image['sizes'],
	'a 16:5 banner falls back to its original when WordPress offers square thumbnail candidates'
);

$valid_wide_candidates = array(
	'src'    => 'https://shop.test/uploads/banner-1280x400.webp',
	'srcset' => 'https://shop.test/uploads/banner-1280x400.webp 1280w, https://shop.test/uploads/banner-960x300.webp 960w, https://shop.test/uploads/banner-640x200.webp 640w',
	'sizes'  => '100vw',
);
$valid_wide_image = jluxe_homepage_prepare_banner_image( $valid_wide_candidates, 71001, '16/5' );
jluxe_banner_image_check(
	$valid_wide_candidates === $valid_wide_image,
	'matching 16:5 responsive candidates remain available to the browser'
);

$GLOBALS['attachment_urls'][71002] = 'https://shop.test/uploads/banner-mobile.webp';
$mobile_candidates = array(
	'src'    => 'https://shop.test/uploads/banner-mobile.webp',
	'srcset' => 'https://shop.test/uploads/banner-mobile-300x300.webp 300w, https://shop.test/uploads/banner-mobile-150x150.webp 150w',
	'sizes'  => '100vw',
);
$mobile_image = jluxe_homepage_prepare_banner_image( $mobile_candidates, 71002, '3/4' );
jluxe_banner_image_check(
	'https://shop.test/uploads/banner-mobile.webp' === $mobile_image['src'] && '' === $mobile_image['srcset'],
	'a 3:4 mobile banner also rejects stale square responsive candidates'
);

// A saved three-banner section with only one usable image is a single wide banner.
$GLOBALS['attachment_urls'][71003] = 'https://shop.test/uploads/banner-original-1920x600.webp';
$GLOBALS['attachment_image_urls'][71003] = array( 'jluxe-uncropped-1280' => 'https://shop.test/uploads/banner-square-600x600.webp' );
$GLOBALS['attachment_srcsets'][71003] = array( 'jluxe-uncropped-1280' => 'https://shop.test/uploads/banner-square-600x600.webp 600w, https://shop.test/uploads/banner-square-300x300.webp 300w' );
$GLOBALS['attachment_image_sources'][71003] = array( 'https://shop.test/uploads/banner-square-600x600.webp', 600, 600, true );
ob_start();
jluxe_render_homepage_banners(
	array(
		'id'    => 'one-image-left-in-three-banner-section',
		'type'  => 'banner_three',
		'items' => array( array( 'image_id' => 71003, 'image_fit' => 'contain', 'zoom_enabled' => true ) ),
	)
);
$single_banner_html = (string) ob_get_clean();
jluxe_banner_image_check(
	false !== strpos( $single_banner_html, '--jluxe-home-banner-aspect:16/5;--jluxe-home-banner-mobile-aspect:16/5' ) &&
	false !== strpos( $single_banner_html, 'src="https://shop.test/uploads/banner-original-1920x600.webp"' ) &&
	false === strpos( $single_banner_html, 'srcset=' ) && false === strpos( $single_banner_html, 'group-hover:scale-105' ) &&
	false !== strpos( $single_banner_html, 'jluxe-home-banner--no-zoom' ) &&
	false !== strpos( $single_banner_html, 'jluxe-home-banner--mobile-full-image' ) &&
	false !== strpos( $single_banner_html, 'object-contain' ),
	'a remaining single banner uses its wide frame and original 16:5 file instead of square thumbnails or hover-cropping'
);

$aspect_saved = jluxe_sanitize_homepage_section(
	array(
		'type' => 'banner',
		'items' => array(
			array(
				'image_id' => 71004,
				'desktop_aspect' => 'custom',
				'desktop_aspect_width' => '1920',
				'desktop_aspect_height' => '600',
				'mobile_aspect' => '9/16',
			),
		),
	)
);
$GLOBALS['attachment_metadata'][71005] = array( 'width' => 1920, 'height' => 600 );
$mobile_default_saved = jluxe_sanitize_homepage_section(
	array( 'type' => 'banner', 'items' => array( array( 'image_id' => 71004, 'mobile_image_id' => 71005 ) ) )
);
jluxe_banner_image_check(
	'original' === $mobile_default_saved['items'][0]['mobile_aspect'] &&
	'1920/600' === jluxe_homepage_banner_aspect_ratio( $mobile_default_saved['items'][0], 'mobile_aspect', '16/5', array( 'width' => 600, 'height' => 600 ), 71005 ),
	'a separate mobile image defaults to its own uploaded aspect ratio, not its generated thumbnail ratio'
);
jluxe_banner_image_check(
	'custom' === $aspect_saved['items'][0]['desktop_aspect'] &&
	1920 === $aspect_saved['items'][0]['desktop_aspect_width'] && 600 === $aspect_saved['items'][0]['desktop_aspect_height'] &&
	'9/16' === $aspect_saved['items'][0]['mobile_aspect'] &&
	'1920/600' === jluxe_homepage_banner_aspect_ratio( $aspect_saved['items'][0], 'desktop_aspect', '16/5', array( 'width' => 600, 'height' => 600 ) ) &&
	'1920/600' === jluxe_homepage_banner_aspect_ratio( array( 'desktop_aspect' => 'original' ), 'desktop_aspect', '16/5', array( 'width' => 600, 'height' => 600 ), 71005 ) &&
	'9/16' === jluxe_homepage_banner_aspect_ratio( $aspect_saved['items'][0], 'mobile_aspect', '1920/600', array( 'width' => 600, 'height' => 600 ) ),
	'admins can save a custom desktop frame and independently choose the mobile frame ratio'
);
ob_start();
jluxe_render_homepage_banners(
	array(
		'type' => 'banner',
		'items' => array( array_merge( $aspect_saved['items'][0], array( 'image_id' => 71003, 'image_fit' => 'contain' ) ) ),
	)
);
$custom_ratio_html = (string) ob_get_clean();
jluxe_banner_image_check(
	false !== strpos( $custom_ratio_html, '--jluxe-home-banner-aspect:1920/600;--jluxe-home-banner-mobile-aspect:9/16' ) &&
	false !== strpos( $custom_ratio_html, 'jluxe-home-banner--mobile-full-image' ) &&
	false !== strpos( $custom_ratio_html, 'src="https://shop.test/uploads/banner-original-1920x600.webp"' ),
	'custom frame sizes render independently while an unselected mobile image keeps the desktop artwork whole'
);
$homepage_settings_source = (string) file_get_contents( ABSPATH . 'inc/theme-settings-homepage.php' );
$theme_stylesheet = (string) file_get_contents( ABSPATH . 'style.css' );
$banner_editor_source = (string) file_get_contents( ABSPATH . 'inc/homepage/admin-editor.php' );
jluxe_banner_image_check(
	false !== strpos( $homepage_settings_source, '.jluxe-home-section .jluxe-home-banner--no-zoom:hover .jluxe-home-media{transform:none;}' ) &&
	false !== strpos( $theme_stylesheet, '.jluxe-home-banner--mobile-full-image .jluxe-home-media{object-fit:contain!important;transform:none!important}' ),
	'hover effects cannot crop desktop contain images or mobile fallback images'
);
jluxe_banner_image_check(
	false !== strpos( $banner_editor_source, "'desktop_aspect'" ) && false !== strpos( $banner_editor_source, "'mobile_aspect'" ) &&
	false !== strpos( $banner_editor_source, 'نسبت دلخواه دسکتاپ' ) && false !== strpos( $banner_editor_source, 'نسبت دلخواه موبایل' ),
	'banner editor exposes independent desktop and mobile aspect-ratio controls, including custom dimensions'
);

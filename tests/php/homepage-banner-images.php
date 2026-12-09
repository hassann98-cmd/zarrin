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
$GLOBALS['attachment_metadata'][71001] = array( 'width' => 1920, 'height' => 600 );
$square_candidates = array(
	'src'    => 'https://shop.test/uploads/banner-original.webp',
	'srcset' => 'https://shop.test/uploads/banner-original.webp 600w, https://shop.test/uploads/banner-300x300.webp 300w, https://shop.test/uploads/banner-150x150.webp 150w',
	'sizes'  => '100vw',
);
$wide_image = jluxe_homepage_prepare_banner_image( $square_candidates, 71001, '16/5' );
jluxe_banner_image_check(
	'https://shop.test/uploads/banner-original.webp' === $wide_image['src'] && 'https://shop.test/uploads/banner-original.webp 600w' === $wide_image['srcset'] && '100vw' === $wide_image['sizes'],
	'a 16:5 banner keeps its uncropped original candidate while filtering square thumbnail candidates'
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
$GLOBALS['attachment_urls'][71006] = 'https://shop.test/uploads/original-1920x600.webp';
$GLOBALS['attachment_metadata'][71006] = array( 'width' => 1920, 'height' => 600 );
$undimensioned_original = array(
	'src' => 'https://shop.test/uploads/original-1920x600.webp',
	'srcset' => 'https://shop.test/uploads/original-1920x600.webp 1920w',
	'sizes' => '100vw',
);
jluxe_banner_image_check(
	$undimensioned_original === jluxe_homepage_prepare_banner_image( $undimensioned_original, 71006, '16/5' ) &&
	'https://shop.test/uploads/original-1920x600.webp 1920w' === jluxe_homepage_prepare_banner_image( $undimensioned_original, 71006, '1/1' )['srcset'],
	'an undimensioned original srcset entry is checked against uploaded dimensions, independently of the selected frame ratio'
);
$unknown_candidate = array( 'src' => 'https://shop.test/uploads/cdn-generated.webp', 'srcset' => 'https://cdn.test/image.webp 600w', 'sizes' => '100vw' );
$unknown_fallback = jluxe_homepage_prepare_banner_image( $unknown_candidate, 71006, '16/5' );
jluxe_banner_image_check(
	'https://shop.test/uploads/original-1920x600.webp' === $unknown_fallback['src'] && '' === $unknown_fallback['srcset'],
	'an untraceable responsive candidate is discarded instead of risking a mismatched crop'
);

$GLOBALS['attachment_urls'][71002] = 'https://shop.test/uploads/banner-mobile.webp';
$GLOBALS['attachment_metadata'][71002] = array( 'width' => 900, 'height' => 1200 );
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
$GLOBALS['attachment_metadata'][71003] = array( 'width' => 1920, 'height' => 600 );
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
	false !== strpos( $single_banner_html, '--jluxe-home-banner-aspect:1920/600;--jluxe-home-banner-mobile-aspect:1920/600' ) &&
	false !== strpos( $single_banner_html, 'src="https://shop.test/uploads/banner-original-1920x600.webp"' ) &&
	false === strpos( $single_banner_html, 'srcset=' ) && false === strpos( $single_banner_html, 'group-hover:scale-105' ) &&
	false !== strpos( $single_banner_html, 'jluxe-home-banner--no-zoom' ) &&
	false !== strpos( $single_banner_html, 'jluxe-home-banner--mobile-full-image' ) &&
	false !== strpos( $single_banner_html, 'object-contain' ),
	'a remaining single banner uses its wide frame and original 16:5 file instead of square thumbnails or hover-cropping'
);

$GLOBALS['attachment_metadata'][71005] = array( 'width' => 1920, 'height' => 600 );
$aspect_saved = jluxe_sanitize_homepage_section(
	array(
		'type' => 'banner',
		'items' => array(
			array(
				'image_id' => 71004,
				'desktop_aspect' => 'custom',
				'desktop_aspect_width' => '1920',
				'desktop_aspect_height' => '600',
				'mobile_display' => 'crop',
			),
		),
	)
);
$mobile_default_saved = jluxe_sanitize_homepage_section(
	array( 'type' => 'banner', 'items' => array( array( 'image_id' => 71004, 'mobile_image_id' => 71005 ) ) )
);
jluxe_banner_image_check(
	'custom' === $aspect_saved['items'][0]['desktop_aspect'] &&
	1920 === $aspect_saved['items'][0]['desktop_aspect_width'] && 600 === $aspect_saved['items'][0]['desktop_aspect_height'] &&
	'crop' === $aspect_saved['items'][0]['mobile_display'] &&
	'full' === $mobile_default_saved['items'][0]['mobile_display'],
	'desktop custom dimensions are sanitized and the simple mobile behavior defaults to showing the full image'
);
jluxe_banner_image_check(
	'1920/600' === jluxe_homepage_banner_aspect_ratio( array( 'desktop_aspect' => 'original' ), 'desktop_aspect', '16/5', array( 'width' => 600, 'height' => 600 ), 71005 ),
	'original ratio uses the actual uploaded metadata instead of a square generated thumbnail'
);

$asset_fixture = static function ( int $id, string $size, string $url, int $width, int $height ): void {
	$GLOBALS['attachment_urls'][ $id ] = $url;
	$GLOBALS['attachment_metadata'][ $id ] = array( 'width' => $width, 'height' => $height );
	$GLOBALS['attachment_image_urls'][ $id ] = array( $size => $url );
	$GLOBALS['attachment_srcsets'][ $id ] = array( $size => $url . ' ' . $width . 'w' );
	$GLOBALS['attachment_image_sources'][ $id ] = array( $url, $width, $height, true );
};
$asset_fixture( 71010, 'jluxe-uncropped-1280', 'https://shop.test/uploads/one-wide-1920x600.webp', 1920, 600 );
$asset_fixture( 71011, 'jluxe-uncropped-960', 'https://shop.test/uploads/two-wide-900x500.webp', 900, 500 );
$asset_fixture( 71012, 'jluxe-uncropped-640', 'https://shop.test/uploads/three-square-600x600.webp', 600, 600 );

// One item left in a three-banner section must reflow to a single wide banner.
ob_start();
jluxe_render_homepage_banners(
	array( 'type' => 'banner_three', 'items' => array( array( 'image_id' => 71010, 'image_fit' => 'contain' ) ) )
);
$single_reflow_html = (string) ob_get_clean();
jluxe_banner_image_check(
	false !== strpos( $single_reflow_html, '--jluxe-home-banner-aspect:1920/600;--jluxe-home-banner-mobile-aspect:1920/600' ) &&
	false === strpos( $single_reflow_html, 'sm:grid-cols-' ) &&
	false !== strpos( $single_reflow_html, 'src="https://shop.test/uploads/one-wide-1920x600.webp"' ),
	'one active banner renders as a full-width 16:5 item regardless of the saved three-banner section type'
);

// Two banners stay side-by-side on desktop, then stack with intact proportions on phones.
ob_start();
jluxe_render_homepage_banners(
	array(
		'type' => 'banner_two',
		'items' => array( array( 'image_id' => 71010 ), array( 'image_id' => 71011 ) ),
	)
);
$two_banner_html = (string) ob_get_clean();
jluxe_banner_image_check(
	false !== strpos( $two_banner_html, 'sm:grid-cols-2' ) &&
	1 === substr_count( $two_banner_html, '--jluxe-home-banner-aspect:1920/600;--jluxe-home-banner-mobile-aspect:1920/600' ) &&
	1 === substr_count( $two_banner_html, '--jluxe-home-banner-aspect:900/500;--jluxe-home-banner-mobile-aspect:900/500' ) &&
	2 === substr_count( $two_banner_html, 'jluxe-home-banner--mobile-full-image' ),
	'two banners use a two-column 9:5 desktop grid and retain full proportions when stacked on mobile'
);
ob_start();
jluxe_render_homepage_banners(
	array( 'type' => 'banner_three', 'items' => array( array( 'image_id' => 71010 ), array( 'image_id' => 71011 ) ) )
);
$two_reflow_html = (string) ob_get_clean();
jluxe_banner_image_check(
	false !== strpos( $two_reflow_html, 'sm:grid-cols-2' ) &&
	false !== strpos( $two_reflow_html, '--jluxe-home-banner-aspect:1920/600;--jluxe-home-banner-mobile-aspect:1920/600' ) &&
	false !== strpos( $two_reflow_html, '--jluxe-home-banner-aspect:900/500;--jluxe-home-banner-mobile-aspect:900/500' ),
	'two remaining images in a three-banner section reflow to the two-banner ratio instead of staying square'
);

// Three banners form a three-column square grid on desktop and remain full-image on mobile.
ob_start();
jluxe_render_homepage_banners(
	array(
		'type' => 'banner_three',
		'items' => array( array( 'image_id' => 71010 ), array( 'image_id' => 71011 ), array( 'image_id' => 71012 ) ),
	)
);
$three_banner_html = (string) ob_get_clean();
jluxe_banner_image_check(
	false !== strpos( $three_banner_html, 'sm:grid-cols-3' ) &&
	1 === substr_count( $three_banner_html, '--jluxe-home-banner-aspect:1920/600;--jluxe-home-banner-mobile-aspect:1920/600' ) &&
	1 === substr_count( $three_banner_html, '--jluxe-home-banner-aspect:900/500;--jluxe-home-banner-mobile-aspect:900/500' ) &&
	1 === substr_count( $three_banner_html, '--jluxe-home-banner-aspect:600/600;--jluxe-home-banner-mobile-aspect:600/600' ) &&
	3 === substr_count( $three_banner_html, 'jluxe-home-banner--mobile-full-image' ),
	'three banners use three square desktop cells and show each complete image on mobile by default'
);

// Mobile crop is an explicit choice: a 4:3 frame with object-fit cover crops the sides of wide artwork.
ob_start();
jluxe_render_homepage_banners(
	array( 'type' => 'banner', 'items' => array( array( 'image_id' => 71010, 'mobile_display' => 'crop' ) ) )
);
$mobile_crop_html = (string) ob_get_clean();
jluxe_banner_image_check(
	false !== strpos( $mobile_crop_html, '--jluxe-home-banner-aspect:1920/600;--jluxe-home-banner-mobile-aspect:4/3' ) &&
	false !== strpos( $mobile_crop_html, 'calc(240.0000vw - 57.60px)' ) &&
	false !== strpos( $mobile_crop_html, 'jluxe-home-banner--mobile-crop-image' ) &&
	false !== strpos( (string) file_get_contents( ABSPATH . 'style.css' ), '.jluxe-home-banner--mobile-crop-image .jluxe-home-media{object-fit:cover!important;transform:none!important}' ),
	'mobile crop mode fills a responsive 4:3 frame and crops the centered desktop image from its sides'
);

// A selected mobile file uses its true upload ratio, not a square thumbnail candidate.
$GLOBALS['attachment_urls'][71020] = 'https://shop.test/uploads/mobile-original-900x1200.webp';
$GLOBALS['attachment_metadata'][71020] = array( 'width' => 900, 'height' => 1200 );
$GLOBALS['attachment_image_urls'][71020] = array( 'jluxe-uncropped-960' => 'https://shop.test/uploads/mobile-square-600x600.webp' );
$GLOBALS['attachment_srcsets'][71020] = array( 'jluxe-uncropped-960' => 'https://shop.test/uploads/mobile-square-600x600.webp 600w' );
$GLOBALS['attachment_image_sources'][71020] = array( 'https://shop.test/uploads/mobile-square-600x600.webp', 600, 600, true );
ob_start();
jluxe_render_homepage_banners(
	array( 'type' => 'banner', 'items' => array( array( 'image_id' => 71010, 'mobile_image_id' => 71020, 'mobile_display' => 'full' ) ) )
);
$separate_mobile_html = (string) ob_get_clean();
jluxe_banner_image_check(
	false !== strpos( $separate_mobile_html, '--jluxe-home-banner-mobile-aspect:900/1200' ) &&
	false !== strpos( $separate_mobile_html, '<source media="(max-width: 639px)" srcset="https://shop.test/uploads/mobile-original-900x1200.webp"' ) &&
	false !== strpos( $separate_mobile_html, 'jluxe-home-banner--mobile-full-image' ),
	'a separate mobile upload is art-directed using its true ratio and ignores a stale square thumbnail'
);

$homepage_settings_source = (string) file_get_contents( ABSPATH . 'inc/theme-settings-homepage.php' );
$theme_stylesheet = (string) file_get_contents( ABSPATH . 'style.css' );
$banner_editor_source = (string) file_get_contents( ABSPATH . 'inc/homepage/admin-editor.php' );
$banner_admin_script = (string) file_get_contents( ABSPATH . 'assets/js/theme-settings-admin.js' );
jluxe_banner_image_check(
	false !== strpos( $homepage_settings_source, '.jluxe-home-section .jluxe-home-banner--no-zoom:hover .jluxe-home-media{transform:none;}' ) &&
	false !== strpos( $theme_stylesheet, '.jluxe-home-banner--mobile-full-image .jluxe-home-media{object-fit:contain!important;transform:none!important}' ),
	'hover effects cannot crop desktop contain images or full-image mobile mode'
);
jluxe_banner_image_check(
	false !== strpos( $banner_editor_source, "'desktop_aspect'" ) && false !== strpos( $banner_editor_source, "'mobile_display'" ) &&
	false !== strpos( $banner_editor_source, 'نسبت قاب دسکتاپ' ) && false !== strpos( $banner_editor_source, 'نمایش موبایل' ) &&
	false !== strpos( $banner_admin_script, 'syncBannerCustomAspectFields' ),
	'banner controls stay simple: desktop aspect, optional custom dimensions, and a two-choice mobile mode'
);

// Standalone image sections use uncropped responsive media and their own desktop/mobile layout controls.
$asset_fixture( 71030, 'jluxe-uncropped-1280', 'https://shop.test/uploads/standalone-1920x600.webp', 1920, 600 );
$asset_fixture( 71031, 'jluxe-uncropped-960', 'https://shop.test/uploads/standalone-mobile-900x1200.webp', 900, 1200 );
$standalone = jluxe_sanitize_homepage_section(
	array(
		'type' => 'image',
		'image_id' => 71030,
		'mobile_image_id' => 71031,
		'alt' => 'Decorative banner',
		'url' => 'https://example.test/collection',
		'new_tab' => '1',
		'desktop_aspect' => 'custom',
		'desktop_aspect_width' => '1920',
		'desktop_aspect_height' => '600',
		'mobile_display' => 'crop',
		'mobile_aspect' => 'custom',
		'mobile_aspect_width' => '3',
		'mobile_aspect_height' => '4',
		'image_fit' => 'cover',
		'max_width' => '1200',
		'align' => 'end',
		'radius' => '18',
	)
);
ob_start();
jluxe_render_homepage_section_content( $standalone );
$standalone_html = (string) ob_get_clean();
jluxe_banner_image_check(
	'1920' === (string) $standalone['desktop_aspect_width'] && '3' === (string) $standalone['mobile_aspect_width'] &&
	false !== strpos( $standalone_html, 'jluxe-home-standalone-image' ) &&
	false !== strpos( $standalone_html, 'alt="Decorative banner"' ) &&
	false !== strpos( $standalone_html, 'target="_blank" rel="noopener noreferrer"' ) &&
	false !== strpos( $standalone_html, '--jluxe-standalone-image-aspect:1920/600' ) &&
	false !== strpos( $standalone_html, '--jluxe-standalone-image-mobile-aspect:3/4' ) &&
	false !== strpos( $standalone_html, 'jluxe-home-standalone-image--mobile-crop' ) &&
	false !== strpos( $standalone_html, 'standalone-mobile-900x1200.webp' ),
	'standalone image sanitizes responsive controls and renders uncropped responsive desktop/mobile sources, alt text, link, alignment and radius settings'
);

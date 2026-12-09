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

<?php
if ( PHP_SAPI !== 'cli' ) {
	http_response_code( 404 );
	exit;
}

$root          = dirname( __DIR__, 2 );
$catalog       = (string) file_get_contents( $root . '/inc/homepage/sections-catalog.php' );
$checkout_js   = (string) file_get_contents( $root . '/assets/js/woocommerce.js' );
$card_selector = '.jluxe-category-showcase-v2--balanced-mobile .jluxe-category-showcase-scroll-wrap[data-mobile-layout="grid"] .jluxe-category-showcase-card{flex:none!important;width:100%!important;min-width:0!important}';
$image_selector = '.jluxe-category-showcase-v2--balanced-mobile .jluxe-category-showcase-scroll-wrap[data-mobile-layout="grid"] .jluxe-category-showcase-image{width:var(--jluxe-mobile-image-size)!important;height:var(--jluxe-mobile-image-size)!important;flex:none!important}';

function jluxe_r150_check( bool $condition, string $message ): void {
	if ( ! $condition ) {
		throw new RuntimeException( 'FAIL: ' . $message );
	}
	echo 'PASS: ' . $message . "\n";
}

jluxe_r150_check(
	false !== strpos( $checkout_js, ' : "انتخاب شهر";' ) &&
	false !== strpos( $checkout_js, 'cityTrigger.disabled = (citySelect.disabled && !cityMapPending()) || !hasProvinceValue();' ),
	'city trigger uses a concise prompt while preserving the no-province disabled state'
);
jluxe_r150_check(
	false !== strpos( $catalog, $card_selector ),
	'balanced-mobile card sizing only applies to the mobile grid layout'
);
jluxe_r150_check(
	false !== strpos( $catalog, $image_selector ),
	'balanced-mobile image sizing only applies to the mobile grid layout'
);

echo "CHECKOUT_HOMEPAGE_R150_TESTS_PASSED: 3\n";

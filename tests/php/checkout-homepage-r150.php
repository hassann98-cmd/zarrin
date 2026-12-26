<?php
if ( PHP_SAPI !== 'cli' ) {
	http_response_code( 404 );
	exit;
}

$root          = dirname( __DIR__, 2 );
$catalog       = (string) file_get_contents( $root . '/inc/homepage/sections-catalog.php' );
$checkout_js   = (string) file_get_contents( $root . '/assets/js/woocommerce.js' );
$card_selector = '.jluxe-category-showcase-scroll-wrap[data-mobile-layout="grid"] .jluxe-category-showcase-card{display:flex!important;flex:none!important;width:100%!important;min-width:0}';
$image_selector = '.jluxe-category-showcase-scroll-wrap[data-mobile-layout="grid"] .jluxe-category-showcase-image{flex:none!important;width:min(100%,var(--jluxe-mobile-image-size))!important;height:auto!important;aspect-ratio:1/1}';

function jluxe_r150_check( bool $condition, string $message ): void {
	if ( ! $condition ) {
		throw new RuntimeException( 'FAIL: ' . $message );
	}
	echo 'PASS: ' . $message . "\n";
}

jluxe_r150_check(
	false !== strpos( $checkout_js, ' : "انتخاب شهر";' ) &&
	false !== strpos( $checkout_js, 'cityTrigger.disabled = !needsState && citySelect.disabled && !cityMapPending();' ) &&
	false !== strpos( $checkout_js, 'ابتدا استان را انتخاب کنید.' ) &&
	false !== strpos( $checkout_js, 'focusTarget.focus()' ),
	'city trigger prompts for and focuses province instead of becoming disabled when province is missing'
);
jluxe_r150_check(
	false !== strpos( $catalog, $card_selector ),
	'manager-selected mobile grid cards use their explicit responsive grid sizing'
);
jluxe_r150_check(
	false !== strpos( $catalog, $image_selector ),
	'mobile showcase images remain square and size within their selected grid column'
);

echo "CHECKOUT_HOMEPAGE_R150_TESTS_PASSED: 3\n";

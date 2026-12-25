<?php
if ( PHP_SAPI !== 'cli' ) {
	http_response_code( 404 );
	exit;
}

$root = dirname( __DIR__, 2 );
$checkout_fields = (string) file_get_contents( $root . '/inc/woocommerce/checkout-fields.php' );
$catalog_source  = (string) file_get_contents( $root . '/inc/homepage/sections-catalog.php' );

function jluxe_r149_check( bool $condition, string $message ): void {
	if ( ! $condition ) {
		throw new RuntimeException( 'FAIL: ' . $message );
	}
	echo 'PASS: ' . $message . "\n";
}

jluxe_r149_check(
	false !== strpos( $checkout_fields, "jluxe_cart_checkout_required_copy( 'checkout_city_placeholder', 'انتخاب شهر' )" ) &&
	false !== strpos( $checkout_fields, "jluxe_cart_checkout_required_copy( 'checkout_city_prompt', 'انتخاب شهر' )" ),
	'checkout city and no-province fallback prompts are both concise'
);

$balanced_selector = '.jluxe-category-showcase-v2--balanced-mobile .jluxe-category-showcase-scroll-wrap[data-mobile-layout="grid"] [data-jluxe-scroller]';
jluxe_r149_check(
	false !== strpos( $catalog_source, $balanced_selector . '{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))' ),
	'balanced mobile 2x2 showcase applies only when the mobile layout is grid'
);
jluxe_r149_check(
	false === strpos( $catalog_source, '.jluxe-category-showcase-v2--balanced-mobile .jluxe-category-showcase-scroll-wrap [data-jluxe-scroller]' ),
	'balanced mobile override no longer targets horizontal row layout'
);

echo "CHECKOUT_R149_TESTS_PASSED: 3\n";

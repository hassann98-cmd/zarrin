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

$mobile_grid_selector = 'grid-template-columns:repeat(var(--jluxe-mobile-columns,3),minmax(0,1fr))';
jluxe_r149_check(
	false !== strpos( $catalog_source, $mobile_grid_selector ),
	'category showcase mobile grid uses the manager-selected responsive column variable and no balanced override'
);
jluxe_r149_check(
	false === strpos( $catalog_source, 'jluxe-category-showcase-v2--balanced-mobile' ),
	'balanced mobile override no longer targets horizontal row layout'
);

echo "CHECKOUT_R149_TESTS_PASSED: 3\n";

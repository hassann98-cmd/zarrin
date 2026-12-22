<?php
// Targeted AI stock, invoice-admin/prompt, and streamed tool-call regressions.
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
require __DIR__ . '/stubs.php';
if ( ! defined( 'JLUXE_TESTING' ) ) { define( 'JLUXE_TESTING', true ); }
require ABSPATH . 'functions.php';

function jluxe_ai_regression_check( bool $condition, string $message ): void {
	if ( ! $condition ) {
		throw new RuntimeException( 'FAIL: ' . $message );
	}
	echo 'PASS: ' . $message . "\n";
}

class JLuxe_AI_Parent_Managed_Variation_Fixture extends WC_Product {
	public function get_manage_stock( $context = 'view' ) {
		return 'view' === $context ? 'parent' : false;
	}
	public function managing_stock() { return false; }
	public function is_in_stock() { return true; }
}

class JLuxe_AI_Zero_Meta_But_In_Stock_Fixture extends WC_Product {
	public function is_in_stock() { return true; }
}

$GLOBALS['options']['woocommerce_manage_stock'] = 'yes';
// These cases exercise the metadata fallback directly; disable the deliberately
// strict FakeWpdb SQL seam for the two stock lookup tables.
$GLOBALS['wpdb']->postmeta = '';
$GLOBALS['wpdb']->wc_product_meta_lookup = '';
$parent = new WC_Product( 94001 );
$parent->type = 'variable';
$parent->manage_stock = true;
$parent->stock = 7;
$parent->stock_status = 'instock';
$variation = new JLuxe_AI_Parent_Managed_Variation_Fixture( 94002 );
$variation->type = 'variation';
$variation->parent = 94001;
$variation->stock = 0;
$variation->stock_status = 'instock';
$GLOBALS['products'][94001] = $parent;
$GLOBALS['products'][94002] = $variation;
$GLOBALS['post_meta'][94001]['_manage_stock'] = 'yes';
$GLOBALS['post_meta'][94001]['_stock'] = '7';
$GLOBALS['post_meta'][94001]['_stock_status'] = 'instock';
$GLOBALS['post_meta'][94002]['_manage_stock'] = 'parent';
$GLOBALS['post_meta'][94002]['_stock_status'] = 'instock';
$parent_snapshot = jluxe_ai_stock_snapshot( $variation, $parent );
jluxe_ai_regression_check(
	true === $parent_snapshot['in_stock'] && 'parent' === $parent_snapshot['stock_scope'] && 7 === $parent_snapshot['stock_quantity'],
	'variation view-context manage_stock=parent reads authoritative parent stock'
);

$zero_conflict = new JLuxe_AI_Zero_Meta_But_In_Stock_Fixture( 94003 );
$zero_conflict->manage_stock = true;
$zero_conflict->stock = 0;
$zero_conflict->stock_status = 'instock';
$GLOBALS['products'][94003] = $zero_conflict;
$GLOBALS['post_meta'][94003]['_manage_stock'] = 'yes';
$GLOBALS['post_meta'][94003]['_stock'] = '0';
$GLOBALS['post_meta'][94003]['_stock_status'] = 'instock';
$zero_snapshot = jluxe_ai_stock_snapshot( $zero_conflict );
jluxe_ai_regression_check(
	true === $zero_snapshot['in_stock'] && true === $zero_snapshot['stock_unlimited'] && null === $zero_snapshot['stock_quantity'],
	'live instock status wins over contradictory managed _stock=0 without exposing a false zero'
);

$ai_settings = jluxe_theme_settings_defaults()['ai_assistant'];
$ai_settings['name'] = 'زرین';
$ai_settings['tools']['create_cart_invoice'] = false;
$prompt = jluxe_ai_default_system_prompt( $ai_settings );
jluxe_ai_regression_check(
	false !== strpos( $prompt, 'صدور پیش‌فاکتور خودکار در چت در حال حاضر غیرفعال است' ) &&
	false !== strpos( $prompt, 'لینک واقعی صفحهٔ همان محصول' ) &&
	false !== strpos( $prompt, 'هرگز URL نساز' ),
	'disabled invoice prompt is transparent and directs users to verified product pages'
);

$admin_source = (string) file_get_contents( ABSPATH . 'inc/theme-settings-ai.php' );
jluxe_ai_regression_check(
	false !== strpos( $admin_source, 'دکمهٔ صدور فاکتور در چت نمایش داده می‌شود اما ابزار create_cart_invoice خاموش است' ) &&
	false !== strpos( $admin_source, 'محصولات: <?php echo esc_html( $products_state ); ?> · موجودی:' ) &&
	false !== strpos( $admin_source, 'صدور پیش‌فاکتور: <?php echo esc_html( $invoice_state ); ?>' ),
	'AI settings source warns on a mismatched invoice quick reply and exposes live state in summaries'
);

$GLOBALS['test_filters']['jluxe_ai_stream_http_response'] = static function ( $value ) {
	return array(
		'status' => 200,
		'chunks' => array(
			"data: {\"choices\":[{\"delta\":{\"tool_calls\":[{\"index\":0,\"id\":\"call_quote_1\",\"type\":\"function\",\"function\":{\"name\":\"create_cart_invoice\",\"arguments\":\"{\\\"items\\\":[\"}}]},\"finish_reason\":null}]}\n\n",
			"data: {\"choices\":[{\"delta\":{\"tool_calls\":[{\"function\":{\"arguments\":\"{\\\"product_id\\\":31,\\\"quantity\\\":2},\"}}]},\"finish_reason\":null}]}\n\n",
			"data: {\"choices\":[{\"delta\":{\"tool_calls\":[{\"function\":{\"arguments\":\"{\\\"product_id\\\":32,\\\"quantity\\\":1}] }\"}}]},\"finish_reason\":null}]}\n\n",
			"data: {\"choices\":[{\"delta\":{},\"finish_reason\":\"tool_calls\"}]}\n\n",
			"data: [DONE]\n\n",
		),
	);
};
$response_started = false;
$stream_result = jluxe_ai_openai_stream_round(
	array( 'model' => 'gpt-4o-mini', 'temperature' => 0.2, 'max_tokens' => 300, 'base_url' => 'https://provider.example/v1' ),
	'test-key',
	'Test system',
	array(),
	array(),
	$response_started
);
$tool_calls = is_array( $stream_result ) ? (array) ( $stream_result['tool_calls'] ?? array() ) : array();
$arguments = json_decode( (string) ( $tool_calls[0]['function']['arguments'] ?? '' ), true );
jluxe_ai_regression_check(
	1 === count( $tool_calls ) && 'call_quote_1' === ( $tool_calls[0]['id'] ?? '' ) &&
	is_array( $arguments ) && 2 === count( $arguments['items'] ?? array() ) &&
	31 === ( $arguments['items'][0]['product_id'] ?? null ) && 32 === ( $arguments['items'][1]['product_id'] ?? null ),
	'indexless argument fragments append to the prior streamed tool call and preserve multi-item JSON'
);

echo "AI_REGRESSION_TESTS_PASSED: 5\n";

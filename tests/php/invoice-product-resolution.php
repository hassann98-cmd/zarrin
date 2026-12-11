<?php
// Multi-turn AI invoice product resolution regressions.
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
require __DIR__ . '/stubs.php';
if ( ! class_exists( 'WC_Product_Variation' ) ) {
	class WC_Product_Variation extends WC_Product {}
}
if ( ! function_exists( 'wc_get_price_to_display' ) ) {
	function wc_get_price_to_display( $product, $args = array() ) { return (float) $product->get_price(); }
}
if ( ! defined( 'JLUXE_TESTING' ) ) { define( 'JLUXE_TESTING', true ); }
require ABSPATH . 'functions.php';

function jluxe_invoice_resolution_check( bool $condition, string $message ): void {
	if ( ! $condition ) {
		throw new RuntimeException( 'FAIL: ' . $message );
	}
	echo 'PASS: ' . $message . "\n";
}

class JLuxe_Invoice_Resolution_Product extends WC_Product {
	public $fixture_name = '';
	public function get_name() { return $this->fixture_name; }
	public function get_type() { return $this->type; }
}

class JLuxe_Invoice_Resolution_Variation extends WC_Product_Variation {
	public function is_type( $type ) { return is_array( $type ) ? in_array( $this->type, $type, true ) : $this->type === $type; }
	public function get_sku() { return ''; }
}

// Keep the fixture focused on the normal wc_get_products search path rather than
// FakeWpdb's intentionally narrow SQL contract in the shared test stubs.
$GLOBALS['wpdb']->posts = '';
$GLOBALS['wpdb']->postmeta = '';
$GLOBALS['wpdb']->wc_product_meta_lookup = '';
$settings = jluxe_theme_settings_defaults();
$settings['ai_assistant']['knowledge']['products'] = true;
$settings['ai_assistant']['knowledge']['prices'] = false;
$settings['ai_assistant']['knowledge']['stock'] = true;
$settings['ai_assistant']['log_enabled'] = false;
$GLOBALS['options'][ JLUXE_SETTINGS_OPTION ] = $settings;
jluxe_get_theme_settings( true );

$product = new JLuxe_Invoice_Resolution_Product( 95000 );
$product->type = 'variable';
$product->fixture_name = 'بانکه مستطیل رویال';
$product->children = array( 95001, 95002 );
$size_attribute = new WC_Product_Attribute();
$size_attribute->set_name( 'pa_size' );
$size_attribute->set_options( array( 'small', 'medium' ) );
$size_attribute->set_variation( true );
$product->attributes = array( $size_attribute );
$GLOBALS['product_attributes'][95000] = $product->attributes;
$GLOBALS['attribute_labels']['pa_size'] = 'سایز';
$GLOBALS['taxonomies']['pa_size'] = true;
$GLOBALS['terms_by_slug']['pa_size'] = array(
	'small'  => (object) array( 'slug' => 'small', 'name' => 'کوچک' ),
	'medium' => (object) array( 'slug' => 'medium', 'name' => 'متوسط' ),
);
$GLOBALS['products'][95000] = $product;
foreach ( array( 95001 => 'small', 95002 => 'medium' ) as $id => $size ) {
	$variation = new JLuxe_Invoice_Resolution_Variation( $id );
	$variation->type = 'variation';
	$variation->parent = 95000;
	$variation->stock = 10;
	$variation->stock_status = 'instock';
	$GLOBALS['products'][ $id ] = $variation;
	$GLOBALS['variation_attributes'][ $id ] = array( 'attribute_pa_size' => $size );
}
$wrong_product = new JLuxe_Invoice_Resolution_Product( 94010 );
$wrong_product->fixture_name = 'صابون دست‌ساز';
$GLOBALS['products'][94010] = $wrong_product;
$GLOBALS['product_query_handler'] = static function ( array $query ) use ( $product ): array {
	return isset( $query['s'] ) && false !== strpos( (string) $query['s'], 'بانکه' ) ? array( $product ) : array();
};

$invalid_id_result = jluxe_ai_tool_create_cart_invoice(
	array( 'items' => array( array( 'product_id' => 1, 'product_name' => 'بانکه مستطیل رویال', 'variation_id' => 1, 'size' => 'کوچک', 'qty' => 1 ) ) )
);
jluxe_invoice_resolution_check(
	! empty( $invalid_id_result['created'] ) && 95000 === (int) $invalid_id_result['items'][0]['product_id'] &&
	95001 === (int) $invalid_id_result['items'][0]['variation_id'],
	'invalid product_id falls back to product_name and resolves the requested small variation'
);

$valid_parent_with_bad_variation_result = jluxe_ai_tool_create_cart_invoice(
	array( 'items' => array( array( 'product_id' => 95000, 'variation_id' => 1, 'variation_hint' => 'کوچک', 'quantity' => 1 ) ) )
);
jluxe_invoice_resolution_check(
	! empty( $valid_parent_with_bad_variation_result['created'] ) &&
	95000 === (int) $valid_parent_with_bad_variation_result['items'][0]['product_id'] &&
	95001 === (int) $valid_parent_with_bad_variation_result['items'][0]['variation_id'],
	'a valid variable product ID survives a row-index variation ID while the hint resolves the real variation without product_name'
);

$wrong_id_result = jluxe_ai_tool_create_cart_invoice(
	array( 'items' => array( array( 'product_id' => 94010, 'product_name' => 'بانکه مستطیل رویال', 'variation_hint' => 'کوچک', 'quantity' => 1 ) ) )
);
jluxe_invoice_resolution_check(
	! empty( $wrong_id_result['created'] ) && 95000 === (int) $wrong_id_result['items'][0]['product_id'],
	'a valid but unrelated public product ID is replaced by an exact title match'
);

$alias_result = jluxe_ai_tool_create_cart_invoice(
	array(
		'items' => array(
			array( 'name' => 'بانکه مستطیل رویال', 'size' => 'کوچک', 'qty' => 1 ),
			array( 'title' => 'بانکه مستطیل رویال', 'variant' => 'متوسط', 'count' => 2 ),
		),
	)
);
jluxe_invoice_resolution_check(
	! empty( $alias_result['created'] ) && array_column( $alias_result['items'], 'variation_id' ) === array( 95001, 95002 ) &&
	array_column( $alias_result['items'], 'quantity' ) === array( 1, 2 ),
	'name/title, size/variant, and qty/count aliases create the requested multi-size quote'
);

$GLOBALS['product_query_handler'] = static function (): array { return array(); };
$not_found_result = jluxe_ai_tool_create_cart_invoice(
	array( 'items' => array( array( 'product_id' => 999999, 'product_name' => 'کالای ناشناخته', 'quantity' => 1 ) ) )
);
$guidance = 'این شناسه/عنوان در کاتالوگ پیدا نشد؛ اول با search_products یا get_product_info شناسهٔ واقعی product_id و variation_id را بگیر و سپس دوباره create_cart_invoice را صدا بزن.';
jluxe_invoice_resolution_check(
	empty( $not_found_result['created'] ) && ! empty( $not_found_result['not_found'] ) && $guidance === $not_found_result['message'] &&
	empty( $not_found_result['out_of_stock'] ),
'unresolved identifiers return explicit not_found guidance instead of an out-of-stock-like message'
);

$prompt_settings = $settings['ai_assistant'];
$prompt_settings['name'] = 'زرین';
$prompt_settings['tools']['create_cart_invoice'] = true;
$prompt = jluxe_ai_default_system_prompt( $prompt_settings );
jluxe_invoice_resolution_check(
	false !== strpos( $prompt, 'در هر نوبت جدیدِ گفتگو' ) && false !== strpos( $prompt, 'شمارهٔ ردیف فهرست (۱، ۲، ۳)' ) &&
	false !== strpos( $prompt, 'هرگز خطای پیدا نشدن شناسه یا خطای ابزار را به مشتری «ناموجود» اعلام نکن' ) &&
	false !== strpos( $prompt, '`out_of_stock` یا `in_stock=false`' ),
'system prompt requires fresh real IDs and forbids translating tool errors into unavailable stock'
);
$prompt_settings['system_prompt'] = 'دستور سفارشی مدیر';
$prompt_settings['system_prompt_mode'] = 'replace';
$final_prompt = jluxe_ai_build_system_prompt( $prompt_settings, array() );
jluxe_invoice_resolution_check(
	false !== strpos( $final_prompt, 'شمارهٔ ردیف فهرست (۱، ۲، ۳)' ) &&
	false !== strpos( $final_prompt, '`out_of_stock` یا `in_stock=false`' ),
'final anti-guess reminder remains after a custom replacement system prompt'
);

$log_file = tempnam( sys_get_temp_dir(), 'jluxe-ai-invoice-log-' );
ini_set( 'error_log', $log_file );
$settings['ai_assistant']['log_enabled'] = true;
$GLOBALS['options'][ JLUXE_SETTINGS_OPTION ] = $settings;
jluxe_get_theme_settings( true );
$GLOBALS['product_query_handler'] = static function ( array $query ) use ( $product ): array {
	return isset( $query['s'] ) && false !== strpos( (string) $query['s'], 'بانکه' ) ? array( $product ) : array();
};
$logged_result = jluxe_ai_execute_tool(
	'create_cart_invoice',
	array( 'items' => array( array( 'product_id' => 999999, 'product_name' => 'بانکه مستطیل رویال', 'variation_hint' => 'کوچک', 'quantity' => 1 ) ) ),
	array( 'create_cart_invoice' => true ),
	true
);
$log_contents = (string) file_get_contents( $log_file );
unlink( $log_file );
jluxe_invoice_resolution_check(
	! empty( $logged_result['created'] ) && false !== strpos( $log_contents, 'create_cart_invoice' ) &&
	false !== strpos( $log_contents, '999999' ) && false !== strpos( $log_contents, 'created' ),
'log_enabled records invoice tool arguments and result diagnostics'
);

echo "INVOICE_PRODUCT_RESOLUTION_TESTS_PASSED: 8\n";

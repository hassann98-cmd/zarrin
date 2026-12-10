<?php
// Proforma invoices require explicit customer consent and never create orders/payments.
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
require __DIR__ . '/stubs.php';
if ( ! defined( 'JLUXE_TESTING' ) ) { define( 'JLUXE_TESTING', true ); }
require ABSPATH . 'functions.php';

function jluxe_quote_safety_check( bool $condition, string $message ): void {
	if ( ! $condition ) {
		throw new RuntimeException( 'FAIL: ' . $message );
	}
	echo 'PASS: ' . $message . "\n";
}

$ai_defaults = jluxe_theme_settings_defaults()['ai_assistant'];
jluxe_quote_safety_check( false === $ai_defaults['tools']['create_cart_invoice'], 'proforma invoice tool defaults to disabled' );
jluxe_quote_safety_check( false === $ai_defaults['tools']['create_order_from_quote'], 'direct order-from-quote tool defaults to disabled' );

$legacy_ai = $ai_defaults;
$legacy_ai['tools']['create_order_from_quote'] = true;
$effective_tools = jluxe_ai_effective_tools( $legacy_ai );
jluxe_quote_safety_check( false === $effective_tools['create_order_from_quote'], 'legacy settings cannot enable direct order creation' );
jluxe_quote_safety_check( ! isset( jluxe_ai_tool_specs( array( 'create_order_from_quote' => true ) )['create_order_from_quote'] ), 'direct order tool is never exposed to the AI provider' );
jluxe_quote_safety_check(
	isset( jluxe_ai_execute_tool( 'create_order_from_quote', array(), array( 'create_order_from_quote' => true ), true )['error'] ),
	'direct order tool execution is blocked'
);
jluxe_quote_safety_check(
	isset( jluxe_ai_execute_tool( 'create_cart_invoice', array(), array( 'create_cart_invoice' => true ) )['error'] ),
	'invoice tool execution requires explicit customer request'
);

jluxe_quote_safety_check(
	jluxe_ai_has_explicit_quote_request( array( array( 'role' => 'user', 'content' => 'لطفاً برای این کالا پیش‌فاکتور صادر کن.' ) ) ),
	'explicit Persian request to issue a quote is recognized'
);
jluxe_quote_safety_check(
	! jluxe_ai_has_explicit_quote_request( array( array( 'role' => 'user', 'content' => 'قیمت و موجودی این کالا چقدر است؟' ) ) ),
	'price and inventory questions alone do not authorize a quote'
);
jluxe_quote_safety_check(
	! jluxe_ai_has_explicit_quote_request( array( array( 'role' => 'user', 'content' => 'این فاکتور چطور محاسبه می‌شود؟' ) ) ),
	'mentioning an invoice without requesting one does not authorize a quote'
);
jluxe_quote_safety_check(
	! jluxe_ai_has_explicit_quote_request( array( array( 'role' => 'user', 'content' => 'لطفاً فاکتور نزن.' ) ) ),
	'explicit refusal is not treated as consent'
);

$posted_ai = jluxe_sanitize_ai_assistant(
	array( 'tools' => array( 'create_cart_invoice' => '1', 'create_order_from_quote' => '1' ) ),
	$ai_defaults
);
jluxe_quote_safety_check(
	true === $posted_ai['tools']['create_cart_invoice'] && false === $posted_ai['tools']['create_order_from_quote'],
	'settings save allows opt-in quoting but always disables direct order creation'
);
jluxe_quote_safety_check(
	false === jluxe_migrate_settings_v26( array( 'ai_assistant' => array( 'tools' => array() ) ) )['ai_assistant']['tools']['create_cart_invoice'],
	'legacy settings migration does not silently enable quoting'
);
jluxe_quote_safety_check(
	false === jluxe_migrate_settings_v27( array( 'ai_assistant' => array( 'tools' => array() ) ) )['ai_assistant']['tools']['create_order_from_quote'],
	'legacy settings migration does not silently enable order creation'
);

$prompt = jluxe_ai_product_copy_rule();
jluxe_quote_safety_check(
	false !== strpos( $prompt, 'فقط پس از درخواست صریح مشتری' ) && false !== strpos( $prompt, 'سفارش یا پرداخت' ),
	'system prompt limits quotes to explicit requests and prohibits order/payment creation'
);

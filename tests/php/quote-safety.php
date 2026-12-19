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
jluxe_quote_safety_check( ! array_key_exists( 'create_order_from_quote', $ai_defaults['tools'] ), 'retired direct order-from-quote tool is absent from defaults' );

$legacy_ai = $ai_defaults;
$legacy_ai['tools']['create_order_from_quote'] = true;
$migrated_legacy = jluxe_migrate_settings_v33( array( 'ai_assistant' => $legacy_ai ) );
jluxe_quote_safety_check( ! isset( $migrated_legacy['ai_assistant']['tools']['create_order_from_quote'] ), 'version 33 migration removes the legacy direct order tool from saved settings' );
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
	array( 'tools' => array( 'create_cart_invoice' => '1' ) ),
	$ai_defaults
);
jluxe_quote_safety_check(
	true === $posted_ai['tools']['create_cart_invoice'] && ! array_key_exists( 'create_order_from_quote', $posted_ai['tools'] ),
	'settings save allows opt-in quoting but always disables direct order creation'
);
jluxe_quote_safety_check(
	false === jluxe_migrate_settings_v26( array( 'ai_assistant' => array( 'tools' => array() ) ) )['ai_assistant']['tools']['create_cart_invoice'],
	'legacy settings migration does not silently enable quoting'
);
jluxe_quote_safety_check(
	! isset( jluxe_migrate_settings_v33( array( 'ai_assistant' => array( 'tools' => array( 'create_order_from_quote' => true ) ) ) )['ai_assistant']['tools']['create_order_from_quote'] ),
	'legacy settings migration removes direct order creation'
);

$prompt = jluxe_ai_product_copy_rule();
jluxe_quote_safety_check(
	false !== strpos( $prompt, 'فقط پس از درخواست صریح مشتری' ) && false !== strpos( $prompt, 'سفارش یا پرداخت' ),
	'system prompt limits quotes to explicit requests and prohibits order/payment creation'
);

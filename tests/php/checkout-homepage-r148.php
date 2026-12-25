<?php
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
require __DIR__ . '/stubs.php';
if ( ! defined( 'JLUXE_TESTING' ) ) { define( 'JLUXE_TESTING', true ); }
require ABSPATH . 'functions.php';
if ( ! function_exists( 'wc_cart_totals_order_total_html' ) ) { function wc_cart_totals_order_total_html(): void { echo '۱۰۰ تومان'; } }
function r148_php_check( bool $ok, string $message ): void { if ( ! $ok ) { throw new RuntimeException( 'FAIL: ' . $message ); } echo 'PASS: ' . $message . "\n"; }

$single = jluxe_recent_price_markup_text( '<span class="woocommerce-Price-currencySymbol"><svg class="jluxe-toman"><path d="M0 0" /></svg></span>۸۵۵٬۰۰۰' );
r148_php_check( str_ends_with( $single, ' تومان' ), 'recent single-price text retains تومان when the price markup uses an SVG currency symbol' );
$range = jluxe_recent_price_markup_text( '<span class="woocommerce-Price-currencySymbol"><svg class="jluxe-toman"></svg></span>۸۵۵٬۰۰۰ – <span class="jluxe-Price-currencySymbol"><svg></svg></span>۹۹۷٬۰۰۰' );
r148_php_check( str_ends_with( $range, ' تومان' ) && 1 === substr_count( $range, 'تومان' ), 'recent price ranges append exactly one تومان suffix after the upper bound' );

$GLOBALS['wc_template_output']['checkout/terms.php'] = '<div class="woocommerce-terms-and-conditions-wrapper"><p></p></div>';
ob_start();
jluxe_render_payment_submit();
$empty_terms_output = (string) ob_get_clean();
r148_php_check( false === strpos( $empty_terms_output, '<div class="mt-3">' ), 'empty checkout terms markup does not render the extra blank wrapper' );
$GLOBALS['wc_template_output']['checkout/terms.php'] = '<div class="woocommerce-terms-and-conditions-wrapper"><label><input id="terms" type="checkbox">قوانین را می‌پذیرم</label></div>';
ob_start();
jluxe_render_payment_submit();
$terms_output = (string) ob_get_clean();
r148_php_check( false !== strpos( $terms_output, '<div class="mt-3">' ) && false !== strpos( $terms_output, 'id="terms"' ), 'checkout terms containing a checkbox still render inside the spacing wrapper' );

echo "CHECKOUT_HOMEPAGE_R148_TESTS_PASSED: 4\n";

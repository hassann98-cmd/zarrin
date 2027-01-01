<?php
// R143 homepage builder icon and counter render regressions (CLI/WASM only).
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
require __DIR__ . '/stubs.php';
if ( ! defined( 'JLUXE_TESTING' ) ) { define( 'JLUXE_TESTING', true ); }
require ABSPATH . 'functions.php';
function jluxe_r143_check( bool $condition, string $message ): void {
	if ( ! $condition ) { throw new RuntimeException( 'FAIL: ' . $message ); }
	echo 'PASS: ' . $message . "\n";
}
$cases = array(
	array( 'value' => '۴.۹', 'target' => '' ),
	array( 'value' => '۲۴/۷', 'target' => '' ),
	array( 'value' => '۱۲٬۳۴۵', 'target' => '12345' ),
	array( 'value' => '1,234', 'target' => '1234' ),
);
foreach ( $cases as $case ) {
	ob_start();
	jluxe_render_homepage_builder_block( array( 'type' => 'stats_counter', 'items' => array( array( 'value' => $case['value'], 'label' => 'Regression' ) ) ) );
	$html = (string) ob_get_clean();
	preg_match( '/<strong data-jbb-counter data-target="([^"]*)">([^<]*)/', $html, $matches );
	jluxe_r143_check( isset( $matches[1], $matches[2] ) && $case['target'] === $matches[1] && $case['value'] === $matches[2], 'counter value ' . $case['value'] . ' preserves display and target semantics' );
}
$check_icon = jluxe_builder_block_icon( 'check' );
jluxe_r143_check( false !== strpos( $check_icon, 'm4 12 5 5L20 6' ), 'legacy check icon path resolves from the server-rendered block catalog' );
echo "HOMEPAGE_BUILDER_R143_TESTS_PASSED: 5\n";

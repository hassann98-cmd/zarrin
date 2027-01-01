<?php
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
require __DIR__ . '/stubs.php';
if ( ! defined( 'JLUXE_TESTING' ) ) { define( 'JLUXE_TESTING', true ); }
require ABSPATH . 'functions.php';
function category_grid_gap_check( bool $ok, string $message ): void { if ( ! $ok ) { throw new RuntimeException( 'FAIL: ' . $message ); } echo 'PASS: ' . $message . "\n"; }

$settings = jluxe_sanitize_homepage_section( array( 'id' => 'gap-test', 'type' => 'category_grid', 'item_gap' => 0, 'mobile_item_gap' => 36 ) );
category_grid_gap_check( 0 === $settings['item_gap'] && 36 === $settings['mobile_item_gap'], 'category grid sanitizer preserves zero and maximum permitted gap boundaries' );
$settings = jluxe_sanitize_homepage_section( array( 'id' => 'gap-test', 'type' => 'category_grid', 'item_gap' => 999, 'mobile_item_gap' => -1 ) );
category_grid_gap_check( 48 === $settings['item_gap'] && 0 === $settings['mobile_item_gap'], 'category grid sanitizer clamps desktop and mobile gaps to their configured ranges' );

ob_start();
jluxe_render_homepage_section_editor( 0, array( 'id' => 'gap-editor', 'type' => 'category_grid', 'enabled' => true ), jluxe_homepage_section_types() );
$editor = (string) ob_get_clean();
category_grid_gap_check( false !== strpos( $editor, 'name="homepage[sections][0][item_gap]"' ) && false !== strpos( $editor, 'name="homepage[sections][0][mobile_item_gap]"' ), 'category grid editor renders desktop and mobile gap controls' );
category_grid_gap_check( (bool) preg_match( '/name="homepage\[sections\]\[0\]\[item_gap\]"[^>]*min="0" max="48" step="1"/', $editor ) && (bool) preg_match( '/name="homepage\[sections\]\[0\]\[mobile_item_gap\]"[^>]*min="0" max="36" step="1"/', $editor ), 'gap controls advertise zero-inclusive bounds and one-pixel steps' );
echo "HOMEPAGE_CATEGORY_GRID_GAP_TESTS_PASSED: 4\n";

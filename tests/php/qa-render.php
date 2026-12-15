<?php
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
require __DIR__ . '/stubs.php';
if ( ! defined( 'JLUXE_TESTING' ) ) { define( 'JLUXE_TESTING', true ); }
require ABSPATH . 'functions.php';

function qa_render_check( bool $condition, string $message ): void {
	if ( ! $condition ) { throw new RuntimeException( 'FAIL: ' . $message ); }
	echo "PASS: $message\n";
}

$GLOBALS['product'] = new WC_Product( 1 );
$GLOBALS['sites_posts'] = array();
ob_start();
jluxe_render_qa_section();
$markup = (string) ob_get_clean();
qa_render_check(
	false !== strpos( $markup, 'id="qa"' ) && false !== strpos( $markup, 'class="jluxe-panel mt-4"' ) &&
	false !== strpos( $markup, 'data-jluxe-qa-form' ) && false !== strpos( $markup, 'data-jluxe-qa-message' ) &&
	false === strpos( $markup, 'mx-auto' ) && false === strpos( $markup, 'max-w-[1320px]' ) &&
	false === strpos( $markup, 'px-3 md:px-4' ),
	'R174 default Q&A output stays inside the product parent width and its body uses jluxe-panel'
);
ob_start();
jluxe_render_qa_section();
$duplicate = (string) ob_get_clean();
qa_render_check( '' === trim( $duplicate ), 'R174 default hook remains backward-compatible and duplicate-guarded' );
echo "QA_RENDER_TESTS_PASSED: 2\n";

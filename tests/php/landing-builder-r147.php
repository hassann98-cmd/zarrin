<?php
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
require __DIR__ . '/stubs.php';
if ( ! defined( 'JLUXE_TESTING' ) ) { define( 'JLUXE_TESTING', true ); }
require ABSPATH . 'functions.php';
function r147_check( bool $ok, string $message ): void { if ( ! $ok ) { throw new RuntimeException( 'FAIL: ' . $message ); } echo 'PASS: ' . $message . "\n"; }

$GLOBALS['options'][ JLUXE_SETTINGS_OPTION ] = array(
	'version' => JLUXE_SETTINGS_VERSION,
	'homepage' => array( 'sections' => array( array( 'id' => 'live-r147', 'type' => 'heading', 'title' => 'HOME_ONLY_MARKER_R147', 'enabled' => true ) ) ),
);
$override = array( 'sections' => array( array( 'id' => 'override-r147', 'type' => 'heading', 'title' => 'OVERRIDE_ONLY_MARKER_R147', 'enabled' => true ) ) );
ob_start();
jluxe_render_homepage_sections( $override );
$rendered = (string) ob_get_clean();
r147_check( false !== strpos( $rendered, 'OVERRIDE_ONLY_MARKER_R147' ) && false === strpos( $rendered, 'HOME_ONLY_MARKER_R147' ), 'homepage section renderer emits only the passed landing-page override, not global homepage sections' );

$home_css = (string) file_get_contents( ABSPATH . 'src/styles/route-home.css' );
r147_check( ! preg_match( '/body\.jluxe-landing-builder-page[^{}]*\{[^}]*display\s*:\s*none\s*!important/i', $home_css ) && false !== strpos( $home_css, 'body.jluxe-landing-builder-page #primary' ), 'landing route keeps full-width primary content without hiding shared header or footer chrome' );

$old_get = $_GET;
$_GET = array(
	'jluxe_builder_preview' => 'draft',
	'jvb_nonce' => 'valid-test-nonce',
	'jvb_post_id' => array( '771' ),
);
$GLOBALS['authenticated_user'] = 7;
$GLOBALS['valid_wp_nonce'] = true;
$GLOBALS['is_admin'] = false;
$preview_document = jluxe_visual_builder_get_authorized_preview_document();
$_GET = $old_get;
r147_check( null === $preview_document, 'array-valued landing preview post ID returns null without a PHP TypeError' );

echo "LANDING_BUILDER_R147_TESTS_PASSED: 3\n";

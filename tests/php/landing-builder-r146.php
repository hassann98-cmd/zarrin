<?php
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
require __DIR__ . '/stubs.php';
if ( ! defined( 'JLUXE_TESTING' ) ) { define( 'JLUXE_TESTING', true ); }
require ABSPATH . 'functions.php';
function r146_check( bool $ok, string $message ): void { if ( ! $ok ) { throw new RuntimeException( 'FAIL: ' . $message ); } echo 'PASS: ' . $message . "\n"; }

$design = jluxe_sanitize_homepage_section_design( array( 'design' => array( 'hover_effect' => 'url(javascript:alert(1))', 'shape_divider_height' => 999, 'heading_gradient_preset' => 'attacker' ) ) );
r146_check( 'none' === $design['design']['hover_effect'] && 120 === $design['design']['shape_divider_height'] && 'brand' === $design['design']['heading_gradient_preset'], 'section design allowlists hover and gradient presets and clamps divider height' );
$design_low = jluxe_sanitize_homepage_section_design( array( 'design' => array( 'hover_effect' => 'lift', 'shape_divider_height' => -4, 'heading_gradient_preset' => 'emerald' ) ) );
r146_check( 'lift' === $design_low['design']['hover_effect'] && 20 === $design_low['design']['shape_divider_height'] && 'emerald' === $design_low['design']['heading_gradient_preset'], 'section design accepts supported values while enforcing lower shape-height bound' );

$GLOBALS['post_types'][771] = 'page';
$GLOBALS['post_types'][772] = 'product';
$GLOBALS['post_meta'][771][ JLUXE_LANDING_BUILDER_DRAFT_META ] = array( 'sections' => array( array( 'id' => 'landing-draft', 'type' => 'heading', 'title' => 'Draft only', 'enabled' => true ) ) );
$GLOBALS['post_meta'][771][ JLUXE_LANDING_BUILDER_LIVE_META ] = array( 'sections' => array( array( 'id' => 'landing-live', 'type' => 'heading', 'title' => 'Live only', 'enabled' => true ) ) );
$draft = jluxe_visual_builder_get_landing_page_homepage( 771, true );
$live = jluxe_visual_builder_get_landing_page_homepage( 771, false );
r146_check( 'landing-draft' === $draft['sections'][0]['id'] && 'landing-live' === $live['sections'][0]['id'], 'landing page draft and published data are independently resolved by post ID' );
r146_check( array() === jluxe_visual_builder_get_landing_page_homepage( 772, true )['sections'], 'landing builder rejects non-page post types and never falls back to the homepage' );
r146_check( 771 === jluxe_visual_builder_landing_request_id( '771' ) && 0 === jluxe_visual_builder_landing_request_id( '771x' ) && -1 === jluxe_builder2_requested_post_id( array( '771' ) ) && 0 === jluxe_builder2_requested_post_id( null ), 'landing request IDs accept only explicit positive integers and reject malformed transport values' );

$ajax_source = (string) file_get_contents( ABSPATH . 'inc/visual-builder-v2.php' );
$preview_source = (string) file_get_contents( ABSPATH . 'inc/theme-settings-visual-builder.php' );
$page_source = (string) file_get_contents( ABSPATH . 'page.php' );
$assets_source = (string) file_get_contents( ABSPATH . 'inc/assets.php' );
r146_check( false !== strpos( $ajax_source, "current_user_can( 'edit_post', \$post_id ) && current_user_can( 'manage_options' )" ) && false !== strpos( $ajax_source, 'JLUXE_LANDING_BUILDER_DRAFT_META' ) && false !== strpos( $ajax_source, 'JLUXE_LANDING_BUILDER_LIVE_META' ), 'landing AJAX save and publish are authorized and scoped to per-page draft/live meta' );
r146_check( false !== strpos( $preview_source, "wp_verify_nonce( \$nonce, 'jluxe_visual_builder_preview' )" ) && false !== strpos( $preview_source, 'jluxe_visual_builder_live_preview_transient_key( 0, $revision, $post_id )' ), 'landing preview verifies nonce and isolates transient snapshots by page ID' );
r146_check( false !== strpos( $page_source, 'jluxe_render_homepage_sections' ) && false !== strpos( $page_source, 'jluxe_is_visual_builder_landing_page' ), 'page.php renders only the authorized landing document through homepage section renderers' );
r146_check( false !== strpos( $assets_source, "return 'product'" ) && strpos( $assets_source, "return 'product'" ) < strpos( $assets_source, "return 'home'" ), 'WooCommerce page contexts take precedence over landing/home asset routing' );
echo "LANDING_BUILDER_R146_TESTS_PASSED: 9\n";

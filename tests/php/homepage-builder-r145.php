<?php
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
require __DIR__ . '/stubs.php';
if ( ! defined( 'JLUXE_TESTING' ) ) { define( 'JLUXE_TESTING', true ); }
require ABSPATH . 'functions.php';
function r145_check( bool $ok, string $message ): void { if ( ! $ok ) { throw new RuntimeException( 'FAIL: ' . $message ); } echo 'PASS: ' . $message . "\n"; }

$types = jluxe_homepage_section_types();
ob_start();
jluxe_render_homepage_section_editor( 0, array( 'id' => 'lookbook-editor', 'type' => 'shoppable_image', 'enabled' => true ), $types );
$editor = (string) ob_get_clean();
$template_start = strpos( $editor, '<script type="text/template" class="jluxe-repeater-template">' );
$template_end   = false === $template_start ? false : strpos( $editor, '</script>', $template_start );
$template       = false === $template_end ? '' : substr( $editor, $template_start, $template_end - $template_start );
r145_check( false !== strpos( $editor, 'data-max="10"' ) && false !== strpos( $editor, 'homepage[sections][0][pins][0][product_id]' ), 'shoppable image editor renders product pin fields with the ten-pin limit' );
r145_check( false !== strpos( $template, '<div class="jluxe-repeater-item">' ) && false !== strpos( $template, 'jluxe-repeater-remove' ), 'new pin template wraps fields in a removable repeater item' );

$GLOBALS['attachment_images'][501] = true;
ob_start();
jluxe_render_homepage_builder_block( array( 'type' => 'shoppable_image', 'image_id' => 501, 'title' => 'نگاه تازه', 'subtitle' => 'محصولات روی تصویر را ببینید' ) );
$lookbook = (string) ob_get_clean();
r145_check( false !== strpos( $lookbook, '<h2 class="jbb-section-title">نگاه تازه</h2>' ) && false !== strpos( $lookbook, '<p class="jbb-lookbook-subtitle">محصولات روی تصویر را ببینید</p>' ), 'shoppable image frontend renderer outputs its title and subtitle' );
r145_check( strpos( $lookbook, 'jbb-lookbook-head' ) < strpos( $lookbook, 'jbb-lookbook"' ), 'lookbook heading precedes the image pin container' );

$visual_builder_source = (string) file_get_contents( ABSPATH . 'inc/visual-builder-v2.php' );
$admin_editor_source   = (string) file_get_contents( ABSPATH . 'inc/homepage/admin-editor.php' );
r145_check( false !== strpos( $visual_builder_source, "function_exists( 'mb_substr' ) ? mb_substr( \$title, 0, 80, 'UTF-8' )" ), 'saved template titles use UTF-8-aware mb_substr with a safe fallback' );
r145_check( false !== strpos( $admin_editor_source, 'DateTimeImmutable::createFromFormat' ) && false !== strpos( $admin_editor_source, "function_exists( 'wp_timezone' ) ? wp_timezone() : new DateTimeZone( 'Asia/Tehran' )" ) && false !== strpos( $admin_editor_source, '->getTimestamp()' ), 'schedule Jalali conversion parses the local datetime using the WordPress timezone' );
echo "HOMEPAGE_BUILDER_R145_TESTS_PASSED: 6\n";

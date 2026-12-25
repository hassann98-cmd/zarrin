<?php
// Independent homepage section-shadow regression tests (PHP CLI/WASM only).
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
require __DIR__ . '/stubs.php';
if ( ! defined( 'JLUXE_TESTING' ) ) { define( 'JLUXE_TESTING', true ); }
require ABSPATH . 'functions.php';

function jluxe_homepage_shadow_check( bool $condition, string $message ): void {
	if ( ! $condition ) {
		throw new RuntimeException( 'FAIL: ' . $message );
	}
	echo 'PASS: ' . $message . "\n";
}

$independent = jluxe_sanitize_homepage_section(
	array(
		'type'           => 'heading',
		'title'          => 'Independent shadow',
		'design_enabled' => false,
		'section_shadow' => 'none',
		'design'         => array( 'shadow' => 'large' ),
	)
);
jluxe_homepage_shadow_check( 'none' === $independent['section_shadow'], 'section_shadow is stored independently of design_enabled' );

$invalid_shadow = jluxe_sanitize_homepage_section( array( 'type' => 'heading', 'section_shadow' => 'inset' ) );
jluxe_homepage_shadow_check( 'default' === $invalid_shadow['section_shadow'], 'unsupported section shadow falls back to the skin default' );

$legacy_enabled = jluxe_sanitize_homepage_section(
	array(
		'type'           => 'heading',
		'title'          => 'Legacy enabled',
		'design_enabled' => true,
		'design'         => array( 'shadow' => 'medium' ),
	)
);
jluxe_homepage_shadow_check( 'medium' === $legacy_enabled['section_shadow'], 'legacy design shadow migrates only when design was enabled' );

$legacy_disabled = jluxe_sanitize_homepage_section(
	array(
		'type'           => 'heading',
		'title'          => 'Legacy disabled',
		'design_enabled' => false,
		'design'         => array( 'shadow' => 'large' ),
	)
);
jluxe_homepage_shadow_check( 'default' === $legacy_disabled['section_shadow'], 'legacy shadow with design disabled preserves the skin default' );

$default_section = jluxe_sanitize_homepage_section( array( 'type' => 'heading', 'title' => 'Default shadow' ) );
ob_start();
jluxe_render_homepage_section_styled( $default_section );
$default_markup = (string) ob_get_clean();
jluxe_homepage_shadow_check( false === strpos( $default_markup, 'jluxe-section-shadow-' ), 'default shadow adds no override class to existing sections' );

ob_start();
jluxe_render_homepage_section_styled( $independent );
$none_markup = (string) ob_get_clean();
jluxe_homepage_shadow_check(
	false !== strpos( $none_markup, 'jluxe-section-shadow-none' ) && false !== strpos( $none_markup, 'jluxe-designed-section' ),
'custom visual values render automatically even when the legacy design_enabled flag is false'
);

$custom_design = jluxe_sanitize_homepage_section(
	array(
		'type'           => 'heading',
		'title'          => 'Design enabled',
		'design_enabled' => true,
		'section_shadow' => 'small',
	)
);
ob_start();
jluxe_render_homepage_section_styled( $custom_design );
$custom_markup = (string) ob_get_clean();
jluxe_homepage_shadow_check(
	false !== strpos( $custom_markup, 'jluxe-section-shadow-small' )	&& false !== strpos( $custom_markup, 'jluxe-section-shadow-delegated' )	&&
	false === strpos( $custom_markup, 'margin-top:0px' ) && false === strpos( $custom_markup, 'margin-bottom:0px' ) &&
	false === strpos( $custom_markup, 'jluxe-design-collapse-inner-spacing' ),
	'design_enabled alone retains default vertical spacing and delegates the selected shadow to the section'
);

$framed_design = jluxe_sanitize_homepage_section(
	array(
		'type'           => 'heading',
		'title'          => 'Framed design',
		'design_enabled' => true,
		'design'         => array( 'surface_tone' => 'card' ),
	)
);
ob_start();
jluxe_render_homepage_section_styled( $framed_design );
$framed_markup = (string) ob_get_clean();
jluxe_homepage_shadow_check( false !== strpos( $framed_markup, 'jluxe-design-collapse-inner-spacing' ), 'explicit surface tone enables inner spacing normalization' );

$single_banner = jluxe_sanitize_homepage_section(
	array(
		'type'           => 'banner',
		'design_enabled' => false,
		'section_shadow' => 'none',
		'items'          => array( array( 'image_id' => 731, 'overlay' => false ) ),
	)
);
ob_start();
jluxe_render_homepage_section_styled( $single_banner );
$single_banner_markup = (string) ob_get_clean();
jluxe_homepage_shadow_check(
	false !== strpos( $single_banner_markup, '<section class="jluxe-home-section mx-auto max-w-[1320px] px-3 md:px-4 py-6 jluxe-section-shadow-none">' ) &&
	false !== strpos( $single_banner_markup, 'class="jluxe-home-card jluxe-home-banner' ) &&
	false !== strpos( $single_banner_markup, '--jluxe-home-banner-aspect:1200/300' ) &&
	false === strpos( $single_banner_markup, 'jluxe-designed-section' ),
	'single banner with design disabled keeps native width, padding, height ratio, and applies none to its section'
);

$rootless = jluxe_apply_homepage_section_shadow_class( '<div class="native">x</div>', 'medium' );
jluxe_homepage_shadow_check(
	'<div class="jluxe-section-shadow-wrap jluxe-section-shadow-medium"><div class="native">x</div></div>' === $rootless,
	'content without a section root receives a neutral shadow wrapper'
);

ob_start();
jluxe_render_homepage_section_editor(
	0,
	array( 'id' => 'shadow', 'type' => 'heading', 'title' => 'Editor', 'design_enabled' => false, 'section_shadow' => 'none' ),
	array( 'heading' => 'تیتر' )
);
$editor_markup = (string) ob_get_clean();
$shadow_position = strpos( $editor_markup, 'homepage[sections][0][section_shadow]' );
$style_position = strpos( $editor_markup, 'data-jb-inspector-group="style"' );
jluxe_homepage_shadow_check(
	false !== $shadow_position && false !== $style_position && $shadow_position > $style_position &&
	false !== strpos( $editor_markup, 'سایهٔ مستقل بخش' ) && false === strpos( $editor_markup, '[design][shadow]' ) &&
	false !== strpos( $editor_markup, '<option value="default">پیش‌فرض پوسته</option>' ) &&
	false !== strpos( $editor_markup, '<option value="none" selected=\'selected\'>بدون سایه</option>' ),
	'classic section editor shows the independent five-state field outside design details'
);

ob_start();
jluxe_render_homepage_section_editor(
	0,
	array( 'id' => 'legacy', 'type' => 'heading', 'title' => 'Legacy editor', 'design_enabled' => true, 'design' => array( 'shadow' => 'large' ) ),
	array( 'heading' => 'تیتر' )
);
$legacy_editor_markup = (string) ob_get_clean();
jluxe_homepage_shadow_check( false !== strpos( $legacy_editor_markup, '<option value="large" selected=\'selected\'>سایه زیاد</option>' ), 'legacy shadow selection remains visible during editor migration' );

$v2_source = (string) file_get_contents( ABSPATH . 'inc/visual-builder-v2.php' );
$renderer_source = (string) file_get_contents( ABSPATH . 'inc/theme-settings-homepage.php' );
jluxe_homepage_shadow_check(
	false !== strpos( $v2_source, 'jluxe_render_homepage_section_editor(' ) &&
	false !== strpos( $renderer_source, 'body .jluxe-section-shadow-none .jluxe-home-banner:hover' ) &&
	false !== strpos( $renderer_source, 'body .jluxe-section-shadow-small{box-shadow:0 1px 2px rgba(15,23,42,.04),0 5px 14px -3px rgba(15,23,42,.09)!important}' ) &&
	false !== strpos( $renderer_source, 'body .jluxe-section-shadow-medium{box-shadow:0 2px 6px rgba(15,23,42,.05),0 14px 32px -7px rgba(15,23,42,.14)!important}' ) &&
	false !== strpos( $renderer_source, 'body .jluxe-section-shadow-large{box-shadow:0 4px 10px rgba(15,23,42,.06),0 24px 56px -12px rgba(15,23,42,.2)!important}' ),
	'visual-builder-v2 shares the independent field and all shadow presets suppress theme shadows'
);

$route_home = (string) file_get_contents( ABSPATH . 'src/styles/route-home.css' );
jluxe_homepage_shadow_check(
	false !== strpos( $route_home, '.jluxe-designed-section.jluxe-design-collapse-inner-spacing > .jluxe-home-section' ) &&
	false === strpos( $route_home, 'body.home .jluxe-designed-section > .jluxe-home-section' ),
	'route-home only collapses inner spacing for explicitly styled frames'
);

echo "HOMEPAGE_SHADOW_TESTS_PASSED: 14\n";

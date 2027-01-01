<?php
defined( 'ABSPATH' ) || exit;

/** Homepage builder compatibility loader; keep public frontend/admin entry points stable. */

/**
 * انواع بخش قابل‌افزودن + برچسب فارسی — فقط چیزهایی که واقعاً پیاده‌سازی و
 * به داده‌ی واقعی (WooCommerce/رسانه/متن ادمین) وصل شدن.
 */
function jluxe_homepage_section_types(): array {
	return array(
		'promo_card'          => 'کارت تبلیغاتی تصویری',
		'icon_box'            => 'باکس آیکون',
		'divider'             => 'جداکننده',
		'faq_accordion'       => 'پرسش‌های متداول',
		'video_embed'         => 'ویدیوی تعبیه‌شده',
		'stats_counter'       => 'شمارندهٔ آمار',
		'testimonials'        => 'نظرات مشتریان',
		'promo_strip'         => 'نوار پیشنهاد ویژه',
		'product_spotlight'   => 'محصول شاخص',
		'shoppable_image'     => 'تصویر قابل‌خرید (پین محصول)',
		'container'           => 'کانتینر / ستون‌ها',
		'hero'                => 'اسلایدر هیرو',
		'stories'             => 'نوار استوری',
		'product_grid'        => 'گرید محصولات (جدید/تخفیف‌دار/پرفروش/ویژه)',
		'tabbed_products'     => 'ویترین تب‌دار دسته‌بندی‌ها',
		'countdown_deal'      => 'پیشنهاد لحظه‌ای تایمردار',
		'category_grid'       => 'دسته‌بندی‌های محصول',
		'category_showcase'  => 'دسته‌بندی‌های ویژه (جدید)',
		'brand_marquee'      => 'نوار متحرک برندها',
		'brand_video_campaigns' => 'کمپین ویدیویی برندها',
		'cta'                  => 'دعوت به اقدام',
		'banner'              => 'بنر تک',
		'banner_two'          => 'دو بنر',
		'banner_three'        => 'سه بنر',
		'banner_slider'       => 'اسلایدر بنر (چند اسلاید با عنوان)',
		'brick_products'      => 'محصولات پرفروش (چیدمان آجری)',
		'special_products'    => 'محصولات فروش ویژه (کاروسل خودکار)',
		'banner_collage'      => 'کلاژ بنر (۵ اسلات نامتقارن)',
		'recommended_panels'  => 'پنل‌های پیشنهادی (چند دسته کنار هم)',
		'trust'               => 'نشان‌های اعتماد',
		'blog'                => 'آخرین نوشته‌های وبلاگ',
		'text'                => 'متن سفارشی',
		'heading'             => 'تیتر مستقل',
		'image'               => 'تصویر مستقل',
		'button'              => 'دکمه مستقل',
		'html'                => 'HTML سفارشی',
		'spacer'              => 'فاصله‌گذار',
	);
}

function jluxe_homepage_mobile_category_hint_enabled(): bool {
	return (bool) jluxe_get_setting( 'homepage.mobile_category_swipe_hint_enabled', true );
}

/** Prime configured homepage media attachments in one batch before section loops. */
function jluxe_prime_homepage_media_caches( $value, array &$ids = array(), string $key = '' ): array {
	if ( is_array( $value ) ) {
		foreach ( $value as $child_key => $child_value ) {
			jluxe_prime_homepage_media_caches( $child_value, $ids, (string) $child_key );
		}
	} elseif ( is_numeric( $value ) && preg_match( '/(?:image|media|thumb|poster|logo|attachment)_id$/i', $key ) ) {
		$id = absint( $value );
		if ( $id ) { $ids[] = $id; }
	}
	return $ids;
}

function jluxe_homepage_section_schedule_state( array $section ): string {
	$design = is_array( $section['design'] ?? null ) ? $section['design'] : array(); $start = is_string( $design['schedule_start'] ?? null ) ? trim( $design['schedule_start'] ) : ''; $end = is_string( $design['schedule_end'] ?? null ) ? trim( $design['schedule_end'] ) : ''; if ( '' === $start && '' === $end ) { return 'always'; } $tz = function_exists( 'wp_timezone' ) ? wp_timezone() : new DateTimeZone( 'Asia/Tehran' ); $now = time(); if ( $start ) { $dt = DateTimeImmutable::createFromFormat( 'Y-m-d\TH:i', $start, $tz ); if ( $dt && $now < $dt->getTimestamp() ) { return 'upcoming'; } } if ( $end ) { $dt = DateTimeImmutable::createFromFormat( 'Y-m-d\TH:i', $end, $tz ); if ( $dt && $now > $dt->getTimestamp() ) { return 'expired'; } } return 'active';
}

function jluxe_render_homepage_sections( ?array $override_homepage = null ): void {
	$settings = jluxe_get_theme_settings();
	$homepage = null !== $override_homepage ? $override_homepage : ( is_array( $settings['homepage'] ?? null ) ? $settings['homepage'] : array() );
	$sections = is_array( $homepage['sections'] ?? null ) ? $homepage['sections'] : array();
	$homepage_media_ids = array();
	jluxe_prime_homepage_media_caches( $sections, $homepage_media_ids );
	$homepage_media_ids = array_values( array_unique( $homepage_media_ids ) );
	if ( $homepage_media_ids && function_exists( '_prime_post_caches' ) ) {
		_prime_post_caches( $homepage_media_ids, false, true );
	}
	?>
	<style id="jluxe-homepage-system-style">
	.jluxe-home-section{box-sizing:border-box;width:100%;max-width:var(--jluxe-container-max,1320px);margin-inline:auto;padding-inline:16px;}
	@media(max-width:767.98px){.jluxe-home-section{padding-inline:12px}}
	.jvb-schedule-badge{position:absolute;z-index:8;inset-inline-end:8px;top:8px;padding:5px 8px;border-radius:8px;background:#92400e;color:#fff;font-size:12px}
	.jluxe-builder-container{box-sizing:border-box;display:grid;grid-template-columns:var(--jbc-tracks,repeat(var(--jbc-cols,2),minmax(0,1fr)));gap:var(--jbc-gap,20px);width:calc(100% - 32px);margin:24px auto;align-items:var(--jbc-align,start);min-height:40px}
	.jluxe-builder-container>.jluxe-home-section,.jluxe-builder-container>.jvb-node-preview>.jluxe-home-section{width:100%;margin:0;min-width:0}
	.jluxe-builder-container>.jluxe-jbb,.jluxe-builder-container>.jvb-node-preview>.jluxe-jbb{width:100%;margin:0;padding-inline:0;min-width:0}
	.jluxe-builder-container .jluxe-designed-section > .jluxe-home-section{width:100%;margin:0;min-width:0}
	.jluxe-builder-container .jluxe-designed-section > .jluxe-jbb{width:100%;margin:0;padding-inline:0;min-width:0}
	.jluxe-builder-container>*{min-width:0}
	@media(max-width:767.98px){.jluxe-builder-container:not(.jluxe-stack-never){grid-template-columns:repeat(var(--jbc-mobile,1),minmax(0,1fr));width:calc(100% - 24px)}.jluxe-builder-reverse-mobile:not(.jluxe-stack-never)[style*="--jbc-mobile:1"]{display:flex;flex-direction:column-reverse}.jluxe-builder-reverse-mobile:not(.jluxe-stack-never)[style*="--jbc-mobile:1"]>*{width:100%}}
	@media(min-width:768px) and (max-width:1023.98px){.jluxe-stack-tablet{grid-template-columns:repeat(var(--jbc-mobile,1),minmax(0,1fr))}.jluxe-design-hide-tablet{display:none!important}}
	.jluxe-design-width-boxed{max-width:var(--jluxe-container-max,1320px);margin-inline:auto}
	.jluxe-design-width-full>.jluxe-home-section,.jluxe-design-width-full>.jluxe-builder-container{width:100%;max-width:none!important}
	.jluxe-design-width-full>.jluxe-jbb{width:100%;max-width:none!important}
	body .jluxe-section-shadow-none,
	body .jluxe-section-shadow-none > .jluxe-home-section,
	body .jluxe-section-shadow-none .jluxe-home-section,
	body .jluxe-section-shadow-none .jluxe-home-card,
	body .jluxe-section-shadow-none .jluxe-home-card:hover,
	body .jluxe-section-shadow-none .jluxe-home-banner,
	body .jluxe-section-shadow-none .jluxe-home-banner:hover,
	body .jluxe-section-shadow-none .jluxe-home-panel,
	body .jluxe-section-shadow-none .jluxe-home-panel:hover,
	body .jluxe-section-shadow-none .jluxe-home-blog-card,
	body .jluxe-section-shadow-none .jluxe-home-blog-card:hover,
	body .jluxe-section-shadow-none .jluxe-home-trust-card,
	body .jluxe-section-shadow-none .jluxe-home-trust-card:hover{box-shadow:none!important}
	body .jluxe-section-shadow-small{box-shadow:0 1px 2px rgba(15,23,42,.04),0 5px 14px -3px rgba(15,23,42,.09)!important}
	body .jluxe-section-shadow-medium{box-shadow:0 2px 6px rgba(15,23,42,.05),0 14px 32px -7px rgba(15,23,42,.14)!important}
	body .jluxe-section-shadow-large{box-shadow:0 4px 10px rgba(15,23,42,.06),0 24px 56px -12px rgba(15,23,42,.2)!important}
	body .jluxe-section-shadow-wrap.jluxe-section-shadow-small > .jluxe-home-section,
	body .jluxe-section-shadow-wrap.jluxe-section-shadow-medium > .jluxe-home-section,
	body .jluxe-section-shadow-wrap.jluxe-section-shadow-large > .jluxe-home-section{box-shadow:none!important}
	body .jluxe-section-shadow-delegated{box-shadow:none!important}
	@keyframes jvb-enter{from{opacity:0;transform:translate(var(--jvb-x,0),var(--jvb-y,0)) scale(var(--jvb-scale,1))}to{opacity:1;transform:none}}
	html.jvb-anim-ready .jvb-anim-pending{opacity:0}
	.jvb-entering{animation:jvb-enter var(--jvb-duration,600ms) both;animation-delay:var(--jvb-delay,0ms)}
	[data-jvb-animation="fade-up"]{--jvb-y:24px}[data-jvb-animation="fade-down"]{--jvb-y:-24px}[data-jvb-animation="slide-right"]{--jvb-x:24px}[data-jvb-animation="slide-left"]{--jvb-x:-24px}[data-jvb-animation="zoom"]{--jvb-scale:.95}
	@media(prefers-reduced-motion:reduce){.jvb-entering{animation:none!important}}
	.jluxe-designed-section{box-sizing:border-box;}
	.jluxe-designed-section.jluxe-design-width-default:is(.jluxe-design-has-custom-bg,.jluxe-design-custom-radius){width:min(var(--jluxe-container-max,1320px),calc(100% - 32px));margin-inline:auto;}
	.jluxe-designed-section.jluxe-design-width-default:is(.jluxe-design-has-custom-bg,.jluxe-design-custom-radius)>.jluxe-home-section{padding-inline:0;}
	@media(max-width:767.98px){.jluxe-designed-section.jluxe-design-width-default:is(.jluxe-design-has-custom-bg,.jluxe-design-custom-radius){width:min(var(--jluxe-container-max,1320px),calc(100% - 24px));}}
	.jluxe-designed-section.jluxe-design-custom-padding{padding:var(--jvb-padding-desktop-top,0) var(--jvb-padding-desktop-right,0) var(--jvb-padding-desktop-bottom,0) var(--jvb-padding-desktop-left,0)}
	.jluxe-designed-section.jluxe-design-custom-margin{margin-top:var(--jvb-margin-desktop-top,0);margin-right:var(--jvb-margin-desktop-right,auto);margin-bottom:var(--jvb-margin-desktop-bottom,0);margin-left:var(--jvb-margin-desktop-left,auto)}
	@media(min-width:768px) and (max-width:1023.98px){.jluxe-designed-section.jluxe-design-custom-padding{padding:var(--jvb-padding-tablet-top,0) var(--jvb-padding-tablet-right,0) var(--jvb-padding-tablet-bottom,0) var(--jvb-padding-tablet-left,0)}.jluxe-designed-section.jluxe-design-custom-margin{margin-top:var(--jvb-margin-tablet-top,0);margin-right:var(--jvb-margin-tablet-right,auto);margin-bottom:var(--jvb-margin-tablet-bottom,0);margin-left:var(--jvb-margin-tablet-left,auto)}}
	@media(max-width:767.98px){.jluxe-designed-section.jluxe-design-custom-padding{padding:var(--jvb-padding-mobile-top,0) var(--jvb-padding-mobile-right,0) var(--jvb-padding-mobile-bottom,0) var(--jvb-padding-mobile-left,0)}.jluxe-designed-section.jluxe-design-custom-margin{margin-top:var(--jvb-margin-mobile-top,0);margin-right:var(--jvb-margin-mobile-right,auto);margin-bottom:var(--jvb-margin-mobile-bottom,0);margin-left:var(--jvb-margin-mobile-left,auto)}.jluxe-design-hide-mobile{display:none!important}}
	@media(min-width:1024px){.jluxe-design-hide-desktop{display:none!important}}
	:where(.jluxe-home-section) h2:not(.text-white){color:hsl(var(--foreground));}
	.jluxe-home-section .jluxe-home-card,.jluxe-home-section .jluxe-home-panel{transition:transform .24s cubic-bezier(.2,.7,.2,1),box-shadow .24s ease,border-color .24s ease;}
	.jluxe-home-section .jluxe-home-card:hover,.jluxe-home-section .jluxe-home-panel:hover{transform:translateY(-2px);}
	.jluxe-home-section .jluxe-home-media{transition:transform .42s cubic-bezier(.2,.7,.2,1),filter .25s ease;}
	.jluxe-home-section .jluxe-home-card:hover .jluxe-home-media{transform:scale(1.03);}
	.jluxe-home-section .jluxe-home-banner--no-zoom:hover .jluxe-home-media{transform:none;}
	@media(max-width:767.98px){.jluxe-home-scroll-arrow,.jluxe-banner-slider-arrow{box-sizing:border-box;width:40px;height:40px;min-width:40px;min-height:40px;flex:0 0 40px}.jluxe-category-grid-ref-arrow{width:40px;height:40px;min-width:40px;min-height:40px;border-radius:50%}[data-jluxe-bs-dot]{box-sizing:border-box;display:grid;place-items:center;width:24px;height:24px;min-width:24px;min-height:0;padding:0;background:transparent!important}[data-jluxe-bs-dot]::before{content:"";display:block;width:8px;height:8px;border-radius:999px;background:rgba(255,255,255,.6);transition:width .2s ease,background-color .2s ease}[data-jluxe-bs-dot][data-active="true"]::before{width:20px;background:#fff}}
	@media(max-width:639px){.jluxe-home-section{margin-inline:auto;}}
	@media(prefers-reduced-motion:reduce){.jluxe-home-section .jluxe-home-card,.jluxe-home-section .jluxe-home-panel,.jluxe-home-section .jluxe-home-media{transition:none!important;transform:none!important;}}
	/* Custom surfaces belong to the design wrapper, not an inner card or product band. */
	.jluxe-designed-section.jluxe-design-has-custom-bg{background-color:var(--jvb-surface-bg-color,transparent)!important;background-image:var(--jvb-surface-bg-image,none)!important;background-size:var(--jvb-surface-bg-size,cover)!important;background-position:var(--jvb-surface-bg-position,center)!important}
	.jluxe-home-product-band--highlight{background:linear-gradient(hsl(var(--primary)) 0%,hsl(var(--primary-hover)) 45%,hsl(var(--primary-active)) 100%)}
	.jluxe-designed-section.jluxe-design-has-custom-bg .jluxe-home-product-band:not(.jluxe-home-product-band--highlight){border-radius:1rem;padding:1rem}
	.jluxe-designed-section.jluxe-design-has-custom-bg .jluxe-stories{border-radius:1rem;padding:1rem}
	body:not(.jluxe-design-neumorphism) .jluxe-designed-section.jluxe-design-has-custom-bg :is(.jluxe-product-card,.jluxe-home-product-card,.jluxe-home-special-card){background:#fff;border:0;box-shadow:none}
	.jluxe-designed-section.jluxe-design-has-custom-bg .jluxe-brand-campaigns,
	.jluxe-designed-section.jluxe-design-has-custom-bg.jluxe-brand-campaigns{
	  --bvc-background:var(--jvb-surface-bg-color,transparent)!important;
	  --bvc-active-bg:var(--jvb-surface-bg-color,transparent)!important;
	}
	/* Explicit builder typography overrides: heading and body tokens remain separate. */
	.jluxe-designed-section[style*="--jvb-heading-color"] :is(.jluxe-home-section-heading :is(h1,h2,h3,h4,h5,h6,.jluxe-home-section-view-all:not(.jluxe-home-section-view-all--inverse)),.jluxe-cd-info :is(h1,h2,h3,h4,h5,h6),.jluxe-home-cta__copy :is(h1,h2,h3,h4,h5,h6),.jluxe-bvc-heading :is(h1,h2,h3,h4,h5,h6),.jluxe-builder-heading :is(h1,h2,h3,h4,h5,h6),.jluxe-tp-head h2,.jluxe-tp-view-all,.jluxe-category-grid-ref-head :is(h2,span,a),.jluxe-story-title,.jbb-section-title,.jbb-spotlight h2,.jbb-icon-box strong,.jbb-stats strong,.jbb-faq summary,h2:not(.jluxe-product-card *)),
	.jluxe-designed-section[style*="--jvb-text"] :is(.jluxe-home-section-heading :is(h1,h2,h3,h4,h5,h6,.jluxe-home-section-view-all:not(.jluxe-home-section-view-all--inverse)),.jluxe-cd-info :is(h1,h2,h3,h4,h5,h6),.jluxe-home-cta__copy :is(h1,h2,h3,h4,h5,h6),.jluxe-bvc-heading :is(h1,h2,h3,h4,h5,h6),.jluxe-builder-heading :is(h1,h2,h3,h4,h5,h6),.jluxe-tp-head h2,.jluxe-tp-view-all,.jluxe-category-grid-ref-head :is(h2,span,a),.jluxe-story-title,.jbb-section-title,.jbb-spotlight h2,.jbb-icon-box strong,.jbb-stats strong,.jbb-faq summary,h2:not(.jluxe-product-card *)){color:var(--jvb-heading-color,var(--jvb-text))!important;}
	.jluxe-designed-section[style*="--jvb-body-color"] :is(p,label,small,blockquote,.jluxe-product-description,.jluxe-tp-subtitle,.jluxe-home-cta__description,.jbb-caption,.jbb-faq__answer,.text-muted,.text-foreground,.text-text-secondary,.text-text-muted,[class*="text-"]):not(.jluxe-product-card *):not(.jluxe-home-section-view-all):not(.jluxe-home-section-view-all--inverse):not(.jbb-button):not(.jbb-badge):not(.jbb-discount):not(.jbb-stars):not(h1):not(h2):not(h3):not(h4):not(h5):not(h6):not(.jluxe-builder-heading__title):not(.jluxe-builder-heading__subtitle),
	.jluxe-designed-section[style*="--jvb-text"] :is(p,label,small,blockquote,.jluxe-product-description,.jluxe-tp-subtitle,.jluxe-home-cta__description,.jbb-caption,.jbb-faq__answer,.text-muted,.text-foreground,.text-text-secondary,.text-text-muted,[class*="text-"]):not(.jluxe-product-card *):not(.jluxe-home-section-view-all):not(.jluxe-home-section-view-all--inverse):not(.jbb-button):not(.jbb-badge):not(.jbb-discount):not(.jbb-stars):not(h1):not(h2):not(h3):not(h4):not(h5):not(h6):not(.jluxe-builder-heading__title):not(.jluxe-builder-heading__subtitle){color:var(--jvb-body-color,var(--jvb-text))!important;}
	.jluxe-designed-section.jluxe-design-custom-radius .jluxe-home-product-band,
	.jluxe-designed-section.jluxe-design-custom-radius .jluxe-home-special-band,
	.jluxe-designed-section.jluxe-design-custom-radius .jluxe-cd-wrap,
	.jluxe-designed-section.jluxe-design-custom-radius .jluxe-home-cta__panel,
	.jluxe-designed-section.jluxe-design-custom-radius .jluxe-home-brick-grid,
	.jluxe-designed-section.jluxe-design-custom-radius .jluxe-brand-campaigns,
	.jluxe-designed-section.jluxe-design-custom-radius .jluxe-brand-strip,
	.jluxe-designed-section.jluxe-design-custom-radius .jluxe-category-grid-ref,
	.jluxe-designed-section.jluxe-design-custom-radius .jluxe-tabbed-products,
	.jluxe-designed-section.jluxe-design-custom-radius .jbb-promo-card,
	.jluxe-designed-section.jluxe-design-custom-radius .jbb-icon-box,
	.jluxe-designed-section.jluxe-design-custom-radius .jbb-faq,
	.jluxe-designed-section.jluxe-design-custom-radius .jbb-stats,
	.jluxe-designed-section.jluxe-design-custom-radius .jbb-testimonials,
	.jluxe-designed-section.jluxe-design-custom-radius .jbb-lookbook,
	.jluxe-designed-section.jluxe-design-custom-radius .jluxe-category-showcase-v2,
	.jluxe-designed-section.jluxe-design-custom-radius .jluxe-stories,
	.jluxe-designed-section.jluxe-design-custom-radius .jbb-strip,
	.jluxe-designed-section.jluxe-design-custom-radius .jbb-spotlight,
	.jluxe-designed-section.jluxe-design-custom-radius .jluxe-recommended-panels-frame,
	.jluxe-designed-section.jluxe-design-custom-radius .jluxe-recommended-panels-frame .jluxe-home-panel{border-radius:var(--jvb-radius-top-left,0) var(--jvb-radius-top-right,0) var(--jvb-radius-bottom-right,0) var(--jvb-radius-bottom-left,0)!important;}
	</style>
	<?php
	$builder_preview = function_exists( 'jluxe_visual_builder_get_authorized_preview_homepage' ) && null !== jluxe_visual_builder_get_authorized_preview_homepage();
	foreach ( $sections as $index => $section ) {
		if ( ! is_array( $section ) ) {
			continue;
		}
		$schedule_state = jluxe_homepage_section_schedule_state( $section );
		if ( ! $builder_preview && in_array( $schedule_state, array( 'upcoming', 'expired' ), true ) ) { continue; }
		$enabled = ! empty( $section['enabled'] );
		if ( ! $builder_preview && ! $enabled ) {
			continue;
		}
		if ( ! $builder_preview ) {
			jluxe_render_homepage_section_frontend( $section );
			continue;
		}

		$section_type = isset( $section['type'] ) ? sanitize_key( (string) $section['type'] ) : '';
		echo '<div class="jvb-preview-section" data-jvb-preview-index="' . esc_attr( (string) $index ) . '" data-jvb-preview-enabled="' . ( $enabled ? 'true' : 'false' ) . '" data-jvb-preview-type="' . esc_attr( $section_type ) . '"' . ( in_array( $schedule_state, array( 'upcoming', 'expired' ), true ) ? ' data-jvb-schedule="' . esc_attr( $schedule_state ) . '"' : '' ) . ' style="' . ( in_array( $schedule_state, array( 'upcoming', 'expired' ), true ) ? 'display:block;position:relative' : 'display:contents' ) . '">';
		if ( ! $enabled ) {
			echo '<div class="jvb-node-preview" data-jvb-node="' . esc_attr( (string) ( $section['id'] ?? '' ) ) . '" data-jvb-type="' . esc_attr( $section_type ) . '">';
			jluxe_visual_builder_render_preview_placeholder( $section, 'disabled' );
			echo '</div>';
		} else {
			ob_start();
			jluxe_render_homepage_section_frontend( $section );
			$section_html = (string) ob_get_clean();
			$visible_html = preg_replace( '#<(style|script)\b[^>]*>.*?</\1\s*>#is', '', $section_html );
			$visible_html = preg_replace( '/<!--.*?-->/s', '', (string) $visible_html );
			if ( '' === trim( (string) $visible_html ) ) {
				jluxe_visual_builder_render_preview_placeholder( $section, 'empty' );
			} else {
				echo $section_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- rendered by the native section renderer above.
			}
		}
		if ( in_array( $schedule_state, array( 'upcoming', 'expired' ), true ) ) { echo '<span class="jvb-schedule-badge">زمان‌بندی‌شده: ' . ( 'upcoming' === $schedule_state ? 'در انتظار شروع' : 'منقضی' ) . '</span>'; }
		echo '</div>';
	}
	if ( ! $builder_preview && function_exists( 'jluxe_render_recent_products_panel' ) ) {
		jluxe_render_recent_products_panel( 'home' );
	}
}

/**
 * Load homepage behaviour only when an enabled section actually needs it.
 * Static/default homepages should not pay for the carousel/story scripts.
 */
function jluxe_enqueue_homepage_assets(): void {
	$landing_page = function_exists( 'jluxe_is_visual_builder_landing_page' ) && jluxe_is_visual_builder_landing_page();
	$preview_request = ( function_exists( 'jluxe_visual_builder_preview_request_is_authorized' ) && jluxe_visual_builder_preview_request_is_authorized() ) || $landing_page;
	if ( ! is_front_page() && ! $preview_request ) {
		return;
	}

	if ( $landing_page ) {
		$landing_id = (int) get_queried_object_id();
		$sections = jluxe_visual_builder_get_authorized_preview_homepage();
		if ( ! is_array( $sections ) ) { $sections = jluxe_visual_builder_get_landing_page_homepage( $landing_id, false ); }
		$sections = $sections['sections'] ?? array();
	} else { $sections = jluxe_get_theme_settings()['homepage']['sections'] ?? array(); }
	if ( ! is_array( $sections ) ) {
		return;
	}

	$sections = jluxe_builder_flatten( $sections );
	$needs_homepage_script = false;
	$needs_hero_slider     = false;
	$needs_cta_styles      = false;
	$needs_builder_blocks  = false;
	$builder_block_types   = array( 'promo_card', 'icon_box', 'divider', 'faq_accordion', 'video_embed', 'stats_counter', 'testimonials', 'promo_strip', 'product_spotlight', 'shoppable_image' );
	foreach ( $sections as $section ) {
		if ( ! is_array( $section ) || empty( $section['enabled'] ) ) {
			continue;
		}

		$type = $section['type'] ?? '';
		if ( in_array( $type, $builder_block_types, true ) ) { $needs_builder_blocks = true; }
		if ( 'cta' === $type ) {
			$needs_cta_styles = true;
		}
		if ( 'hero' === $type ) {
			$slides = array_filter(
				(array) ( $section['items'] ?? array() ),
				static fn( $item ): bool => is_array( $item ) && ! empty( $item['image_id'] )
			);
			$needs_hero_slider = $needs_hero_slider || count( $slides ) > 1;
		}

		if ( $needs_homepage_script ) {
			continue;
		}

		switch ( $type ) {
			case 'stories':
				$needs_homepage_script = (bool) array_filter(
					(array) ( $section['items'] ?? array() ),
					static fn( $item ): bool => is_array( $item ) && ! empty( $item['thumb_id'] ) && ! empty( $item['media_id'] )
				);
				break;

			case 'banner_slider':
				$slides = array_filter(
					(array) ( $section['items'] ?? array() ),
					static fn( $item ): bool => is_array( $item ) && ! empty( $item['image_id'] )
				);
				$needs_homepage_script = count( $slides ) > 1;
				break;

			case 'product_grid':
				$needs_homepage_script = 'carousel' === ( $section['layout'] ?? 'grid' );
				break;

			case 'tabbed_products':
				$needs_homepage_script = ! empty( $section['tabs'] );
				break;

			case 'countdown_deal':
				$needs_homepage_script = ! empty( $section['end_at'] );
				break;

			case 'special_products':
				$needs_homepage_script = true;
				break;

			case 'brand_video_campaigns':
				$needs_homepage_script = ! empty( $section['campaigns'] );
				break;

			case 'category_grid':
			case 'category_showcase':
				$needs_homepage_script = ! empty( $section['items'] );
				break;

			case 'recommended_panels':
				$needs_homepage_script = ! empty( $section['panels'] );
				break;

			case 'html':
				// Custom markup may use the carousel/story data attributes.
				$needs_homepage_script = ! empty( $section['content'] );
				break;
		}
	}

	if ( $needs_homepage_script ) {
		$path = JLUXE_THEME_DIR . '/assets/js/homepage.js';
		wp_enqueue_script(
			'jluxe-homepage',
			JLUXE_THEME_URI . '/assets/js/homepage.js',
			array(),
			file_exists( $path ) ? (string) filemtime( $path ) : null,
			array( 'in_footer' => true, 'strategy' => 'defer' )
		);
	}

	if ( $needs_hero_slider ) {
		// R89 — standalone hero driver; omit it for a single static slide.
		$hero_path = JLUXE_THEME_DIR . '/assets/js/hero-slider.js';
		wp_enqueue_script(
			'jluxe-hero-slider',
			JLUXE_THEME_URI . '/assets/js/hero-slider.js',
			array(),
			file_exists( $hero_path ) ? (string) filemtime( $hero_path ) : null,
			array( 'in_footer' => true, 'strategy' => 'defer' )
		);
	}

	if ( $needs_builder_blocks ) {
		$blocks_css = JLUXE_THEME_DIR . '/assets/css/homepage-builder-blocks.css';
		$blocks_js = JLUXE_THEME_DIR . '/assets/js/homepage-builder-blocks.js';
		wp_enqueue_style( 'jluxe-homepage-builder-blocks', JLUXE_THEME_URI . '/assets/css/homepage-builder-blocks.css', array(), file_exists( $blocks_css ) ? (string) filemtime( $blocks_css ) : '1.0.0' );
		wp_enqueue_script( 'jluxe-homepage-builder-blocks', JLUXE_THEME_URI . '/assets/js/homepage-builder-blocks.js', array(), file_exists( $blocks_js ) ? (string) filemtime( $blocks_js ) : '1.0.0', array( 'in_footer' => true, 'strategy' => 'defer' ) );
	}

	if ( $needs_cta_styles ) {
		$cta_style_path = JLUXE_THEME_DIR . '/assets/css/homepage-cta.css';
		wp_enqueue_style(
			'jluxe-homepage-cta',
			JLUXE_THEME_URI . '/assets/css/homepage-cta.css',
			array(),
			file_exists( $cta_style_path ) ? (string) filemtime( $cta_style_path ) : '1.0.0'
		);
	}
}

function jluxe_render_homepage_section_frontend( array $section ): void {
 $preview = function_exists( 'jluxe_visual_builder_get_authorized_preview_homepage' ) && null !== jluxe_visual_builder_get_authorized_preview_homepage();
 if ( ! $preview ) { jluxe_render_homepage_section_styled( $section ); return; }
 ob_start(); jluxe_render_homepage_section_styled( $section ); $html = (string) ob_get_clean();
 // Inspect content before adding the editor wrapper: an empty wrapper must not
 // make an unconfigured widget appear to have rendered real content.
 $visible = preg_replace( '#<(style|script)\b[^>]*>.*?</\1\s*>#is', '', $html );
 $visible = preg_replace( '/<!--.*?-->/s', '', (string) $visible );
 echo '<div class="jvb-node-preview" data-jvb-node="' . esc_attr( $section['id'] ?? '' ) . '" data-jvb-type="' . esc_attr( sanitize_key( (string) ( $section['type'] ?? '' ) ) ) . '">';
 if ( '' === trim( (string) $visible ) ) { jluxe_visual_builder_render_preview_placeholder( $section, 'empty' ); }
 else { echo $html; } // Native renderer HTML, never imported HTML here.
 echo '</div>';
}

/** Add an independent shadow class to a section root without changing its box model. */
function jluxe_apply_homepage_section_shadow_class( string $html, string $shadow ): string {
	if ( ! in_array( $shadow, array( 'none', 'small', 'medium', 'large' ), true ) ) {
		return $html;
	}
	$shadow_class = 'jluxe-section-shadow-' . $shadow;
	$updated      = preg_replace_callback(
		'~<section\\b[^>]*>~i',
		static function ( array $match ) use ( $shadow_class ): string {
			$tag = $match[0];
			if ( preg_match( "~\\bclass\\s*=\\s*(['\"])(.*?)\\1~is", $tag, $class_match, PREG_OFFSET_CAPTURE ) ) {
				$class_value = trim( $class_match[2][0] );
				$class_list  = preg_split( '/\\s+/', $class_value, -1, PREG_SPLIT_NO_EMPTY );
				if ( ! in_array( $shadow_class, $class_list, true ) ) {
					$class_value = trim( $class_value . ' ' . $shadow_class );
				}
				$quote       = $class_match[1][0];
				$replacement = 'class=' . $quote . esc_attr( $class_value ) . $quote;
				return substr_replace( $tag, $replacement, $class_match[0][1], strlen( $class_match[0][0] ) );
			}
			return substr( $tag, 0, -1 ) . ' class="' . esc_attr( $shadow_class ) . '">';
		},
		$html,
		1
	);
	if ( null !== $updated && $updated !== $html ) {
		return $updated;
	}
	if ( preg_match( '~<section\\b[^>]*>~i', $html ) ) {
		return $html;
	}
	return '<div class="jluxe-section-shadow-wrap ' . esc_attr( $shadow_class ) . '">' . $html . '</div>';
}

function jluxe_homepage_visual_color_with_opacity( string $color, int $opacity ): string {
	$opacity = max( 0, min( 90, $opacity ) ) / 100;
	if ( preg_match( '/^#([a-f0-9]{6})$/iD', $color, $match ) ) {
		return sprintf( 'rgba(%d,%d,%d,%.2f)', hexdec( substr( $match[1], 0, 2 ) ), hexdec( substr( $match[1], 2, 2 ) ), hexdec( substr( $match[1], 4, 2 ) ), $opacity );
	}
	if ( preg_match( '/^rgba\((\d+),(\d+),(\d+),([0-9.]+)\)$/iD', $color, $match ) ) {
		return sprintf( 'rgba(%d,%d,%d,%.2f)', (int) $match[1], (int) $match[2], (int) $match[3], min( 1, (float) $match[4] ) * $opacity );
	}
	return sprintf( 'rgba(0,0,0,%.2f)', $opacity );
}

function jluxe_render_homepage_section_styled( array $section ): void {
	static $printed_native_reset_styles = false;
	$safe = jluxe_sanitize_homepage_section_design( $section );
	$d = $safe['design'];
	$shadow_options = array( 'default', 'none', 'small', 'medium', 'large' );
	$section_shadow = is_string( $section['section_shadow'] ?? null ) && in_array( $section['section_shadow'], $shadow_options, true ) ? $section['section_shadow'] : 'default';
	if ( ! array_key_exists( 'section_shadow', $section ) && ! empty( $section['design_enabled'] ) && in_array( $d['shadow'], array( 'none', 'small', 'medium', 'large' ), true ) && 'none' !== $d['shadow'] ) { $section_shadow = $d['shadow']; }
	ob_start();
	jluxe_render_homepage_section_content( $section );
	$content = (string) ob_get_clean();
	if ( 'default' !== $section_shadow ) { $content = jluxe_apply_homepage_section_shadow_class( $content, $section_shadow ); }
	$visible_content = preg_replace( '#<(style|script)\b[^>]*>.*?</\1\s*>#is', '', $content );
	$visible_content = preg_replace( '/<!--.*?-->/s', '', (string) $visible_content );
	if ( '' === trim( (string) $visible_content ) ) { return; }
	if ( ! $printed_native_reset_styles ) {
		$printed_native_reset_styles = true;
		echo '<style id="jluxe-homepage-native-section-resets">.jluxe-designed-section.jluxe-design-no-border,.jluxe-designed-section.jluxe-design-no-border>:is(.jluxe-home-section,.jluxe-jbb,section),.jluxe-designed-section.jluxe-design-no-border :is(.jluxe-category-grid-ref,.jluxe-brand-strip,.jluxe-home-product-band,.jluxe-home-special-band,.jluxe-home-panel){border:0!important;box-shadow:none!important}.jluxe-designed-section.jluxe-design-no-bg:not(.jluxe-design-has-custom-bg),.jluxe-designed-section.jluxe-design-no-bg>:is(.jluxe-home-section,.jluxe-jbb,section),.jluxe-designed-section.jluxe-design-no-bg :is(.jluxe-home-product-band,.jluxe-home-special-band,.jluxe-cd-wrap,.jluxe-home-cta__panel,.jluxe-brand-campaigns,.jluxe-brand-strip,.jluxe-category-grid-ref,.jluxe-category-showcase-v2,.jluxe-recommended-panels-frame,.jluxe-recommended-panels-frame .jluxe-home-panel,.jluxe-stories){background:transparent!important;background-image:none!important}</style>';
	}
	if ( empty( $safe['design_enabled'] ) ) {
		if ( 'transparent' === $d['surface_tone'] ) { echo $content; return; }
		$delegated_shadow_class = 'default' !== $section_shadow ? ' jluxe-section-shadow-delegated' : '';
		echo '<div class="jluxe-designed-section jluxe-home-tone-wrapper' . $delegated_shadow_class . '" data-surface-tone="' . esc_attr( $d['surface_tone'] ) . '">';
		echo $content;
		echo '</div>';
		return;
	}
	if ( in_array( $d['surface_tone'], array( 'card', 'tinted' ), true ) ) {
		if ( 0 === array_sum( $d['padding_desktop'] ) && empty( $d['spacing_override'] ) ) { $d['padding_desktop'] = array_fill_keys( array( 'top', 'right', 'bottom', 'left' ), 24 ); }
		if ( 0 === array_sum( $d['padding_mobile'] ) && empty( $d['spacing_override'] ) ) { $d['padding_mobile'] = array_fill_keys( array( 'top', 'right', 'bottom', 'left' ), 16 ); }
		if ( 0 === array_sum( $d['radius_sides'] ) ) { $d['radius_sides'] = array_fill_keys( array( 'top_left', 'top_right', 'bottom_right', 'bottom_left' ), 22 ); }
	}
	$surface_bg_section_types = array( 'product_grid', 'special_products', 'countdown_deal', 'cta', 'brick_products', 'brand_video_campaigns', 'brand_marquee', 'category_grid', 'category_showcase', 'tabbed_products', 'stories', 'promo_strip', 'product_spotlight', 'recommended_panels' );
	$surface_bg_type = isset( $section['type'] ) ? sanitize_key( (string) $section['type'] ) : '';
	$surface_bg_color = '';
	$surface_bg_image = '';
	$surface_bg_size = $d['background_size'];
	$surface_bg_position = $d['background_position'];
	if ( 'solid' === $d['background_type'] ) { $surface_bg_color = $d['background']; }
	if ( 'gradient' === $d['background_type'] && '' !== $d['gradient_start'] && '' !== $d['gradient_end'] ) { $surface_bg_image = 'linear-gradient(' . $d['gradient_angle'] . 'deg,' . $d['gradient_start'] . ',' . $d['gradient_end'] . ')'; }
	$image_url = $d['background_image_id'] && function_exists( 'wp_get_attachment_image_url' ) ? wp_get_attachment_image_url( $d['background_image_id'], 'full' ) : '';
	$image_url = is_string( $image_url ) && '' !== $image_url ? $image_url : $d['background_image'];
	if ( 'image' === $d['background_type'] && '' !== $image_url ) {
		$background_layers = array();
		if ( $d['overlay_opacity'] > 0 ) { $overlay = jluxe_homepage_visual_color_with_opacity( $d['overlay_color'], $d['overlay_opacity'] ); $background_layers[] = 'linear-gradient(' . $overlay . ',' . $overlay . ')'; }
		$background_layers[] = 'url(' . wp_json_encode( $image_url, JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_TAG | JSON_HEX_AMP ) . ')';
		$surface_bg_image = implode( ',', $background_layers );
	}
	$has_custom_surface_bg = in_array( $surface_bg_type, $surface_bg_section_types, true ) && ( '' !== $surface_bg_color || '' !== $surface_bg_image );
	$has_custom_radius = 0 !== array_sum( $d['radius_sides'] );
	$has_custom_padding = ! empty( $d['spacing_override'] ) || 0 !== array_sum( $d['padding_desktop'] ) || 0 !== array_sum( $d['padding_tablet'] ) || 0 !== array_sum( $d['padding_mobile'] );
	$has_custom_margin = ! empty( $d['spacing_override'] ) || 0 !== array_sum( $d['margin_desktop'] ) || 0 !== array_sum( $d['margin_tablet'] ) || 0 !== array_sum( $d['margin_mobile'] );
	$has_custom_background = '' !== $d['background'] || '' !== $d['background_image'] || $d['background_image_id'] > 0 || ( 'gradient' === $d['background_type'] && ( '' !== $d['gradient_start'] || '' !== $d['gradient_end'] ) );
	$collapse_inner_spacing = 'transparent' !== $d['surface_tone'] || $has_custom_padding || $has_custom_margin || $has_custom_background || ! empty( $d['spacing_override'] );
	$classes = 'jluxe-designed-section';
	if ( $collapse_inner_spacing ) { $classes .= ' jluxe-design-collapse-inner-spacing'; }
	if ( $has_custom_padding ) { $classes .= ' jluxe-design-custom-padding'; }
	if ( $has_custom_radius ) { $classes .= ' jluxe-design-custom-radius'; }
	if ( $has_custom_surface_bg ) { $classes .= ' jluxe-design-has-custom-bg'; }
	if ( $has_custom_margin ) { $classes .= ' jluxe-design-custom-margin'; }
	if ( ! empty( $d['remove_native_border'] ) ) { $classes .= ' jluxe-design-no-border'; }
	if ( ! empty( $d['remove_native_bg'] ) ) { $classes .= ' jluxe-design-no-bg'; }
	if ( 'default' !== $section_shadow ) { $classes .= ' jluxe-section-shadow-delegated'; }
	$classes .= ( $d['hide_mobile'] ? ' jluxe-design-hide-mobile' : '' ) . ( $d['hide_desktop'] ? ' jluxe-design-hide-desktop' : '' );
	$classes .= ' jluxe-design-width-' . $d['width'] . ( $d['hide_tablet'] ? ' jluxe-design-hide-tablet' : '' ) . ( '' !== $d['class_name'] ? ' ' . $d['class_name'] : '' );
	$style = '--jvb-pad:' . $d['padding'] . 'px;--jvb-mobile-pad:' . $d['mobile_padding'] . 'px;';
	foreach ( array( 'desktop', 'tablet', 'mobile' ) as $device ) {
		foreach ( array( 'top', 'right', 'bottom', 'left' ) as $side ) {
			$style .= '--jvb-padding-' . $device . '-' . $side . ':' . $d[ 'padding_' . $device ][ $side ] . 'px;';
			$margin_value = $d[ 'margin_' . $device ][ $side ];
			$style .= '--jvb-margin-' . $device . '-' . $side . ':' . ( in_array( $side, array( 'right', 'left' ), true ) && 0 === $margin_value ? 'auto' : $margin_value . 'px' ) . ';';
		}
	}
	foreach ( $d['radius_sides'] as $corner => $value ) { $style .= '--jvb-radius-' . str_replace( '_', '-', $corner ) . ':' . $value . 'px;'; }
	$style .= '--jvb-duration:' . $d['animation_duration'] . 'ms;--jvb-delay:' . $d['animation_delay'] . 'ms;';
	if ( 'start' !== $d['align'] ) { $style .= 'text-align:' . $d['align'] . ';'; }
	if ( $d['font_size'] > 0 ) { $style .= '--jvb-font-size:' . $d['font_size'] . 'px;'; }
	if ( $d['font_size_mobile'] > 0 ) { $style .= '--jvb-font-size-mobile:' . $d['font_size_mobile'] . 'px;'; }
	if ( $d['font_weight'] > 0 ) { $style .= '--jvb-font-weight:' . $d['font_weight'] . ';'; }
	if ( $d['line_height'] > 0 ) { $style .= '--jvb-line-height:' . $d['line_height'] . ';'; }
	foreach ( array( 'text_color' => '--jvb-text', 'heading_color' => '--jvb-heading-color', 'body_color' => '--jvb-body-color' ) as $key => $variable ) { if ( '' !== $d[ $key ] ) { $style .= $variable . ':' . $d[ $key ] . ';'; } }
	if ( $has_custom_surface_bg ) {
		if ( '' !== $surface_bg_color ) { $style .= '--jvb-surface-bg-color:' . $surface_bg_color . ';'; }
		if ( '' !== $surface_bg_image ) { $style .= '--jvb-surface-bg-image:' . $surface_bg_image . ';--jvb-surface-bg-size:' . $surface_bg_size . ';--jvb-surface-bg-position:' . $surface_bg_position . ';'; }
	} else {
		if ( 'image' !== $d['background_type'] && '' !== $d['background'] ) { $style .= 'background-color:' . $d['background'] . ';'; if ( 'solid' === $d['background_type'] ) { $style .= 'background-image:none;'; } }
		if ( 'gradient' === $d['background_type'] && '' !== $surface_bg_image ) { $style .= 'background-image:' . $surface_bg_image . ';'; }
		if ( 'image' === $d['background_type'] && '' !== $surface_bg_image ) { $style .= 'background-image:' . $surface_bg_image . ';background-size:' . $d['background_size'] . ';background-position:' . $d['background_position'] . ';'; }
	}
	if ( 'none' !== $d['border_style'] && $d['border_width'] > 0 && '' !== $d['border_color'] ) { $style .= 'border:' . $d['border_width'] . 'px ' . $d['border_style'] . ' ' . $d['border_color'] . ';'; }
	if ( 'default' !== $d['width'] ) { $style .= 'max-width:' . ( 'full' === $d['width'] ? 'none' : '1320px' ) . ';'; }
	if ( '' !== $d['shape_divider_color'] ) { $style .= '--jvb-shape-color:' . $d['shape_divider_color'] . ';'; }
	if ( 'none' !== $d['shape_divider_top'] || 'none' !== $d['shape_divider_bottom'] ) { $style .= '--jvb-shape-height:' . max( 20, min( 120, absint( $d['shape_divider_height'] ) ) ) . 'px;'; }
	$style .= '--jvb-heading-gradient:' . ( $d['heading_gradient'] ? '1' : '0' ) . ';--jvb-button-shine:' . ( $d['button_shine'] ? '1' : '0' ) . ';--jvb-pulse-badge:' . ( $d['pulse_badge'] ? '1' : '0' ) . ';';
	echo '<div data-surface-tone="' . esc_attr( $d['surface_tone'] ) . '" data-jvb-animation="' . esc_attr( $d['animation'] ) . '" data-jvb-repeat="' . ( $d['animation_repeat'] ? '1' : '0' ) . '" data-heading-gradient="' . ( $d['heading_gradient'] ? '1' : '0' ) . '" data-heading-gradient-preset="' . esc_attr( $d['heading_gradient_preset'] ) . '" data-hover-effect="' . esc_attr( $d['hover_effect'] ) . '" data-button-shine="' . ( $d['button_shine'] ? '1' : '0' ) . '" data-pulse-badge="' . ( $d['pulse_badge'] ? '1' : '0' ) . '" data-shape-top="' . esc_attr( $d['shape_divider_top'] ) . '" data-shape-bottom="' . esc_attr( $d['shape_divider_bottom'] ) . '"' . ( $d['anchor'] ? ' id="' . esc_attr( $d['anchor'] ) . '"' : '' ) . ' class="' . esc_attr( $classes ) . '" style="' . esc_attr( $style ) . '">';
	$shapes = array( 'wave' => 'M0 0H1000V18C780 90 620 0 420 56 240 108 120 42 0 78Z', 'curve' => 'M0 0H1000V52C720 120 280 120 0 52Z', 'angle' => 'M0 0H1000V72L0 0Z' );
	if ( isset( $shapes[ $d['shape_divider_top'] ] ) ) { echo '<svg class="jvb-shape-divider jvb-shape-divider--top" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true"><path d="' . esc_attr( $shapes[ $d['shape_divider_top'] ] ) . '"/></svg>'; }
	echo $content;
	if ( isset( $shapes[ $d['shape_divider_bottom'] ] ) ) { echo '<svg class="jvb-shape-divider jvb-shape-divider--bottom" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true"><path d="' . esc_attr( $shapes[ $d['shape_divider_bottom'] ] ) . '"/></svg>'; }
	echo '</div>';
}

function jluxe_render_homepage_section_content( array $section ): void {
	$builder_preview = function_exists( 'jluxe_visual_builder_get_authorized_preview_homepage' ) && null !== jluxe_visual_builder_get_authorized_preview_homepage();
	switch ( $section['type'] ?? '' ) {
		case 'container':
			$d = jluxe_builder_container_options( $section );
			$tracks = implode( ' ', array_map( static function ( $ratio ) { return 'minmax(0,' . (float) $ratio . 'fr)'; }, explode( ',', $d['column_ratios'] ) ) );
			$min_height = max( 0, min( 1600, absint( $section['min_height'] ?? 0 ) ) );
			$horizontal = in_array( $section['horizontal_align'] ?? 'stretch', array( 'start', 'center', 'end', 'stretch' ), true ) ? ( $section['horizontal_align'] ?? 'stretch' ) : 'stretch';
			printf( '<section class="jluxe-builder-container%s jluxe-stack-%s" style="--jbc-cols:%d;--jbc-tracks:%s;--jbc-align:%s;--jbc-horizontal:%s;--jbc-min-height:%dpx;--jbc-mobile:%d;--jbc-gap:%dpx;max-width:%dpx">', $d['reverse_mobile'] ? ' jluxe-builder-reverse-mobile' : '', esc_attr( $d['stack_on'] ), $d['columns'], esc_attr( $tracks ), esc_attr( $d['vertical_align'] ), esc_attr( $horizontal ), $min_height, $d['mobile_columns'], $d['gap'], $d['max_width'] );
			foreach ( (array) ( $section['children'] ?? array() ) as $child ) {
				if ( ! is_array( $child ) ) {
					continue;
				}
				$child_schedule = jluxe_homepage_section_schedule_state( $child );
				if ( ! $builder_preview && in_array( $child_schedule, array( 'upcoming', 'expired' ), true ) ) { continue; }
				if ( ! empty( $child['enabled'] ) ) {
					if ( $builder_preview && in_array( $child_schedule, array( 'upcoming', 'expired' ), true ) ) { echo '<div data-jvb-schedule="' . esc_attr( $child_schedule ) . '" style="position:relative">'; } jluxe_render_homepage_section_frontend( $child ); if ( $builder_preview && in_array( $child_schedule, array( 'upcoming', 'expired' ), true ) ) { echo '<span class="jvb-schedule-badge">زمان‌بندی‌شده: ' . ( 'upcoming' === $child_schedule ? 'در انتظار شروع' : 'منقضی' ) . '</span></div>'; }
				} elseif ( $builder_preview ) {
					$child_type = isset( $child['type'] ) ? sanitize_key( (string) $child['type'] ) : '';
					if ( in_array( $child_schedule, array( 'upcoming', 'expired' ), true ) ) { echo '<div data-jvb-schedule="' . esc_attr( $child_schedule ) . '" style="position:relative">'; } echo '<div class="jvb-node-preview" data-jvb-node="' . esc_attr( (string) ( $child['id'] ?? '' ) ) . '" data-jvb-type="' . esc_attr( $child_type ) . '">';
					jluxe_visual_builder_render_preview_placeholder( $child, 'disabled' );
					echo '</div>'; if ( in_array( $child_schedule, array( 'upcoming', 'expired' ), true ) ) { echo '<span class="jvb-schedule-badge">زمان‌بندی‌شده: ' . ( 'upcoming' === $child_schedule ? 'در انتظار شروع' : 'منقضی' ) . '</span></div>'; }
				}
			}
			echo '</section>';
			break;
		case 'hero':
			jluxe_render_homepage_hero( $section );
			break;

		case 'stories':
			jluxe_render_homepage_stories( $section );
			break;

		case 'product_grid':
			jluxe_render_homepage_product_grid( $section );
			break;

		case 'tabbed_products':
			jluxe_render_homepage_tabbed_products( $section );
			break;

		case 'countdown_deal':
			jluxe_render_homepage_countdown_deal( $section );
			break;

		case 'category_grid':
			jluxe_render_homepage_category_grid( $section );
			break;

		case 'category_showcase':
			jluxe_render_homepage_category_showcase( $section );
			break;

		case 'banner':
		case 'banner_two':
		case 'banner_three':
			jluxe_render_homepage_banners( $section );
			break;

		case 'banner_slider':
			jluxe_render_homepage_banner_slider( $section );
			break;

		case 'brick_products':
			jluxe_render_homepage_brick_products( $section );
			break;

		case 'special_products':
			jluxe_render_homepage_special_products( $section );
			break;

		case 'banner_collage':
			jluxe_render_homepage_banner_collage( $section );
			break;

		case 'recommended_panels':
			jluxe_render_homepage_recommended_panels( $section );
			break;

		case 'brand_marquee':
			jluxe_render_homepage_brand_marquee( $section );
			break;

		case 'brand_video_campaigns':
			jluxe_render_homepage_brand_video_campaigns( $section );
			break;

		case 'trust':
			jluxe_render_homepage_trust( $section );
			break;

		case 'blog':
			jluxe_render_homepage_blog( $section );
			break;

		case 'promo_card':
		case 'icon_box':
		case 'divider':
		case 'faq_accordion':
		case 'video_embed':
		case 'stats_counter':
		case 'testimonials':
		case 'promo_strip':
		case 'product_spotlight':
		case 'shoppable_image':
			jluxe_render_homepage_builder_block( $section );
			break;

		case 'cta':
			jluxe_render_homepage_cta( $section );
			break;

		case 'text':
			$text_title = is_scalar( $section['title'] ?? null ) ? sanitize_text_field( (string) $section['title'] ) : '';
			$text_content = is_scalar( $section['content'] ?? null ) ? wp_kses_post( (string) $section['content'] ) : '';
			if ( '' === $text_title && '' === trim( wp_strip_all_tags( $text_content ) ) ) { return; }
			$text_size = is_numeric( $section['font_size'] ?? null ) && (int) $section['font_size'] > 0 ? max( 14, min( 64, (int) $section['font_size'] ) ) : 0;
			$text_color = jluxe_sanitize_visual_builder_color( (string) ( $section['text_color'] ?? '' ) );
			$max_width = in_array( (string) ( $section['max_width'] ?? '680' ), array( 'full', '560', '600', '640', '680', '720', '800', '960' ), true ) ? (string) $section['max_width'] : '680';
			$text_align = in_array( $section['text_align'] ?? 'start', array( 'start', 'center', 'end' ), true ) ? ( $section['text_align'] ?? 'start' ) : 'start';
			$text_style = '--jvb-text-max-width:' . ( 'full' === $max_width ? '100%' : $max_width . 'px' ) . ';text-align:' . ( 'end' === $text_align ? 'left' : ( 'center' === $text_align ? 'center' : 'right' ) ) . ';';
			if ( $text_size ) { $text_style .= '--jvb-text-font-size:' . $text_size . 'px;'; }
			if ( $text_color ) { $text_style .= '--jvb-body-color:' . $text_color . ';'; }
			echo '<section class="jluxe-home-section jluxe-builder-text" style="' . esc_attr( $text_style ) . '">';
			if ( '' !== $text_title ) { echo '<h2 class="jluxe-builder-text__title">' . esc_html( $text_title ) . '</h2>'; }
			echo '<div class="jluxe-product-description jluxe-builder-text__content">' . $text_content . '</div>';
			echo '</section>';
			break;

		case 'html':
			// فقط manage_options می‌تونه این رو بنویسه (theme-settings-sanitize.php) —
			// دقیقاً هم‌سطح اعتماد Custom CSS/JS خودِ پنل.
			if ( ! empty( $section['content'] ) ) {
				echo '<section class="jluxe-custom-html">' . $section['content'] . '</section>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}
			break;

		case 'heading':
			$tag = in_array( $section['tag'] ?? 'h2', array( 'h2', 'h3', 'h4', 'p' ), true ) ? ( $section['tag'] ?? 'h2' ) : 'h2';
			$title = is_scalar( $section['title'] ?? null ) ? sanitize_text_field( (string) $section['title'] ) : '';
			$eyebrow = is_scalar( $section['eyebrow'] ?? null ) ? sanitize_text_field( (string) $section['eyebrow'] ) : '';
			$subtitle = is_scalar( $section['subtitle'] ?? null ) ? sanitize_text_field( (string) $section['subtitle'] ) : '';
			if ( '' === $title && '' === $eyebrow && '' === $subtitle ) { break; }
			$heading_size = is_numeric( $section['font_size'] ?? null ) && (int) $section['font_size'] > 0 ? max( 14, min( 64, (int) $section['font_size'] ) ) : 0;
			$heading_mobile_size = is_numeric( $section['font_size_mobile'] ?? null ) && (int) $section['font_size_mobile'] > 0 ? max( 14, min( 64, (int) $section['font_size_mobile'] ) ) : 0;
			$heading_weight = in_array( (int) ( $section['font_weight'] ?? 0 ), array( 0, 400, 500, 600, 700, 800, 900 ), true ) ? (int) ( $section['font_weight'] ?? 0 ) : 0;
			$heading_color = jluxe_sanitize_visual_builder_color( (string) ( $section['title_color'] ?? '' ) );
			$subtitle_color = jluxe_sanitize_visual_builder_color( (string) ( $section['subtitle_color'] ?? '' ) );
			$heading_align = in_array( $section['text_align'] ?? 'start', array( 'start', 'center', 'end' ), true ) ? ( $section['text_align'] ?? 'start' ) : 'start';
			$decoration = in_array( $section['decoration'] ?? 'none', array( 'none', 'accent-bar', 'underline' ), true ) ? ( $section['decoration'] ?? 'none' ) : 'none';
			$heading_style = '--jvb-heading-align:' . ( 'end' === $heading_align ? 'left' : ( 'center' === $heading_align ? 'center' : 'right' ) ) . ';';
			if ( $heading_size ) { $heading_style .= '--jvb-heading-size:' . $heading_size . 'px;'; }
			if ( $heading_mobile_size ) { $heading_style .= '--jvb-heading-size-mobile:' . $heading_mobile_size . 'px;'; }
			if ( $heading_weight ) { $heading_style .= '--jvb-heading-weight:' . $heading_weight . ';'; }
			if ( $heading_color ) { $heading_style .= '--jvb-heading-color:' . $heading_color . ';'; }
			if ( $subtitle_color ) { $heading_style .= '--jvb-subtitle-color:' . $subtitle_color . ';'; }
			printf( '<section class="jluxe-home-section jluxe-builder-heading jluxe-builder-heading--%s jluxe-builder-heading--align-%s" style="%s">', esc_attr( $decoration ), esc_attr( $heading_align ), esc_attr( $heading_style ) );
			if ( '' !== $eyebrow ) { echo '<span class="jluxe-builder-heading__eyebrow">' . esc_html( $eyebrow ) . '</span>'; }
			if ( '' !== $title ) { echo '<' . esc_attr( $tag ) . ' class="jluxe-builder-heading__title">' . esc_html( $title ) . '</' . esc_attr( $tag ) . '>'; }
			if ( '' !== $subtitle ) { echo '<p class="jluxe-builder-heading__subtitle">' . esc_html( $subtitle ) . '</p>'; }
			echo '</section>';
			break;
		case 'image':
			$image_id = absint( $section['image_id'] ?? 0 );
			if ( ! $image_id ) { break; }
			$size = 'jluxe-uncropped-1280';
			$sizes = 'calc(100vw - 24px)';
			$image = jluxe_get_responsive_attachment_image( $image_id, $size, $sizes );
			if ( empty( $image['src'] ) ) { break; }
			$mobile_id = absint( $section['mobile_image_id'] ?? 0 );
			$mobile = $mobile_id && $mobile_id !== $image_id ? jluxe_get_responsive_attachment_image( $mobile_id, 'jluxe-uncropped-960', $sizes ) : array();
			$image = jluxe_homepage_prepare_banner_image( $image, $image_id );
			$has_mobile = ! empty( $mobile['src'] );
			if ( $has_mobile ) {
				$mobile = jluxe_homepage_prepare_banner_image( $mobile, $mobile_id );
			}
			$display = in_array( $section['mobile_display'] ?? 'full', array( 'full', 'crop' ), true ) ? ( $section['mobile_display'] ?? 'full' ) : 'full';
			$fit = 'cover' === ( $section['image_fit'] ?? '' ) ? 'cover' : 'contain';
			$aspect_item = array(
				'desktop_aspect' => $section['desktop_aspect'] ?? 'original',
				'desktop_aspect_width' => $section['desktop_aspect_width'] ?? 16,
				'desktop_aspect_height' => $section['desktop_aspect_height'] ?? 5,
				'mobile_aspect' => $section['mobile_aspect'] ?? '4/3',
				'mobile_aspect_width' => $section['mobile_aspect_width'] ?? 4,
				'mobile_aspect_height' => $section['mobile_aspect_height'] ?? 3,
			);
			$desktop_aspect = jluxe_homepage_banner_aspect_ratio( $aspect_item, 'desktop_aspect', '16/9', $image, $image_id );
			$mobile_aspect = 'crop' === $display ? jluxe_homepage_banner_aspect_ratio( $aspect_item, 'mobile_aspect', '4/3', $has_mobile ? $mobile : $image, $has_mobile ? $mobile_id : $image_id ) : ( $has_mobile ? jluxe_homepage_attachment_aspect( $mobile, $mobile_id, $desktop_aspect ) : $desktop_aspect );
			$max_width = max( 0, min( 2000, absint( $section['max_width'] ?? 0 ) ) );
			$align = array( 'start' => 'flex-start', 'end' => 'flex-end', 'center' => 'center' )[ $section['align'] ?? 'center' ] ?? 'center';
			$radius = max( 0, min( 100, absint( $section['radius'] ?? 0 ) ) );
			$style = '--jluxe-standalone-image-aspect:' . $desktop_aspect . ';--jluxe-standalone-image-mobile-aspect:' . $mobile_aspect . ';--jluxe-standalone-image-max-width:' . ( $max_width ? $max_width . 'px' : '100%' ) . ';--jluxe-standalone-image-align:' . $align . ';--jluxe-standalone-image-radius:' . $radius . 'px;';
			$url = esc_url( $section['url'] ?? '' );
			echo '<section class="jluxe-home-section"><div class="jluxe-home-standalone-image" style="' . esc_attr( $style ) . '">';
			if ( $url ) { echo '<a href="' . $url . '"' . ( ! empty( $section['new_tab'] ) ? ' target="_blank" rel="noopener noreferrer"' : '' ) . '>'; }
			if ( $has_mobile ) { echo '<picture><source media="(max-width: 639px)"' . ( ! empty( $mobile['srcset'] ) ? jluxe_responsive_image_attributes( $mobile ) : ' srcset="' . esc_attr( $mobile['src'] ) . '"' ) . '>'; }
			echo '<img src="' . esc_url( $image['src'] ) . '"' . jluxe_responsive_image_attributes( $image ) . ' alt="' . esc_attr( $section['alt'] ?? '' ) . '" class="jluxe-home-standalone-image__media jluxe-home-standalone-image--' . esc_attr( $fit ) . ' jluxe-home-standalone-image--mobile-' . esc_attr( $display ) . '" ' . jluxe_lazy_attr() . ' />';
			if ( $has_mobile ) { echo '</picture>'; }
			if ( $url ) { echo '</a>'; }
			echo '</div></section>';
			break;
		case 'button':
			$url = esc_url( $section['url'] ?? '' );
			$builder_preview = function_exists( 'jluxe_visual_builder_get_authorized_preview_homepage' ) && null !== jluxe_visual_builder_get_authorized_preview_homepage();
			$title = is_scalar( $section['title'] ?? null ) ? sanitize_text_field( (string) $section['title'] ) : '';
			if ( '' !== $title && ( $url || $builder_preview ) ) {
				$button_style = in_array( $section['button_style'] ?? 'primary', array( 'primary', 'outline', 'soft', 'ghost' ), true ) ? ( $section['button_style'] ?? 'primary' ) : 'primary';
				$button_size = in_array( $section['button_size'] ?? 'medium', array( 'small', 'medium', 'large', 'full' ), true ) ? ( $section['button_size'] ?? 'medium' ) : 'medium';
				$button_align = in_array( $section['button_align'] ?? 'start', array( 'start', 'center', 'end' ), true ) ? ( $section['button_align'] ?? 'start' ) : 'start';
				$button_radius = is_numeric( $section['button_radius'] ?? null ) ? max( 0, min( 999, (int) $section['button_radius'] ) ) : 12;
				$button_bg = jluxe_sanitize_visual_builder_color( (string) ( $section['button_background'] ?? '' ) );
				$button_color = jluxe_sanitize_visual_builder_color( (string) ( $section['button_color'] ?? '' ) );
				$button_icon_raw = $section['button_icon'] ?? 'none';
				$button_icon = ( 'none' === $button_icon_raw || in_array( $button_icon_raw, array( 'arrow-left', 'whatsapp' ), true ) || ( is_string( $button_icon_raw ) && in_array( $button_icon_raw, jluxe_icon_names(), true ) ) ) ? $button_icon_raw : 'none';
				$button_icons = array(
					'arrow-left' => '<path d="M5 12h14m-6-6 6 6-6 6"/>',
					'cart' => '<path d="M3 4h2l2 12h11l2-8H6M9 20h.01M17 20h.01"/>',
					'phone' => '<path d="M7 3h10v18H7zM10 18h4"/>',
					'whatsapp' => '<path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4.2A8 8 0 1 1 20 11.5Z"/><path d="M9 8c1 3 2 4 5 5"/>',
					'star' => '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
					'download' => '<path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>',
				);
				$button_style_attr = '--jvb-button-radius:' . $button_radius . 'px;';
				if ( $button_bg ) { $button_style_attr .= '--jvb-button-background:' . $button_bg . ';'; }
				if ( $button_color ) { $button_style_attr .= '--jvb-button-color:' . $button_color . ';'; }
				printf( '<section class="jluxe-home-section jluxe-builder-button-wrap jluxe-builder-button-wrap--%s"><a class="jluxe-builder-button jluxe-builder-button--%s jluxe-builder-button--%s" style="%s" href="%s"%s%s>', esc_attr( $button_align ), esc_attr( $button_style ), esc_attr( $button_size ), esc_attr( $button_style_attr ), $url ? $url : '#', ! $url ? ' data-jvb-preview-no-link="true"' : '', ! empty( $section['new_tab'] ) && $url ? ' target="_blank" rel="noopener noreferrer"' : '' );
				if ( 'none' !== $button_icon && isset( $button_icons[ $button_icon ] ) ) { echo '<svg class="jluxe-builder-button__icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' . $button_icons[ $button_icon ] . '</svg>'; } elseif ( 'none' !== $button_icon ) { echo jluxe_icon_svg_markup( $button_icon, 'jluxe-builder-button__icon' ); }
				echo '<span>' . esc_html( $title ) . '</span></a></section>';
			}
			break;

		case 'spacer':
			printf( '<div style="height:%dpx" aria-hidden="true"></div>', (int) ( $section['height'] ?? 40 ) );
			break;
	}
}

/** Small public enhancement: no hidden content when JS/observer is unavailable. */
function jluxe_enqueue_builder_animations(): void {
 $landing_page = function_exists( 'jluxe_is_visual_builder_landing_page' ) && jluxe_is_visual_builder_landing_page();
 if ( ! is_front_page() && ! $landing_page ) { return; }
 wp_enqueue_script( 'jluxe-builder-animations', JLUXE_THEME_URI . '/assets/js/builder-animations.js', array(), (string) filemtime( JLUXE_THEME_DIR . '/assets/js/builder-animations.js' ), array( 'in_footer' => true, 'strategy' => 'defer' ) );
}

require_once __DIR__ . '/homepage/homepage-backup.php';
if ( is_admin() || ( defined( 'JLUXE_TESTING' ) && JLUXE_TESTING ) ) {
	require_once __DIR__ . '/homepage/block-admin-fields.php';
	require_once __DIR__ . '/homepage/admin-editor.php';
} else {
	// Page-builder preview authorization is available only after its module loads.
	add_action( 'wp', static function (): void {
		if (
			function_exists( 'jluxe_visual_builder_preview_request_is_authorized' ) &&
			jluxe_visual_builder_preview_request_is_authorized() &&
			current_user_can( 'manage_options' )
		) {
			require_once __DIR__ . '/homepage/block-admin-fields.php';
			require_once __DIR__ . '/homepage/admin-editor.php';
		}
	}, 0 );
}
require_once __DIR__ . '/homepage/sections-products.php';
require_once __DIR__ . '/homepage/sections-media.php';
require_once __DIR__ . '/homepage/sections-catalog.php';
require_once __DIR__ . '/homepage/sections-builder-blocks.php';
require_once __DIR__ . '/homepage/hooks.php';

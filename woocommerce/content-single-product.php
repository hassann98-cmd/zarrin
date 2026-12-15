<?php
/**
 * صفحه‌ی محصول — چیدمانِ سه‌ستونه (گالری ۲۶rem / اطلاعات ۱fr / جعبه‌ی خرید
 * ۱۹rem چسبان) با رنگ‌های semantic پوسته؛ رنگ‌های تخفیف/ذخیره/امتیاز از
 * توکن‌های خطا/موفقیت/هشدار می‌آیند مگر این‌که مدیر آن‌ها را override کند.
 *
 * هوک‌های woocommerce_before_single_product_summary /
 * woocommerce_single_product_summary دیگه استفاده نمی‌شن چون طراحی سه‌ستونه
 * نیاز داره قیمت/دکمه‌ی خرید (که پیش‌فرض کنار عنوان میان) رو در ستون سوم
 * جدا از عنوان/امتیاز (ستون دوم) قرار بده؛ به‌جاش template partها مستقیم
 * صدا زده می‌شن. هوک‌های after_single_product_summary (پرسش‌وپاسخ واقعی در
 * inc/qa.php + محصولات مرتبط) دست‌نخورده باقی موندن.

 * @version 3.6.0
 */

defined( 'ABSPATH' ) || exit;

global $product;

do_action( 'woocommerce_before_single_product' );

if ( post_password_required() ) {
	echo get_the_password_form();
	return;
}

/*
 * چیدمان‌هایِ جایگزینِ «کلاسیک» و «طرح سوم» قابل‌انتخاب از تنظیمات‌اند.
 * در صورت انتخاب، کنترل به فایلِ جدا داده می‌شود و این فایل (Boom) ادامه
 * پیدا نمی‌کند؛ بنابراین رفتارِ چیدمانِ پیش‌فرض تغییر نمی‌کند.
 */
// یک‌بار خوانده می‌شود؛ هم برای انتخاب فایل و هم به‌عنوان نشانگر تشخیصی در HTML
// (data-jluxe-layout) تا هنگام بررسی مشکل «قالب ساده شده»، از View Source/DevTools
// مستقیماً مشخص باشد کدام چیدمان واقعاً رندر شده است.
$jluxe_layout = (string) ( jluxe_get_theme_settings()['product_page']['layout'] ?? 'default' );
if ( 'classic' === $jluxe_layout ) {
	require JLUXE_THEME_DIR . '/woocommerce/content-single-product-classic.php';
	return;
}
if ( 'reference' === $jluxe_layout ) {
	require JLUXE_THEME_DIR . '/woocommerce/content-single-product-reference.php';
	return;
}

$rating       = (float) $product->get_average_rating();
$review_count = (int) $product->get_review_count();
$categories = wc_get_product_category_list( $product->get_id() );

/**
 * wc_display_product_attributes() هسته‌ی ووکامرس مقدار برمی‌گردونه نه
 * echo می‌کنه — چون جدول خودمون رو با استایل جدا می‌خوایم، همون منطق
 * تبدیل مقدار (taxonomy → نام ترم، سفارشی → get_options) رو این‌جا
 * بازسازی می‌کنیم تا آرایه‌ی label/value واقعی داشته باشیم.
 *
 * ویژگی‌هایی که برای تولید تنوع (سواچ رنگ/سایز بالای جعبه‌ی خرید) استفاده
 * می‌شن (is_variation()) عمداً از این لیست حذف می‌شن — طبق گزارشِ واقعیِ
 * کاربر، قبلاً همون «رنگ» که بالای سواچ‌ها انتخاب می‌شد این‌جا هم دوباره
 * (با مقدارِ کاملِ همه‌ی گزینه‌ها، نه فقط انتخاب‌شده) تکرار می‌شد. ویژگیِ
 * کارت‌های خلاصه در بخش برجستهٔ زیرِ توضیح کوتاه جداگانه ساخته می‌شوند:
 * برند از تاکسونومی product_brand می‌آید و سه ویژگیِ نمایانِ دیگر از همین
 * attributeهای غیرتنوعی انتخاب می‌شوند.
 */
$attributes = array();
foreach ( array_filter( $product->get_attributes(), 'wc_attributes_array_filter_visible' ) as $attribute ) {
	if ( $attribute->get_variation() ) {
		continue;
	}
	$attribute_name = (string) $attribute->get_name();
	if ( $attribute->is_taxonomy() ) {
		$raw_values = wc_get_product_terms( $product->get_id(), $attribute_name, array( 'fields' => 'all' ) );
		$values     = wp_list_pluck( $raw_values, 'name' );
	} else {
		$raw_values = $attribute->get_options();
		$values     = $raw_values;
	}
	$attribute_label = wc_attribute_label( $attribute_name );

	$attributes[] = array(
		'name'       => sanitize_title( $attribute_name ),
		'label'      => $attribute_label,
		'value'      => implode( '، ', $values ),
		'swatches'   => jluxe_attribute_swatch_options( $attribute_name, (array) $raw_values, $product ),
		'is_brand'   => false !== jluxe_strpos( $attribute_label, 'برند' ),
	);
}
usort(
	$attributes,
	function ( $a, $b ) {
		return (int) $b['is_brand'] - (int) $a['is_brand'];
	}
);
$jluxe_advanced_attribute_groups = jluxe_get_product_advanced_attribute_groups( (int) $product->get_id() );
$jluxe_display_advanced_groups   = jluxe_get_displayable_product_specification_groups( $jluxe_advanced_attribute_groups );
$jluxe_has_specs                 = $jluxe_advanced_attribute_groups
	? ! empty( $jluxe_display_advanced_groups )
	: ! empty( $attributes );
$jluxe_additional_spec_rows       = $jluxe_advanced_attribute_groups
	? jluxe_get_additional_product_specification_rows( $product, $jluxe_advanced_attribute_groups )
	: array();
$key_features = jluxe_product_key_feature_cards( $product );
$jluxe_delivery_time = jluxe_get_product_delivery_time( $product );
$jluxe_delivery_time_visible = jluxe_is_product_delivery_time_enabled( $product );

/*
 * محصول متغیر: طبق طراحی مرجع (تصویر ضمیمه‌ی کاربر)، سواچ‌های رنگ/سایز باید
 * توی ستون وسط (کنار عنوان/امتیاز) باشن، نه توی جعبه‌ی چسبانِ خرید سمت چپ —
 * ولی qty/دکمه‌ی خرید همچنان باید توی همون جعبه بمونه. چون
 * assets/js/frontend/add-to-cart-variation.js خودِ ووکامرس با
 * $('form.variations_form').find('.variations select') کار می‌کنه، سواچ‌ها
 * و دکمه باید توی یک <form> واحد بمونن، وگرنه تطبیق قیمت/موجودی می‌شکنه.
 * راه‌حل: خودِ <form> با display:contents باز می‌شه (یعنی در چیدمانِ گرید
 * شرکت نمی‌کنه) درست قبل از ستون ۲، و بعد از ستون ۳ بسته می‌شه — نتیجه:
 * دو <div> ستون ۲ و ۳ فرزندهای مستقیمِ گرید می‌مونن (دقیقاً همون‌جا که
 * بدون فرم هم می‌بودن)، ولی هر دو واقعاً توی یک <form> واحدن.
 */
$jluxe_is_variable = $product->is_type( 'variable' );
$jluxe_variation_attributes = array();
$jluxe_available_variations = array();
$jluxe_default_variation_price = '';
$jluxe_has_initial_variation = false;
if ( $jluxe_is_variable ) {
	$jluxe_variation_attributes = $product->get_variation_attributes();
	$jluxe_available_variations = jluxe_available_variations_for_form( $product );
	$jluxe_default_pick_attrs   = function_exists( 'jluxe_default_variation_pick' ) ? jluxe_default_variation_pick( $product ) : array();
	$jluxe_default_variation_price = ( ! empty( $jluxe_default_pick_attrs ) && function_exists( 'jluxe_default_variable_variation_price_html' ) )
		? jluxe_default_variable_variation_price_html( $product, $jluxe_default_pick_attrs )
		: '';
	$jluxe_has_initial_variation = '' !== trim( $jluxe_default_variation_price );
	// چون دیگه woocommerce_template_single_add_to_cart() (که خودش تویِ
	// woocommerce_variable_add_to_cart() این اسکریپت رو enqueue می‌کرد)
	// صدا زده نمی‌شه، باید دستی enqueue بشه — وگرنه با انتخاب سواچ هیچ
	// اتفاقی نمی‌افته (قیمت/موجودیِ تنوع match نمی‌شه، دکمه‌ی خرید غیرفعال
	// می‌مونه) چون خودِ اسکریپتِ match‌کننده اصلاً لود نشده.
	wp_enqueue_script( 'wc-add-to-cart-variation' );
}
$jluxe_simple_stock_qty = null;
if ( $product->is_type( 'simple' ) && function_exists( 'jluxe_product_stock_quantity_for_display' ) ) {
	$jluxe_simple_stock_qty = jluxe_product_stock_quantity_for_display( $product );
	$jluxe_simple_stock_qty = is_numeric( $jluxe_simple_stock_qty ) ? (int) $jluxe_simple_stock_qty : null;
}
?>
<div id="product-<?php the_ID(); ?>" <?php wc_product_class( 'bg-background', $product ); ?> data-jluxe-layout="<?php echo esc_attr( $jluxe_layout ); ?>" data-jluxe-mobile-layout="<?php echo esc_attr( ( jluxe_get_theme_settings()['product_page']['mobile_layout'] ?? 'standard' ) === 'layered' ? 'layered' : 'standard' ); ?>" data-jluxe-product-id="<?php echo esc_attr( (string) $product->get_id() ); ?>" data-jluxe-product-in-stock="<?php echo $product->is_in_stock() ? 'true' : 'false'; ?>">
	<div class="mx-auto w-full max-w-[1320px] px-3 md:px-4 py-6">

		<nav aria-label="مسیر صفحه" class="flex flex-wrap items-center gap-2 text-caption text-text-muted">
			<a href="<?php echo esc_url( home_url( '/' ) ); ?>" class="hover:text-foreground">خانه</a>
			<?php if ( $categories ) : ?>
				<span>/</span>
				<span><?php echo wp_kses_post( $categories ); ?></span>
			<?php endif; ?>
			<span>/</span>
			<span class="text-text-secondary"><?php the_title(); ?></span>
		</nav>
		<?php jluxe_print_breadcrumb_jsonld( $product ); ?>

		<?php
		/*
		 * باگِ واقعیِ گزارش‌شده («گالری غیب شده») — دو مرحله داشت:
		 *
		 * ۱) اول: خودِ <form> اشتباه قبل از کلِ گرید (نه قبل از ستونِ ۲) باز
		 * می‌شد، پس گالری هم داخلش می‌افتاد. یک بار جابه‌جا شد به «قبل از
		 * ستونِ ۲»، ولی با زنده‌تستِ دقیق‌تر (روی دو مرورگرِ کاملاً جدا)
		 * معلوم شد مشکلِ اصلی‌تر خودِ display:contents بود، نه فقط جای فرم:
		 * وقتی <form style="display:contents"> فقط ۲ تا از ۳ ستونِ گرید رو
		 * دربر می‌گرفت، خودِ Grid Layout در ترکیب با display:contents
		 * جای‌گذاریِ ستون‌ها رو قاطی می‌کرد (عرضِ ستونِ ۳ به ستونِ ۱ می‌خورد و
		 * برعکس) — یک باگِ واقعیِ مرورگر، نه فقط رنگ‌آمیزی.
		 *
		 * ۲) راه‌حلِ نهایی (تست‌شده و درست): اصلاً از display:contents
		 * استفاده نشه. چون همه‌ی دکمه‌های داخلِ گالری (ویشلیست/اشتراک/قبلی/
		 * بعدی) از قبل type="button" دارن (نه submit)، هیچ خطری نداره که
		 * گالری هم داخلِ خودِ <form> باشه — پس فرم دورِ کلِ گرید (هر ۳ ستون)
		 * باز/بسته می‌شه، یک <form> معمولی (بدونِ display:contents)، و خودِ
		 * grid که یک پله پایین‌ترِ فرمه بدونِ هیچ مشکلی سه‌ستونه رندر می‌شه —
		 * چون فرم فقط یک باکسِ block معمولیه، هیچ تداخلی با چیدمانِ داخلیِ
		 * گریدِ فرزندش نداره.
		 */
		if ( $jluxe_is_variable ) {
			do_action( 'woocommerce_before_add_to_cart_form' );
			$jluxe_variations_json = wc_esc_json( wp_json_encode( $jluxe_available_variations ) );
			?>
			<form class="variations_form cart" action="<?php echo esc_url( apply_filters( 'woocommerce_add_to_cart_form_action', $product->get_permalink() ) ); ?>" method="post" enctype="multipart/form-data" data-product_id="<?php echo absint( $product->get_id() ); ?>" data-product_variations="<?php echo $jluxe_variations_json; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>" data-jluxe-hide-oos-variations="<?php echo jluxe_hide_out_of_stock_variations_enabled() ? '1' : '0'; ?>" data-jluxe-stock-variations="<?php echo esc_attr( jluxe_in_stock_variation_stock_map_json( $product ) ); ?>">
				<?php do_action( 'woocommerce_before_variations_form' ); ?>
			<?php
		}
		?>

		<div class="mt-4 grid gap-5 lg:grid-cols-[26rem_1fr_19rem]" data-jluxe-layer-stage>
			<?php
			// Use WooCommerce's own gallery callback (which loads product-image.php
			// via wc_get_template) instead of treating a nested template as a loop part.
			// The matching CSS also keeps the server-rendered gallery visible if its
			// optional gallery initializer is delayed or unavailable.
			ob_start();
			woocommerce_show_product_images();
			$jluxe_default_gallery_html = (string) ob_get_clean();
			$jluxe_default_gallery_video = function_exists( 'jluxe_get_product_gallery_video' ) ? jluxe_get_product_gallery_video( (int) $product->get_id() ) : null;
			if ( $jluxe_default_gallery_video && function_exists( 'jluxe_render_default_product_gallery_video_trigger' ) ) {
				ob_start();
				jluxe_render_default_product_gallery_video_trigger();
				$jluxe_default_video_trigger = (string) ob_get_clean();
				$jluxe_gallery_closing_div = strrpos( $jluxe_default_gallery_html, '</div>' );
				if ( false !== $jluxe_gallery_closing_div ) {
					$jluxe_default_gallery_html = substr_replace( $jluxe_default_gallery_html, $jluxe_default_video_trigger, $jluxe_gallery_closing_div, 0 );
				}
			}
				echo $jluxe_default_gallery_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- WooCommerce gallery markup is trusted; injected trigger escapes its attributes.
				?>

				<div>
				<?php if ( $categories ) : ?>
					<span class="text-[12px] font-medium text-text-muted"><?php echo wp_kses_post( wp_strip_all_tags( $categories ) ); ?></span>
				<?php endif; ?>

				<h1 class="mt-1.5 text-lg font-bold leading-7 text-foreground sm:text-[20px] sm:leading-8" data-jluxe-product-title><?php the_title(); ?></h1>

				<div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border pb-4">
					<?php if ( $review_count > 0 ) : ?>
						<a href="#reviews" class="flex items-center gap-1.5 rounded-lg px-1 py-0.5 hover:bg-muted">
							<?php echo jluxe_boom_star_row( $rating, 'size-[15px]' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
							<span class="text-[13px] font-bold text-foreground"><?php echo esc_html( jluxe_fa_digits( number_format_i18n( $rating, 1 ) ) ); ?></span>
							<span class="text-[12px] text-text-muted">(<?php echo esc_html( jluxe_fa_digits( $review_count ) ); ?> دیدگاه)</span>
						</a>
						<span class="h-3.5 w-px bg-border" aria-hidden="true"></span>
					<?php endif; ?>
					<a href="#qa" class="flex items-center gap-1.5 text-[12px] text-text-secondary hover:text-primary">
						<svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.5-2 1.8-2 3.3M12 17h.01"/></svg>
						پرسش و پاسخ
					</a>
				</div>

				<?php if ( function_exists( 'jluxe_render_product_trust_badges' ) ) { jluxe_render_product_trust_badges( (int) $product->get_id(), 'mt-4' ); } ?>

				<?php if ( $jluxe_is_variable ) : ?>
					<?php if ( empty( $jluxe_available_variations ) && false !== $jluxe_available_variations ) : ?>
						<p class="mt-4 rounded-xl bg-muted px-3 py-2.5 text-center text-small font-medium text-text-secondary">این محصول در حال حاضر ناموجود است</p>
					<?php else : ?>
						<?php jluxe_render_variation_swatches( $product, $jluxe_variation_attributes ); ?>
						<div class="reset_variations_alert screen-reader-text" role="alert" aria-live="polite" aria-relevant="all"></div>
						<?php do_action( 'woocommerce_after_variations_table' ); ?>
					<?php endif; ?>
				<?php endif; ?>
				<?php if ( function_exists( 'jluxe_render_stock_alert_trigger' ) ) { jluxe_render_stock_alert_trigger( $product ); } ?>

				<?php
				$jluxe_short_desc = $product->get_short_description();
				if ( $jluxe_short_desc ) :
					?>
					<div class="mt-4" data-jluxe-short-desc>
						<div class="jluxe-clamp-3 text-[13px] leading-6 text-text-secondary" data-jluxe-short-desc-text><?php echo jluxe_wrap_product_description_tables( wp_kses_post( wpautop( $jluxe_short_desc ) ) ); ?></div>
						<button type="button" class="mt-1.5 hidden text-[12.5px] font-semibold text-primary hover:text-primary-hover" data-jluxe-short-desc-toggle>بیشتر</button>
					</div>
				<?php endif; ?>

				<?php if ( $key_features ) : ?>
					<section class="jluxe-key-features" aria-labelledby="jluxe-key-features-title">
						<h2 id="jluxe-key-features-title" class="jluxe-key-features-title">ویژگی‌ها:</h2>
						<dl class="jluxe-key-features-list">
							<?php foreach ( $key_features as $feature ) : ?>
								<div class="jluxe-key-feature" data-jluxe-key-feature="<?php echo esc_attr( $feature['name'] ); ?>">
									<dt><?php echo esc_html( $feature['label'] ); ?>:</dt>
									<dd><?php echo esc_html( $feature['value'] ); ?></dd>
								</div>
							<?php endforeach; ?>
						</dl>
						<a href="#specs" class="jluxe-key-features-link">
							مشاهده مشخصات کامل
							<svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6"></path></svg>
						</a>
					</section>
				<?php endif; ?>
				<?php jluxe_render_product_notice( $product ); ?>

				<?php do_action( 'woocommerce_share', $product ); ?>
			</div>

			<div class="lg:sticky lg:top-24 lg:self-start" data-jluxe-product-buybox>
				<div data-jluxe-buybox-surface>
				<div class="rounded-2xl border border-border bg-muted/40 p-3.5">
					<?php // تک‌فروشنده‌ست (نه مارکت‌پلیس) — کارت فروشگاه/فروشنده عمداً حذف شده. ?>
					<?php if ( $jluxe_delivery_time_visible && '' !== $jluxe_delivery_time ) : ?>
						<div class="mb-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2.5" data-jluxe-delivery-time-row>
							<span class="inline-flex items-center gap-2 text-small text-text-secondary"><svg class="size-4 shrink-0 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h11v11H3zM14 11h4l3 3v4h-7z"/><circle cx="7.5" cy="18" r="1.5"/><circle cx="17.5" cy="18" r="1.5"/></svg>زمان ارسال</span>
							<span class="text-small font-bold text-primary" data-jluxe-delivery-time><?php echo esc_html( $jluxe_delivery_time ); ?></span>
						</div>
					<?php endif; ?>
					<?php wc_get_template_part( 'single-product/price' ); ?>
					<?php if ( null !== $jluxe_simple_stock_qty && $product->is_in_stock() ) : ?>
						<div class="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2 text-small" data-jluxe-stock-count>
							<span class="text-text-secondary">موجودی انبار</span>
							<strong class="font-bold text-primary"><bdi data-jluxe-stock-quantity><?php echo esc_html( jluxe_fa_digits( (string) $jluxe_simple_stock_qty ) ); ?></bdi> عدد</strong>
						</div>
					<?php endif; ?>
					<?php if ( $jluxe_is_variable ) : ?>
						<?php if ( ! empty( $jluxe_available_variations ) || false === $jluxe_available_variations ) : ?>
							<div class="single_variation_wrap">
								<?php
								do_action( 'woocommerce_before_single_variation' );
								do_action( 'woocommerce_single_variation' );
								do_action( 'woocommerce_after_single_variation' );
								?>
							</div>
						<?php endif; ?>
					<?php else : ?>
						<?php woocommerce_template_single_add_to_cart(); ?>
					<?php endif; ?>
					<?php if ( function_exists( 'jluxe_render_stock_alert_trigger' ) ) { jluxe_render_stock_alert_trigger( $product ); } ?>

					<?php
					/*
					 * قبلاً این ۳ ردیف کاملاً ثابت بودن (باگِ واقعیِ
					 * گزارش‌شده: باید قابل‌ویرایش/فعال‌سازی باشن). عنوان/
					 * توضیح/فعال‌بودنِ هرکدوم حالا از تنظیماتِ تم (JLuxe
					 * Theme → محصول → صفحه محصول) خونده می‌شه؛ فقط آیکونِ
					 * هر ردیف (بر اساسِ موقعیت، نه از تنظیمات) ثابت می‌مونه.
					 */
					$jluxe_trust_item_icons = array(
						'<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m-9 0 1 14a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-14"/>',
						'<path d="M3 16.5V6a1 1 0 0 1 1-1h9v11.5M16 8h3.2a1 1 0 0 1 .93.63L21.5 12v4.5H16"/><circle cx="7.5" cy="18.5" r="1.8"/><circle cx="17.5" cy="18.5" r="1.8"/>',
						'<path d="M12 3 5 5.8v5c0 4.2 2.9 8.1 7 9.2 4.1-1.1 7-5 7-9.2v-5Z"/><path d="m9 11.8 2 2 4-4"/>',
					);
					$jluxe_trust_items      = jluxe_get_setting( 'product_page.trust_items', array() );
					$jluxe_trust_items      = array_filter( $jluxe_trust_items, fn( $item ) => ! empty( $item['enabled'] ) );
					?>
					<?php if ( $jluxe_trust_items ) : ?>
						<ul class="mt-3.5 flex flex-col gap-2.5 border-t border-border pt-3">
							<?php foreach ( $jluxe_trust_items as $jluxe_ti_index => $jluxe_ti ) : ?>
								<li class="flex items-start gap-2.5">
									<svg class="mt-0.5 size-4 shrink-0 text-text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><?php echo $jluxe_trust_item_icons[ $jluxe_ti_index ] ?? $jluxe_trust_item_icons[0]; // phpcs:ignore WordPress.Security.EscapeOutput -- static inline SVG paths defined above, not user input. ?></svg>
									<div class="min-w-0">
										<p class="text-[12px] font-medium text-foreground"><?php echo esc_html( $jluxe_ti['title'] ?? '' ); ?></p>
										<p class="text-[11px] text-text-muted"><?php echo esc_html( $jluxe_ti['subtitle'] ?? '' ); ?></p>
									</div>
								</li>
							<?php endforeach; ?>
						</ul>
					<?php endif; ?>
				</div>
				</div>
			</div>
		</div>

		<?php if ( $jluxe_is_variable ) : ?>
				<?php do_action( 'woocommerce_after_variations_form' ); ?>
			</form>
			<?php do_action( 'woocommerce_after_add_to_cart_form' ); ?>
			<?php endif; ?>
			<?php if ( function_exists( 'jluxe_render_stock_alert_dialog' ) ) { jluxe_render_stock_alert_dialog( $product ); } ?>

			<?php $jluxe_faq_items = function_exists( 'jluxe_get_product_faq_items' ) ? jluxe_get_product_faq_items( $product->get_id() ) : array(); ?>

		<div class="jluxe-product-detail-layout" data-jluxe-buybox-range>
		<div data-jluxe-product-detail-main>
		<nav aria-label="بخش‌های محصول" class="jluxe-product-section-nav sticky z-20 mt-8 -mx-4 border-b border-border bg-background/95 px-4 backdrop-blur-md">
			<ul class="flex gap-1 overflow-x-auto">
				<li><a href="#description" class="flex h-12 items-center whitespace-nowrap px-3.5 text-[13px] font-medium text-text-secondary hover:text-foreground">معرفی</a></li>
				<?php if ( $jluxe_faq_items ) : ?>
					<li><a href="#faq" class="flex h-12 items-center whitespace-nowrap px-3.5 text-[13px] font-medium text-text-secondary hover:text-foreground">سوالات متداول</a></li>
				<?php endif; ?>
			<?php if ( $jluxe_has_specs ) : ?>
				<li><a href="#specs" class="flex h-12 items-center whitespace-nowrap px-3.5 text-[13px] font-medium text-text-secondary hover:text-foreground">مشخصات</a></li>
			<?php endif; ?>
				<li><a href="#reviews" class="flex h-12 items-center whitespace-nowrap px-3.5 text-[13px] font-medium text-text-secondary hover:text-foreground">دیدگاه کاربران</a></li>
				<li><a href="#qa" class="flex h-12 items-center whitespace-nowrap px-3.5 text-[13px] font-medium text-text-secondary hover:text-foreground">پرسش و پاسخ</a></li>
			</ul>
		</nav>

		<section id="description" class="jluxe-product-section-anchor scroll-mt-16 py-6">
			<h2 class="mb-4 flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
				<span class="h-4 w-[3px] rounded-full bg-primary" aria-hidden="true"></span>
				معرفی محصول
			</h2>
			<div class="rounded-2xl border border-border bg-surface p-4 sm:p-5">
				<div class="jluxe-product-description jluxe-product-description-content w-full space-y-3 text-justify text-[13.5px] leading-7 text-text-secondary">
					<?php the_content(); ?>
				</div>
			</div>
		</section>

		<?php if ( $jluxe_faq_items && function_exists( 'jluxe_render_product_faq_section' ) ) : ?>
			<?php jluxe_render_product_faq_section( $product ); ?>
		<?php endif; ?>

		<?php if ( $jluxe_has_specs ) : ?>
			<section id="specs" class="jluxe-product-section-anchor scroll-mt-16 py-6">
				<h2 class="mb-4 flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
					<span class="h-4 w-[3px] rounded-full bg-primary" aria-hidden="true"></span>
					<?php echo esc_html( $jluxe_display_advanced_groups ? 'مشخصات' : 'مشخصات فنی' ); ?>
				</h2>
				<?php if ( $jluxe_display_advanced_groups ) : ?>
					<div class="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
						<?php echo jluxe_render_grouped_product_specifications( $jluxe_display_advanced_groups, $jluxe_additional_spec_rows ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Helper escapes all labels/values and emits only sanitized swatches. ?>
					</div>
				<?php else : ?>
					<div class="overflow-hidden rounded-2xl border border-border bg-surface">
						<dl class="divide-y divide-border">
							<?php foreach ( $attributes as $attribute ) : ?>
								<div class="flex gap-3 px-4 py-3 sm:gap-6">
									<dt class="w-28 shrink-0 text-[12.5px] text-text-muted sm:w-40"><?php echo esc_html( $attribute['label'] ); ?></dt>
									<dd class="min-w-0 flex-1 text-[12.5px] leading-6 text-foreground"><?php if ( ! empty( $attribute['swatches'] ) ) : ?><?php echo jluxe_render_attribute_swatches_html( $attribute['swatches'], $attribute['label'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Helper emits escaped swatch markup. ?><?php else : ?><?php echo esc_html( $attribute['value'] ); ?><?php endif; ?></dd>
								</div>
							<?php endforeach; ?>
						</dl>
					</div>
				<?php endif; ?>
			</section>
		<?php endif; ?>

		<section id="reviews" class="jluxe-product-section-anchor scroll-mt-16 py-6">
			<h2 class="mb-4 flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
				<span class="h-4 w-[3px] rounded-full bg-primary" aria-hidden="true"></span>
				دیدگاه کاربران
			</h2>

			<?php if ( $review_count > 0 && wc_review_ratings_enabled() ) : ?>
				<?php $rating_counts = $product->get_rating_counts(); ?>
				<div class="mb-4 flex items-center gap-4 rounded-2xl border border-border bg-surface p-4">
					<div class="flex flex-col items-center">
						<span class="text-3xl font-bold leading-none text-foreground"><?php echo esc_html( jluxe_fa_digits( number_format_i18n( $rating, 1 ) ) ); ?></span>
						<span class="mt-1.5">
							<?php echo jluxe_boom_star_row( $rating, 'size-3.5' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
						</span>
						<span class="mt-1 text-[11px] text-text-muted">از <?php echo esc_html( jluxe_fa_digits( $review_count ) ); ?> دیدگاه</span>
					</div>
					<div class="min-w-0 flex-1 space-y-1.5">
						<?php for ( $star = 5; $star >= 1; $star-- ) : ?>
							<?php
							$count = isset( $rating_counts[ $star ] ) ? (int) $rating_counts[ $star ] : 0;
							$pct   = $review_count > 0 ? round( ( $count / $review_count ) * 100 ) : 0;
							?>
							<div class="flex items-center gap-2 text-[11px] text-text-muted">
								<span class="w-3 shrink-0"><?php echo esc_html( jluxe_fa_digits( $star ) ); ?></span>
								<span class="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
									<span class="block h-full rounded-full bg-boom-star" style="width: <?php echo esc_attr( (string) $pct ); ?>%"></span>
								</span>
								<span class="w-8 shrink-0 text-start"><?php echo esc_html( jluxe_fa_digits( $pct ) ); ?>٪</span>
							</div>
						<?php endfor; ?>
					</div>
				</div>
			<?php endif; ?>

			<div class="jluxe-reviews jluxe-panel">
				<?php jluxe_render_review_insights( (int) $product->get_id() ); comments_template(); ?>
			</div>
		</section>
		</div>
		<div data-jluxe-buybox-rail aria-hidden="true"></div>
		</div>

		<?php do_action( 'woocommerce_after_single_product_summary' ); ?>
		<?php if ( function_exists( 'jluxe_render_recent_products_panel' ) ) { jluxe_render_recent_products_panel( 'product' ); } ?>
	</div>
</div>
<?php $jluxe_mobile_stock_status = jluxe_sticky_stock_presentation( $product ); ?>
<?php $jluxe_mobile_in_stock = 'out-of-stock' !== $jluxe_mobile_stock_status['state'] && $product->is_purchasable(); ?>
<?php if ( $product->is_purchasable() || 'out-of-stock' === $jluxe_mobile_stock_status['state'] ) : ?>
	<?php
	/*
	 * نوارِ چسبانِ موبایلِ قیمت+وضعیت+افزودن‌به‌سبد — الگوی پوسته‌ی Boom (کاربر
	 * خودِ HTML مرجعِ Boom رو پیست کرد): یک کارتِ شناور (نه نوارِ چسبیده به
	 * لبه) با margin دورش، و یک دکمه‌ی نیم‌دایره‌ای («دکمه‌ی کناری») که از
	 * گوشه‌اش بیرون می‌زنه. توی صفحه‌ی محصول، به‌جایِ نوارِ ۵-آیکونیِ
	 * استانداردِ MobileNav.tsx، پیش‌فرض همین کارت نشون داده می‌شه (چون
	 * اکشنِ اصلیِ این صفحه خریده، نه ناوبری). دکمه‌ی «افزودن» دکمه‌ی
	 * واقعیِ form.cart .single_add_to_cart_button رو کلیک می‌کنه (نه
	 * submit جدا) تا کل منطقِ AJAX/toast موجود بدونِ کپی دوباره کار کنه.
	 *
	 * دکمه‌ی toggle عمداً بیرونِ priceBar (نه فرزندِ مستقیمش) و همیشه
	 * قابل‌مشاهده‌ست — چون priceBar موقعِ نمایشِ نوارِ ۵-آیکونی مخفی
	 * می‌شه، اگه toggle داخلش بود، دیگه راهی برای برگشتن نمی‌موند.
	 */
	?>
	<button
		type="button"
		data-jluxe-mobile-bar-toggle
		aria-controls="jluxe-mobile-price-bar"
		aria-label="نمایش منوی موبایل"
		aria-pressed="true"
		class="jluxe-mobile-bar-toggle fixed end-3 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-text-secondary shadow-md transition-transform active:scale-95 md:hidden"
	>
		<span class="jluxe-dock-choice jluxe-dock-choice--menu" aria-hidden="true">منو</span><span class="jluxe-dock-exchange" aria-hidden="true">⇄</span><span class="jluxe-dock-choice jluxe-dock-choice--purchase" aria-hidden="true">خرید</span>
		<svg data-jluxe-mobile-bar-mode-icon="menu" class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
		<svg data-jluxe-mobile-bar-mode-icon="purchase" class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" hidden><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2 3h2l2.4 12.1a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6L22 7H5"/></svg>
	</button>
	<div id="jluxe-mobile-price-bar" class="jluxe-mobile-price-bar fixed inset-x-0 bottom-0 md:hidden" data-jluxe-mobile-price-bar data-jluxe-mobile-bar-mode="purchase">
		<div class="m-2" style="margin-bottom: calc(0.5rem + env(safe-area-inset-bottom));">
			<div class="jluxe-mobile-price-card flex items-center gap-1.5 rounded-2xl border border-border bg-surface/95 p-2 px-3 shadow-2xl">
				<div class="min-w-0 flex-1">
					<?php if ( ( ! $jluxe_is_variable && '' !== trim( (string) $product->get_price_html() ) ) || ( $jluxe_is_variable && ( 'out-of-stock' !== $jluxe_mobile_stock_status['state'] || $jluxe_has_initial_variation ) ) ) : ?>
						<span class="block text-[10px] text-text-muted">قیمت</span>
					<?php endif; ?>
					<span
						class="text-[15px] font-black text-foreground"
						data-jluxe-mobile-bar-price
						<?php if ( $jluxe_is_variable ) : ?>data-jluxe-price-placeholder="" aria-live="polite" aria-atomic="true"<?php endif; ?>
					>
						<?php if ( ! $jluxe_is_variable ) : ?>
							<?php echo wp_kses_post( $product->get_price_html() ); ?>
						<?php elseif ( $jluxe_has_initial_variation ) : ?>
							<?php echo $jluxe_default_variation_price; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Sanitized variation price markup. ?>
						<?php endif; ?>
					</span>
					<?php if ( 'in-stock' !== $jluxe_mobile_stock_status['state'] || $jluxe_is_variable ) : ?>
						<span
							class="jluxe-mobile-price-stock"
							<?php if ( ! $jluxe_mobile_in_stock ) : ?>hidden data-jluxe-stock-placeholder-hidden="1"<?php endif; ?>
							data-jluxe-mobile-bar-stock
							data-jluxe-stock-state="<?php echo esc_attr( $jluxe_mobile_stock_status['state'] ); ?>"
							data-jluxe-stock-placeholder="<?php echo esc_attr( $jluxe_mobile_stock_status['label'] ); ?>"
							data-jluxe-stock-placeholder-state="<?php echo esc_attr( $jluxe_mobile_stock_status['state'] ); ?>"
							aria-live="polite"
							aria-atomic="true"
						><?php echo esc_html( $jluxe_mobile_stock_status['label'] ); ?></span>
					<?php endif; ?>
				</div>
				<?php if ( $jluxe_mobile_in_stock ) : ?><?php jluxe_render_sticky_quantity_control(); ?><?php endif; ?>
				<button
					type="button"
					data-jluxe-mobile-bar-add
					<?php if ( ! $jluxe_mobile_in_stock ) : ?>hidden<?php endif; ?>
					data-jluxe-mobile-bar-mode="<?php echo esc_attr( ( $jluxe_is_variable && ! $jluxe_has_initial_variation ) ? 'scroll' : 'add' ); ?>"
					aria-label="<?php echo esc_attr( ( $jluxe_is_variable && ! $jluxe_has_initial_variation ) ? 'رفتن به انتخاب تنوع' : 'افزودن به سبد خرید' ); ?>"
					class="flex h-11 shrink-0 items-center justify-center gap-1 rounded-xl bg-primary px-3 text-[12px] font-bold text-primary-foreground shadow-[0_6px_16px_-6px_hsl(var(--primary))] transition-transform active:scale-95"
				>
					<svg class="size-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="21" r="1"></circle><circle cx="19" cy="21" r="1"></circle><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"></path></svg>
					<span data-jluxe-mobile-bar-add-label><?php echo esc_html( ( $jluxe_is_variable && ! $jluxe_has_initial_variation ) ? 'انتخاب گزینه‌ها' : 'افزودن به سبد' ); ?></span>
				</button>
				<span class="jluxe-sticky-cta-out" data-jluxe-mobile-bar-out<?php if ( $jluxe_mobile_in_stock ) : ?> hidden<?php endif; ?>>ناموجود</span>
			</div>
		</div>
	</div>
<?php endif; ?>

<?php if ( $product->is_purchasable() && function_exists( 'jluxe_render_suggested_products_modal' ) ) : ?>
	<?php jluxe_render_suggested_products_modal( $product ); ?>
<?php endif; ?>

<?php do_action( 'woocommerce_after_single_product' ); ?>

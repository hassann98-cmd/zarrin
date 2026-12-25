<?php
/**
 * کارت محصول در گرید (آرشیو فروشگاه + محصولات مرتبط + صفحه اصلی). طراحی
 * دقیقاً مطابق نمونه‌ی HTML/عکسِ ارسالیِ کاربر (باکس تصویر با پس‌زمینه‌ی
 * خاکستری روشن + object-contain، بج تخفیف/موجودی، ردیف عنوان/امتیاز و
 * CTA سریع (دکمهٔ + آیکونیِ فشرده در همهٔ اندازه‌ها) — با حفظ گالریِ
 * تامبنیلِ هاور (نمایش عکس‌های دیگر با هاور/لمس‌طولانی، قبلاً به‌درخواستِ صریحِ
 * کاربر ساخته شده) عمداً حفظ و روی همین طراحیِ جدید سوار شده — چیزی از
 * قبل حذف نشده.

 * @version 9.4.0
 */

defined( 'ABSPATH' ) || exit;

global $product;

if ( ! $product || ! $product->is_visible() ) {
	return;
}

$is_variable = $product->is_type( 'variable' );
// وضعیت والدِ محصول متغیر ممکن است با وضعیت واقعی فرزندان ناهماهنگ باشد.
// همان منبعی را استفاده کن که فرم/CTA محصول استفاده می‌کند: دست‌کم یک
// تنوعِ قابل‌خرید و واقعاً موجود؛ در غیر این صورت کارت هم ناموجود است.
$out_of_stock = $is_variable
	? ( function_exists( 'jluxe_variable_has_available_variation' ) ? ! jluxe_variable_has_available_variation( $product ) : ( function_exists( 'jluxe_default_variation_pick' ) ? empty( jluxe_default_variation_pick( $product ) ) : ! $product->is_in_stock() ) )
	: ! $product->is_in_stock();
$regular_price = (float) $product->get_regular_price();
$sale_price    = (float) $product->get_sale_price();
$jluxe_hide_card_price = $out_of_stock && function_exists( 'jluxe_hide_out_of_stock_price_enabled' ) && jluxe_hide_out_of_stock_price_enabled();
$has_discount  = ! $jluxe_hide_card_price && ! $is_variable && $product->is_on_sale() && $sale_price > 0 && $sale_price < $regular_price;
$variable_card_price = null;
if ( $is_variable && method_exists( $product, 'get_variation_prices' ) ) {
	$variation_prices = $product->get_variation_prices( true );
	$positive_prices = array_filter(
		(array) ( $variation_prices['price'] ?? array() ),
		static fn( $price ): bool => is_numeric( $price ) && (float) $price > 0
	);
	if ( $positive_prices ) {
		$variable_card_price = (float) min( $positive_prices );
	}
}
$card_current_price = $jluxe_hide_card_price ? null : ( $has_discount ? $sale_price : ( $is_variable ? $variable_card_price : $regular_price ) );
$discount_pct  = $has_discount ? (int) round( 100 - ( $sale_price / $regular_price ) * 100 ) : 0;
$rating        = (float) $product->get_average_rating();
$review_count  = (int) $product->get_review_count();
$product_name  = $product->get_name();
$image_id      = $product->get_image_id();
/*
 * src اصلیِ کارت همچنان از سایزِ uncropped «large» می‌آید: woocommerce_thumbnail
 * و jluxe-product-thumb-sm می‌توانند hard-crop شده باشند؛ در آن صورت
 * object-fit:contain هم محتوای بریده‌شده را برنمی‌گرداند. srcset یک کاندیدِ
 * uncropped با عرضِ 480px هم دارد تا تصویرِ کارتِ ۱:۱ در نمایشگر Retina
 * مجبور به انتخابِ فایلِ ۶۰۰px نشود. تنظیم‌های قدیمیِ نسبت تصویر برای
 * سازگاری ذخیره می‌مانند، اما قابِ فرانت‌اند در این نسخه همیشه مربع است.
 */
$image_data = $image_id ? wp_get_attachment_image_src( $image_id, 'jluxe-uncropped-480' ) : false;
if ( $image_id && ! $image_data ) { $image_data = wp_get_attachment_image_src( $image_id, 'medium_large' ); }
if ( $image_id && ! $image_data ) { $image_data = wp_get_attachment_image_src( $image_id, 'large' ); }
if ( $image_id && ! $image_data ) {
	$image_data = wp_get_attachment_image_src( $image_id, 'full' );
}
$image_url    = $image_data ? $image_data[0] : wc_placeholder_img_src( 'woocommerce_thumbnail' );
$image_width  = $image_data ? absint( $image_data[1] ) : 0;
$image_height = $image_data ? absint( $image_data[2] ) : 0;
if ( ! $image_id && function_exists( 'wc_get_image_size' ) ) {
	$placeholder_dimensions = wc_get_image_size( 'woocommerce_thumbnail' );
	$image_width             = absint( $placeholder_dimensions['width'] ?? 0 );
	$image_height            = absint( $placeholder_dimensions['height'] ?? 0 );
}
$image_srcset  = $image_id ? wp_get_attachment_image_srcset( $image_id, 'jluxe-uncropped-480' ) : '';
if ( $image_id && ! $image_srcset ) {
	// برای رسانه‌های قدیمی تا قبل از ساخت سایز جدید، srcset پیشین را حفظ کن.
	$image_srcset = wp_get_attachment_image_srcset( $image_id, 'large' );
}
/*
 * `sizes` باید عرضِ واقعیِ خودِ تصویر را (نه عرضِ تقریبیِ کل کارت) توصیف
 * کند. این template هم در گریدهایِ قابل‌تنظیمِ صفحهٔ اصلی/آرشیو و هم در
 * کاروسل‌هایِ ۱۶۰/۱۹۰/۳۰۰px استفاده می‌شود؛ مقدارِ ثابتِ قبلی تا ۱۸۰px
 * اعلام می‌کرد و در کارتِ ۳۰۰px دسکتاپ باعث انتخابِ کاندیدِ کم‌عرض‌تر از
 * فضای واقعیِ ۲۶۶px تصویر می‌شد.
 *
 * رندرکنندهٔ صفحهٔ اصلی اندازهٔ دقیقِ همان گرید/کاروسل را موقتاً می‌فرستد.
 * در آرشیو، از ستون‌های واقعیِ تنظیم‌شدهٔ فروشگاه استفاده می‌کنیم؛ در
 * سایرِ loopها هم برآورد بر پایهٔ همان تنظیماتِ ستون‌بندی انجام می‌شود.
 */
$jluxe_is_catalog_context = ( function_exists( 'is_shop' ) && is_shop() )
	|| ( function_exists( 'is_product_category' ) && is_product_category() )
	|| ( function_exists( 'is_product_taxonomy' ) && is_product_taxonomy() )
	|| ( function_exists( 'is_search' ) && is_search() );
$jluxe_card_sizes_override = $GLOBALS['jluxe_product_card_image_sizes'] ?? '';
if ( ! is_string( $jluxe_card_sizes_override ) || '' === trim( $jluxe_card_sizes_override ) ) {
	$jluxe_shop_columns_mobile  = function_exists( 'jluxe_get_setting' ) ? (int) jluxe_get_setting( 'shop.columns_mobile', 2 ) : 2;
	$jluxe_shop_columns_tablet  = function_exists( 'jluxe_get_setting' ) ? (int) jluxe_get_setting( 'shop.columns_tablet', 3 ) : 3;
	$jluxe_shop_columns_desktop = function_exists( 'jluxe_get_setting' ) ? (int) jluxe_get_setting( 'shop.columns_desktop', 4 ) : 4;
	$jluxe_shop_tablet_break    = $jluxe_is_catalog_context ? 600 : 640;

	$jluxe_card_sizes_override = function_exists( 'jluxe_product_card_grid_image_sizes' )
		? jluxe_product_card_grid_image_sizes(
			$jluxe_shop_columns_mobile,
			$jluxe_shop_columns_tablet,
			$jluxe_shop_columns_desktop,
			false,
			$jluxe_shop_tablet_break
		)
		: '100vw';
}
$image_sizes = $image_id ? $jluxe_card_sizes_override : '';
/*
 * اخطارِ واقعیِ Lighthouse («Improve image delivery»): این تصویر نه srcset
 * داشت (یعنی موبایل هم همون فایلِ اندازه‌ی ثابتِ دسکتاپ رو دانلود می‌کرد)
 * نه eager/lazy درست تفکیک شده بود — هر عکسِ کارتِ محصول، حتی اولین/
 * دومینِ گرید (که تقریباً همیشه بالای صفحه‌ن و می‌تونن خودِ LCP باشن)،
 * لِیزی بود؛ لیزی‌کردنِ عکسِ LCP دقیقاً همون چیزیه که LCP رو بدتر می‌کنه.
 *
 * باگِ واقعیِ گزارش‌شده (رگرسیونِ جدی — LCP از ۳.۹s به ۱۹.۸s پرید): این‌جا
 * قبلاً `static $i = 0;` مستقیم توی همین فایل (نه توی یک تابع) بود. چون
 * این تمپلیت با wc_get_template_part() → include (نه include_once) برای
 * هر محصول جداگانه include می‌شه، static در سطحِ بالای یک فایل (نه داخلِ
 * تابع) بینِ include-های جدا پایدار نمی‌مونه — هر بار از نو صفر می‌شه و
 * بلافاصله ۱ می‌شه، یعنی «فقط کارتِ اول» در واقع «همه‌ی کارت‌ها» می‌شد:
 * ده‌ها عکسِ fetchpriority=high هم‌زمان، دقیقاً برعکسِ هدف. راه‌حل: شمارشگر
 * به یک تابعِ واقعی (jluxe_next_product_card_index در inc/woocommerce.php)
 * منتقل شد — static داخلِ تابع، برخلافِ static در فایل، بینِ فراخوانی‌های
 * مختلفِ همون تابع در طولِ یک درخواست واقعاً پایدار می‌مونه.
 */
$jluxe_card_render_count      = function_exists( 'jluxe_next_product_card_index' ) ? jluxe_next_product_card_index() : 999;
$jluxe_card_is_eager          = $jluxe_card_render_count <= 4;
$jluxe_card_is_lcp_candidate  = $jluxe_is_catalog_context && 1 === $jluxe_card_render_count;
$jluxe_card_item_class        = isset( $GLOBALS['jluxe_product_card_item_class'] ) && is_string( $GLOBALS['jluxe_product_card_item_class'] )
	? trim( $GLOBALS['jluxe_product_card_item_class'] )
	: '';

// JLuxe Theme → کارت محصول (نسبت تصویر/نمایش امتیاز و بج‌ها). قبلاً فقط
// دو حالت بود (مربع/عمودیِ ۴:۵) — طبقِ درخواستِ کاربر «فقط نباید مربع
// باشه»، یک حالتِ سومِ ۳:۴ («classic») هم اضافه شد.
$jluxe_ratio_map = array(
	'square'  => 'aspect-square',
	'classic' => 'aspect-[3/4]',
	'portrait' => 'aspect-[4/5]',
);
$jluxe_pc       = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings()['product_card'] : array();
$jluxe_card_variant = 'premium' === ( $jluxe_pc['variant'] ?? 'current' ) ? 'premium' : 'current';
$jluxe_ratio    = $jluxe_ratio_map[ $jluxe_pc['image_ratio'] ?? 'square' ] ?? $jluxe_ratio_map['square'];
$jluxe_show_rating = $jluxe_pc['show_rating'] ?? true;
$jluxe_show_sale   = $jluxe_pc['show_sale_badge'] ?? true;
$jluxe_show_stock  = $jluxe_pc['show_stock_badge'] ?? true;
$jluxe_card_swatches = array();
$jluxe_card_swatches_more = 0;
if ( ! empty( $jluxe_pc['show_color_swatches'] ) && function_exists( 'jluxe_product_color_swatch_options' ) ) {
	$jluxe_all_color_swatches = jluxe_product_color_swatch_options( $product );
	$jluxe_card_swatches = array_slice( $jluxe_all_color_swatches, 0, 4 );
	$jluxe_card_swatches_more = max( 0, count( $jluxe_all_color_swatches ) - count( $jluxe_card_swatches ) );
}
$jluxe_price_style = ! empty( $jluxe_pc['price_color'] ) ? ' style="color:' . esc_attr( $jluxe_pc['price_color'] ) . '"' : '';
$jluxe_stock_color = isset( $jluxe_pc['in_stock_color'] ) ? sanitize_hex_color( $jluxe_pc['in_stock_color'] ) : '';
$jluxe_stock_style = $jluxe_stock_color ? ' style="background-color:' . esc_attr( $jluxe_stock_color ) . '"' : '';
/*
 * نگاشتِ گردیِ گوشه‌ها (تنظیمِ «کارت محصول» → گردی گوشه‌ها) — طبقِ درخواستِ
 * صریحِ کاربر («دور عکسا گرد بشه مثل کارت») جعبه‌ی تصویر دیگه یک گردیِ
 * کوچیک‌ترِ جداگونه نداره؛ چون تصویر حالا (بدونِ padding/margin اضافه‌ی
 * بیرونی) درست لبه‌به‌لبه‌ی بالای کارت می‌شینه، فقط دو گوشه‌ی بالاییش
 * دقیقاً هم‌اندازه‌ی خودِ کارت گرد می‌شن (rounded-t-*).
 */
/*
 * کلیدِ جدید 'image_inner' — طبقِ درخواستِ کاربر («گوشه‌ی خودِ عکس هم
 * کمی گرد بشه، شبیهِ خودِ کادر») چون جعبه‌ی عکس ۱۶px پدینگ (p-4) داره،
 * خودِ <img> از لبه‌های گردِ جعبه فاصله داره و گوشه‌های کاملاً تیزش کنارِ
 * اون فاصله عجیب به نظر می‌رسید. یک گردیِ کوچیک‌تر (تقریباً نصفِ گردیِ
 * خودِ کارت) به خودِ عکس اضافه شده — نه هم‌اندازه‌ی کارت (که با اون فاصله‌ی
 * پدینگ منطقی نیست)، فقط هماهنگ‌تر از گوشه‌ی کاملاً تیز.
 */
$jluxe_radius_map = array(
	'sm' => array( 'card' => 'rounded-xl', 'image' => 'rounded-t-xl', 'image_inner' => 'rounded-lg' ),
	'md' => array( 'card' => 'rounded-2xl', 'image' => 'rounded-t-2xl', 'image_inner' => 'rounded-xl' ),
	'lg' => array( 'card' => 'rounded-[24px]', 'image' => 'rounded-t-[24px]', 'image_inner' => 'rounded-2xl' ),
);
$jluxe_radius   = $jluxe_radius_map[ $jluxe_pc['radius'] ?? 'lg' ] ?? $jluxe_radius_map['lg'];
// طبقِ درخواستِ صریحِ کاربر — گردیِ خودِ عکس (image_inner، مستقل از گردیِ
// کلیِ کارت) حالا یک سوییچِ جدا داره: 'sharp' یعنی گوشه‌های کاملاً تیز
// (بدونِ هیچ کلاسِ rounded-*)، خالی/'rounded' یعنی همون رفتارِ قبلی.
$jluxe_image_inner_class = ( 'sharp' === ( $jluxe_pc['image_corners'] ?? 'rounded' ) ) ? '' : $jluxe_radius['image_inner'];

?>
<li <?php wc_product_class( 'jluxe-product-card group relative flex flex-col ' . esc_attr( $jluxe_radius['card'] ) . ' border border-border bg-surface transition-[transform,color,background-color,border-color] duration-300 ' . $jluxe_card_item_class, $product ); ?> data-jluxe-product-card-variant="<?php echo esc_attr( $jluxe_card_variant ); ?>">
	<?php
	// گالری محصول (عکس‌های دیگه، غیر از تصویر شاخص) — با هاور (دسکتاپ) یا
	// لمس طولانی (موبایل) به‌صورت ردیف تامبنیل کوچیک پایین باکس تصویر
	// نشون داده می‌شه. فقط وقتی واقعاً محصول عکس اضافه داره رندر می‌شه.
	$jluxe_all_gallery_ids  = $product->get_gallery_image_ids();
	$jluxe_gallery_ids      = array_slice( $jluxe_all_gallery_ids, 0, 4 );
	$jluxe_gallery_overflow = max( 0, count( $jluxe_all_gallery_ids ) - 4 );
	?>
	<?php
	/*
	 * طبقِ درخواستِ صریحِ کاربر: دیگه bg-muted جدا نداره (پس‌زمینه‌ی گرادیانِ
	 * خودِ کارت — li.product بالاتر — از پشتِ تصویر دیده می‌شه، «کل بکگراند
	 * رو بکگراند کارت بگیره»)، بزرگ‌نماییِ هاور (group-hover:scale) حذف
	 * شده، و p-3ِ بیرونیِ قبلی هم حذف شده تا جعبه‌ی تصویر واقعاً لبه‌به‌لبه‌ی
	 * بالای کارت بشینه (باگِ گزارش‌شده‌ی «تصویر کمی بالا قرار داره» دقیقاً
	 * همین فاصله‌ی اضافه بود). به‌جای بزرگ‌نمایی، یک درخشِ اریبِ سریع/ملایمِ
	 * jluxe-card-shine (در globals.css، همون تکنیکِ لوگو ولی سریع‌تر و
	 * کم‌شدت‌تر و فقط با هاور) اضافه شده.
	 *
	 * باگِ واقعیِ بعدی («عکس باید بیاد پایین‌تر تا بزلِ چپ/راست/بالا برابر
	 * شه»): با اندازه‌گیریِ مستقیمِ زنده (getBoundingClientRect) روی سایتِ
	 * واقعی، فاصله‌ی بالا ۸px و پایین ۲۴px بود، در حالی که چپ/راست هرکدوم
	 * ۱۶px (خودِ p-4) — یعنی flex + items-center روی <a> این عکسِ size-full
	 * رو دقیقاً وسط‌چین نمی‌کرد (رفتارِ نامنظمِ محاسبه‌ی اندازه‌ی عنصرِ
	 * جایگزین/replaced-element با ارتفاعِ درصدی در فلکس).
	 *
	 * تلاشِ اولِ رفع (absolute inset-4 مستقیم روی خودِ <img>) هم کار نکرد —
	 * با زنده‌تست دوباره معلوم شد: مرورگرها برای عنصرِ جایگزین (replaced
	 * element مثلِ <img>) با position:absolute، حتی وقتی هر ۴ سمتِ inset
	 * ست شده باشه، بازم عرض/ارتفاع رو بر اساسِ اندازه‌ی ذاتی/طبیعی حساب
	 * می‌کنن، نه کِشش تا پرکردنِ فاصله‌ی بینِ inset ها (برخلافِ یک <div>
	 * معمولی که این کِشش براش تضمین‌شده‌ست) — نتیجه یک جابه‌جاییِ نامتقارنِ
	 * دیگه بود. راه‌حلِ درست: یک <div> ساده (نه replaced) بینِ <a> و <img>
	 * که خودش absolute inset-4 می‌گیره (این کِشش براش قابلِ‌اتکاست)، و
	 * <img> داخلش فقط size-full می‌گیره — الان ۱۶px از هر چهار طرف
	 * تضمین‌شده و یکسانه، روی هر نسبت‌تصویری، بدونِ وابستگی به رفتارِ
	 * فلکس یا الگوریتمِ اندازه‌گیریِ عنصرِ جایگزین.
	 */
	?>
	<div class="relative">
		<a data-jluxe-product-link href="<?php echo esc_url( get_permalink( $product->get_id() ) ); ?>" class="jluxe-card-shine relative flex aspect-square overflow-hidden <?php echo esc_attr( $jluxe_radius['image'] ); ?>">
			<div class="absolute inset-4 overflow-hidden <?php echo esc_attr( $jluxe_image_inner_class ); ?>">
				<img
					data-jluxe-card-main-img
					src="<?php echo esc_url( $image_url ); ?>"
					<?php if ( $image_width > 0 && $image_height > 0 ) : ?>width="<?php echo esc_attr( (string) $image_width ); ?>" height="<?php echo esc_attr( (string) $image_height ); ?>"<?php endif; ?>
					<?php if ( $image_srcset ) : ?>srcset="<?php echo esc_attr( $image_srcset ); ?>" sizes="<?php echo esc_attr( $image_sizes ); ?>"<?php endif; ?>
					alt="<?php echo esc_attr( function_exists( 'jluxe_attachment_alt_text' ) ? jluxe_attachment_alt_text( (int) $image_id, $product->get_name() ) : $product->get_name() ); ?>"
					<?php echo jluxe_lazy_attr( $jluxe_card_is_eager ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<?php // اولویت بالا فقط برای کارت اولِ آرشیو کاتالوگ است؛ صفحه اصلی/محصول تصویر LCP جداگانه دارد. ?>
					<?php echo $jluxe_card_is_lcp_candidate ? ' fetchpriority="high"' : ''; ?>
					<?php
					/*
					 * قاب همیشه مربع است؛ عکس با cover پر می‌شود و تنظیم‌های قدیمیِ
					 * image_ratio در پنل صرفاً برای سازگاری نگه داشته شده‌اند.
					 */
					?>
					class="size-full object-cover <?php echo esc_attr( $jluxe_image_inner_class ); ?><?php echo $out_of_stock ? ' opacity-60 grayscale' : ''; ?>"
				/>
			</div>

			<?php if ( $has_discount && $jluxe_show_sale ) : ?>
				<span class="jluxe-product-card-sale-badge absolute top-2 end-2 rounded-lg bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground"><?php echo esc_html( jluxe_fa_digits( $discount_pct ) ); ?>٪</span>
			<?php elseif ( $out_of_stock && $jluxe_show_stock ) : ?>
				<span class="absolute top-2 end-2 rounded-lg bg-muted-foreground/80 px-2 py-0.5 text-[11px] font-bold text-white">ناموجود</span>
			<?php else : ?>
				<span class="absolute top-2.5 start-2.5 size-2 rounded-full bg-success ring-2 ring-surface"<?php echo $jluxe_stock_style; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?> aria-hidden="true"></span>
			<?php endif; ?>

			<?php if ( ! empty( $jluxe_gallery_ids ) ) : ?>
				<div data-jluxe-card-thumbs class="pointer-events-none absolute inset-x-1.5 bottom-1.5 flex gap-1 opacity-0 transition-opacity duration-200">
					<?php foreach ( $jluxe_gallery_ids as $jluxe_gid ) :
						$jluxe_thumb_image = jluxe_get_responsive_attachment_image( (int) $jluxe_gid, 'jluxe-uncropped-96', '48px' );
						if ( empty( $jluxe_thumb_image['srcset'] ) && (int) ( $jluxe_thumb_image['width'] ?? 0 ) > 160 ) {
							// تا پیش از regenerate برای رسانه‌های قدیمی، اندازهٔ medium فعلی را نگه دار.
							$jluxe_thumb_image = jluxe_get_responsive_attachment_image( (int) $jluxe_gid, 'medium', '48px' );
						}
						$jluxe_thumb_url = ! empty( $jluxe_thumb_image['src'] ) ? $jluxe_thumb_image['src'] : wp_get_attachment_image_url( $jluxe_gid, 'medium' );
						$jluxe_full_url    = wp_get_attachment_image_url( $jluxe_gid, 'large' ) ?: wp_get_attachment_image_url( $jluxe_gid, 'full' );
						$jluxe_full_srcset = wp_get_attachment_image_srcset( $jluxe_gid, 'jluxe-uncropped-480' ) ?: wp_get_attachment_image_srcset( $jluxe_gid, 'large' );
						if ( ! $jluxe_thumb_url || ! $jluxe_full_url ) {
							continue;
						}
						?>
						<span data-jluxe-card-thumb data-full="<?php echo esc_url( $jluxe_full_url ); ?>"<?php if ( $jluxe_full_srcset ) : ?> data-srcset="<?php echo esc_attr( $jluxe_full_srcset ); ?>" data-sizes="<?php echo esc_attr( $image_sizes ); ?>"<?php endif; ?> class="size-8 shrink-0 overflow-hidden rounded-md border-2 border-white/90 bg-white/90 shadow-sm">
							<img src="<?php echo esc_url( $jluxe_thumb_url ); ?>"<?php echo jluxe_responsive_image_attributes( $jluxe_thumb_image ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><?php if ( ! empty( $jluxe_thumb_image['width'] ) && ! empty( $jluxe_thumb_image['height'] ) ) : ?> width="<?php echo absint( $jluxe_thumb_image['width'] ); ?>" height="<?php echo absint( $jluxe_thumb_image['height'] ); ?>"<?php endif; ?> alt="" class="size-full object-contain" loading="lazy" />
						</span>
					<?php endforeach; ?>
					<?php if ( $jluxe_gallery_overflow > 0 ) : ?>
						<span class="flex size-8 shrink-0 items-center justify-center rounded-md border-2 border-white/90 bg-black/60 text-caption font-medium text-white">+<?php echo esc_html( jluxe_fa_digits( $jluxe_gallery_overflow ) ); ?></span>
					<?php endif; ?>
				</div>
			<?php endif; ?>
			<?php if ( $jluxe_card_swatches ) : ?>
				<div class="jluxe-product-card-swatches" role="group" aria-label="<?php echo esc_attr( 'رنگ‌های ' . $product_name ); ?>">
					<?php foreach ( $jluxe_card_swatches as $swatch ) : ?>
						<?php if ( 'color' === $swatch['type'] ) : ?>
							<span role="img" title="<?php echo esc_attr( $swatch['label'] ); ?>" aria-label="<?php echo esc_attr( $swatch['label'] ); ?>" style="background-color:<?php echo esc_attr( $swatch['value'] ); ?>"></span>
						<?php elseif ( 'image' === $swatch['type'] ) : ?>
							<span role="img" title="<?php echo esc_attr( $swatch['label'] ); ?>" aria-label="<?php echo esc_attr( $swatch['label'] ); ?>"><img src="<?php echo esc_url( $swatch['value'] ); ?>" alt="" width="10" height="10" loading="lazy" decoding="async" /></span>
						<?php endif; ?>
					<?php endforeach; ?>
					<?php if ( $jluxe_card_swatches_more > 0 ) : ?><span class="jluxe-product-card-swatches__more" aria-hidden="true">+<?php echo esc_html( jluxe_fa_digits( $jluxe_card_swatches_more ) ); ?></span><?php endif; ?>
				</div>
			<?php endif; ?>
		</a>
	</div>

	<div class="flex flex-1 flex-col px-3 pb-3 md:px-4 md:pb-4">
		<?php $jluxe_card_heading = ( function_exists( 'is_front_page' ) && is_front_page() ) || ! $jluxe_is_catalog_context ? 'h3' : 'h2'; ?>
		<<?php echo esc_html( $jluxe_card_heading ); ?> class="jluxe-product-card-heading min-h-[40px]">
		<a href="<?php echo esc_url( get_permalink( $product->get_id() ) ); ?>" class="jluxe-product-card-title text-[13px] leading-5 line-clamp-2 break-words text-text-secondary hover:text-foreground">
			<?php echo esc_html( $product->get_name() ); ?>
		</a>
		</<?php echo esc_html( $jluxe_card_heading ); ?>>

		<?php
		// عنوان پیش از امتیاز می‌آید تا کارت در اسکن سریع، اول خود محصول را
		// معرفی کند. ردیف امتیاز همیشه ارتفاع ثابت دارد تا کارت‌های گرید
		// هم‌تراز بمانند؛ اگر امتیازی نیست فقط از دید مخفی می‌شود.
		$jluxe_show_rating_row = $jluxe_show_rating && $review_count > 0;
		?>
		<?php if ( $jluxe_show_rating_row ) : ?>
			<div class="mb-3 mt-1 flex min-h-[16px] items-center gap-1" role="img" aria-label="<?php echo esc_attr( sprintf( 'امتیاز %s از ۵ بر اساس %s دیدگاه', jluxe_fa_digits( number_format( $rating, 1, '.', '' ) ), jluxe_fa_digits( $review_count ) ) ); ?>">
				<?php echo jluxe_boom_star_row( $rating, 'size-3' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				<span aria-hidden="true" class="text-[10px] font-medium text-text-secondary"><?php echo esc_html( jluxe_fa_digits( number_format( $rating, 1, '.', '' ) ) ); ?></span>
				<span aria-hidden="true" class="text-[10px] text-text-muted">(<?php echo esc_html( jluxe_fa_digits( $review_count ) ); ?>)</span>
			</div>
		<?php else : ?>
			<div class="mb-3 mt-1 min-h-[16px]" aria-hidden="true"></div>
		<?php endif; ?>

		<div class="jluxe-product-card-footer">
			<div class="jluxe-product-card-price">
				<?php if ( null !== $card_current_price && (float) $card_current_price > 0 ) : ?><span class="jluxe-product-card-current-price text-[14px] font-semibold text-foreground md:text-[15px]"<?php echo $jluxe_price_style; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>><?php echo wp_kses_post( wc_price( $card_current_price ) ); ?></span><?php endif; ?>
				<?php if ( $has_discount ) : ?>
					<del class="jluxe-product-card-old-price text-[11px] text-text-muted line-through"><?php echo wp_kses_post( wc_price( $regular_price ) ); ?></del>
				<?php endif; ?>
			</div>

			<?php
			/*
			 * CTA در همهٔ اندازه‌ها دکمهٔ + فشرده است؛ زمینهٔ تیره در hover/press
			 * به رنگ اصلی فروشگاه درمی‌آید و آیکون می‌چرخد. aria-label نامِ
			 * دسترس‌پذیر را می‌دهد؛ تنوع quick-pick و افزودنِ AJAX دست‌نخورده‌اند.
			 */
			?>
			<a
				href="<?php echo esc_url( $out_of_stock || $is_variable ? get_permalink( $product->get_id() ) : $product->add_to_cart_url() ); ?>"
				aria-label="<?php echo esc_attr( $out_of_stock ? sprintf( 'مشاهدهٔ %s (ناموجود)', $product_name ) : ( $is_variable ? sprintf( 'انتخاب گزینه‌های %s', $product_name ) : sprintf( 'افزودن %s به سبد خرید', $product_name ) ) ); ?>"
				data-product_id="<?php echo esc_attr( $product->get_id() ); ?>"
				<?php echo ( $is_variable && ! $out_of_stock ) ? '' : 'data-quantity="1"'; ?>
				<?php echo ( $is_variable && ! $out_of_stock ) ? 'data-jluxe-quick-variant="' . esc_attr( $product->get_id() ) . '"' : ''; ?>
				class="jluxe-product-card-cta product_type_<?php echo esc_attr( $is_variable ? 'variable' : 'simple' ); ?> <?php echo $out_of_stock ? 'is-unavailable' : 'is-available'; ?> <?php echo ( ! $is_variable && ! $out_of_stock ) ? 'ajax_add_to_cart add_to_cart_button' : ''; ?>"
			>
				<svg class="jluxe-product-card-cta-icon size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="<?php echo $out_of_stock ? 'M5 12h14M13 6l6 6-6 6' : 'M12 5v14M5 12h14'; ?>"/></svg>
			</a>
		</div>
	</div>
</li>

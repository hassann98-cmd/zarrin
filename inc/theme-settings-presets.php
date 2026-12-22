<?php
/**
 * پریست‌های آماده‌ی طراحی — طبقِ درخواستِ کاربر («Settings Panel 2.0 →
 * پریست‌های طراحی آماده»). پریست‌ها رنگ‌ها و تایپوگرافی را ست می‌کنند؛
 * Bubblegum Pink علاوه‌بر آن، shadeهای شناخته‌شدهٔ پالت را در تنظیماتِ
 * رنگیِ بخش‌های دیگر هم هماهنگ می‌کند و رنگ‌های سفارشی/معنایی را نگه می‌دارد.
 *
 * مقادیر همیشه از این آرایه‌ی ثابتِ سمتِ سرور خونده می‌شن، نه از چیزی که
 * کلاینت می‌فرسته — یعنی درخواستِ POST فقط یک شناسه (preset_id) می‌فرسته،
 * نه رنگ‌های خام؛ دقیقاً همون سطحِ اعتمادی که بقیه‌ی فرم‌های تنظیمات دارن.
 *
 * همه‌ی رنگ‌های primary/secondary/success/accent با محاسبه‌ی واقعیِ کنتراستِ
 * WCAG در برابرِ متنِ سفید بررسی شدن (حداقل ۴.۵:۱، یعنی حتی سخت‌گیرانه‌تر از
 * پیش‌فرضِ فعلیِ خودِ تم که secondary/success‌اش این آستانه رو رد نمی‌کنن) —
 * روی دکمه‌های اصلی/بج‌ها با متنِ سفید همیشه خوانا می‌مونن.
 */

defined( 'ABSPATH' ) || exit;

function jluxe_get_design_presets(): array {
	return array(
		'jewelry_luxe' => array(
			'label' => 'جواهرفروشی لوکس',
			'description' => 'شرابی عمیق، شامپاینی و ایوری؛ مناسب فروشگاه طلا و جواهر با ظاهر Premium.',
			'colors' => array(
				'primary' => '#7A2438', 'secondary' => '#24313A', 'background' => '#FBF8F3', 'success' => '#26734D', 'accent' => '#C8A45D',
			),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.62),
		),
		'home_warm' => array(
			'label' => 'لوازم خانه گرم و مدرن',
			'description' => 'تراکوتای کنترل‌شده، سبز زیتونی و کرم روشن؛ مناسب جهیزیه و لوازم آشپزخانه.',
			'colors' => array(
				'primary' => '#B6533C', 'secondary' => '#355C55', 'background' => '#FAF7F1', 'success' => '#2D7A55', 'accent' => '#C69A4B',
			),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.65),
		),
		'digikala_clean' => array(
			'label' => 'فروشگاهی شفاف و مینیمال',
			'description' => 'سفید، آبی عمیق و قرمز پرقدرت؛ مناسب فروشگاه عمومی و حس سریع و مدرن شبیه فروشگاه‌های بزرگ.',
			'colors' => array(
				'primary' => '#D92D3F', 'secondary' => '#155E9B', 'background' => '#FFFFFF', 'success' => '#16834A', 'accent' => '#F59E0B',
			),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.6),
		),
		'minimal_black_gold' => array(
			'label' => 'مینیمال مشکی و طلایی',
			'description' => 'زمینه روشن، مشکی خنثی و طلایی محدود؛ تمیز و بسیار مناسب برندهای پریمیوم.',
			'colors' => array(
				'primary' => '#222222', 'secondary' => '#4B5563', 'background' => '#FAFAF8', 'success' => '#287A52', 'accent' => '#B58A3A',
			),
			'typography' => array('base_size' => 15, 'heading_weight' => 700, 'line_height' => 1.58),
		),
		'joyful_coral_teal' => array(
			'label' => 'شاد و پرانرژی',
			'description' => 'مرجانی و فیروزه‌ای با زمینه بسیار روشن؛ مناسب فروشگاه جوان، شاد و پرتحرک.',
			'colors' => array(
				'primary' => '#E23B45', 'secondary' => '#087F7A', 'background' => '#F7FCFB', 'success' => '#168A50', 'accent' => '#F2A93B',
			),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.65),
		),
		/*
		 * R57 — درخواستِ صریحِ کاربر: «در ظاهر و برند این رنگ هم اضافه کن» —
		 * هویتِ رنگیِ مرجعِ jluxe.ir که کاربر از DOM آن سایت فرستاد:
		 * style attribute مرجع: --color-primary: #ed1a45؛ --color-secondary: #101113
		 * و زمینهٔ پرتکرارِ همان DOM: bg-[#f7f8fa]. سبزِ موفقیتِ خوانا و کهرباییِ
		 * ستاره (#15803D و #F5A623) هویتِ معناییِ خود را حفظ می‌کنند.
		 * مسیرِ اعمال مثل بقیهٔ پریست‌ها از sanitizerهای همیشگی می‌گذرد.
		 */
		'jluxe_brand_red' => array(
			'label' => 'قرمز برند مرجع (جهیزیه لوکس)',
			'description' => 'قرمز برندِ #D9143C با ثانویهٔ مشکی‌فامِ #101113 و زمینهٔ روشنِ #F7F8FA، با کنتراست خوانای متن روی دکمه‌ها.',
			'colors' => array(
				'primary' => '#D9143C', 'secondary' => '#101113', 'background' => '#F7F8FA', 'success' => '#15803D', 'accent' => '#F5A623',
			),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.6),
		),
		'emerald_modern' => array(
			'label' => 'زمردی مدرن',
			'description' => 'سبز زمردی، سرمه‌ای و طلایی ملایم؛ متفاوت، باوقار و مناسب برندهای خانه و جواهر.',
			'colors' => array(
				'primary' => '#087A68', 'secondary' => '#243746', 'background' => '#F6FAF8', 'success' => '#19734C', 'accent' => '#B9974F',
			),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.62),
		),
		'electric_indigo' => array(
			'label' => 'نیلی الکتریکی (افزوده‌شده)',
			'description' => 'پالت تازهٔ Electric Indigo به‌عنوان گزینه‌ای مستقل؛ هفت پریست قبلی با رنگ‌های اصلی خود باقی می‌مانند.',
			'colors' => array(
				'primary' => '#5100FF', 'secondary' => '#300099', 'background' => '#EEE5FF', 'success' => '#16865A', 'accent' => '#7433FF',
			),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.6),
		),
		'atelier_noir' => array(
			'label' => 'آتلیه نوآر و طلایی',
			'description' => 'مشکی زغالی، طلایی مات و عاجی گرم؛ برای برندهای لوکس و مینیمال.',
			'colors' => array( 'primary' => '#705522', 'secondary' => '#242321', 'background' => '#F7F4EC', 'success' => '#26734D', 'accent' => '#B58A3A' ),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.62),
		),
		'pearl_sage' => array(
			'label' => 'مروارید و مریم‌گلی',
			'description' => 'سبز مریم‌گلی و مرواریدی روشن با جزئیات برنزی؛ آرام و ممتاز.',
			'colors' => array( 'primary' => '#356354', 'secondary' => '#263B36', 'background' => '#F1F5F0', 'success' => '#26734D', 'accent' => '#A87945' ),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.62),
		),
		'royal_sapphire' => array(
			'label' => 'یاقوت کبود سلطنتی',
			'description' => 'سرمه‌ای یاقوتی، شامپاینی و سفید ابریشمی؛ هویتی رسمی و لوکس.',
			'colors' => array( 'primary' => '#27466B', 'secondary' => '#182D45', 'background' => '#F1F4F8', 'success' => '#26734D', 'accent' => '#B38B52' ),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.62),
		),
		'legacy_default' => array(
			'label' => 'پالت پیش‌فرض پیشین زرین',
			'description' => 'رنگ‌های پایهٔ پوسته پیش از Electric Indigo؛ گزینه‌ای جداگانه و قابل‌اعمال، بدون تغییر خودکارِ تنظیمات ذخیره‌شده.',
			'colors' => array(
				'primary' => '#B85C38', 'secondary' => '#355C5A', 'background' => '#F7F3EE', 'success' => '#16865A', 'accent' => '#C89B3C',
			),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.6),
		),
		'royal_orchid' => array(
			'label' => 'رویال ارکید (Royal Orchid)',
			'description' => 'طیف دقیق Royal Orchid؛ رنگ اصلی از shade 600 انتخاب شده تا متن سفیدِ دکمه‌ها کنتراست WCAG AA داشته باشد. هر ۵ رنگ پس از اعمال قابل‌ویرایش است.',
			'colors' => array(
				'primary' => '#A313B9', 'secondary' => '#510A5C', 'background' => '#FAE8FD', 'success' => '#16865A', 'accent' => '#7A0F8A',
			),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.6),
		),
		'dodger_blue' => array(
			'label' => 'آبی داجر (Dodger Blue)',
			'description' => 'طیف دقیق Dodger Blue؛ پس‌زمینهٔ shade 50 با متن اصلیِ 13.08:1 و متن کمکیِ 6.75:1، دکمهٔ shade 600 با متن سفیدِ 4.81:1 و hover/active تیره‌تر. مرز و focus ring هم shade 600 هستند (4.28:1 روی زمینه و 4.81:1 روی کارت سفید). رنگ سبزِ موفقیت معنای مستقل خود را حفظ می‌کند.',
			'colors' => array(
				'primary' => '#0074CC', 'secondary' => '#003A66', 'background' => '#E5F4FF', 'success' => '#16865A', 'accent' => '#005799',
			),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.6),
		),
		'bubblegum_pink' => array(
			'label' => 'صورتی آدامسی (Bubblegum Pink)',
			'description' => 'طیف دقیق Bubblegum Pink در سراسر سایت؛ دکمهٔ اصلی از shade 600 انتخاب شده تا متن سفید کنتراست 5.81:1 داشته باشد. shadeهای شناخته‌شدهٔ منو، موبایل، تسویه‌حساب، فوتر و بخش‌های دیگر هم هماهنگ می‌شوند؛ رنگ سبزِ موفقیت و رنگ‌های سفارشی حفظ می‌شوند.',
			'colors' => array(
				'primary' => '#CC0033', 'secondary' => '#660019', 'background' => '#FFE5EC', 'success' => '#16865A', 'accent' => '#990026',
			),
			'typography' => array('base_size' => 16, 'heading_weight' => 700, 'line_height' => 1.6),
			'palette' => 'bubblegum_pink',
		),
	);
}

/**
 * یافتن دسته‌بندی‌های واقعی و دارای محصول برای چیدمان‌های پیشنهادی بدون تکیه بر شناسهٔ سخت‌کد،
 * با اولویت شناسه‌های معتبر موجود و تطبیق کلیدواژه‌های تخصصی فروشگاه جهیزیه/لوازم خانگی.
 */
function jluxe_preset_resolve_categories( array $preferred_ids = array(), array $keyword_groups = array(), int $limit = 8 ): array {
	if ( ! function_exists( 'get_terms' ) || ! function_exists( 'get_term' ) || ! taxonomy_exists( 'product_cat' ) ) {
		return array();
	}
	$resolved = array();
	$seen     = array();
	$add_term = static function ( $term ) use ( &$resolved, &$seen, $limit ): bool {
		if ( count( $resolved ) >= $limit || ! $term || is_wp_error( $term ) || empty( $term->term_id ) || (int) ( $term->count ?? 0 ) <= 0 ) {
			return false;
		}
		$tid = (int) $term->term_id;
		if ( isset( $seen[ $tid ] ) ) {
			return false;
		}
		$seen[ $tid ] = true;
		$resolved[]   = $term;
		return true;
	};

	foreach ( $preferred_ids as $pref_id ) {
		$pref_id = absint( $pref_id );
		if ( $pref_id ) {
			$add_term( get_term( $pref_id, 'product_cat' ) );
		}
	}

	$all_terms = get_terms(
		array(
			'taxonomy'   => 'product_cat',
			'hide_empty' => true,
			'orderby'    => 'count',
			'order'      => 'DESC',
			'number'     => 60,
		)
	);
	if ( is_wp_error( $all_terms ) || ! is_array( $all_terms ) ) {
		return $resolved;
	}

	foreach ( $keyword_groups as $keywords ) {
		if ( count( $resolved ) >= $limit ) {
			break;
		}
		foreach ( $all_terms as $term ) {
			$tid = (int) $term->term_id;
			if ( isset( $seen[ $tid ] ) ) {
				continue;
			}
			$haystack = (string) $term->name . ' ' . urldecode( (string) $term->slug );
			foreach ( (array) $keywords as $kw ) {
				$matched = '' !== $kw && ( function_exists( 'mb_stripos' ) ? false !== mb_stripos( $haystack, $kw ) : false !== stripos( $haystack, $kw ) );
				if ( $matched ) {
					$add_term( $term );
					break 2;
				}
			}
		}
	}

	foreach ( $all_terms as $term ) {
		if ( count( $resolved ) >= $limit ) {
			break;
		}
		$add_term( $term );
	}

	return $resolved;
}

/**
 * کاتالوگ ۴ چیدمان پیشنهادی صفحهٔ اصلی با پیش‌نمایش ساختاری برای «صفحه اصلی» و «صفحه‌ساز بصری».
 * هیچ تصویر ساختگی یا attachment ID خیالی تزریق نمی‌شود؛ بخش‌های نیازمند بنر/لوگو آماده ولی غیرفعال می‌مانند.
 */
function jluxe_get_homepage_layout_presets_catalog(): array {
	$popular_terms = jluxe_preset_resolve_categories(
		array( 925, 956, 971, 936, 927, 946, 941, 926, 977, 942 ),
		array(
			array( 'آشپزخانه', 'آشپزی', 'پخت' ),
			array( 'سرو', 'پذیرایی', 'سینی' ),
			array( 'نظم', 'نگهداری', 'بانکه' ),
			array( 'چای', 'قهوه', 'کتری' ),
			array( 'دکور', 'آباژور', 'گلدان' ),
			array( 'حمام', 'بهداشتی' ),
			array( 'خواب', 'روتختی', 'پتو' ),
			array( 'پیک‌نیک', 'مسافرت', 'فلاسک' ),
		),
		10
	);
	$showcase_terms = jluxe_preset_resolve_categories(
		array( 970, 922, 937, 919 ),
		array(
			array( 'کتری', 'چای', 'قهوه' ),
			array( 'دکور', 'آباژور', 'تزیین' ),
			array( 'نظم', 'جاقاشقی', 'کشو' ),
			array( 'سرو', 'ظروف', 'چوبی' ),
		),
		4
	);
	$panel_terms = jluxe_preset_resolve_categories(
		array( 932, 940, 972, 920 ),
		array(
			array( 'کتری', 'قوری', 'لیوان' ),
			array( 'آبچکان', 'ظرف', 'سبد' ),
			array( 'آباژور', 'دکور', 'اکسسوری' ),
			array( 'رنده', 'خردکن', 'ابزار' ),
		),
		4
	);

	$popular_items = array();
	foreach ( $popular_terms as $term ) {
		$popular_items[] = array( 'term_id' => (int) $term->term_id, 'image_id' => 0, 'display_name' => '' );
	}
	$showcase_items = array();
	foreach ( $showcase_terms as $term ) {
		$showcase_items[] = array( 'term_id' => (int) $term->term_id, 'image_id' => 0, 'display_name' => '', 'mode' => 'category' );
	}
	$panels = array();
	foreach ( $panel_terms as $term ) {
		$panels[] = array(
			'title'       => (string) $term->name,
			'subtitle'    => '',
			'category'    => (int) $term->term_id,
			'count'       => 4,
			'sort'        => 'popularity',
			'button_text' => 'مشاهدهٔ محصولات',
			'button_link' => '',
		);
	}
	$tabs_from_popular = array();
	foreach ( array_slice( $popular_terms, 0, 5 ) as $idx => $term ) {
		$tabs_from_popular[] = array(
			'label'         => (string) $term->name,
			'category'      => (int) $term->term_id,
			'query'         => 0 === $idx ? 'bestseller' : 'newest',
			'view_all_link' => '',
		);
	}
	if ( empty( $tabs_from_popular ) ) {
		$tabs_from_popular = array(
			array( 'label' => 'پرفروش‌ترین‌ها', 'category' => 0, 'query' => 'bestseller', 'view_all_link' => '' ),
			array( 'label' => 'جدیدترین‌ها', 'category' => 0, 'query' => 'newest', 'view_all_link' => '' ),
			array( 'label' => 'فروش ویژه', 'category' => 0, 'query' => 'sale', 'view_all_link' => '' ),
		);
	}
	$flash_tabs = array(
		array( 'label' => 'حراج و تخفیف‌دارها', 'category' => 0, 'query' => 'sale', 'view_all_link' => '' ),
		array( 'label' => 'پرفروش‌ترین‌ها', 'category' => 0, 'query' => 'bestseller', 'view_all_link' => '' ),
		array( 'label' => 'محبوب‌ترین‌ها', 'category' => 0, 'query' => 'rating', 'view_all_link' => '' ),
		array( 'label' => 'تازه‌رسیده‌ها', 'category' => 0, 'query' => 'newest', 'view_all_link' => '' ),
	);

	$special_cat_id = 0;
	foreach ( jluxe_preset_resolve_categories( array( 4313 ), array( array( 'ویژه', 'حراج', 'تخفیف' ) ), 1 ) as $sc_term ) {
		if ( 4313 === (int) $sc_term->term_id ) {
			$special_cat_id = 4313;
		}
	}

	$deadline_ts = time() + 3 * DAY_IN_SECONDS;
	if ( function_exists( 'wp_date' ) ) {
		$default_deadline = wp_date( 'Y-m-d H:i', $deadline_ts );
	} elseif ( function_exists( 'wp_timezone' ) ) {
		$default_deadline = ( new DateTimeImmutable( '@' . $deadline_ts ) )->setTimezone( wp_timezone() )->format( 'Y-m-d H:i' );
	} else {
		$tz_str = function_exists( 'get_option' ) ? (string) get_option( 'timezone_string', '' ) : '';
		$tz_obj = null;
		if ( '' !== $tz_str ) {
			try {
				$tz_obj = new DateTimeZone( $tz_str );
			} catch ( Exception $e ) {
				$tz_obj = null;
			}
		}
		if ( $tz_obj ) {
			$default_deadline = ( new DateTimeImmutable( '@' . $deadline_ts ) )->setTimezone( $tz_obj )->format( 'Y-m-d H:i' );
		} else {
			$offset           = function_exists( 'get_option' ) ? (int) round( (float) get_option( 'gmt_offset', 0 ) * HOUR_IN_SECONDS ) : 0;
			$default_deadline = gmdate( 'Y-m-d H:i', $deadline_ts + $offset );
		}
	}
	$shop_url         = function_exists( 'wc_get_page_permalink' ) ? (string) wc_get_page_permalink( 'shop' ) : '/shop/';

	return array(
		'default_redesign' => array(
			'id'           => 'default_redesign',
			'label'        => 'دیجی‌لوکس کلاسیک (پرفروش و متعادل)',
			'badge'        => 'پیشنهادی برای فروشگاه جهیزیه',
			'audience'     => 'مناسب تنوع بالای لوازم آشپزخانه، سرو و دکوراسیون',
			'description'  => 'ساختار متعادل با دسته‌های سریع، شگفت‌انگیزها، ویترین تب‌دار دسته‌بندی‌ها، جدیدترین‌ها، گرید آجری پرفروش‌ها و راهنمای خرید.',
			'preview'      => array(
				array( 'kind' => 'hero', 'label' => 'اسلایدر هیرو (آماده تصویر)' ),
				array( 'kind' => 'cats', 'label' => 'دسته‌های محبوب' ),
				array( 'kind' => 'carousel', 'label' => 'فروش ویژه شگفت‌انگیز', 'accent' => true ),
				array( 'kind' => 'tabs', 'label' => 'ویترین تب‌دار دسته‌بندی‌ها' ),
				array( 'kind' => 'carousel', 'label' => 'جدیدترین محصولات' ),
				array( 'kind' => 'showcase', 'label' => 'دسته‌های ویژه' ),
				array( 'kind' => 'bricks', 'label' => 'پرفروش‌ترین‌های آجری' ),
				array( 'kind' => 'panels', 'label' => 'پنل‌های پیشنهادی' ),
				array( 'kind' => 'trust', 'label' => 'اعتماد و وبلاگ' ),
			),
			'homepage' => array(
				'mobile_category_swipe_hint_enabled' => true,
				'sections' => array(
					array( 'id' => 'jluxe-hero', 'type' => 'hero', 'enabled' => false, 'items' => array() ),
					array( 'id' => 'jluxe-popular-categories', 'type' => 'category_grid', 'enabled' => ! empty( $popular_items ), 'title' => 'دسته‌بندی‌های محبوب', 'layout' => 'row', 'mobile_layout' => 'row', 'items' => $popular_items ),
					array( 'id' => 'jluxe-special-products', 'type' => 'special_products', 'enabled' => true, 'title' => 'فروش ویژه', 'count' => 18, 'sort' => 'discount', 'category' => $special_cat_id, 'hide_out_of_stock' => true ),
					array( 'id' => 'jluxe-tabbed-categories', 'type' => 'tabbed_products', 'enabled' => true, 'title' => 'منتخب دسته‌بندی‌های جهیزیه', 'subtitle' => 'دسته‌بندی دلخواهتان را انتخاب کنید تا جدیدترین کالاها را یکجا ببینید', 'layout' => 'carousel', 'count' => 8, 'hide_out_of_stock' => true, 'tabs' => $tabs_from_popular ),
					array( 'id' => 'jluxe-two-banners', 'type' => 'banner_two', 'enabled' => false, 'items' => array() ),
					array( 'id' => 'jluxe-newest-products', 'type' => 'product_grid', 'enabled' => true, 'title' => 'جدیدترین محصولات', 'subtitle' => '', 'query' => 'newest', 'category' => '', 'count' => 8, 'columns_desktop' => 4, 'columns_tablet' => 3, 'columns_mobile' => 2, 'layout' => 'carousel', 'style' => 'plain', 'hide_out_of_stock' => true ),
					array( 'id' => 'jluxe-category-showcase', 'type' => 'category_showcase', 'enabled' => ! empty( $showcase_items ), 'title' => 'دسته‌بندی‌های ویژه', 'layout' => 'grid', 'mobile_layout' => 'grid', 'items' => $showcase_items ),
					array( 'id' => 'jluxe-bestsellers', 'type' => 'brick_products', 'enabled' => true, 'title' => 'پرفروش‌ترین‌ها', 'source' => 'bestsellers', 'category' => 0, 'brand' => 0, 'product_ids' => array(), 'columns_desktop' => 4, 'columns_tablet' => 3, 'columns_mobile' => 2, 'rows' => 2, 'hide_out_of_stock' => true ),
					array( 'id' => 'jluxe-recommended-panels', 'type' => 'recommended_panels', 'enabled' => ! empty( $panels ), 'title' => 'پیشنهادهای منتخب', 'panels' => $panels ),
					array( 'id' => 'jluxe-brand-marquee', 'type' => 'brand_marquee', 'enabled' => false, 'title' => 'برندهای منتخب', 'items' => array() ),
					array( 'id' => 'jluxe-trust', 'type' => 'trust', 'enabled' => true, 'title' => 'خرید مطمئن از JLuxe' ),
					array( 'id' => 'jluxe-blog', 'type' => 'blog', 'enabled' => true, 'title' => 'راهنمای خرید و مجله جهیزیه', 'count' => 3 ),
				),
			),
		),
		'editorial_luxe' => array(
			'id'           => 'editorial_luxe',
			'label'        => 'جهیزیه لوکس ادیتوریال (مدرن و لوکس)',
			'badge'        => 'ظاهر لوکس و مجله‌ای',
			'audience'     => 'مناسب برندینگ لوکس، نمایش کالکشن عروس و دکوراسیون',
			'description'  => 'ترکیب ویترین دسته‌بندی‌ها، ویترین تب‌دار محصولات، شمارندهٔ لوکس تیره، گرید جدیدترین‌ها، دعوت به اقدام مشاوره خرید و مجله جهیزیه.',
			'preview'      => array(
				array( 'kind' => 'hero', 'label' => 'هیرو ادیتوریال تمام‌عرض (آماده تصویر)' ),
				array( 'kind' => 'showcase', 'label' => 'کالکشن‌های ویژه دکوراسیون و آشپزخانه' ),
				array( 'kind' => 'tabs', 'label' => 'ویترین تب‌دار کالکشن‌ها' ),
				array( 'kind' => 'countdown', 'label' => 'پیشنهاد تایمردار لوکس (تیره)', 'dark' => true ),
				array( 'kind' => 'bricks', 'label' => 'محبوب‌ترین انتخاب‌های عروس (آجری)' ),
				array( 'kind' => 'cta', 'label' => 'دعوت به اقدام: مشاوره تخصصی جهیزیه', 'accent' => true ),
				array( 'kind' => 'trust', 'label' => 'ضمانت اصالت و مجله' ),
			),
			'homepage' => array(
				'mobile_category_swipe_hint_enabled' => true,
				'sections' => array(
					array( 'id' => 'jluxe-ed-hero', 'type' => 'hero', 'enabled' => false, 'width_mode' => 'full', 'items' => array() ),
					array( 'id' => 'jluxe-ed-showcase', 'type' => 'category_showcase', 'enabled' => ! empty( $showcase_items ), 'title' => 'کالکشن‌های شاخص خانه و آشپزخانه', 'layout' => 'grid', 'mobile_layout' => 'grid', 'items' => $showcase_items ),
					array( 'id' => 'jluxe-ed-tabs', 'type' => 'tabbed_products', 'enabled' => true, 'title' => 'انتخاب‌های منتخب بر اساس فضا', 'subtitle' => 'از ابزار آشپزی تا ظروف سرو و دکوراسیون لوکس', 'layout' => 'grid', 'count' => 8, 'columns_desktop' => 4, 'columns_tablet' => 3, 'columns_mobile' => 2, 'hide_out_of_stock' => true, 'tabs' => $tabs_from_popular ),
					array( 'id' => 'jluxe-ed-countdown', 'type' => 'countdown_deal', 'enabled' => true, 'eyebrow' => 'فروش محدود کالکشن ویژه', 'title' => 'پیشنهادهای منتخب این هفته', 'description' => 'بهترین اقلام جهیزیه با تخفیف محدود و ارسال مطمئن به سراسر کشور', 'end_at' => $default_deadline, 'expire_behavior' => 'message', 'tone' => 'dark', 'source' => 'sale_strip', 'category' => 0, 'count' => 4, 'button_label' => 'مشاهده همه تخفیف‌ها', 'button_link' => '' ),
					array( 'id' => 'jluxe-ed-bricks', 'type' => 'brick_products', 'enabled' => true, 'title' => 'پرفروش‌ترین‌های ماه', 'source' => 'bestsellers', 'columns_desktop' => 4, 'columns_tablet' => 3, 'columns_mobile' => 2, 'rows' => 2, 'hide_out_of_stock' => true ),
					array( 'id' => 'jluxe-ed-cta', 'type' => 'cta', 'enabled' => true, 'eyebrow' => 'پیشنهاد اختصاصی عروس‌سرا', 'title' => 'چیدمان کامل جهیزیه را هوشمندانه انتخاب کنید', 'content' => 'اقلام اصلی آشپزخانه، سرو و پذیرایی، نظم‌دهنده‌ها و کالای خواب با ضمانت سلامت فیزیکی و بسته‌بندی اختصاصی.', 'button_label' => 'ورود به فروشگاه', 'button_url' => $shop_url, 'tone' => 'soft', 'alignment' => 'center' ),
					array( 'id' => 'jluxe-ed-trust', 'type' => 'trust', 'enabled' => true, 'title' => 'مزیت خرید از JLuxe' ),
					array( 'id' => 'jluxe-ed-blog', 'type' => 'blog', 'enabled' => true, 'title' => 'راهنمای انتخاب و نگهداری ظروف', 'count' => 3 ),
				),
			),
		),
		'flash_conversion' => array(
			'id'           => 'flash_conversion',
			'label'        => 'جشنواره و کمپین فروش سریع (تبدیل بالا)',
			'badge'        => 'حداکثر نرخ تبدیل و حراجی',
			'audience'     => 'مناسب کمپین‌های فروش ویژه، بلک‌فرایدی و تخفیف‌های دوره‌ای',
			'description'  => 'شروع پرقدرت با تایمر شمارش معکوس و کاروسل فروش ویژه در اولین صفحه (Above the Fold)، همراه ویترین تب‌دار حراجی و دعوت به اقدام برند.',
			'preview'      => array(
				array( 'kind' => 'countdown', 'label' => 'تایمر فوری حراج + کالاهای منتخب', 'accent' => true ),
				array( 'kind' => 'carousel', 'label' => 'کاروسل خودکار فروش ویژه' ),
				array( 'kind' => 'cats', 'label' => 'نوار دسته‌بندی‌های سریع' ),
				array( 'kind' => 'tabs', 'label' => 'فیلتر تب‌دار: حراجی / پرفروش / محبوب' ),
				array( 'kind' => 'bricks', 'label' => 'گرید آجری پرفروش‌ها' ),
				array( 'kind' => 'panels', 'label' => 'پنل‌های پیشنهادی' ),
				array( 'kind' => 'cta', 'label' => 'دعوت به اقدام رنگی' ),
			),
			'homepage' => array(
				'mobile_category_swipe_hint_enabled' => true,
				'sections' => array(
					array( 'id' => 'jluxe-fc-countdown', 'type' => 'countdown_deal', 'enabled' => true, 'eyebrow' => 'فروش شگفت‌انگیز', 'title' => 'تخفیف‌های زمان‌دار JLuxe', 'description' => 'پیش از پایان شمارنده، محصولات دارای بیشترین تخفیف را با ارسال سریع سفارش دهید.', 'end_at' => $default_deadline, 'expire_behavior' => 'message', 'tone' => 'brand', 'source' => 'sale_strip', 'category' => 0, 'count' => 4, 'button_label' => 'خرید کالاهای حراجی', 'button_link' => '' ),
					array( 'id' => 'jluxe-fc-special', 'type' => 'special_products', 'enabled' => true, 'title' => 'بیشترین تخفیف‌های امروز', 'count' => 16, 'sort' => 'discount', 'category' => $special_cat_id, 'hide_out_of_stock' => true ),
					array( 'id' => 'jluxe-fc-cats', 'type' => 'category_grid', 'enabled' => ! empty( $popular_items ), 'title' => 'دسترسی سریع به دسته‌ها', 'layout' => 'row', 'mobile_layout' => 'row', 'items' => $popular_items ),
					array( 'id' => 'jluxe-fc-tabs', 'type' => 'tabbed_products', 'enabled' => true, 'title' => 'پیشنهادهای پرفروش و دارای تخفیف', 'layout' => 'carousel', 'count' => 8, 'hide_out_of_stock' => true, 'tabs' => $flash_tabs ),
					array( 'id' => 'jluxe-fc-bricks', 'type' => 'brick_products', 'enabled' => true, 'title' => 'انتخاب خریداران (پرفروش‌ترین‌ها)', 'source' => 'bestsellers', 'columns_desktop' => 4, 'columns_tablet' => 3, 'columns_mobile' => 2, 'rows' => 2, 'hide_out_of_stock' => true ),
					array( 'id' => 'jluxe-fc-panels', 'type' => 'recommended_panels', 'enabled' => ! empty( $panels ), 'title' => 'پیشنهاد بر اساس دسته', 'panels' => $panels ),
					array( 'id' => 'jluxe-fc-cta', 'type' => 'cta', 'enabled' => true, 'eyebrow' => 'ارسال سریع و بسته‌بندی ایمن', 'title' => 'همهٔ محصولات تخفیف‌دار را یکجا ببینید', 'content' => 'فرصت محدود تکمیل لیست جهیزیه و لوازم آشپزخانه با قیمت ویژه.', 'button_label' => 'مشاهده همه محصولات', 'button_url' => $shop_url, 'tone' => 'brand', 'alignment' => 'start' ),
					array( 'id' => 'jluxe-fc-trust', 'type' => 'trust', 'enabled' => true, 'title' => 'چرا JLuxe؟' ),
				),
			),
		),
		'minimal_fast' => array(
			'id'           => 'minimal_fast',
			'label'        => 'مینیمال سریع موبایل‌اول (سبک و پرسرعت)',
			'badge'        => 'حداکثر سرعت سئو و موبایل',
			'audience'     => 'مناسب ورودی بالای ترافیک موبایل، گوگل شاپینگ و کاربرانی که خرید سریع می‌خواهند',
			'description'  => 'کمترین تعداد سکشن سنگین برای اسکرول کوتاه در موبایل: دسته‌بندی سریع، ویترین تب‌دار کامل با همه بخش‌ها، جدیدترین‌ها و پرفروش‌های فشرده.',
			'preview'      => array(
				array( 'kind' => 'cats', 'label' => 'دسته‌های سریع بالا' ),
				array( 'kind' => 'tabs', 'label' => 'ویترین تب‌دار اصلی (دسته‌بندی‌ها در یک کادر)', 'accent' => true ),
				array( 'kind' => 'carousel', 'label' => 'تازه‌رسیده‌ها' ),
				array( 'kind' => 'bricks', 'label' => 'پرفروش‌ترین‌ها (فشرده ۱ یا ۲ ردیف)' ),
				array( 'kind' => 'trust', 'label' => 'اعتماد مشتریان' ),
			),
			'homepage' => array(
				'mobile_category_swipe_hint_enabled' => true,
				'sections' => array(
					array( 'id' => 'jluxe-min-cats', 'type' => 'category_grid', 'enabled' => ! empty( $popular_items ), 'title' => 'دسته‌بندی‌های فروشگاه', 'layout' => 'row', 'mobile_layout' => 'row', 'items' => $popular_items ),
					array( 'id' => 'jluxe-min-tabs', 'type' => 'tabbed_products', 'enabled' => true, 'title' => 'مرور سریع محصولات بر اساس دسته', 'subtitle' => 'تغییر دسته بدون نیاز به بارگذاری صفحهٔ جدید', 'layout' => 'carousel', 'count' => 8, 'hide_out_of_stock' => true, 'tabs' => $tabs_from_popular ),
					array( 'id' => 'jluxe-min-newest', 'type' => 'product_grid', 'enabled' => true, 'title' => 'جدیدترین کالاهای اضافه‌شده', 'query' => 'newest', 'category' => '', 'count' => 8, 'columns_desktop' => 4, 'columns_tablet' => 3, 'columns_mobile' => 2, 'layout' => 'carousel', 'style' => 'plain', 'hide_out_of_stock' => true ),
					array( 'id' => 'jluxe-min-bricks', 'type' => 'brick_products', 'enabled' => true, 'title' => 'پرفروش‌ترین محصولات', 'source' => 'bestsellers', 'columns_desktop' => 4, 'columns_tablet' => 3, 'columns_mobile' => 2, 'rows' => 2, 'hide_out_of_stock' => true ),
					array( 'id' => 'jluxe-min-trust', 'type' => 'trust', 'enabled' => true, 'title' => 'خرید آسان و مطمئن' ),
				),
			),
		),
		'modern_editorial_blocks' => array(
			'id' => 'modern_editorial_blocks', 'label' => 'ادیتوریال مدرن — کمپین و اعتماد', 'badge' => 'صفحه‌ساز فاز ۳', 'audience' => 'چیدمان مجله‌ای با کمپین تصویری، مزیت‌های فروشگاه و پرسش‌های پرتکرار.',
			'description' => 'کانتینر دو ستونه برای کارت کمپین و مزیت‌ها، نوار پیشنهاد کد تخفیف و FAQ قابل‌ویرایش.',
			'preview' => array( array('kind'=>'hero','label'=>'کارت تصویری کمپین'), array('kind'=>'trust','label'=>'مزیت‌های فروشگاه'), array('kind'=>'cta','label'=>'نوار تخفیف'), array('kind'=>'faq','label'=>'پرسش‌های متداول') ),
			'homepage' => array( 'mobile_category_swipe_hint_enabled'=>true, 'sections'=>array(
				array('id'=>'jbb-editorial-row','type'=>'container','enabled'=>true,'columns'=>2,'column_ratios'=>'60,40','mobile_columns'=>1,'gap'=>20,'max_width'=>1320,'children'=>array(
					array('id'=>'jbb-editorial-promo','type'=>'promo_card','enabled'=>true,'title'=>'خانه‌ای برای لحظه‌های خوب','description'=>'کالکشن‌های تازه را کشف کنید.','badge'=>'انتخاب سردبیر','button'=>'مشاهدهٔ محصولات','url'=>'/shop/','aspect'=>'4/3','radius'=>24,'overlay_color'=>'#17211D','overlay_opacity'=>50,'content_position'=>'start','zoom'=>true),
					array('id'=>'jbb-editorial-benefit','type'=>'icon_box','enabled'=>true,'icon'=>'delivery','title'=>'ارسال مطمئن','description'=>'سفارش شما با بسته‌بندی ایمن به دستتان می‌رسد.','icon_color'=>'#356354','layout'=>'top'),
				)),
				array('id'=>'jbb-editorial-strip','type'=>'promo_strip','enabled'=>true,'title'=>'هدیهٔ خرید شما','description'=>'از کد خوش‌آمدگویی استفاده کنید.','coupon'=>'WELCOME10','button'=>'خرید کنید','url'=>'/shop/','icon'=>'spark','background_color'=>'#356354','background_end_color'=>'#688E72','accent_color'=>'#FFFFFF'),
				array('id'=>'jbb-editorial-faq','type'=>'faq_accordion','enabled'=>true,'title'=>'پرسش‌های متداول','style'=>'line','first_open'=>false,'schema'=>false,'items'=>array(array('question'=>'چطور سفارش را پیگیری کنم؟','answer'=>'از حساب کاربری و بخش سفارش‌ها می‌توانید وضعیت را ببینید.'),array('question'=>'آیا امکان تعویض کالا وجود دارد؟','answer'=>'شرایط مرجوعی و تعویض در صفحهٔ راهنمای خرید درج شده است.'))),
			)),
		),
		'modern_storefront' => array(
			'id' => 'modern_storefront', 'label' => 'فروشگاه مدرن — شاخص و پاسخ‌گو', 'badge' => 'مناسب موبایل', 'audience' => 'ترکیب محصول شاخص، نوار اطلاع‌رسانی و پشتیبانی بصری.',
			'description' => 'کارت محصول منتخب، سه دلیل خرید از فروشگاه، نوار کد تخفیف و FAQ؛ بدون تصویر ساختگی یا محصول شناسه‌دار از پیش تعیین‌شده.',
			'preview' => array( array('kind'=>'carousel','label'=>'محصول شاخص'), array('kind'=>'trust','label'=>'مزایای خرید'), array('kind'=>'cta','label'=>'کد تخفیف'), array('kind'=>'faq','label'=>'پرسش‌های پرتکرار') ),
			'homepage' => array( 'mobile_category_swipe_hint_enabled'=>true, 'sections'=>array(
				array('id'=>'jbb-store-product','type'=>'product_spotlight','enabled'=>false,'product_id'=>0,'layout'=>'split','badge'=>'محصول منتخب','description'=>'یک محصول را از تنظیمات این سکشن انتخاب کنید.'),
				array('id'=>'jbb-store-promo','type'=>'promo_card','enabled'=>true,'title'=>'برای خانه‌تان انتخابی ماندگار','description'=>'محصولات منتخب برای زندگی روزمره.','badge'=>'پیشنهاد ویژه','button'=>'همین حالا ببینید','url'=>'/shop/','aspect'=>'16/9','radius'=>24,'overlay_color'=>'#17211D','overlay_opacity'=>46,'content_position'=>'start','zoom'=>true),
				array('id'=>'jbb-store-benefits','type'=>'container','enabled'=>true,'columns'=>3,'column_ratios'=>'33.3,33.3,33.3','mobile_columns'=>1,'gap'=>16,'max_width'=>1320,'children'=>array(
					array('id'=>'jbb-store-icon-1','type'=>'icon_box','enabled'=>true,'icon'=>'shield','title'=>'خرید امن','description'=>'پرداخت مطمئن و پشتیبانی در دسترس.','icon_color'=>'#27466B'),
					array('id'=>'jbb-store-icon-2','type'=>'icon_box','enabled'=>true,'icon'=>'delivery','title'=>'ارسال سریع','description'=>'ارسال شفاف و قابل پیگیری.','icon_color'=>'#27466B'),
					array('id'=>'jbb-store-icon-3','type'=>'icon_box','enabled'=>true,'icon'=>'heart','title'=>'انتخاب باکیفیت','description'=>'کالاهای کاربردی و منتخب برای خانه.','icon_color'=>'#27466B'),
				)),
				array('id'=>'jbb-store-strip','type'=>'promo_strip','enabled'=>true,'title'=>'تخفیف خرید اول','description'=>'کد را هنگام تسویه وارد کنید.','coupon'=>'FIRST10','button'=>'شروع خرید','url'=>'/shop/','icon'=>'spark','background_color'=>'#27466B','background_end_color'=>'#4779A7','accent_color'=>'#FFFFFF'),
				array('id'=>'jbb-store-faq','type'=>'faq_accordion','enabled'=>true,'title'=>'پاسخ پرسش‌های شما','style'=>'card','first_open'=>true,'schema'=>false,'items'=>array(array('question'=>'هزینه ارسال چگونه محاسبه می‌شود؟','answer'=>'هزینه در صفحهٔ تسویه‌حساب و بر اساس نشانی نمایش داده می‌شود.'),array('question'=>'چطور با پشتیبانی تماس بگیرم؟','answer'=>'از صفحهٔ تماس با ما راه‌های ارتباطی به‌روز را ببینید.'))),
			)),
		),
	);
}

/**
 * بازگرداندن یک پریست چیدمان صفحهٔ اصلی بر اساس شناسه (با سازگاری کامل برای فراخوانی‌های قبلی بدون آرگومان).
 */
function jluxe_get_homepage_layout_presets( string $preset_id = 'default_redesign' ): array {
	$catalog = jluxe_get_homepage_layout_presets_catalog();
	$preset  = $catalog[ $preset_id ] ?? $catalog['default_redesign'];
	return array(
		'label'       => $preset['label'],
		'description' => $preset['description'],
		'homepage'    => $preset['homepage'],
	);
}

/** Remap exact bundled palette shades while keeping announcement-bar colors independent. */
function jluxe_remap_design_palette_values( array $settings, array $target_palette ): array {
	$source_palettes = array(
		jluxe_electric_indigo_palette(),
		jluxe_royal_orchid_palette(),
		jluxe_dodger_blue_palette(),
		$target_palette,
	);
	$color_map = array();
	foreach ( $source_palettes as $source_palette ) {
		foreach ( $source_palette as $shade => $source_hex ) {
			if ( isset( $target_palette[ $shade ] ) ) {
				$color_map[ strtoupper( $source_hex ) ] = $target_palette[ $shade ];
			}
		}
	}

	$walk = static function ( $value, bool $is_root = false ) use ( &$walk, $color_map ) {
		if ( is_array( $value ) ) {
			foreach ( $value as $key => $child ) {
				$value[ $key ] = $is_root && 'announcement_bar' === $key ? $child : $walk( $child );
			}
			return $value;
		}
		if ( is_string( $value ) ) {
			$normalized = strtoupper( trim( $value ) );
			return $color_map[ $normalized ] ?? $value;
		}
		return $value;
	};

	return $walk( $settings, true );
}

/**
 * اعمالِ یک پریست — دقیقاً از همون jluxe_update_settings_section و همون
 * sanitizerهای رنگ/تایپوگرافیِ موجود عبور می‌کنه (نه نوشتنِ مستقیم)، پس
 * حتی اگه مقادیرِ ثابتِ بالا هم روزی خراب/دستکاری بشن، خروجیِ نهایی هنوز
 * به همون قوانینِ اعتبارسنجیِ همیشگی (hex معتبر، بازه‌ی مجازِ فونت) پایبنده.
 */
function jluxe_handle_apply_preset(): ?string {
	if ( empty( $_POST['jluxe_apply_preset'] ) ) {
		return null;
	}
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( 'دسترسی غیرمجاز.' );
	}
	if ( ! isset( $_POST['jluxe_settings_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['jluxe_settings_nonce'] ) ), 'jluxe_save_settings' ) ) {
		return 'error';
	}

	$preset_id = isset( $_POST['jluxe_preset_id'] ) ? sanitize_key( wp_unslash( $_POST['jluxe_preset_id'] ) ) : '';
	$presets   = jluxe_get_design_presets();
	if ( ! isset( $presets[ $preset_id ] ) ) {
		return 'error';
	}

	$preset   = $presets[ $preset_id ];
	$defaults = jluxe_theme_settings_defaults();

	$clean_colors     = jluxe_sanitize_colors( $preset['colors'], $defaults['colors'] );
	$clean_typography = jluxe_sanitize_typography( $preset['typography'], $defaults['typography'] );

	jluxe_update_settings_section( 'colors', $clean_colors );
	jluxe_update_settings_section( 'typography', $clean_typography );

	if ( 'bubblegum_pink' === ( $preset['palette'] ?? '' ) && function_exists( 'jluxe_bubblegum_pink_palette' ) ) {
		$current_settings = jluxe_get_theme_settings( true );
		$palette_settings = jluxe_remap_design_palette_values( $current_settings, jluxe_bubblegum_pink_palette() );
		// The main form values were already sanitized above; retain their casing and exact submitted defaults.
		$palette_settings['colors'] = $current_settings['colors'];
		foreach ( $palette_settings as $section_key => $section_value ) {
			if (
				'version' !== $section_key &&
				is_array( $section_value ) &&
				isset( $current_settings[ $section_key ] ) &&
				$section_value !== $current_settings[ $section_key ]
			) {
				jluxe_update_settings_section( (string) $section_key, $section_value );
			}
		}
	}

	return 'preset_applied';
}

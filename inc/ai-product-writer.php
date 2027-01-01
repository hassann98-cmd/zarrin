<?php
/**
 * Zarrin AI Product Content & SEO/GEO Completion Studio
 *
 * Provides structured AI generation and safe WooCommerce CRUD persistence for
 * product descriptions, Rank Math PRO metadata, grouped technical specs,
 * product FAQ pairs, product tags, and featured image alt text—strictly
 * grounded in real product/store data without inventing measurements or claims.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const JLUXE_AI_WRITER_NONCE = 'jluxe_ai_product_writer';

/** Whether product-content generation is enabled in the AI assistant settings. */
function jluxe_ai_writer_product_content_enabled(): bool {
	$settings = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
	// Existing installs without this newly introduced key retain the prior enabled behavior.
	return (bool) ( $settings['ai_assistant']['product_content_enabled'] ?? true );
}

/** Collect grounded real product & store facts for AI generation (zero fabrication). */
function jluxe_ai_writer_collect_facts( ?WC_Product $product, string $title_override = '', string $extra_notes = '' ): array {
	$settings   = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
	$site_name  = trim( (string) ( $settings['identity']['site_name'] ?? '' ) );
	if ( '' === $site_name ) {
		$site_name = trim( (string) get_bloginfo( 'name' ) );
	}
	$custom_kb = trim( (string) ( $settings['ai_assistant']['custom_knowledge'] ?? '' ) );

	$has_returns = function_exists( 'jluxe_seo_get_returns_page_url' ) && '' !== jluxe_seo_get_returns_page_url();

	$facts = array(
		'store_name'          => $site_name,
		'store_url'           => home_url( '/' ),
		'store_knowledge'     => function_exists( 'jluxe_ai_clip' ) ? jluxe_ai_clip( $custom_kb, 1400 ) : jluxe_substr( $custom_kb, 0, 1400 ),
		'has_returns_policy'  => $has_returns,
		'name'                => trim( sanitize_text_field( $title_override ) ),
		'sku'                 => '',
		'type'                => 'simple',
		'price'               => '',
		'regular_price'       => '',
		'on_sale'             => false,
		'stock_status'        => '',
		'categories'          => array(),
		'brands'              => array(),
		'attributes'          => array(),
		'variations'          => array(),
		'dimensions'          => array(),
		'existing_tags'       => array(),
		'existing_seo'        => array(),
		'existing_short'      => '',
		'existing_description'=> '',
		'existing_specs'      => array(),
		'existing_faq'        => array(),
		'trust_badges'        => array(),
		'delivery_time'       => '',
		'admin_notes'         => trim( sanitize_textarea_field( $extra_notes ) ),
	);

	if ( ! $product instanceof WC_Product ) {
		return $facts;
	}

	$pid = (int) $product->get_id();
	if ( '' === $facts['name'] ) {
		$facts['name'] = trim( wp_strip_all_tags( (string) $product->get_name() ) );
	}
	$facts['sku']          = trim( (string) $product->get_sku() );
	$facts['type']         = (string) $product->get_type();
	$facts['stock_status'] = $product->is_in_stock() ? 'موجود در انبار' : 'ناموجود';

	$currency = function_exists( 'get_woocommerce_currency' ) ? get_woocommerce_currency() : 'IRT';
	$suffix   = 'IRT' === $currency ? ' تومان' : ' ' . $currency;
	$price    = $product->get_price();
	if ( '' !== $price && is_numeric( $price ) ) {
		$facts['price'] = number_format_i18n( (float) $price ) . $suffix;
	}
	$reg_price = $product->get_regular_price();
	if ( $product->is_on_sale() && '' !== $reg_price && is_numeric( $reg_price ) && (float) $reg_price > (float) $price ) {
		$facts['regular_price'] = number_format_i18n( (float) $reg_price ) . $suffix;
		$facts['on_sale']       = true;
	}

	if ( $product->is_type( 'variable' ) && method_exists( $product, 'get_children' ) ) {
		$var_list = array();
		foreach ( array_slice( (array) $product->get_children(), 0, 12 ) as $child_id ) {
			$child = wc_get_product( $child_id );
			if ( ! $child instanceof WC_Product || 'publish' !== get_post_status( $child_id ) ) {
				continue;
			}
			$v_attrs = array();
			foreach ( (array) $child->get_attributes() as $a_key => $a_val ) {
				if ( '' !== (string) $a_val ) {
					$v_attrs[] = wc_attribute_label( (string) $a_key, $product ) . ': ' . (string) $a_val;
				}
			}
			$v_price    = $child->get_price();
			$var_list[] = array(
				'options'  => implode( '، ', $v_attrs ),
				'price'    => ( '' !== $v_price && is_numeric( $v_price ) ) ? ( number_format_i18n( (float) $v_price ) . $suffix ) : '',
				'in_stock' => $child->is_in_stock(),
			);
		}
		$facts['variations'] = $var_list;
	}

	$cats = wc_get_product_terms( $pid, 'product_cat', array( 'fields' => 'names' ) );
	if ( is_array( $cats ) ) {
		$facts['categories'] = array_values( array_map( 'strval', $cats ) );
	}
	$tags = wc_get_product_terms( $pid, 'product_tag', array( 'fields' => 'names' ) );
	if ( is_array( $tags ) ) {
		$facts['existing_tags'] = array_values( array_map( 'strval', $tags ) );
	}
	if ( function_exists( 'jluxe_seo_get_brand_names' ) ) {
		$facts['brands'] = jluxe_seo_get_brand_names( $product );
	}

	$facts['existing_seo'] = array_filter(
		array(
			'focus_keyword' => trim( (string) ( get_post_meta( $pid, 'rank_math_focus_keyword', true ) ?: get_post_meta( $pid, '_yoast_wpseo_focuskw', true ) ) ),
			'title'         => trim( (string) ( get_post_meta( $pid, 'rank_math_title', true ) ?: get_post_meta( $pid, '_yoast_wpseo_title', true ) ?: get_post_meta( $pid, '_jluxe_seo_title', true ) ) ),
			'description'   => trim( (string) ( get_post_meta( $pid, 'rank_math_description', true ) ?: get_post_meta( $pid, '_yoast_wpseo_metadesc', true ) ?: get_post_meta( $pid, '_jluxe_seo_description', true ) ) ),
		),
		static fn( $v ): bool => '' !== $v
	);

	foreach ( (array) $product->get_attributes() as $attr ) {
		if ( ! is_a( $attr, 'WC_Product_Attribute' ) ) {
			continue;
		}
		$vals = $attr->is_taxonomy()
			? wc_get_product_terms( $pid, $attr->get_name(), array( 'fields' => 'names' ) )
			: $attr->get_options();
		$vals = array_values( array_filter( array_map( 'trim', array_map( 'strval', (array) $vals ) ) ) );
		if ( ! empty( $vals ) ) {
			$facts['attributes'][] = array(
				'name'   => wc_attribute_label( $attr->get_name(), $product ),
				'values' => $vals,
			);
		}
	}

	foreach ( array( 'weight' => 'وزن', 'length' => 'طول', 'width' => 'عرض', 'height' => 'ارتفاع' ) as $prop => $label ) {
		$getter = 'get_' . $prop;
		if ( method_exists( $product, $getter ) ) {
			$val = trim( (string) $product->$getter() );
			if ( '' !== $val ) {
				$facts['dimensions'][ $label ] = $val;
			}
		}
	}

	$facts['existing_short'] = trim( wp_strip_all_tags( (string) $product->get_short_description() ) );
	$raw_desc                = trim( wp_strip_all_tags( (string) $product->get_description() ) );
	$facts['existing_description'] = function_exists( 'jluxe_ai_clip' ) ? jluxe_ai_clip( $raw_desc, 1500 ) : jluxe_substr( $raw_desc, 0, 1500 );

	if ( function_exists( 'jluxe_get_product_advanced_attribute_groups' ) ) {
		$facts['existing_specs'] = jluxe_get_product_advanced_attribute_groups( $pid );
	}
	if ( function_exists( 'jluxe_get_product_faq_items' ) ) {
		$facts['existing_faq'] = array_slice( (array) jluxe_get_product_faq_items( $pid ), 0, 8 );
	}
	if ( 'yes' === get_post_meta( $pid, '_jluxe_badge_authenticity', true ) ) {
		$facts['trust_badges'][] = 'تضمین اصالت کالا';
	}
	if ( 'yes' === get_post_meta( $pid, '_jluxe_badge_warranty', true ) ) {
		$facts['trust_badges'][] = 'دارای ضمانت‌نامه';
	}
	if ( function_exists( 'jluxe_is_product_delivery_time_enabled' ) && function_exists( 'jluxe_get_product_delivery_time' ) && jluxe_is_product_delivery_time_enabled( $pid ) ) {
		$facts['delivery_time'] = trim( (string) jluxe_get_product_delivery_time( $pid ) );
	}

	return $facts;
}

/** Assess product SEO & GEO completeness for quick admin feedback. */
function jluxe_ai_writer_seo_health( WC_Product $product ): array {
	$pid        = (int) $product->get_id();
	$focus_kw   = trim( (string) ( get_post_meta( $pid, 'rank_math_focus_keyword', true ) ?: get_post_meta( $pid, '_yoast_wpseo_focuskw', true ) ) );
	$seo_title  = trim( (string) ( get_post_meta( $pid, 'rank_math_title', true ) ?: get_post_meta( $pid, '_yoast_wpseo_title', true ) ?: get_post_meta( $pid, '_jluxe_seo_title', true ) ) );
	$seo_desc   = trim( (string) ( get_post_meta( $pid, 'rank_math_description', true ) ?: get_post_meta( $pid, '_yoast_wpseo_metadesc', true ) ?: get_post_meta( $pid, '_jluxe_seo_description', true ) ) );
	$clean_text = static fn( string $html ): string => trim( html_entity_decode( wp_strip_all_tags( $html ), ENT_QUOTES | ENT_HTML5, 'UTF-8' ), " \t\n\r\0\x0B\xc2\xa0" );
	$short_desc = $clean_text( (string) $product->get_short_description() );
	$long_desc  = $clean_text( (string) $product->get_description() );
	$specs      = function_exists( 'jluxe_get_product_advanced_attribute_groups' ) ? jluxe_get_product_advanced_attribute_groups( $pid ) : array();
	$faqs       = function_exists( 'jluxe_get_product_faq_items' ) ? jluxe_get_product_faq_items( $pid ) : array();
	$img_id     = (int) $product->get_image_id();
	$img_alt    = $img_id ? trim( (string) get_post_meta( $img_id, '_wp_attachment_image_alt', true ) ) : '';

	$checks = array(
		array( 'key' => 'focus_keyword', 'label' => 'کلیدواژه کانونی', 'ok' => '' !== $focus_kw ),
		array( 'key' => 'seo_title', 'label' => 'عنوان سئو', 'ok' => '' !== $seo_title ),
		array( 'key' => 'seo_desc', 'label' => 'توضیح متا', 'ok' => '' !== $seo_desc ),
		array( 'key' => 'short_desc', 'label' => 'توضیح کوتاه', 'ok' => '' !== $short_desc ),
		array( 'key' => 'long_desc', 'label' => 'نقد و بررسی کامل', 'ok' => ( jluxe_strlen( $long_desc ) ) >= 120 ),
		array( 'key' => 'specs', 'label' => 'مشخصات فنی جدول', 'ok' => ! empty( $specs ) ),
		array( 'key' => 'faq', 'label' => 'FAQ محصول (GEO)', 'ok' => ! empty( $faqs ) ),
		array( 'key' => 'image_alt', 'label' => 'Alt تصویر شاخص', 'ok' => $img_id ? '' !== $img_alt : true ),
	);

	$done = 0;
	foreach ( $checks as $c ) {
		if ( ! empty( $c['ok'] ) ) {
			++$done;
		}
	}
	return array(
		'score'  => (int) round( ( $done / max( 1, count( $checks ) ) ) * 100 ),
		'done'   => $done,
		'total'  => count( $checks ),
		'checks' => $checks,
	);
}

/** Extract clean JSON object from a model text response (handles markdown code fences, BOM, and minor trailing commas). */
function jluxe_ai_writer_parse_json( string $raw ) {
	$text = trim( (string) preg_replace( '/^\xEF\xBB\xBF/', '', $raw ) );
	if ( preg_match( '/```(?:json)?\s*(\{.*\})\s*```/is', $text, $m ) ) {
		$text = trim( $m[1] );
	} else {
		$start = strpos( $text, '{' );
		$end   = strrpos( $text, '}' );
		if ( false !== $start && false !== $end && $end > $start ) {
			$text = substr( $text, $start, $end - $start + 1 );
		}
	}
	$decoded = json_decode( $text, true );
	if ( is_array( $decoded ) ) {
		return $decoded;
	}
	// Tolerate minor trailing commas before } or ] produced by some OpenAI-compatible gateways.
	$repaired = preg_replace( '/,\s*([}\]])/', '$1', $text );
	if ( is_string( $repaired ) && $repaired !== $text ) {
		$decoded = json_decode( $repaired, true );
		if ( is_array( $decoded ) ) {
			return $decoded;
		}
	}
	return new WP_Error( 'jluxe_ai_bad_json', 'خروجی هوش مصنوعی ساختار JSON معتبر نداشت؛ دوباره تلاش کنید یا توکن پاسخ را در تنظیمات AI افزایش دهید.' );
}

/** Validate and sanitize structured AI product writer output before returning or saving. */
function jluxe_ai_writer_sanitize_output( array $raw ): array {
	$clean_seo = array(
		'focus_keyword' => isset( $raw['seo']['focus_keyword'] ) && is_scalar( $raw['seo']['focus_keyword'] )
			? sanitize_text_field( (string) $raw['seo']['focus_keyword'] )
			: '',
		'title'         => isset( $raw['seo']['title'] ) && is_scalar( $raw['seo']['title'] )
			? sanitize_text_field( (string) $raw['seo']['title'] )
			: '',
		'description'   => isset( $raw['seo']['description'] ) && is_scalar( $raw['seo']['description'] )
			? sanitize_textarea_field( (string) $raw['seo']['description'] )
			: '',
	);

	$clean_specs = array();
	if ( isset( $raw['specs'] ) && is_array( $raw['specs'] ) ) {
		foreach ( array_slice( $raw['specs'], 0, 12 ) as $group ) {
			if ( ! is_array( $group ) ) {
				continue;
			}
			$g_title = isset( $group['title'] ) && is_scalar( $group['title'] ) ? sanitize_text_field( (string) $group['title'] ) : '';
			$g_items = array();
			if ( isset( $group['items'] ) && is_array( $group['items'] ) ) {
				foreach ( array_slice( $group['items'], 0, 25 ) as $row ) {
					if ( ! is_array( $row ) || ! isset( $row['label'], $row['value'] ) ) {
						continue;
					}
					$lbl = sanitize_text_field( (string) $row['label'] );
					$val = sanitize_text_field( (string) $row['value'] );
					if ( '' !== $lbl && '' !== $val ) {
						$g_items[] = array( 'label' => $lbl, 'value' => $val );
					}
				}
			}
			if ( ! empty( $g_items ) ) {
				$clean_specs[] = array(
					'title' => '' !== $g_title ? $g_title : 'مشخصات فنی',
					'items' => $g_items,
				);
			}
		}
	}

	$clean_faq = array();
	if ( isset( $raw['faq'] ) && is_array( $raw['faq'] ) ) {
		foreach ( array_slice( $raw['faq'], 0, 12 ) as $item ) {
			if ( ! is_array( $item ) || ! isset( $item['question'], $item['answer'] ) ) {
				continue;
			}
			$q = sanitize_text_field( (string) $item['question'] );
			$a = sanitize_textarea_field( (string) $item['answer'] );
			if ( '' !== $q && '' !== $a ) {
				$clean_faq[] = array( 'question' => $q, 'answer' => $a );
			}
		}
	}

	$clean_tags = array();
	if ( isset( $raw['tags'] ) && is_array( $raw['tags'] ) ) {
		foreach ( array_slice( $raw['tags'], 0, 10 ) as $tag ) {
			if ( ! is_scalar( $tag ) ) {
				continue;
			}
			$t = trim( sanitize_text_field( (string) $tag ) );
			if ( '' !== $t ) {
				$clean_tags[] = $t;
			}
		}
		$clean_tags = array_values( array_unique( $clean_tags ) );
	}

	return array(
		'short_description' => isset( $raw['short_description'] ) && is_scalar( $raw['short_description'] )
			? sanitize_textarea_field( wp_strip_all_tags( (string) $raw['short_description'] ) )
			: '',
		'description_html'  => isset( $raw['description_html'] ) && is_scalar( $raw['description_html'] )
			? wp_kses_post( (string) $raw['description_html'] )
			: '',
		'seo'               => $clean_seo,
		'specs'             => $clean_specs,
		'faq'               => $clean_faq,
		'tags'              => $clean_tags,
		'image_alt'         => isset( $raw['image_alt'] ) && is_scalar( $raw['image_alt'] )
			? sanitize_text_field( (string) $raw['image_alt'] )
			: '',
	);
}

/** Build grounded prompt & invoke active AI provider to draft product SEO + content JSON. */
function jluxe_ai_writer_generate_for_product( ?WC_Product $product, array $args ) {
	if ( ! function_exists( 'jluxe_call_ai_provider' ) || ! function_exists( 'jluxe_get_ai_api_key' ) ) {
		return new WP_Error( 'jluxe_ai_missing', 'ماژول دستیار هوش مصنوعی بارگذاری نشده است.' );
	}
	$all_settings = jluxe_get_theme_settings();
	$ai_settings  = (array) ( $all_settings['ai_assistant'] ?? array() );
	$api_key      = jluxe_get_ai_api_key();

	if ( '' === $api_key || '' === ( $ai_settings['provider'] ?? '' ) ) {
		return new WP_Error( 'jluxe_ai_not_configured', 'ارائه‌دهنده یا کلید API هوش مصنوعی هنوز در «زرین ← دستیار هوش مصنوعی» تنظیم نشده است.' );
	}

	$tone_map = array(
		'luxury_trust' => 'لوکس، محترمانه، مطمئن و حرفه‌ای متناسب با فروشگاه معتبر جهیزیه و لوازم خانه',
		'technical'    => 'تخصصی، دقیق و کاربردمحور با تمرکز بر جنس، ابعاد، کاربرد و نگهداری',
		'friendly'     => 'صمیمی، روان، راهنماگونه و قابل‌اعتماد برای تصمیم‌گیری سریع مشتری',
		'concise'      => 'کوتاه، مستقیم، بدون حاشیه و مناسب اسکن سریع موبایل',
	);
	$tone_key = isset( $args['tone'] ) && is_scalar( $args['tone'] ) ? sanitize_key( (string) $args['tone'] ) : 'luxury_trust';
	$tone_txt = $tone_map[ $tone_key ] ?? $tone_map['luxury_trust'];

	$allowed_sections = array( 'short_description', 'description', 'seo', 'specs', 'faq', 'tags', 'image_alt' );
	$requested        = array();
	foreach ( (array) ( $args['sections'] ?? $allowed_sections ) as $sec ) {
		$sec = sanitize_key( (string) $sec );
		if ( in_array( $sec, $allowed_sections, true ) ) {
			$requested[] = $sec;
		}
	}
	if ( empty( $requested ) ) {
		$requested = $allowed_sections;
	}

	$title_override = isset( $args['title'] ) && is_scalar( $args['title'] ) ? (string) $args['title'] : '';
	$extra_notes    = isset( $args['notes'] ) && is_scalar( $args['notes'] ) ? (string) $args['notes'] : '';
	$facts          = jluxe_ai_writer_collect_facts( $product, $title_override, $extra_notes );

	if ( '' === $facts['name'] ) {
		return new WP_Error( 'jluxe_ai_no_title', 'ابتدا نام محصول را وارد کنید تا هوش مصنوعی بر اساس آن محتوا بنویسد.' );
	}

	$system = implode( "\n", array(
		'تو متخصص ارشد سئو (Rank Math PRO)، GEO (بهینه‌سازی برای موتورهای پاسخ‌دهی هوش مصنوعی مانند ChatGPT و Google AI Overview) و کپی‌رایتر ارشد فروشگاه‌های معتبر ایرانی هستی.',
		'قوانین قطعی و غیرقابل نقض:',
		'1) فقط و منحصراً از داده‌های واقعی ارسال‌شده در JSON محصول (نام، دسته‌بندی، برند، قیمت، تخفیف، تنوع‌ها/رنگ/سایز، ویژگی‌ها، ابعاد، نشان‌های اعتماد، دانش فروشگاه و یادداشت مدیر) استفاده کن. هرگز عدد، ابعاد، ظرفیت، کشور سازنده، مدت گارانتی، جنس، برند یا رنگی که در داده‌ها نیست اختراع نکن.',
		'2) اگر مشخصه‌ای در داده‌ها ذکر نشده، در متن حرفه‌ای و کاربردی بنویس اما هرگز جای خالی را با عدد/جنس/گارانتی ساختگی پر نکن و در جدول specs ردیف حدسی نساز.',
		'3) لحن نوشتار: ' . $tone_txt . ' — طبیعی، خوانا، فارسی اصیل و انسانی (بدون عبارات کلیشه‌ای و ماشینی مثل «این محصول شگفت‌انگیز است» یا «در دنیای امروز»). به مشتری حس اطمینان و شفافیت بده.',
		'4) برای description_html فقط تگ‌های مجاز <p>, <h2>, <h3>, <ul>, <li>, <strong> را به‌کار ببر؛ هرگز <h1> یا style یا class یا اسکریپت ننویس. پاراگراف اول را طوری بنویس که یک‌جا چیستی کالا، کاربرد اصلی، جنس/ویژگی کلیدی ثبت‌شده و ارزش خرید آن را مستقیم و روشن بگوید (بهینه برای AI Overviews). سپس ۲ تا ۴ زیرتیتر <h2> مفید، فهرست مزایای واقعی <ul><li> و نکات انتخاب یا نگهداری بنویس.',
		'5) اصول Rank Math و GEO: اگر در product_facts.existing_seo.focus_keyword کلیدواژه کانونی هست و مرتبط به نام محصول است همان را مبنا بگیر یا دقیق‌ترین عبارت جستجوی خریداران ایرانی را بساز (۲ تا ۵ کلمه). کلیدواژه کانونی را طبیعی در عنوان سئو (ترجیحاً نیمهٔ اول)، متای توضیحات، پاراگراف اول، یکی از <h2>ها و alt تصویر بیاور. عنوان سئو ۵۰ تا ۶۰ کاراکتر جذاب و توضیح متا ۱۳۵ تا ۱۵۵ کاراکتر با دعوت به خرید و نام مزایای واقعی باشد.',
		'6) در FAQ فقط ۳ تا ۵ سوال واقعی که خریدار پیش از سفارش می‌پرسد بساز و پاسخ‌ها را کاملاً مستند به product_facts (مثلاً تنوع‌ها، ابعاد، نشان اصالت/گارانتی، زمان ارسال، شرایط بازگشت) بده.',
		'7) خروجی باید **فقط** یک شیء JSON خام و معتبر با ساختار زیر باشد (بدون هیچ متن یا توضیح اضافه قبل یا بعد از JSON). فقط بخش‌های فهرست requested_sections را کامل و دقیق پر کن و برای بخش‌هایی که در requested_sections نیستند، مقدار خالی ("" یا []) برگردان تا بودجه کامل صرف کیفیت بخش‌های درخواستی شود:',
		'{',
		'  "short_description": "توضیح کوتاهِ خوش‌خوان و ترغیب‌کننده در ۲ تا ۳ جملهٔ شفاف (بدون HTML)",',
		'  "description_html": "<h2>...</h2><p>...</p><h3>...</h3><ul><li>...</li></ul>...",',
		'  "seo": {',
		'    "focus_keyword": "کلیدواژه کانونی اصلی محصول به فارسی (۲ تا ۵ کلمه)",',
		'    "title": "عنوان سئوی ۵۰ تا ۶۰ کاراکتری شامل کلیدواژه کانونی و ارزش خرید",',
		'    "description": "توضیح متای ۱۳۵ تا ۱۵۵ کاراکتری با دعوت به خرید و اعتماد"',
		'  },',
		'  "specs": [ { "title": "مشخصات کلی", "items": [ { "label": "نام ویژگی", "value": "مقدار واقعی ثبت‌شده" } ] } ],',
		'  "faq": [ { "question": "سوال پرتکرار خریدار قبل از سفارش", "answer": "پاسخ دقیق و صادقانه بر اساس واقعیت محصول و فروشگاه" } ],',
		'  "tags": ["برچسب ۱", "برچسب ۲", "برچسب ۳", "برچسب ۴", "برچسب ۵"],',
		'  "image_alt": "متن جایگزین کوتاه، طبیعی و سئوشده تصویر محصول شامل کلیدواژه کانونی (حداکثر ۱۱۵ کاراکتر)"',
		'}',
	) );

	$user_payload = wp_json_encode(
		array(
			'requested_sections' => $requested,
			'product_facts'      => $facts,
		),
		JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
	);

	// Prepare isolated AI settings without tools & sufficient tokens for complete JSON (including reasoning headroom).
	$writer_settings                = $ai_settings;
	$writer_settings['tools']       = array();
	$writer_settings['max_tokens']  = max( 3600, min( 16000, (int) ( $ai_settings['max_tokens'] ?? 1800 ) ) );
	$writer_settings['temperature'] = min( 0.45, max( 0.1, (float) ( $ai_settings['temperature'] ?? 0.4 ) ) );
	if ( empty( $writer_settings['reasoning_effort'] ) || 'high' === $writer_settings['reasoning_effort'] ) {
		$writer_settings['reasoning_effort'] = 'low';
	}

	$reply = jluxe_call_ai_provider(
		$writer_settings,
		$api_key,
		$system,
		array( array( 'role' => 'user', 'content' => (string) $user_payload ) ),
		array()
	);

	if ( is_wp_error( $reply ) ) {
		return $reply;
	}

	$parsed = jluxe_ai_writer_parse_json( (string) $reply );
	if ( is_wp_error( $parsed ) ) {
		return $parsed;
	}

	return jluxe_ai_writer_sanitize_output( $parsed );
}

/** AJAX: Generate preview draft of product content, SEO, specs, FAQ, tags & image alt. */
function jluxe_ajax_ai_generate_product_content(): void {
	if ( ! jluxe_ai_writer_product_content_enabled() ) {
		wp_send_json_error( array( 'message' => 'تولید محتوای محصول با هوش مصنوعی از تنظیمات پوسته غیرفعال شده است.' ), 403 );
	}
	$nonce = isset( $_POST['nonce'] ) && is_scalar( $_POST['nonce'] ) ? sanitize_text_field( wp_unslash( (string) $_POST['nonce'] ) ) : '';
	if ( '' === $nonce || ! wp_verify_nonce( $nonce, JLUXE_AI_WRITER_NONCE ) ) {
		wp_send_json_error( array( 'message' => 'نشست ویرایش منقضی شده؛ صفحه را تازه‌سازی کنید.' ), 403 );
	}
	if ( ! current_user_can( 'edit_products' ) && ! current_user_can( 'manage_woocommerce' ) ) {
		wp_send_json_error( array( 'message' => 'دسترسی لازم برای ویرایش محصول را ندارید.' ), 403 );
	}

	$product_id = isset( $_POST['product_id'] ) ? absint( wp_unslash( (string) $_POST['product_id'] ) ) : 0;
	$product    = null;
	if ( $product_id > 0 ) {
		if ( ! current_user_can( 'edit_post', $product_id ) ) {
			wp_send_json_error( array( 'message' => 'اجازهٔ ویرایش این محصول را ندارید.' ), 403 );
		}
		$product = wc_get_product( $product_id );
		if ( ! $product instanceof WC_Product ) {
			wp_send_json_error( array( 'message' => 'محصول پیدا نشد.' ), 404 );
		}
	}

	$raw_sections = isset( $_POST['sections'] ) && is_array( $_POST['sections'] ) ? wp_unslash( $_POST['sections'] ) : array();
	$args         = array(
		'title'    => isset( $_POST['title'] ) && is_scalar( $_POST['title'] ) ? wp_unslash( (string) $_POST['title'] ) : '',
		'notes'    => isset( $_POST['notes'] ) && is_scalar( $_POST['notes'] ) ? wp_unslash( (string) $_POST['notes'] ) : '',
		'tone'     => isset( $_POST['tone'] ) && is_scalar( $_POST['tone'] ) ? wp_unslash( (string) $_POST['tone'] ) : 'luxury_trust',
		'sections' => $raw_sections,
	);

	$generated = jluxe_ai_writer_generate_for_product( $product, $args );
	if ( is_wp_error( $generated ) ) {
		wp_send_json_error( array( 'message' => $generated->get_error_message() ), 400 );
	}

	$response = array(
		'generated' => $generated,
	);
	if ( $product instanceof WC_Product ) {
		$response['health'] = jluxe_ai_writer_seo_health( $product );
	}
	wp_send_json_success( $response );
}
add_action( 'wp_ajax_jluxe_ai_generate_product_content', 'jluxe_ajax_ai_generate_product_content' );

/** AJAX: Persist selected/edited AI product sections safely using WooCommerce CRUD. */
function jluxe_ajax_ai_apply_product_content(): void {
	if ( ! jluxe_ai_writer_product_content_enabled() ) {
		wp_send_json_error( array( 'message' => 'اعمال محتوای تولیدشده با هوش مصنوعی از تنظیمات پوسته غیرفعال شده است.' ), 403 );
	}
	$nonce = isset( $_POST['nonce'] ) && is_scalar( $_POST['nonce'] ) ? sanitize_text_field( wp_unslash( (string) $_POST['nonce'] ) ) : '';
	if ( '' === $nonce || ! wp_verify_nonce( $nonce, JLUXE_AI_WRITER_NONCE ) ) {
		wp_send_json_error( array( 'message' => 'نشست ویرایش معتبر نیست.' ), 403 );
	}

	$raw_payload = isset( $_POST['payload'] ) && is_scalar( $_POST['payload'] ) ? (string) wp_unslash( $_POST['payload'] ) : '';
	$payload     = json_decode( $raw_payload, true );
	if ( ! is_array( $payload ) ) {
		wp_send_json_error( array( 'message' => 'ساختار داده ارسالی معتبر نیست.' ), 400 );
	}

	$product_id = absint( $payload['product_id'] ?? 0 );
	if ( $product_id < 1 || ! current_user_can( 'edit_post', $product_id ) ) {
		wp_send_json_error( array( 'message' => 'محصول معتبر نیست یا اجازهٔ ویرایش ندارید.' ), 403 );
	}
	$product = function_exists( 'wc_get_product' ) ? wc_get_product( $product_id ) : null;
	if ( ! $product instanceof WC_Product ) {
		wp_send_json_error( array( 'message' => 'محصول پیدا نشد.' ), 404 );
	}

	$apply = isset( $payload['apply'] ) && is_array( $payload['apply'] ) ? $payload['apply'] : array();
	$data  = jluxe_ai_writer_sanitize_output( isset( $payload['data'] ) && is_array( $payload['data'] ) ? $payload['data'] : array() );

	$updated_sections  = array();
	$preserve_existing = ! empty( $apply['preserve_existing'] );
	$html_is_empty     = static function ( string $html ): bool {
		if ( preg_match( '/<(?:img|video|iframe)\b/i', $html ) ) {
			return false;
		}
		$text = html_entity_decode( wp_strip_all_tags( $html ), ENT_QUOTES | ENT_HTML5, 'UTF-8' );
		return '' === trim( $text, " \t\n\r\0\x0B\xc2\xa0" );
	};

	if ( ! empty( $apply['short_description'] ) && '' !== trim( $data['short_description'] ) ) {
		if ( ! $preserve_existing || $html_is_empty( (string) $product->get_short_description() ) ) {
			$product->set_short_description( $data['short_description'] );
			$updated_sections[] = 'توضیح کوتاه';
		}
	}
	if ( ! empty( $apply['description'] ) && '' !== trim( $data['description_html'] ) ) {
		if ( ! $preserve_existing || $html_is_empty( (string) $product->get_description() ) ) {
			$product->set_description( $data['description_html'] );
			$updated_sections[] = 'نقد و بررسی کامل';
		}
	}
	if ( ! empty( $apply['faq'] ) && ! empty( $data['faq'] ) ) {
		$existing_faq = $product->get_meta( '_jluxe_product_faq_override_items', true );
		if ( ! $preserve_existing || empty( $existing_faq ) ) {
			$product->update_meta_data( '_jluxe_product_faq_override_items', $data['faq'] );
			$product->update_meta_data( '_jluxe_product_faq_override', '1' );
			$updated_sections[] = 'سوالات متداول محصول';
		}
	}
	if ( ! empty( $apply['specs'] ) && ! empty( $data['specs'] ) ) {
		$existing_specs = $product->get_meta( '_jluxe_product_advanced_attributes', true );
		if ( ! $preserve_existing || empty( $existing_specs ) ) {
			$product->update_meta_data( '_jluxe_product_advanced_attributes', $data['specs'] );
			$product->update_meta_data( '_jluxe_product_advanced_attributes_override', '1' );
			if ( function_exists( 'jluxe_sync_product_specifications_to_wc_attributes' ) ) {
				jluxe_sync_product_specifications_to_wc_attributes( $product, $data['specs'] );
			}
			$updated_sections[] = 'مشخصات فنی';
		}
	}

	try {
		$product->save();
	} catch ( Throwable $error ) {
		wp_send_json_error( array( 'message' => 'خطا در ذخیره محصول: ' . $error->getMessage() ), 500 );
	}

	if ( ! empty( $apply['tags'] ) && ! empty( $data['tags'] ) && taxonomy_exists( 'product_tag' ) ) {
		$existing_tags = $preserve_existing ? wp_get_object_terms( $product_id, 'product_tag', array( 'fields' => 'ids' ) ) : array();
		if ( ! $preserve_existing || ( is_array( $existing_tags ) && empty( $existing_tags ) ) ) {
			wp_set_object_terms( $product_id, $data['tags'], 'product_tag', false );
			$updated_sections[] = 'برچسب‌ها';
		}
	}

	if ( ! empty( $apply['seo'] ) ) {
		$seo           = $data['seo'];
		$preserve_seo  = $preserve_existing || ! empty( $apply['preserve_existing_seo'] );
		$seo_written   = false;
		$write_meta_if = static function ( string $meta_key, string $new_val ) use ( $product_id, $preserve_seo, &$seo_written ): void {
			if ( '' === $new_val ) {
				return;
			}
			if ( $preserve_seo && '' !== trim( (string) get_post_meta( $product_id, $meta_key, true ) ) ) {
				return;
			}
			update_post_meta( $product_id, $meta_key, $new_val );
			$seo_written = true;
		};
		{ // Rank Math standard post-meta keys are safe to persist even before plugin activation.
			$write_meta_if( 'rank_math_focus_keyword', $seo['focus_keyword'] );
			$write_meta_if( 'rank_math_title', $seo['title'] );
			$write_meta_if( 'rank_math_description', $seo['description'] );
		}
		if ( ! class_exists( 'RankMath\\Helper' ) && ! defined( 'RANK_MATH_VERSION' ) && ( class_exists( 'WPSEO_Options' ) || defined( 'WPSEO_VERSION' ) ) ) {
			$write_meta_if( '_yoast_wpseo_focuskw', $seo['focus_keyword'] );
			$write_meta_if( '_yoast_wpseo_title', $seo['title'] );
			$write_meta_if( '_yoast_wpseo_metadesc', $seo['description'] );
		} elseif ( ! class_exists( 'RankMath\\Helper' ) && ! defined( 'RANK_MATH_VERSION' ) ) {
			$write_meta_if( '_jluxe_seo_title', $seo['title'] );
			$write_meta_if( '_jluxe_seo_description', $seo['description'] );
		}
		if ( $seo_written ) {
			$updated_sections[] = 'تنظیمات سئو';
		}
	}

	if ( ! empty( $apply['image_alt'] ) && '' !== $data['image_alt'] ) {
		$thumb_id = (int) $product->get_image_id();
		if ( $thumb_id > 0 && current_user_can( 'edit_post', $thumb_id ) ) {
			$existing_alt = (string) get_post_meta( $thumb_id, '_wp_attachment_image_alt', true );
			if ( ! $preserve_existing || '' === trim( $existing_alt ) ) {
				update_post_meta( $thumb_id, '_wp_attachment_image_alt', $data['image_alt'] );
				$updated_sections[] = 'Alt تصویر شاخص';
			}
		}
	}

	clean_post_cache( $product_id );
	if ( function_exists( 'jluxe_purge_product_related_caches' ) ) {
		jluxe_purge_product_related_caches( $product_id );
	}
	if ( function_exists( 'jluxe_purge_llms_txt_cache' ) ) {
		jluxe_purge_llms_txt_cache();
	}

	$fresh_product = wc_get_product( $product_id );
	$result        = array(
		'message' => ! empty( $updated_sections )
			? ( 'بخش‌های انتخاب‌شده با موفقیت ذخیره شدند: ' . implode( '، ', $updated_sections ) )
			: 'تغییری برای ذخیره انتخاب نشده بود.',
		'health'  => $fresh_product instanceof WC_Product ? jluxe_ai_writer_seo_health( $fresh_product ) : array(),
	);
	if ( function_exists( 'jluxe_product_manager_product_payload' ) && $fresh_product instanceof WC_Product && in_array( $fresh_product->get_type(), array( 'simple', 'variable' ), true ) ) {
		$result['product'] = jluxe_product_manager_product_payload( $fresh_product, 1 );
	}
	wp_send_json_success( $result );
}
add_action( 'wp_ajax_jluxe_ai_apply_product_content', 'jluxe_ajax_ai_apply_product_content' );
/**
 * Lightweight admin bulk queue. Each authenticated AJAX call processes at most one
 * incomplete product, keeping request time bounded and content grounded in product facts.
 */
function jluxe_ai_writer_bulk_queue_ajax(): void {
	if ( ! jluxe_ai_writer_product_content_enabled() ) {
		wp_send_json_error( array( 'message' => 'تکمیل دسته‌ای محتوای محصول با هوش مصنوعی غیرفعال است.' ), 403 );
	}
	$nonce = isset( $_POST['nonce'] ) && is_scalar( $_POST['nonce'] ) ? sanitize_text_field( wp_unslash( (string) $_POST['nonce'] ) ) : '';
	if ( ! wp_verify_nonce( $nonce, JLUXE_AI_WRITER_NONCE ) || ( ! current_user_can( 'edit_products' ) && ! current_user_can( 'manage_woocommerce' ) ) ) wp_send_json_error( array( 'message' => 'دسترسی یا نشست معتبر نیست.' ), 403 );
	if ( empty( $_POST['clear_only'] ) && isset( $_POST['sections'] ) && ( ! is_array( $_POST['sections'] ) || empty( $_POST['sections'] ) ) ) wp_send_json_error( array( 'message' => 'حداقل یک بخش را برای تکمیل انتخاب کنید.' ), 400 );
	$lock = function_exists( 'jluxe_security_lock' ) ? jluxe_security_lock( 'ai_writer_bulk_queue', 300 ) : null;
	if ( function_exists( 'jluxe_security_lock' ) && ! $lock ) wp_send_json_error( array( 'message' => 'صف هم‌اکنون در حال پردازش است؛ لحظه‌ای دیگر تلاش کنید.' ), 409 );
	$response = array( 'done' => true, 'remaining' => 0 );
	try {
		if ( ! empty( $_POST['clear_only'] ) ) {
			update_option( 'jluxe_ai_writer_bulk_queue', array(), false );
			$response = array( 'done' => true, 'cleared' => true, 'remaining' => 0 );
		} else {
			$incoming = isset( $_POST['product_ids'] ) && is_array( $_POST['product_ids'] ) ? array_slice( array_values( array_unique( array_filter( array_map( 'absint', wp_unslash( $_POST['product_ids'] ) ) ) ) ), 0, 100 ) : array();
			$queue = get_option( 'jluxe_ai_writer_bulk_queue', array() );
			$queue = is_array( $queue ) ? array_values( array_unique( array_map( 'absint', $queue ) ) ) : array();
			if ( ! empty( $_POST['reset_queue'] ) ) $queue = array();
			$queue = array_values( array_unique( array_merge( $queue, $incoming ) ) );
			$allowed = array( 'short_description', 'description', 'seo', 'specs', 'faq' );
			$raw_sections = isset( $_POST['sections'] ) && is_array( $_POST['sections'] ) ? array_map( static fn( $section ): string => is_scalar( $section ) ? sanitize_key( (string) $section ) : '', wp_unslash( $_POST['sections'] ) ) : $allowed;
			$selected = array_values( array_intersect( $allowed, array_unique( $raw_sections ) ) );
			if ( empty( $selected ) && ! isset( $_POST['sections'] ) ) $selected = $allowed;
			$id = (int) array_shift( $queue );
			update_option( 'jluxe_ai_writer_bulk_queue', $queue, false );
			if ( ! $id ) {
				$response = array( 'done' => true, 'remaining' => 0 );
			} elseif ( ! current_user_can( 'edit_post', $id ) ) {
				$response = array( 'done' => empty( $queue ), 'failed' => true, 'product_id' => $id, 'message' => 'اجازهٔ ویرایش این محصول را ندارید.', 'remaining' => count( $queue ) );
			} else {
				$product = wc_get_product( $id );
				if ( ! $product instanceof WC_Product ) {
					$response = array( 'done' => empty( $queue ), 'skipped' => true, 'product_id' => $id, 'remaining' => count( $queue ) );
				} else {
					$missing = array();
					if ( in_array( 'short_description', $selected, true ) && '' === trim( wp_strip_all_tags( (string) $product->get_short_description() ) ) ) $missing[] = 'short_description';
					if ( in_array( 'description', $selected, true ) && '' === trim( wp_strip_all_tags( (string) $product->get_description() ) ) ) $missing[] = 'description';
					if ( in_array( 'seo', $selected, true ) && ( '' === trim( (string) get_post_meta( $id, 'rank_math_title', true ) ) || '' === trim( (string) get_post_meta( $id, 'rank_math_description', true ) ) || '' === trim( (string) get_post_meta( $id, 'rank_math_focus_keyword', true ) ) ) ) $missing[] = 'seo';
						$existing_specs = function_exists( 'jluxe_get_product_advanced_attribute_groups' ) ? (array) jluxe_get_product_advanced_attribute_groups( $id ) : array();
						$existing_specs_present = ! empty( $existing_specs ) || ! empty( get_post_meta( $id, '_jluxe_product_advanced_attributes', true ) ) || ! empty( get_post_meta( $id, '_jluxe_product_specs_export_snapshot', true ) ) || ! empty( get_post_meta( $id, '_product_attributes', true ) ) || ! empty( get_post_meta( $id, '_boom_advanced_attributes', true ) );
						if ( in_array( 'specs', $selected, true ) && ! $existing_specs_present ) $missing[] = 'specs';
					$existing_faq = function_exists( 'jluxe_get_product_faq_items' ) ? (array) jluxe_get_product_faq_items( $id ) : (array) get_post_meta( $id, '_jluxe_product_faq_override_items', true );
					if ( in_array( 'faq', $selected, true ) && empty( $existing_faq ) ) $missing[] = 'faq';
					if ( empty( $missing ) ) {
						$response = array( 'done' => empty( $queue ), 'skipped' => true, 'product_id' => $id, 'remaining' => count( $queue ) );
					} else {
						$generated = jluxe_ai_writer_generate_for_product( $product, array( 'sections' => $missing, 'tone' => 'luxury_trust' ) );
						if ( is_wp_error( $generated ) ) {
							$response = array( 'done' => empty( $queue ), 'failed' => true, 'message' => $generated->get_error_message(), 'product_id' => $id, 'remaining' => count( $queue ) );
						} else {
							$data = jluxe_ai_writer_sanitize_output( is_array( $generated ) ? $generated : array() );
							clean_post_cache( $id );
							$fresh_product = wc_get_product( $id );
							if ( $fresh_product instanceof WC_Product ) $product = $fresh_product;
							$specs_now = function_exists( 'jluxe_get_product_advanced_attribute_groups' ) ? (array) jluxe_get_product_advanced_attribute_groups( $id ) : array();
							$specs_now = $specs_now || ! empty( get_post_meta( $id, '_jluxe_product_advanced_attributes', true ) ) || ! empty( get_post_meta( $id, '_jluxe_product_specs_export_snapshot', true ) ) || ! empty( get_post_meta( $id, '_product_attributes', true ) ) || ! empty( get_post_meta( $id, '_boom_advanced_attributes', true ) );
							$faq_now = function_exists( 'jluxe_get_product_faq_items' ) ? (array) jluxe_get_product_faq_items( $id ) : array();
							$faq_now = $faq_now || ! empty( get_post_meta( $id, '_jluxe_product_faq_override_items', true ) ) || ! empty( get_post_meta( $id, '_jluxe_product_faq', true ) ) || ! empty( get_post_meta( $id, '_boom_product_faq', true ) );
							$changed = false;
						if ( in_array( 'short_description', $missing, true ) && '' !== $data['short_description'] && '' === trim( wp_strip_all_tags( (string) $product->get_short_description() ) ) ) { $product->set_short_description( $data['short_description'] ); $changed = true; }
						if ( in_array( 'description', $missing, true ) && '' !== $data['description_html'] && '' === trim( wp_strip_all_tags( (string) $product->get_description() ) ) ) { $product->set_description( $data['description_html'] ); $changed = true; }
						if ( $changed ) $product->save();
						if ( in_array( 'seo', $missing, true ) ) {
							foreach ( array( 'rank_math_title' => $data['seo']['title'], 'rank_math_description' => $data['seo']['description'], 'rank_math_focus_keyword' => $data['seo']['focus_keyword'] ) as $meta_key => $meta_value ) {
								if ( '' === trim( (string) get_post_meta( $id, $meta_key, true ) ) && '' !== trim( (string) $meta_value ) ) update_post_meta( $id, $meta_key, $meta_value );
							}
						}
						if ( in_array( 'specs', $missing, true ) && empty( $specs_now ) && ! empty( $data['specs'] ) ) {
							update_post_meta( $id, '_jluxe_product_advanced_attributes', $data['specs'] );
							update_post_meta( $id, '_jluxe_product_advanced_attributes_override', '1' );
							if ( method_exists( $product, 'update_meta_data' ) ) { $product->update_meta_data( '_jluxe_product_advanced_attributes', $data['specs'] ); $product->update_meta_data( '_jluxe_product_advanced_attributes_override', '1' ); $product->save(); }
							if ( function_exists( 'jluxe_sync_product_specifications_to_wc_attributes' ) ) jluxe_sync_product_specifications_to_wc_attributes( $product, $data['specs'] );
						}
						if ( in_array( 'faq', $missing, true ) && empty( $faq_now ) && ! empty( $data['faq'] ) ) {
							update_post_meta( $id, '_jluxe_product_faq_override_items', $data['faq'] );
							update_post_meta( $id, '_jluxe_product_faq_override', '1' );
						}
						clean_post_cache( $id );
						if ( function_exists( 'jluxe_purge_product_related_caches' ) ) jluxe_purge_product_related_caches( $id );
						$response = array( 'done' => empty( $queue ), 'processed' => $id, 'remaining' => count( $queue ) );
					}
				}
			}
		}
		}
	} finally {
		if ( is_array( $lock ) && function_exists( 'jluxe_security_unlock' ) ) jluxe_security_unlock( $lock );
	}
	wp_send_json_success( $response );
}

add_action( 'wp_ajax_jluxe_ai_writer_bulk_queue', 'jluxe_ai_writer_bulk_queue_ajax' );

/** Count and list public products missing content or any standard Rank Math field. */
function jluxe_ai_writer_bulk_candidates( bool $count_only = false ): array|int {
	global $wpdb;
	$condition = "p.post_type = 'product' AND p.post_status = 'publish' AND (
		TRIM(COALESCE(p.post_excerpt,'')) = '' OR TRIM(COALESCE(p.post_content,'')) = '' OR
		NOT EXISTS (SELECT 1 FROM {$wpdb->postmeta} rm1 WHERE rm1.post_id=p.ID AND rm1.meta_key='rank_math_title' AND TRIM(rm1.meta_value)<>'') OR
		NOT EXISTS (SELECT 1 FROM {$wpdb->postmeta} rm2 WHERE rm2.post_id=p.ID AND rm2.meta_key='rank_math_description' AND TRIM(rm2.meta_value)<>'') OR
		NOT EXISTS (SELECT 1 FROM {$wpdb->postmeta} rm3 WHERE rm3.post_id=p.ID AND rm3.meta_key='rank_math_focus_keyword' AND TRIM(rm3.meta_value)<>'') OR
		(NOT EXISTS (SELECT 1 FROM {$wpdb->postmeta} sm WHERE sm.post_id=p.ID AND sm.meta_key='_jluxe_product_advanced_attributes' AND sm.meta_value NOT IN ('','a:0:{}')) AND NOT EXISTS (SELECT 1 FROM {$wpdb->postmeta} se WHERE se.post_id=p.ID AND se.meta_key='_jluxe_product_specs_export_snapshot' AND se.meta_value NOT IN ('','a:0:{}','[]','{}')) AND NOT EXISTS (SELECT 1 FROM {$wpdb->postmeta} wa WHERE wa.post_id=p.ID AND wa.meta_key='_product_attributes' AND wa.meta_value NOT IN ('','a:0:{}'))) OR
		(NOT EXISTS (SELECT 1 FROM {$wpdb->postmeta} fm WHERE fm.post_id=p.ID AND fm.meta_key='_jluxe_product_faq_override_items' AND fm.meta_value NOT IN ('','a:0:{}')) AND NOT EXISTS (SELECT 1 FROM {$wpdb->postmeta} fl WHERE fl.post_id=p.ID AND fl.meta_key='_jluxe_product_faq' AND fl.meta_value NOT IN ('','a:0:{}')) AND NOT EXISTS (SELECT 1 FROM {$wpdb->postmeta} fb WHERE fb.post_id=p.ID AND fb.meta_key='_boom_product_faq' AND fb.meta_value NOT IN ('','a:0:{}')))
	)";
	if ( $count_only ) return (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$wpdb->posts} p WHERE {$condition}" );
	return array_map( 'intval', (array) $wpdb->get_col( "SELECT p.ID FROM {$wpdb->posts} p WHERE {$condition} ORDER BY p.ID ASC" ) );
}
function jluxe_ai_writer_register_bulk_page(): void {
	if ( ! jluxe_ai_writer_product_content_enabled() ) {
		return;
	}
	add_submenu_page( 'edit.php?post_type=product', 'تکمیل دسته‌ای با هوش مصنوعی', 'تکمیل دسته‌ای AI', 'edit_products', 'jluxe-ai-bulk-writer', 'jluxe_ai_writer_render_bulk_page' );
}
add_action( 'admin_menu', 'jluxe_ai_writer_register_bulk_page', 40 );
function jluxe_ai_writer_render_bulk_page(): void {
	if ( ! jluxe_ai_writer_product_content_enabled() ) {
		wp_die( 'تولید محتوای محصول با هوش مصنوعی غیرفعال است.' );
	}
	if ( ! current_user_can( 'edit_products' ) && ! current_user_can( 'manage_woocommerce' ) ) wp_die( 'دسترسی غیرمجاز.' );
	$count = (int) jluxe_ai_writer_bulk_candidates( true );
	?>
	<div class="wrap" dir="rtl" id="jluxe-ai-bulk-writer">
		<h1>تکمیل دسته‌ای محصولات با هوش مصنوعی</h1>
		<div style="max-width:820px;background:#fff;border:1px solid #dcdcde;border-radius:12px;padding:22px;margin-top:18px">
			<p>محصولات منتشرشده‌ای که توضیح کوتاه، توضیحات کامل یا یکی از متادیتاهای استاندارد Rank Math آن‌ها ناقص است شناسایی می‌شوند. تولید بر پایهٔ اطلاعات واقعی هر محصول انجام می‌شود و هر درخواست فقط یک محصول را پردازش می‌کند.</p>
			<p><strong>محصولات ناقص: <span id="jluxe-ai-bulk-total"><?php echo esc_html( number_format_i18n( $count ) ); ?></span></strong></p>
			<fieldset style="margin:16px 0"><legend><strong>بخش‌های تکمیل‌شونده</strong></legend>
				<label><input type="checkbox" name="jluxe-ai-bulk-sections[]" value="short_description" checked> توضیح کوتاه</label> &nbsp;
				<label><input type="checkbox" name="jluxe-ai-bulk-sections[]" value="description" checked> توضیحات کامل</label> &nbsp;
				<label><input type="checkbox" name="jluxe-ai-bulk-sections[]" value="seo" checked> سئوی Rank Math</label> &nbsp;
				<label><input type="checkbox" name="jluxe-ai-bulk-sections[]" value="specs" checked> مشخصات فنی</label> &nbsp;
				<label><input type="checkbox" name="jluxe-ai-bulk-sections[]" value="faq" checked> FAQ</label>
			</fieldset>
			<button type="button" class="button button-primary button-hero" id="jluxe-ai-bulk-start" <?php disabled( 0 === $count ); ?>>تکمیل دسته‌ای محصولات ناقص با هوش مصنوعی</button>
			<button type="button" class="button" id="jluxe-ai-bulk-stop">توقف و پاک‌سازی صف</button>
			<p id="jluxe-ai-bulk-progress" role="status" aria-live="polite" style="margin-top:14px"></p>
		</div>
	</div>
	<?php
}
function jluxe_ai_writer_enqueue_bulk_page( string $hook ): void {
	if ( ! jluxe_ai_writer_product_content_enabled() || 'product_page_jluxe-ai-bulk-writer' !== $hook || ( ! current_user_can( 'edit_products' ) && ! current_user_can( 'manage_woocommerce' ) ) ) return;
	$ids = jluxe_ai_writer_bulk_candidates();
	$path = JLUXE_THEME_DIR . '/assets/js/ai-product-writer-bulk.js';
	wp_enqueue_script( 'jluxe-ai-writer-bulk', JLUXE_THEME_URI . '/assets/js/ai-product-writer-bulk.js', array(), (string) filemtime( $path ), true );
	wp_localize_script( 'jluxe-ai-writer-bulk', 'jluxeAiWriterBulk', array( 'ajaxUrl' => admin_url( 'admin-ajax.php' ), 'nonce' => wp_create_nonce( JLUXE_AI_WRITER_NONCE ), 'productIds' => $ids, 'total' => count( $ids ) ) );
}
add_action( 'admin_enqueue_scripts', 'jluxe_ai_writer_enqueue_bulk_page' );



/** Register WooCommerce Product Editor Metabox for AI SEO & Content Studio. */
function jluxe_ai_writer_register_metabox(): void {
	if ( ! jluxe_ai_writer_product_content_enabled() || ! current_user_can( 'edit_products' ) ) {
		return;
	}
	add_meta_box(
		'jluxe_ai_product_studio',
		'دستیار هوشمند تولید محتوا، سئو (Rank Math) و GEO ✨',
		'jluxe_ai_writer_render_metabox',
		'product',
		'normal',
		'high'
	);
}
add_action( 'add_meta_boxes', 'jluxe_ai_writer_register_metabox' );

/** Enqueue interactive AI Product Studio JS on WooCommerce product edit screens. */
function jluxe_ai_writer_enqueue_admin_assets( string $hook ): void {
	if ( ! jluxe_ai_writer_product_content_enabled() || ! in_array( $hook, array( 'post.php', 'post-new.php' ), true ) ) {
		return;
	}
	global $post;
	if ( ! $post || 'product' !== $post->post_type || ! current_user_can( 'edit_products' ) ) {
		return;
	}
	$js_path = JLUXE_THEME_DIR . '/assets/js/ai-product-writer.js';
	if ( is_readable( $js_path ) ) {
		wp_enqueue_script(
			'jluxe-ai-product-writer',
			JLUXE_THEME_URI . '/assets/js/ai-product-writer.js',
			array(),
			(string) filemtime( $js_path ),
			true
		);
		wp_localize_script(
			'jluxe-ai-product-writer',
			'jluxeAiWriter',
			array(
				'ajaxUrl'      => admin_url( 'admin-ajax.php' ),
				'nonce'        => wp_create_nonce( JLUXE_AI_WRITER_NONCE ),
				'postId'       => (int) $post->ID,
				'hasRankMath'  => defined( 'RANK_MATH_VERSION' ) || class_exists( 'RankMath\\Helper' ),
				'settingsUrl'  => admin_url( 'admin.php?page=jluxe-ai-assistant#jluxe-sec-ai-model' ),
			)
		);
	}
}
add_action( 'admin_enqueue_scripts', 'jluxe_ai_writer_enqueue_admin_assets' );

/** Render WooCommerce Product Edit Metabox HTML cleanly. */
function jluxe_ai_writer_render_metabox( WP_Post $post ): void {
	if ( ! jluxe_ai_writer_product_content_enabled() ) {
		return;
	}
	$product     = function_exists( 'wc_get_product' ) ? wc_get_product( $post->ID ) : null;
	$health      = $product instanceof WC_Product ? jluxe_ai_writer_seo_health( $product ) : array();
	$ai_settings = function_exists( 'jluxe_get_theme_settings' ) ? (array) ( jluxe_get_theme_settings()['ai_assistant'] ?? array() ) : array();
	$configured  = ! empty( $ai_settings['provider'] ) && function_exists( 'jluxe_get_ai_api_key' ) && '' !== jluxe_get_ai_api_key();
	?>
	<div id="jluxe-ai-studio" class="jluxe-ai-studio" dir="rtl" style="font-family:inherit;line-height:1.65;">
		<?php if ( ! $configured ) : ?>
			<div class="notice notice-warning inline" style="margin:0 0 12px;">
				<p>کلید API یا ارائه‌دهندهٔ هوش مصنوعی هنوز تنظیم نشده است. <a href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-ai-assistant#jluxe-sec-ai-model' ) ); ?>" target="_blank">تنظیم مدل و کلید API</a></p>
			</div>
		<?php endif; ?>

		<?php if ( ! empty( $health['checks'] ) ) : ?>
			<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px;margin-bottom:12px;border:1px solid #dcdcde;border-radius:8px;background:#f8f9fa;">
				<strong style="margin-inline-end:6px;">آمادگی سئو/GEO محصول (<?php echo esc_html( function_exists( 'jluxe_fa_digits' ) ? jluxe_fa_digits( (string) $health['score'] ) : (string) $health['score'] ); ?>٪):</strong>
				<?php foreach ( $health['checks'] as $chk ) : ?>
					<span data-ai-health-key="<?php echo esc_attr( $chk['key'] ); ?>" style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:12px;border:1px solid <?php echo $chk['ok'] ? '#a7f3d0' : '#fecaca'; ?>;background:<?php echo $chk['ok'] ? '#ecfdf5' : '#fef2f2'; ?>;color:<?php echo $chk['ok'] ? '#065f46' : '#991b1b'; ?>;">
						<?php echo $chk['ok'] ? '✓' : '○'; ?> <?php echo esc_html( $chk['label'] ); ?>
					</span>
				<?php endforeach; ?>
			</div>
		<?php endif; ?>

		<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-bottom:12px;">
			<div>
				<label for="jluxe-aiw-tone"><strong>لحن محتوا:</strong></label><br />
				<select id="jluxe-aiw-tone" style="width:100%;margin-top:4px;">
					<option value="luxury_trust">لوکس، حرفه‌ای و اعتمادساز (پیشنهادی)</option>
					<option value="technical">تخصصی و فنی</option>
					<option value="friendly">صمیمی و راهنما</option>
					<option value="concise">کوتاه و سریع</option>
				</select>
			</div>
			<div>
				<label><strong>بخش‌های تولیدی:</strong></label>
				<div style="display:flex;flex-wrap:wrap;gap:8px 14px;margin-top:6px;font-size:12.5px;">
					<label><input type="checkbox" data-aiw-sec value="short_description" checked /> توضیح کوتاه</label>
					<label><input type="checkbox" data-aiw-sec value="description" checked /> نقد و بررسی کامل</label>
					<label><input type="checkbox" data-aiw-sec value="seo" checked /> سئو Rank Math</label>
					<label><input type="checkbox" data-aiw-sec value="specs" checked /> جدول مشخصات فنی</label>
					<label><input type="checkbox" data-aiw-sec value="faq" checked /> FAQ محصول</label>
					<label><input type="checkbox" data-aiw-sec value="tags" checked /> برچسب‌ها</label>
					<label><input type="checkbox" data-aiw-sec value="image_alt" checked /> Alt تصویر شاخص</label>
				</div>
			</div>
		</div>

		<p style="margin:0 0 10px;">
			<label for="jluxe-aiw-notes"><strong>ویژگی‌ها و حقایق واقعی این کالا برای هوش مصنوعی (اختیاری — برای جلوگیری از هرگونه حدس):</strong></label>
			<textarea id="jluxe-aiw-notes" rows="2" class="widefat" style="margin-top:4px;" placeholder="مثلاً: جنس چوب راش گرجستان، روکش پارچه مخمل نانو، ابعاد ۵۰×۴۰ سانتی‌متر، قابل شستشو با دستمال نم‌دار..."></textarea>
		</p>

		<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:12px;">
			<button type="button" class="button button-primary" id="jluxe-aiw-generate"<?php echo $configured ? '' : ' disabled'; ?>>تولید پیش‌نمایش هوشمند ✨</button>
			<span id="jluxe-aiw-status" aria-live="polite" style="font-weight:600;font-size:13px;"></span>
		</div>

		<div id="jluxe-aiw-preview" hidden style="border:1px solid #dcdcde;border-radius:8px;padding:12px;background:#fff;">
			<h4 style="margin:0 0 10px;">پیش‌نمایش قابل‌ویرایش قبل از اعمال:</h4>
			<div style="display:grid;gap:10px;">
				<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;padding:10px;background:#f8fafc;border-radius:6px;border:1px solid #e2e8f0;">
					<div>
						<label><input type="checkbox" data-aiw-apply="seo" checked /> <strong>کلیدواژه کانونی:</strong></label>
						<input type="text" id="jluxe-aiw-out-kw" class="widefat" style="margin-top:4px;" />
					</div>
					<div>
						<label><strong>عنوان سئو:</strong></label>
						<input type="text" id="jluxe-aiw-out-seotitle" class="widefat" style="margin-top:4px;" />
					</div>
					<div>
						<label><strong>Alt تصویر شاخص:</strong> <input type="checkbox" data-aiw-apply="image_alt" checked /></label>
						<input type="text" id="jluxe-aiw-out-alt" class="widefat" style="margin-top:4px;" />
					</div>
					<div style="grid-column:1/-1;">
						<label><strong>توضیح متای سئو:</strong></label>
						<textarea id="jluxe-aiw-out-seodesc" rows="2" class="widefat" style="margin-top:4px;"></textarea>
					</div>
				</div>

				<div>
					<label><input type="checkbox" data-aiw-apply="short_description" checked /> <strong>توضیح کوتاه محصول:</strong></label>
					<textarea id="jluxe-aiw-out-short" rows="3" class="widefat" style="margin-top:4px;"></textarea>
				</div>

				<div>
					<label><input type="checkbox" data-aiw-apply="description" checked /> <strong>نقد و بررسی کامل (HTML):</strong></label>
					<textarea id="jluxe-aiw-out-desc" rows="7" class="widefat code" dir="rtl" style="margin-top:4px;"></textarea>
				</div>

				<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;">
					<div>
						<label><input type="checkbox" data-aiw-apply="specs" checked /> <strong>خلاصه مشخصات فنی استخراج‌شده:</strong></label>
						<pre id="jluxe-aiw-out-specs" style="margin:4px 0 0;padding:8px;max-height:160px;overflow:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;white-space:pre-wrap;font-size:12px;"></pre>
					</div>
					<div>
						<label><input type="checkbox" data-aiw-apply="faq" checked /> <strong>پرسش‌های متداول پیشنهادی:</strong></label>
						<pre id="jluxe-aiw-out-faq" style="margin:4px 0 0;padding:8px;max-height:160px;overflow:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;white-space:pre-wrap;font-size:12px;"></pre>
					</div>
				</div>

				<div>
					<label><input type="checkbox" data-aiw-apply="tags" checked /> <strong>برچسب‌های پیشنهادی (با کاما یا خط جدید جدا کنید):</strong></label>
					<input type="text" id="jluxe-aiw-out-tags" class="widefat" style="margin-top:4px;" />
				</div>
			</div>

			<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:12px;padding-top:10px;border-top:1px solid #e2e8f0;">
				<button type="button" class="button" id="jluxe-aiw-fill-editor">اعمال در فیلدهای صفحه</button>
				<button type="button" class="button button-primary" id="jluxe-aiw-save-direct">ذخیرهٔ مستقیم روی محصول (AJAX)</button>
			</div>
		</div>
	</div>
	<?php
}

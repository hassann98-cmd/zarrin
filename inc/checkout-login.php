<?php
/**
 * تسویه‌حساب اصلی: ریدایرکت به ورود پیامکی + مدیریت آدرس در تسویه‌حساب.
 *
 * جریان:
 * ۱. مشتری مهمان که «ثبت سفارش» را می‌زند و لاگین اجباری است (تنظیم
 *    «ثبت‌نام در تسویه‌حساب الزامی است» در ووکامرس) و پیامک پوسته فعال
 *    است، مستقیم به صفحهٔ ورود OTP پوسته هدایت می‌شود؛ بعد از ورود به
 *    همین صفحهٔ تسویه‌حساب برمی‌گردد. هیچ کارت/دکمهٔ ورودی در تسویه‌حساب
 *    نمایش داده نمی‌شود و فرم پیش‌فرض ورود ووکامرس هم حذف است.
 * ۲. اگر ثبت‌نام الزامی نباشد، خرید مهمان بدون هیچ بخش ورودی انجام می‌شود.
 * ۳. اگر پیامک فعال نباشد، رفتار پیش‌فرض ووکامرس حفظ می‌شود.
 * ۴. مشتری لاگین‌کرده: نام/نام خانوادگی و تلفن (از OTP) در بالای بخش آدرس،
 *    لیست آدرس‌های ذخیره‌شده به‌صورت کارت انتخابی، و آکاردئون «آدرس جدید»
 *    (استان، شهر، آدرس، کدپستی، ایمیل) با دکمهٔ ذخیره در همان صفحه.
 *    ذخیرهٔ آدرس، متای حساب مشتری را به‌روز می‌کند و آدرس جدید به لیست
 *    اضافه و انتخاب می‌شود.
 *
 * این ماژول فقط تسویه‌حساب اصلی را پوشش می‌دهد؛ مسیر DSN
 * موبایل دست نمی‌خورد. محاسبات سبد/حمل/مالیات/درگاه/سابمیت ووکامرس ثابت می‌مانند.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * آیا مشتری مهمان باید مستقیم به صفحهٔ ورود پیامکی هدایت شود؟
 *
 * هر سه شرط لازم است: مهمان، لاگین اجباری در ووکامرس، و پیامک فعال.
 * فقط در صفحهٔ تسویه‌حساب (نه صفحهٔ تشکر) اعمال می‌شود.
 */
function jluxe_checkout_login_redirect_needed(): bool {
	if ( is_user_logged_in() ) {
		return false;
	}
	if ( ! function_exists( 'is_checkout' ) || ! is_checkout() ) {
		return false;
	}
	if ( function_exists( 'is_order_received_page' ) && is_order_received_page() ) {
		return false;
	}
	// پرداخت سفارش موجود (order-pay) نباید مهمان را به ورود بفرستد؛
	// مشتری در حال پرداخت سفارشِ خودش است، نه شروع خرید جدید.
	if ( function_exists( 'is_wc_endpoint_url' ) && is_wc_endpoint_url( 'order-pay' ) ) {
		return false;
	}
	if ( ! function_exists( 'WC' ) || ! WC() || ! WC()->checkout ) {
		return false;
	}
	// سبد خالی: ووکامرس خودش به سبد برمی‌گرداند؛ ورودِ بیهوده لازم نیست.
	if ( WC()->cart && WC()->cart->is_empty() ) {
		return false;
	}
	if ( ! WC()->checkout->is_registration_required() ) {
		return false;
	}
	if ( ! function_exists( 'jluxe_otp_available' ) || ! jluxe_otp_available() ) {
		return false;
	}
	return true;
}

/** Build the local checkout request URL, retaining WooCommerce query arguments. */
function jluxe_checkout_current_url(): string {
	$fallback = function_exists( 'wc_get_checkout_url' ) ? wc_get_checkout_url() : home_url( '/checkout/' );
	$request_uri = isset( $_SERVER['REQUEST_URI'] ) && is_string( $_SERVER['REQUEST_URI'] ) ? wp_unslash( $_SERVER['REQUEST_URI'] ) : '';
	if ( '' === $request_uri || '/' !== $request_uri[0] || str_starts_with( $request_uri, '//' ) ) {
		return $fallback;
	}
	$home_parts = wp_parse_url( home_url( '/' ) );
	if ( empty( $home_parts['host'] ) ) {
		return $fallback;
	}
	$scheme = is_ssl() ? 'https' : ( $home_parts['scheme'] ?? 'https' );
	$port = isset( $home_parts['port'] ) ? ':' . (int) $home_parts['port'] : '';
	$candidate = $scheme . '://' . $home_parts['host'] . $port . $request_uri;
	return wp_validate_redirect( $candidate, $fallback );
}

/**
 * ریدایرکت مستقیم مهمان (با لاگین اجباری) به صفحهٔ ورود OTP پوسته.
 */
function jluxe_checkout_redirect_to_otp_login(): void {
	if ( ! jluxe_checkout_login_redirect_needed() ) {
		return;
	}
	$account_url = function_exists( 'wc_get_page_permalink' ) ? wc_get_page_permalink( 'myaccount' ) : home_url( '/my-account/' );
	$checkout_url = function_exists( 'wc_get_checkout_url' ) ? wc_get_checkout_url() : home_url( '/checkout/' );
	$current_checkout = jluxe_checkout_current_url();
	$login_url = add_query_arg( 'redirect_to', $current_checkout ?: $checkout_url, $account_url );
	wp_safe_redirect( $login_url );
	exit;
}
add_action( 'template_redirect', 'jluxe_checkout_redirect_to_otp_login', 5 );

/**
 * آیا فرم پیش‌فرض ورود ووکامرس باید از تسویه‌حساب حذف شود؟
 *
 * وقتی ریدایرکت به ورود پیامکی انجام می‌شود یا ثبت‌نام الزامی نیست (خرید
 * مهمان بدون بخش ورود)، فرم پیش‌فرض حذف می‌شود. فقط وقتی پیامک فعال نیست
 * و لاگین اجباری است، فرم پیش‌فرض به‌عنوان fallback می‌ماند.
 */
function jluxe_checkout_hide_default_login_form(): bool {
	if ( is_user_logged_in() ) {
		return false;
	}
	if ( ! function_exists( 'WC' ) || ! WC() || ! WC()->checkout ) {
		return false;
	}
	if ( jluxe_checkout_login_redirect_needed() ) {
		return true;
	}
	if ( ! WC()->checkout->is_registration_required() ) {
		return true;
	}
	return false;
}

/** Return the OTP login URL only for an eligible guest on a real, non-empty checkout. */
function jluxe_checkout_quick_login_url(): string {
	if ( is_user_logged_in() || ! function_exists( 'is_checkout' ) || ! is_checkout() ) {
		return '';
	}
	if ( ( function_exists( 'is_order_received_page' ) && is_order_received_page() ) || ( function_exists( 'is_wc_endpoint_url' ) && is_wc_endpoint_url( 'order-pay' ) ) ) {
		return '';
	}
	if ( ! function_exists( 'WC' ) || ! WC() || ! WC()->checkout || ! WC()->cart || WC()->cart->is_empty() ) {
		return '';
	}
	// Forced-login checkouts already redirect; the prompt is for optional guest checkout only.
	if ( WC()->checkout->is_registration_required() || ! function_exists( 'jluxe_otp_available' ) || ! jluxe_otp_available() ) {
		return '';
	}
	$account_url = function_exists( 'wc_get_page_permalink' ) ? wc_get_page_permalink( 'myaccount' ) : home_url( '/my-account/' );
	$checkout_url = function_exists( 'jluxe_checkout_current_url' ) ? jluxe_checkout_current_url() : wc_get_checkout_url();
	return add_query_arg( 'redirect_to', $checkout_url, $account_url );
}

/**
 * حذف فرم پیش‌فرض ورود ووکامرس از تسویه‌حساب (در صورت نیاز).
 */
function jluxe_checkout_remove_default_login_form(): void {
	if ( jluxe_checkout_hide_default_login_form() ) {
		remove_action( 'woocommerce_before_checkout_form', 'woocommerce_checkout_login_form', 10 );
	}
}
add_action( 'wp', 'jluxe_checkout_remove_default_login_form', 20 );

/** Treat the legacy unknown-postcode marker as an empty customer value. */
function jluxe_normalize_saved_checkout_postcode( $postcode ): string {
	$postcode = is_scalar( $postcode ) ? trim( jluxe_ascii_digits( (string) $postcode ) ) : '';
	return '1111111111' === $postcode ? '' : $postcode;
}

/** Convert the legacy DSN address shape to the checkout address contract. */
function jluxe_convert_dsn_checkout_address( array $dsn ): array {
	return array(
		'first_name' => (string) ( $dsn['first_name'] ?? '' ),
		'last_name'  => (string) ( $dsn['last_name'] ?? '' ),
		'company'    => '',
		'address_1'  => (string) ( $dsn['address'] ?? '' ),
		'address_2'  => '',
		'city'       => (string) ( $dsn['city'] ?? '' ),
		'state'      => (string) ( $dsn['province'] ?? '' ),
		'postcode'   => jluxe_normalize_saved_checkout_postcode( $dsn['postcode'] ?? '' ),
		'country'    => 'IR',
		'phone'      => (string) ( $dsn['phone'] ?? '' ),
		'landline'   => '',
	);
}

/** Stable ID shared by checkout rendering, editing, and deletion for a DSN address. */
function jluxe_dsn_checkout_address_id( array $dsn ): string {
	return 'dsn-' . substr( md5( json_encode( jluxe_convert_dsn_checkout_address( $dsn ) ) ), 0, 12 );
}

/** Resolve checkout address values to readable names without changing stored IDs. */
function jluxe_checkout_address_location_names( array $address ): array {
	$state = isset( $address['state'] ) && is_scalar( $address['state'] ) ? trim( (string) $address['state'] ) : '';
	$city  = isset( $address['city'] ) && is_scalar( $address['city'] ) ? trim( (string) $address['city'] ) : '';
	$state_name = isset( $address['state_name'] ) && is_scalar( $address['state_name'] ) ? trim( (string) $address['state_name'] ) : '';
	$city_name  = isset( $address['city_name'] ) && is_scalar( $address['city_name'] ) ? trim( (string) $address['city_name'] ) : '';

	$states = array();
	$wc = function_exists( 'WC' ) ? WC() : null;
	if ( is_object( $wc ) && isset( $wc->countries ) && is_object( $wc->countries ) && method_exists( $wc->countries, 'get_states' ) ) {
		$wc_states = $wc->countries->get_states( 'IR' );
		$states = is_array( $wc_states ) ? $wc_states : array();
	}
	if ( ! $states && '' !== $state && ! ctype_digit( $state ) ) {
		$states[ $state ] = $state;
	}
	if ( '' === $state_name && isset( $states[ $state ] ) ) {
		$state_name = (string) $states[ $state ];
	}
	if ( '' === $state_name && '' !== $state && ! ctype_digit( $state ) ) {
		$state_name = $state;
	}
	$state_name = apply_filters( 'jluxe_checkout_location_display_name', $state_name, 'state', $state, $address );

	if ( '' === $city_name && '' !== $city && ! ctype_digit( $city ) ) {
		$city_name = $city;
	}
	if ( '' === $city_name && ctype_digit( $city ) && function_exists( 'WC' ) && WC() && method_exists( WC(), 'checkout' ) ) {
		$checkout = WC()->checkout();
		$fields = $checkout && method_exists( $checkout, 'get_checkout_fields' ) ? $checkout->get_checkout_fields( 'billing' ) : array();
		$options = isset( $fields['billing_city']['options'] ) && is_array( $fields['billing_city']['options'] ) ? $fields['billing_city']['options'] : array();
		if ( isset( $options[ $city ] ) && is_scalar( $options[ $city ] ) ) {
			$city_name = (string) $options[ $city ];
		}
	}
	$city_name = apply_filters( 'jluxe_checkout_location_display_name', $city_name, 'city', $city, $address );
	$address['state_name'] = is_scalar( $state_name ) ? sanitize_text_field( (string) $state_name ) : '';
	$address['city_name']  = is_scalar( $city_name ) ? sanitize_text_field( (string) $city_name ) : '';
	return $address;
}

/**
 * دریافت آدرس‌های ذخیره‌شدهٔ مشتری (صورتحساب + ارسال) از ووکامرس.
 *
 * @return array<int, array{type: string, label: string, address: array}>
 */
function jluxe_get_customer_addresses(): array {
	if ( ! is_user_logged_in() ) {
		return array();
	}
	$user_id = get_current_user_id();
	$out = array();

	// خواندن مستقیم از متای کاربر (مطمئن‌تر از کش WC_Customer بعد از ورود OTP).
	$meta = function ( $key ) use ( $user_id ) {
		return (string) get_user_meta( $user_id, $key, true );
	};

	// آدرس‌های ذخیره‌شده در لیست اختصاصی (چند آدرس برای یک شماره).
	$saved_addresses = get_user_meta( $user_id, 'jluxe_saved_addresses', true );
	if ( is_array( $saved_addresses ) ) {
		$needs_id_save = false;
		$seen_keys = array();
		$cleaned = array();
		foreach ( $saved_addresses as $idx => $saved ) {
			if ( ! is_array( $saved ) ) {
				continue;
			}
			$saved['postcode'] = jluxe_normalize_saved_checkout_postcode( $saved['postcode'] ?? '' );
			if ( ! jluxe_address_has_content( $saved ) ) {
				continue;
			}
			// آدرس‌های قدیمی بدون شناسه، شناسه می‌گیرند تا قابل ویرایش/حذف باشند.
			if ( empty( $saved['id'] ) ) {
				$saved['id'] = 'a' . substr( md5( uniqid( '', true ) . $idx ), 0, 12 );
				$needs_id_save = true;
			}
			// مکان یکسان برای گیرندگان متفاوت هم‌پوشانی نیست؛ نام و تلفن نیز جزو کلیدند.
			$dedupe_key = jluxe_saved_address_dedupe_key( $saved );
			if ( isset( $seen_keys[ $dedupe_key ] ) ) {
				$needs_id_save = true; // تکراری هست؛ ذخیره‌سازی پاک می‌شود.
				continue;
			}
			$seen_keys[ $dedupe_key ] = true;
			$cleaned[] = $saved;
			$out[] = array(
				'type'    => 'billing',
				'label'   => 'آدرس ذخیره‌شده',
				'address' => jluxe_checkout_address_location_names( $saved ),
			);
		}
		if ( $needs_id_save ) {
			update_user_meta( $user_id, 'jluxe_saved_addresses', $cleaned );
		}
	}

	$billing = array(
		'first_name' => $meta( 'billing_first_name' ),
		'last_name'  => $meta( 'billing_last_name' ),
		'company'    => $meta( 'billing_company' ),
		'address_1'  => $meta( 'billing_address_1' ),
		'address_2'  => $meta( 'billing_address_2' ),
		'city'       => $meta( 'billing_city' ),
		'state'      => $meta( 'billing_state' ),
		'postcode'   => jluxe_normalize_saved_checkout_postcode( $meta( 'billing_postcode' ) ),
		'country'    => $meta( 'billing_country' ) ?: 'IR',
		'phone'      => $meta( 'billing_phone' ),
		'landline'   => $meta( 'billing_landline' ),
	);
	// آدرس صورتحساب فقط اگر در لیست اختصاصی نباشد اضافه می‌شود.
	$billing_is_duplicate = false;
	foreach ( $out as $existing ) {
		if ( jluxe_addresses_equal( $existing['address'], $billing ) ) {
			$billing_is_duplicate = true;
			break;
		}
	}
	if ( jluxe_address_has_content( $billing ) && ! $billing_is_duplicate ) {
		$billing['id'] = 'billing';
		$out[] = array(
			'type'    => 'billing',
			'label'   => 'آدرس صورتحساب',
			'address' => jluxe_checkout_address_location_names( $billing ),
		);
	}

	$shipping = array(
		'first_name' => $meta( 'shipping_first_name' ),
		'last_name'  => $meta( 'shipping_last_name' ),
		'company'    => $meta( 'shipping_company' ),
		'address_1'  => $meta( 'shipping_address_1' ),
		'address_2'  => $meta( 'shipping_address_2' ),
		'city'       => $meta( 'shipping_city' ),
		'state'      => $meta( 'shipping_state' ),
		'postcode'   => jluxe_normalize_saved_checkout_postcode( $meta( 'shipping_postcode' ) ),
		'country'    => $meta( 'shipping_country' ) ?: 'IR',
	);
	$shipping_is_duplicate = jluxe_addresses_equal( $billing, $shipping );
	if ( ! $shipping_is_duplicate ) {
		foreach ( $out as $existing ) {
			if ( jluxe_addresses_equal( $existing['address'], $shipping ) ) {
				$shipping_is_duplicate = true;
				break;
			}
		}
	}
	if ( jluxe_address_has_content( $shipping ) && ! $shipping_is_duplicate ) {
		$shipping['id'] = 'shipping';
		$out[] = array(
			'type'    => 'shipping',
			'label'   => 'آدرس ارسال',
			'address' => jluxe_checkout_address_location_names( $shipping ),
		);
	}

	// آدرس‌های ذخیره‌شده در مسیر DSN موبایل (dsn_addresses) هم در لیست می‌آیند.
	$dsn_addresses = get_user_meta( $user_id, 'dsn_addresses', true );
	if ( is_array( $dsn_addresses ) ) {
		foreach ( $dsn_addresses as $dsn ) {
			if ( ! is_array( $dsn ) ) {
				continue;
			}
			$converted = jluxe_convert_dsn_checkout_address( $dsn );
			if ( ! jluxe_address_has_content( $converted ) ) {
				continue;
			}
			$duplicate = false;
			foreach ( $out as $existing ) {
				if ( jluxe_addresses_equal( $existing['address'], $converted ) ) {
					$duplicate = true;
					break;
				}
			}
			if ( ! $duplicate ) {
				// شناسهٔ پایدار بر اساس محتوای آدرس (برای ویرایش/حذف).
				$converted['id'] = jluxe_dsn_checkout_address_id( $dsn );
				$out[] = array(
					'type'    => 'billing',
					'label'   => 'آدرس ذخیره‌شده',
					'address' => jluxe_checkout_address_location_names( $converted ),
				);
			}
		}
	}

	return $out;
}

/** True when a signed-in checkout has at least one reusable delivery-address card. */
function jluxe_checkout_has_saved_addresses(): bool {
	return is_user_logged_in() && ! empty( jluxe_get_customer_addresses() );
}

/** Add a body flag for the progressively enhanced first-address inline form. */
function jluxe_checkout_empty_address_body_class( array $classes ): array {
	if ( function_exists( 'is_checkout' ) && is_checkout() && is_user_logged_in() && ! jluxe_checkout_has_saved_addresses() ) {
		$classes[] = 'jluxe-checkout-no-saved-addresses';
	}
	return $classes;
}
add_filter( 'body_class', 'jluxe_checkout_empty_address_body_class' );

/**
 * نرمال‌سازی تلفن واردشده در دفترچهٔ آدرس؛ موبایل و تلفن ثابت ایران را
 * با رقم فارسی/عربی، فاصله و پیش‌شمارهٔ بین‌المللی می‌پذیرد.
 * موبایل به قالب محلی ۰۹xxxxxxxxx برمی‌گردد تا قالب‌های +98/0098/98/09 یکی باشند.
 */
function jluxe_normalize_checkout_contact_phone( string $phone ): string {
	$phone = trim( jluxe_ascii_digits( $phone ) );
	if ( ! preg_match( '/^\+?[0-9\s().-]+$/u', $phone ) ) {
		return '';
	}
	$phone = preg_replace( '/[\s().-]+/u', '', $phone );
	$mobile = jluxe_normalize_phone( $phone );
	if ( '' !== $mobile ) {
		return '0' . $mobile;
	}

	$digits = preg_replace( '/[^0-9]/', '', $phone );
	if ( ! is_string( $digits ) || '' === $digits ) {
		return '';
	}
	// پیش‌شمارهٔ کشور برای تلفن ثابت؛ «98» تنها وقتی حذف می‌شود که طول،
	// با یک شمارهٔ ثابت کامل سازگار باشد.
	if ( 0 === strpos( $digits, '0098' ) ) {
		$digits = substr( $digits, 4 );
	} elseif ( 0 === strpos( $digits, '98' ) && in_array( strlen( $digits ), array( 12, 13 ), true ) ) {
		$digits = substr( $digits, 2 );
	}
	if ( 10 === strlen( $digits ) && preg_match( '/^[1-8][0-9]{9}$/D', $digits ) ) {
		$digits = '0' . $digits;
	}
	return preg_match( '/^0[1-8][0-9]{9}$/D', $digits ) ? $digits : '';
}

/**
 * آیا آدرس محتوای معناداری دارد؟
 */
function jluxe_address_has_content( array $address ): bool {
	foreach ( array( 'address_1', 'city', 'postcode' ) as $key ) {
		if ( ! empty( trim( (string) ( $address[ $key ] ?? '' ) ) ) ) {
			return true;
		}
	}
	return false;
}

/**
 * آیا دو آدرس یکسان‌اند؟ (برای جلوگیری از نمایش تکراری)
 */
function jluxe_addresses_equal( array $a, array $b ): bool {
	foreach ( array( 'address_1', 'city', 'state', 'postcode', 'country' ) as $key ) {
		if ( (string) ( $a[ $key ] ?? '' ) !== (string) ( $b[ $key ] ?? '' ) ) {
			return false;
		}
	}
	return true;
}

/** Build a stable saved-address key that distinguishes different recipients. */
function jluxe_saved_address_dedupe_key( array $address ): string {
	$parts = array();
	foreach ( array( 'address_1', 'postcode', 'city', 'state', 'first_name', 'last_name', 'phone' ) as $key ) {
		$value = trim( preg_replace( '/\\s+/u', ' ', (string) ( $address[ $key ] ?? '' ) ) );
		if ( 'phone' === $key ) {
			$normalized_phone = jluxe_normalize_phone( $value );
			$value = '' !== $normalized_phone ? $normalized_phone : preg_replace( '/\D/u', '', jluxe_ascii_digits( $value ) );
		} else {
			$value = strtolower( $value );
		}
		$parts[] = $value;
	}
	return serialize( $parts );
}

/**
 * متن یک‌خطی آدرس برای نمایش در کارت.
 */
/**
 * نام استان از روی کد (روش استاندارد ووکامرس: WC_Countries).
 * برای کدهای ISO کار می‌کند؛ برای ID های عددی، None برمی‌گرداند.
 */
function jluxe_get_state_name_from_code( string $code ): string {
	$code = trim( $code );
	if ( '' === $code || ! class_exists( 'WC_Countries' ) ) {
		return '';
	}
	$countries = new WC_Countries();
	$states = $countries->get_states( 'IR' );
	if ( is_array( $states ) && isset( $states[ $code ] ) ) {
		return (string) $states[ $code ];
	}
	return '';
}

function jluxe_format_address_line( array $address ): string {
	$parts = array();
	// استان/شهر با اسم نمایش داده می‌شوند (مقدارها ممکن است ID عددی یا کد ISO
	// باشند)؛ اولویت با اسم ذخیره‌شده، بعد نگاشت استاندارد ووکامرس.
	// ID عددیِ حل‌نشده (آدرس قدیمی) نمایش داده نمی‌شود — «ایلام» بهتر از
	// «ایلام، 1973» است؛ اسم شهر پس از انتخاب/ویرایش آدرس حل می‌شود.
	$is_numeric_id = static function ( $value ): bool {
		return 1 === preg_match( '/^\d+$/', trim( (string) $value ) );
	};
	$state_display = trim( (string) ( $address['state_name'] ?? '' ) );
	if ( '' === $state_display ) {
		$state_display = jluxe_get_state_name_from_code( (string) ( $address['state'] ?? '' ) );
	}
	if ( '' === $state_display && ! $is_numeric_id( $address['state'] ?? '' ) ) {
		$state_display = trim( (string) ( $address['state'] ?? '' ) );
	}
	if ( '' !== $state_display ) {
		$parts[] = $state_display;
	}
	$city_display = trim( (string) ( $address['city_name'] ?? '' ) );
	if ( '' === $city_display && ! $is_numeric_id( $address['city'] ?? '' ) ) {
		$city_display = trim( (string) ( $address['city'] ?? '' ) );
	}
	if ( '' !== $city_display ) {
		$parts[] = $city_display;
	}
	foreach ( array( 'address_1', 'address_2' ) as $key ) {
		$value = trim( (string) ( $address[ $key ] ?? '' ) );
		if ( '' !== $value ) {
			$parts[] = $value;
		}
	}
	$line = implode( '، ', $parts );
	$postcode = jluxe_normalize_saved_checkout_postcode( $address['postcode'] ?? '' );
	if ( '' !== $postcode ) {
		$line .= ( '' !== $line ? ' — کدپستی ' : 'کدپستی ' ) . $postcode;
	}
	return $line;
}

/**
 * ذخیرهٔ آدرس جدید در متای حساب مشتری (صورتحساب + ارسال).
 *
 * @param array $data فیلدهای آدرس: first_name, last_name, state, city,
 *                    address_1, postcode, landline, address_id (اختیاری)
 * @return string شناسهٔ آدرس ذخیره‌شده ('billing'/'shipping' برای متای
 *                ووکامرس، شناسهٔ واقعی برای لیست اختصاصی) یا '' در صورت خطا
 */
function jluxe_upsert_saved_address_atomically( int $user_id, array $new_address, string $address_id = '', string &$error_code = '' ) {
	$error_code = '';
	$meta_key = 'jluxe_saved_addresses';
	$generated_id = 'a' . substr( md5( uniqid( '', true ) ), 0, 12 );
	for ( $attempt = 0; $attempt < 4; $attempt++ ) {
		$stored_snapshot = get_user_meta( $user_id, $meta_key, true );
		$saved = is_array( $stored_snapshot ) ? $stored_snapshot : array();
		$candidate = $new_address;
		$updated = false;
		if ( '' !== $address_id && 0 !== strpos( $address_id, 'dsn-' ) ) {
			foreach ( $saved as $idx => $existing ) {
				if ( is_array( $existing ) && ( $existing['id'] ?? '' ) === $address_id ) {
					$candidate['id'] = $address_id;
					$saved[ $idx ] = $candidate;
					$updated = true;
					break;
				}
			}
		}
		if ( ! $updated ) {
			// Duplicate detection is repeated against each fresh snapshot so a
			// parallel save cannot create two copies for the same recipient/location.
			$new_key = jluxe_saved_address_dedupe_key( $candidate );
			$exists = false;
			foreach ( $saved as $idx => $existing ) {
				if ( is_array( $existing ) && jluxe_saved_address_dedupe_key( $existing ) === $new_key ) {
					$candidate['id'] = $existing['id'] ?? $generated_id;
					$saved[ $idx ] = $candidate;
					$exists = true;
					break;
				}
			}
			if ( ! $exists ) {
				if ( count( $saved ) >= 20 ) {
					$error_code = 'address_limit';
					return false;
				}
				$candidate['id'] = $generated_id;
				$saved[] = $candidate;
			}
		}

		if ( metadata_exists( 'user', $user_id, $meta_key ) ) {
			$written = update_user_meta( $user_id, $meta_key, $saved, $stored_snapshot );
		} else {
			// The unique insert is atomic when two requests both create the first list.
			$written = add_user_meta( $user_id, $meta_key, $saved, true );
		}
		$persisted = get_user_meta( $user_id, $meta_key, true );
		if ( is_array( $persisted ) && $persisted === $saved ) {
			return $candidate;
		}
		if ( false === $written && ! metadata_exists( 'user', $user_id, $meta_key ) ) {
			continue;
		}
	}
	return false;
}

function jluxe_save_customer_address( array $data, string &$error_code = '' ): string {
	$error_code = '';
	if ( ! is_user_logged_in() ) {
		return '';
	}
	$user_id = get_current_user_id();

	// WooCommerce stores one default billing/shipping address; additional addresses
	// live in a dedicated, compare-and-swap protected customer meta list.
	$normalized_phone = ! empty( $data['phone'] ) ? jluxe_normalize_phone( sanitize_text_field( $data['phone'] ) ) : '';
	$new_address = array(
		'first_name' => sanitize_text_field( $data['first_name'] ?? '' ),
		'last_name'  => sanitize_text_field( $data['last_name'] ?? '' ),
		'company'    => '',
		'address_1'  => sanitize_text_field( $data['address_1'] ?? '' ),
		'address_2'  => '',
		'city'       => sanitize_text_field( $data['city'] ?? '' ),
		'state'      => sanitize_text_field( $data['state'] ?? '' ),
		'state_name' => sanitize_text_field( $data['state_name'] ?? '' ),
		'city_name'  => sanitize_text_field( $data['city_name'] ?? '' ),
		'postcode'   => jluxe_normalize_saved_checkout_postcode( sanitize_text_field( $data['postcode'] ?? '' ) ),
		'country'    => 'IR',
		'phone'      => '' !== $normalized_phone ? '0' . $normalized_phone : '',
		'landline'   => ! empty( $data['landline'] ) ? jluxe_normalize_checkout_contact_phone( sanitize_text_field( $data['landline'] ) ) : '',
	);
	// شناسهٔ پایدار برای ویرایش/حذف.
	$address_id = isset( $data['address_id'] ) ? sanitize_text_field( $data['address_id'] ) : '';
	// مهاجرت آدرس DSN را تا پس از ذخیرهٔ موفق مقصد به تأخیر می‌اندازیم؛
	// در صورت شکست نوشتن دفترچه، تنها نسخهٔ قدیمی نباید حذف شود.
	$dsn_address_to_migrate_id = '';
	if ( 0 === strpos( $address_id, 'dsn-' ) ) {
		$dsn_addresses = get_user_meta( $user_id, 'dsn_addresses', true );
		if ( is_array( $dsn_addresses ) ) {
			foreach ( $dsn_addresses as $dsn ) {
				if ( is_array( $dsn ) && jluxe_dsn_checkout_address_id( $dsn ) === $address_id ) {
					$dsn_address_to_migrate_id = $address_id;
					break;
				}
			}
		}
		if ( '' === $dsn_address_to_migrate_id ) {
			return '';
		}
	}
	// ویرایش billing/shipping فقط متای همان نوع را تغییر می‌دهد؛ نشانی‌های اضافی
	// با upsert اتمیک در فهرست اختصاصی ذخیره می‌شوند.
	$is_meta_address = in_array( $address_id, array( 'billing', 'shipping' ), true );
	if ( ! $is_meta_address ) {
		$persisted_address = jluxe_upsert_saved_address_atomically( $user_id, $new_address, $address_id, $error_code );
		if ( ! is_array( $persisted_address ) || empty( $persisted_address['id'] ) ) {
			return '';
		}
		$new_address = $persisted_address;
	}

	// مقصد جدید اکنون پایدار است؛ رکورد DSN را از تازه‌ترین snapshot پاک کن.
	// compare-and-swap جلوی بازنویسی آدرس‌های دیگری را می‌گیرد که هم‌زمان اضافه شده‌اند.
	// اگر چند تلاش پاک‌سازی شکست بخورد، منبع قدیمی باقی می‌ماند (تکراری امن‌تر از حذف داده است).
	if ( '' !== $dsn_address_to_migrate_id ) {
		for ( $attempt = 0; $attempt < 3; $attempt++ ) {
			$current_dsn_addresses = get_user_meta( $user_id, 'dsn_addresses', true );
			if ( ! is_array( $current_dsn_addresses ) ) {
				break;
			}
			$remaining_dsn_addresses = $current_dsn_addresses;
			$found_dsn_source = false;
			foreach ( $remaining_dsn_addresses as $idx => $dsn ) {
				if ( is_array( $dsn ) && jluxe_dsn_checkout_address_id( $dsn ) === $dsn_address_to_migrate_id ) {
					unset( $remaining_dsn_addresses[ $idx ] );
					$found_dsn_source = true;
					break;
				}
			}
			if ( ! $found_dsn_source ) {
				break;
			}
			if ( update_user_meta( $user_id, 'dsn_addresses', array_values( $remaining_dsn_addresses ), $current_dsn_addresses ) ) {
				break;
			}
		}
	}

	// ذخیرهٔ یک نشانی اضافی نباید پیش‌فرض billing/shipping حساب را عوض کند.
	// فقط وقتی خودِ کارت billing یا shipping در حال ویرایش است، همان مجموعهٔ متا
	// به‌روزرسانی می‌شود؛ ثبت سفارش، نشانی انتخاب‌شده را از فرم checkout دریافت می‌کند.
	$fields = array();
	if ( $is_meta_address ) {
		$prefix = $address_id;
		$fields = array(
			$prefix . '_first_name' => sanitize_text_field( $data['first_name'] ?? '' ),
			$prefix . '_last_name'  => sanitize_text_field( $data['last_name'] ?? '' ),
			$prefix . '_state'      => sanitize_text_field( $data['state'] ?? '' ),
			$prefix . '_city'       => sanitize_text_field( $data['city'] ?? '' ),
			$prefix . '_address_1'  => sanitize_text_field( $data['address_1'] ?? '' ),
			$prefix . '_postcode'   => jluxe_normalize_saved_checkout_postcode( sanitize_text_field( $data['postcode'] ?? '' ) ),
			$prefix . '_country'    => 'IR',
		);
		if ( 'billing' === $prefix ) {
			if ( ! empty( $data['landline'] ) ) {
				$fields['billing_landline'] = preg_replace( '/\D/', '', jluxe_ascii_digits( sanitize_text_field( $data['landline'] ) ) );
			} else {
				delete_user_meta( $user_id, 'billing_landline' );
			}
			if ( ! empty( $data['phone'] ) ) {
				$fields['billing_phone'] = preg_replace( '/\D/', '', jluxe_ascii_digits( sanitize_text_field( $data['phone'] ) ) );
			}
		}
	}
	foreach ( $fields as $key => $value ) {
		update_user_meta( $user_id, $key, $value );
	}
	// به‌روزرسانی کش فقط وقتی متای پیش‌فرض ووکامرس واقعاً تغییر کرده است.
	if ( ! empty( $fields ) && class_exists( 'WC_Customer' ) ) {
		$customer = new WC_Customer( $user_id, true );
		$customer->save();
	}
	// شناسهٔ آدرس ذخیره‌شده برگردانده می‌شود تا کلاینت دقیقاً همان کارت را
	// انتخاب کند (نه آخرین آیتم لیست که ممکن است آدرس دیگری باشد).
	return (string) ( $new_address['id'] ?? $address_id );
}

/** Save the first inline checkout address after an authenticated customer places an order. */
function jluxe_save_inline_checkout_address( int $customer_id, array $data ): void {
	if ( ! is_user_logged_in() || $customer_id < 1 || $customer_id !== get_current_user_id() ) {
		return;
	}
	if ( empty( $_POST['jluxe_inline_address'] ) || ! empty( $_POST['jluxe_saved_address'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Checkout submission is validated by WooCommerce.
		return;
	}
	$address = array(
		'first_name' => (string) ( $data['billing_first_name'] ?? '' ),
		'last_name'  => (string) ( $data['billing_last_name'] ?? '' ),
		'phone'      => (string) ( $data['billing_phone'] ?? '' ),
		'state'      => (string) ( $data['billing_state'] ?? '' ),
		'city'       => (string) ( $data['billing_city'] ?? '' ),
		'address_1'  => (string) ( $data['billing_address_1'] ?? '' ),
		'postcode'   => (string) ( $data['billing_postcode'] ?? '' ),
		'landline'   => (string) ( $data['billing_landline'] ?? '' ),
		'country'    => 'IR',
	);
	if ( '' === trim( $address['first_name'] ) || '' === trim( $address['last_name'] ) || '' === trim( $address['state'] ) || '' === trim( $address['city'] ) || '' === trim( $address['address_1'] ) ) {
		return;
	}
	$address = jluxe_checkout_address_location_names( $address );
	$error_code = '';
	jluxe_save_customer_address( $address, $error_code );
}
add_action( 'woocommerce_checkout_update_user_meta', 'jluxe_save_inline_checkout_address', 20, 2 );

/**
 * AJAX: ذخیرهٔ آدرس جدید در تسویه‌حساب و برگرداندن لیست به‌روز آدرس‌ها.
 */
function jluxe_ajax_save_checkout_address(): void {
	// بررسی دستی nonce تا به‌جای پاسخ متنی «-1»، خطای JSON واضح برگردد.
	$nonce = isset( $_POST['nonce'] ) ? sanitize_text_field( wp_unslash( $_POST['nonce'] ) ) : '';
	if ( ! wp_verify_nonce( $nonce, 'jluxe_checkout_address' ) ) {
		wp_send_json_error(
			array(
				'code'    => 'nonce_expired',
				'message' => 'نشست شما منقضی شده است؛ در حال تازه‌سازی و تلاش دوباره هستیم.',
			),
			403
		);
	}
	if ( ! is_user_logged_in() ) {
		wp_send_json_error( array( 'message' => 'ابتدا وارد شوید.' ) );
	}
	$full_name = isset( $_POST['full_name'] ) && is_scalar( $_POST['full_name'] ) ? sanitize_text_field( wp_unslash( (string) $_POST['full_name'] ) ) : '';
	if ( '' !== trim( $full_name ) ) {
		list( $posted_first_name, $posted_last_name ) = jluxe_split_checkout_full_name( $full_name );
	} else {
		$posted_first_name = isset( $_POST['first_name'] ) ? sanitize_text_field( wp_unslash( $_POST['first_name'] ) ) : '';
		$posted_last_name  = isset( $_POST['last_name'] ) ? sanitize_text_field( wp_unslash( $_POST['last_name'] ) ) : '';
	}
	$data = array(
		'first_name' => $posted_first_name,
		'last_name'  => $posted_last_name,
		'phone'      => isset( $_POST['phone'] ) ? sanitize_text_field( wp_unslash( $_POST['phone'] ) ) : '',
		'state'      => isset( $_POST['state'] ) ? sanitize_text_field( wp_unslash( $_POST['state'] ) ) : '',
		'city'       => isset( $_POST['city'] ) ? sanitize_text_field( wp_unslash( $_POST['city'] ) ) : '',
		'state_name' => isset( $_POST['state_name'] ) ? sanitize_text_field( wp_unslash( $_POST['state_name'] ) ) : '',
		'city_name'  => isset( $_POST['city_name'] ) ? sanitize_text_field( wp_unslash( $_POST['city_name'] ) ) : '',
		'address_1'  => isset( $_POST['address_1'] ) ? sanitize_text_field( wp_unslash( $_POST['address_1'] ) ) : '',
		'postcode'   => isset( $_POST['postcode'] ) ? jluxe_normalize_saved_checkout_postcode( preg_replace( '/\D/', '', jluxe_ascii_digits( sanitize_text_field( wp_unslash( $_POST['postcode'] ) ) ) ) ) : '',
		'landline'   => isset( $_POST['landline'] ) ? sanitize_text_field( wp_unslash( $_POST['landline'] ) ) : '',
		// شناسهٔ آدرس در حال ویرایش (خالی = آدرس جدید). بدون این، ویرایش
		// همیشه به‌عنوان آدرس جدید اضافه می‌شد و تکراری می‌ساخت.
		'address_id' => isset( $_POST['address_id'] ) ? sanitize_text_field( wp_unslash( $_POST['address_id'] ) ) : '',
	);
	if ( '' === trim( (string) $data['first_name'] ) || '' === trim( (string) $data['last_name'] ) ) {
		wp_send_json_error( array( 'message' => 'لطفاً نام و نام خانوادگی کامل را وارد کنید.' ) );
	}
	foreach ( array( 'state', 'city', 'address_1' ) as $required ) {
		if ( '' === trim( (string) $data[ $required ] ) ) {
			wp_send_json_error( array( 'message' => 'لطفاً همهٔ فیلدهای آدرس را تکمیل کنید.' ) );
		}
	}
	// شمارهٔ همراه گیرنده برای دفترچه لازم است و با نرمال‌ساز مشترک پوسته ذخیره می‌شود.
	$normalized_phone = function_exists( 'jluxe_normalize_checkout_mobile' ) ? jluxe_normalize_checkout_mobile( (string) $data['phone'] ) : '';
	if ( '' === $normalized_phone ) {
		wp_send_json_error( array( 'message' => 'تلفن معتبر نیست' ) );
	}
	$data['phone'] = $normalized_phone;

	// همان کنترل چک‌اوت اصلی را اجرا می‌کنیم: شهر شناخته‌شده با استان اشتباه رد،
	// اما نام‌های سفارشی/قدیمی که در فهرست نیستند برای نشانی‌های روستایی مجاز می‌مانند.
	$city_errors = new class() {
		public $items = array();
		public function add( $code, $message, $data = array() ): void {
			$this->items[] = array( 'code' => $code, 'message' => $message, 'data' => $data );
		}
		public function has_errors(): bool {
			return ! empty( $this->items );
		}
		public function get_error_message(): string {
			return $this->items[0]['message'] ?? '';
		}
	};
	jluxe_validate_checkout_iran_city_province(
		array(
			'billing_country' => 'IR',
			'billing_state'   => $data['state'],
			'billing_city'    => $data['city'],
		),
		$city_errors
	);
	if ( $city_errors->has_errors() ) {
		wp_send_json_error( array( 'message' => $city_errors->get_error_message() ) );
	}
	// کدپستی اختیاری است؛ فقط مقدار واردشده باید ده‌رقمی باشد.
	if ( '' !== (string) $data['postcode'] && ! preg_match( '/^\d{10}$/', (string) $data['postcode'] ) ) {
		wp_send_json_error( array( 'message' => 'کدپستی باید ۱۰ رقم باشد.' ) );
	}
	if ( '' !== (string) $data['landline'] ) {
		$data['landline'] = jluxe_normalize_checkout_contact_phone( (string) $data['landline'] );
		if ( '' === $data['landline'] ) {
			wp_send_json_error( array( 'message' => 'تلفن معتبر نیست.' ) );
		}
	}
	$save_error_code = '';
	$saved_id        = jluxe_save_customer_address( $data, $save_error_code );
	if ( '' === $saved_id ) {
		$error_message = ( 'address_limit' === $save_error_code )
			? 'حداکثر ۲۰ آدرس می‌توانید ذخیره کنید؛ لطفاً ابتدا یکی از آدرس‌های قبلی را حذف کنید.'
			: 'ذخیرهٔ آدرس ناموفق بود.';
		wp_send_json_error( array( 'message' => $error_message ) );
	}
	$addresses = jluxe_get_customer_addresses();
	$formatted = array();
	foreach ( $addresses as $entry ) {
		$formatted[] = array(
			'type'    => $entry['type'],
			'label'   => $entry['label'],
			'line'    => jluxe_format_address_line( $entry['address'] ),
			'phone'   => $entry['address']['phone'] ?? '',
			'address' => $entry['address'],
		);
	}
	wp_send_json_success( array( 'addresses' => $formatted, 'saved_id' => $saved_id ) );
}
add_action( 'wp_ajax_jluxe_save_checkout_address', 'jluxe_ajax_save_checkout_address' );

/**
 * AJAX: حذف یک آدرس ذخیره‌شده و برگرداندن لیست به‌روز آدرس‌ها.
 */
function jluxe_ajax_delete_checkout_address(): void {
	$nonce = isset( $_POST['nonce'] ) ? sanitize_text_field( wp_unslash( $_POST['nonce'] ) ) : '';
	if ( ! wp_verify_nonce( $nonce, 'jluxe_checkout_address' ) ) {
		wp_send_json_error(
			array(
				'code'    => 'nonce_expired',
				'message' => 'نشست شما منقضی شده است؛ در حال تازه‌سازی و تلاش دوباره هستیم.',
			),
			403
		);
	}
	if ( ! is_user_logged_in() ) {
		wp_send_json_error( array( 'message' => 'ابتدا وارد شوید.' ) );
	}
	$address_id = isset( $_POST['address_id'] ) ? sanitize_text_field( wp_unslash( $_POST['address_id'] ) ) : '';
	$user_id = get_current_user_id();

	if ( 'billing' === $address_id ) {
		// حذف آدرس صورتحساب نباید شمارهٔ تماس حساب را پاک کند؛ تلفن مستقل از نشانی نگه داشته می‌شود.
		foreach ( array( 'billing_first_name', 'billing_last_name', 'billing_company', 'billing_address_1', 'billing_address_2', 'billing_city', 'billing_state', 'billing_postcode', 'billing_country', 'billing_landline' ) as $key ) {
			delete_user_meta( $user_id, $key );
		}
	} elseif ( 'shipping' === $address_id ) {
		// حذف آدرس ارسال: پاک شدن فیلدهای ارسال از متای کاربر.
		foreach ( array( 'shipping_first_name', 'shipping_last_name', 'shipping_company', 'shipping_address_1', 'shipping_address_2', 'shipping_city', 'shipping_state', 'shipping_postcode', 'shipping_country' ) as $key ) {
			delete_user_meta( $user_id, $key );
		}
	} elseif ( 0 === strpos( $address_id, 'dsn-' ) ) {
		// حذف آدرس DSN: حذف از متای dsn_addresses بر اساس شناسهٔ محتوایی.
		$dsn_addresses = get_user_meta( $user_id, 'dsn_addresses', true );
		if ( is_array( $dsn_addresses ) ) {
			$remaining = array();
			foreach ( $dsn_addresses as $dsn ) {
				if ( ! is_array( $dsn ) ) {
					$remaining[] = $dsn;
					continue;
				}
					$dsn_id = jluxe_dsn_checkout_address_id( $dsn );
				if ( $dsn_id === $address_id ) {
					continue;
				}
				$remaining[] = $dsn;
			}
			update_user_meta( $user_id, 'dsn_addresses', $remaining );
		}
	} else {
		// حذف آدرس ذخیره‌شده از لیست اختصاصی.
		$saved = get_user_meta( $user_id, 'jluxe_saved_addresses', true );
		$deleted_address = null;
		if ( is_array( $saved ) && '' !== $address_id ) {
			$remaining = array();
			foreach ( $saved as $existing ) {
				if ( is_array( $existing ) && (string) ( $existing['id'] ?? '' ) === $address_id ) {
					$deleted_address = $existing;
					continue;
				}
				$remaining[] = $existing;
			}
			if ( null === $deleted_address ) {
				wp_send_json_error( array( 'message' => 'آدرس پیدا نشد؛ صفحه را تازه کنید و دوباره تلاش کنید.' ) );
			}
			update_user_meta( $user_id, 'jluxe_saved_addresses', $remaining );

			// آدرس لیست اختصاصی به‌عنوان billing/shipping پیش‌فرض ووکامرس هم
			// آینه می‌شود؛ حذف همان آینه‌ها مانع نمایش دوبارهٔ آدرس حذف‌شده است.
			foreach ( array( 'billing', 'shipping' ) as $type ) {
				$mirror = array(
					'address_1' => (string) get_user_meta( $user_id, $type . '_address_1', true ),
					'city'      => (string) get_user_meta( $user_id, $type . '_city', true ),
					'state'     => (string) get_user_meta( $user_id, $type . '_state', true ),
					'postcode'  => (string) get_user_meta( $user_id, $type . '_postcode', true ),
					'country'   => (string) get_user_meta( $user_id, $type . '_country', true ),
				);
				if ( jluxe_addresses_equal( $deleted_address, $mirror ) ) {
					$fields_to_delete = array( 'first_name', 'last_name', 'company', 'address_1', 'address_2', 'city', 'state', 'postcode', 'country', 'landline' );
					// billing_phone جدا از آدرس، اطلاعات تماس مشتری است و با حذف نشانی حفظ می‌شود.
					if ( 'billing' !== $type ) {
						$fields_to_delete[] = 'phone';
					}
					foreach ( $fields_to_delete as $field ) {
						delete_user_meta( $user_id, $type . '_' . $field );
					}
				}
			}
		}
	}
	$addresses = jluxe_get_customer_addresses();
	$formatted = array();
	foreach ( $addresses as $entry ) {
		$formatted[] = array(
			'type'    => $entry['type'],
			'label'   => $entry['label'],
			'line'    => jluxe_format_address_line( $entry['address'] ),
			'phone'   => $entry['address']['phone'] ?? '',
			'address' => $entry['address'],
		);
	}
	wp_send_json_success( array( 'addresses' => $formatted ) );
}
add_action( 'wp_ajax_jluxe_delete_checkout_address', 'jluxe_ajax_delete_checkout_address' );

/** AJAX: issue a fresh checkout-address nonce for an authenticated customer. */
function jluxe_ajax_refresh_checkout_address_nonce(): void {
	if ( ! is_user_logged_in() ) {
		wp_send_json_error( array( 'message' => 'ابتدا وارد شوید.' ), 401 );
	}
	wp_send_json_success( array( 'nonce' => wp_create_nonce( 'jluxe_checkout_address' ) ) );
}
add_action( 'wp_ajax_jluxe_refresh_checkout_address_nonce', 'jluxe_ajax_refresh_checkout_address_nonce' );


/**
 * نام استان‌های ایران (کد → نام) برای لیست انتخاب استان.
 *
 * @return array<string, string>
 */
function jluxe_checkout_provinces(): array {
	if ( function_exists( 'WC' ) && WC() && WC()->countries ) {
		$states = WC()->countries->get_states( 'IR' );
		if ( is_array( $states ) && ! empty( $states ) ) {
			return $states;
		}
	}
	// Fallback: نام‌های فارسی استاندارد.
	return array(
		'THR' => 'تهران', 'ABZ' => 'البرز', 'EAZ' => 'آذربایجان شرقی',
		'WAZ' => 'آذربایجان غربی', 'ADL' => 'اردبیل', 'ESF' => 'اصفهان',
		'ILM' => 'ایلام', 'BHR' => 'بوشهر', 'CHB' => 'چهارمحال و بختیاری',
		'KHZ' => 'خوزستان', 'FRS' => 'فارس', 'GZN' => 'قزوین',
		'GIL' => 'گیلان', 'GLS' => 'گلستان', 'LRS' => 'لرستان',
		'MKZ' => 'مرکزی', 'MZN' => 'مازندران', 'HRZ' => 'هرمزگان',
		'HDN' => 'همدان', 'YZD' => 'یزد', 'KRH' => 'کرمانشاه',
		'KRN' => 'کرمان', 'KRD' => 'کردستان', 'KBD' => 'کهگیلویه و بویراحمد',
		'SKH' => 'خراسان جنوبی', 'RKH' => 'خراسان رضوی', 'NKH' => 'خراسان شمالی',
		'SMN' => 'سمنان', 'SBN' => 'سیستان و بلوچستان', 'ZJN' => 'زنجان',
		'QHM' => 'قم',
	);
}

/**
 * بارگذاری استایل و اسکریپت مدیریت آدرس در تسویه‌حساب اصلی.
 */
function jluxe_enqueue_checkout_login_assets(): void {
	if ( ! function_exists( 'is_checkout' ) || ! is_checkout() || ( function_exists( 'is_order_received_page' ) && is_order_received_page() ) ) {
		return;
	}
	$style_path = JLUXE_THEME_DIR . '/assets/css/checkout-login.css';
	if ( is_file( $style_path ) ) {
		wp_enqueue_style(
			'jluxe-checkout-login',
			JLUXE_THEME_URI . '/assets/css/checkout-login.css',
			array(),
			(string) filemtime( $style_path )
		);
	}
	$path = JLUXE_THEME_DIR . '/assets/js/checkout-login.js';
	$url = JLUXE_THEME_URI . '/assets/js/checkout-login.js';
	$min_path = JLUXE_ASSET_DIR . '/checkout-login.min.js';
	if ( ! jluxe_is_dev() && is_file( $min_path ) ) {
		$path = $min_path;
		$url = JLUXE_ASSET_URI . '/checkout-login.min.js';
	}
	if ( is_file( $path ) ) {
		wp_enqueue_script(
			'jluxe-checkout-login',
			$url,
			array(),
			(string) filemtime( $path ),
			array( 'in_footer' => true, 'strategy' => 'defer' )
		);
	}
	// فقط ajaxUrl و nonce لازم است؛ استان/شهر همان فیلدهای واقعی ووکامرس‌اند
	// و دادهٔ آن‌ها (jluxe_iran_cities) از مسیر دیگری (JLuxeThemeSettings)
	// به JS تم می‌رسد. localize کردن دوبارهٔ آن‌ها فقط payload مرده بود.
	wp_localize_script( 'jluxe-checkout-login', 'JLUXE_CHECKOUT_ADDRESS', array(
		'ajaxUrl' => admin_url( 'admin-ajax.php' ),
		'nonce'   => wp_create_nonce( 'jluxe_checkout_address' ),
	) );
}
add_action( 'wp_enqueue_scripts', 'jluxe_enqueue_checkout_login_assets', 23 );


/** Recover a checkout identity phone from OTP's national form, then billing metadata. */
function jluxe_checkout_identity_phone_from_meta( $otp_phone, $billing_phone ): string {
	if ( ! function_exists( 'jluxe_normalize_phone' ) ) {
		return '';
	}
	foreach ( array( $otp_phone, $billing_phone ) as $stored_phone ) {
		if ( ! is_scalar( $stored_phone ) ) {
			continue;
		}
		$normalized = jluxe_normalize_phone( (string) $stored_phone );
		if ( '' !== $normalized ) {
			return '0' . $normalized;
		}
	}
	return '';
}

/**
 * رندر بخش آدرس در تسویه‌حساب اصلی: نام/نام خانوادگی + تلفن (از OTP) +
 * لیست آدرس‌های ذخیره‌شده + آکاردئون آدرس جدید.
 *
 * فقط برای مشتری لاگین‌کرده نمایش داده می‌شود.
 */
function jluxe_render_address_selector(): void {
	if ( ! is_user_logged_in() ) {
		return;
	}
	$addresses = jluxe_get_customer_addresses();
	$has_saved_addresses = ! empty( $addresses );
	$user = wp_get_current_user();
	$phone = jluxe_checkout_identity_phone_from_meta(
		get_user_meta( get_current_user_id(), 'jluxe_phone', true ),
		get_user_meta( get_current_user_id(), 'billing_phone', true )
	);
	$first_name = get_user_meta( get_current_user_id(), 'billing_first_name', true );
	$last_name  = get_user_meta( get_current_user_id(), 'billing_last_name', true );
	if ( '' === $first_name && $user ) {
		$first_name = $user->first_name;
	}
	if ( '' === $last_name && $user ) {
		$last_name = $user->last_name;
	}
	$jluxe_checkout = function_exists( 'WC' ) && WC() ? WC()->checkout : null;
	$jluxe_billing_fields = $jluxe_checkout ? $jluxe_checkout->get_checkout_fields( 'billing' ) : array();
	$identity_requirements = array();
	foreach ( array( 'first_name' => 'billing_first_name', 'last_name' => 'billing_last_name', 'phone' => 'billing_phone' ) as $identity_key => $billing_key ) {
		$identity_requirements[ $identity_key ] = isset( $jluxe_billing_fields[ $billing_key ] )
			? ! empty( $jluxe_billing_fields[ $billing_key ]['required'] )
			: true;
	}
	?>
	<section class="jluxe-checkout-addresses" data-jluxe-address-selector aria-labelledby="jluxe-checkout-addresses-title" data-jluxe-address-nonce="<?php echo esc_attr( wp_create_nonce( 'jluxe_checkout_address' ) ); ?>" data-jluxe-has-saved-addresses="<?php echo $has_saved_addresses ? '1' : '0'; ?>">
		<header class="jluxe-checkout-addresses__heading">
			<h2 class="jluxe-checkout-addresses__title" id="jluxe-checkout-addresses-title">آدرس تحویل</h2>
		</header>


		<?php // لیست همیشه رندر می‌شود (حتی خالی) تا بعد از ذخیرهٔ آدرس جدید،
			// آدرس بلافاصله به لیست اضافه و قابل انتخاب شود. ?>
			<div class="jluxe-checkout-addresses__list" role="radiogroup" aria-label="انتخاب آدرس تحویل" data-jluxe-address-list>
				<?php foreach ( $addresses as $index => $entry ) : ?>
					<?php
					$address_id = (string) ( $entry['address']['id'] ?? ( $entry['type'] . '-' . $index ) );
					$radio_id   = 'jluxe-saved-address-' . $address_id;
					?>
					<div class="jluxe-checkout-addresses__card<?php echo 0 === $index ? ' is-selected' : ''; ?>" data-jluxe-address-card>
						<input id="<?php echo esc_attr( $radio_id ); ?>" type="radio" name="jluxe_saved_address" value="<?php echo esc_attr( 'address-' . $address_id ); ?>" data-jluxe-address-type="<?php echo esc_attr( $entry['type'] ); ?>"<?php checked( 0 === $index ); ?> data-jluxe-address-option />
						<label class="jluxe-checkout-addresses__choice" for="<?php echo esc_attr( $radio_id ); ?>">
							<span class="jluxe-checkout-addresses__radio" aria-hidden="true"></span>
							<span class="jluxe-checkout-addresses__card-body">
								<span class="jluxe-checkout-addresses__card-label"><?php echo esc_html( $entry['label'] ); ?></span>
								<span class="jluxe-checkout-addresses__card-line"><?php echo esc_html( jluxe_format_address_line( $entry['address'] ) ); ?></span>
								<?php if ( ! empty( $entry['address']['phone'] ) ) : ?>
									<span class="jluxe-checkout-addresses__card-phone" dir="ltr"><?php echo esc_html( $entry['address']['phone'] ); ?></span>
								<?php endif; ?>
							</span>
						</label>
						<span class="jluxe-checkout-addresses__actions">
							<button type="button" class="jluxe-checkout-addresses__action" data-jluxe-address-edit aria-label="ویرایش آدرس" title="ویرایش آدرس">
								<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
							</button>
							<button type="button" class="jluxe-checkout-addresses__action jluxe-checkout-addresses__action--danger" data-jluxe-address-delete aria-label="حذف آدرس" title="حذف آدرس">
								<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
							</button>
						</span>
						<span class="jluxe-checkout-addresses__data" data-jluxe-address-data hidden><?php echo esc_attr( wp_json_encode( $entry['address'] ) ); ?></span>
					</div>
				<?php endforeach; ?>
			</div>

		<p class="jluxe-checkout-addresses__status" data-jluxe-address-selection-status role="status" aria-live="polite" hidden></p>

		<?php if ( $has_saved_addresses ) : ?>
		<div class="jluxe-checkout-addresses__inline-fields" data-jluxe-inline-address-fields hidden><input type="hidden" name="jluxe_inline_address" value="1" /></div>
		<button type="button" class="jluxe-checkout-addresses__add jluxe-checkout-action-button jluxe-checkout-action-button--secondary" data-jluxe-address-toggle aria-expanded="false" aria-haspopup="dialog">
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
			<span>وارد کردن آدرس جدید</span>
		</button>

		<div class="jluxe-checkout-addresses__modal" data-jluxe-address-modal hidden>
		<div class="jluxe-checkout-addresses__form" data-jluxe-address-form role="dialog" aria-modal="true" aria-labelledby="jluxe-address-form-title">
			<div class="jluxe-checkout-addresses__form-header">
				<h3 class="jluxe-checkout-addresses__form-title" id="jluxe-address-form-title" data-jluxe-address-form-title>افزودن آدرس جدید</h3>
				<button type="button" class="jluxe-checkout-addresses__close" data-jluxe-address-close aria-label="بستن">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
				</button>
			</div>
			<div class="jluxe-checkout-addresses__fields">
				<div class="jluxe-checkout-addresses__identity jluxe-checkout-addresses__identity--modal" data-jluxe-identity-wrapper>
					<div class="jluxe-checkout-addresses__field jluxe-checkout-addresses__field--wide">
						<label for="jluxe-identity-full-name">نام و نام خانوادگی</label>
						<input type="text" id="jluxe-identity-full-name" value="<?php echo esc_attr( trim( $first_name . ' ' . $last_name ) ); ?>" placeholder="مثلاً سارا محمدی" autocomplete="name" data-jluxe-full-name="modal" required aria-required="true" />
						<input type="hidden" value="<?php echo esc_attr( $first_name ); ?>" data-jluxe-identity-field="first_name" data-jluxe-identity-required="1" />
						<input type="hidden" value="<?php echo esc_attr( $last_name ); ?>" data-jluxe-identity-field="last_name" data-jluxe-identity-required="1" />
					</div>
					<div class="jluxe-checkout-addresses__field jluxe-checkout-addresses__field--wide">
						<label for="jluxe-identity-phone">شماره موبایل</label>
						<input type="tel" id="jluxe-identity-phone" value="<?php echo esc_attr( $phone ); ?>" dir="ltr" inputmode="tel" autocomplete="tel" data-jluxe-identity-field="phone" data-jluxe-identity-required="<?php echo $identity_requirements['phone'] ? '1' : '0'; ?>" <?php echo $identity_requirements['phone'] ? 'required aria-required="true"' : 'aria-required="false"'; ?> />
					</div>
				</div>
				<?php
				// استان/شهر همان فیلدهای واقعی ووکامرس (billing_state/billing_city)
				// هستند تا مکانیزم لود شهر (تم/پلاگین) دقیقاً روی همان‌ها کار کند.
				if ( isset( $jluxe_billing_fields['billing_state'] ) ) :
					woocommerce_form_field( 'billing_state', $jluxe_billing_fields['billing_state'], $jluxe_checkout->get_value( 'billing_state' ) );
				endif;
				if ( isset( $jluxe_billing_fields['billing_city'] ) ) :
					woocommerce_form_field( 'billing_city', $jluxe_billing_fields['billing_city'], $jluxe_checkout->get_value( 'billing_city' ) );
				endif;
				?>
				<div class="jluxe-checkout-addresses__field jluxe-checkout-addresses__field--wide">
					<label for="jluxe-new-address-1">آدرس دقیق تحویل</label>
					<textarea id="jluxe-new-address-1" rows="2" placeholder="خیابان، کوچه، پلاک، واحد" data-jluxe-new-field="address_1" autocomplete="street-address"></textarea>
				</div>
				<div class="jluxe-checkout-addresses__field">
					<label for="jluxe-new-address-postcode">کد پستی</label>
					<input type="text" id="jluxe-new-address-postcode" inputmode="numeric" maxlength="20" dir="ltr" data-jluxe-new-field="postcode" autocomplete="postal-code" aria-describedby="jluxe-new-address-postcode-help" placeholder="کد پستی ۱۰ رقمی (برای ارسال دقیق‌تر)" /><p id="jluxe-new-address-postcode-help" class="jluxe-checkout-addresses__help">وارد کردن کد پستی ۱۰ رقمی باعث ارسال سریع‌تر و تحویل دقیق‌تر بسته می‌شود؛ اگر الان در دسترس ندارید، می‌توانید این کادر را خالی بگذارید.</p>
				</div>
				<button type="button" class="jluxe-checkout-optional-toggle" data-jluxe-optional-toggle aria-expanded="false" aria-controls="jluxe-modal-optional-fields">+ افزودن تلفن ثابت</button>
				<div id="jluxe-modal-optional-fields" class="jluxe-checkout-optional-group" data-jluxe-optional-group hidden>
					<div class="jluxe-checkout-addresses__field jluxe-checkout-addresses__field--wide">
						<label for="jluxe-new-address-landline">تلفن ثابت</label>
						<input type="tel" id="jluxe-new-address-landline" dir="ltr" data-jluxe-new-field="landline" autocomplete="tel" />
					</div>
				</div>
			</div>
			<p class="jluxe-checkout-addresses__status" data-jluxe-address-status role="status" aria-live="polite" hidden></p>
			<button type="button" class="jluxe-checkout-action-button jluxe-checkout-action-button--primary" data-jluxe-address-save>ذخیره آدرس</button>
		</div>
		</div>
		<noscript>
			<style>
				body.woocommerce-checkout .jluxe-checkout-addresses__modal[hidden] { display: block !important; position: static; inset: auto; z-index: auto; overflow: visible; padding: 0; background: transparent; }
				body.woocommerce-checkout .jluxe-checkout-addresses__modal[hidden] .jluxe-checkout-addresses__form { width: 100%; max-height: none; overflow: visible; box-shadow: none; }
				body.woocommerce-checkout.logged-in .woocommerce-billing-fields { display: block !important; }
			</style>
			<p role="status">برای ثبت سفارش بدون جاوااسکریپت، اطلاعات گیرنده و نشانی را در فیلدهای معمول ووکامرس وارد کنید؛ مدیریت و ذخیرهٔ کارت‌های آدرس به جاوااسکریپت نیاز دارد.</p>
		</noscript>
		<?php else : ?>
			<div class="jluxe-checkout-addresses__inline-fields" data-jluxe-inline-address-fields>
				<input type="hidden" name="jluxe_inline_address" value="1" />
			</div>
		<?php endif; ?>
	</section>
	<?php
}

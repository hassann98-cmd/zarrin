<?php
/**
 * Plugin Name: Desiano Address Checkout Flow
 * Description: ویجت المنتور: انتخاب آدرس با نقشه (نشان)، ثبت آدرس، خلاصه سفارش و انتخاب درگاه (ایجکس) - مهمان و کاربر. با کنترل‌های کامل استایل. شورتکد: [dsn_address_flow]
 * Version: 1.3.1
 * Text Domain: dsn-acf
 */
if ( ! defined( 'ABSPATH' ) ) exit;

final class DSN_ACF {
	const META = 'dsn_addresses';
	const SEL  = 'dsn_selected_address';
	const VIA  = 'dsn-address-flow';

	static function is_plugin_file( $file ): bool {
		if ( ! defined( 'WP_PLUGIN_DIR' ) ) {
			return false;
		}

		$plugin_dir = rtrim( str_replace( '\\', '/', WP_PLUGIN_DIR ), '/' ) . '/';
		$file       = str_replace( '\\', '/', (string) $file );
		return 0 === strpos( $file, $plugin_dir );
	}

	static function init() {
		add_shortcode( 'dsn_address_flow', [ __CLASS__, 'shortcode' ] );
		foreach ( [ 'list', 'save', 'delete', 'select', 'summary', 'coupon', 'gateways', 'pay', 'geocode' ] as $a ) {
			add_action( "wp_ajax_dsn_$a", [ __CLASS__, "ajax_$a" ] );
			add_action( "wp_ajax_nopriv_dsn_$a", [ __CLASS__, "ajax_$a" ] );
		}
		add_action( 'woocommerce_thankyou', [ __CLASS__, 'maybe_empty_cart' ] );
		add_action( 'wp_enqueue_scripts', [ __CLASS__, 'register_assets' ], 5 );
		add_action( 'elementor/widgets/register', function ( $wm ) {
			require_once __DIR__ . '/includes/class-widget.php';
			$wm->register( new DSN_ACF_Widget() );
		} );
		add_action( 'admin_menu', function () {
			add_submenu_page( 'woocommerce', 'تنظیمات آدرس و پرداخت (نشان)', 'نقشه و آدرس نشان', 'manage_options', 'dsn-acf', [ __CLASS__, 'settings_page' ], 59 );
		}, 60 );
		if ( self::is_plugin_file( __FILE__ ) ) {
			add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), function ( $links ) {
				array_unshift( $links, '<a href="' . esc_url( admin_url( 'admin.php?page=dsn-acf' ) ) . '">تنظیمات نقشه</a>' );
				return $links;
			} );
		}
		add_action( 'admin_init', function () {
			register_setting( 'dsn_acf', 'dsn_acf_map_key', [ 'sanitize_callback' => 'sanitize_text_field' ] );
			register_setting( 'dsn_acf', 'dsn_acf_service_key', [ 'sanitize_callback' => 'sanitize_text_field' ] );
		} );
	}

	static function settings_page() {
		?>
		<div class="wrap"><h1>تنظیمات نقشه نشان</h1>
		<p>کلیدها را از <a href="https://platform.neshan.org" target="_blank">platform.neshan.org</a> بگیرید. اگر خالی بماند، از OpenStreetMap استفاده می‌شود (دقت و زبان فارسی ضعیف‌تر).</p>
		<form method="post" action="options.php" style="max-width:600px">
			<?php settings_fields( 'dsn_acf' ); ?>
			<table class="form-table">
				<tr><th>کلید نقشه (web.xxxx)</th><td><input class="regular-text" dir="ltr" name="dsn_acf_map_key" value="<?php echo esc_attr( get_option( 'dsn_acf_map_key' ) ); ?>"></td></tr>
				<tr><th>کلید سرویس (service.xxxx)</th><td><input class="regular-text" dir="ltr" name="dsn_acf_service_key" value="<?php echo esc_attr( get_option( 'dsn_acf_service_key' ) ); ?>"><p class="description">برای تبدیل مختصات به آدرس؛ فقط سمت سرور استفاده می‌شود.</p></td></tr>
			</table>
			<?php submit_button(); ?>
		</form></div>
		<?php
	}

	static function provinces() {
		static $cache = null;
		if ( null === $cache ) {
			$f = dirname( __DIR__ ) . '/data/iran-cities.json';
			$d = is_readable( $f ) ? json_decode( file_get_contents( $f ), true ) : null;
			$cache = is_array( $d ) ? array_keys( $d ) : [ 'آذربایجان شرقی','آذربایجان غربی','اردبیل','اصفهان','البرز','ایلام','بوشهر','تهران','چهارمحال و بختیاری','خراسان جنوبی','خراسان رضوی','خراسان شمالی','خوزستان','زنجان','سمنان','سیستان و بلوچستان','فارس','قزوین','قم','کردستان','کرمان','کرمانشاه','کهگیلویه و بویراحمد','گلستان','گیلان','لرستان','مازندران','مرکزی','هرمزگان','همدان','یزد' ];
		}
		return $cache;
	}

	/** Reject a listed city assigned to a different province; keep unlisted localities valid. */
	static function city_matches_province( $province, $city ) {
		static $province_cities = null;
		if ( null === $province_cities ) {
			$path = dirname( __DIR__ ) . '/data/iran-cities.json';
			$data = is_readable( $path ) ? json_decode( file_get_contents( $path ), true ) : null;
			$province_cities = is_array( $data ) ? $data : array();
		}
		$location_key = static function ( $value ) {
			$value = self::norm( $value );
			return preg_replace( '/[\\s\\p{Z}\\x{200c}\\x{200d}]+/u', '', $value );
		};
		$province_key = $location_key( $province );
		$city_key = $location_key( $city );
		if ( '' === $province_key || '' === $city_key ) {
			return false;
		}

		$listed_here = false;
		$listed_elsewhere = false;
		foreach ( $province_cities as $listed_province => $cities ) {
			if ( ! is_array( $cities ) ) continue;
			foreach ( $cities as $listed_city ) {
				if ( $city_key !== $location_key( $listed_city ) ) continue;
				if ( $province_key === $location_key( $listed_province ) ) {
					$listed_here = true;
				} else {
					$listed_elsewhere = true;
				}
			}
		}
		return ! $listed_elsewhere || $listed_here;
	}

	static function need_phone() {
		return ! is_user_logged_in() || ! get_user_meta( get_current_user_id(), 'billing_phone', true );
	}

	/** متن‌های قابل ویرایش: کلید => [برچسب در المنتور, پیش‌فرض] */
	static function texts() {
		return [
			'list_title' => [ 'عنوان صفحه آدرس‌ها', 'انتخاب آدرس تحویل' ],
			'loading'    => [ 'متن لودینگ (زیر انیمیشن)', 'لطفاً منتظر بمانید' ],
			'empty'      => [ 'متن بدون آدرس', 'آدرسی وارد نشده' ],
			'add'        => [ 'دکمه افزودن آدرس', 'افزودن آدرس' ],
			'next'       => [ 'دکمه ادامه', 'ادامه' ],
			'edit'       => [ 'دکمه ویرایش آدرس', 'تغییر / ویرایش' ],
			'map_title'  => [ 'پاپ‌آپ نقشه: عنوان', 'تعیین موقعیت روی نقشه' ],
			'map_hint'   => [ 'پاپ‌آپ نقشه: راهنما', 'نقشه را حرکت دهید تا پین روی محل دقیق قرار گیرد.' ],
			'outside'    => [ 'پیام خطا: خارج از ایران', 'موقعیت انتخاب‌شده خارج از ایران است. لطفاً نقطه‌ای داخل ایران انتخاب کنید.' ],
			'locate'     => [ 'دکمه تشخیص موقعیت', '📍 تشخیص موقعیت من' ],
			'set_loc'    => [ 'دکمه ثبت موقعیت', 'ثبت موقعیت مکانی' ],
			'manual'     => [ 'دکمه ثبت دستی', 'ثبت دستی آدرس' ],
			'form_title' => [ 'فرم: عنوان', 'ثبت آدرس' ],
			'first_name' => [ 'برچسب نام', 'نام' ],
			'last_name'  => [ 'برچسب نام خانوادگی', 'نام خانوادگی' ],
			'phone'      => [ 'برچسب موبایل', 'شماره موبایل' ],
			'map_addr'   => [ 'برچسب آدرس نقشه', 'آدرس انتخاب‌شده روی نقشه' ],
			'edit_loc'   => [ 'دکمه ویرایش موقعیت', 'ویرایش موقعیت' ],
			'form_hint'  => [ 'متن راهنمای زیر آدرس', 'اگر آدرس نادرست است می‌توانید از ثبت دستی آدرس استفاده کنید.' ],
			'province'   => [ 'برچسب استان', 'استان' ],
			'province_ph'=> [ 'متن پیش‌فرض لیست استان', 'انتخاب استان' ],
			'city'       => [ 'برچسب شهر', 'شهر' ],
			'city_ph'    => [ 'متن پیش‌فرض لیست شهر', 'انتخاب شهر' ],
			'city_first' => [ 'متن لیست شهر (قبل از انتخاب استان)', 'ابتدا استان را انتخاب کنید' ],
			'address'    => [ 'برچسب آدرس دقیق', 'آدرس دقیق' ],
			'plaque'     => [ 'برچسب پلاک', 'پلاک' ],
			'postcode'   => [ 'برچسب کدپستی', 'کدپستی' ],
			'save'       => [ 'دکمه ثبت آدرس', 'ثبت آدرس' ],
			'delete'     => [ 'لینک حذف آدرس', 'حذف این آدرس' ],
			'sum_title'  => [ 'جزئیات سفارش: عنوان', 'جزئیات سفارش' ],
			'deliver_to' => [ 'عنوان آدرس تحویل', 'آدرس تحویل' ],
			'pay'        => [ 'دکمه پرداخت', 'پرداخت' ],
			'back'       => [ 'دکمه بازگشت', 'بازگشت به آدرس‌ها' ],
			'gw_title'   => [ 'پاپ‌آپ درگاه: عنوان', 'انتخاب درگاه پرداخت' ],
			'gw_confirm' => [ 'دکمه تایید پرداخت', 'تایید و پرداخت' ],
		];
	}

	static function default_cfg() {
		$t = [];
		foreach ( self::texts() as $k => $d ) $t[ $k ] = $d[1];
		return [ 't' => $t, 'map' => [ 'lat' => 35.6892, 'lng' => 51.3890, 'zoom' => 12, 'type' => 'standard-day', 'locate' => true ], 'preview' => 'none' ];
	}

	static function root_html( $cfg ) {
		$t = isset( $cfg['t']['loading'] ) ? $cfg['t']['loading'] : 'لطفاً منتظر بمانید';
		return '<div class="dsn-root" dir="rtl" data-dsn="' . esc_attr( wp_json_encode( $cfg ) ) . '"><div class="dsn-view"><div class="dsn-wrap"><div class="dsn-loader" role="status" aria-live="polite"><span class="dsn-spin" aria-hidden="true"></span><div class="dsn-loader-t">' . esc_html( $t ) . '</div></div></div></div><div class="dsn-layer"></div></div>';
	}

	static function register_assets() {
		if ( ! class_exists( 'WooCommerce' ) ) return;
		$u  = self::is_plugin_file( __FILE__ )
			? plugin_dir_url( __FILE__ )
			: trailingslashit( get_template_directory_uri() ) . 'inc/dsn-address-flow/';
		$mk = trim( (string) get_option( 'dsn_acf_map_key' ) );
		if ( $mk ) {
			wp_register_style( 'leaflet', 'https://static.neshan.org/sdk/leaflet/1.4.0/leaflet.css', [], null );
			wp_register_script( 'leaflet', 'https://static.neshan.org/sdk/leaflet/1.4.0/leaflet.js', [], null, true );
		} else {
			wp_register_style( 'leaflet', 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css', [], '1.9.4' );
			wp_register_script( 'leaflet', 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js', [], '1.9.4', true );
		}
		$css_path = __DIR__ . '/assets/app.css';
		$js_path  = __DIR__ . '/assets/app.js';
		wp_register_style( 'dsn-acf', $u . 'assets/app.css', [ 'leaflet' ], is_file( $css_path ) ? (string) filemtime( $css_path ) : '1.3.1' );
		wp_register_script( 'dsn-acf', $u . 'assets/app.js', [ 'leaflet' ], is_file( $js_path ) ? (string) filemtime( $js_path ) : '1.3.1', true );
		wp_localize_script( 'dsn-acf', 'DSN', [
			'ajax'      => admin_url( 'admin-ajax.php' ),
			'nonce'     => '',
			'provinces' => self::provinces(),
			'mapKey'    => $mk,
			'tiles'     => 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
			'needPhone'      => self::need_phone(),
			'termsRequired'  => (int) get_option( 'woocommerce_terms_page_id', 0 ) > 0,
			'termsUrl'       => (int) get_option( 'woocommerce_terms_page_id', 0 ) ? get_permalink( (int) get_option( 'woocommerce_terms_page_id', 0 ) ) : '',
			'couponsEnabled' => function_exists( 'wc_coupons_enabled' ) && wc_coupons_enabled(),
			'citiesUrl'      => function_exists( 'get_theme_file_uri' ) ? get_theme_file_uri( 'inc/data/iran-cities.json' ) : $u . '../data/iran-cities.json',
			'bbox'      => [ 24.0, 43.5, 40.5, 64.0 ],
		] );
	}

	static function shortcode() {
		if ( ! class_exists( 'WooCommerce' ) ) return '';
		wp_enqueue_style( 'dsn-acf' );
		wp_enqueue_script( 'dsn-acf' );
		return self::root_html( self::default_cfg() );
	}

	/* ---------- storage (کاربر: user meta | مهمان: WC session) ---------- */
	static function guard( $check_nonce = true ) {
		if ( $check_nonce ) check_ajax_referer( 'dsn_acf', 'nonce' );
		if ( function_exists( 'wc_load_cart' ) && null === WC()->cart ) wc_load_cart();
		if ( ! is_user_logged_in() && WC()->session ) WC()->session->set_customer_session_cookie( true );
	}
	static function addresses() {
		$session = function_exists( 'WC' ) && WC() ? WC()->session : null;
		$a = is_user_logged_in() ? get_user_meta( get_current_user_id(), self::META, true ) : ( $session ? $session->get( self::META ) : array() );
		return is_array( $a ) ? array_values( $a ) : [];
	}
	static function put_addresses( $list ) {
		if ( is_user_logged_in() ) update_user_meta( get_current_user_id(), self::META, $list );
		elseif ( function_exists( 'WC' ) && WC() && WC()->session ) WC()->session->set( self::META, $list );
	}
	static function put_sel( $id ) {
		if ( is_user_logged_in() ) update_user_meta( get_current_user_id(), self::SEL, $id );
		elseif ( function_exists( 'WC' ) && WC() && WC()->session ) WC()->session->set( self::SEL, $id );
	}
	static function state() {
		$list = self::addresses();
		$session = function_exists( 'WC' ) && WC() ? WC()->session : null;
		$sel  = is_user_logged_in() ? get_user_meta( get_current_user_id(), self::SEL, true ) : ( $session ? $session->get( self::SEL ) : '' );
		if ( ! in_array( $sel, wp_list_pluck( $list, 'id' ), true ) ) $sel = '';
		return [ 'addresses' => $list, 'selected' => $sel ];
	}
	static function selected() {
		$s = self::state();
		foreach ( $s['addresses'] as $a ) if ( $a['id'] === $s['selected'] ) return $a;
		return null;
	}

	static function ajax_list() {
		self::guard( false );
		$s = self::state();
		$s['nonce'] = wp_create_nonce( 'dsn_acf' ); // بعد از ساخت سشن مهمان ساخته می‌شود
		wp_send_json_success( $s );
	}

	/* ---------- geocode (سمت سرور؛ فقط داخل ایران) ---------- */
	static function in_bbox( $lat, $lng ) {
		return $lat >= 24.0 && $lat <= 40.5 && $lng >= 43.5 && $lng <= 64.0;
	}
	static function norm( $s ) {
		return trim( preg_replace( '/\s+/u', ' ', str_replace( [ 'ي', 'ك' ], [ 'ی', 'ک' ], (string) $s ) ) );
	}
	static function en2fa_digits( $s ) {
		if ( function_exists( 'jluxe_ascii_digits' ) ) {
			return jluxe_ascii_digits( (string) $s );
		}
		return strtr( (string) $s, [
			'۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
			'٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
		] );
	}
	static function match_province( $state ) {
		$st = self::norm( preg_replace( '/^استان\s+/u', '', (string) $state ) );
		if ( $st === '' ) return '';
		$best = '';
		foreach ( self::provinces() as $p ) {
			$pn = self::norm( $p );
			if ( $pn === $st ) return $p;
			if ( strpos( $st, $pn ) !== false && strlen( $pn ) > strlen( $best ) ) $best = $p;
		}
		return $best;
	}
	static function nominatim( $lat, $lng ) {
		$r = wp_remote_get( add_query_arg( [ 'format' => 'jsonv2', 'accept-language' => 'fa', 'zoom' => 18, 'addressdetails' => 1, 'lat' => $lat, 'lon' => $lng ], 'https://nominatim.openstreetmap.org/reverse' ), [ 'timeout' => 8, 'user-agent' => 'DSN-Address-Flow/1.3 (' . home_url() . ')' ] );
		return is_wp_error( $r ) ? [] : (array) json_decode( wp_remote_retrieve_body( $r ), true );
	}

	static function ajax_geocode() {
		self::guard();
		$lat = (float) ( $_POST['lat'] ?? 0 );
		$lng = (float) ( $_POST['lng'] ?? 0 );
		$out_msg = 'موقعیت انتخاب‌شده خارج از ایران است. لطفاً نقطه‌ای داخل ایران انتخاب کنید.';
		if ( ! $lat || ! $lng ) wp_send_json_error( [ 'message' => 'مختصات نامعتبر است.' ] );
		if ( ! self::in_bbox( $lat, $lng ) ) wp_send_json_error( [ 'code' => 'outside', 'message' => $out_msg ] );

		$ck = 'dsn_geo2_' . md5( round( $lat, 5 ) . ',' . round( $lng, 5 ) );
		if ( $c = get_transient( $ck ) ) wp_send_json_success( $c );

		if ( function_exists( 'jluxe_security_rate_limit' ) ) {
			$client_ip = function_exists( 'jluxe_theme_get_client_ip' ) ? jluxe_theme_get_client_ip() : sanitize_text_field( (string) ( $_SERVER['REMOTE_ADDR'] ?? 'unknown' ) );
			if ( ! jluxe_security_rate_limit( 'dsn_geocode_ip', $client_ip, 45, 5 * MINUTE_IN_SECONDS ) ) {
				wp_send_json_error( [ 'message' => 'تعداد درخواست‌های نقشه بیش از حد مجاز است؛ لطفاً کمی بعد دوباره تلاش کنید.' ], 429 );
			}
		}

		$f = [ 'province' => '', 'city' => '', 'street' => '', 'alley' => '', 'plaque' => '', 'postcode' => '' ];
		$skey = trim( (string) get_option( 'dsn_acf_service_key' ) );
		$n = [];
		if ( $skey ) {
			$r = wp_remote_get( add_query_arg( [ 'lat' => $lat, 'lng' => $lng ], 'https://api.neshan.org/v5/reverse' ), [ 'timeout' => 8, 'headers' => [ 'Api-Key' => $skey ] ] );
			$n = is_wp_error( $r ) ? [] : (array) json_decode( wp_remote_retrieve_body( $r ), true );
		}
		$from_neshan = ! empty( $n['formatted_address'] ) || ! empty( $n['state'] );
		if ( $from_neshan ) {
			$f['province'] = self::match_province( $n['state'] ?? '' );
			$f['city']     = self::norm( $n['city'] ?? ( $n['county'] ?? '' ) );
			$f['street']   = self::norm( $n['route_name'] ?? '' );
			foreach ( preg_split( '/[،,]/u', (string) ( $n['formatted_address'] ?? '' ) ) as $seg ) {
				$seg = self::norm( $seg );
				if ( $seg === '' ) continue;
				if ( ! $f['street'] && preg_match( '/^(خیابان|بلوار|بزرگراه|اتوبان|جاده|میدان)/u', $seg ) ) $f['street'] = $seg;
				elseif ( ! $f['alley'] && preg_match( '/^(کوچه|بن\s?بست|پاساژ)/u', $seg ) ) $f['alley'] = $seg;
				elseif ( ! $f['plaque'] && preg_match( '/^پلاک\s*(.+)$/u', $seg, $m ) ) $f['plaque'] = $m[1];
				elseif ( ! $f['postcode'] && preg_match( '/(\d{10})/', self::en2fa_digits( $seg ), $m ) ) $f['postcode'] = $m[1];
			}
		}
		// اگر نشان استان را نشناخت یا داده‌ای نداد: بررسی کشور با Nominatim
		if ( ! $f['province'] ) {
			$nm = self::nominatim( $lat, $lng );
			$a  = (array) ( $nm['address'] ?? [] );
			$cc = strtolower( $a['country_code'] ?? '' );
			if ( $cc && $cc !== 'ir' ) wp_send_json_error( [ 'code' => 'outside', 'message' => $out_msg ] );
			if ( $a ) {
				$f['province'] = self::match_province( $a['state'] ?? '' );
				if ( ! $f['city'] )     $f['city']     = self::norm( $a['city'] ?? $a['town'] ?? $a['village'] ?? $a['county'] ?? '' );
				if ( ! $f['street'] )   $f['street']   = self::norm( $a['road'] ?? '' );
				if ( ! $f['plaque'] )   $f['plaque']   = self::norm( $a['house_number'] ?? '' );
				if ( ! $f['postcode'] ) $f['postcode'] = preg_replace( '/\D/', '', self::en2fa_digits( $a['postcode'] ?? '' ) );
			}
		}
		$f['text'] = implode( '، ', array_filter( [
			$f['province'], $f['city'], $f['street'], $f['alley'],
			$f['plaque'] ? 'پلاک ' . $f['plaque'] : '',
			$f['postcode'] ? 'کدپستی ' . $f['postcode'] : '',
		] ) );
		if ( $f['text'] ) set_transient( $ck, $f, DAY_IN_SECONDS );
		wp_send_json_success( $f );
	}

	/* ---------- CRUD ---------- */
	static function ajax_save() {
		self::guard();
		$raw = json_decode( wp_unslash( $_POST['data'] ?? '' ), true );
		if ( ! is_array( $raw ) ) wp_send_json_error( [ 'message' => 'داده نامعتبر است.' ] );
		$f = function ( $k ) use ( $raw ) { return sanitize_text_field( $raw[ $k ] ?? '' ); };
		$a = [
			'id' => $f( 'id' ), 'first_name' => $f( 'first_name' ), 'last_name' => $f( 'last_name' ),
			'phone' => preg_replace( '/\D/', '', self::en2fa_digits( $f( 'phone' ) ) ),
			'lat' => $f( 'lat' ), 'lng' => $f( 'lng' ), 'map_address' => $f( 'map_address' ),
			'province' => $f( 'province' ), 'city' => $f( 'city' ),
			'address' => sanitize_textarea_field( $raw['address'] ?? '' ),
			'plaque' => $f( 'plaque' ), 'postcode' => preg_replace( '/\D/', '', self::en2fa_digits( $f( 'postcode' ) ) ),
		];
		foreach ( [ 'first_name', 'last_name', 'province', 'city', 'address', 'plaque', 'postcode' ] as $req ) {
			if ( $a[ $req ] === '' ) wp_send_json_error( [ 'message' => 'لطفاً همه فیلدها را تکمیل کنید.' ] );
		}
		if ( self::need_phone() && ! preg_match( '/^09\d{9}$/', $a['phone'] ) ) wp_send_json_error( [ 'message' => 'شماره موبایل معتبر نیست (مثال: 09123456789).' ] );
		if ( ! preg_match( '/^\d{10}$/', $a['postcode'] ) ) wp_send_json_error( [ 'message' => 'کدپستی باید ۱۰ رقم باشد.' ] );
		if ( $a['lat'] !== '' && ! self::in_bbox( (float) $a['lat'], (float) $a['lng'] ) ) wp_send_json_error( [ 'message' => 'موقعیت انتخاب‌شده خارج از ایران است.' ] );
		if ( ! in_array( $a['province'], self::provinces(), true ) ) wp_send_json_error( [ 'message' => 'استان نامعتبر است.' ] );
		if ( ! self::city_matches_province( $a['province'], $a['city'] ) ) wp_send_json_error( [ 'message' => 'شهر انتخاب‌شده با استان هم‌خوانی ندارد.' ] );

		$list = self::addresses();
		$found = false;
		foreach ( $list as $i => $old ) {
			if ( $a['id'] && $old['id'] === $a['id'] ) { $list[ $i ] = $a; $found = true; break; }
		}
		if ( ! $found ) {
			if ( count( $list ) >= 20 ) {
				wp_send_json_error( [ 'message' => 'حداکثر ۲۰ آدرس می‌توانید ذخیره کنید؛ لطفاً ابتدا یکی از آدرس‌های قبلی را حذف کنید.' ] );
			}
			$a['id'] = wp_generate_uuid4();
			$list[] = $a;
		}
		self::put_addresses( $list );
		self::put_sel( $a['id'] );
		wp_send_json_success( self::state() );
	}
	static function ajax_delete() {
		self::guard();
		$id = sanitize_text_field( $_POST['id'] ?? '' );
		self::put_addresses( array_values( array_filter( self::addresses(), function ( $x ) use ( $id ) { return $x['id'] !== $id; } ) ) );
		wp_send_json_success( self::state() );
	}
	static function ajax_select() {
		self::guard();
		self::put_sel( sanitize_text_field( $_POST['id'] ?? '' ) );
		wp_send_json_success( self::state() );
	}

	/** Resolve a DSN province label to the state code WooCommerce expects for Iran. */
	static function province_state_code( $province ) {
		$province = trim( (string) $province );
		$wc = function_exists( 'WC' ) ? WC() : null;
		$countries = is_object( $wc ) && isset( $wc->countries ) ? $wc->countries : null;
		if ( '' === $province || ! is_object( $countries ) || ! method_exists( $countries, 'get_states' ) ) {
			return $province;
		}

		$states = $countries->get_states( 'IR' );
		if ( ! is_array( $states ) ) {
			return $province;
		}
		$normalize = static function ( $value ) {
			$value = trim( (string) $value );
			if ( function_exists( 'remove_accents' ) ) {
				$value = remove_accents( $value );
			}
			return preg_replace( '/[\\s\\p{Z}\\x{200c}\\x{200d}]+/u', '', $value );
		};
		$needle = $normalize( $province );
		foreach ( $states as $code => $label ) {
			if ( $needle === $normalize( $label ) || $needle === $normalize( $code ) ) {
				return (string) $code;
			}
		}
		// Preserve custom/legacy province values rather than silently replacing them.
		return $province;
	}

	/** Build the shared billing/shipping address shape used by the DSN order. */
	static function order_address( $addr ) {
		$plaque = trim( (string) ( $addr['plaque'] ?? '' ) );
		$plaque_suffix = ( '' !== $plaque && 'ندارد' !== $plaque ) ? '، پلاک ' . $plaque : '';
		return [
			'first_name' => $addr['first_name'], 'last_name' => $addr['last_name'],
			'address_1'  => trim( $addr['province'] . '، ' . $addr['city'] . '، ' . $addr['address'] . $plaque_suffix ),
			'city' => $addr['city'], 'state' => self::province_state_code( $addr['province'] ), 'postcode' => $addr['postcode'], 'country' => 'IR',
		];
	}

	/** Return selected rates only when every shipping package still has its chosen method. */
	static function chosen_shipping_rates( $packages, $chosen ) {
		$rates = [];
		foreach ( $packages as $i => $package ) {
			$method = isset( $chosen[ $i ] ) ? (string) $chosen[ $i ] : '';
			$available = isset( $package['rates'] ) && is_array( $package['rates'] ) ? $package['rates'] : [];
			if ( '' === $method || ! isset( $available[ $method ] ) ) return false;
			$rates[ $i ] = $available[ $method ];
		}
		return $rates;
	}

	/** Recalculate cart totals/rates against the selected DSN destination, defaulting smoothly when none is picked yet. */
	static function recalculate_for_address( $addr, $requested_shipping = null, &$shipping_options_out = null ) {
		$shipping_options_out = [];
		if ( ! function_exists( 'WC' ) || ! WC()->cart || ! WC()->customer || ! WC()->shipping() ) return false;
		$customer = WC()->customer;
		$base = self::order_address( $addr );
		$previous_shipping = array(
			'first_name' => $customer->get_shipping_first_name(),
			'last_name'  => $customer->get_shipping_last_name(),
			'address_1'  => $customer->get_shipping_address_1(),
			'city'       => $customer->get_shipping_city(),
			'state'      => $customer->get_shipping_state(),
			'postcode'   => $customer->get_shipping_postcode(),
			'country'    => $customer->get_shipping_country(),
		);
		$session = WC()->session;
		$previous_chosen = $session ? (array) $session->get( 'chosen_shipping_methods' ) : array();
		$dsn_chosen      = $session ? (array) $session->get( 'dsn_chosen_shipping_methods', array() ) : array();
		$effective_chosen = ! empty( $dsn_chosen ) ? $dsn_chosen : $previous_chosen;
		if ( is_string( $requested_shipping ) && '' !== trim( $requested_shipping ) ) {
			$effective_chosen = array( 0 => sanitize_text_field( wp_unslash( $requested_shipping ) ) );
		} elseif ( is_array( $requested_shipping ) && ! empty( $requested_shipping ) ) {
			$effective_chosen = array_map( 'sanitize_text_field', $requested_shipping );
		}
		$resolved_chosen = $effective_chosen;
		$packages = array();
		try {
			$customer->set_shipping_first_name( $base['first_name'] );
			$customer->set_shipping_last_name( $base['last_name'] );
			$customer->set_shipping_address_1( $base['address_1'] );
			$customer->set_shipping_city( $base['city'] );
			$customer->set_shipping_state( $base['state'] );
			$customer->set_shipping_postcode( $base['postcode'] );
			$customer->set_shipping_country( $base['country'] );
			if ( $session ) {
				$session->set( 'chosen_shipping_methods', $effective_chosen );
			}
			WC()->cart->calculate_shipping();
			$packages = WC()->shipping()->get_packages();
			if ( WC()->cart->needs_shipping() && is_array( $packages ) && ! empty( $packages ) ) {
				$changed = false;
				foreach ( $packages as $i => $package ) {
					$available = isset( $package['rates'] ) && is_array( $package['rates'] ) ? $package['rates'] : [];
					if ( empty( $available ) ) {
						continue;
					}
					$cur = isset( $resolved_chosen[ $i ] ) ? (string) $resolved_chosen[ $i ] : '';
					if ( '' === $cur || ! isset( $available[ $cur ] ) ) {
						$resolved_chosen[ $i ] = (string) array_key_first( $available );
						$changed = true;
					}
				}
				if ( $changed && $session ) {
					$session->set( 'chosen_shipping_methods', $resolved_chosen );
				}
				if ( $session && ( null !== $requested_shipping || ! empty( $resolved_chosen ) ) ) {
					$session->set( 'dsn_chosen_shipping_methods', $resolved_chosen );
				}
			}
			WC()->cart->calculate_totals();
			$packages = WC()->shipping()->get_packages();
			if ( is_array( $packages ) ) {
				foreach ( $packages as $i => $package ) {
					$available = isset( $package['rates'] ) && is_array( $package['rates'] ) ? $package['rates'] : [];
					$cur = isset( $resolved_chosen[ $i ] ) ? (string) $resolved_chosen[ $i ] : '';
					foreach ( $available as $rate_id => $rate_obj ) {
						$shipping_options_out[] = [
							'id'       => (string) $rate_id,
							'label'    => wp_strip_all_tags( (string) $rate_obj->get_label() ),
							'cost'     => (float) $rate_obj->get_cost() + (float) $rate_obj->get_shipping_tax() > 0
								? wc_price( (float) $rate_obj->get_cost() + (float) $rate_obj->get_shipping_tax() )
								: 'رایگان',
							'selected' => ( (string) $rate_id === $cur ),
						];
					}
				}
			}
		} finally {
			// Restore the main-checkout customer destination so DSN browsing never mutates account defaults.
			if ( $session ) {
				$session->set( 'chosen_shipping_methods', $previous_chosen );
			}
			$customer->set_shipping_first_name( $previous_shipping['first_name'] );
			$customer->set_shipping_last_name( $previous_shipping['last_name'] );
			$customer->set_shipping_address_1( $previous_shipping['address_1'] );
			$customer->set_shipping_city( $previous_shipping['city'] );
			$customer->set_shipping_state( $previous_shipping['state'] );
			$customer->set_shipping_postcode( $previous_shipping['postcode'] );
			$customer->set_shipping_country( $previous_shipping['country'] );
		}
		if ( ! WC()->cart->needs_shipping() ) return array();
		if ( ! is_array( $packages ) || ! $packages ) return false;
		return self::chosen_shipping_rates( $packages, $resolved_chosen );
	}

	static function shipping_method_unavailable_message() {
		return 'برای نشانی انتخاب‌شده روش ارسالی در دسترس نیست؛ لطفاً آدرس یا شهر انتخاب‌شده را بررسی کنید.';
	}

	static function build_summary_payload( $addr, $requested_shipping = null ) {
		$cart = WC()->cart;
		if ( ! $cart || $cart->is_empty() ) {
			return new WP_Error( 'empty_cart', 'سبد خرید خالی است.' );
		}
		$shipping_options = [];
		try {
			$shipping_rates = self::recalculate_for_address( $addr, $requested_shipping, $shipping_options );
		} catch ( Throwable $e ) {
			$shipping_rates = false;
		}
		if ( false === $shipping_rates ) {
			return new WP_Error( 'no_shipping', self::shipping_method_unavailable_message() );
		}
		$items = [];
		foreach ( $cart->get_cart() as $it ) {
			if ( empty( $it['data'] ) || ! ( $it['data'] instanceof WC_Product ) || ! $it['data']->exists() ) {
				continue;
			}
			$items[] = [ 'name' => esc_html( $it['data']->get_name() ), 'qty' => (int) $it['quantity'], 'total' => wc_price( $it['line_total'] + $it['line_tax'] ) ];
		}
		$rows = [ [ 'جمع جزء', $cart->get_cart_subtotal() ] ];
		if ( $cart->get_discount_total() ) $rows[] = [ 'تخفیف', '-' . wc_price( $cart->get_discount_total() ) ];
		if ( $cart->needs_shipping() ) $rows[] = [ 'حمل و نقل', $cart->get_cart_shipping_total() ];
		$rows[] = [ 'مبلغ قابل پرداخت', $cart->get_total() ];
		$coupons = [];
		foreach ( $cart->get_applied_coupons() as $coupon_code ) {
			$coupons[] = (string) $coupon_code;
		}
		return [
			'items'            => $items,
			'rows'             => $rows,
			'address'          => $addr,
			'shipping_options' => $shipping_options,
			'coupons'          => $coupons,
		];
	}

	/* ---------- summary ---------- */
	static function ajax_summary() {
		self::guard();
		$addr = self::selected();
		if ( ! $addr ) wp_send_json_error( [ 'message' => 'آدرسی انتخاب نشده است.' ] );
		if ( ! self::city_matches_province( $addr['province'] ?? '', $addr['city'] ?? '' ) ) wp_send_json_error( [ 'message' => 'شهر آدرس ذخیره‌شده با استان هم‌خوانی ندارد؛ لطفاً آن را ویرایش کنید.' ] );
		$req_ship = isset( $_POST['shipping_method'] ) ? sanitize_text_field( wp_unslash( $_POST['shipping_method'] ) ) : null;
		$payload  = self::build_summary_payload( $addr, $req_ship );
		if ( is_wp_error( $payload ) ) wp_send_json_error( [ 'message' => $payload->get_error_message() ] );
		wp_send_json_success( $payload );
	}

	static function ajax_coupon() {
		self::guard();
		if ( ! function_exists( 'wc_coupons_enabled' ) || ! wc_coupons_enabled() ) {
			wp_send_json_error( [ 'message' => 'استفاده از کد تخفیف فعال نیست.' ] );
		}
		$addr = self::selected();
		if ( ! $addr ) wp_send_json_error( [ 'message' => 'آدرسی انتخاب نشده است.' ] );
		if ( ! self::city_matches_province( $addr['province'] ?? '', $addr['city'] ?? '' ) ) wp_send_json_error( [ 'message' => 'شهر آدرس ذخیره‌شده با استان هم‌خوانی ندارد؛ لطفاً آن را ویرایش کنید.' ] );
		$cart = WC()->cart;
		if ( ! $cart || $cart->is_empty() ) wp_send_json_error( [ 'message' => 'سبد خرید خالی است.' ] );
		$mode = sanitize_key( $_POST['mode'] ?? 'apply' );
		$code = trim( sanitize_text_field( wp_unslash( $_POST['code'] ?? '' ) ) );
		if ( '' === $code ) wp_send_json_error( [ 'message' => 'لطفاً کد تخفیف را وارد کنید.' ] );
		wc_clear_notices();
		if ( 'remove' === $mode ) {
			$cart->remove_coupon( $code );
			wc_clear_notices();
		} else {
			$applied = $cart->apply_coupon( $code );
			$errors  = wc_get_notices( 'error' );
			wc_clear_notices();
			if ( ! $applied ) {
				$msg = ! empty( $errors[0]['notice'] ) ? wp_strip_all_tags( (string) $errors[0]['notice'] ) : 'کد تخفیف معتبر نیست یا قابل اعمال روی سبد نیست.';
				wp_send_json_error( [ 'message' => $msg ] );
			}
		}
		$req_ship = isset( $_POST['shipping_method'] ) ? sanitize_text_field( wp_unslash( $_POST['shipping_method'] ) ) : null;
		$payload  = self::build_summary_payload( $addr, $req_ship );
		if ( is_wp_error( $payload ) ) wp_send_json_error( [ 'message' => $payload->get_error_message() ] );
		wp_send_json_success( $payload );
	}

	/* ---------- gateways + pay ---------- */
	static function ajax_gateways() {
		self::guard();
		$out = [];
		foreach ( WC()->payment_gateways()->get_available_payment_gateways() as $id => $gw ) {
			$out[] = [ 'id' => $id, 'title' => wp_strip_all_tags( $gw->get_title() ), 'desc' => wp_strip_all_tags( $gw->get_description() ), 'icon' => $gw->get_icon() ];
		}
		if ( ! $out ) wp_send_json_error( [ 'message' => 'درگاه پرداختی فعال نیست.' ] );
		wp_send_json_success( $out );
	}

	static function ajax_pay() {
		self::guard();
		if ( function_exists( 'jluxe_store_closure_is_closed' ) && jluxe_store_closure_is_closed() ) {
			$closure_msg = function_exists( 'jluxe_store_closure_message' ) ? jluxe_store_closure_message() : 'ثبت سفارش موقتاً متوقف است.';
			wp_send_json_error( [ 'message' => $closure_msg ] );
		}
		$gws  = WC()->payment_gateways()->get_available_payment_gateways();
		$gid  = sanitize_text_field( $_POST['gateway'] ?? '' );
		$addr = self::selected();
		if ( (int) get_option( 'woocommerce_terms_page_id', 0 ) > 0 && '1' !== (string) ( $_POST['terms_accepted'] ?? '' ) ) wp_send_json_error( [ 'message' => 'برای ادامه، پذیرش قوانین و مقررات الزامی است.' ] );
		if ( ! isset( $gws[ $gid ] ) ) wp_send_json_error( [ 'message' => 'درگاه نامعتبر است.' ] );
		if ( ! $addr ) wp_send_json_error( [ 'message' => 'آدرسی انتخاب نشده است.' ] );
		if ( ! self::city_matches_province( $addr['province'] ?? '', $addr['city'] ?? '' ) ) wp_send_json_error( [ 'message' => 'شهر آدرس ذخیره‌شده با استان هم‌خوانی ندارد؛ لطفاً آن را ویرایش کنید.' ] );
		$cart = WC()->cart;
		if ( ! $cart || $cart->is_empty() ) wp_send_json_error( [ 'message' => 'سبد خرید خالی است.' ] );
		$stock_check = $cart->check_cart_item_stock();
		if ( is_wp_error( $stock_check ) ) {
			wp_send_json_error( [ 'message' => wp_strip_all_tags( $stock_check->get_error_message() ) ] );
		}
		foreach ( $cart->get_cart() as $it ) {
			if ( empty( $it['data'] ) || ! ( $it['data'] instanceof WC_Product ) || ! $it['data']->exists() || ! $it['data']->is_purchasable() ) {
				wp_send_json_error( [ 'message' => 'برخی اقلام سبد خرید قابل خرید نیستند؛ لطفاً سبد خرید را بررسی کنید.' ] );
			}
		}
		$req_ship = isset( $_POST['shipping_method'] ) ? sanitize_text_field( wp_unslash( $_POST['shipping_method'] ) ) : null;
		try {
			$shipping_rates = self::recalculate_for_address( $addr, $req_ship );
		} catch ( Throwable $e ) {
			$shipping_rates = false;
		}
		if ( false === $shipping_rates ) wp_send_json_error( [ 'message' => self::shipping_method_unavailable_message() ] );

		try {
			$uid  = get_current_user_id();
			$user = $uid ? get_userdata( $uid ) : null;
			$phone = $addr['phone'] ?? '';
			if ( ! $phone && $uid ) $phone = get_user_meta( $uid, 'billing_phone', true );

			// Keep the prior session order intact until the replacement gateway succeeds.
			$prev = WC()->session ? absint( WC()->session->get( 'dsn_last_order' ) ) : 0;

			$order = wc_create_order( [ 'customer_id' => $uid, 'status' => 'pending', 'created_via' => self::VIA ] );
			foreach ( $cart->get_cart() as $it ) {
				$order->add_product( $it['data'], $it['quantity'], [
					'variation' => $it['variation'],
					'totals'    => [ 'subtotal' => $it['line_subtotal'], 'subtotal_tax' => $it['line_subtotal_tax'], 'total' => $it['line_total'], 'tax' => $it['line_tax'], 'tax_data' => $it['line_tax_data'] ],
				] );
			}
			foreach ( $shipping_rates as $rate ) {
				$si = new WC_Order_Item_Shipping();
				$si->set_shipping_rate( $rate );
				$order->add_item( $si );
			}
			foreach ( $cart->get_applied_coupons() as $code ) {
				$coupon_applied = $order->apply_coupon( $code );
				if ( false === $coupon_applied || is_wp_error( $coupon_applied ) ) {
					$order->delete( true );
					wp_send_json_error( [ 'message' => 'اعمال کد تخفیف روی سفارش ناموفق بود؛ لطفاً دوباره تلاش کنید.' ] );
				}
			}
			// The DSN path builds orders directly instead of using WooCommerce's
			// checkout order-item copier, so preserve cart fees as order fee items.
			foreach ( $cart->get_fees() as $fee ) {
				$fee_item = new WC_Order_Item_Fee();
				$fee_item->set_name( $fee->name );
				$fee_item->set_amount( $fee->amount );
				$fee_item->set_tax_class( $fee->tax_class );
				$fee_item->set_tax_status( $fee->taxable ? 'taxable' : 'none' );
				$fee_item->set_total( $fee->total );
				if ( method_exists( $fee_item, 'set_taxes' ) ) {
					$fee_item->set_taxes( array( 'total' => (array) ( $fee->tax_data ?? array() ) ) );
				}
				$order->add_item( $fee_item );
			}

			$base = self::order_address( $addr );
			$email = $user ? $user->user_email : ( WC()->customer && method_exists( WC()->customer, 'get_billing_email' ) ? WC()->customer->get_billing_email() : '' );
			$order->set_address( $base + [ 'email' => $email, 'phone' => $phone ], 'billing' );
			$order->set_address( $base, 'shipping' );
			$order->update_meta_data( '_dsn_lat', $addr['lat'] );
			$order->update_meta_data( '_dsn_lng', $addr['lng'] );
			$order->update_meta_data( '_dsn_plaque', $addr['plaque'] );
			// Standard checkout normally stores this metadata through its creation hook.
			if ( function_exists( 'jluxe_checkout_store_gift_wrap' ) ) {
				jluxe_checkout_store_gift_wrap( $order );
			}
			$order->set_payment_method( $gws[ $gid ] );
			$order->calculate_totals();
			$order->save();
			// Preserve the standard WooCommerce order-processed extension point for direct DSN orders.
			do_action( 'woocommerce_checkout_order_processed', $order->get_id(), array(), $order );
			// DSN orders bypass WooCommerce checkout hooks; apply the same phone-safe
			// guest account conversion before any gateway can redirect or charge.
			if ( function_exists( 'jluxe_auto_convert_guest_on_order' ) ) {
				jluxe_auto_convert_guest_on_order( $order, array() );
			}

			$res = $gws[ $gid ]->process_payment( $order->get_id() );
			if ( is_array( $res ) && ( $res['result'] ?? '' ) === 'success' ) {
				// Only retire the previous attempt after this gateway accepts the new order.
				if ( $prev && $prev !== (int) $order->get_id() && WC()->session && absint( WC()->session->get( 'dsn_last_order' ) ) === $prev ) {
					$previous_order = wc_get_order( $prev );
					if ( $previous_order && (int) $previous_order->get_id() === $prev && self::VIA === $previous_order->get_created_via() && (int) $previous_order->get_customer_id() === (int) $uid && $previous_order->has_status( 'pending' ) && ! $previous_order->is_paid() ) {
						$previous_order->update_status( 'cancelled', 'جایگزین سفارش جدید شد.' );
					}
				}
				if ( WC()->session ) WC()->session->set( 'dsn_last_order', $order->get_id() );
				$o = wc_get_order( $order->get_id() );
				if ( $o && ! $o->has_status( [ 'pending', 'failed', 'cancelled' ] ) ) $cart->empty_cart();
				wp_send_json_success( [ 'redirect' => $res['redirect'] ] );
			}
			if ( method_exists( $order, 'delete' ) ) $order->delete( true );
			wp_send_json_error( [ 'message' => 'اتصال به درگاه ناموفق بود.' ] );
		} catch ( Exception $e ) {
			if ( isset( $order ) && is_object( $order ) && method_exists( $order, 'delete' ) ) $order->delete( true );
			wp_send_json_error( [ 'message' => $e->getMessage() ] );
		}
	}

	/* بعد از بازگشت از درگاه: فقط اگر سفارش واقعاً ثبت/پرداخت شده، سبد خالی شود */
	static function maybe_empty_cart( $order_id ) {
		$o = wc_get_order( $order_id );
		if ( $o && $o->get_created_via() === self::VIA && ( $o->is_paid() || $o->has_status( [ 'on-hold', 'processing', 'completed' ] ) ) && WC()->cart ) {
			WC()->cart->empty_cart();
		}
	}
}
DSN_ACF::init();

<?php
/**
 * =====================================================================
 *  JLuxe – ورود و ثبت‌نام واقعی (نام‌کاربری/ایمیل + رمز عبور)
 * ---------------------------------------------------------------------
 *  پشتوانه‌ی صفحه‌ی my-account وقتی کاربر لاگین نیست (page-my-account.php).
 *  از توابع اصلی خودِ وردپرس استفاده می‌کنه (wp_signon/wp_insert_user) —
 *  حساب واقعی ساخته می‌شه، نه شبیه‌سازی. رمز عبور هیچ‌وقت لاگ/ذخیره‌ی خام
 *  نمی‌شه (wp_insert_user خودش هش می‌کنه).
 *
 *  Endpoints:
 *   POST /wp-json/jluxe/v1/auth/login    { login, password }
 *   POST /wp-json/jluxe/v1/auth/register { username, email, password }
 * =====================================================================
 */

defined( 'ABSPATH' ) || exit;

/** True for logout/login endpoints that must never become post-auth destinations. */
function jluxe_auth_redirect_is_exit_target( string $url ): bool {
	$path = wp_parse_url( $url, PHP_URL_PATH );
	$path = is_string( $path ) ? strtolower( $path ) : '';
	for ( $decode_pass = 0; $decode_pass < 3; $decode_pass++ ) {
		$decoded = rawurldecode( $path );
		if ( $decoded === $path ) { break; }
		$path = strtolower( $decoded );
	}
	if ( false !== strpos( $path, 'wp-login.php' ) || false !== strpos( $path, 'customer-logout' ) ) {
		return true;
	}
	$query = wp_parse_url( $url, PHP_URL_QUERY );
	$args  = array();
	if ( is_string( $query ) && '' !== $query ) {
		parse_str( $query, $args );
	}
	$action = $args['action'] ?? '';
	if ( is_array( $action ) ) {
		$action = reset( $action );
	}
	return is_scalar( $action ) && 'logout' === strtolower( (string) $action );
}

/** Validate same-site return URLs while retaining useful paths, queries and hashes. */
function jluxe_auth_validate_same_site_redirect( $candidate ): string {
	if ( ! is_string( $candidate ) || '' === trim( $candidate ) ) {
		return '';
	}
	$candidate = trim( $candidate );
	if ( jluxe_auth_redirect_is_exit_target( $candidate ) ) {
		return '';
	}
	$home_host   = strtolower( (string) wp_parse_url( home_url( '/' ), PHP_URL_HOST ) );
	$target_host = strtolower( (string) wp_parse_url( $candidate, PHP_URL_HOST ) );
	if ( $target_host && $home_host && $target_host !== $home_host ) {
		return '';
	}
	$validated = wp_validate_redirect( $candidate, '' );
	if ( ! is_string( $validated ) || '' === $validated || jluxe_auth_redirect_is_exit_target( $validated ) ) {
		return '';
	}
	$validated_host = strtolower( (string) wp_parse_url( $validated, PHP_URL_HOST ) );
	if ( $validated_host && $home_host && $validated_host !== $home_host ) {
		return '';
	}
	return $validated;
}

/** Does this target point only at the account landing page, with no return intent? */
function jluxe_auth_is_empty_account_root_redirect( string $url ): bool {
	$account_url = function_exists( 'wc_get_page_permalink' ) ? wc_get_page_permalink( 'myaccount' ) : '';
	if ( ! is_string( $account_url ) || '' === $account_url ) {
		return false;
	}
	$target_parts  = wp_parse_url( $url );
	$account_parts = wp_parse_url( $account_url );
	if ( ! is_array( $target_parts ) || ! is_array( $account_parts ) ) {
		return false;
	}
	$target_path  = untrailingslashit( rawurldecode( (string) ( $target_parts['path'] ?? '/' ) ) );
	$account_path = untrailingslashit( rawurldecode( (string) ( $account_parts['path'] ?? '/' ) ) );
	if ( $target_path !== $account_path || ! empty( $target_parts['fragment'] ) ) {
		return false;
	}
	$target_query  = array();
	$account_query = array();
	parse_str( (string) ( $target_parts['query'] ?? '' ), $target_query );
	parse_str( (string) ( $account_parts['query'] ?? '' ), $account_query );
	return $target_query == $account_query;
}

/** WooCommerce supplies both a calculated destination and a request return URL. */
function jluxe_woocommerce_login_redirect( $redirect, $user = null ): string {
	$request_target = isset( $_REQUEST['redirect_to'] ) && is_scalar( $_REQUEST['redirect_to'] )
		? wp_unslash( (string) $_REQUEST['redirect_to'] )
		: '';
	$requested = jluxe_auth_validate_same_site_redirect( $request_target );
	if ( '' !== $requested && ! jluxe_auth_is_empty_account_root_redirect( $requested ) ) {
		return $requested;
	}
	$fallback = jluxe_auth_validate_same_site_redirect( is_string( $redirect ) ? $redirect : '' );
	return '' !== $fallback ? $fallback : home_url( '/' );
}
add_filter( 'woocommerce_login_redirect', 'jluxe_woocommerce_login_redirect', 99, 2 );

/** Preserve a validated WordPress login return path, including wp-admin for admins. */
function jluxe_login_redirect( $redirect_to, $requested_redirect_to = '', $user = null ): string {
	$requested = jluxe_auth_validate_same_site_redirect( is_string( $requested_redirect_to ) ? $requested_redirect_to : '' );
	if ( '' !== $requested ) {
		return $requested;
	}
	$fallback = jluxe_auth_validate_same_site_redirect( is_string( $redirect_to ) ? $redirect_to : '' );
	return '' !== $fallback ? $fallback : home_url( '/' );
}
add_filter( 'login_redirect', 'jluxe_login_redirect', 99, 3 );

function jluxe_register_auth_rest_routes(): void {
	register_rest_route(
		'jluxe/v1',
		'/auth/login',
		array(
			'methods'             => 'POST',
			'callback'            => 'jluxe_handle_auth_login',
			'permission_callback' => '__return_true',
			'args'                => array(
				'login'    => array(
					'required'          => true,
					'type'              => 'string',
					'minLength'         => 1,
					'maxLength'         => 100, // wp_users.user_email is varchar(100); user_login is shorter.
					'validate_callback' => 'rest_validate_request_arg',
					'sanitize_callback' => 'sanitize_text_field',
				),
				'password' => array(
					'required'          => true,
					'type'              => 'string',
					'minLength'         => 1,
					'maxLength'         => 1024,
					'validate_callback' => 'rest_validate_request_arg',
				),
			),
		)
	);

	register_rest_route(
		'jluxe/v1',
		'/auth/register',
		array(
			'methods'             => 'POST',
			'callback'            => 'jluxe_handle_auth_register',
			'permission_callback' => '__return_true',
			'args'                => array(
				'username' => array(
					'required'          => true,
					'type'              => 'string',
					'minLength'         => 3,
					'maxLength'         => 60, // wp_users.user_login.
					'validate_callback' => 'rest_validate_request_arg',
					'sanitize_callback' => 'sanitize_user',
				),
				'email'    => array(
					'required'          => true,
					'type'              => 'string',
					'format'             => 'email',
					'minLength'         => 5,
					'maxLength'         => 100, // wp_users.user_email.
					'validate_callback' => 'rest_validate_request_arg',
					'sanitize_callback' => 'sanitize_email',
				),
				'password' => array(
					'required'          => true,
					'type'              => 'string',
					'minLength'         => 12,
					'maxLength'         => 1024,
					'validate_callback' => 'rest_validate_request_arg',
				),
			),
		)
	);
}
add_action( 'rest_api_init', 'jluxe_register_auth_rest_routes' );

/**
 * rate limit مشترک بین لاگین/ثبت‌نام — بر اساس IP، برای جلوگیری از brute
 * force روی رمز عبور یا اسپم ثبت‌نام روی endpoint عمومی بدون nonce.
 */
function jluxe_auth_rate_limit_ok( string $bucket, int $max, int $window_seconds ): bool {
	return jluxe_security_rate_limit( 'auth_' . $bucket, jluxe_theme_get_client_ip(), $max, $window_seconds );
}

/** Keep username/email collisions deliberately indistinguishable to reduce direct account enumeration. */
function jluxe_auth_registration_unavailable(): WP_Error {
	return new WP_Error(
		'jluxe_auth_registration_unavailable',
		'ثبت‌نام انجام نشد. اگر از قبل حساب دارید، وارد شوید یا از «فراموشی رمز» استفاده کنید.',
		array( 'status' => 400 )
	);
}

function jluxe_handle_auth_login( WP_REST_Request $request ) {
	if ( ! jluxe_auth_rate_limit_ok( 'login', 10, 10 * MINUTE_IN_SECONDS ) ) {
		return new WP_Error( 'jluxe_auth_rate_limited', 'تعداد تلاش‌ها زیاده — چند دقیقه دیگه دوباره تلاش کن.', array( 'status' => 429 ) );
	}

	$login_raw    = $request->get_param( 'login' );
	$password_raw = $request->get_param( 'password' );
	$login        = is_string( $login_raw ) ? $login_raw : '';
	$password     = is_string( $password_raw ) ? $password_raw : '';
	if ( '' === trim( $login ) || '' === $password || jluxe_strlen( $login ) > 100 || jluxe_strlen( $password ) > 1024 ) {
		return new WP_Error( 'jluxe_auth_login_failed', 'نام کاربری/ایمیل یا رمز عبور اشتباه است.', array( 'status' => 401 ) );
	}

	$user = wp_signon( array(
		'user_login'    => $login,
		'user_password' => $password,
		'remember'      => true,
	), is_ssl() );

	if ( is_wp_error( $user ) ) {
		return new WP_Error( 'jluxe_auth_login_failed', 'نام کاربری/ایمیل یا رمز عبور اشتباه است.', array( 'status' => 401 ) );
	}

	return array( 'success' => true );
}

function jluxe_handle_auth_register( WP_REST_Request $request ) {
	if ( ! jluxe_registration_enabled() ) {
		return new WP_Error( 'jluxe_registration_disabled', 'ثبت‌نام در حال حاضر غیرفعال است.', array( 'status' => 403 ) );
	}
	if ( ! jluxe_auth_rate_limit_ok( 'register', 5, HOUR_IN_SECONDS ) ) {
		return new WP_Error( 'jluxe_auth_rate_limited', 'تعداد تلاش‌ها زیاده — بعداً دوباره تلاش کن.', array( 'status' => 429 ) );
	}

	$username_raw = $request->get_param( 'username' );
	$email_raw    = $request->get_param( 'email' );
	$password_raw = $request->get_param( 'password' );
	$username     = is_string( $username_raw ) ? $username_raw : '';
	$email        = is_string( $email_raw ) ? $email_raw : '';
	$password     = is_string( $password_raw ) ? $password_raw : '';

	if ( ! validate_username( $username ) || jluxe_strlen( $username ) < 3 || jluxe_strlen( $username ) > 60 ) {
		return new WP_Error( 'jluxe_auth_bad_username', 'نام کاربری معتبر نیست (فقط حروف انگلیسی/عدد، ۳ تا ۶۰ کاراکتر).', array( 'status' => 400 ) );
	}
	if ( ! is_email( $email ) || jluxe_strlen( $email ) > 100 ) {
		return new WP_Error( 'jluxe_auth_bad_email', 'ایمیل معتبر نیست.', array( 'status' => 400 ) );
	}
	if ( jluxe_strlen( $password ) < 12 || jluxe_strlen( $password ) > 1024 ) {
		return new WP_Error( 'jluxe_auth_weak_password', 'رمز عبور باید ۱۲ تا ۱۰۲۴ کاراکتر باشد.', array( 'status' => 400 ) );
	}
	// Do not tell an anonymous caller which of username/email was already registered.
	// The success/failure distinction still exists because registration is instant;
	// eliminating that side channel requires an email-verification flow.
	if ( username_exists( $username ) || email_exists( $email ) ) {
		return jluxe_auth_registration_unavailable();
	}

	if ( function_exists( 'wc_create_new_customer' ) ) {
		// Honor WooCommerce registration validation and customer-created integrations.
		$user_id = wc_create_new_customer( $email, $username, $password );
	} else {
		$errors = apply_filters( 'registration_errors', new WP_Error(), $username, $email );
		if ( $errors->has_errors() ) {
			return jluxe_auth_registration_unavailable();
		}
		$user_id = wp_insert_user( array( 'user_login' => $username, 'user_email' => $email, 'user_pass' => $password, 'role' => 'subscriber' ) );
	}

	if ( is_wp_error( $user_id ) ) {
		return jluxe_auth_registration_unavailable();
	}

	if ( ! function_exists( 'wc_create_new_customer' ) ) {
		wp_new_user_notification( $user_id, null, 'user' );
	}

	wp_set_current_user( $user_id );
	wp_set_auth_cookie( $user_id, true, is_ssl() );
	$user = get_userdata( $user_id );
	do_action( 'wp_login', $user->user_login, $user );

	return array( 'success' => true );
}

/** Read-only identity bootstrap; never place a customer's name/email in cacheable HTML. */
function jluxe_ajax_session(): void {
	if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
		wp_send_json_error( array( 'message' => 'Method not allowed' ), 405 );
	}
	nocache_headers();
	$user = wp_get_current_user();
	wp_send_json_success( array(
		'restNonce' => is_user_logged_in() ? wp_create_nonce( 'wp_rest' ) : '',
		'cartNonce' => wp_create_nonce( 'jluxe_cart' ),
		'auth' => array(
			'isLoggedIn' => is_user_logged_in(),
			'userId' => is_user_logged_in() ? get_current_user_id() : 0,
			'displayName' => is_user_logged_in() ? $user->display_name : '',
			'email' => is_user_logged_in() ? $user->user_email : '',
		),
	) );
}
add_action( 'wp_ajax_jluxe_session', 'jluxe_ajax_session' );
add_action( 'wp_ajax_nopriv_jluxe_session', 'jluxe_ajax_session' );

/** Cache plugins/CDNs must also bypass logged-in cookies and account/cart/checkout URLs. */
function jluxe_protect_personal_pages_from_cache(): void {
	if ( is_user_logged_in() || ( function_exists( 'is_account_page' ) && ( is_account_page() || is_cart() || is_checkout() ) ) ) {
		if ( ! defined( 'DONOTCACHEPAGE' ) ) {
			define( 'DONOTCACHEPAGE', true );
		}
		nocache_headers();
	}
}
add_action( 'template_redirect', 'jluxe_protect_personal_pages_from_cache', 0 );

/** Linking requires BOTH an authenticated customer session (REST nonce) and a phone OTP. */
function jluxe_render_phone_link_form(): void {
	if ( ! jluxe_otp_available() || ! jluxe_otp_user_allowed( wp_get_current_user() ) ) {
		return;
	}
	wp_enqueue_script(
		'jluxe-phone-link',
		JLUXE_THEME_URI . '/assets/js/phone-link.js',
		array( 'jluxe-storefront-utils' ),
		(string) filemtime( JLUXE_THEME_DIR . '/assets/js/phone-link.js' ),
		array(
			'in_footer' => true,
			'strategy'  => 'defer',
		)
	);
	?>
	<form class="jluxe-phone-link" data-jluxe-phone-link
		data-request-url="<?php echo esc_url( rest_url( 'jluxe/v1/auth/otp-request' ) ); ?>"
		data-confirm-url="<?php echo esc_url( rest_url( 'jluxe/v1/auth/otp-link' ) ); ?>"
		data-session-url="<?php echo esc_url( admin_url( 'admin-ajax.php' ) ); ?>">
		<div class="jluxe-phone-link__header">
			<span class="jluxe-phone-link__icon" aria-hidden="true">
				<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></svg>
			</span>
			<div class="jluxe-phone-link__intro">
				<div class="jluxe-phone-link__title-row">
					<h2 class="jluxe-phone-link__title">تأیید شماره برای ورود پیامکی</h2>
					<span class="jluxe-phone-link__badge">کد یک‌بارمصرف</span>
				</div>
				<p class="jluxe-phone-link__description">شمارهٔ صورتحساب به‌تنهایی شناسهٔ ورود نیست؛ شماره‌ای را که به آن دسترسی دارید تأیید کنید.</p>
			</div>
		</div>
		<div class="jluxe-phone-link__fields">
			<div class="jluxe-phone-link__field jluxe-phone-link__field--phone">
				<label for="jluxe-link-phone">شماره موبایل</label>
				<input class="jluxe-phone-link__input" id="jluxe-link-phone" name="phone" type="tel" autocomplete="tel" maxlength="64" required dir="ltr" value="<?php echo esc_attr( get_user_meta( get_current_user_id(), 'jluxe_phone', true ) ); ?>" />
			</div>
			<button type="button" class="jluxe-btn jluxe-btn-primary jluxe-phone-link__action jluxe-phone-link__send" data-send-code>
				<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="m22 2-7 20-4-9-9-4 20-7Z"/></svg>
				<span>ارسال کد تأیید</span>
			</button>
			<div class="jluxe-phone-link__field jluxe-phone-link__field--code">
				<label for="jluxe-link-code">کد ۶ رقمی</label>
				<input class="jluxe-phone-link__input" id="jluxe-link-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" required dir="ltr" />
			</div>
			<button type="submit" class="jluxe-btn jluxe-btn-primary jluxe-phone-link__action jluxe-phone-link__confirm">
				<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>
				<span>تأیید و اتصال شماره</span>
			</button>
		</div>
		<p class="jluxe-phone-link__status" data-link-status role="status" aria-live="polite" aria-atomic="true"></p>
	</form>
	<?php
}
add_action( 'woocommerce_after_edit_account_form', 'jluxe_render_phone_link_form' );

/** True when the account relies on verified OTP login and has no email stored yet. */
function jluxe_user_has_otp_only_profile( $user = null ): bool {
	$user = $user instanceof WP_User ? $user : wp_get_current_user();
	if ( ! $user instanceof WP_User || $user->ID < 1 ) {
		return false;
	}
	$linked_phone = trim( (string) get_user_meta( (int) $user->ID, 'jluxe_phone', true ) );
	$stored_email = trim( (string) $user->user_email );
	return '' !== $linked_phone && '' === $stored_email;
}

/** Do not force an email address on mobile-only OTP customers editing their profile. */
function jluxe_edit_account_required_fields_for_otp( array $fields ): array {
	if ( jluxe_user_has_otp_only_profile() ) {
		unset( $fields['account_email'] );
	}
	return $fields;
}
add_filter( 'woocommerce_save_account_details_required_fields', 'jluxe_edit_account_required_fields_for_otp' );

/**
 * Let email-less OTP customers save First Name / Last Name / Display Name without
 * tripping WooCommerce core's mandatory email check when leaving email & password empty.
 */
function jluxe_handle_otp_profile_details_save(): void {
	if ( ! isset( $_POST['action'] ) || 'save_account_details' !== sanitize_key( wp_unslash( (string) $_POST['action'] ) ) ) {
		return;
	}
	if ( ! is_user_logged_in() || ! function_exists( 'wc_add_notice' ) ) {
		return;
	}
	$nonce_value = '';
	if ( isset( $_REQUEST['save-account-details-nonce'] ) && is_scalar( $_REQUEST['save-account-details-nonce'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$nonce_value = sanitize_text_field( wp_unslash( (string) $_REQUEST['save-account-details-nonce'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	} elseif ( isset( $_REQUEST['_wpnonce'] ) && is_scalar( $_REQUEST['_wpnonce'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$nonce_value = sanitize_text_field( wp_unslash( (string) $_REQUEST['_wpnonce'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	}
	if ( ! is_string( $nonce_value ) || ! wp_verify_nonce( $nonce_value, 'save_account_details' ) ) {
		return;
	}
	$current_user = wp_get_current_user();
	if ( ! jluxe_user_has_otp_only_profile( $current_user ) ) {
		return;
	}

	$posted_email = isset( $_POST['account_email'] ) && is_scalar( $_POST['account_email'] ) ? trim( (string) wp_unslash( $_POST['account_email'] ) ) : '';
	$pass_cur     = isset( $_POST['password_current'] ) && is_scalar( $_POST['password_current'] ) ? (string) wp_unslash( $_POST['password_current'] ) : '';
	$pass_1       = isset( $_POST['password_1'] ) && is_scalar( $_POST['password_1'] ) ? (string) wp_unslash( $_POST['password_1'] ) : '';
	$pass_2       = isset( $_POST['password_2'] ) && is_scalar( $_POST['password_2'] ) ? (string) wp_unslash( $_POST['password_2'] ) : '';
	if ( '' !== $posted_email || '' !== $pass_cur || '' !== $pass_1 || '' !== $pass_2 ) {
		return;
	}

	$first_name   = isset( $_POST['account_first_name'] ) && is_scalar( $_POST['account_first_name'] ) ? wc_clean( wp_unslash( (string) $_POST['account_first_name'] ) ) : '';
	$last_name    = isset( $_POST['account_last_name'] ) && is_scalar( $_POST['account_last_name'] ) ? wc_clean( wp_unslash( (string) $_POST['account_last_name'] ) ) : '';
	$display_name = isset( $_POST['account_display_name'] ) && is_scalar( $_POST['account_display_name'] ) ? wc_clean( wp_unslash( (string) $_POST['account_display_name'] ) ) : '';

	if ( '' === $first_name || '' === $last_name || '' === $display_name ) {
		wc_add_notice( 'لطفاً نام، نام خانوادگی و نام نمایشی را وارد کنید.', 'error' );
		unset( $_POST['action'] );
		return;
	}

	$errors = new WP_Error();
	$user   = new stdClass();
	$user->ID           = (int) $current_user->ID;
	$user->first_name   = $first_name;
	$user->last_name    = $last_name;
	$user->display_name = $display_name;
	do_action_ref_array( 'woocommerce_save_account_details_errors', array( &$errors, &$user ) );
	if ( $errors->has_errors() ) {
		foreach ( $errors->get_error_messages() as $message ) {
			wc_add_notice( $message, 'error' );
		}
		unset( $_POST['action'] );
		return;
	}

	wp_update_user( $user );
	$updated_customer = new WC_Customer( $user->ID );
	if ( $updated_customer ) {
		$updated_customer->set_first_name( $first_name );
		$updated_customer->set_last_name( $last_name );
		$updated_customer->set_display_name( $display_name );
		if ( '' === trim( (string) $updated_customer->get_billing_first_name() ) ) {
			$updated_customer->set_billing_first_name( $first_name );
		}
		if ( '' === trim( (string) $updated_customer->get_billing_last_name() ) ) {
			$updated_customer->set_billing_last_name( $last_name );
		}
		$updated_customer->save();
	}
	do_action( 'woocommerce_save_account_details', $user->ID );
	wc_add_notice( 'اطلاعات حساب کاربری با موفقیت ذخیره شد.', 'success' );
	unset( $_POST['action'] );
	wp_safe_redirect( wc_get_endpoint_url( 'edit-account', '', wc_get_page_permalink( 'myaccount' ) ) );
	exit;
}
add_action( 'template_redirect', 'jluxe_handle_otp_profile_details_save', 5 );

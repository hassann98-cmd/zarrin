<?php

/**
 * REST API endpoints for JLuxe Android Admin App:
 * 1) /wp-json/jluxe/v1/store-closure     (وضعیت سفارش‌گیری: باز/بسته)
 * 2) /wp-json/jluxe/v1/announcement-bar  (نوار اطلاع‌رسانی بالای سایت)
 */

defined( 'ABSPATH' ) || exit;

function jluxe_mobile_app_auth_ip(): string {
	$ip = function_exists( 'jluxe_theme_get_client_ip' ) ? jluxe_theme_get_client_ip() : (string) ( $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0' );
	return preg_match( '/^[0-9a-fA-F:.]+$/', $ip ) ? $ip : '0.0.0.0';
}

function jluxe_mobile_app_auth_ip_is_limited(): bool {
	if ( ! function_exists( 'get_transient' ) || ! function_exists( 'wp_salt' ) ) return false;
	$key = 'jluxe_rl_v2_' . hash_hmac( 'sha256', 'mobile_app_auth_fail_ip:' . jluxe_mobile_app_auth_ip(), wp_salt( 'auth' ) );
	$state = get_transient( $key );
	return is_array( $state ) && (int) ( $state['reset'] ?? 0 ) > time() && (int) ( $state['count'] ?? 0 ) >= 15;
}

function jluxe_mobile_app_record_auth_failure(): void {
	if ( function_exists( 'jluxe_security_rate_limit' ) ) {
		jluxe_security_rate_limit( 'mobile_app_auth_fail_ip', jluxe_mobile_app_auth_ip(), 15, 15 * MINUTE_IN_SECONDS );
	}
}

function jluxe_mobile_app_private_query_auth_headers( WP_REST_Request $request ): void {
	$query = method_exists( $request, 'get_query_params' ) ? (array) $request->get_query_params() : array();
	if ( ! array_key_exists( 'consumer_key', $query ) && ! array_key_exists( 'consumer_secret', $query ) ) return;
	if ( ! headers_sent() ) {
		header( 'Cache-Control: no-store, private, max-age=0' );
		header( 'Pragma: no-cache' );
	}
}

function jluxe_mobile_app_can_manage( WP_REST_Request $request ): bool {
	jluxe_mobile_app_private_query_auth_headers( $request );
	if ( current_user_can( 'manage_woocommerce' ) || current_user_can( 'manage_options' ) ) {
		return true;
	}
	if ( jluxe_mobile_app_auth_ip_is_limited() ) return false;

	$consumer_key    = trim( (string) $request->get_param( 'consumer_key' ) );
	$consumer_secret = trim( (string) $request->get_param( 'consumer_secret' ) );

	if ( '' === $consumer_key || '' === $consumer_secret ) {
		$auth_header = (string) $request->get_header( 'authorization' );
		if ( '' === $auth_header && ! empty( $_SERVER['HTTP_AUTHORIZATION'] ) ) $auth_header = (string) wp_unslash( $_SERVER['HTTP_AUTHORIZATION'] );
		if ( '' === $auth_header && ! empty( $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ) ) $auth_header = (string) wp_unslash( $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] );
		if ( 0 === stripos( $auth_header, 'Basic ' ) ) {
			$decoded = base64_decode( substr( $auth_header, 6 ), true );
			if ( is_string( $decoded ) && false !== strpos( $decoded, ':' ) ) {
				list( $consumer_key, $consumer_secret ) = explode( ':', $decoded, 2 );
				$consumer_key    = trim( $consumer_key );
				$consumer_secret = trim( $consumer_secret );
			}
		} elseif ( ! empty( $_SERVER['PHP_AUTH_USER'] ) && ! empty( $_SERVER['PHP_AUTH_PW'] ) ) {
			$consumer_key    = trim( (string) wp_unslash( $_SERVER['PHP_AUTH_USER'] ) );
			$consumer_secret = trim( (string) wp_unslash( $_SERVER['PHP_AUTH_PW'] ) );
		}
	}

	if ( '' === $consumer_key || '' === $consumer_secret || ! function_exists( 'wc_api_hash' ) ) {
		jluxe_mobile_app_record_auth_failure();
		return false;
	}

	global $wpdb;
	$key_row = $wpdb->get_row(
		$wpdb->prepare(
			"SELECT user_id, permissions, consumer_secret FROM {$wpdb->prefix}woocommerce_api_keys WHERE consumer_key = %s LIMIT 1",
			wc_api_hash( $consumer_key )
		)
	);

	if ( ! $key_row || empty( $key_row->consumer_secret ) || ! hash_equals( (string) $key_row->consumer_secret, $consumer_secret ) ) {
		jluxe_mobile_app_record_auth_failure();
		return false;
	}

	$is_write = 'GET' !== strtoupper( (string) $request->get_method() );
	$perms    = (string) ( $key_row->permissions ?? '' );
	if ( $is_write && ! in_array( $perms, array( 'write', 'read_write' ), true ) ) {
		return false;
	}

	$user_id = (int) $key_row->user_id;
	if ( $user_id <= 0 || ( ! user_can( $user_id, 'manage_woocommerce' ) && ! user_can( $user_id, 'manage_options' ) ) ) {
		return false;
	}

	wp_set_current_user( $user_id );
	return true;
}

add_action( 'rest_api_init', static function (): void {
	register_rest_route(
		'jluxe/v1',
		'/store-closure',
		array(
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => 'jluxe_rest_get_store_closure',
				'permission_callback' => 'jluxe_mobile_app_can_manage',
			),
			array(
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => 'jluxe_rest_update_store_closure',
				'permission_callback' => 'jluxe_mobile_app_can_manage',
			),
		)
	);

	register_rest_route(
		'jluxe/v1',
		'/announcement-bar',
		array(
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => 'jluxe_rest_get_announcement_bar',
				'permission_callback' => 'jluxe_mobile_app_can_manage',
			),
			array(
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => 'jluxe_rest_update_announcement_bar',
				'permission_callback' => 'jluxe_mobile_app_can_manage',
			),
		)
	);
} );

function jluxe_rest_get_store_closure(): WP_REST_Response {
	if ( ! function_exists( 'jluxe_store_closure_settings' ) ) {
		return new WP_REST_Response( array( 'ok' => false, 'message' => 'ماژول وضعیت سفارش‌گیری فعال نیست.' ), 500 );
	}
	$s         = jluxe_store_closure_settings();
	$reopen_at = (int) ( $s['reopen_at'] ?? 0 );

	return new WP_REST_Response(
		array(
			'ok'               => true,
			'closed'           => ! empty( $s['closed'] ),
			'message'          => (string) ( $s['message'] ?? '' ),
			'reopen_at'        => $reopen_at,
			'reopen_local'     => $reopen_at > 0 && function_exists( 'jluxe_store_closure_datetime_input_value' )
				? jluxe_store_closure_datetime_input_value( $reopen_at )
				: '',
			'reopen_label'     => $reopen_at > 0 && function_exists( 'jluxe_store_closure_datetime_label' )
				? jluxe_store_closure_datetime_label( $reopen_at )
				: '',
			'background_color' => (string) ( $s['background_color'] ?? '#B91C1C' ),
		),
		200
	);
}

function jluxe_rest_update_store_closure( WP_REST_Request $request ): WP_REST_Response {
	if ( ! function_exists( 'jluxe_store_closure_save' ) ) {
		return new WP_REST_Response( array( 'ok' => false, 'message' => 'ماژول وضعیت سفارش‌گیری فعال نیست.' ), 500 );
	}
	$params = $request->get_json_params();
	if ( ! is_array( $params ) ) {
		$params = $request->get_params();
	}

	$closed           = ! empty( $params['closed'] );
	$action           = $closed ? 'close' : 'open';
	$message          = isset( $params['message'] ) ? (string) $params['message'] : '';
	$reopen_local     = isset( $params['reopen_local'] ) ? (string) $params['reopen_local'] : '';
	$background_color = isset( $params['background_color'] ) ? (string) $params['background_color'] : '';

	$result = jluxe_store_closure_save( $action, $message, $reopen_local, $background_color );
	if ( empty( $result['ok'] ) ) {
		$err = function_exists( 'jluxe_store_closure_result_message' )
			? jluxe_store_closure_result_message( (string) ( $result['code'] ?? '' ) )
			: 'ذخیره وضعیت ناموفق بود.';
		return new WP_REST_Response( array( 'ok' => false, 'code' => $result['code'] ?? 'error', 'message' => $err ), 400 );
	}

	return jluxe_rest_get_store_closure();
}

function jluxe_rest_get_announcement_bar(): WP_REST_Response {
	$bar = function_exists( 'jluxe_get_setting' ) ? jluxe_get_setting( 'announcement_bar', array() ) : array();
	if ( ! is_array( $bar ) ) {
		$bar = array();
	}

	return new WP_REST_Response(
		array(
			'ok'              => true,
			'enabled'         => ! empty( $bar['enabled'] ),
			'sticky'          => ! empty( $bar['sticky'] ),
			'display_mode'    => (string) ( $bar['display_mode'] ?? 'text' ),
			'message'         => (string) ( $bar['message'] ?? '' ),
			'ticker_label'    => (string) ( $bar['ticker_label'] ?? 'ارسال سریع' ),
			'ticker_messages' => (string) ( $bar['ticker_messages'] ?? '' ),
		),
		200
	);
}

function jluxe_rest_update_announcement_bar( WP_REST_Request $request ): WP_REST_Response {
	$params = $request->get_json_params();
	if ( ! is_array( $params ) ) {
		$params = $request->get_params();
	}

	$option_key = defined( 'JLUXE_SETTINGS_OPTION' ) ? JLUXE_SETTINGS_OPTION : 'jluxe_theme_settings';
	$settings   = get_option( $option_key, array() );
	if ( ! is_array( $settings ) ) {
		$settings = array();
	}
	$theme_settings = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : $settings;
	$bar = is_array( $theme_settings['announcement_bar'] ?? null ) ? $theme_settings['announcement_bar'] : ( is_array( $settings['announcement_bar'] ?? null ) ? $settings['announcement_bar'] : array() );

	if ( array_key_exists( 'enabled', $params ) ) {
		$bar['enabled'] = ! empty( $params['enabled'] );
	}
	if ( array_key_exists( 'sticky', $params ) ) {
		$bar['sticky'] = ! empty( $params['sticky'] );
	}
	if ( isset( $params['display_mode'] ) && in_array( (string) $params['display_mode'], array( 'text', 'ticker', 'image' ), true ) ) {
		$bar['display_mode'] = (string) $params['display_mode'];
	}
	if ( array_key_exists( 'message', $params ) ) {
		$bar['message'] = sanitize_textarea_field( (string) $params['message'] );
	}
	if ( array_key_exists( 'ticker_label', $params ) ) {
		$bar['ticker_label'] = sanitize_text_field( (string) $params['ticker_label'] );
	}
	if ( array_key_exists( 'ticker_messages', $params ) ) {
		$bar['ticker_messages'] = sanitize_textarea_field( (string) $params['ticker_messages'] );
	}

	if ( function_exists( 'jluxe_update_settings_section' ) ) {
		jluxe_update_settings_section( 'announcement_bar', $bar );
	} else {
		$settings['announcement_bar'] = $bar;
		update_option( $option_key, $settings, false );
		if ( function_exists( 'jluxe_get_theme_settings' ) ) jluxe_get_theme_settings( true );
	}

	return jluxe_rest_get_announcement_bar();
}

<?php

/**
 * REST API endpoints for JLuxe Android Admin App:
 * 1) /wp-json/jluxe/v1/store-closure     (وضعیت سفارش‌گیری: باز/بسته)
 * 2) /wp-json/jluxe/v1/announcement-bar  (نوار اطلاع‌رسانی بالای سایت)
 */

defined( 'ABSPATH' ) || exit;

function jluxe_mobile_app_can_manage(): bool {
	return current_user_can( 'manage_woocommerce' ) || current_user_can( 'manage_options' );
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
	$bar = isset( $settings['announcement_bar'] ) && is_array( $settings['announcement_bar'] )
		? $settings['announcement_bar']
		: array();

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

	$settings['announcement_bar'] = $bar;
	update_option( $option_key, $settings, false );
	if ( function_exists( 'jluxe_get_theme_settings' ) ) {
		jluxe_get_theme_settings( true );
	}

	if ( function_exists( 'jluxe_store_closure_purge_caches' ) ) {
		jluxe_store_closure_purge_caches();
	}

	return jluxe_rest_get_announcement_bar();
}

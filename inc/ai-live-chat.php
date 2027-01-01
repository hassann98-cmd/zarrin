<?php
/** Persistent AI and human-support conversations for the storefront assistant. */
defined( 'ABSPATH' ) || exit;

function jluxe_live_chat_table( string $suffix ): string {
	global $wpdb;
	return $wpdb->prefix . 'jluxe_chat_' . $suffix;
}

/** Create or migrate chat storage only when the schema version changes. */
function jluxe_live_chat_schema(): void {
	if ( '2' === (string) get_option( 'jluxe_live_chat_schema' ) ) {
		return;
	}
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$collate = $wpdb->get_charset_collate();
	$sessions = jluxe_live_chat_table( 'sessions' );
	$messages = jluxe_live_chat_table( 'messages' );

	dbDelta( "CREATE TABLE $sessions (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		token_hash char(64) NOT NULL,
		user_id bigint(20) unsigned NOT NULL DEFAULT 0,
		mode varchar(16) NOT NULL DEFAULT 'ai',
		customer_name varchar(120) NOT NULL DEFAULT '',
		phone varchar(40) NOT NULL DEFAULT '',
		page_url varchar(512) NOT NULL DEFAULT '',
		page_title varchar(200) NOT NULL DEFAULT '',
		pinned tinyint(1) NOT NULL DEFAULT 0,
		unread tinyint(1) NOT NULL DEFAULT 0,
		unread_admin smallint(5) unsigned NOT NULL DEFAULT 0,
		last_customer_seen_at datetime NULL,
		last_message_at datetime NOT NULL DEFAULT '1970-01-01 00:00:00',
		last_activity datetime NOT NULL,
		created_at datetime NOT NULL,
		PRIMARY KEY  (id),
		UNIQUE KEY token_hash (token_hash),
		KEY mode_activity (mode,last_message_at),
		KEY unread_admin (unread_admin),
		KEY pinned (pinned)
	) $collate;" );

	dbDelta( "CREATE TABLE $messages (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		session_id bigint(20) unsigned NOT NULL,
		role varchar(16) NOT NULL,
		sender_name varchar(80) NOT NULL DEFAULT '',
		content text NOT NULL,
		created_at datetime NOT NULL,
		PRIMARY KEY  (id),
		KEY session_id (session_id),
		KEY created_at (created_at)
	) $collate;" );
	// Carry v1 activity timestamps into the new retention field during migration.
	$wpdb->query( "UPDATE $sessions SET last_message_at = last_activity WHERE last_message_at = '1970-01-01 00:00:00'" );
	update_option( 'jluxe_live_chat_schema', '2', false );
}
add_action( 'init', 'jluxe_live_chat_schema', 2 );

function jluxe_live_chat_retention( string $mode ): int {
	$settings = get_option( 'jluxe_live_chat_retention', array() );
	$bucket   = 'ai' === $mode ? 'ai' : 'human';
	$default  = 'ai' === $bucket ? 3 : 7;
	return max( 1, min( 30, (int) ( $settings[ $bucket ] ?? $default ) ) );
}

function jluxe_live_chat_schedule(): void {
	if ( ! wp_next_scheduled( 'jluxe_live_chat_cleanup' ) ) {
		wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'jluxe_live_chat_cleanup' );
	}
}
add_action( 'admin_init', 'jluxe_live_chat_schedule' );
add_action( 'after_switch_theme', 'jluxe_live_chat_schedule' );

function jluxe_live_chat_cleanup(): void {
	global $wpdb;
	$sessions = jluxe_live_chat_table( 'sessions' );
	$messages = jluxe_live_chat_table( 'messages' );
	$ai_days = jluxe_live_chat_retention( 'ai' );
	$human_days = jluxe_live_chat_retention( 'human' );
	$ids = $wpdb->get_col( $wpdb->prepare(
		"SELECT id FROM $sessions WHERE pinned = 0 AND last_message_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL IF(mode = 'ai', %d, %d) DAY) ORDER BY last_message_at ASC LIMIT 500",
		$ai_days,
		$human_days
	) );
	if ( empty( $ids ) ) {
		return;
	}
	$id_list = implode( ',', array_map( 'intval', $ids ) );
	$wpdb->query( "DELETE FROM $messages WHERE session_id IN ($id_list)" );
	$wpdb->query( "DELETE FROM $sessions WHERE id IN ($id_list) AND pinned = 0" );
}
add_action( 'jluxe_live_chat_cleanup', 'jluxe_live_chat_cleanup' );

function jluxe_live_chat_by_token( $token ) {
	if ( ! is_string( $token ) || ! preg_match( '/^[a-f0-9]{32}$/', $token ) ) {
		return null;
	}
	global $wpdb;
	return $wpdb->get_row( $wpdb->prepare(
		'SELECT * FROM ' . jluxe_live_chat_table( 'sessions' ) . ' WHERE token_hash = %s',
		hash( 'sha256', $token )
	), ARRAY_A );
}

function jluxe_live_chat_create( string $token ): array {
	global $wpdb;
	$existing = jluxe_live_chat_by_token( $token );
	if ( is_array( $existing ) ) {
		return $existing;
	}
	$now = current_time( 'mysql', true );
	$wpdb->insert( jluxe_live_chat_table( 'sessions' ), array(
		'token_hash'     => hash( 'sha256', $token ),
		'user_id'        => get_current_user_id(),
		'mode'           => 'ai',
		'last_message_at'=> $now,
		'last_activity'  => $now,
		'created_at'     => $now,
	) );
	return (array) $wpdb->get_row( $wpdb->prepare(
		'SELECT * FROM ' . jluxe_live_chat_table( 'sessions' ) . ' WHERE id = %d',
		$wpdb->insert_id
	), ARRAY_A );
}

function jluxe_live_chat_store( int $session_id, string $role, string $content, bool $unread = false, string $sender_name = '' ): int {
	global $wpdb;
	$role = in_array( $role, array( 'user', 'assistant', 'admin', 'system' ), true ) ? $role : 'system';
	$wpdb->insert( jluxe_live_chat_table( 'messages' ), array(
		'session_id' => $session_id,
		'role'       => $role,
		'sender_name'=> sanitize_text_field( $sender_name ),
		'content'    => wp_kses_post( $content ),
		'created_at' => current_time( 'mysql', true ),
	) );
	$message_id = (int) $wpdb->insert_id;
	$now = current_time( 'mysql', true );
	$unread_increment = ( $unread && 'user' === $role ) ? ', unread_admin = unread_admin + 1' : '';
	$wpdb->query( $wpdb->prepare(
		"UPDATE " . jluxe_live_chat_table( 'sessions' ) . " SET last_message_at = %s, last_activity = %s, unread = %d $unread_increment WHERE id = %d",
		$now,
		$now,
		$unread ? 1 : 0,
		$session_id
	) );
	return $message_id;
}

function jluxe_live_chat_no_cache( $response ) {
	if ( $response instanceof WP_REST_Response ) {
		$response->header( 'Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0' );
	}
	return $response;
}

function jluxe_live_chat_rate_limit( string $action = 'poll', string $session_token = '' ): bool {
	if ( ! function_exists( 'jluxe_security_rate_limits' ) ) {
		return false;
	}
	$ip = jluxe_theme_get_client_ip();
	$limits = array();
	switch ( $action ) {
		case 'poll':
			$limits[] = array( 'bucket' => 'live_chat_poll', 'identity' => $ip, 'max' => 30, 'window' => MINUTE_IN_SECONDS );
			break;
		case 'send':
			$limits[] = array( 'bucket' => 'live_chat_send_ip', 'identity' => $ip, 'max' => 10, 'window' => MINUTE_IN_SECONDS );
			if ( '' !== $session_token ) {
				$limits[] = array( 'bucket' => 'live_chat_send_session', 'identity' => $session_token, 'max' => 8, 'window' => MINUTE_IN_SECONDS );
			}
			break;
		case 'handoff':
			$limits[] = array( 'bucket' => 'live_chat_handoff_ip', 'identity' => $ip, 'max' => 4, 'window' => 10 * MINUTE_IN_SECONDS );
			if ( '' !== $session_token ) {
				$limits[] = array( 'bucket' => 'live_chat_handoff_session', 'identity' => $session_token, 'max' => 2, 'window' => 10 * MINUTE_IN_SECONDS );
			}
			break;
		default:
			return false;
	}
	return jluxe_security_rate_limits( $limits );
}

/** Suppress duplicate or excessive manager pushes without affecting chat persistence or REST success. */
function jluxe_live_chat_dispatch_push( int $session_id, string $customer_name, string $message ): bool {
	if ( $session_id < 1 || ! function_exists( 'jluxe_security_rate_limits' ) || ! jluxe_security_rate_limits( array(
		array( 'bucket' => 'live_chat_push_session', 'identity' => (string) $session_id, 'max' => 1, 'window' => 20 ),
		array( 'bucket' => 'live_chat_push_ip', 'identity' => jluxe_theme_get_client_ip(), 'max' => 8, 'window' => 10 * MINUTE_IN_SECONDS ),
		array( 'bucket' => 'live_chat_push_global', 'identity' => 'site', 'max' => 30, 'window' => 10 * MINUTE_IN_SECONDS ),
	) ) ) {
		return false;
	}
	do_action( 'jluxe_mobile_app_push_notification', 'live_chat', array(
		'session_id'    => $session_id,
		'customer_name' => $customer_name,
		'message'       => $message,
	) );
	return true;
}

function jluxe_live_chat_public_routes(): void {
	register_rest_route( 'jluxe/v1', '/live-chat/handoff', array( 'methods' => 'POST', 'callback' => 'jluxe_live_chat_handoff', 'permission_callback' => '__return_true' ) );
	register_rest_route( 'jluxe/v1', '/live-chat/send', array( 'methods' => 'POST', 'callback' => 'jluxe_live_chat_send', 'permission_callback' => '__return_true' ) );
	register_rest_route( 'jluxe/v1', '/live-chat/poll', array( 'methods' => 'POST', 'callback' => 'jluxe_live_chat_poll', 'permission_callback' => '__return_true' ) );
	$mobile = array( 'permission_callback' => 'jluxe_mobile_app_can_manage' );
	register_rest_route( 'jluxe/v1', '/live-chats', array_merge( $mobile, array( 'methods' => 'GET', 'callback' => 'jluxe_live_chat_mobile_list' ) ) );
	register_rest_route( 'jluxe/v1', '/live-chats/(?P<id>\d+)/messages', array_merge( $mobile, array( 'methods' => 'GET', 'callback' => 'jluxe_live_chat_mobile_messages' ) ) );
	register_rest_route( 'jluxe/v1', '/live-chats/(?P<id>\d+)/reply', array_merge( $mobile, array( 'methods' => 'POST', 'callback' => 'jluxe_live_chat_mobile_reply' ) ) );
	register_rest_route( 'jluxe/v1', '/live-chats/(?P<id>\d+)/mode', array_merge( $mobile, array( 'methods' => 'POST', 'callback' => 'jluxe_live_chat_mobile_mode' ) ) );
}
add_action( 'rest_api_init', 'jluxe_live_chat_public_routes' );

function jluxe_live_chat_cache_headers( $response, $server, $request ) {
	if ( $request instanceof WP_REST_Request && 0 === strpos( $request->get_route(), '/jluxe/v1/live-chat/' ) ) {
		return jluxe_live_chat_no_cache( $response );
	}
	return $response;
}
add_filter( 'rest_post_dispatch', 'jluxe_live_chat_cache_headers', 99, 3 );

function jluxe_live_chat_handoff( WP_REST_Request $request ) {
	$token = (string) $request->get_param( 'session_token' );
	if ( ! preg_match( '/^[a-f0-9]{32}$/', $token ) ) {
		return new WP_Error( 'invalid_token', 'نشست نامعتبر است.', array( 'status' => 400 ) );
	}
	if ( ! jluxe_live_chat_rate_limit( 'handoff', $token ) ) {
		return new WP_Error( 'rate_limited', 'درخواست زیاد است.', array( 'status' => 429 ) );
	}
	$session = jluxe_live_chat_create( $token );
	$already_handed_off = in_array( (string) ( $session['mode'] ?? '' ), array( 'waiting_human', 'human' ), true );
	$name = sanitize_text_field( (string) ( $request->get_param( 'customer_name' ) ?: $request->get_param( 'name' ) ) );
	$phone = sanitize_text_field( (string) ( $request->get_param( 'customer_phone' ) ?: $request->get_param( 'phone' ) ) );
	$page_url = esc_url_raw( (string) $request->get_param( 'page_url' ) );
	$page_title = sanitize_text_field( (string) $request->get_param( 'page_title' ) );
	$name = '' !== $name ? $name : (string) ( $session['customer_name'] ?? '' );
	$phone = '' !== $phone ? $phone : (string) ( $session['phone'] ?? '' );
	$page_url = '' !== $page_url ? $page_url : (string) ( $session['page_url'] ?? '' );
	$page_title = '' !== $page_title ? $page_title : (string) ( $session['page_title'] ?? '' );
	global $wpdb;
	$session_id = (int) $session['id'];
	$mode = $already_handed_off ? (string) $session['mode'] : 'waiting_human';
	$wpdb->update( jluxe_live_chat_table( 'sessions' ), array(
		'mode'         => $mode,
		'customer_name'=> $name,
		'phone'        => $phone,
		'page_url'     => $page_url,
		'page_title'   => $page_title,
		'user_id'      => get_current_user_id(),
	), array( 'id' => $session_id ) );
	$message_id = 0;
	if ( ! $already_handed_off ) {
		$message_id = jluxe_live_chat_store( $session_id, 'system', 'درخواست گفتگو با کارشناس ثبت شد.' );
		$wpdb->query( $wpdb->prepare( 'UPDATE ' . jluxe_live_chat_table( 'sessions' ) . ' SET unread_admin = unread_admin + 1 WHERE id = %d', $session_id ) );
		jluxe_live_chat_dispatch_push( $session_id, $name, 'درخواست گفتگو با کارشناس' );
		$admin_email = sanitize_email( (string) get_option( 'admin_email' ) );
		if ( $admin_email && function_exists( 'jluxe_security_rate_limits' ) && jluxe_security_rate_limits( array(
			array( 'bucket' => 'live_chat_email_ip', 'identity' => jluxe_theme_get_client_ip(), 'max' => 3, 'window' => 15 * MINUTE_IN_SECONDS ),
		) ) ) {
			wp_mail( $admin_email, 'درخواست گفتگوی زنده', 'یک مشتری درخواست گفتگوی زنده با کارشناس داده است. اپ JLuxe Admin را برای پاسخ باز کنید.' );
		}
	}
	return jluxe_live_chat_no_cache( new WP_REST_Response( array( 'mode' => $mode, 'stored' => true, 'message_id' => $message_id ) ) );
}

function jluxe_live_chat_send( WP_REST_Request $request ) {
	$token = (string) $request->get_param( 'session_token' );
	if ( ! jluxe_live_chat_rate_limit( 'send', $token ) ) {
		return new WP_Error( 'rate_limited', 'درخواست زیاد است.', array( 'status' => 429 ) );
	}
	$session = jluxe_live_chat_by_token( $token );
	$text = sanitize_textarea_field( (string) $request->get_param( 'message' ) );
	if ( ! $session || ! in_array( $session['mode'], array( 'waiting_human', 'human' ), true ) || '' === trim( $text ) || strlen( $text ) > 4000 ) {
		return new WP_Error( 'invalid_message', 'پیام یا نشست نامعتبر است.', array( 'status' => 400 ) );
	}
	$message_id = jluxe_live_chat_store( (int) $session['id'], 'user', $text, true );
	jluxe_live_chat_dispatch_push( (int) $session['id'], (string) $session['customer_name'], $text );
	return jluxe_live_chat_no_cache( new WP_REST_Response( array( 'ok' => true, 'mode' => $session['mode'], 'stored' => true, 'message_id' => $message_id ) ) );
}

function jluxe_live_chat_poll( WP_REST_Request $request ) {
	if ( ! jluxe_live_chat_rate_limit( 'poll' ) ) {
		return jluxe_live_chat_no_cache( new WP_Error( 'rate_limited', 'درخواست زیاد است.', array( 'status' => 429 ) ) );
	}
	$session = jluxe_live_chat_by_token( (string) $request->get_param( 'session_token' ) );
	if ( ! $session ) {
		return jluxe_live_chat_no_cache( new WP_Error( 'invalid_session', 'نشست یافت نشد.', array( 'status' => 404 ) ) );
	}
	global $wpdb;
	$now = current_time( 'mysql', true );
	// A poll is a customer-presence heartbeat, never a new-message timestamp.
	$wpdb->update( jluxe_live_chat_table( 'sessions' ), array( 'last_customer_seen_at' => $now ), array( 'id' => (int) $session['id'] ) );
	$after_id = max( 0, (int) ( $request->get_param( 'after_id' ) ?? $request->get_param( 'after' ) ) );
	$messages = $wpdb->get_results( $wpdb->prepare(
		'SELECT id, role, sender_name, content, created_at FROM ' . jluxe_live_chat_table( 'messages' ) . ' WHERE session_id = %d AND id > %d ORDER BY id ASC LIMIT 100',
		(int) $session['id'],
		$after_id
	), ARRAY_A );
	return jluxe_live_chat_no_cache( new WP_REST_Response( array(
		'mode'          => (string) $session['mode'],
		'messages'      => array_map( 'jluxe_live_chat_format_message', $messages ?: array() ),
		'last_message_at'=> (string) $session['last_message_at'],
		'last_activity' => (string) $session['last_message_at'], // Legacy client compatibility; polling does not update this field.
	) ) );
}

function jluxe_live_chat_datetime( $value ): array {
	$value = is_string( $value ) ? $value : '';
	$timestamp = '' !== $value ? strtotime( $value . ' UTC' ) : false;
	if ( false === $timestamp ) {
		return array( '', 0 );
	}
	return array( wp_date( 'Y-m-d H:i', $timestamp ), (int) $timestamp );
}

function jluxe_live_chat_format_session( array $session ): array {
	$mode = (string) ( $session['mode'] ?? 'ai' );
	$retention_days = jluxe_live_chat_retention( 'ai' === $mode ? 'ai' : 'human' );
	list( $last_message_at, $last_message_timestamp ) = jluxe_live_chat_datetime( $session['last_message_at'] ?? '' );
	$expires_timestamp = $last_message_timestamp ? $last_message_timestamp + DAY_IN_SECONDS * $retention_days : 0;
	$seen_timestamp = ! empty( $session['last_customer_seen_at'] ) ? strtotime( $session['last_customer_seen_at'] . ' UTC' ) : false;
	$is_online = false !== $seen_timestamp && $seen_timestamp >= time() - 45 && $seen_timestamp <= time() + 30;
	return array(
		'id'                     => (int) ( $session['id'] ?? 0 ),
		'mode'                   => $mode,
		'customer_name'          => (string) ( $session['customer_name'] ?? '' ),
		'customer_phone'         => (string) ( $session['phone'] ?? '' ),
		'page_url'               => (string) ( $session['page_url'] ?? '' ),
		'page_title'             => (string) ( $session['page_title'] ?? '' ),
		'last_message'           => (string) ( $session['last_message'] ?? '' ),
		'unread_admin'           => (int) ( $session['unread_admin'] ?? 0 ),
		'pinned'                 => ! empty( $session['pinned'] ),
		'is_online'              => $is_online,
		'last_message_at'        => $last_message_at,
		'last_message_timestamp' => $last_message_timestamp,
		'expires_at'             => $expires_timestamp ? wp_date( 'Y-m-d H:i', $expires_timestamp ) : '',
	);
}

function jluxe_live_chat_format_message( array $message ): array {
	$role = (string) ( $message['role'] ?? 'system' );
	$sender = array( 'user' => 'customer', 'assistant' => 'ai' )[ $role ] ?? ( in_array( $role, array( 'admin', 'system' ), true ) ? $role : 'system' );
	list( $created_at, $created_timestamp ) = jluxe_live_chat_datetime( $message['created_at'] ?? '' );
	$default_name = array( 'customer' => 'مشتری', 'ai' => 'دستیار هوشمند', 'admin' => 'کارشناس پشتیبانی', 'system' => 'سیستم' )[ $sender ];
	return array(
		'id'                => (int) ( $message['id'] ?? 0 ),
		'sender'            => $sender,
		'sender_name'       => (string) ( $message['sender_name'] ?? '' ) ?: $default_name,
		'body'              => (string) ( $message['body'] ?? $message['content'] ?? '' ),
		'created_at'        => $created_at,
		'created_timestamp' => $created_timestamp,
	);
}

function jluxe_live_chat_mobile_list( WP_REST_Request $request ) {
	global $wpdb;
	$sessions_table = jluxe_live_chat_table( 'sessions' );
	$messages_table = jluxe_live_chat_table( 'messages' );
	$filter = sanitize_key( (string) $request->get_param( 'filter' ) );
	if ( ! in_array( $filter, array( 'all', 'waiting', 'human', 'ai' ), true ) ) {
		$filter = 'all';
	}
	$per_page = max( 1, min( 60, (int) ( $request->get_param( 'per_page' ) ?: 35 ) ) );
	$since_ts = max( 0, (int) $request->get_param( 'since_ts' ) );
	$where = array();
	$args = array();
	if ( 'waiting' === $filter ) {
		$where[] = 's.mode = %s'; $args[] = 'waiting_human';
	} elseif ( in_array( $filter, array( 'human', 'ai' ), true ) ) {
		$where[] = 's.mode = %s'; $args[] = $filter;
	}
	if ( $since_ts > 0 ) {
		$where[] = 's.last_message_at > %s'; $args[] = gmdate( 'Y-m-d H:i:s', $since_ts );
	}
	$sql = "SELECT s.*, (SELECT m.content FROM $messages_table m WHERE m.session_id = s.id ORDER BY m.id DESC LIMIT 1) AS last_message FROM $sessions_table s";
	if ( $where ) {
		$sql .= ' WHERE ' . implode( ' AND ', $where );
	}
	$sql .= ' ORDER BY s.last_message_at DESC LIMIT %d'; $args[] = $per_page;
	$rows = $wpdb->get_results( $wpdb->prepare( $sql, $args ), ARRAY_A );
	$sessions = array_map( 'jluxe_live_chat_format_session', $rows ?: array() );
	$unread_count = (int) $wpdb->get_var( "SELECT COUNT(*) FROM $sessions_table WHERE unread_admin > 0" );
	$waiting_count = (int) $wpdb->get_var( "SELECT COUNT(*) FROM $sessions_table WHERE mode = 'waiting_human'" );
	return rest_ensure_response( array(
		'ok'                   => true,
		'unread_count'         => $unread_count,
		'waiting_count'        => $waiting_count,
		'ai_retention_days'    => jluxe_live_chat_retention( 'ai' ),
		'human_retention_days' => jluxe_live_chat_retention( 'human' ),
		'sessions'             => $sessions,
	) );
}

function jluxe_live_chat_mobile_messages( WP_REST_Request $request ) {
	global $wpdb;
	$id = absint( $request['id'] );
	$sessions = jluxe_live_chat_table( 'sessions' );
	$messages_table = jluxe_live_chat_table( 'messages' );
	$session = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $sessions WHERE id = %d", $id ), ARRAY_A );
	if ( ! is_array( $session ) ) {
		return new WP_Error( 'session_not_found', 'گفتگو پیدا نشد.', array( 'status' => 404 ) );
	}
	$after_id = max( 0, (int) $request->get_param( 'after_id' ) );
	$mark_read = null === $request->get_param( 'mark_read' ) ? 1 : (int) $request->get_param( 'mark_read' );
	if ( 1 === $mark_read ) {
		$wpdb->update( $sessions, array( 'unread_admin' => 0, 'unread' => 0 ), array( 'id' => $id ) );
		$session['unread_admin'] = 0;
		$session['unread'] = 0;
	}
	$rows = $wpdb->get_results( $wpdb->prepare(
		"SELECT id, role, sender_name, content, created_at FROM $messages_table WHERE session_id = %d AND id > %d ORDER BY id ASC LIMIT 500",
		$id,
		$after_id
	), ARRAY_A );
	$last_message = $wpdb->get_var( $wpdb->prepare( "SELECT content FROM $messages_table WHERE session_id = %d ORDER BY id DESC LIMIT 1", $id ) );
	$session['last_message'] = (string) $last_message;
	return rest_ensure_response( array(
		'ok'       => true,
		'session'  => jluxe_live_chat_format_session( $session ),
		'messages' => array_map( 'jluxe_live_chat_format_message', $rows ?: array() ),
	) );
}

function jluxe_live_chat_mobile_reply( WP_REST_Request $request ) {
	global $wpdb;
	$id = absint( $request['id'] );
	$body_param = $request->get_param( 'body' );
	$text = sanitize_textarea_field( (string) ( null !== $body_param ? $body_param : $request->get_param( 'message' ) ) );
	if ( '' === trim( $text ) ) {
		return new WP_Error( 'empty', 'پیام خالی است.', array( 'status' => 400 ) );
	}
	$table = jluxe_live_chat_table( 'sessions' );
	$session = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $table WHERE id = %d", $id ), ARRAY_A );
	if ( ! is_array( $session ) ) {
		return new WP_Error( 'session_not_found', 'گفتگو پیدا نشد.', array( 'status' => 404 ) );
	}
	$sms_requested = null === $request->get_param( 'send_sms_if_offline' ) ? true : rest_sanitize_boolean( $request->get_param( 'send_sms_if_offline' ) );
	$is_online = jluxe_live_chat_format_session( $session )['is_online'];
	$message_id = jluxe_live_chat_store( $id, 'admin', $text, false, wp_get_current_user()->display_name );
	$wpdb->update( $table, array( 'mode' => 'human', 'unread_admin' => 0, 'unread' => 0 ), array( 'id' => $id ) );
	$message_row = $wpdb->get_row( $wpdb->prepare( 'SELECT id, role, sender_name, content, created_at FROM ' . jluxe_live_chat_table( 'messages' ) . ' WHERE id = %d', $message_id ), ARRAY_A );
	$sms_sent = false;
	$phone = function_exists( 'jluxe_normalize_phone' ) ? jluxe_normalize_phone( (string) $session['phone'] ) : '';
	if ( $sms_requested && ! $is_online && '' !== $phone && function_exists( 'jluxe_send_free_text_sms' ) ) {
		$sms_sent = true === jluxe_send_free_text_sms( '0' . ltrim( $phone, '0' ), $text );
	}
	$updated = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $table WHERE id = %d", $id ), ARRAY_A );
	$updated['last_message'] = $text;
	return rest_ensure_response( array(
		'ok'       => true,
		'sms_sent' => $sms_sent,
		'message'  => jluxe_live_chat_format_message( $message_row ?: array() ),
		'session'  => jluxe_live_chat_format_session( $updated ),
	) );
}

function jluxe_live_chat_mobile_mode( WP_REST_Request $request ) {
	global $wpdb;
	$id = absint( $request['id'] );
	$allowed = array( 'ai', 'human', 'waiting_human', 'closed' );
	$mode = sanitize_key( (string) $request->get_param( 'mode' ) );
	if ( ! in_array( $mode, $allowed, true ) ) {
		return new WP_Error( 'invalid_mode', 'حالت گفتگو معتبر نیست.', array( 'status' => 400 ) );
	}
	$table = jluxe_live_chat_table( 'sessions' );
	$session = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $table WHERE id = %d", $id ), ARRAY_A );
	if ( ! is_array( $session ) ) {
		return new WP_Error( 'session_not_found', 'گفتگو پیدا نشد.', array( 'status' => 404 ) );
	}
	$updates = array( 'mode' => $mode );
	if ( null !== $request->get_param( 'pinned' ) ) {
		$updates['pinned'] = rest_sanitize_boolean( $request->get_param( 'pinned' ) ) ? 1 : 0;
	}
	$wpdb->update( $table, $updates, array( 'id' => $id ) );
	if ( 'ai' === $mode && 'ai' !== $session['mode'] ) {
		jluxe_live_chat_store( $id, 'system', 'دستیار هوشمند دوباره فعال شد.' );
	}
	$updated = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM $table WHERE id = %d", $id ), ARRAY_A );
	$last = $wpdb->get_var( $wpdb->prepare( 'SELECT content FROM ' . jluxe_live_chat_table( 'messages' ) . ' WHERE session_id = %d ORDER BY id DESC LIMIT 1', $id ) );
	$updated['last_message'] = (string) $last;
	return rest_ensure_response( array( 'ok' => true, 'session' => jluxe_live_chat_format_session( $updated ) ) );
}

/** Prevent any provider invocation for sessions handed to an agent. */
function jluxe_live_chat_before_ai( $response, $handler, $request ) {
	if ( ! ( $request instanceof WP_REST_Request ) || ! in_array( $request->get_route(), array( '/jluxe/v1/assistant', '/jluxe/v1/assistant/stream' ), true ) ) {
		return $response;
	}
	$token = (string) $request->get_param( 'session_token' );
	if ( ! preg_match( '/^[a-f0-9]{32}$/', $token ) ) {
		return $response;
	}
	$session = jluxe_live_chat_create( $token );
	$messages = jluxe_extract_ai_messages( $request );
	$last = end( $messages );
	if ( ! $last || 'user' !== $last['role'] ) {
		return $response;
	}
	if ( 'closed' === $session['mode'] ) {
		return new WP_Error( 'chat_closed', 'این گفتگو بسته شده است؛ گفتگوی تازه‌ای آغاز کنید.', array( 'status' => 409 ) );
	}
	if ( ! jluxe_live_chat_rate_limit( 'send', $token ) ) {
		return new WP_Error( 'rate_limited', 'درخواست زیاد است.', array( 'status' => 429 ) );
	}
	if ( in_array( $session['mode'], array( 'human', 'waiting_human' ), true ) ) {
		$id = jluxe_live_chat_store( (int) $session['id'], 'user', $last['content'], true );
		return jluxe_live_chat_no_cache( new WP_REST_Response( array( 'mode' => $session['mode'], 'stored' => true, 'message_id' => $id ) ) );
	}
	jluxe_live_chat_store( (int) $session['id'], 'user', $last['content'], false );
	$page = $request->get_param( 'page' );
	$page = is_array( $page ) ? $page : array();
	global $wpdb;
	$wpdb->update( jluxe_live_chat_table( 'sessions' ), array(
		'user_id'   => get_current_user_id(),
		'page_url'  => esc_url_raw( (string) ( $page['url'] ?? '' ) ),
		'page_title'=> sanitize_text_field( (string) ( $page['title'] ?? '' ) ),
	), array( 'id' => (int) $session['id'] ) );
	$GLOBALS['jluxe_live_chat_pending'] = array( 'id' => (int) $session['id'] );
	return $response;
}
add_filter( 'rest_request_before_callbacks', 'jluxe_live_chat_before_ai', 5, 3 );

function jluxe_live_chat_after_ai( $response, $server, $request ) {
	if ( ! ( $request instanceof WP_REST_Request ) || empty( $GLOBALS['jluxe_live_chat_pending'] ) || ! in_array( $request->get_route(), array( '/jluxe/v1/assistant', '/jluxe/v1/assistant/stream' ), true ) ) {
		return $response;
	}
	$pending = $GLOBALS['jluxe_live_chat_pending'];
	if ( '/jluxe/v1/assistant/stream' === $request->get_route() ) {
		return $response;
	}
	$data = $response instanceof WP_REST_Response ? $response->get_data() : array();
	if ( is_array( $data ) && isset( $data['reply'] ) ) {
		jluxe_live_chat_store( (int) $pending['id'], 'assistant', (string) $data['reply'] );
	}
	unset( $GLOBALS['jluxe_live_chat_pending'] );
	return $response;
}
add_filter( 'rest_post_dispatch', 'jluxe_live_chat_after_ai', 10, 3 );

function jluxe_live_chat_admin_menu(): void {
	add_submenu_page( JLUXE_SETTINGS_MENU_SLUG, 'چت زنده — JLuxe', 'چت زنده', 'manage_options', 'jluxe-live-chats', 'jluxe_live_chat_admin_page' );
}
add_action( 'admin_menu', 'jluxe_live_chat_admin_menu', 30 );

function jluxe_live_chat_admin_page(): void {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	global $wpdb;
	if ( isset( $_POST['jluxe_retention_nonce'] ) && wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['jluxe_retention_nonce'] ) ), 'jluxe_retention' ) ) {
		update_option( 'jluxe_live_chat_retention', array(
			'ai'    => max( 1, min( 30, (int) ( $_POST['ai_days'] ?? 3 ) ) ),
			'human' => max( 1, min( 30, (int) ( $_POST['human_days'] ?? 7 ) ) ),
		), false );
	}
	if ( isset( $_POST['jluxe_clear_nonce'] ) && wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['jluxe_clear_nonce'] ) ), 'jluxe_clear' ) ) {
		$sessions = jluxe_live_chat_table( 'sessions' );
		$messages = jluxe_live_chat_table( 'messages' );
		$wpdb->query( "DELETE m FROM $messages m INNER JOIN $sessions s ON s.id = m.session_id WHERE s.pinned = 0" );
		$wpdb->query( "DELETE FROM $sessions WHERE pinned = 0" );
	}
	$retention = get_option( 'jluxe_live_chat_retention', array() );
	echo '<div class="wrap"><h1>گفتگوهای زنده</h1><form method="post">';
	wp_nonce_field( 'jluxe_retention', 'jluxe_retention_nonce' );
	echo '<label>AI-only (روز) <input type="number" min="1" max="30" name="ai_days" value="' . esc_attr( $retention['ai'] ?? 3 ) . '"></label> انسانی/در انتظار <input type="number" min="1" max="30" name="human_days" value="' . esc_attr( $retention['human'] ?? 7 ) . '"><button class="button button-primary">ذخیره</button></form><form method="post" style="margin-top:1em">';
	wp_nonce_field( 'jluxe_clear', 'jluxe_clear_nonce' );
	echo '<button class="button">پاک‌سازی بدون سنجاق</button></form><h2>گفتگوهای اخیر</h2><table class="widefat striped"><thead><tr><th>شناسه</th><th>حالت</th><th>مشتری</th><th>آخرین پیام</th><th>آخرین فعالیت پیام</th><th>وضعیت</th></tr></thead><tbody>';
	$rows = $wpdb->get_results( 'SELECT s.id, s.mode, s.customer_name, s.last_message_at, s.unread_admin, s.pinned, (SELECT content FROM ' . jluxe_live_chat_table( 'messages' ) . ' m WHERE m.session_id = s.id ORDER BY id DESC LIMIT 1) AS last_message FROM ' . jluxe_live_chat_table( 'sessions' ) . ' s ORDER BY s.last_message_at DESC LIMIT 100', ARRAY_A );
	foreach ( $rows as $row ) {
		echo '<tr><td>' . esc_html( $row['id'] ) . '</td><td>' . esc_html( $row['mode'] ) . '</td><td>' . esc_html( $row['customer_name'] ) . '</td><td>' . esc_html( wp_trim_words( wp_strip_all_tags( (string) $row['last_message'] ), 18 ) ) . '</td><td>' . esc_html( $row['last_message_at'] ) . '</td><td>' . esc_html( ! empty( $row['pinned'] ) ? 'سنجاق‌شده' : ( (int) $row['unread_admin'] > 0 ? 'خوانده‌نشده' : 'عادی' ) ) . '</td></tr>';
	}
	echo '</tbody></table><p>پاسخ مستقیم و مدیریت سنجاق از اپ JLuxe Admin انجام می‌شود.</p></div>';
}

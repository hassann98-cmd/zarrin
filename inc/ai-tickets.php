<?php
/**
 * گزارش‌های دستیار — «ثبت پیام برای پشتیبان» (طبق درخواستِ صریحِ کاربر،
 * پورتِ همون فیچرِ پوسته‌ی قبلی/Boom). وقتی دستیارِ هوش مصنوعی نمی‌تونه
 * کمک کنه یا کاربر می‌خواد مستقیم با پشتیبانیِ انسانی صحبت کنه، از داخلِ
 * ویجتِ چت یک پیام (نام/راهِ ارتباطی/متن) ثبت می‌کنه که این‌جا به‌عنوانِ
 * یک تیکتِ واقعی ذخیره و در پیشخوان قابلِ پیگیری (جدید/در حالِ پیگیری/
 * حل‌شده) می‌شه — دقیقاً همون سه وضعیتی که تویِ نمونه‌ی پوسته‌ی قبلی بود.
 *
 * سوییچِ روشن/خاموش: از همون تنظیمِ از قبل موجودِ ai_assistant.widgets.support_ticket
 * استفاده می‌شه (چک‌باکسِ «ثبت پیام برای پشتیبان» که از قبل تویِ پنلِ
 * دستیار هوش مصنوعی وجود داشت ولی هیچ پیاده‌سازیِ واقعی پشتش نبود) — به‌جایِ
 * اضافه‌کردنِ یک سوییچِ تکراریِ جدید.
 */

defined( 'ABSPATH' ) || exit;

function jluxe_register_ai_ticket_post_type(): void {
	register_post_type(
		'jluxe_ai_ticket',
		array(
			'labels'          => array(
				'name'          => __( 'گزارش‌های دستیار', 'jluxe' ),
				'singular_name' => __( 'گزارش دستیار', 'jluxe' ),
			),
			'public'          => false,
			'show_ui'         => false, // لیستِ سفارشیِ خودمون (جدولِ ساده) به‌جایِ UI پیش‌فرضِ نوعِ‌پست.
			'show_in_menu'    => false,
			'supports'        => array( 'title' ),
			'capability_type' => 'post',
		)
	);
}
add_action( 'init', 'jluxe_register_ai_ticket_post_type' );

/**
 * REST endpoint — دقیقاً همون سطحِ اعتمادِ /assistant (بدونِ لاگین، فقط
 * rate-limit بر اساسِ IP)، چون از همون ویجتِ چتِ عمومی صدا زده می‌شه.
 */
function jluxe_ticket_page_url( string $raw_url ): string {
	$raw_url = trim( $raw_url );
	if ( '' === $raw_url || strlen( $raw_url ) > 2048 ) {
		return '';
	}

	$parts = wp_parse_url( $raw_url );
	$site  = wp_parse_url( home_url( '/' ) );
	if ( ! is_array( $parts ) || ! is_array( $site ) || empty( $parts['scheme'] ) || empty( $parts['host'] ) || empty( $site['scheme'] ) || empty( $site['host'] ) ) {
		return '';
	}

	$scheme      = strtolower( (string) $parts['scheme'] );
	$site_scheme = strtolower( (string) $site['scheme'] );
	$host        = strtolower( (string) $parts['host'] );
	$site_host   = strtolower( (string) $site['host'] );
	if ( ! in_array( $scheme, array( 'http', 'https' ), true ) || $scheme !== $site_scheme || $host !== $site_host || isset( $parts['user'] ) || isset( $parts['pass'] ) ) {
		return '';
	}

	$default_port = 'https' === $scheme ? 443 : 80;
	$page_port    = isset( $parts['port'] ) ? (int) $parts['port'] : $default_port;
	$site_port    = isset( $site['port'] ) ? (int) $site['port'] : $default_port;
	if ( $page_port !== $site_port ) {
		return '';
	}

	// Keep only a same-origin path. Query strings can contain order keys,
	// password-reset tokens or other secrets and are unnecessary in the admin link.
	$path = isset( $parts['path'] ) && '' !== $parts['path'] ? (string) $parts['path'] : '/';
	$url  = $scheme . '://' . $host;
	if ( $page_port !== $default_port ) {
		$url .= ':' . $page_port;
	}
	return esc_url_raw( $url . $path );
}

function jluxe_ticket_contact_is_valid( string $contact ): bool {
	if ( function_exists( 'is_email' ) && is_email( $contact ) ) {
		return true;
	}

	$phone = preg_replace( '/[\\s().-]+/u', '', jluxe_ascii_digits( $contact ) );
	return is_string( $phone ) && (bool) preg_match( '/^\\+?[0-9]{7,24}$/D', $phone );
}

function jluxe_register_ai_ticket_rest_route(): void {
	register_rest_route(
		'jluxe/v1',
		'/assistant/ticket',
		array(
			'methods'             => 'POST',
			'callback'            => 'jluxe_handle_ai_ticket_submit',
			'permission_callback' => '__return_true',
			'args'                => array(
				'name'     => array(
					'required'          => true,
					'type'              => 'string',
					'maxLength'         => 80,
					'validate_callback' => 'rest_validate_request_arg',
					'sanitize_callback' => 'sanitize_text_field',
				),
				'contact'  => array(
					'required'          => true,
					'type'              => 'string',
					'maxLength'         => 254,
					'validate_callback' => 'rest_validate_request_arg',
					'sanitize_callback' => 'sanitize_text_field',
				),
				'message'  => array(
					'required'          => true,
					'type'              => 'string',
					'maxLength'         => 2000,
					'validate_callback' => 'rest_validate_request_arg',
					'sanitize_callback' => 'sanitize_textarea_field',
				),
				'chat_context' => array( 'required' => false, 'type' => 'array' ),
			'page_url' => array(
					'required'          => false,
					'type'              => 'string',
					'maxLength'         => 2048,
					'validate_callback' => 'rest_validate_request_arg',
					'sanitize_callback' => 'esc_url_raw',
				),
			),
		)
	);
}
add_action( 'rest_api_init', 'jluxe_register_ai_ticket_rest_route' );
function jluxe_register_mobile_ticket_routes(): void {
	register_rest_route(
		'jluxe/v1',
		'/tickets',
		array(
			'methods'             => WP_REST_Server::READABLE,
			'callback'            => 'jluxe_mobile_get_tickets',
			'permission_callback' => 'jluxe_mobile_app_can_manage',
			'args'                => array(
				'status'   => array( 'required' => false, 'type' => 'string', 'enum' => array( 'new', 'in_progress', 'resolved' ) ),
				'since_id' => array( 'required' => false, 'type' => 'integer', 'minimum' => 0 ),
				'per_page' => array( 'required' => false, 'type' => 'integer', 'minimum' => 1, 'maximum' => 50, 'default' => 40 ),
			),
		)
	);
	register_rest_route(
		'jluxe/v1',
		'/tickets/(?P<id>\d+)',
		array(
			'methods'             => WP_REST_Server::CREATABLE,
			'callback'            => 'jluxe_mobile_update_ticket',
			'permission_callback' => 'jluxe_mobile_app_can_manage',
		),
	);
}
add_action( 'rest_api_init', 'jluxe_register_mobile_ticket_routes' );

/** Format saved chat context as readable plain text for the mobile DTO. */
function jluxe_mobile_ticket_context_text( $context ): string {
	if ( is_string( $context ) ) return $context;
	if ( ! is_array( $context ) ) return '';
	$lines = array();
	foreach ( $context as $entry ) {
		if ( ! is_array( $entry ) ) continue;
		$role = 'assistant' === ( $entry['role'] ?? '' ) ? 'دستیار' : 'مشتری';
		$text = is_scalar( $entry['content'] ?? null ) ? trim( (string) $entry['content'] ) : '';
		if ( '' !== $text ) $lines[] = $role . ': ' . $text;
	}
	return implode( "\n", $lines );
}

function jluxe_mobile_format_ticket( int $id ): array {
	$context = get_post_meta( $id, '_jluxe_ticket_context', true );
	return array(
		'id'                => $id,
		'name'              => (string) get_post_meta( $id, '_jluxe_ticket_name', true ),
		'contact'           => (string) get_post_meta( $id, '_jluxe_ticket_contact', true ),
		'message'           => (string) get_post_meta( $id, '_jluxe_ticket_message', true ),
		'page_url'          => (string) get_post_meta( $id, '_jluxe_ticket_page_url', true ),
		'context'           => jluxe_mobile_ticket_context_text( $context ),
		'status'            => (string) ( get_post_meta( $id, '_jluxe_ticket_status', true ) ?: 'new' ),
		'admin_reply'       => (string) get_post_meta( $id, '_jluxe_ticket_reply', true ),
		'replied_at'        => (string) get_post_meta( $id, '_jluxe_ticket_replied_at', true ),
		'created_at'        => (string) get_the_date( 'Y-m-d H:i', $id ),
		'created_timestamp' => (int) get_post_timestamp( $id ),
	);
}

function jluxe_mobile_get_tickets( WP_REST_Request $request ): array {
	$status = sanitize_key( (string) $request->get_param( 'status' ) );
	if ( ! in_array( $status, array( 'new', 'in_progress', 'resolved' ), true ) ) $status = '';
	$since_id = absint( $request->get_param( 'since_id' ) );
	$per_page = max( 1, min( 50, absint( $request->get_param( 'per_page' ) ?: 40 ) ) );
	$unread_query = new WP_Query( array(
		'post_type' => 'jluxe_ai_ticket', 'post_status' => 'publish', 'posts_per_page' => 1,
		'fields' => 'ids', 'no_found_rows' => false,
		'meta_query' => array(
			'relation' => 'OR',
			array( 'key' => '_jluxe_ticket_status', 'value' => 'new', 'compare' => '=' ),
			array( 'key' => '_jluxe_ticket_read', 'value' => '0', 'compare' => '=' ),
			array( 'key' => '_jluxe_ticket_status', 'compare' => 'NOT EXISTS' ),
		),
	) );
	$unread_count = (int) $unread_query->found_posts;
	$meta_query = array();
	if ( '' !== $status ) {
		$meta_query = 'new' === $status
			? array( 'relation' => 'OR', array( 'key' => '_jluxe_ticket_status', 'value' => 'new', 'compare' => '=' ), array( 'key' => '_jluxe_ticket_status', 'compare' => 'NOT EXISTS' ) )
			: array( array( 'key' => '_jluxe_ticket_status', 'value' => $status, 'compare' => '=' ) );
	}
	// Hard cap even on legacy sites with large ticket archives.
	$limit = min( 200, max( $per_page, 50 ) );
	$ids = get_posts( array(
		'post_type' => 'jluxe_ai_ticket', 'post_status' => 'publish', 'posts_per_page' => $limit,
		'numberposts' => $limit, 'orderby' => 'ID', 'order' => 'DESC', 'fields' => 'ids', 'meta_query' => $meta_query,
	) );
	$matching = array();
	foreach ( (array) $ids as $raw_id ) {
		$id = (int) $raw_id;
		if ( $id > $since_id ) $matching[] = $id;
		if ( count( $matching ) >= $per_page ) break;
	}
	return array( 'ok' => true, 'unread_count' => $unread_count, 'tickets' => array_map( 'jluxe_mobile_format_ticket', $matching ) );
}

function jluxe_mobile_update_ticket( WP_REST_Request $request ) {
	$id = absint( $request->get_param( 'id' ) );
	if ( ! $id || 'jluxe_ai_ticket' !== get_post_type( $id ) ) return new WP_Error( 'jluxe_ticket_not_found', 'تیکت پیدا نشد.', array( 'status' => 404 ) );
	$params = $request->get_json_params();
	if ( ! is_array( $params ) ) $params = $request->get_params();
	$status = isset( $params['status'] ) ? sanitize_key( (string) $params['status'] ) : (string) ( get_post_meta( $id, '_jluxe_ticket_status', true ) ?: 'new' );
	if ( ! in_array( $status, array( 'new', 'in_progress', 'resolved' ), true ) ) return new WP_Error( 'jluxe_ticket_invalid_status', 'وضعیت تیکت معتبر نیست.', array( 'status' => 400 ) );
	$raw_reply = $params['admin_reply'] ?? '';
	if ( ! is_scalar( $raw_reply ) ) return new WP_Error( 'jluxe_ticket_invalid_reply', 'متن پاسخ معتبر نیست.', array( 'status' => 400 ) );
	$reply = trim( sanitize_textarea_field( (string) $raw_reply ) );
	if ( jluxe_strlen( $reply ) > 3000 ) return new WP_Error( 'jluxe_ticket_reply_too_long', 'پاسخ بیش از حد طولانی است.', array( 'status' => 400 ) );
	update_post_meta( $id, '_jluxe_ticket_status', $status );
	update_post_meta( $id, '_jluxe_ticket_reply', $reply );
	update_post_meta( $id, '_jluxe_ticket_replied_at', '' !== $reply ? current_time( 'mysql' ) : '' );
	update_post_meta( $id, '_jluxe_ticket_read', 1 );
	$notified = false;
	if ( true === ( $params['notify_customer'] ?? false ) && '' !== $reply ) {
		$contact = trim( (string) get_post_meta( $id, '_jluxe_ticket_contact', true ) );
		if ( is_email( $contact ) ) {
			$notified = true === wp_mail( $contact, 'پاسخ پشتیبانی — ' . get_post_meta( $id, '_jluxe_ticket_tracking', true ), $reply );
		} else {
			$phone = preg_replace( '/[^0-9]/', '', jluxe_ascii_digits( $contact ) );
			if ( is_string( $phone ) && preg_match( '/^[0-9]{7,24}$/D', $phone ) ) {
				$sent = apply_filters( 'jluxe_ai_ticket_dispatch_sms', null, $phone, $reply, $id );
				if ( null === $sent && function_exists( 'jluxe_send_free_text_sms' ) ) $sent = jluxe_send_free_text_sms( $phone, $reply );
				$notified = true === $sent;
			}
		}
	}
	return array( 'ok' => true, 'customer_notified' => $notified, 'ticket' => jluxe_mobile_format_ticket( $id ), 'message' => 'تیکت با موفقیت به‌روزرسانی شد.' );
}

function jluxe_ticket_save_reply( int $ticket_id, string $reply ): void {
	update_post_meta( $ticket_id, '_jluxe_ticket_reply', $reply );
	update_post_meta( $ticket_id, '_jluxe_ticket_replied_at', '' !== $reply ? current_time( 'mysql' ) : '' );
	update_post_meta( $ticket_id, '_jluxe_ticket_read', 1 );
	$contact = trim( (string) get_post_meta( $ticket_id, '_jluxe_ticket_contact', true ) );
	if ( is_email( $contact ) ) {
		wp_mail( $contact, 'پاسخ پشتیبانی — ' . get_post_meta( $ticket_id, '_jluxe_ticket_tracking', true ), $reply );
		return;
	}
	$phone = preg_replace( '/[^0-9]/', '', jluxe_ascii_digits( $contact ) );
	if ( ! is_string( $phone ) || ! preg_match( '/^[0-9]{7,24}$/D', $phone ) ) return;
	$sent = apply_filters( 'jluxe_ai_ticket_dispatch_sms', null, $phone, $reply, $ticket_id );
	if ( null === $sent && (bool) apply_filters( 'jluxe_ai_ticket_sms_enabled', (bool) get_option( 'jluxe_ai_ticket_sms_enabled', false ), $ticket_id ) && function_exists( 'jluxe_send_free_text_sms' ) ) {
		$sent = jluxe_send_free_text_sms( $phone, $reply );
	}
}

function jluxe_handle_ai_ticket_submit( WP_REST_Request $request ) {
	$settings = jluxe_get_theme_settings()['ai_assistant'];
	if ( empty( $settings['widgets']['support_ticket'] ) ) {
		return new WP_Error( 'jluxe_ticket_disabled', 'این قابلیت فعال نیست.', array( 'status' => 503 ) );
	}

	// The shared DB-mutex limiter is atomic across concurrent PHP workers.
	// Keep the public endpoint limited to five tickets per IP in ten minutes.
	if ( ! jluxe_security_rate_limit( 'ai_ticket_ip', jluxe_theme_get_client_ip(), 5, 10 * MINUTE_IN_SECONDS ) ) {
		return new WP_Error( 'jluxe_ticket_rate_limited', 'تعداد درخواست‌ها زیاده — کمی صبر کن.', array( 'status' => 429 ) );
	}

	$name_raw    = $request->get_param( 'name' );
	$contact_raw = $request->get_param( 'contact' );
	$message_raw = $request->get_param( 'message' );
	$name        = is_scalar( $name_raw ) ? trim( sanitize_text_field( (string) $name_raw ) ) : '';
	$contact     = is_scalar( $contact_raw ) ? trim( sanitize_text_field( (string) $contact_raw ) ) : '';
	$message     = is_scalar( $message_raw ) ? trim( sanitize_textarea_field( (string) $message_raw ) ) : '';

	if ( '' === $name || '' === $contact || '' === $message ) {
		return new WP_Error( 'jluxe_ticket_missing_fields', 'نام، راه ارتباطی و پیام الزامی هستن.', array( 'status' => 400 ) );
	}
	if ( jluxe_strlen( $name ) > 80 || jluxe_strlen( $contact ) > 254 || jluxe_strlen( $message ) > 2000 ) {
		return new WP_Error( 'jluxe_ticket_too_long', 'یکی از فیلدها بیش از حد طولانی است.', array( 'status' => 400 ) );
	}
	if ( ! jluxe_ticket_contact_is_valid( $contact ) ) {
		return new WP_Error( 'jluxe_ticket_invalid_contact', 'ایمیل یا شماره تماس معتبر وارد کنید.', array( 'status' => 400 ) );
	}

	$page_url_raw = $request->get_param( 'page_url' );
	$page_url     = is_string( $page_url_raw ) ? jluxe_ticket_page_url( $page_url_raw ) : '';
	$user_id  = get_current_user_id();

	$post_id = wp_insert_post(
		array(
			'post_type'   => 'jluxe_ai_ticket',
			'post_status' => 'publish',
			'post_title'  => $name . ' — ' . wp_trim_words( $message, 6, '…' ),
			'post_author' => $user_id ?: 0,
		),
		true
	);

	if ( is_wp_error( $post_id ) ) {
		return new WP_Error( 'jluxe_ticket_failed', 'ثبت پیام ناموفق بود. لطفاً دوباره تلاش کن.', array( 'status' => 500 ) );
	}

	update_post_meta( $post_id, '_jluxe_ticket_name', $name );
	update_post_meta( $post_id, '_jluxe_ticket_contact', $contact );
	update_post_meta( $post_id, '_jluxe_ticket_message', $message );
	update_post_meta( $post_id, '_jluxe_ticket_page_url', $page_url );
	update_post_meta( $post_id, '_jluxe_ticket_user_id', $user_id );
	update_post_meta( $post_id, '_jluxe_ticket_status', 'new' );
	$context_raw = $request->get_param( 'chat_context' );
	$context = array();
	if ( is_array( $context_raw ) ) foreach ( array_slice( $context_raw, -10 ) as $line ) {
		if ( ! is_array( $line ) || ! in_array( $line['role'] ?? '', array( 'user', 'assistant' ), true ) || ! is_scalar( $line['content'] ?? null ) ) continue;
		$context[] = array( 'role' => $line['role'], 'content' => jluxe_substr( sanitize_textarea_field( (string) $line['content'] ), 0, 600 ) );
	}
	update_post_meta( $post_id, '_jluxe_ticket_context', $context );
	update_post_meta( $post_id, '_jluxe_ticket_reply', '' );
	update_post_meta( $post_id, '_jluxe_ticket_read', 0 );
	$tracking = 'ZT-' . strtoupper( substr( hash( 'sha256', wp_generate_uuid4() . $post_id ), 0, 10 ) );
	update_post_meta( $post_id, '_jluxe_ticket_tracking', $tracking );
	$admin_email = (string) get_option( 'admin_email' );
	if ( is_email( $admin_email ) ) wp_mail( $admin_email, 'تیکت جدید پشتیبانی ' . $tracking, $name . "\n" . $contact . "\n" . $message . "\n" . $page_url );
	do_action( 'jluxe_ai_ticket_created', (int) $post_id, $tracking, $contact );
	do_action( 'jluxe_mobile_app_push_notification', 'support_ticket', array( 'ticket_id' => (int) $post_id, 'ticket_number' => $tracking, 'title' => 'تیکت پشتیبانی جدید', 'customer_name' => $name, 'message' => $message ) );
	return array( 'success' => true, 'ticket_number' => $tracking );
}

/**
 * صفحه‌ی پیشخوان — جدولِ ساده (نه UI پیش‌فرضِ نوعِ‌پست)، دقیقاً هم‌راستا با
 * نمونه‌ای که کاربر از پوسته‌ی قبلی فرستاد: هر ردیف نام/راهِ‌ارتباطی/پیام/
 * صفحه‌ی مرتبط/وضعیت + یک فرمِ کوچیکِ تغییرِ وضعیت.
 */
function jluxe_render_ai_tickets_page(): void {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( 'دسترسی غیرمجاز.' );
	}

	$tickets = get_posts(
		array(
			'post_type'      => 'jluxe_ai_ticket',
			'post_status'    => 'publish',
			'posts_per_page' => 100,
			'orderby'        => 'date',
			'order'          => 'DESC',
		)
	);

	$status_labels = array(
		'new'         => 'جدید',
		'in_progress' => 'در حال پیگیری',
		'resolved'    => 'حل‌شده',
	);
	$status_colors = array(
		'new'         => array( '#fee2e2', '#991b1b' ),
		'in_progress' => array( '#fef9c3', '#854d0e' ),
		'resolved'    => array( '#dcfce7', '#166534' ),
	);
	?>
	<div class="wrap jluxe-settings" dir="rtl">
		<h1><span class="dashicons dashicons-format-chat"></span> گزارش‌های دستیار</h1>
		<p class="description">پیام‌هایی که کاربران از طریقِ دستیارِ هوش مصنوعی برایِ پشتیبانیِ انسانی ثبت کرده‌اند.</p>
	<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" style="margin:12px 0 18px;">
		<input type="hidden" name="action" value="jluxe_save_ticket_sms_setting" />
		<?php wp_nonce_field( 'jluxe_ticket_sms_setting', 'jluxe_ticket_sms_nonce' ); ?>
		<label><input type="checkbox" name="enabled" value="1" <?php checked( get_option( 'jluxe_ai_ticket_sms_enabled', false ) ); ?> /> فعال‌سازی پیامک اختیاری برای پاسخ تیکت‌ها (در صورت اتصال درگاه SMS)</label>
		<button class="button button-secondary" type="submit">ذخیره تنظیم پیامک</button>
	</form>
	<?php


		if ( empty( $tickets ) ) : ?>
			<p style="margin-top:16px;">هنوز هیچ پیامی ثبت نشده است.</p>
		<?php else : ?>
			<table class="widefat striped" style="margin-top:14px;">
				<thead>
					<tr>
						<th style="width:60px;">#</th>
						<th>تاریخ</th>
						<th>فرستنده</th>
						<th>راه ارتباطی</th>
						<th>پیام</th>
						<th>وضعیت</th>
						<th>عملیات</th>
					</tr>
				</thead>
				<tbody>
					<?php foreach ( $tickets as $ticket ) : ?>
						<?php
						$name      = get_post_meta( $ticket->ID, '_jluxe_ticket_name', true );
						$contact   = get_post_meta( $ticket->ID, '_jluxe_ticket_contact', true );
						$message   = get_post_meta( $ticket->ID, '_jluxe_ticket_message', true );
						$tracking  = (string) get_post_meta( $ticket->ID, '_jluxe_ticket_tracking', true );
						$admin_reply = (string) get_post_meta( $ticket->ID, '_jluxe_ticket_reply', true );
						$replied_at = (string) get_post_meta( $ticket->ID, '_jluxe_ticket_replied_at', true );
						$context = jluxe_mobile_ticket_context_text( get_post_meta( $ticket->ID, '_jluxe_ticket_context', true ) );
						$page_url  = get_post_meta( $ticket->ID, '_jluxe_ticket_page_url', true );
						$user_id   = (int) get_post_meta( $ticket->ID, '_jluxe_ticket_user_id', true );
						$status    = get_post_meta( $ticket->ID, '_jluxe_ticket_status', true ) ?: 'new';
						$status    = isset( $status_labels[ $status ] ) ? $status : 'new';
						list( $bg, $fg ) = $status_colors[ $status ];
						?>
						<tr>
							<td><?php echo (int) $ticket->ID; ?></td>
							<td><?php echo esc_html( get_the_date( 'Y/m/d H:i', $ticket ) ); ?></td>
							<td>
								<?php echo esc_html( $name ); ?>
								<?php if ( '' !== $tracking ) : ?><br><small>کد پیگیری: <code><?php echo esc_html( $tracking ); ?></code></small><?php endif; ?>
								<?php if ( $user_id ) : ?>
									<br><small>کاربر #<?php echo (int) $user_id; ?></small>
								<?php endif; ?>
							</td>
							<td dir="ltr" style="text-align:right;"><?php echo esc_html( $contact ); ?></td>
							<td style="max-width:320px;">
								<?php echo esc_html( $message ); ?>
								<?php if ( $page_url ) : ?>
									<br><a href="<?php echo esc_url( $page_url ); ?>" target="_blank" rel="noopener"><small>صفحه مرتبط</small></a>
								<?php endif; ?>
								<?php if ( '' !== $admin_reply ) : ?><div style="margin-top:8px;padding:8px;background:#f0f6fc;border-radius:6px"><strong>پاسخ مدیر<?php if ( '' !== $replied_at ) : ?> · <?php echo esc_html( $replied_at ); ?><?php endif; ?>:</strong><br><?php echo nl2br( esc_html( $admin_reply ) ); ?></div><?php endif; ?>
								<?php if ( '' !== $context ) : ?><details style="margin-top:8px"><summary>گفتگوی مشتری با دستیار</summary><pre style="white-space:pre-wrap"><?php echo esc_html( $context ); ?></pre></details><?php endif; ?>
							</td>
							<td>
								<span style="padding:2px 10px;border-radius:999px;font-size:12px;background:<?php echo esc_attr( $bg ); ?>;color:<?php echo esc_attr( $fg ); ?>;">
									<?php echo esc_html( $status_labels[ $status ] ); ?>
								</span>
							</td>
							<td>
								<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" style="display:flex;gap:6px;align-items:center;">
									<?php wp_nonce_field( 'jluxe_ticket_status_' . $ticket->ID, 'jluxe_ticket_nonce' ); ?>
									<input type="hidden" name="action" value="jluxe_update_ticket_status" />
									<input type="hidden" name="ticket_id" value="<?php echo (int) $ticket->ID; ?>" />
									<select name="new_status">
										<?php foreach ( $status_labels as $key => $label ) : ?>
											<option value="<?php echo esc_attr( $key ); ?>" <?php selected( $status, $key ); ?>><?php echo esc_html( $label ); ?></option>
										<?php endforeach; ?>
									</select>
									<textarea name="ticket_reply" placeholder="پاسخ مشتری (اختیاری)" rows=2 style="min-width:180px"></textarea><button type="submit" class="button button-small">ثبت</button>
								</form>
							</td>
						</tr>
					<?php endforeach; ?>
				</tbody>
			</table>
		<?php endif; ?>
	</div>
	<?php
}

function jluxe_save_ticket_sms_setting(): void {
	if ( ! current_user_can( 'manage_options' ) || ! isset( $_POST['jluxe_ticket_sms_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( (string) $_POST['jluxe_ticket_sms_nonce'] ) ), 'jluxe_ticket_sms_setting' ) ) wp_die( 'درخواست نامعتبر است.' );
	update_option( 'jluxe_ai_ticket_sms_enabled', ! empty( $_POST['enabled'] ), false );
	wp_safe_redirect( admin_url( 'admin.php?page=jluxe-ai-tickets' ) ); exit;
}
add_action( 'admin_post_jluxe_save_ticket_sms_setting', 'jluxe_save_ticket_sms_setting' );

function jluxe_handle_ai_ticket_status_update(): void {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( 'دسترسی غیرمجاز.' );
	}
	$ticket_id = isset( $_POST['ticket_id'] ) ? absint( $_POST['ticket_id'] ) : 0;
	if ( ! $ticket_id || ! isset( $_POST['jluxe_ticket_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['jluxe_ticket_nonce'] ) ), 'jluxe_ticket_status_' . $ticket_id ) ) {
		wp_die( 'درخواست نامعتبر است.' );
	}

	$new_status    = isset( $_POST['new_status'] ) ? sanitize_key( wp_unslash( $_POST['new_status'] ) ) : 'new';
	$valid_statuses = array( 'new', 'in_progress', 'resolved' );
	if ( ! in_array( $new_status, $valid_statuses, true ) ) {
		$new_status = 'new';
	}

	if ( 'jluxe_ai_ticket' === get_post_type( $ticket_id ) ) {
		update_post_meta( $ticket_id, '_jluxe_ticket_status', $new_status );
		$reply = isset( $_POST['ticket_reply'] ) ? trim( sanitize_textarea_field( wp_unslash( (string) $_POST['ticket_reply'] ) ) ) : '';
		if ( '' !== $reply ) jluxe_ticket_save_reply( $ticket_id, $reply );
	}

	wp_safe_redirect( admin_url( 'admin.php?page=jluxe-ai-tickets' ) );
	exit;
}
add_action( 'admin_post_jluxe_update_ticket_status', 'jluxe_handle_ai_ticket_status_update' );

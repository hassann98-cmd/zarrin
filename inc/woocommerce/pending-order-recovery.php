<?php
/** Secure recovery actions and private-context UI for unpaid customer orders. */
defined( 'ABSPATH' ) || exit;

function jluxe_pending_recovery_enabled(): bool {
	return (bool) jluxe_get_setting( 'cart_checkout.pending_recovery_enabled', true );
}

function jluxe_pending_recovery_hold_minutes(): int {
	$woocommerce_minutes = (int) get_option( 'woocommerce_hold_stock_minutes', 0 );
	if ( $woocommerce_minutes > 0 ) {
		return $woocommerce_minutes;
	}
	return max( 10, min( 1440, (int) jluxe_get_setting( 'cart_checkout.pending_recovery_minutes', 60 ) ) );
}

/**
 * Return only the current customer's still-payable orders. WooCommerce CRUD
 * keeps this query compatible with both HPOS and the legacy post store.
 *
 * @return array<int, array{order:WC_Order,expires_timestamp:int,remaining_seconds:int}>
 */
function jluxe_get_guest_session_orders( int $limit = 3 ): array {
	if ( ! function_exists( 'WC' ) || ! WC() || ! WC()->session ) return array();
	$records = WC()->session->get( 'jluxe_guest_pending_orders', array() );
	if ( ! is_array( $records ) ) return array();
	$found = array();
	foreach ( array_reverse( $records, true ) as $id => $record ) {
		$order = wc_get_order( absint( $id ) );
		$key = is_array( $record ) ? (string) ( $record['key'] ?? '' ) : '';
		if ( ! $order instanceof WC_Order || (int) $order->get_customer_id() !== 0 || '' === $key || ! hash_equals( (string) $order->get_order_key(), $key ) || ! $order->needs_payment() || ! $order->has_status( array( 'pending', 'failed' ) ) ) continue;
		$expires = jluxe_pending_order_expiry( $order );
		if ( $expires <= time() ) continue;
		$found[] = array( 'order' => $order, 'expires_timestamp' => $expires, 'remaining_seconds' => $expires - time() );
		if ( count( $found ) >= max( 1, $limit ) ) break;
	}
	return $found;
}

function jluxe_pending_order_guest_key( int $order_id ): string {
	if ( ! function_exists( 'WC' ) || ! WC() || ! WC()->session ) return '';
	$records = WC()->session->get( 'jluxe_guest_pending_orders', array() );
	return is_array( $records ) && isset( $records[$order_id]['key'] ) ? (string) $records[$order_id]['key'] : '';
}

function jluxe_pending_order_is_authorized( WC_Order $order ): bool {
	if ( get_current_user_id() > 0 ) return (int) $order->get_customer_id() === get_current_user_id();
	$key = jluxe_pending_order_guest_key( (int) $order->get_id() );
	return 0 === (int) $order->get_customer_id() && '' !== $key && hash_equals( (string) $order->get_order_key(), $key ) && $order->has_status( array( 'pending', 'failed' ) );
}

function jluxe_get_customer_unpaid_orders( int $user_id = 0, int $limit = 3 ): array {
	$current_user_id = get_current_user_id();
	$user_id = $user_id > 0 ? $user_id : $current_user_id;
	if ( $current_user_id < 1 ) return jluxe_get_guest_session_orders( $limit );
	if ( $user_id !== $current_user_id || ! function_exists( 'wc_get_orders' ) ) {
		return array();
	}
	$limit = max( 1, min( 20, $limit ) );
	$orders = wc_get_orders(
		array(
			'customer_id' => $user_id,
			'status'      => array( 'wc-pending', 'wc-failed' ),
			'limit'       => max( 12, $limit * 4 ),
			'orderby'     => 'date',
			'order'       => 'DESC',
			'return'      => 'objects',
		)
	);
	if ( ! is_array( $orders ) ) {
		return array();
	}
	$now = time();
	$hold_seconds = jluxe_pending_recovery_hold_minutes() * MINUTE_IN_SECONDS;
	$unpaid = array();
	foreach ( $orders as $order ) {
		if ( ! $order instanceof WC_Order || (int) $order->get_customer_id() !== $user_id || ! $order->needs_payment() ) {
			continue;
		}
		if ( ! $order->has_status( array( 'pending', 'failed' ) ) ) {
			continue;
		}
		$created = $order->get_date_created();
		if ( ! $created || ! method_exists( $created, 'getTimestamp' ) ) {
			continue;
		}
		$expires = (int) $created->getTimestamp() + $hold_seconds;
		$remaining = max( 0, $expires - $now );
		// Never offer a stale pending/failed payment link once its reservation window ended.
		if ( $remaining < 1 ) {
			continue;
		}
		$unpaid[] = array( 'order' => $order, 'expires_timestamp' => $expires, 'remaining_seconds' => $remaining );
		if ( count( $unpaid ) >= $limit ) {
			break;
		}
	}
	return $unpaid;
}

function jluxe_pending_order_expiry( $order ): int {
	if ( ! $order instanceof WC_Order ) {
		return 0;
	}
	$created = $order->get_date_created();
	return $created && method_exists( $created, 'getTimestamp' ) ? (int) $created->getTimestamp() + jluxe_pending_recovery_hold_minutes() * MINUTE_IN_SECONDS : 0;
}

function jluxe_pending_order_is_expired( $order ): bool {
	$expires = jluxe_pending_order_expiry( $order );
	return $expires > 0 && $expires <= time();
}

function jluxe_pending_order_action_nonce( int $order_id ): string {
	return wp_create_nonce( 'jluxe_unpaid_order_' . $order_id );
}

function jluxe_pending_order_form( $order, string $action, string $label, string $class, array $attributes = array() ): void {
	if ( ! $order instanceof WC_Order || ! jluxe_pending_order_is_authorized( $order ) ) {
		return;
	}
	$order_id = (int) $order->get_id();
	$guest_key = 0 === get_current_user_id() ? jluxe_pending_order_guest_key( $order_id ) : '';
	$attr = '';
	foreach ( $attributes as $key => $value ) {
		$attr .= ' ' . esc_attr( $key ) . '="' . esc_attr( (string) $value ) . '"';
	}
	echo '<form class="jluxe-pending-action-form" method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"' . $attr . '>';
	echo '<input type="hidden" name="action" value="' . esc_attr( $action ) . '"><input type="hidden" name="order_id" value="' . esc_attr( (string) $order_id ) . '">';
	if ( '' !== $guest_key ) echo '<input type="hidden" name="order_key" value="' . esc_attr( $guest_key ) . '">';
	$nonce_action = '' !== $guest_key ? 'jluxe_unpaid_order_' . $order_id . '_' . $guest_key : 'jluxe_unpaid_order_' . $order_id;
	echo '<input type="hidden" name="_wpnonce" value="' . esc_attr( wp_create_nonce( $nonce_action ) ) . '">';
	$is_checkout_context = function_exists( 'is_checkout' ) && is_checkout() && ( ! function_exists( 'is_wc_endpoint_url' ) || ! is_wc_endpoint_url( 'order-pay' ) );
	if ( 0 === get_current_user_id() && 'jluxe_cancel_unpaid_order' === $action ) {
		$return_to = $is_checkout_context ? wc_get_checkout_url() : wc_get_cart_url();
	} else {
		$return_to = 'jluxe_cancel_and_restore_cart' === $action ? wc_get_cart_url() : ( $is_checkout_context ? wc_get_checkout_url() : ( function_exists( 'is_cart' ) && is_cart() ? wc_get_cart_url() : wc_get_account_endpoint_url( 'orders' ) ) );
	}
	echo '<input type="hidden" name="return_to" value="' . esc_url( $return_to ) . '">';
	echo '<button type="submit" class="' . esc_attr( $class ) . '">' . esc_html( $label ) . '</button></form>';
}

function jluxe_pending_order_card_timer( $order ): void {
	$expires = jluxe_pending_order_expiry( $order );
	if ( ! $expires ) {
		return;
	}
	$remaining = max( 0, $expires - time() );
	$minutes = intdiv( $remaining, 60 );
	$seconds = $remaining % 60;
	$urgent = $remaining <= 15 * MINUTE_IN_SECONDS;
	echo '<span class="jluxe-pending-timer' . ( $urgent ? ' is-urgent' : '' ) . '" data-jluxe-countdown data-expires="' . esc_attr( (string) $expires ) . '" role="timer" aria-live="off">مهلت پرداخت: <bdi dir="ltr" data-jluxe-countdown-value>' . esc_html( jluxe_fa_digits( sprintf( '%02d:%02d', $minutes, $seconds ) ) ) . '</bdi></span>';
}

/**
 * Shared order action controls. Any generated form is an admin-post fallback;
 * the private-context vanilla script enhances it to an AJAX interaction.
 */
function jluxe_render_pending_order_actions( $order, bool $inside_card = true ): void {
	if ( ! $order instanceof WC_Order || ! $order->has_status( array( 'pending', 'failed' ) ) || ! jluxe_pending_order_is_authorized( $order ) ) {
		return;
	}
	$wrap = $inside_card ? 'jluxe-pending-order-actions flex flex-col gap-2 px-4 pb-4 sm:flex-row' : 'jluxe-pending-order-actions flex flex-col gap-2 sm:flex-row';
	echo '<div class="' . esc_attr( $wrap ) . '">';
	$remaining = jluxe_pending_order_expiry( $order ) - time();
	if ( $remaining > 0 ) {
		echo '<a class="jluxe-pending-button jluxe-pending-button--primary" data-jluxe-pay-link href="' . esc_url( $order->get_checkout_payment_url() ) . '">پرداخت سفارش</a>';
		jluxe_pending_order_form( $order, 'jluxe_cancel_and_restore_cart', 'لغو و بازگردانی به سبد', 'jluxe-pending-button jluxe-pending-button--secondary', array( 'data-jluxe-action-form' => 'restore' ) );
	} else {
		echo '<span class="jluxe-pending-expired">مهلت پرداخت این سفارش به پایان رسید</span>';
		jluxe_pending_order_form( $order, 'jluxe_cancel_and_restore_cart', 'لغو و بازگردانی به سبد', 'jluxe-pending-button jluxe-pending-button--secondary', array( 'data-jluxe-action-form' => 'restore' ) );
	}
	jluxe_pending_order_form( $order, 'jluxe_cancel_unpaid_order', 'لغو سفارش', 'jluxe-pending-button jluxe-pending-button--danger', array( 'data-jluxe-cancel-form' => '1' ) );
	echo '</div>';
}

/** Explicitly let customers cancel their own unpaid orders. */
function jluxe_pending_order_cancel_statuses( $statuses, $order = null ) {
	$statuses = is_array( $statuses ) ? $statuses : array();
	foreach ( array( 'pending', 'failed' ) as $status ) {
		if ( ! in_array( $status, $statuses, true ) ) {
			$statuses[] = $status;
		}
	}
	return $statuses;
}
add_filter( 'woocommerce_valid_order_statuses_for_cancel', 'jluxe_pending_order_cancel_statuses', 10, 2 );

function jluxe_pending_order_resolve_request( bool $ajax = false ) {
	$user_id = get_current_user_id();
	$order_id = isset( $_REQUEST['order_id'] ) ? absint( wp_unslash( $_REQUEST['order_id'] ) ) : 0;
	$nonce = isset( $_REQUEST['_wpnonce'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['_wpnonce'] ) ) : ( isset( $_REQUEST['nonce'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['nonce'] ) ) : '' );
	if ( $order_id < 1 ) return new WP_Error( 'invalid_request', 'درخواست معتبر نیست یا نشست شما پایان یافته است.', array( 'status' => 403 ) );
	$order = wc_get_order( $order_id );
	if ( ! $order instanceof WC_Order ) return new WP_Error( 'forbidden', 'به این سفارش دسترسی ندارید.', array( 'status' => 403 ) );
	$action = 'jluxe_unpaid_order_' . $order_id;
	if ( $user_id > 0 ) {
		if ( (int) $order->get_customer_id() !== $user_id || ! wp_verify_nonce( $nonce, $action ) ) return new WP_Error( 'forbidden', 'به این سفارش دسترسی ندارید.', array( 'status' => 403 ) );
	} else {
		$request_key = isset( $_REQUEST['order_key'] ) && is_scalar( $_REQUEST['order_key'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['order_key'] ) ) : '';
		$session_key = jluxe_pending_order_guest_key( $order_id );
		if ( '' === $request_key || '' === $session_key || ! hash_equals( (string) $order->get_order_key(), $request_key ) || ! hash_equals( $session_key, $request_key ) || ! wp_verify_nonce( $nonce, $action . '_' . $request_key ) ) return new WP_Error( 'forbidden', 'برای مدیریت سفارش، لینک معتبر این نشست لازم است.', array( 'status' => 403 ) );
	}
	if ( ! $order->has_status( array( 'pending', 'failed' ) ) || (float) $order->get_total() <= 0 ) {
		return new WP_Error( 'invalid_status', 'این سفارش دیگر قابل لغو یا پرداخت نیست.', array( 'status' => 400 ) );
	}
	return $order;
}

function jluxe_cancel_unpaid_order_record( $order ) {
	if ( ! $order instanceof WC_Order ) {
		return new WP_Error( 'invalid_order', 'سفارش پیدا نشد.', array( 'status' => 400 ) );
	}
	$order->update_status( 'cancelled', 'لغو سفارش پرداخت‌نشده توسط مشتری', true );
	if ( function_exists( 'WC' ) && WC() && WC()->session && 0 === (int) $order->get_customer_id() ) {
		$records = WC()->session->get( 'jluxe_guest_pending_orders', array() );
		if ( is_array( $records ) ) { unset( $records[(int) $order->get_id()] ); WC()->session->set( 'jluxe_guest_pending_orders', $records ); }
	}
	if ( function_exists( 'wc_maybe_increase_stock_levels' ) ) {
		wc_maybe_increase_stock_levels( $order->get_id() );
	}
	if ( method_exists( $order, 'update_meta_data' ) ) {
		$order->update_meta_data( '_jluxe_customer_cancelled_unpaid', 'yes' );
		$order->save_meta_data();
	}
	foreach ( $order->get_items( 'line_item' ) as $item ) {
		$product = $item->get_product();
		if ( $product && function_exists( 'jluxe_purge_product_related_caches' ) ) {
			jluxe_purge_product_related_caches( (int) $product->get_id() );
		}
	}
	return true;
}

function jluxe_pending_restore_order_items( $order ): array {
	$unavailable = array();
	$adjusted = array();
	if ( ! function_exists( 'WC' ) || ! WC() ) {
		return array( 'unavailable' => array( 'سبد خرید در دسترس نیست.' ), 'adjusted' => array() );
	}
	if ( method_exists( WC(), 'initialize_session' ) && ! WC()->session ) {
		WC()->initialize_session();
	}
	if ( method_exists( WC(), 'initialize_cart' ) && ! WC()->cart ) {
		WC()->initialize_cart();
	}
	if ( ! WC()->cart ) {
		return array( 'unavailable' => array( 'سبد خرید در دسترس نیست.' ), 'adjusted' => array() );
	}
	foreach ( $order->get_items( 'line_item' ) as $item ) {
		$product = $item->get_product();
		$qty = max( 1, (int) $item->get_quantity() );
		$requested_qty = $qty;
		$name = method_exists( $item, 'get_name' ) ? (string) $item->get_name() : 'محصول';
		if ( ! $product instanceof WC_Product || 'publish' !== $product->get_status() || ! $product->is_purchasable() || ! $product->is_in_stock() ) {
			$unavailable[] = $name;
			continue;
		}
		if ( $product->managing_stock() && null !== $product->get_stock_quantity() ) {
			$qty = min( $qty, max( 0, (int) $product->get_stock_quantity() ) );
		}
		$max = (int) $product->get_max_purchase_quantity();
		if ( $max > 0 ) {
			$qty = min( $qty, $max );
		}
		if ( $qty < 1 ) {
			$unavailable[] = $name;
			continue;
		}
		$product_id = $product->is_type( 'variation' ) ? $product->get_parent_id() : $product->get_id();
		$variation_id = $product->is_type( 'variation' ) ? $product->get_id() : 0;
		$variation = $variation_id && method_exists( $product, 'get_variation_attributes' ) ? $product->get_variation_attributes() : array();
		if ( ! WC()->cart->add_to_cart( $product_id, $qty, $variation_id, $variation ) ) {
			$unavailable[] = $name;
		} elseif ( $qty < $requested_qty ) {
			$adjusted[] = sprintf( '%s (تعداد %s از %s)', $name, jluxe_fa_digits( (string) $qty ), jluxe_fa_digits( (string) $requested_qty ) );
		}
	}
	return array( 'unavailable' => $unavailable, 'adjusted' => $adjusted );
}

function jluxe_pending_order_request_response( bool $success, string $message, int $status = 200, array $data = array() ): void {
	if ( wp_doing_ajax() || ( defined( 'DOING_AJAX' ) && DOING_AJAX ) ) {
		if ( $success ) {
			wp_send_json_success( array_merge( array( 'message' => $message ), $data ), $status );
		}
		wp_send_json_error( array( 'message' => $message ), $status );
	}
	if ( function_exists( 'wc_add_notice' ) ) {
		wc_add_notice( $message, $success ? 'success' : 'error' );
	}
	$destination = ! empty( $_REQUEST['return_to'] ) ? wp_validate_redirect( esc_url_raw( wp_unslash( $_REQUEST['return_to'] ) ), wc_get_account_endpoint_url( 'orders' ) ) : wc_get_account_endpoint_url( 'orders' );
	wp_safe_redirect( $destination );
	exit;
}

function jluxe_pending_prepare_guest_notices(): void {
	if ( ! is_user_logged_in() && function_exists( 'WC' ) && WC() ) {
		if ( ! WC()->session && method_exists( WC(), 'initialize_session' ) ) WC()->initialize_session();
		if ( WC()->session ) {
			if ( method_exists( WC()->session, 'has_session' ) && ! WC()->session->has_session() && method_exists( WC()->session, 'set_customer_session_cookie' ) ) {
				WC()->session->set_customer_session_cookie( true );
			}
			if ( method_exists( WC()->session, '__unset' ) ) WC()->session->__unset( 'jluxe_pending_restore_notices' );
		}
	}
}

function jluxe_cancel_unpaid_order(): void {
	$order = jluxe_pending_order_resolve_request( wp_doing_ajax() );
	if ( is_wp_error( $order ) ) {
		$data = $order->get_error_data();
		jluxe_pending_order_request_response( false, $order->get_error_message(), (int) ( $data['status'] ?? 400 ) );
	}
	jluxe_pending_prepare_guest_notices();
	$result = jluxe_cancel_unpaid_order_record( $order );
	if ( is_wp_error( $result ) ) {
		jluxe_pending_order_request_response( false, $result->get_error_message(), 400 );
	}
	$preserve = ! empty( $_REQUEST['preserve_form'] );
	$return_to = isset( $_REQUEST['return_to'] ) && is_scalar( $_REQUEST['return_to'] ) ? wp_validate_redirect( esc_url_raw( wp_unslash( $_REQUEST['return_to'] ) ), wc_get_account_endpoint_url( 'orders' ) ) : wc_get_account_endpoint_url( 'orders' );
	$redirect = $preserve ? '' : $return_to;
	jluxe_pending_order_request_response( true, 'سفارش پرداخت‌نشده لغو شد و موجودی آن آزاد شد.', 200, array( 'redirect' => $redirect, 'order_id' => (int) $order->get_id() ) );
}
function jluxe_cancel_and_restore_cart(): void {
	$order = jluxe_pending_order_resolve_request( wp_doing_ajax() );
	if ( is_wp_error( $order ) ) {
		$data = $order->get_error_data();
		jluxe_pending_order_request_response( false, $order->get_error_message(), (int) ( $data['status'] ?? 400 ) );
	}
	jluxe_pending_prepare_guest_notices();
	jluxe_cancel_unpaid_order_record( $order );
	$restore_result = jluxe_pending_restore_order_items( $order );
	$unavailable = (array) ( $restore_result['unavailable'] ?? array() );
	$adjusted = (array) ( $restore_result['adjusted'] ?? array() );
	$message = $unavailable ? 'سفارش لغو شد؛ این کالاها به سبد برنگشتند: ' . implode( '، ', array_slice( $unavailable, 0, 6 ) ) : ( $adjusted ? 'سفارش لغو شد؛ تعداد این کالاها کاهش یافت: ' . implode( '، ', array_slice( $adjusted, 0, 6 ) ) : 'سفارش لغو شد و کالاهای موجود به سبد خرید برگشتند.' );
	if ( $unavailable && $adjusted ) {
		$message .= '؛ تعداد برخی کالاهای موجود هم کاهش یافت: ' . implode( '، ', array_slice( $adjusted, 0, 6 ) );
	}
	$adjustment_notices = array();
	foreach ( $unavailable as $name ) $adjustment_notices[] = sprintf( '«%s» به سبد اضافه نشد؛ موجودی یا وضعیت خرید آن تغییر کرده است.', $name );
	foreach ( $adjusted as $name ) $adjustment_notices[] = sprintf( 'تعداد «%s» مطابق موجودی فعلی کاهش یافت.', $name );
	if ( function_exists( 'WC' ) && WC() && WC()->session ) {
		foreach ( $adjustment_notices as $notice ) wc_add_notice( $notice, 'notice' );
	}
	$_REQUEST['return_to'] = wc_get_cart_url();
	jluxe_pending_order_request_response( true, $message, 200, array( 'redirect' => wc_get_cart_url(), 'unavailable' => $unavailable, 'adjusted' => $adjusted, 'notices' => $adjustment_notices ) );
}
foreach ( array( 'admin_post_jluxe_cancel_unpaid_order', 'admin_post_nopriv_jluxe_cancel_unpaid_order', 'wp_ajax_jluxe_cancel_unpaid_order', 'wp_ajax_nopriv_jluxe_cancel_unpaid_order' ) as $hook ) {
	add_action( $hook, 'jluxe_cancel_unpaid_order' );
}
foreach ( array( 'admin_post_jluxe_cancel_and_restore_cart', 'admin_post_nopriv_jluxe_cancel_and_restore_cart', 'wp_ajax_jluxe_cancel_and_restore_cart', 'wp_ajax_nopriv_jluxe_cancel_and_restore_cart' ) as $hook ) {
	add_action( $hook, 'jluxe_cancel_and_restore_cart' );
}

function jluxe_pending_mark_private_pages_uncacheable(): void {
	if ( jluxe_pending_recovery_context_is_private() ) {
		if ( ! defined( 'DONOTCACHEPAGE' ) ) define( 'DONOTCACHEPAGE', true );
		if ( function_exists( 'nocache_headers' ) ) nocache_headers();
	}
}
add_action( 'template_redirect', 'jluxe_pending_mark_private_pages_uncacheable', 1 );

function jluxe_pending_recovery_context_is_private(): bool {
	if ( is_admin() ) {
		return false;
	}
	return ( function_exists( 'is_cart' ) && is_cart() ) || ( function_exists( 'is_checkout' ) && is_checkout() ) || ( function_exists( 'is_account_page' ) && is_account_page() );
}

function jluxe_pending_render_order_banner( $entry, bool $compact = false, bool $wrap_section = true, bool $show_title = true ): void {
	$order = $entry['order'] ?? null;
	if ( ! $order instanceof WC_Order ) {
		return;
	}
	$items = $order->get_items( 'line_item' );
	$limit = $compact ? 3 : 4;
	$container = $wrap_section ? 'section' : 'div';
	$classes = $wrap_section ? 'jluxe-pending-banner' : 'jluxe-pending-banner__content';
	echo '<' . $container . ' class="' . esc_attr( $classes ) . '" data-jluxe-pending-order data-order-id="' . esc_attr( (string) $order->get_id() ) . '">';
	echo '<div class="jluxe-pending-banner__body"><div class="jluxe-pending-banner__main"><div class="jluxe-pending-banner__heading"><span class="jluxe-pending-banner__icon" aria-hidden="true">◷</span>';
	if ( $show_title ) echo '<h2 class="text-small font-bold text-foreground">سفارش در انتظار پرداخت</h2>';
	echo '<span class="jluxe-pending-badge">#' . esc_html( jluxe_fa_digits( $order->get_order_number() ) ) . '</span></div><p class="mt-2 text-caption text-text-secondary">مبلغ سفارش: <strong class="text-foreground">' . wp_kses_post( $order->get_formatted_order_total() ) . '</strong></p>';
	if ( $items ) {
		echo '<div class="jluxe-pending-thumbnails mt-3" aria-label="اقلام سفارش">';
		$count = 0;
		foreach ( $items as $item ) {
			if ( $count >= $limit ) break;
			$product = $item->get_product();
			if ( $product ) {
				echo '<span class="jluxe-pending-thumbnail">' . $product->get_image( 'thumbnail', array( 'alt' => esc_attr( $item->get_name() ) ) ) . '</span>';
				$count++;
			}
		}
		if ( count( $items ) > $limit ) echo '<span class="jluxe-pending-thumbnail jluxe-pending-thumbnail--more">+' . esc_html( jluxe_fa_digits( (string) ( count( $items ) - $limit ) ) ) . '</span>';
		echo '</div>';
	}
	jluxe_pending_order_card_timer( $order );
	echo '</div><div class="jluxe-pending-banner__actions">';
	if ( (int) $entry['expires_timestamp'] > time() ) echo '<a class="jluxe-pending-button jluxe-pending-button--primary" data-jluxe-pay-link href="' . esc_url( $order->get_checkout_payment_url() ) . '">ادامه و پرداخت سفارش</a>';
	jluxe_pending_order_form( $order, 'jluxe_cancel_and_restore_cart', 'لغو و انتقال به سبد', 'jluxe-pending-button jluxe-pending-button--secondary', array( 'data-jluxe-action-form' => 'restore' ) );
	jluxe_pending_order_form( $order, 'jluxe_cancel_unpaid_order', 'لغو سفارش', 'jluxe-pending-button jluxe-pending-button--danger', array( 'data-jluxe-cancel-form' => '1' ) );
	echo '</div></div></' . $container . '>';
}

function jluxe_pending_cart_banner(): void {
	static $rendered = false;
	if ( $rendered || ! jluxe_pending_recovery_enabled() || ! jluxe_pending_recovery_context_is_private() || ! function_exists( 'is_cart' ) || ! is_cart() ) {
		return;
	}
	$orders = jluxe_get_customer_unpaid_orders( get_current_user_id(), 1 );
	if ( $orders ) {
		$rendered = true;
		echo '<div class="mx-auto mb-5 w-full max-w-[1320px] px-3 md:px-4">';
		jluxe_pending_render_order_banner( $orders[0], true );
		echo '</div>';
	}
}
add_action( 'woocommerce_before_cart', 'jluxe_pending_cart_banner', 5 );
add_action( 'woocommerce_cart_is_empty', 'jluxe_pending_cart_banner', 5 );

function jluxe_pending_checkout_warning(): void {
	if ( ! jluxe_pending_recovery_enabled() || ! jluxe_pending_recovery_context_is_private() || ! function_exists( 'is_checkout' ) || ! is_checkout() || ( function_exists( 'is_order_received_page' ) && is_order_received_page() ) || ( function_exists( 'is_wc_endpoint_url' ) && is_wc_endpoint_url( 'order-pay' ) ) ) {
		return;
	}
	$orders = jluxe_get_customer_unpaid_orders( get_current_user_id(), 1 );
	if ( ! $orders || ! $orders[0]['order']->has_status( array( 'pending', 'failed' ) ) ) return;
	$order = $orders[0]['order'];
	echo '<div class="mx-auto mb-5 max-w-[1320px] px-3 md:px-4"><section class="jluxe-pending-banner jluxe-pending-banner--checkout p-4" data-jluxe-preserve-checkout><h2 class="text-small font-bold text-foreground">سفارش پرداخت‌نشدهٔ شما</h2><p class="mt-2 text-caption text-text-secondary">شما یک سفارش پرداخت‌نشده (#' . esc_html( jluxe_fa_digits( $order->get_order_number() ) ) . ') به مبلغ ' . wp_kses_post( $order->get_formatted_order_total() ) . ' دارید. برای جلوگیری از ثبت سفارش تکراری، می‌توانید همین سفارش را پرداخت کنید، لغو کنید یا اقلام موجود را به سبد بازگردانید.</p>';
	$thumb_count = 0;
	echo '<div class="jluxe-pending-thumbnails mt-3" aria-label="اقلام سفارش">';
	foreach ( $order->get_items( 'line_item' ) as $pending_item ) {
		if ( $thumb_count >= 4 ) break;
		$pending_product = $pending_item->get_product();
		if ( $pending_product ) { echo '<span class="jluxe-pending-thumbnail">' . $pending_product->get_image( 'thumbnail', array( 'alt' => esc_attr( $pending_item->get_name() ) ) ) . '</span>'; ++$thumb_count; }
	}
	echo '</div>';
	jluxe_pending_order_card_timer( $order );
	echo '<div class="mt-3 flex flex-col gap-2 sm:flex-row"><a class="jluxe-pending-button jluxe-pending-button--primary" href="' . esc_url( $order->get_checkout_payment_url() ) . '">پرداخت سفارش قبلی</a>';
	jluxe_pending_order_form( $order, 'jluxe_cancel_unpaid_order', 'لغو سفارش و ادامه ثبت جدید', 'jluxe-pending-button jluxe-pending-button--secondary', array( 'data-jluxe-cancel-form' => '1', 'data-preserve-form' => '1' ) );
	jluxe_pending_order_form( $order, 'jluxe_cancel_and_restore_cart', 'لغو و بازگردانی اقلام به سبد', 'jluxe-pending-button jluxe-pending-button--secondary', array( 'data-jluxe-action-form' => 'restore' ) );
	echo '</div></section></div>';
}
add_action( 'woocommerce_before_checkout_form', 'jluxe_pending_checkout_warning', 4 );

function jluxe_pending_dashboard_card(): void {
	if ( ! jluxe_pending_recovery_enabled() || ! is_user_logged_in() ) return;
	$orders = jluxe_get_customer_unpaid_orders( get_current_user_id(), 3 );
	if ( ! $orders ) return;
	echo '<section class="jluxe-pending-banner jluxe-pending-dashboard" data-jluxe-pending-dashboard><h2 class="jluxe-pending-dashboard__title">سفارش در انتظار پرداخت</h2>';
	jluxe_pending_render_order_banner( $orders[0], false, false, false );
	if ( count( $orders ) > 1 ) {
		echo '<details class="mt-3 rounded-xl border border-border bg-surface p-3"><summary class="cursor-pointer text-caption font-bold text-primary">' . esc_html( jluxe_fa_digits( (string) ( count( $orders ) - 1 ) ) ) . ' سفارش پرداخت‌نشدهٔ دیگر</summary><div class="mt-3 flex flex-col gap-2">';
		foreach ( array_slice( $orders, 1 ) as $entry ) {
			echo '<div class="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/60 p-3"><span class="text-caption font-bold text-foreground">سفارش #' . esc_html( jluxe_fa_digits( $entry['order']->get_order_number() ) ) . ' · ' . wp_kses_post( $entry['order']->get_formatted_order_total() ) . '</span><a class="text-caption font-bold text-primary" href="' . esc_url( $entry['order']->get_checkout_payment_url() ) . '">پرداخت</a></div>';
		}
		echo '</div></details>';
	}
	echo '</section>';
}

function jluxe_pending_render_cancel_modal(): void {
	if ( ! jluxe_pending_recovery_enabled() || ! jluxe_pending_recovery_context_is_private() ) return;
	?>
	<div class="jluxe-pending-modal" data-jluxe-cancel-modal data-ajax-url="<?php echo esc_url( admin_url( 'admin-ajax.php' ) ); ?>" data-cart-url="<?php echo esc_url( wc_get_cart_url() ); ?>" hidden>
		<div class="jluxe-pending-modal__backdrop" data-jluxe-modal-close></div>
		<section class="jluxe-pending-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="jluxe-pending-modal-title" tabindex="-1">
			<h2 id="jluxe-pending-modal-title" class="text-h4 font-bold text-foreground">لغو سفارش</h2>
			<p class="mt-2 text-small text-text-secondary">می‌خواهید کالاها را برای ویرایش به سبد خرید برگردانید یا سفارش را کامل لغو کنید؟</p>
			<div class="mt-5 flex flex-col gap-2">
				<button type="button" class="jluxe-pending-button jluxe-pending-button--primary" data-jluxe-modal-choice="restore">لغو سفارش و برگرداندن کالاها به سبد خرید</button>
				<button type="button" class="jluxe-pending-button jluxe-pending-button--danger" data-jluxe-modal-choice="cancel">حذف و لغو کامل سفارش</button>
				<button type="button" class="jluxe-pending-button jluxe-pending-button--secondary" data-jluxe-modal-close>انصراف</button>
			</div>
		</section>
	</div>
	<div class="jluxe-pending-toast" data-jluxe-toast role="status" aria-live="polite" hidden></div>
	<?php
}
// Print before footer scripts so the recovery module can bind immediately; all markup remains user-neutral except on private routes.
add_action( 'wp_footer', 'jluxe_pending_render_cancel_modal', 1 );

function jluxe_pending_thankyou_actions( $order_id ): void {
	if ( ! jluxe_pending_recovery_enabled() ) return;
	$order = wc_get_order( absint( $order_id ) );
	if ( ! $order instanceof WC_Order || ! jluxe_pending_order_is_authorized( $order ) || ! $order->has_status( array( 'pending', 'failed' ) ) ) return;
	echo '<section class="jluxe-pending-thankyou jluxe-pending-banner"><h2 class="text-small font-bold text-foreground">پرداخت سفارش تکمیل نشده است</h2><div class="mt-3">';
	jluxe_pending_order_card_timer( $order );
	jluxe_render_pending_order_actions( $order, false );
	echo '</div></section>';
}
add_action( 'woocommerce_thankyou', 'jluxe_pending_thankyou_actions', 20 );

/** Stop stale order-pay requests server-side as well as disabling the client timer. */
function jluxe_pending_valid_payment_statuses( $statuses, $order = null ) {
	if ( $order instanceof WC_Order && in_array( $order->get_status(), array( 'pending', 'failed' ), true ) && jluxe_pending_order_expiry( $order ) <= time() ) {
		return array_values( array_diff( (array) $statuses, array( 'pending', 'failed', 'wc-pending', 'wc-failed' ) ) );
	}
	return $statuses;
}
add_filter( 'woocommerce_valid_order_statuses_for_payment', 'jluxe_pending_valid_payment_statuses', 10, 2 );

/** Remove session-scoped guest management grants as soon as payment reaches a settled state. */
function jluxe_pending_forget_guest_order_session( $order_id ): void {
	if ( ! function_exists( 'WC' ) || ! WC() || ! WC()->session ) return;
	$records = WC()->session->get( 'jluxe_guest_pending_orders', array() );
	if ( ! is_array( $records ) ) return;
	unset( $records[absint( $order_id )] );
	WC()->session->set( 'jluxe_guest_pending_orders', $records );
}
foreach ( array( 'woocommerce_payment_complete', 'woocommerce_order_status_cancelled', 'woocommerce_order_status_processing', 'woocommerce_order_status_completed' ) as $hook ) {
	add_action( $hook, 'jluxe_pending_forget_guest_order_session', 20, 1 );
}

function jluxe_pending_block_expired_pay_action( $order ): void {
	if ( ! $order instanceof WC_Order || ! in_array( $order->get_status(), array( 'pending', 'failed' ), true ) || jluxe_pending_order_expiry( $order ) > time() ) {
		return;
	}
	if ( function_exists( 'wc_add_notice' ) ) {
		wc_add_notice( 'مهلت پرداخت این سفارش به پایان رسیده است. برای ثبت سفارش تازه، کالاها را دوباره به سبد خرید اضافه کنید.', 'error' );
	}
	$owns_order = is_user_logged_in() && (int) $order->get_customer_id() === (int) get_current_user_id();
	$redirect   = $owns_order
		? $order->get_view_order_url()
		: ( method_exists( $order, 'get_checkout_order_received_url' ) ? $order->get_checkout_order_received_url() : ( function_exists( 'wc_get_cart_url' ) ? wc_get_cart_url() : home_url( '/' ) ) );
	wp_safe_redirect( $redirect );
	exit;
}
add_action( 'woocommerce_before_pay_action', 'jluxe_pending_block_expired_pay_action', 1 );


/**
 * Customer-authenticated, read-only signal for a mobile unpaid-order notice.
 * The response contains no order identifiers and is never cacheable; the
 * public page only ships an empty, user-neutral mount point.
 */
function jluxe_pending_global_notice_ajax(): void {
	if ( function_exists( 'nocache_headers' ) ) {
		nocache_headers();
	}
	if ( ! headers_sent() ) {
		header( 'Cache-Control: no-store, private, max-age=0' );
	}
	$user_id = get_current_user_id();
	if ( ! jluxe_pending_recovery_enabled() ) wp_send_json_success( array( 'has_pending' => false, 'count' => 0, 'latest' => null ) );
	if ( $user_id < 1 && function_exists( 'WC' ) && WC() && ! WC()->session ) {
		if ( method_exists( WC(), 'initialize_session' ) ) {
			WC()->initialize_session();
		} elseif ( function_exists( 'wc_load_cart' ) ) {
			wc_load_cart();
		}
	}
	// Guest notices are sourced only from the current uncached WooCommerce session;
	// the stored order key is verified before any payment URL is returned.
	$orders = $user_id > 0 ? jluxe_get_customer_unpaid_orders( $user_id, 20 ) : jluxe_get_guest_session_orders( 20 );
	$count  = count( $orders );
	$latest = null;
	if ( $orders ) {
		$entry = $orders[0];
		$order = $entry['order'];
		$latest = array(
			'order_id'         => (int) $order->get_id(),
			'url'              => $order->get_checkout_payment_url(),
			'order_url'        => $user_id > 0 ? $order->get_view_order_url() : ( method_exists( $order, 'get_checkout_order_received_url' ) ? $order->get_checkout_order_received_url() : ( function_exists( 'wc_get_cart_url' ) ? wc_get_cart_url() : home_url( '/' ) ) ),
			'expires_timestamp' => (int) $entry['expires_timestamp'],
		);
	}
	wp_send_json_success( array( 'has_pending' => $count > 0, 'count' => $count, 'guest_session' => $user_id < 1, 'latest' => $latest ) );
}
add_action( 'wp_ajax_jluxe_pending_global_notice', 'jluxe_pending_global_notice_ajax' );
add_action( 'wp_ajax_nopriv_jluxe_pending_global_notice', 'jluxe_pending_global_notice_ajax' );

/** Neutral mount point only: never place customer/order state in cacheable HTML. */
function jluxe_pending_global_notice_mount(): void {
	if ( is_admin() || ! jluxe_pending_recovery_enabled() || ! function_exists( 'wc_get_account_endpoint_url' ) ) {
		return;
	}
	?>
	<aside class="jluxe-pending-global-notice" data-jluxe-pending-global-notice data-ajax-url="<?php echo esc_url( admin_url( 'admin-ajax.php' ) ); ?>" hidden role="status" aria-live="polite">
		<span class="jluxe-pending-global-notice__icon" aria-hidden="true">!</span>
		<span class="jluxe-pending-global-notice__copy"><strong data-jluxe-pending-global-title></strong><span data-jluxe-pending-global-detail></span><span class="jluxe-pending-global-notice__timer" data-jluxe-pending-global-timer hidden></span></span>
		<a class="jluxe-pending-global-notice__link" href="<?php echo esc_url( wc_get_account_endpoint_url( 'orders' ) ); ?>">مشاهده سفارش</a>
		<button class="jluxe-pending-global-notice__dismiss" type="button" data-jluxe-pending-global-dismiss aria-label="بستن پیام">×</button>
	</aside>
	<?php
}
add_action( 'wp_footer', 'jluxe_pending_global_notice_mount', 38 );

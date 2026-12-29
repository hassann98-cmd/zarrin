<?php
defined( 'ABSPATH' ) || exit;

/** Cart, checkout, account addresses, validation and checkout assets. */

/** Read configurable cart/checkout copy while preserving an intentionally blank value. */
function jluxe_cart_checkout_copy( string $key, string $fallback = '' ): string {
	$value = jluxe_get_setting( 'cart_checkout.copy.' . $key, null );
	return null === $value || ! is_scalar( $value ) ? $fallback : (string) $value;
}

/** Required controls keep a readable label even if an administrator clears their text field. */
function jluxe_cart_checkout_required_copy( string $key, string $fallback ): string {
	$value = trim( jluxe_cart_checkout_copy( $key, $fallback ) );
	return '' !== $value ? $value : $fallback;
}

/** Boolean presentation switches never touch cart, address, shipping, tax, or payment calculations. */
function jluxe_cart_checkout_option( string $key, bool $fallback = false ): bool {
	return (bool) jluxe_get_setting( 'cart_checkout.' . $key, $fallback );
}

/** Only create a checkout account when a valid email exists; otherwise let email-free buyers place guest orders. */
function jluxe_checkout_force_account_creation( array $data ): array {
	if ( is_user_logged_in() ) {
		return $data;
	}
	$email = isset( $data['billing_email'] ) && is_scalar( $data['billing_email'] )
		? trim( (string) $data['billing_email'] )
		: '';
	$data['createaccount'] = '' !== $email && is_email( $email );
	return $data;
}

/** Find every account match using the same canonical and legacy billing-phone representations as OTP login. */
function jluxe_checkout_phone_accounts( string $phone ): array {
	$candidates = array( $phone, '0' . $phone, '98' . $phone, '+98' . $phone, '0098' . $phone );
	foreach ( array( '۰۱۲۳۴۵۶۷۸۹', '٠١٢٣٤٥٦٧٨٩' ) as $digits ) {
		$map = array_combine( str_split( '0123456789' ), preg_split( '//u', $digits, -1, PREG_SPLIT_NO_EMPTY ) );
		foreach ( array_slice( $candidates, 0, 5 ) as $candidate ) {
			$candidates[] = strtr( $candidate, $map );
		}
	}
	$found = get_users( array( 'meta_query' => array( array( 'key' => 'billing_phone', 'value' => array_values( array_unique( $candidates ) ), 'compare' => 'IN' ) ), 'number' => 3, 'fields' => 'ID' ) );
	$by_id = array();
	foreach ( (array) $found as $id ) {
		if ( jluxe_normalize_phone( (string) get_user_meta( (int) $id, 'billing_phone', true ) ) === $phone ) {
			$by_id[(int) $id] = (int) $id;
		}
	}
	foreach ( (array) get_users( array( 'meta_key' => 'jluxe_phone', 'meta_value' => $phone, 'number' => 3, 'fields' => 'ID' ) ) as $id ) {
		$by_id[(int) $id] = (int) $id;
	}
	return array_values( $by_id );
}

/** Convert a phone-verified guest checkout into an account without ever logging into an existing account. */
function jluxe_auto_convert_guest_on_order( WC_Order $order, array $posted_data = array() ): array {
	$result = array( 'converted' => false, 'existing_account' => false, 'user_id' => 0 );
	if ( is_user_logged_in() || (int) $order->get_customer_id() > 0 || ! function_exists( 'jluxe_normalize_phone' ) || ! function_exists( 'jluxe_security_lock' ) ) {
		return $result;
	}
	$phone = jluxe_normalize_phone( (string) $order->get_billing_phone() );
	if ( '' === $phone ) {
		return $result;
	}
	$lock = jluxe_security_lock( 'guest-order-phone:' . $phone, 30 );
	if ( ! $lock ) {
		// Fail closed during concurrent verification: preserve order-key access,
		// but do not create an account or authenticate anyone without the lock.
		$order->update_meta_data( '_jluxe_phone_account_otp_required', 'yes' );
		$order->save();
		jluxe_pending_order_remember_guest( $order );
		return array( 'converted' => false, 'existing_account' => true, 'user_id' => 0 );
	}
	try {
		$order->set_billing_phone( '0' . $phone );
		$order->save();
		$matches = jluxe_checkout_phone_accounts( $phone );
		if ( count( $matches ) > 1 ) {
			$order->update_meta_data( '_jluxe_phone_account_otp_required', 'yes' );
			$order->save();
			jluxe_pending_order_remember_guest( $order );
			return array( 'converted' => false, 'existing_account' => true, 'user_id' => 0 );
		}
		if ( $matches ) {
			$order->update_meta_data( '_jluxe_phone_account_otp_required', 'yes' );
			$order->save();
			jluxe_pending_order_remember_guest( $order );
			return array( 'converted' => false, 'existing_account' => true, 'user_id' => (int) $matches[0] );
		}
		$phone_display = '0' . $phone;
		$login = 'customer_' . strtolower( wp_generate_password( 20, false, false ) );
		$user_id = wp_insert_user( array(
			'user_login' => $login,
			'user_pass' => wp_generate_password( 40, true, true ),
			'user_email' => '',
			'first_name' => $order->get_billing_first_name(),
			'last_name' => $order->get_billing_last_name(),
			'display_name' => trim( $order->get_formatted_billing_full_name() ) ?: $phone_display,
			'role' => get_role( 'customer' ) ? 'customer' : 'subscriber',
			'meta_input' => array( 'jluxe_phone' => $phone, 'billing_phone' => $phone_display, '_jluxe_checkout_phone_account' => '1' ),
		) );
		if ( is_wp_error( $user_id ) || ! $user_id ) {
			return $result;
		}
		$user_id = (int) $user_id;
		$address_fields = array( 'first_name', 'last_name', 'company', 'address_1', 'address_2', 'city', 'state', 'postcode', 'country', 'email', 'phone' );
		foreach ( array( 'billing', 'shipping' ) as $type ) {
			foreach ( $address_fields as $field ) {
				$getter = 'get_' . $type . '_' . $field;
				$value = method_exists( $order, $getter ) ? $order->{$getter}() : '';
				if ( 'phone' === $field && 'billing' === $type ) $value = $phone_display;
				if ( 'email' === $field && '' === (string) $value ) continue;
				update_user_meta( $user_id, $type . '_' . $field, $value );
			}
		}
		// Preserve extension-added billing/shipping fields as well as WooCommerce's
		// core address props; order data is read through WC CRUD for HPOS safety.
		foreach ( $order->get_meta_data() as $meta ) {
			$meta_data = is_object( $meta ) && method_exists( $meta, 'get_data' ) ? $meta->get_data() : array();
			$meta_key = is_array( $meta_data ) ? (string) ( $meta_data['key'] ?? '' ) : '';
			if ( preg_match( '/^_?(?:billing|shipping)_[a-z0-9_]+$/i', $meta_key ) ) {
				update_user_meta( $user_id, ltrim( $meta_key, '_' ), $meta_data['value'] ?? '' );
			}
		}
		update_user_meta( $user_id, 'jluxe_phone', $phone );
		$order->set_customer_id( $user_id );
		$order->delete_meta_data( '_jluxe_phone_account_otp_required' );
		$order->save();
		// The address book API requires the newly created customer as the current user.
		wp_set_current_user( $user_id );
		wp_set_auth_cookie( $user_id, true, is_ssl() );
		$new_user = get_userdata( $user_id );
		if ( $new_user ) do_action( 'wp_login', $new_user->user_login, $new_user );
		if ( function_exists( 'jluxe_save_customer_address' ) ) {
			$address = array();
			foreach ( array( 'first_name', 'last_name', 'address_1', 'address_2', 'city', 'state', 'postcode', 'country' ) as $field ) {
				$getter = 'get_billing_' . $field;
				$address[$field] = method_exists( $order, $getter ) ? (string) $order->{$getter}() : '';
			}
			$address['phone'] = $phone_display;
			$error = '';
			jluxe_save_customer_address( $address, $error );
		}
		// Account creation does not verify ownership of historical orders. Never claim
		// prior guest orders here; OTP verification alone may attach that history.
		$order->update_meta_data( '_jluxe_welcome_auto_account', 'yes' );
		$order->save();
		return array( 'converted' => true, 'existing_account' => false, 'user_id' => $user_id );
	} finally {
		jluxe_security_unlock( $lock );
	}
}

/** Persist a guest's authorized order/key pair in the WooCommerce session for recovery actions. */
function jluxe_pending_order_remember_guest( WC_Order $order ): void {
	if ( ! function_exists( 'WC' ) || ! WC() ) return;
	if ( ! WC()->session && method_exists( WC(), 'initialize_session' ) ) WC()->initialize_session();
	if ( ! WC()->session ) return;
	$orders = WC()->session->get( 'jluxe_guest_pending_orders', array() );
	$orders = is_array( $orders ) ? $orders : array();
	$orders[(int) $order->get_id()] = array( 'key' => (string) $order->get_order_key(), 'created' => time() );
	WC()->session->set( 'jluxe_guest_pending_orders', array_slice( $orders, -5, null, true ) );
}

function jluxe_checkout_auto_convert_order( $order_id, $posted_data = array(), $order = null ): void {
	if ( $order_id instanceof WC_Order ) {
		$order = $order_id;
		$order_id = $order->get_id();
	}
	$order = $order instanceof WC_Order ? $order : wc_get_order( absint( $order_id ) );
	if ( $order instanceof WC_Order ) jluxe_auto_convert_guest_on_order( $order, is_array( $posted_data ) ? $posted_data : array() );
}
add_action( 'woocommerce_checkout_order_processed', 'jluxe_checkout_auto_convert_order', 5, 3 );
add_action( 'woocommerce_store_api_checkout_order_processed', 'jluxe_checkout_auto_convert_order', 5, 1 );

/** Gift-wrap labels, price, and note permissions always come from sanitized server settings. */
function jluxe_get_gift_wrap_config(): array {
	$settings = jluxe_get_theme_settings()['cart_checkout'] ?? array();
	$label = is_scalar( $settings['gift_wrap_label'] ?? null ) ? (string) $settings['gift_wrap_label'] : 'بسته‌بندی هدیه ویژه';
	$fee = is_numeric( $settings['gift_wrap_fee'] ?? null ) ? (float) $settings['gift_wrap_fee'] : 0.0;
	$description = is_scalar( $settings['gift_wrap_description'] ?? null ) ? (string) $settings['gift_wrap_description'] : '';
	return array(
		'enabled' => ! empty( $settings['gift_wrap_enabled'] ),
		'label' => jluxe_substr( sanitize_text_field( $label ), 0, 80 ),
		'fee' => max( 0, $fee ),
		'description' => jluxe_substr( sanitize_text_field( $description ), 0, 240 ),
		'note_enabled' => ! empty( $settings['gift_wrap_note_enabled'] ),
	);
}

/** Return the session state in a small, sanitized, stable shape. */
function jluxe_get_session_gift_wrap(): array {
	$wc = function_exists( 'WC' ) ? WC() : null;
	if ( ! is_object( $wc ) || ! isset( $wc->session ) || ! is_object( $wc->session ) || ! method_exists( $wc->session, 'get' ) ) { return array( 'enabled' => false, 'note' => '' ); }
	$stored = $wc->session->get( 'jluxe_gift_wrap', array() );
	$stored = is_array( $stored ) ? $stored : array();
	$config = jluxe_get_gift_wrap_config();
	$enabled = $config['enabled'] && ! empty( $stored['enabled'] );
	$note = $enabled && $config['note_enabled'] && is_scalar( $stored['note'] ?? null )
		? jluxe_substr( sanitize_textarea_field( (string) $stored['note'] ), 0, 200 )
		: '';
	return array( 'enabled' => $enabled, 'note' => $note );
}

/** Store only the selected state and note; never accept a fee or label from a request. */
function jluxe_set_session_gift_wrap( bool $enabled, string $note = '' ): array {
	$config = jluxe_get_gift_wrap_config();
	$enabled = $enabled && $config['enabled'];
	$note = $enabled && $config['note_enabled'] ? jluxe_substr( sanitize_textarea_field( $note ), 0, 200 ) : '';
	$state = array( 'enabled' => $enabled, 'note' => $note );
	$wc = function_exists( 'WC' ) ? WC() : null;
	if ( is_object( $wc ) && isset( $wc->session ) && is_object( $wc->session ) && method_exists( $wc->session, 'set' ) ) { $wc->session->set( 'jluxe_gift_wrap', $state ); }
	return $state;
}

/** Read native checkout fields or WooCommerce's serialized update_order_review payload. */
function jluxe_sync_gift_wrap_request( $raw_post_data = null ): ?array {
	$data = wp_unslash( $_POST );
	if ( is_string( $raw_post_data ) && '' !== $raw_post_data ) { parse_str( wp_unslash( $raw_post_data ), $data ); }
	if ( ! is_array( $data ) || ( ! array_key_exists( 'jluxe_gift_wrap_present', $data ) && ! array_key_exists( 'jluxe_gift_wrap_note', $data ) && ! array_key_exists( 'jluxe_gift_wrap', $data ) ) ) { return null; }
	$config = jluxe_get_gift_wrap_config();
	$enabled = $config['enabled'] && isset( $data['jluxe_gift_wrap'] ) && is_scalar( $data['jluxe_gift_wrap'] ) && '1' === (string) $data['jluxe_gift_wrap'];
	$note = isset( $data['jluxe_gift_wrap_note'] ) && is_scalar( $data['jluxe_gift_wrap_note'] ) ? (string) $data['jluxe_gift_wrap_note'] : '';
	return jluxe_set_session_gift_wrap( $enabled, $note );
}

/** Render the same gift option on cart and checkout without adding a nested form. */
function jluxe_render_gift_wrap_box(): void {
	$config = jluxe_get_gift_wrap_config();
	if ( ! $config['enabled'] || ( function_exists( 'WC' ) && WC()->cart && WC()->cart->is_empty() ) ) { return; }
	$state = jluxe_get_session_gift_wrap();
	$price = $config['fee'] > 0 ? wp_kses_post( wc_price( $config['fee'] ) ) : 'رایگان';
	$id = 'jluxe-gift-wrap-enabled';
	?>
	<section class="jluxe-gift-wrap-card" data-jluxe-gift-wrap aria-labelledby="jluxe-gift-wrap-title">
		<input type="hidden" name="jluxe_gift_wrap_present" value="1" />
		<label class="jluxe-gift-wrap-card__choice" for="<?php echo esc_attr( $id ); ?>">
			<input id="<?php echo esc_attr( $id ); ?>" type="checkbox" name="jluxe_gift_wrap" value="1" data-jluxe-gift-enabled <?php checked( $state['enabled'] ); ?> />
			<span class="jluxe-gift-wrap-card__copy"><strong id="jluxe-gift-wrap-title"><?php echo esc_html( $config['label'] ); ?></strong><span><?php echo $price; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- wc_price() is WooCommerce-formatted safe markup. ?></span></span>
		</label>
		<?php if ( '' !== $config['description'] ) : ?><p class="jluxe-gift-wrap-card__description"><?php echo esc_html( $config['description'] ); ?></p><?php endif; ?>
		<?php if ( $config['note_enabled'] ) : ?>
			<div class="jluxe-gift-wrap-card__note" data-jluxe-gift-note-wrap>
				<label for="jluxe-gift-wrap-note">متن کارت یادداشت <span>(اختیاری)</span></label>
				<textarea id="jluxe-gift-wrap-note" name="jluxe_gift_wrap_note" maxlength="200" rows="3" data-jluxe-gift-note aria-describedby="jluxe-gift-wrap-count"><?php echo esc_textarea( $state['note'] ); ?></textarea>
				<span id="jluxe-gift-wrap-count" class="jluxe-gift-wrap-card__count" data-jluxe-gift-count aria-live="polite"><?php echo esc_html( jluxe_fa_digits( jluxe_strlen( $state['note'] ) ) ); ?> / ۲۰۰</span>
			</div>
		<?php endif; ?>
		<p class="screen-reader-text" data-jluxe-gift-status aria-live="polite"></p>
	</section>
	<?php
}

/** Add the configured, non-taxable gift fee; client requests cannot set its amount or label. */
function jluxe_apply_gift_wrap_fee(): void {
	if ( is_admin() && ! defined( 'DOING_AJAX' ) ) { return; }
	$wc = function_exists( 'WC' ) ? WC() : null;
	if ( ! is_object( $wc ) || ! isset( $wc->cart, $wc->session ) || ! is_object( $wc->cart ) || ! is_object( $wc->session ) || ! method_exists( $wc->cart, 'is_empty' ) || $wc->cart->is_empty() ) { return; }
	$config = jluxe_get_gift_wrap_config();
	$state = jluxe_get_session_gift_wrap();
	if ( $config['enabled'] && $state['enabled'] && $config['fee'] > 0 ) { WC()->cart->add_fee( $config['label'], $config['fee'], false ); }
}

function jluxe_clear_gift_wrap_session(): void {
	$wc = function_exists( 'WC' ) ? WC() : null;
	if ( is_object( $wc ) && isset( $wc->session ) && is_object( $wc->session ) && method_exists( $wc->session, '__unset' ) ) { $wc->session->__unset( 'jluxe_gift_wrap' ); }
}

/** Payment adjustments run only while a new checkout is being reviewed/submitted, never on cart or order-pay pages. */
function jluxe_is_new_checkout_payment_adjustment_request(): bool {
	if ( is_admin() && ! wp_doing_ajax() ) {
		return false;
	}
	if ( function_exists( 'is_checkout' ) && is_checkout() ) {
		if ( ( function_exists( 'is_order_received_page' ) && is_order_received_page() ) || ( function_exists( 'is_checkout_pay_page' ) && is_checkout_pay_page() ) ) {
			return false;
		}
		return true;
	}
	if ( ! wp_doing_ajax() || ! isset( $_GET['wc-ajax'] ) || ! is_scalar( $_GET['wc-ajax'] ) ) {
		return false;
	}
	$wc_ajax_action = sanitize_key( wp_unslash( (string) $_GET['wc-ajax'] ) );
	return in_array( $wc_ajax_action, array( 'update_order_review', 'checkout' ), true );
}

/** Add the selected gateway's configured adjustment; the amount and label always come from server settings. */
function jluxe_apply_checkout_payment_adjustment(): void {
	if ( ! jluxe_is_new_checkout_payment_adjustment_request() ) {
		return;
	}
	$wc = function_exists( 'WC' ) ? WC() : null;
	if (
		! is_object( $wc ) || ! isset( $wc->cart, $wc->session ) ||
		! is_object( $wc->cart ) || ! is_object( $wc->session ) ||
		! method_exists( $wc->cart, 'is_empty' ) || $wc->cart->is_empty() ||
		! method_exists( $wc->cart, 'get_cart_contents_total' ) || ! method_exists( $wc->cart, 'add_fee' ) ||
		! method_exists( $wc->session, 'get' )
	) {
		return;
	}

	$gateway_manager = method_exists( $wc, 'payment_gateways' )
		? $wc->payment_gateways()
		: ( isset( $wc->payment_gateways ) ? $wc->payment_gateways : null );
	$gateways = is_array( $gateway_manager )
		? $gateway_manager
		: ( is_object( $gateway_manager ) && method_exists( $gateway_manager, 'get_available_payment_gateways' )
			? $gateway_manager->get_available_payment_gateways()
			: array() );
	$gateways = is_array( $gateways ) ? $gateways : array();
	if ( empty( $gateways ) ) {
		return;
	}
	$gateway_id = '';
	if ( 1 === count( $gateways ) ) {
		$gateway_id = (string) array_key_first( $gateways );
	} else {
		$posted = array();
		if ( isset( $_POST['post_data'] ) && is_scalar( $_POST['post_data'] ) ) {
			parse_str( wp_unslash( (string) $_POST['post_data'] ), $posted );
		}
		$touched = $posted['jluxe_payment_method_touched'] ?? ( $_POST['jluxe_payment_method_touched'] ?? '0' );
		if ( ! is_scalar( $touched ) || '1' !== (string) $touched ) {
			return;
		}
		$submitted = $posted['payment_method'] ?? ( $_POST['payment_method'] ?? '' );
		if ( ! is_scalar( $submitted ) || '' === trim( (string) $submitted ) ) {
			return;
		}
		$gateway_id = (string) $submitted;
	}
	$gateway_id = sanitize_key( $gateway_id );
	if ( ! isset( $gateways[ $gateway_id ] ) ) {
		return;
	}
	$adjustments = jluxe_get_setting( 'cart_checkout.payment_adjustments', array() );
	$config = is_array( $adjustments ) && isset( $adjustments[ $gateway_id ] ) && is_array( $adjustments[ $gateway_id ] )
		? $adjustments[ $gateway_id ]
		: array();
	if ( empty( $config['enabled'] ) ) {
		return;
	}

	$type = in_array( $config['type'] ?? '', array( 'fixed', 'percent' ), true ) ? $config['type'] : 'fixed';
	$direction = in_array( $config['direction'] ?? '', array( 'charge', 'discount' ), true ) ? $config['direction'] : 'charge';
	$amount = is_numeric( $config['amount'] ?? null ) ? (float) $config['amount'] : 0.0;
	if ( ! is_finite( $amount ) || $amount <= 0 ) {
		return;
	}
	$amount = min( $amount, 'percent' === $type ? 100.0 : 999999999.0 );
	$basis = max( 0.0, (float) $wc->cart->get_cart_contents_total() );
	if ( $basis <= 0 ) {
		return;
	}
	$adjustment = 'percent' === $type ? $basis * ( $amount / 100 ) : $amount;
	if ( 'discount' === $direction ) {
		$adjustment = -min( $adjustment, $basis );
	}
	$decimals = function_exists( 'wc_get_price_decimals' ) ? max( 0, min( 6, (int) wc_get_price_decimals() ) ) : 2;
	$adjustment = round( $adjustment, $decimals );
	if ( 0.0 === $adjustment ) {
		return;
	}

	$label = isset( $config['label'] ) && is_scalar( $config['label'] )
		? jluxe_substr( sanitize_text_field( (string) $config['label'] ), 0, 80 )
		: '';
	if ( '' === trim( $label ) ) {
		$label = 'discount' === $direction ? 'تخفیف پرداخت' : 'هزینه خدمات';
	}
	$wc->cart->add_fee( $label, $adjustment, false );
}

/** Persist gift metadata only after a validated checkout; fees and labels remain settings-owned. */
function jluxe_checkout_store_gift_wrap( $order, array $data = array() ): void {
	if ( ! is_object( $order ) || ! method_exists( $order, 'update_meta_data' ) ) { return; }
	jluxe_sync_gift_wrap_request();
	$state = jluxe_get_session_gift_wrap();
	if ( ! $state['enabled'] ) { return; }
	$order->update_meta_data( '_jluxe_gift_wrap', 'yes' );
	if ( '' !== $state['note'] ) { $order->update_meta_data( '_jluxe_gift_wrap_note', $state['note'] ); }
	elseif ( method_exists( $order, 'delete_meta_data' ) ) { $order->delete_meta_data( '_jluxe_gift_wrap_note' ); }
}

function jluxe_render_order_gift_wrap_details( $order ): void {
	if ( ! is_object( $order ) || ! method_exists( $order, 'get_meta' ) || 'yes' !== $order->get_meta( '_jluxe_gift_wrap', true ) ) { return; }
	$note = sanitize_textarea_field( (string) $order->get_meta( '_jluxe_gift_wrap_note', true ) );
	echo '<section class="jluxe-order-gift-wrap"><h2>بسته‌بندی هدیه</h2><p><strong>بسته‌بندی هدیه:</strong> بله</p>';
	if ( '' !== $note ) { echo '<div><strong>متن کارت یادداشت:</strong><p>' . nl2br( esc_html( $note ) ) . '</p></div>'; }
	echo '</section>';
}

function jluxe_email_order_gift_wrap_details( $order, $sent_to_admin = false, $plain_text = false, $email = null ): void {
	if ( ! is_object( $order ) || ! method_exists( $order, 'get_meta' ) || 'yes' !== $order->get_meta( '_jluxe_gift_wrap', true ) ) { return; }
	$note = sanitize_textarea_field( (string) $order->get_meta( '_jluxe_gift_wrap_note', true ) );
	if ( $plain_text ) { echo "\nبسته‌بندی هدیه: بله\n" . ( '' !== $note ? "متن کارت: {$note}\n" : '' ); return; }
	jluxe_render_order_gift_wrap_details( $order );
}

function jluxe_admin_order_gift_wrap_details( $order ): void { jluxe_render_order_gift_wrap_details( $order ); }

function jluxe_checkout_export_gift_wrap( array $personal_data, $order ): array {
	if ( ! is_object( $order ) || ! method_exists( $order, 'get_meta' ) || 'yes' !== $order->get_meta( '_jluxe_gift_wrap', true ) ) { return $personal_data; }
	$personal_data[] = array( 'name' => 'Gift wrapping', 'value' => 'Yes' );
	$note = sanitize_textarea_field( (string) $order->get_meta( '_jluxe_gift_wrap_note', true ) );
	if ( '' !== $note ) { $personal_data[] = array( 'name' => 'Gift card note', 'value' => $note ); }
	return $personal_data;
}

function jluxe_checkout_erase_gift_wrap( $order ): void {
	if ( ! is_object( $order ) || ! method_exists( $order, 'delete_meta_data' ) ) { return; }
	$order->delete_meta_data( '_jluxe_gift_wrap' );
	$order->delete_meta_data( '_jluxe_gift_wrap_note' );
	if ( method_exists( $order, 'save_meta_data' ) ) { $order->save_meta_data(); }
}

/** Validate a single decimal coordinate and normalize it to six places. */
function jluxe_checkout_map_coordinate( $value, float $minimum, float $maximum ): ?string {
	if ( ! is_scalar( $value ) ) {
		return null;
	}
	$value = trim( (string) $value );
	if ( '' === $value || strlen( $value ) > 24 || ! preg_match( '/^-?(?:[0-9]+(?:\\.[0-9]+)?|\\.[0-9]+)$/D', $value ) ) {
		return null;
	}
	$number = (float) $value;
	if ( ! is_finite( $number ) || $number < $minimum || $number > $maximum ) {
		return null;
	}
	$number = round( $number, 6 );
	if ( 0.0 === $number ) {
		$number = 0.0;
	}
	return number_format( $number, 6, '.', '' );
}

/** Show the optional delivery pin to store staff in the order admin. */
function jluxe_admin_order_delivery_map_location( $order ): void {
	if ( ! is_object( $order ) || ! method_exists( $order, 'get_meta' ) ) {
		return;
	}
	$coordinates = $order->get_meta( '_jluxe_delivery_coordinates', true );
	if ( ! is_array( $coordinates ) ) {
		return;
	}
	$latitude = jluxe_checkout_map_coordinate( $coordinates['latitude'] ?? null, -90.0, 90.0 );
	$longitude = jluxe_checkout_map_coordinate( $coordinates['longitude'] ?? null, -180.0, 180.0 );
	if ( null === $latitude || null === $longitude ) {
		return;
	}
	$url = add_query_arg(
		array( 'mlat' => $latitude, 'mlon' => $longitude, 'zoom' => 16 ),
		'https://www.openstreetmap.org/'
	);
	echo '<p class="jluxe-order-map-location"><strong>' . esc_html__( 'موقعیت انتخاب‌شده برای تحویل:', 'jluxe' ) . '</strong> <a href="' . esc_url( $url ) . '" target="_blank" rel="noopener noreferrer">' . esc_html( $latitude . ', ' . $longitude ) . '</a></p>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped values are assembled into fixed HTML.
}

/** Include the optional map pin in WooCommerce's personal-data export. */
function jluxe_checkout_export_delivery_map_location( array $personal_data, $order ): array {
	if ( ! is_object( $order ) || ! method_exists( $order, 'get_meta' ) ) {
		return $personal_data;
	}
	$coordinates = $order->get_meta( '_jluxe_delivery_coordinates', true );
	if ( ! is_array( $coordinates ) ) {
		return $personal_data;
	}
	$latitude = jluxe_checkout_map_coordinate( $coordinates['latitude'] ?? null, -90.0, 90.0 );
	$longitude = jluxe_checkout_map_coordinate( $coordinates['longitude'] ?? null, -180.0, 180.0 );
	if ( null !== $latitude && null !== $longitude ) {
		$personal_data[] = array(
			'name'  => __( 'Delivery map coordinates', 'jluxe' ),
			'value' => $latitude . ', ' . $longitude,
		);
	}
	return $personal_data;
}

/** Remove the optional map pin when an order's personal data is erased. */
function jluxe_checkout_erase_delivery_map_location( $order ): void {
	if ( ! is_object( $order ) || ! method_exists( $order, 'delete_meta_data' ) ) {
		return;
	}
	$order->delete_meta_data( '_jluxe_delivery_coordinates' );
	if ( method_exists( $order, 'save_meta_data' ) ) {
		$order->save_meta_data();
	}
}

/** Read a presentation color only after validating it as a six/three-digit hex value. */
function jluxe_cart_checkout_color( string $key, string $fallback ): string {
	$value = jluxe_get_setting( 'cart_checkout.' . $key, $fallback );
	$color = sanitize_hex_color( is_scalar( $value ) ? (string) $value : $fallback );
	return is_string( $color ) && '' !== $color ? $color : $fallback;
}

/** Configurable explanatory copy and presentation for a carrier; never calculates or changes a rate. */
function jluxe_cart_checkout_shipping_method_settings( string $kind ): array {
	if ( ! in_array( $kind, array( 'post', 'tipax', 'chapar' ), true ) ) {
		return array(
			'enabled' => false,
			'summary' => '',
			'description' => '',
			'note' => '',
			'icon_background_color' => '#2563EB',
			'icon_text_color' => '#FFFFFF',
			'card_background_color' => '#FFFFFF',
			'card_border_color' => '#BFDBFE',
			'selected_card_background_color' => '#EFF6FF',
			'selected_card_border_color' => '#2563EB',
			'note_background_color' => '#DBEAFE',
			'note_text_color' => '#1E3A8A',
			'details_background_color' => '#EFF6FF',
			'details_text_color' => '#1E3A8A',
		);
	}

	$settings = jluxe_get_setting( 'cart_checkout.shipping_methods.' . $kind, array() );
	$all_defaults = jluxe_theme_settings_defaults();
	$defaults = $all_defaults['cart_checkout']['shipping_methods'][ $kind ] ?? array();
	if ( ! is_array( $settings ) ) {
		$settings = array();
	}
	$read_text = static function ( string $key ) use ( $settings, $defaults ): string {
		$value = $settings[ $key ] ?? $defaults[ $key ] ?? '';
		return is_scalar( $value ) ? (string) $value : '';
	};
	$read_color = static function ( string $key ) use ( $settings, $defaults ): string {
		$fallback = isset( $defaults[ $key ] ) && is_scalar( $defaults[ $key ] ) ? (string) $defaults[ $key ] : '#FFFFFF';
		$value = $settings[ $key ] ?? $fallback;
		$color = sanitize_hex_color( is_scalar( $value ) ? (string) $value : $fallback );
		return is_string( $color ) && '' !== $color ? $color : $fallback;
	};

	return array(
		'enabled'                  => ! empty( $settings['enabled'] ),
		'summary'                  => $read_text( 'summary' ),
		'description'              => $read_text( 'description' ),
		'note'                     => $read_text( 'note' ),
		'icon_background_color'    => $read_color( 'icon_background_color' ),
		'icon_text_color'          => $read_color( 'icon_text_color' ),
		'card_background_color'    => $read_color( 'card_background_color' ),
		'card_border_color'        => $read_color( 'card_border_color' ),
		'selected_card_background_color' => $read_color( 'selected_card_background_color' ),
		'selected_card_border_color' => $read_color( 'selected_card_border_color' ),
		'note_background_color'    => $read_color( 'note_background_color' ),
		'note_text_color'          => $read_color( 'note_text_color' ),
		'details_background_color' => $read_color( 'details_background_color' ),
		'details_text_color'       => $read_color( 'details_text_color' ),
	);
}

/** Override only the empty-cart copy when its explicit presentation switch is enabled. */
function jluxe_cart_empty_message( string $message ): string {
	if ( ! jluxe_cart_checkout_option( 'cart_empty_message_enabled', false ) ) {
		return $message;
	}
	return esc_html( jluxe_cart_checkout_copy( 'cart_empty_message', '' ) );
}

/**
 * دکمه‌ی «پرداخت» (ثبت نهاییِ سفارش) + شرایط/nonce — طبقِ درخواستِ صریحِ
 * بعدیِ کاربر («دکمه‌ی پرداخت رو ببر زیرِ بازگشت، سمتِ چپ») این بخش دیگه
 * زیرِ گریدِ درگاه‌ها (woocommerce/checkout/payment.php) نیست؛ در سایدبارِ
 * باریک، بعدِ #order_review و دکمه‌ی «بازگشت»ِ ساخته‌شده‌ی
 * assets/js/woocommerce.js صدا زده می‌شه (form-checkout.php).
 *
 * قبلاً این محتوا بخشی از woocommerce_checkout_payment() بود؛ چون دیگه
 * اون تابع رو صدا نمی‌زنیم (به remove_action بالا مراجعه بشه)، این‌جا
 * مستقل خودمون $order_button_text رو با همون فیلترِ رسمیِ ووکامرس
 * می‌سازیم — منطق/nonce/دکمه دقیقاً همونیه که خودِ ووکامرس تولید می‌کرد،
 * فقط جای رندرش عوض شده.
 */
function jluxe_render_payment_submit(): void {
	if ( ! WC()->cart ) {
		return;
	}
	$order_button_text = jluxe_cart_checkout_required_copy( 'checkout_place_order_button', 'پرداخت مبلغ' );
	if ( in_array( $order_button_text, array( 'پرداخت', 'پرداخت و ثبت سفارش' ), true ) ) {
		$order_button_text = 'پرداخت مبلغ'; // Upgrade shipped defaults while preserving store-authored custom copy.
	}
	$order_button_text = apply_filters( 'woocommerce_order_button_text', $order_button_text );
	$back_button_text = jluxe_cart_checkout_required_copy( 'checkout_back_button', 'بازگشت به مرحله قبل' );
	?>
	<div class="form-row place-order mt-4">
		<input type="hidden" name="jluxe_payment_method_touched" value="0" />
		<noscript>
			<?php
			printf( esc_html__( 'Since your browser does not support JavaScript, or it is disabled, please ensure you click the %1$sUpdate Totals%2$s button before placing your order. You may be charged more than the amount stated above if you fail to do so.', 'woocommerce' ), '<em>', '</em>' );
			?>
			<br/><button type="submit" class="button alt" name="woocommerce_checkout_update_totals" value="<?php esc_attr_e( 'Update totals', 'woocommerce' ); ?>"><?php esc_html_e( 'Update totals', 'woocommerce' ); ?></button>
		</noscript>

		<?php
		ob_start();
		wc_get_template( 'checkout/terms.php' );
		$terms_html = (string) ob_get_clean();
		if ( '' !== trim( wp_strip_all_tags( $terms_html ) ) || false !== stripos( $terms_html, '<input' ) ) :
		?>
			<div class="mt-3"><?php echo $terms_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- rendered WooCommerce terms template. ?></div>
		<?php endif; ?>

		<?php $payment_error = jluxe_cart_checkout_copy( 'checkout_payment_error', 'روش پرداخت را انتخاب کنید.' ); ?>
		<?php if ( '' !== trim( $payment_error ) ) : ?>
			<p data-jluxe-payment-error hidden class="mb-2 text-caption text-error"><?php echo esc_html( $payment_error ); ?></p>
		<?php endif; ?>

		<?php do_action( 'woocommerce_review_order_before_submit' ); ?>

		<div class="jluxe-checkout-place-order-row jluxe-checkout-action-row">
			<div class="jluxe-mobile-order-total" data-jluxe-mobile-order-total>
				<span><?php echo esc_html( jluxe_cart_checkout_required_copy( 'cart_total_label', 'مبلغ قابل پرداخت' ) ); ?></span>
				<span class="jluxe-mobile-order-total-value" data-jluxe-mobile-order-total-value><?php wc_cart_totals_order_total_html(); ?></span>
			</div>
			<button type="button" class="jluxe-checkout-action-button jluxe-checkout-action-button--secondary" data-jluxe-checkout-back data-jluxe-step-back-to="shipping"><?php echo esc_html( $back_button_text ); ?></button>
			<div class="jluxe-checkout-place-order-slot">
				<?php echo apply_filters( 'woocommerce_order_button_html', '<button type="submit" class="jluxe-checkout-action-button jluxe-checkout-action-button--primary" name="woocommerce_checkout_place_order" id="place_order" value="' . esc_attr( $order_button_text ) . '" data-value="' . esc_attr( $order_button_text ) . '">' . esc_html( $order_button_text ) . '</button>' ); // @codingStandardsIgnoreLine ?>
			</div>
		</div>

		<?php do_action( 'woocommerce_review_order_after_submit' ); ?>

		<?php wp_nonce_field( 'woocommerce-process_checkout', 'woocommerce-process-checkout-nonce' ); ?>
	</div>
	<?php
}

/** Render the shipping-rate controls in their own stable checkout column fragment. */
function jluxe_render_checkout_shipping_fragment(): void {
	$cart = function_exists( 'WC' ) ? WC()->cart : null;
	echo '<div id="jluxe-shipping-fragment">';
	if ( is_object( $cart ) && $cart->needs_shipping() && $cart->show_shipping() ) {
		echo '<div id="jluxe-shipping-section" class="jluxe-checkout-shipping">';
		if ( jluxe_cart_checkout_option( 'checkout_shipping_heading_enabled', true ) ) {
			$shipping_heading = jluxe_cart_checkout_copy( 'checkout_shipping_heading', 'روش ارسال' );
			if ( '' !== trim( $shipping_heading ) ) {
				echo '<p class="jluxe-checkout-shipping-heading mb-3 text-small font-medium text-foreground">' . esc_html( $shipping_heading ) . '</p>';
			}
		}
		if ( jluxe_cart_checkout_option( 'checkout_shipping_error_enabled', true ) ) {
			$shipping_error = jluxe_cart_checkout_copy( 'checkout_shipping_error', 'روش ارسال را انتخاب کنید.' );
			if ( '' !== trim( $shipping_error ) ) {
				echo '<p data-jluxe-shipping-error hidden role="alert" class="jluxe-checkout-shipping-error">' . esc_html( $shipping_error ) . '</p>';
			}
		}
		do_action( 'woocommerce_review_order_before_shipping' );
		wc_cart_totals_shipping_html();
		do_action( 'woocommerce_review_order_after_shipping' );
		echo '</div>';
	}
	echo '</div>';
}

/** Keep the shipping fragment and out-of-tree terms/button/nonce current during Woo AJAX refreshes. */
function jluxe_payment_submit_order_review_fragment( array $fragments ): array {
	// WooCommerce invokes this filter specifically while rebuilding checkout review fragments;
	// is_checkout() may be false in a wc-ajax request even though the fragment is valid.
	if ( function_exists( 'WC' ) && WC()->cart ) {
		ob_start();
		jluxe_render_checkout_shipping_fragment();
		$fragments['#jluxe-shipping-fragment'] = (string) ob_get_clean();
		ob_start();
		?>
		<div id="jluxe-payment-submit" data-jluxe-step-actions="payment" hidden><?php jluxe_render_payment_submit(); ?></div>
		<?php
		$fragments['#jluxe-payment-submit'] = (string) ob_get_clean();
		if ( wc_coupons_enabled() ) {
			ob_start();
			jluxe_render_checkout_step_coupon_list();
			$fragments['#jluxe-step-coupons'] = (string) ob_get_clean();
		}
	}
	return $fragments;
}
add_filter( 'woocommerce_update_order_review_fragments', 'jluxe_payment_submit_order_review_fragment', 20 );

/** Render the live coupon-code list shared by the checkout stage and its AJAX fragment. */
function jluxe_render_checkout_step_coupon_list(): void {
	$cart = function_exists( 'WC' ) ? WC()->cart : null;
	echo '<ul id="jluxe-step-coupons" data-jluxe-step-coupons>';
	if ( $cart ) {
		foreach ( $cart->get_applied_coupons() as $code ) {
			echo '<li><span>' . esc_html( wc_format_coupon_code( $code ) ) . '</span><button type="button" data-jluxe-step-remove-coupon="' . esc_attr( $code ) . '" aria-label="حذف کد تخفیف">حذف</button></li>';
		}
	}
	echo '</ul>';
}

/** Presentation-only classification for shipping-rate cards; never changes the WooCommerce rate or its cost. */
function jluxe_shipping_method_presentation( $method ): array {
	$label = '';
	if ( is_object( $method ) ) {
		if ( method_exists( $method, 'get_label' ) ) {
			$label = (string) $method->get_label();
		} elseif ( isset( $method->label ) ) {
			$label = (string) $method->label;
		}
	}

	$identifiers = array( $label );
	if ( is_scalar( $method ) ) {
		$identifiers[] = (string) $method;
	}
	foreach ( array( 'id', 'method_id', 'instance_id' ) as $property ) {
		if ( is_object( $method ) && isset( $method->{$property} ) && is_scalar( $method->{$property} ) ) {
			$identifiers[] = (string) $method->{$property};
		}
	}
	if ( is_object( $method ) && method_exists( $method, 'get_id' ) ) {
		$identifiers[] = (string) $method->get_id();
	}
	$identity = implode( ' ', $identifiers );

	if ( preg_match( '/تیپاکس|tipax/iu', $identity ) ) {
		return array( 'kind' => 'tipax' );
	}
	if ( preg_match( '/چاپار|chapar/iu', $identity ) ) {
		return array( 'kind' => 'chapar' );
	}
	if ( preg_match( '/پست|پیشتاز|post|pishtaz/iu', $identity ) ) {
		return array( 'kind' => 'post' );
	}

	return array( 'kind' => 'other' );
}

/** Render the cart stage without nested forms or checkout POST field names. */
function jluxe_render_checkout_cart_stage(): void {
	$cart = function_exists( 'WC' ) ? WC()->cart : null;
	if ( ! $cart || $cart->is_empty() ) {
		$title = jluxe_cart_checkout_required_copy( 'cart_empty_title', 'سبد خرید شما خالی است' );
		$message = jluxe_cart_checkout_copy( 'cart_empty_message', '' );
		$return_label = jluxe_cart_checkout_required_copy( 'cart_empty_return', 'بازگشت به فروشگاه' );
		$show_message = jluxe_cart_checkout_option( 'cart_empty_message_enabled', false );
		$show_return = jluxe_cart_checkout_option( 'cart_empty_return_enabled', true );
		echo '<div class="jluxe-checkout-cart-empty" data-jluxe-checkout-cart-empty><h2>' . esc_html( $title ) . '</h2>';
		if ( $show_message && '' !== trim( $message ) ) { echo '<p>' . esc_html( $message ) . '</p>'; }
		if ( $show_return ) { echo '<a class="jluxe-checkout-action-button jluxe-checkout-action-button--secondary" href="' . esc_url( jluxe_shop_url() ) . '">' . esc_html( $return_label ) . '</a>'; }
		echo '</div>';
		return;
	}
	?>
	<div class="jluxe-checkout-cart-stage" data-jluxe-checkout-cart-stage>
		<div class="jluxe-checkout-cart-items" data-jluxe-step-cart-items>
			<?php foreach ( $cart->get_cart() as $key => $item ) : ?>
				<?php $product = $item['data'] ?? null; if ( ! $product instanceof WC_Product || ! $product->exists() ) { continue; } $max_qty = $product->is_sold_individually() ? 1 : (int) $product->get_max_purchase_quantity(); ?>
				<article class="jluxe-checkout-cart-item" data-jluxe-step-cart-item data-jluxe-cart-item-key="<?php echo esc_attr( $key ); ?>">
					<a class="jluxe-checkout-cart-item__image" href="<?php echo esc_url( get_permalink( $product->get_id() ) ); ?>"><?php echo wp_kses_post( $product->get_image( 'thumbnail' ) ); ?></a>
					<div class="jluxe-checkout-cart-item__body">
						<a class="jluxe-checkout-cart-item__name" href="<?php echo esc_url( get_permalink( $product->get_id() ) ); ?>"><?php echo esc_html( $product->get_name() ); ?></a>
						<?php echo wc_get_formatted_cart_item_data( $item ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
						<div class="jluxe-checkout-cart-item__prices"><span>هر عدد: <?php echo wp_kses_post( wc_price( wc_get_price_to_display( $product ) ) ); ?></span><strong><?php echo wp_kses_post( $cart->get_product_subtotal( $product, $item['quantity'] ) ); ?></strong></div>
						<div class="jluxe-checkout-cart-item__controls">
							<div class="jluxe-step-qty-group">
								<button type="button" data-jluxe-step-qty="minus" data-jluxe-cart-item-key="<?php echo esc_attr( $key ); ?>" data-jluxe-cart-qty="<?php echo esc_attr( $item['quantity'] ); ?>" aria-label="کاهش تعداد">−</button>
								<span data-jluxe-step-qty-value><?php echo esc_html( jluxe_fa_digits( (string) $item['quantity'] ) ); ?></span>
								<button type="button" data-jluxe-step-qty="plus" data-jluxe-cart-item-key="<?php echo esc_attr( $key ); ?>" data-jluxe-cart-qty="<?php echo esc_attr( $item['quantity'] ); ?>" data-jluxe-cart-max-qty="<?php echo esc_attr( (string) $max_qty ); ?>" <?php disabled( $max_qty > 0 && $item['quantity'] >= $max_qty ); ?> aria-label="افزایش تعداد">+</button>
							</div>
							<button type="button" data-jluxe-cart-remove data-jluxe-cart-item-key="<?php echo esc_attr( $key ); ?>" aria-label="حذف کالا"><?php if ( function_exists( 'jluxe_icon_svg_markup' ) ) { echo jluxe_icon_svg_markup( 'trash', 'size-4' ); } ?><span>حذف</span></button>
						</div>
					</div>
				</article>
			<?php endforeach; ?>
		</div>
		<?php if ( wc_coupons_enabled() && jluxe_cart_checkout_option( 'show_cart_coupon', true ) ) : ?>
			<div class="jluxe-checkout-step-coupon">
				<label for="jluxe-step-coupon"><?php echo esc_html( jluxe_cart_checkout_required_copy( 'cart_coupon_label', 'کد تخفیف' ) ); ?></label>
				<div><input id="jluxe-step-coupon" type="text" placeholder="<?php echo esc_attr( jluxe_cart_checkout_required_copy( 'cart_coupon_placeholder', 'کد تخفیف' ) ); ?>" data-jluxe-step-coupon autocomplete="off" /><button type="button" data-jluxe-step-apply-coupon><?php echo esc_html( jluxe_cart_checkout_required_copy( 'cart_coupon_apply', 'اعمال کد' ) ); ?></button></div>
				<?php jluxe_render_checkout_step_coupon_list(); ?>
			</div>
		<?php endif; ?>
	</div>
	<?php
}

/** Build the same empty-cart view used by the classic cart template for AJAX. */
function jluxe_checkout_cart_empty_html(): string {
	ob_start();
	wc_get_template( 'cart/cart-empty.php' );
	return (string) ob_get_clean();
}

/**
 * نمایش استپر بالای صفحه‌ی سبد/تسویه‌حساب — نشانگر بصریِ مرحله‌ی جاری.
 */

function jluxe_render_checkout_stepper( string $active_id, string $result_status = 'success' ): void {
	if ( ! jluxe_cart_checkout_option( 'show_stepper', true ) ) { return; }
	$steps = array(
		'cart' => jluxe_cart_checkout_required_copy( 'checkout_step_cart', 'سبد خرید' ),
		'address' => jluxe_cart_checkout_required_copy( 'checkout_step_address', 'اطلاعات و آدرس' ),
		'shipping' => jluxe_cart_checkout_required_copy( 'checkout_step_shipping', 'روش ارسال' ),
		'payment' => jluxe_cart_checkout_required_copy( 'checkout_step_payment', 'نحوه پرداخت' ),
	);
	$is_done_page = 'done' === $active_id;
	$active_index = $is_done_page ? 4 : array_search( $active_id, array_keys( $steps ), true );
	if ( false === $active_index ) { $active_index = 0; }
	$result_status = in_array( $result_status, array( 'failed', 'cancelled' ), true ) ? $result_status : 'success';
	?>
	<nav aria-label="مراحل خرید" class="jluxe-checkout-stepper" data-jluxe-checkout-stepper<?php echo 'success' !== $result_status ? ' data-jluxe-checkout-result="' . esc_attr( $result_status ) . '"' : ''; ?>>
		<ol class="jluxe-checkout-stepper__list">
			<?php foreach ( $steps as $id => $label ) : ?>
				<?php $index = array_search( $id, array_keys( $steps ), true ); $done = $index < $active_index || $is_done_page; $error = $is_done_page && 3 === $index && in_array( $result_status, array( 'failed', 'cancelled' ), true ); $current = ! $done && $index === $active_index; $state = $error ? 'error' : ( $done ? 'done' : ( $current ? 'active' : 'pending' ) ); ?>
				<li class="jluxe-checkout-step" data-jluxe-step="<?php echo esc_attr( $id ); ?>" data-jluxe-step-index="<?php echo esc_attr( $index ); ?>" data-jluxe-step-state="<?php echo esc_attr( $state ); ?>"<?php echo $current ? ' aria-current="step"' : ''; ?>>
					<button type="button" class="jluxe-checkout-step__circle" data-jluxe-step-back="<?php echo esc_attr( $id ); ?>" aria-label="رفتن به مرحلهٔ <?php echo esc_attr( $label ); ?>" <?php disabled( ! $done || $is_done_page ); ?> aria-disabled="<?php echo $done && ! $is_done_page ? 'false' : 'true'; ?>">
						<?php if ( $error ) : ?><span aria-hidden="true">!</span><?php elseif ( $done ) : ?><span aria-hidden="true">✓</span><?php else : ?><span><?php echo esc_html( jluxe_fa_digits( (string) ( $index + 1 ) ) ); ?></span><?php endif; ?>
					</button>
					<span data-jluxe-step-label class="jluxe-checkout-step__label"><?php echo esc_html( $label ); ?></span>
				</li>
			<?php endforeach; ?>
		</ol>
	</nav>
	<?php
}

/**
 * Comparison-only normalization for Persian city names. The original label and
 * stored WooCommerce value are never rewritten; this only matches ZWNJ/space,
 * hyphen, Arabic Yeh/Kaf and Tatweel variants.
 */
function jluxe_iran_city_name_key( $city ): string {
	if ( ! is_scalar( $city ) ) {
		return '';
	}
	$city = str_replace( array( 'ي', 'ك', 'ـ' ), array( 'ی', 'ک', '' ), (string) $city );
	$city = preg_replace( '/[\s\p{Z}\x{002D}\x{200C}\x{200D}\x{2060}\x{FEFF}\x{2010}-\x{2015}\x{2212}]+/u', '', $city );
	return is_string( $city ) ? trim( $city ) : '';
}

/** Register the public, cacheable full Iranian province/city map for checkout controls. */
function jluxe_register_location_data_endpoint(): void {
	if ( ! function_exists( 'register_rest_route' ) ) {
		return;
	}
	register_rest_route(
		'jluxe/v1',
		'/location-data',
		array(
			'methods'             => 'GET',
			'callback'            => 'jluxe_location_data_response',
			'permission_callback' => '__return_true',
		)
	);
}
add_action( 'rest_api_init', 'jluxe_register_location_data_endpoint' );

/**
 * Return PWS state-city term IDs for carrier integrations that require numeric values.
 * PWS stores provincial terms as parents and city terms as their children in state_city.
 */
function jluxe_pws_location_city_map(): array {
	if ( ! function_exists( 'taxonomy_exists' ) || ! taxonomy_exists( 'state_city' ) || ! function_exists( 'get_terms' ) ) {
		return array();
	}

	$terms_version = function_exists( 'wp_cache_get_last_changed' ) ? (string) wp_cache_get_last_changed( 'terms' ) : '';
	$cache_key     = 'jluxe_pws_city_map_' . substr( md5( $terms_version ), 0, 12 );
	$cached        = function_exists( 'get_transient' ) ? get_transient( $cache_key ) : false;
	if ( is_array( $cached ) ) {
		return $cached;
	}

	$terms = get_terms(
		array(
			'taxonomy'   => 'state_city',
			'hide_empty' => false,
			'orderby'    => 'name',
			'order'      => 'ASC',
		)
	);
	if ( is_wp_error( $terms ) || ! is_array( $terms ) ) {
		return array();
	}

	$states = array();
	foreach ( $terms as $term ) {
		if ( ! is_object( $term ) || empty( $term->term_id ) || empty( $term->parent ) || empty( $term->name ) ) {
			continue;
		}
		$state_id = (string) absint( $term->parent );
		$city_id  = (string) absint( $term->term_id );
		$label    = sanitize_text_field( (string) $term->name );
		if ( '' === $state_id || '0' === $state_id || '' === $city_id || '0' === $city_id || '' === $label ) {
			continue;
		}
		$states[ $state_id ][] = array(
			'value' => $city_id,
			'label' => $label,
		);
	}

	if ( function_exists( 'set_transient' ) ) {
		set_transient( $cache_key, $states, 12 * HOUR_IN_SECONDS );
	}
	return $states;
}

/** Return the shared map with a short public cache; the URL's file version controls cache busting. */
function jluxe_location_data_response() {
	$path = JLUXE_THEME_DIR . '/inc/data/iran-cities.json';
	if ( ! is_readable( $path ) ) {
		return new WP_Error( 'jluxe_location_data_missing', __( 'Location data is unavailable.', 'jluxe' ), array( 'status' => 404 ) );
	}
	$contents = file_get_contents( $path ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
	$data = is_string( $contents ) ? json_decode( $contents, true ) : null;
	if ( ! is_array( $data ) ) {
		return new WP_Error( 'jluxe_location_data_invalid', __( 'Location data is invalid.', 'jluxe' ), array( 'status' => 500 ) );
	}
	$pws_states = jluxe_pws_location_city_map();
	if ( ! empty( $pws_states ) ) {
		$data = array(
			'format'   => 'pws',
			'states'   => $pws_states,
			'fallback' => $data,
		);
	}
	$response = rest_ensure_response( $data );
	if ( is_object( $response ) && method_exists( $response, 'header' ) ) {
		$response->header( 'Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800' );
		$response->header( 'X-Content-Type-Options', 'nosniff' );
	}
	return $response;
}

/**
 * WooCommerce IR-state city map. The original theme values remain first as a
 * fallback and to preserve legacy labels; the shared, province-name keyed data
 * in inc/data/iran-cities.json is mapped to WooCommerce's canonical state codes.
 */
function jluxe_iran_cities(): array {
	static $cities = null;
	if ( null !== $cities ) {
		return $cities;
	}

	$cities = array(
		'THR' => array( 'تهران', 'ری', 'شمیرانات', 'اسلامشهر', 'پاکدشت', 'ورامین', 'شهریار', 'رباط‌کریم', 'پیشوا', 'فیروزکوه', 'دماوند', 'پردیس', 'ملارد', 'قدس' ),
		'ABZ' => array( 'کرج', 'نظرآباد', 'ساوجبلاغ', 'فردیس', 'اشتهارد', 'طالقان' ),
		'EAZ' => array( 'تبریز', 'مراغه', 'میانه', 'مرند', 'اهر', 'بناب', 'سراب', 'شبستر', 'هریس', 'بستان‌آباد', 'ملکان', 'آذرشهر', 'اسکو' ),
		'WAZ' => array( 'ارومیه', 'خوی', 'مهاباد', 'میاندوآب', 'بوکان', 'سلماس', 'پیرانشهر', 'نقده', 'ماکو', 'اشنویه', 'سردشت' ),
		'ADL' => array( 'اردبیل', 'پارس‌آباد', 'مشگین‌شهر', 'خلخال', 'گرمی', 'نمین', 'نیر', 'بیله‌سوار' ),
		'ESF' => array( 'اصفهان', 'کاشان', 'نجف‌آباد', 'خمینی‌شهر', 'شاهین‌شهر', 'نطنز', 'گلپایگان', 'فریدن', 'زرین‌شهر', 'مبارکه', 'شهرضا', 'آران و بیدگل', 'نائین', 'اردستان', 'سمیرم' ),
		'ILM' => array( 'ایلام', 'دهلران', 'آبدانان', 'ایوان', 'دره‌شهر', 'مهران', 'چرداول' ),
		'BHR' => array( 'بوشهر', 'برازجان', 'گناوه', 'دیر', 'کنگان', 'دیلم', 'تنگستان' ),
		'CHB' => array( 'شهرکرد', 'بروجن', 'فارسان', 'لردگان', 'اردل' ),
		'KHZ' => array( 'اهواز', 'آبادان', 'خرمشهر', 'دزفول', 'اندیمشک', 'بهبهان', 'ماهشهر', 'شوشتر', 'شوش', 'ایذه', 'رامهرمز', 'مسجدسلیمان', 'هویزه', 'باغ‌ملک' ),
		'FRS' => array( 'شیراز', 'مرودشت', 'کازرون', 'جهرم', 'فسا', 'لار', 'داراب', 'آباده', 'اقلید', 'لامرد', 'فیروزآباد', 'استهبان', 'نی‌ریز', 'ممسنی' ),
		'GZN' => array( 'قزوین', 'البرز', 'آبیک', 'بوئین‌زهرا', 'تاکستان' ),
		'GIL' => array( 'رشت', 'بندرانزلی', 'لاهیجان', 'لنگرود', 'آستارا', 'تالش', 'رودسر', 'صومعه‌سرا', 'فومن', 'رودبار', 'آستانه اشرفیه' ),
		'GLS' => array( 'گرگان', 'گنبدکاووس', 'علی‌آباد کتول', 'آق‌قلا', 'کردکوی', 'بندرترکمن', 'مینودشت', 'کلاله' ),
		'LRS' => array( 'خرم‌آباد', 'بروجرد', 'دورود', 'الیگودرز', 'کوهدشت', 'ازنا', 'پلدختر', 'نورآباد' ),
		'MKZ' => array( 'اراک', 'ساوه', 'خمین', 'محلات', 'دلیجان', 'شازند', 'تفرش' ),
		'MZN' => array( 'ساری', 'بابل', 'آمل', 'قائم‌شهر', 'بابلسر', 'نور', 'نوشهر', 'چالوس', 'رامسر', 'تنکابن', 'بهشهر', 'نکا', 'جویبار' ),
		'HRZ' => array( 'بندرعباس', 'میناب', 'بندرلنگه', 'قشم', 'رودان', 'بستک', 'حاجی‌آباد' ),
		'HDN' => array( 'همدان', 'ملایر', 'نهاوند', 'تویسرکان', 'اسدآباد', 'بهار', 'کبودراهنگ', 'رزن' ),
		'YZD' => array( 'یزد', 'میبد', 'اردکان', 'بافق', 'تفت', 'ابرکوه', 'مهریز' ),
		'KRH' => array( 'کرمانشاه', 'اسلام‌آباد غرب', 'سنقر', 'کنگاور', 'پاوه', 'هرسین', 'صحنه', 'سرپل‌ذهاب', 'جوانرود' ),
		'KRN' => array( 'کرمان', 'رفسنجان', 'سیرجان', 'جیرفت', 'بم', 'زرند', 'کهنوج', 'بردسیر', 'شهربابک' ),
		'KRD' => array( 'سنندج', 'سقز', 'بانه', 'مریوان', 'بیجار', 'قروه', 'کامیاران', 'دیواندره' ),
		'KBD' => array( 'یاسوج', 'گچساران', 'دهدشت', 'دوگنبدان' ),
		'SKH' => array( 'بیرجند', 'قائنات', 'نهبندان', 'طبس', 'سربیشه', 'فردوس' ),
		'RKH' => array( 'مشهد', 'نیشابور', 'سبزوار', 'تربت‌حیدریه', 'کاشمر', 'قوچان', 'تربت‌جام', 'چناران', 'گناباد', 'فریمان', 'سرخس', 'تایباد' ),
		'NKH' => array( 'بجنورد', 'شیروان', 'اسفراین', 'جاجرم', 'مانه و سملقان' ),
		'SMN' => array( 'سمنان', 'شاهرود', 'دامغان', 'گرمسار', 'مهدی‌شهر' ),
		'SBN' => array( 'زاهدان', 'زابل', 'چابهار', 'ایرانشهر', 'سراوان', 'خاش', 'کنارک', 'نیک‌شهر' ),
		'ZJN' => array( 'زنجان', 'ابهر', 'خدابنده', 'خرمدره', 'ماه‌نشان' ),
		'QHM' => array( 'قم' ),
	);

	$province_by_state = array(
		'THR' => 'تهران',
		'ABZ' => 'البرز',
		'EAZ' => 'آذربایجان شرقی',
		'WAZ' => 'آذربایجان غربی',
		'ADL' => 'اردبیل',
		'ESF' => 'اصفهان',
		'ILM' => 'ایلام',
		'BHR' => 'بوشهر',
		'CHB' => 'چهارمحال و بختیاری',
		'KHZ' => 'خوزستان',
		'FRS' => 'فارس',
		'GZN' => 'قزوین',
		'GIL' => 'گیلان',
		'GLS' => 'گلستان',
		'LRS' => 'لرستان',
		'MKZ' => 'مرکزی',
		'MZN' => 'مازندران',
		'HRZ' => 'هرمزگان',
		'HDN' => 'همدان',
		'YZD' => 'یزد',
		'KRH' => 'کرمانشاه',
		'KRN' => 'کرمان',
		'KRD' => 'کردستان',
		'KBD' => 'کهگیلویه و بویراحمد',
		'SKH' => 'خراسان جنوبی',
		'RKH' => 'خراسان رضوی',
		'NKH' => 'خراسان شمالی',
		'SMN' => 'سمنان',
		'SBN' => 'سیستان و بلوچستان',
		'ZJN' => 'زنجان',
		'QHM' => 'قم',
	);
	$data_path = dirname( __DIR__ ) . '/data/iran-cities.json';
	if ( ! is_readable( $data_path ) ) {
		return $cities;
	}
	$json       = file_get_contents( $data_path );
	$additional = is_string( $json ) ? json_decode( $json, true ) : null;
	if ( ! is_array( $additional ) ) {
		return $cities;
	}

	foreach ( $cities as $state => $legacy_cities ) {
		$seen   = array();
		$merged = array();
		$province  = $province_by_state[ $state ] ?? '';
		$new_cities = '' !== $province && isset( $additional[ $province ] ) && is_array( $additional[ $province ] )
			? $additional[ $province ]
			: array();
		foreach ( array_merge( $legacy_cities, $new_cities ) as $city ) {
			if ( ! is_string( $city ) ) {
				continue;
			}
			$city = trim( $city );
			$key  = jluxe_iran_city_name_key( $city );
			if ( '' === $key || isset( $seen[ $key ] ) ) {
				continue;
			}
			$seen[ $key ] = true;
			$merged[]     = $city;
		}
		$cities[ $state ] = $merged;
	}

	return $cities;
}

/**
 * Reject only a listed Iranian city paired with a different known province.
 * Unknown/custom/legacy city values remain valid so rural and customer-entered
 * addresses do not get blocked by an incomplete administrative dataset.
 */
function jluxe_validate_checkout_iran_city_province( $data, $errors ): void {
	if ( ! is_array( $data ) || ! is_object( $errors ) || ! method_exists( $errors, 'add' ) ) {
		return;
	}

	static $known_city_states = null;
	if ( null === $known_city_states ) {
		$known_city_states = array();
		foreach ( jluxe_iran_cities() as $state => $state_cities ) {
			foreach ( $state_cities as $city ) {
				$key = jluxe_iran_city_name_key( $city );
				if ( '' !== $key ) {
					$known_city_states[ $key ][ $state ] = true;
				}
			}
		}
	}

	foreach ( array( 'billing', 'shipping' ) as $address_type ) {
		$country_key = $address_type . '_country';
		$state_key   = $address_type . '_state';
		$city_key    = $address_type . '_city';
		$country     = isset( $data[ $country_key ] ) && is_scalar( $data[ $country_key ] )
			? strtoupper( trim( (string) $data[ $country_key ] ) )
			: '';
		if ( 'IR' !== $country ) {
			continue;
		}
		$state = isset( $data[ $state_key ] ) && is_scalar( $data[ $state_key ] )
			? strtoupper( trim( (string) $data[ $state_key ] ) )
			: '';
		$city = isset( $data[ $city_key ] ) && is_scalar( $data[ $city_key ] )
			? sanitize_text_field( (string) $data[ $city_key ] )
			: '';
		$city_name_key = jluxe_iran_city_name_key( $city );
		if ( '' === $state || '' === $city_name_key || ! isset( $known_city_states[ $city_name_key ] ) ) {
			continue;
		}
		if ( isset( $known_city_states[ $city_name_key ][ $state ] ) ) {
			continue;
		}

		$errors->add(
			'jluxe_' . $address_type . '_city_province_mismatch',
			'شهر انتخاب‌شده با استان انتخابی هم‌خوانی ندارد. لطفاً شهر استان را انتخاب کنید.',
			array( 'id' => $city_key )
		);
	}
}

/** Validate an entered Iranian checkout mobile number for guests and signed-in customers alike. */
function jluxe_validate_checkout_mobile_number( $data, $errors ): void {
	if ( ! is_array( $data ) || ! is_object( $errors ) || ! method_exists( $errors, 'add' ) ) {
		return;
	}
	foreach ( array( 'billing', 'shipping' ) as $prefix ) {
		if ( 'shipping' === $prefix && empty( $data['ship_to_different_address'] ) ) {
			continue; // Hidden shipping phone must not make billing checkout fail.
		}
		$phone_key = $prefix . '_phone';
		$country_key = $prefix . '_country';
		$country = isset( $data[ $country_key ] ) && is_scalar( $data[ $country_key ] )
			? strtoupper( trim( (string) $data[ $country_key ] ) )
			: 'IR';
		if ( 'IR' !== $country || ! isset( $data[ $phone_key ] ) || ! is_scalar( $data[ $phone_key ] ) ) {
			continue;
		}
		$raw_phone = (string) $data[ $phone_key ];
		if ( '' === trim( $raw_phone ) ) {
			continue; // Required/optional status remains controlled by WooCommerce checkout field settings.
		}
		if ( '' === jluxe_normalize_checkout_mobile( $raw_phone ) ) {
			$errors->add(
				'jluxe_invalid_' . $prefix . '_mobile',
				'تلفن معتبر نیست',
				array( 'id' => $phone_key )
			);
		}
	}
}

/**
 * نام/نام‌خانوادگی طبقِ مرجعِ تصویریِ جدیدِ کاربر («هر مرحله باید مطابق
 * تصاویر باشه») دوباره دو فیلدِ جدا شدن — نسخه‌ی قبلی این‌جا این دو رو در
 * یک فیلدِ نمایشیِ «نام و نام‌خانوادگی» ادغام کرده بود (طبقِ یک طراحیِ
 * تأییدشده‌ی قبلی‌تر)، ولی مرجعِ تازه‌ی کاربر صراحتاً «نام» و
 * «نام‌خانوادگی» رو دو فیلدِ کنارِ هم نشون می‌ده، پس ادغام/تقسیمِ مصنوعی
 * (jluxe_split_full_name) حذف شد و فیلدهای واقعیِ خودِ ووکامرس مستقیماً
 * استفاده می‌شن.
 */
function jluxe_billing_fields( array $fields ): array {
	if ( ! isset( $fields['billing'] ) ) {
		return $fields;
	}

	$field_labels = array(
		'billing_first_name' => array( 'checkout_first_name_label', 'نام' ),
		'billing_last_name'  => array( 'checkout_last_name_label', 'نام خانوادگی' ),
		'billing_state'      => array( 'checkout_province_label', 'استان' ),
		'billing_city'       => array( 'checkout_city_label', 'شهر' ),
		'billing_phone'      => array( 'checkout_phone_label', 'موبایل' ),
		'billing_email'      => array( 'checkout_email_label', 'آدرس ایمیل' ),
		'billing_postcode'   => array( 'checkout_postcode_label', 'کد پستی' ),
		'billing_address_1'  => array( 'checkout_address_label', 'آدرس' ),
	);
	foreach ( $field_labels as $field_key => $label ) {
		if ( isset( $fields['billing'][ $field_key ] ) ) {
			$fields['billing'][ $field_key ]['label'] = jluxe_cart_checkout_required_copy( $label[0], $label[1] );
		}
	}

	if ( isset( $fields['billing']['billing_first_name'] ) ) {
		$fields['billing']['billing_first_name']['priority'] = 5;
		$fields['billing']['billing_first_name']['required'] = true;
	}
	if ( isset( $fields['billing']['billing_last_name'] ) ) {
		$fields['billing']['billing_last_name']['priority'] = 6;
		$fields['billing']['billing_last_name']['required'] = true;
	}

	// ایمیل از checkout حذف شده (درخواست کاربر) — کد پستی جای آن قرار می‌گیرد.
	unset( $fields['billing']['billing_email'] );

	// The real WooCommerce province and city controls stay flat so address-i18n,
	// WooCommerce Farsi, and PWS can continue to discover and rebuild them.
	if ( isset( $fields['billing']['billing_state'] ) ) {
		$fields['billing']['billing_state']['priority']    = 20;
		$fields['billing']['billing_state']['required']    = true;
		$fields['billing']['billing_state']['autocomplete'] = 'new-password';
	}
	$preserve_posted_checkout_location = false;
	if ( isset( $fields['billing']['billing_city'] ) ) {
		// مقدار POST برای بازنمایی checkout خطادار حفظ می‌شود؛ مقدار شهرِ معتبرِ
		// آدرس انتخاب‌شده نیز هنگام بارگذاری فهرستِ استان حفظ خواهد شد. استانِ پرشده
		// خودکار باید با انتخاب صریح مشتری جایگزین شود. فهرست شهرها سمت کلاینت ساخته می‌شود.
		$current_city = isset( $_POST['billing_city'] ) && is_scalar( $_POST['billing_city'] )
			? sanitize_text_field( wp_unslash( (string) $_POST['billing_city'] ) ) // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Read only to refill the checkout after WooCommerce validation.
			: '';
		$current_state = isset( $_POST['billing_state'] ) && is_scalar( $_POST['billing_state'] )
			? sanitize_text_field( wp_unslash( (string) $_POST['billing_state'] ) ) // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Read only to refill the checkout after WooCommerce validation.
			: '';
		if ( ! $current_state && ! $current_city && is_user_logged_in() ) {
			$customer = function_exists( 'WC' ) && isset( WC()->customer ) && WC()->customer ? WC()->customer : null;
			$current_state = $customer && method_exists( $customer, 'get_billing_state' ) ? (string) $customer->get_billing_state() : '';
			$current_city = $customer && method_exists( $customer, 'get_billing_city' ) ? (string) $customer->get_billing_city() : '';
			if ( ! $current_state ) $current_state = (string) get_user_meta( get_current_user_id(), 'billing_state', true );
			if ( ! $current_city ) $current_city = (string) get_user_meta( get_current_user_id(), 'billing_city', true );
		}
		$fields['billing']['billing_city']['priority']     = 25;
		$fields['billing']['billing_city']['required']     = true;
		$fields['billing']['billing_city']['autocomplete'] = 'new-password';
		$fields['billing']['billing_city']['type']         = 'select';
		$city_classes = isset( $fields['billing']['billing_city']['class'] ) && is_array( $fields['billing']['billing_city']['class'] )
			? $fields['billing']['billing_city']['class']
			: array();
		$fields['billing']['billing_city']['class'] = array_values( array_unique( array_merge( $city_classes, array( 'jluxe-checkout-city-field' ) ) ) );
		$city_attributes = isset( $fields['billing']['billing_city']['custom_attributes'] ) && is_array( $fields['billing']['billing_city']['custom_attributes'] )
			? $fields['billing']['billing_city']['custom_attributes']
			: array();
		$fields['billing']['billing_city']['custom_attributes'] = array_merge( $city_attributes, array( 'data-jluxe-city-field' => '1' ) );
		$preserve_posted_checkout_location = ! empty( $current_state ) && ! empty( $current_city );
		$city_placeholder = jluxe_cart_checkout_required_copy( 'checkout_city_placeholder', 'انتخاب شهر' );
		$city_prompt      = jluxe_cart_checkout_required_copy( 'checkout_city_prompt', 'انتخاب شهر' );
		$fields['billing']['billing_city']['options']      = $preserve_posted_checkout_location
			? array( '' => $city_placeholder, $current_city => $current_city )
			: array( '' => $city_prompt );
	}
	if ( $preserve_posted_checkout_location ) {
		if ( isset( $fields['billing']['billing_state'] ) ) {
			$state_attributes = isset( $fields['billing']['billing_state']['custom_attributes'] ) && is_array( $fields['billing']['billing_state']['custom_attributes'] ) ? $fields['billing']['billing_state']['custom_attributes'] : array();
			$fields['billing']['billing_state']['custom_attributes'] = array_merge( $state_attributes, array( 'data-jluxe-preserve-checkout-location' => '1' ) );
		}
		foreach ( array( 'billing_state', 'billing_city' ) as $location_key ) {
			if ( ! isset( $fields['billing'][ $location_key ] ) ) {
				continue;
			}
			$location_attributes = isset( $fields['billing'][ $location_key ]['custom_attributes'] ) && is_array( $fields['billing'][ $location_key ]['custom_attributes'] )
				? $fields['billing'][ $location_key ]['custom_attributes']
				: array();
			$fields['billing'][ $location_key ]['custom_attributes'] = array_merge(
				$location_attributes,
				array( 'data-jluxe-preserve-checkout-location' => '1' )
			);
		}
	}
	if ( isset( $fields['billing']['billing_postcode'] ) ) {
		// Optional postcode follows the address and never becomes required for a carrier.
		$fields['billing']['billing_postcode']['priority']    = 40;
		$fields['billing']['billing_postcode']['required']    = false;
		$fields['billing']['billing_postcode']['label']       = 'کد پستی';
		$fields['billing']['billing_postcode']['placeholder'] = 'کد پستی ۱۰ رقمی (برای ارسال دقیق‌تر)';
		$fields['billing']['billing_postcode']['class']       = array( 'form-row-wide', 'jluxe-checkout-postcode-row' );
	}

	if ( isset( $fields['billing']['billing_phone'] ) ) {
		// موبایل در تنظیمات پیش‌فرض الزامی است؛ فیلترِ نهاییِ checkout در
		// priority 999 همین وضعیت را طبقِ checkbox مدیر قابل خاموش‌کردن می‌کند.
		$fields['billing']['billing_phone']['label']    = 'شماره موبایل';
		$fields['billing']['billing_phone']['placeholder'] = 'مثلاً 09123456789';
		$fields['billing']['billing_phone']['priority'] = 10;
		$fields['billing']['billing_phone']['autocomplete'] = 'tel';
		$fields['billing']['billing_phone']['required'] = true;
		$phone_attributes = isset( $fields['billing']['billing_phone']['custom_attributes'] ) && is_array( $fields['billing']['billing_phone']['custom_attributes'] )
			? $fields['billing']['billing_phone']['custom_attributes']
			: array();
		$fields['billing']['billing_phone']['custom_attributes'] = array_merge(
			$phone_attributes,
			array(
				'inputmode' => 'tel',
				'dir'       => 'ltr',
				'lang'      => 'fa',
			)
		);
	}

	// تلفن ثابت — فیلد سفارشی، ووکامرس/افزونه‌ی فارسی این رو ندارن. priority
	// بعد از آدرس (50) طبقِ ترتیبِ مرجعِ تصویریِ جدید (... آدرس، بعد تلفنِ
	// ثابت/توضیحات).
	$fields['billing']['billing_landline'] = array(
		'label'        => jluxe_cart_checkout_required_copy( 'checkout_landline_label', 'تلفن ثابت' ),
		'required'     => false,
		'priority'     => 50,
		'type'              => 'tel',
		'autocomplete'      => 'tel',
		'class'            => array( 'form-row-wide', 'jluxe-checkout-optional-field' ),
		'custom_attributes' => array(
			'inputmode' => 'tel',
			'dir'       => 'ltr',
			'lang'      => 'fa',
		),
	);

	// فروشگاه فقط داخل ایران ارسال می‌کنه، پس فیلد کشور از دید مشتری
	// حذف می‌شه (مقدارش همیشه IR باقی می‌مونه، برای منطق ارسال/مالیات
	// واقعی ووکامرس لازمه، فقط دیگه دیده نمی‌شه).
	if ( isset( $fields['billing']['billing_country'] ) ) {
		$fields['billing']['billing_country']['type']    = 'hidden';
		$fields['billing']['billing_country']['default'] = 'IR';
	}

	if ( isset( $fields['billing']['billing_address_1'] ) ) {
		$fields['billing']['billing_address_1']['priority']    = 30;
		$fields['billing']['billing_address_1']['type']        = 'textarea';
		$fields['billing']['billing_address_1']['rows']        = 2;
		$fields['billing']['billing_address_1']['label']       = 'آدرس دقیق تحویل';
		$fields['billing']['billing_address_1']['placeholder'] = 'خیابان، کوچه، پلاک، واحد';
		$fields['billing']['billing_address_1']['class']       = array( 'form-row-wide' );
	}
	// «آدرس» طبق طراحی تأییدشده یک فیلد تکه؛ خط دومِ آدرس (اختیاری) حذف می‌شه.
	if ( isset( $fields['billing']['billing_address_2'] ) ) {
		$fields['billing']['billing_address_2']['type'] = 'hidden';
	}

	// «نام شرکت» طبقِ درخواستِ صریحِ کاربر حذف شد — این یه فروشگاهِ
	// خرده‌فروشیِ B2C است، فیلدِ نام شرکت کاربردی نداره (مثلِ address_2،
	// hidden می‌شه نه واقعاً از آرایه حذف، چون get_value()/سایرِ منطقِ
	// خودِ ووکامرس رو این کلید حساب می‌کنه؛ hidden با مقدارِ پیش‌فرضِ خالی
	// دقیقاً همون اثرِ حذف رو داره، بدونِ ریسکِ notice/undefined-index).
	if ( isset( $fields['billing']['billing_company'] ) ) {
		$fields['billing']['billing_company']['type'] = 'hidden';
	}

	return $fields;
}

/** Limit the account-address presentation changes to WooCommerce's edit-address endpoint. */
function jluxe_is_account_address_endpoint(): bool {
	return function_exists( 'is_account_page' ) && is_account_page()
		&& function_exists( 'is_wc_endpoint_url' ) && is_wc_endpoint_url( 'edit-address' );
}

/** Preserve WooCommerce field classes while making account address rows stack predictably. */
function jluxe_account_address_field_add_class( array $field, string $class ): array {
	$classes = isset( $field['class'] ) && is_array( $field['class'] ) ? $field['class'] : array();
	$classes = array_values( array_filter( $classes, 'is_string' ) );
	if ( ! in_array( $class, $classes, true ) ) {
		$classes[] = $class;
	}
	$field['class'] = $classes;
	return $field;
}

/**
 * Arrange only the account address editor; checkout fields, validation, country values,
 * and WooCommerce's shipping/payment calculations remain on their existing paths.
 */
function jluxe_prepare_account_address_fields( array $fields, string $country, string $prefix ): array {
	if ( ! jluxe_is_account_address_endpoint() || ! in_array( $prefix, array( 'billing_', 'shipping_' ), true ) ) {
		return $fields;
	}

	$country = strtoupper( trim( $country ) );
	$ordered_priorities = array(
		$prefix . 'state'      => 40,
		$prefix . 'city'       => 50,
		$prefix . 'address_1'  => 60,
		$prefix . 'postcode'   => 70,
		$prefix . 'phone'      => 80,
		$prefix . 'email'      => 90,
		$prefix . 'country'    => 100,
		$prefix . 'address_2'  => 110,
	);
	foreach ( $ordered_priorities as $key => $priority ) {
		if ( isset( $fields[ $key ] ) ) {
			$fields[ $key ]['priority'] = $priority;
		}
	}

	foreach ( array( 'state', 'city', 'address_1', 'postcode', 'phone' ) as $suffix ) {
		$key = $prefix . $suffix;
		if ( ! isset( $fields[ $key ] ) ) {
			continue;
		}
		$classes = isset( $fields[ $key ]['class'] ) && is_array( $fields[ $key ]['class'] )
			? $fields[ $key ]['class']
			: array();
		$classes = array_values( array_diff( $classes, array( 'form-row-first', 'form-row-last' ) ) );
		if ( ! in_array( 'form-row-wide', $classes, true ) ) {
			$classes[] = 'form-row-wide';
		}
		$fields[ $key ]['class'] = $classes;
	}

	$country_key = $prefix . 'country';
	if ( 'IR' === $country && isset( $fields[ $country_key ] ) ) {
		$fields[ $country_key ] = jluxe_account_address_field_add_class( $fields[ $country_key ], 'jluxe-account-address-field-hidden' );
	}
	$address_2_key = $prefix . 'address_2';
	if ( isset( $fields[ $address_2_key ] ) ) {
		$fields[ $address_2_key ] = jluxe_account_address_field_add_class( $fields[ $address_2_key ], 'jluxe-account-address-field-hidden' );
	}

	$city_key  = $prefix . 'city';
	$state_key = $prefix . 'state';
	if ( 'IR' !== $country || ! isset( $fields[ $city_key ] ) ) {
		return $fields;
	}

	$cities_by_state = jluxe_iran_cities();
	$state_value     = get_user_meta( get_current_user_id(), $state_key, true );
	if ( array_key_exists( $state_key, $_POST ) && is_scalar( $_POST[ $state_key ] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Read only to refill the account form after WooCommerce validation.
		$state_value = wp_unslash( (string) $_POST[ $state_key ] ); // phpcs:ignore WordPress.Security.NonceVerification.Missing
	}
	$state_value = is_scalar( $state_value ) ? strtoupper( sanitize_text_field( (string) $state_value ) ) : '';

	$current_city = get_user_meta( get_current_user_id(), $city_key, true );
	if ( array_key_exists( $city_key, $_POST ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Read only to refill the account form after WooCommerce validation.
		$posted_city = $_POST[ $city_key ]; // phpcs:ignore WordPress.Security.NonceVerification.Missing
		$current_city = is_scalar( $posted_city ) ? wp_unslash( (string) $posted_city ) : '';
	}
	$current_city = is_scalar( $current_city ) ? sanitize_text_field( (string) $current_city ) : '';

	$state_cities = isset( $cities_by_state[ $state_value ] ) && is_array( $cities_by_state[ $state_value ] )
		? $cities_by_state[ $state_value ]
		: array();
	$placeholder = $state_cities
		? jluxe_cart_checkout_required_copy( 'checkout_city_placeholder', 'انتخاب شهر' )
		: jluxe_cart_checkout_required_copy( 'checkout_city_prompt', 'انتخاب شهر' );
	$options = array( '' => $placeholder );
	foreach ( $state_cities as $city ) {
		if ( is_string( $city ) && '' !== trim( $city ) ) {
			$options[ $city ] = $city;
		}
	}
	if ( '' !== $current_city && ! array_key_exists( $current_city, $options ) ) {
		// Keep a real legacy/custom value visible until the customer chooses a listed city.
		$options[ $current_city ] = $current_city;
	}

	$fields[ $city_key ]['type']    = 'select';
	$fields[ $city_key ]['options'] = $options;
	return $fields;
}

function jluxe_account_billing_fields( array $fields, string $country = '' ): array {
	return jluxe_prepare_account_address_fields( $fields, $country, 'billing_' );
}

function jluxe_account_shipping_fields( array $fields, string $country = '' ): array {
	return jluxe_prepare_account_address_fields( $fields, $country, 'shipping_' );
}

/** Keep a valid stored account country, or submit WooCommerce's valid base/fallback country. */
function jluxe_account_edit_address_country_value( $value, string $key, string $load_address ) {
	if ( ! jluxe_is_account_address_endpoint() || ! in_array( $key, array( 'billing_country', 'shipping_country' ), true ) ) {
		return $value;
	}
	$woocommerce = function_exists( 'WC' ) ? WC() : null;
	if ( ! is_object( $woocommerce ) || ! isset( $woocommerce->countries ) || ! is_object( $woocommerce->countries ) || ! method_exists( $woocommerce->countries, 'get_base_country' ) ) {
		return $value;
	}

	$countries = $woocommerce->countries;
	$allowed   = 'shipping' === $load_address && method_exists( $countries, 'get_shipping_countries' )
		? $countries->get_shipping_countries()
		: ( method_exists( $countries, 'get_allowed_countries' ) ? $countries->get_allowed_countries() : array() );
	$current   = is_scalar( $value ) ? strtoupper( trim( (string) $value ) ) : '';
	if ( '' !== $current && ( ! is_array( $allowed ) || array_key_exists( $current, $allowed ) ) ) {
		return $current;
	}

	$base_country = $countries->get_base_country();
	if ( is_array( $allowed ) && array_key_exists( $base_country, $allowed ) ) {
		return $base_country;
	}
	if ( is_array( $allowed ) && ! empty( $allowed ) ) {
		return (string) array_key_first( $allowed );
	}
	return $current ?: $base_country;
}

/**
 * وضعیتِ اجباری‌بودنِ نام، موبایل و آدرس را در checkout طبقِ تنظیمات مدیر
 * برای billing/shipping اعمال می‌کند؛ استان و شهر همیشه اجباری می‌مانند.
 * کد پستی همیشه اختیاری است؛ اگر مشتری مقداری وارد کند، فقط قالب ده‌رقمی آن
 * پیش از ذخیره بررسی می‌شود تا مقدار ناقص وارد سفارش نشود.
 */
function jluxe_optional_checkout_postcodes( array $fields ): array {
	$postcode_placeholder = 'کد پستی ۱۰ رقمی (برای ارسال دقیق‌تر)';
	$postcode_description  = 'وارد کردن کد پستی ۱۰ رقمی باعث ارسال سریع‌تر و تحویل دقیق‌تر بسته می‌شود؛ اگر الان در دسترس ندارید، می‌توانید این کادر را خالی بگذارید.';
	$field_requirements = array(
		'first_name' => 'require_first_name',
		'last_name'  => 'require_last_name',
		'phone'      => 'require_phone',
		'address_1'  => 'require_address',
	);
	foreach ( array( 'billing', 'shipping' ) as $address_type ) {
		foreach ( $field_requirements as $field_suffix => $setting_key ) {
			$field_key = $address_type . '_' . $field_suffix;
			if ( isset( $fields[ $address_type ][ $field_key ] ) ) {
				$fields[ $address_type ][ $field_key ]['required'] = jluxe_cart_checkout_option( $setting_key, true );
			}
		}
		if ( isset( $fields[ $address_type ][ $address_type . '_state' ] ) ) {
			$fields[ $address_type ][ $address_type . '_state' ]['required'] = true;
		}
		if ( isset( $fields[ $address_type ][ $address_type . '_city' ] ) ) {
			$fields[ $address_type ][ $address_type . '_city' ]['required'] = true;
		}
		$phone_key = $address_type . '_phone';
		if ( isset( $fields[ $address_type ][ $phone_key ] ) ) {
			$fields[ $address_type ][ $phone_key ]['autocomplete'] = 'tel';
			$phone_attributes = isset( $fields[ $address_type ][ $phone_key ]['custom_attributes'] ) && is_array( $fields[ $address_type ][ $phone_key ]['custom_attributes'] )
				? $fields[ $address_type ][ $phone_key ]['custom_attributes']
				: array();
			$fields[ $address_type ][ $phone_key ]['custom_attributes'] = array_merge(
				$phone_attributes,
				array(
					'inputmode' => 'tel',
					'dir'       => 'ltr',
					'lang'      => 'fa',
				)
			);
		}
		$key = $address_type . '_postcode';
		if ( ! isset( $fields[ $address_type ][ $key ] ) ) {
			continue;
		}
		$fields[ $address_type ][ $key ]['autocomplete'] = 'postal-code';
		$fields[ $address_type ][ $key ]['required']    = false;
		$fields[ $address_type ][ $key ]['placeholder'] = $postcode_placeholder;
		$fields[ $address_type ][ $key ]['label']       = 'کد پستی';
		$custom_attributes = isset( $fields[ $address_type ][ $key ]['custom_attributes'] ) && is_array( $fields[ $address_type ][ $key ]['custom_attributes'] )
			? $fields[ $address_type ][ $key ]['custom_attributes']
			: array();
		$fields[ $address_type ][ $key ]['custom_attributes'] = array_merge(
			$custom_attributes,
			array(
				'inputmode' => 'numeric',
				'dir'       => 'ltr',
				'lang'      => 'fa',
				'maxlength' => 20,
			)
		);
		$fields[ $address_type ][ $key ]['description'] = $postcode_description;
		$fields[ $address_type ][ $key ]['desc_tip'] = false;
	}
	if ( ! apply_filters( 'woocommerce_ship_to_different_address_checkbox_enabled', true ) && isset( $fields['shipping'] ) && is_array( $fields['shipping'] ) ) {
		foreach ( $fields['shipping'] as &$shipping_field ) {
			if ( is_array( $shipping_field ) ) {
				$shipping_field['required'] = false;
			}
		}
		unset( $shipping_field );
	}
	return $fields;
}

/** Validate only a postcode the customer chose to enter; blank is always allowed. */
function jluxe_validate_required_checkout_postcode_for_post_shipping( array $data, $errors ): void {
	if ( ! is_object( $errors ) || ! method_exists( $errors, 'add' ) ) {
		return;
	}
	$address_type = ! empty( $data['ship_to_different_address'] ) ? 'shipping' : 'billing';
	$field_key = $address_type . '_postcode';
	$postcode = isset( $data[ $field_key ] ) && is_scalar( $data[ $field_key ] )
		? preg_replace( '/[\s\-‌]+/u', '', jluxe_ascii_digits( (string) $data[ $field_key ] ) )
		: '';
	if ( '1111111111' === $postcode ) {
		$postcode = '';
	}
	if ( '' !== $postcode && ! preg_match( '/^\d{10}$/', $postcode ) ) {
		$errors->add(
			'jluxe_invalid_checkout_postcode',
			'کد پستی باید ۱۰ رقم باشد.',
			array( 'id' => $field_key )
		);
	}
}

/** Normalize raw phone POST values before WooCommerce Persian extensions inspect $_POST. */
function jluxe_normalize_checkout_phone_post_fields(): void {
	$billing_phone = '';
	if ( isset( $_POST['billing_phone'] ) && is_scalar( $_POST['billing_phone'] ) ) {
		$billing_raw = function_exists( 'wp_unslash' ) ? wp_unslash( $_POST['billing_phone'] ) : $_POST['billing_phone'];
		$billing_phone = jluxe_normalize_checkout_mobile( (string) $billing_raw );
		if ( '' !== $billing_phone ) {
			$_POST['billing_phone'] = $billing_phone;
		}
	}

	$shipping_phone = '';
	if ( isset( $_POST['shipping_phone'] ) && is_scalar( $_POST['shipping_phone'] ) ) {
		$shipping_raw = function_exists( 'wp_unslash' ) ? wp_unslash( $_POST['shipping_phone'] ) : $_POST['shipping_phone'];
		$shipping_phone = jluxe_normalize_checkout_mobile( (string) $shipping_raw );
	}
	if ( '' !== $shipping_phone ) {
		$_POST['shipping_phone'] = $shipping_phone;
	}

	if ( empty( $_POST['ship_to_different_address'] ) ) {
		if ( '' !== $billing_phone && '' === $shipping_phone ) {
			$_POST['shipping_phone'] = $billing_phone;
		} elseif ( '' === $shipping_phone && isset( $_POST['shipping_phone'] ) ) {
			$_POST['shipping_phone'] = '';
		}
	}
}

/** Split the single visible checkout name into WooCommerce's stable first/last fields. */
function jluxe_split_checkout_full_name( string $full_name ): array {
	$full_name = trim( preg_replace( '/\s+/u', ' ', sanitize_text_field( $full_name ) ) );
	if ( '' === $full_name ) {
		return array( '', '' );
	}
	$parts = preg_split( '/\s/u', $full_name, 2 );
	return array( (string) ( $parts[0] ?? '' ), trim( (string) ( $parts[1] ?? '' ) ) );
}

/** Return true when a selected saved address already supplied both WooCommerce name fields. */
function jluxe_has_complete_saved_checkout_name(): bool {
	if ( empty( $_POST['jluxe_saved_address'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Read-only checkout radio; WooCommerce validates the request nonce.
		return false;
	}
	foreach ( array( 'billing_first_name', 'billing_last_name' ) as $key ) {
		if ( ! isset( $_POST[ $key ] ) || ! is_scalar( $_POST[ $key ] ) || '' === trim( sanitize_text_field( wp_unslash( (string) $_POST[ $key ] ) ) ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing
			return false;
		}
	}
	return true;
}

/** Populate canonical WooCommerce fields before validation and order creation. */
function jluxe_merge_checkout_full_name( array $data ): array {
	if ( jluxe_has_complete_saved_checkout_name() ) {
		$data['billing_first_name'] = sanitize_text_field( wp_unslash( (string) $_POST['billing_first_name'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing
		$data['billing_last_name']  = sanitize_text_field( wp_unslash( (string) $_POST['billing_last_name'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing
		$_POST['billing_first_name'] = $data['billing_first_name'];
		$_POST['billing_last_name']  = $data['billing_last_name'];
		return $data;
	}
	if ( ! isset( $_POST['jluxe_billing_full_name'] ) || ! is_scalar( $_POST['jluxe_billing_full_name'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Read only checkout form value; WooCommerce validates the request nonce.
		return $data;
	}
	$raw_name = sanitize_text_field( wp_unslash( (string) $_POST['jluxe_billing_full_name'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing
	if ( '' === trim( $raw_name ) ) {
		return $data;
	}
	list( $first_name, $last_name ) = jluxe_split_checkout_full_name( $raw_name );
	$data['billing_first_name'] = $first_name;
	$data['billing_last_name']  = $last_name;
	$_POST['billing_first_name'] = $first_name;
	$_POST['billing_last_name']  = $last_name;
	return $data;
}

/** Give a clear error for a one-word name before WooCommerce can create an order. */
function jluxe_validate_checkout_full_name( array $data, $errors ): void {
	if ( jluxe_has_complete_saved_checkout_name() ) {
		return;
	}
	if ( ! isset( $_POST['jluxe_billing_full_name'] ) || ! is_scalar( $_POST['jluxe_billing_full_name'] ) || ! is_object( $errors ) || ! method_exists( $errors, 'add' ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Read only checkout form value; WooCommerce validates the request nonce.
		return;
	}
	$raw_name = sanitize_text_field( wp_unslash( (string) $_POST['jluxe_billing_full_name'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing
	list( $first_name, $last_name ) = jluxe_split_checkout_full_name( $raw_name );
	$require_first_name = (bool) jluxe_get_setting( 'cart_checkout.require_first_name', true );
	$require_last_name  = (bool) jluxe_get_setting( 'cart_checkout.require_last_name', true );
	if ( $require_first_name && $require_last_name && '' !== trim( $raw_name ) && ( '' === $first_name || '' === $last_name ) ) {
		$errors->add( 'jluxe_full_name_required', 'لطفاً نام و نام خانوادگی کامل را وارد کنید.', array( 'id' => 'jluxe_billing_full_name' ) );
	}
}

/** Normalize checkout postal/contact digits before WooCommerce validation and order/customer persistence. */
function jluxe_normalize_checkout_numeric_fields( array $data ): array {
	foreach ( array( 'billing_postcode', 'shipping_postcode', 'billing_phone', 'shipping_phone', 'billing_landline' ) as $key ) {
		if ( isset( $data[ $key ] ) && is_scalar( $data[ $key ] ) ) {
			if ( in_array( $key, array( 'billing_phone', 'shipping_phone' ), true ) ) {
				$normalized_phone = jluxe_normalize_checkout_mobile( (string) $data[ $key ] );
				if ( '' !== $normalized_phone ) { $data[ $key ] = $normalized_phone; }
			} elseif ( in_array( $key, array( 'billing_postcode', 'shipping_postcode' ), true ) ) {
				$data[ $key ] = preg_replace( '/[\s\-‌]+/u', '', jluxe_ascii_digits( (string) $data[ $key ] ) );
			} else {
				$data[ $key ] = jluxe_ascii_digits( (string) $data[ $key ] );
			}
			if ( in_array( $key, array( 'billing_postcode', 'shipping_postcode' ), true ) && '1111111111' === trim( $data[ $key ] ) ) {
				$data[ $key ] = '';
			}
		}
	}
	if ( empty( $data['ship_to_different_address'] ) && empty( $data['shipping_phone'] ) && ! empty( $data['billing_phone'] ) ) {
		$data['shipping_phone'] = $data['billing_phone'];
	}
	return $data;
}

/**
 * باگِ واقعیِ گزارش‌شده (پیدا شده با تستِ زنده): تنظیم کردنِ 'type' => 'hidden'
 * روی یک فیلد فقط خودِ <input> رو مخفی می‌کنه (که input[type=hidden] در
 * مرورگر ذاتاً نامرئیه)، ولی <p class="form-row"> اطرافش با <label>ی که
 * توش هست همچنان کاملاً دیده می‌شه — یعنی سه فیلد billing_company/
 * billing_country/billing_address_2 با وجودِ hidden‌شدنِ input، لیبلِ
 * خالی‌شون (مثلاً «نام شرکت (اختیاری)» بدونِ هیچ فیلدِ واقعی زیرش)
 * همچنان روی صفحه‌ی چک‌اوت نشون داده می‌شد.
 *
 * تلاشِ اولیه (فیلترِ woocommerce_form_field_$key) اشتباه بود — با خوندنِ
 * زنده‌ی خودِ سورسِ ووکامرس (wc-template-functions.php) مشخص شد فیلترِ
 * واقعی‌ای که woocommerce_form_field() صدا می‌زنه بر اساسِ TYPE فیلده، نه
 * KEY اون: apply_filters('woocommerce_form_field_' . $args['type'], ...)
 * — یعنی برای این سه فیلد چیزی به‌اسمِ woocommerce_form_field_hidden
 * صدا زده می‌شه، نه woocommerce_form_field_billing_company. برای این‌که
 * فقط همین سه فیلدِ مشخص مخفی بشن (نه هر فیلدِ hidden دیگه‌ای که ووکامرس/
 * افزونه‌ها ممکنه بسازن)، از فیلترِ عمومیِ woocommerce_form_field (بدونِ
 * پسوند) استفاده شده که $key رو هم در اختیار می‌ذاره.
 */
function jluxe_hide_field_wrapper( string $field_html, string $key ): string {
	if ( ! in_array( $key, array( 'billing_company', 'billing_country', 'billing_address_2' ), true ) ) {
		return $field_html;
	}
	return preg_replace( '/^<p class="form-row/', '<p style="display:none" class="form-row', $field_html, 1 );
}

/**
 * برچسب/جای‌گزین «توضیحات سفارش» مطابق طراحی تأییدشده.
 */
function jluxe_order_notes_field( array $fields ): array {
	if ( isset( $fields['order']['order_comments'] ) ) {
		$fields['order']['order_comments']['label']       = jluxe_cart_checkout_required_copy( 'checkout_order_notes_label', 'توضیحات سفارش' );
		$fields['order']['order_comments']['placeholder']  = jluxe_cart_checkout_copy( 'checkout_order_notes_placeholder', 'توضیحی که نیاز است در رابطه با سفارش بیان کنید' );
		$fields['order']['order_comments']['class']        = array( 'form-row-wide', 'jluxe-checkout-optional-field' );
	}
	return $fields;
}

/**
 * تلفن ثابت چون از طریق فیلتر woocommerce_billing_fields اضافه شده،
 * ووکامرس خودکار به‌عنوان _billing_landline متای سفارش ذخیره‌اش می‌کنه؛
 * این فقط برای نمایشش کنار بقیه‌ی فیلدهای billing در صفحه‌ی ویرایش سفارش
 * ادمینه.
 */
function jluxe_admin_billing_fields( array $fields ): array {
	$fields['landline'] = array( 'label' => 'تلفن ثابت' );
	return $fields;
}

/**
 * استایل مینیمال سبد/چک‌اوت با استایل کلی سایت هماهنگه (فونت/رنگ از
 * assets/compiled/assets/main-*.css که همه‌جا لود می‌شه)، پس رفتارِ سبد
 * (دکمه‌های +/-، حذف و همگام‌سازی fragmentها) در bundle cart/checkout باقی
 * می‌ماند؛ درخواست‌ها با اعتبارسنجیِ endpoint/cart خود WooCommerce انجام
 * می‌شوند و submit استاندارد هم برای fallback حفظ می‌شود.
 */
function jluxe_enqueue_woocommerce_assets(): void {
	if ( ! function_exists( 'is_cart' ) ) {
		return;
	}
	/* R62: enqueue سیستماتیک — فقط بافت‌هایی که برنامهٔ asset (inc/assets.php)
	گروهِ theme_woo_ux را روشن کرده؛ بلاگ/404/آرشیوِ غیرمحصولی دیگر این
	فایل (و وابستگی jquery آن) را بار نمی‌کنند. */
	if ( empty( jluxe_asset_plan()['theme_woo_ux'] ) ) {
		return;
	}
	// هستهٔ مشترکِ Woo (درگاه cart امن، کارت‌ها، مودال تنوع سریع و مینی‌سبد)
	// در صفحه‌هایی می‌آید که ممکن است UI محصول داشته باشند. تعاملات سنگین‌تر
	// محصول و checkout در bundleهای جدا و شرطی پایین‌تر قرار دارند.
	$jluxe_wc_js_path  = JLUXE_THEME_DIR . '/assets/js/woocommerce.js';
	$jluxe_wc_js_url   = JLUXE_THEME_URI . '/assets/js/woocommerce.js';
	$jluxe_wc_min_path = JLUXE_ASSET_DIR . '/woocommerce.min.js';
	$use_min_bundle    = ! jluxe_is_dev() || ! is_file( $jluxe_wc_js_path );
	if ( $use_min_bundle && is_file( $jluxe_wc_min_path ) ) {
		$jluxe_wc_js_path = $jluxe_wc_min_path;
		$jluxe_wc_js_url  = JLUXE_ASSET_URI . '/woocommerce.min.js';
	}
	$jluxe_wc_ui_css = JLUXE_THEME_DIR . '/assets/css/woocommerce-ui.css';
	if ( is_file( $jluxe_wc_ui_css ) ) {
		wp_enqueue_style(
			'jluxe-woocommerce-ui',
			JLUXE_THEME_URI . '/assets/css/woocommerce-ui.css',
			wp_style_is( 'jluxe-main-0', 'registered' ) ? array( 'jluxe-main-0' ) : array(),
			(string) filemtime( $jluxe_wc_ui_css )
		);
	}
	$jluxe_wc_dependencies = array( 'jquery', 'jluxe-storefront-utils' );
	if ( function_exists( 'jluxe_soft_navigation_kind' ) && 'catalog' === jluxe_soft_navigation_kind() ) {
		// The archive helper must execute before filter/sort listeners bind.
		$jluxe_wc_dependencies[] = 'jluxe-soft-navigation';
	}
	wp_enqueue_script(
		'jluxe-woocommerce',
		$jluxe_wc_js_url,
		$jluxe_wc_dependencies,
		file_exists( $jluxe_wc_js_path ) ? (string) filemtime( $jluxe_wc_js_path ) : '1.0.0',
		/*
		 * اخطارِ Lighthouse («Render-blocking requests»، jquery/jquery-migrate):
		 * تا وقتی این اسکریپت (که به jquery وابسته‌ست) به‌صورتِ ساده/غیر-defer
		 * ثبت بود، خودِ jquery-core هم نمی‌تونست defer بشه — وردپرس یک وابستگی
		 * رو defer نمی‌کنه اگه یک اسکریپتِ غیر-defer بهش وابسته باشه (تضمینِ
		 * ترتیبِ اجرا). با فرمِ آرایه‌ایِ strategy=>defer (ویژگیِ رسمیِ خودِ
		 * وردپرس از ۶.۳، همون چیزی که خودِ ووکامرس برای اسکریپت‌های خودش
		 * استفاده می‌کنه)، این اسکریپت هم مسدودکننده نیست هم دیگه مانعِ
		 * defer-شدنِ jquery-core نمی‌شه. چون از قبل هم in_footer=true بود
		 * (پایینِ صفحه، بعدِ کلِ محتوا)، از نظرِ زمانِ اجرا تغییری نمی‌کنه —
		 * فقط دانلودش زودتر (موازی با پارس‌شدنِ HTML) شروع می‌شه.
		 */
		array(
			'in_footer' => true,
			'strategy'  => 'defer',
		)
	);
	// آدرس واقعیِ صفحه‌ی سبد خرید — قدم‌های چک‌اوت (assets/js/woocommerce.js)
	// دکمه‌ی «بازگشت به سبد خرید» رو با همین می‌سازن؛ قبلاً این آدرس از یک
	// لینکِ داخلِ #payment خونده می‌شد که دیگه رندر نمی‌شه، پس مستقیم از
	// wc_get_cart_url() localize می‌شه.
	$jluxe_variation_assets = array();
	$wp_scripts = function_exists( 'wp_scripts' ) ? wp_scripts() : null;
	if ( is_object( $wp_scripts ) && isset( $wp_scripts->registered ) ) {
		foreach ( array( 'underscore', 'wp-util', 'wc-add-to-cart-variation' ) as $variation_handle ) {
			$registered = $wp_scripts->registered[ $variation_handle ] ?? null;
			if ( ! is_object( $registered ) || empty( $registered->src ) ) { continue; }
			$script_src = (string) $registered->src;
			if ( 0 !== strpos( $script_src, 'http://' ) && 0 !== strpos( $script_src, 'https://' ) && 0 !== strpos( $script_src, '//' ) ) {
				$script_src = 0 === strpos( $script_src, '/' ) ? home_url( $script_src ) : site_url( '/' . ltrim( $script_src, '/' ) );
			}
			$asset_version = isset( $registered->ver ) && is_scalar( $registered->ver ) ? trim( (string) $registered->ver ) : '';
			if ( '' === $asset_version ) {
				global $wp_version;
				$asset_version = isset( $wp_version ) && is_scalar( $wp_version ) && '' !== trim( (string) $wp_version )
					? trim( (string) $wp_version )
					: '1.8.180';
			}
			$script_src = function_exists( 'add_query_arg' ) ? add_query_arg( 'ver', $asset_version, $script_src ) : $script_src;
			$jluxe_variation_assets[ $variation_handle ] = esc_url_raw( $script_src );
		}
	}
	$jluxe_variation_params = array(
		'wc_ajax_url' => class_exists( 'WC_AJAX' ) ? WC_AJAX::get_endpoint( '%%endpoint%%' ) : '/?wc-ajax=%%endpoint%%',
		'i18n_no_matching_variations_text' => esc_attr__( 'Sorry, no products matched your selection. Please choose a different combination.', 'woocommerce' ),
		'i18n_make_a_selection_text' => esc_attr__( 'Please select some product options before adding this product to your cart.', 'woocommerce' ),
		'i18n_unavailable_text' => esc_attr__( 'Sorry, this product is unavailable. Please choose a different combination.', 'woocommerce' ),
		'i18n_reset_alert_text' => esc_attr__( 'Your selection has been reset. Please select some product options before adding this product to your cart.', 'woocommerce' ),
	);
	$jluxe_variation_params = apply_filters( 'wc_add_to_cart_variation_params', $jluxe_variation_params );
	if ( is_object( $wp_scripts ) && method_exists( $wp_scripts, 'get_data' ) ) {
		$localized_variation_data = (string) $wp_scripts->get_data( 'wc-add-to-cart-variation', 'data' );
		if ( preg_match( '/wc_add_to_cart_variation_params\s*=\s*(\{.*?\})\s*;/s', $localized_variation_data, $variation_match ) ) {
			$decoded_variation_params = json_decode( $variation_match[1], true );
			if ( is_array( $decoded_variation_params ) ) { $jluxe_variation_params = array_merge( $jluxe_variation_params, $decoded_variation_params ); }
		}
	}
	wp_localize_script( 'jluxe-woocommerce', 'jluxeWcSettings', array(
		'cartUrl' => wc_get_cart_url(),
		'wpUtilAjaxUrl' => admin_url( 'admin-ajax.php', 'relative' ),
		'variationAssets' => $jluxe_variation_assets,
		'variationParams' => $jluxe_variation_params,
	) );

	// The variation script is eager only on single-product pages. Home/shop/search quick pickers load it on the first modal open.
	if ( function_exists( 'is_product' ) && is_product() ) {
		wp_enqueue_script( 'wc-add-to-cart-variation' );
	}

	// Filters and custom catalog sorting are archive-only; keep them out of
	// the homepage's shared WooCommerce bundle and load them on shop/search.
	if ( $use_min_bundle && in_array( jluxe_page_context(), array( 'shop', 'search' ), true ) ) {
		$catalog_path = JLUXE_ASSET_DIR . '/woocommerce.catalog.min.js';
		if ( is_file( $catalog_path ) ) {
			wp_enqueue_script(
				'jluxe-woocommerce-catalog',
				JLUXE_ASSET_URI . '/woocommerce.catalog.min.js',
				array( 'jluxe-woocommerce' ),
				(string) filemtime( $catalog_path ),
				array( 'in_footer' => true, 'strategy' => 'defer' )
			);
		}
	}

	// جزئیاتِ فرم محصول و نوار/آکاردئون خرید، فقط روی صفحهٔ محصول اجرا شوند.
	if ( $use_min_bundle && function_exists( 'is_product' ) && is_product() ) {
		$product_path = JLUXE_ASSET_DIR . '/woocommerce.product.min.js';
		$product_url  = JLUXE_ASSET_URI . '/woocommerce.product.min.js';
		if ( is_file( $product_path ) ) {
			wp_enqueue_script(
				'jluxe-woocommerce-product',
				$product_url,
				array( 'jluxe-woocommerce', 'wc-add-to-cart-variation' ),
				(string) filemtime( $product_path ),
				array( 'in_footer' => true, 'strategy' => 'defer' )
			);
		}
	}

	// تغییراتِ سبد و فرمِ checkout در همان دو صفحه لازم‌اند، نه Home/archive.
	if ( $use_min_bundle && ( ( function_exists( 'is_cart' ) && is_cart() ) || ( function_exists( 'is_checkout' ) && is_checkout() ) ) ) {
		$cart_checkout_path = JLUXE_ASSET_DIR . '/woocommerce.cart-checkout.min.js';
		$cart_checkout_url  = JLUXE_ASSET_URI . '/woocommerce.cart-checkout.min.js';
		if ( is_file( $cart_checkout_path ) ) {
			wp_enqueue_script(
				'jluxe-woocommerce-cart-checkout',
				$cart_checkout_url,
				array( 'jluxe-woocommerce' ),
				(string) filemtime( $cart_checkout_path ),
				array( 'in_footer' => true, 'strategy' => 'defer' )
			);
		}
	}
}

/** Remove the native coupon disclosure/form from checkout; cart coupon handling remains native. */
function jluxe_remove_checkout_coupon_form(): void {
	if ( function_exists( 'is_checkout' ) && is_checkout() ) {
		remove_action( 'woocommerce_before_checkout_form', 'woocommerce_checkout_coupon_form', 10 );
	}
}

/** Load checkout notice deduplication on classic checkout layouts. */
function jluxe_enqueue_checkout_notice_assets(): void {
	if ( ! function_exists( 'is_checkout' ) || ! is_checkout() || ( function_exists( 'is_order_received_page' ) && is_order_received_page() ) ) {
		return;
	}
	$path = JLUXE_THEME_DIR . '/assets/js/checkout-notices.js';
	if ( ! is_file( $path ) ) {
		return;
	}
	wp_enqueue_script(
		'jluxe-checkout-notices',
		JLUXE_THEME_URI . '/assets/js/checkout-notices.js',
		array( 'jquery' ),
		(string) filemtime( $path ),
		array( 'in_footer' => true, 'strategy' => 'defer' )
	);
	$login_page = function_exists( 'wc_get_page_permalink' ) ? wc_get_page_permalink( 'myaccount' ) : wp_login_url();
	$login_url = add_query_arg( 'redirect_to', function_exists( 'jluxe_checkout_current_url' ) ? jluxe_checkout_current_url() : wc_get_checkout_url(), $login_page );
	wp_localize_script( 'jluxe-checkout-notices', 'JLuxeCheckoutNoticeData', array( 'loginUrl' => esc_url_raw( $login_url ) ) );
}

/**
 * R69: پاراگرافِ «اطلاعات شخصی شما برای پردازش سفارش…» در صفحهٔ پرداخت
 * حذف شد (درخواستِ صریحِ کاربر) — فقط برای type=checkout؛ متن‌های ثبت‌نام
 * دست‌نخورده می‌مانند. اگر ادمین بعداً خواست برگردد: این فیلتر را بردارید.
 */
function jluxe_hide_checkout_privacy_text( string $text, string $type ): string {
	return 'checkout' === $type ? '' : $text;
}

/**
 * حذفِ تبِ «دانلودها» از سایدبار حساب کاربری وقتی ادمین خاموشش کرده باشه
 * (تنظیمات → فروشگاه). خودِ فیلترِ رسمیِ ووکامرس استفاده می‌شه، نه فقط
 * حذف از تمپلیتِ سفارشیِ navigation.php، تا رفتار همه‌جای سایت یکسان بمونه.
 */
function jluxe_maybe_remove_account_downloads_tab( array $items ): array {
	if ( ! jluxe_get_setting( 'shop.show_account_downloads_tab', true ) ) {
		unset( $items['downloads'] );
	}
	return $items;
}

/** Hide saved payment methods from account navigation without touching checkout gateways or order payments. */
function jluxe_hide_account_payment_methods_menu_item( array $items ): array {
	unset( $items['payment-methods'] );
	return $items;
}

/**
 * جلوگیری از نشتِ نوتیسِ «X به سبد خرید شما اضافه شد» به صفحه‌های نامربوط
 * (باگِ واقعیِ گزارش‌شده — دوبار: هم توی آرشیوِ دسته‌بندی، هم توی حساب
 * کاربری). ریشه‌ی واقعی: هر add-to-cart موفق (چه با کلیکِ عادی، چه AJAX)
 * سمتِ سرورِ ووکامرس همیشه wc_add_to_cart_message() رو صدا می‌زنه که یک
 * نوتیس تویِ سشن می‌ذاره؛ خودِ ما توی هر AJAX add-to-cart قبلاً یک
 * toast/پالس/انیمیشنِ سفارشی نشون می‌دیم (assets/js/woocommerce.js) و به
 * اون نوتیسِ سمتِ سرور اصلاً نیازی نداریم. ولی چون هیچ صفحه‌ای فوراً
 * wc_print_notices() صدا نمی‌زنه، این نوتیس تویِ سشن می‌مونه تا هر صفحه‌ی
 * بعدی که واقعاً نوتیس‌ها رو چاپ می‌کنه (آرشیو/حساب کاربری) — یعنی
 * روی صفحه‌ای کاملاً بی‌ربط ظاهر می‌شه. با خالی‌کردنِ متنِ پیام فقط برای
 * درخواست‌های AJAX (wp_doing_ajax())، خودِ wc_add_to_cart_message() هیچ‌وقت
 * notice رو اضافه نمی‌کنه — نه اینکه بعداً حذفش کنیم؛ درخواست‌های غیر-AJAX
 * (اگر جایی JS خاموش/از کار افتاده باشه) دست‌نخورده می‌مونن، چون اونجا
 * واقعاً به این نوتیس نیاز داریم.
 */
function jluxe_suppress_ajax_add_to_cart_notice( $message ) {
	if ( wp_doing_ajax() ) {
		return '';
	}
	return $message;
}

/**
 * باگِ واقعیِ گزارش‌شده («این پیغام خیلی زشته»): با تغییرِ تعداد در صفحه‌ی
 * سبد، خودِ ووکامرس (WC_Form_Handler::update_cart_action) یک نوتیسِ خامِ
 * «Cart updated.» با wc_add_notice() اضافه می‌کنه — کلاسِ .woocommerce-message
 * خودِ ووکامرسه، هیچ استایلِ Tailwindِ ما روش اعمال نشده، وسطِ صفحه‌ای که
 * کاملاً بازطراحی شده عجیب دیده می‌شه. چون صفحه‌ی سبدِ ما همین الان (بدونِ
 * این نوتیس هم) مبلغ/تعدادِ به‌روزشده رو فوراً نشون می‌ده، این پیام کاملاً
 * تکراریه — دقیقاً همون استدلالِ jluxe_suppress_ajax_add_to_cart_notice
 * بالا (که برای toastِ افزودن‌به‌سبد هم همین کار انجام شده)، این‌جا هم با
 * فیلترِ رسمیِ خودِ ووکامرس (woocommerce_add_message، برای نوتیس‌های
 * موفقیت) فقط همین یک متنِ مشخص خاموش می‌شه؛ بقیه‌ی نوتیس‌های موفقیت
 * (مثلاً «کوپن با موفقیت اعمال شد») دست‌نخورده می‌مونن.
 */
function jluxe_suppress_cart_updated_notice( $message ) {
	if ( __( 'Cart updated.', 'woocommerce' ) === $message ) {
		return '';
	}
	return $message;
}

/**
 * جعبه‌ی خامِ «"X" پاک شده. بازگردانی؟» — همون باگِ گزارش‌شده («این پیغامم
 * زشته») ولی این‌بار برای حذفِ آیتم از صفحه‌ی سبد (WC_Cart::remove_cart_item،
 * وقتی لینکِ حذفِ خودِ ردیفِ سبد با ?remove_item= کلیک می‌شه — یک ناوبریِ
 * کاملِ صفحه‌ست، نه AJAX ما، پس با فیلترِ jluxe_suppress_ajax_add_to_cart_notice
 * بالا هم گرفته نمی‌شه). چون متنِ پیام هر بار شاملِ نامِ محصوله (نمی‌شه مثلِ
 * «Cart updated.» عیناً مقایسه‌ش کرد)، این‌جا با ردِ پایِ ثابتِ خودِ این پیام
 * (لینکِ class="restore-item" که فقط همین یک پیام داره) شناسایی می‌شه.
 * همون استدلالِ نوتیسِ «Cart updated.»: صفحه‌ی سبد همین الان (با حذفِ خودِ
 * ردیف از DOM) نتیجه رو نشون داده، این جعبه‌ی خامِ بی‌استایل کاملاً تکراریه.
 */
function jluxe_suppress_cart_item_removed_notice( $message ) {
	if ( is_string( $message ) && false !== strpos( $message, 'restore-item' ) ) {
		return '';
	}
	return $message;
}

/**
 * جعبه‌ی خامِ «سبد خرید شما در حال حاضر خالی است» — طبقِ درخواستِ کاربر
 * («این کادر رو زیبا‌تر کن»). این متن از خودِ wc_empty_cart_message()ِ
 * ووکامرس میاد (do_action('woocommerce_cart_is_empty') در
 * woocommerce/cart/cart-empty.php)، با کلاسِ خامِ .woocommerce-info —
 * کاملاً تکراریِ همون عنوانِ استایل‌شده‌ی «سبد خرید شما خالی است» که همین
 * تمپلیت خودش بالاترش چاپ کرده. به‌جایِ remove_action کاملِ خودِ اکشن
 * (که ریسکِ حذفِ محتوایِ افزونه‌های دیگه‌ای که به همین اکشن قلاب زدن رو
 * داره)، فقط همین یک callbackِ خامِ خودِ ووکامرس حذف می‌شه؛ نقطه‌ی اکشن
 * برای هر افزونه‌ی دیگه دست‌نخورده می‌مونه. مثلِ بقیه‌ی remove_action های
 * همین فایل، داخلِ هوکِ 'wp' صدا زده می‌شه (نه مستقیم موقعِ لودشدنِ فایل)
 * تا مطمئن باشیم خودِ ووکامرس قبلش هوکش رو ثبت کرده.
 */
function jluxe_remove_empty_cart_default_message(): void {
	remove_action( 'woocommerce_cart_is_empty', 'wc_empty_cart_message', 10 );
}

/** Preserve Woo's state/nonce/extension-filtered actions; never invent a pay URL. */
function jluxe_render_customer_order_actions( $order, bool $inside_card = true ): void {
	if ( ! $order instanceof WC_Order || get_current_user_id() < 1 ||
		(int) $order->get_customer_id() !== get_current_user_id() ) { return; }
	if ( $order->has_status( array( 'pending', 'failed' ) ) && function_exists( 'jluxe_render_pending_order_actions' ) && function_exists( 'jluxe_pending_recovery_enabled' ) && jluxe_pending_recovery_enabled() ) {
		echo '<div class="jluxe-pending-order-action-box' . ( $inside_card ? ' px-4 pb-4' : '' ) . '">';
		jluxe_pending_order_card_timer( $order );
		jluxe_render_pending_order_actions( $order, false );
		echo '</div>';
		return;
	}
	$actions = wc_get_account_orders_actions( $order );
	// The order card itself links to the details page; never repeat its view action.
	unset( $actions['view'] );
	if ( ! $inside_card ) {
		// The details template renders its own owner-checked invoice control.
		unset( $actions['jluxe-invoice'] );
	}
	if ( empty( $actions ) ) { return; }
	$wrapper_class = $inside_card ? 'flex flex-wrap gap-2 px-4 pb-4' : 'flex flex-wrap gap-2';
	echo '<div class="' . esc_attr( $wrapper_class ) . '" data-jluxe-order-actions>';
	foreach ( $actions as $key => $action ) {
		if ( empty( $action['url'] ) || empty( $action['name'] ) ) { continue; }
		$action_class = preg_replace( '/[^a-zA-Z0-9_-]/', '', (string) $key );
		$action_label = $action['aria-label'] ?? sprintf( '%s — #%s', wp_strip_all_tags( $action['name'] ), $order->get_order_number() );
		echo '<a class="' . esc_attr( $action_class ) . ' inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-4 py-2 text-caption font-bold text-foreground transition-colors hover:bg-muted" href="' . esc_url( $action['url'] ) . '" aria-label="' . esc_attr( $action_label ) . '">' . esc_html( $action['name'] ) . '</a>';
	}
	echo '</div>';
}

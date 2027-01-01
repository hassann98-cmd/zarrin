<?php
/** Custom WooCommerce order-pay screen. Payment processing remains WooCommerce-native. */
defined( 'ABSPATH' ) || exit;

$order = isset( $order ) ? $order : null;
if ( ! $order instanceof WC_Order ) {
	return;
}
$jluxe_orders_url = is_user_logged_in() ? wc_get_account_endpoint_url( 'orders' ) : $order->get_checkout_order_received_url();
$jluxe_orders_label = is_user_logged_in() ? 'بازگشت به سفارش‌ها' : 'بازگشت به جزئیات سفارش';
wc_print_notices();
if ( ! is_user_logged_in() && 'yes' === $order->get_meta( '_jluxe_phone_account_otp_required' ) ) {
	$jluxe_otp_return_url = function_exists( 'jluxe_checkout_current_url' ) ? jluxe_checkout_current_url() : $order->get_checkout_payment_url();
	$jluxe_otp_login_url = add_query_arg( 'redirect_to', $jluxe_otp_return_url, wc_get_page_permalink( 'myaccount' ) );
	?>
	<div class="jluxe-account-banner--pay-wrap">
		<aside class="jluxe-account-banner jluxe-account-banner--otp" data-jluxe-order-otp-guidance role="status">
			<div class="jluxe-account-banner__head">
				<span class="jluxe-account-banner__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M9.5 7.5h5M10 17h4"/></svg></span>
				<strong class="jluxe-account-banner__title">ورود امن به حساب کاربری</strong>
			</div>
			<p class="jluxe-account-banner__text">برای این شماره موبایل قبلاً حساب کاربری ثبت شده است. برای مشاهده و مدیریت یکجای این سفارش در کنار سفارش‌های قبلی، با کد پیامکی وارد شوید.</p>
			<a class="jluxe-pending-button jluxe-pending-button--primary jluxe-account-banner__action" href="<?php echo esc_url( $jluxe_otp_login_url ); ?>">ورود پیامکی به حساب کاربری</a>
		</aside>
	</div>
	<?php
}
if ( ! $order->has_status( array( 'pending', 'failed' ) ) || (float) $order->get_total() <= 0 ) {
	$status_message = $order->has_status( 'cancelled' ) ? 'این سفارش لغو شده است و دیگر امکان پرداخت آن وجود ندارد.' : ( $order->is_paid() ? 'پرداخت این سفارش قبلاً با موفقیت ثبت شده است.' : 'این سفارش در وضعیت قابل پرداخت نیست.' );
	?>
	<section class="jluxe-pending-pay-page jluxe-pending-pay-unavailable" role="status">
		<h1>امکان پرداخت سفارش وجود ندارد</h1>
		<p><?php echo esc_html( $status_message ); ?></p>
		<a class="jluxe-pending-button jluxe-pending-button--primary" href="<?php echo esc_url( $jluxe_orders_url ); ?>"><?php echo esc_html( $jluxe_orders_label ); ?></a>
	</section>
	<?php
	return;
}
$order_id = isset( $order_id ) ? absint( $order_id ) : absint( $order->get_id() );
$expired = function_exists( 'jluxe_pending_order_is_expired' ) && jluxe_pending_order_is_expired( $order );
if ( $expired ) :
	?>
	<div class="jluxe-pending-pay-page jluxe-pending-pay-expired" data-jluxe-pay-order>
		<section class="jluxe-pending-banner jluxe-pending-pay-expired__card">
			<span class="jluxe-pending-badge">سفارش #<?php echo esc_html( jluxe_fa_digits( $order->get_order_number() ) ); ?></span>
			<h1 class="jluxe-pending-pay-expired__title">مهلت پرداخت این سفارش به پایان رسیده است</h1>
			<p class="text-caption text-text-secondary">برای ثبت سفارش تازه، می‌توانید کالاهای قابل‌خرید را به سبد بازگردانید یا به فهرست سفارش‌های خود برگردید.</p>
			<div class="jluxe-pending-pay-expired__actions">
				<?php jluxe_pending_order_form( $order, 'jluxe_cancel_and_restore_cart', 'لغو و بازگردانی کالاها به سبد خرید', 'jluxe-pending-button jluxe-pending-button--primary', array( 'data-jluxe-action-form' => 'restore' ) ); ?>
				<a class="jluxe-pending-button jluxe-pending-button--secondary" href="<?php echo esc_url( $jluxe_orders_url ); ?>"><?php echo esc_html( $jluxe_orders_label ); ?></a>
			</div>
		</section>
	</div>
	<?php
	return;
endif;
if ( ! $order->needs_payment() ) {
	?>
	<section class="jluxe-pending-pay-page jluxe-pending-pay-unavailable" role="status"><h1>پرداخت سفارش در دسترس نیست</h1><p>در حال حاضر مبلغی برای پرداخت این سفارش باقی نمانده است.</p><a class="jluxe-pending-button jluxe-pending-button--primary" href="<?php echo esc_url( $jluxe_orders_url ); ?>"><?php echo esc_html( $jluxe_orders_label ); ?></a></section>
	<?php
	return;
}
$available_gateways = isset( $available_gateways ) && is_array( $available_gateways ) ? $available_gateways : ( WC()->payment_gateways() ? WC()->payment_gateways()->get_available_payment_gateways() : array() );
$order_button_text = isset( $order_button_text ) && is_string( $order_button_text ) ? $order_button_text : 'پرداخت آنلاین';
$expiry = function_exists( 'jluxe_pending_order_expiry' ) ? jluxe_pending_order_expiry( $order ) : 0;
$remaining = $expiry ? max( 0, $expiry - time() ) : 0;
$items = $order->get_items( 'line_item' );
do_action( 'woocommerce_before_pay_form', $order );
?>
<div class="jluxe-pending-pay-page" data-jluxe-pay-order>
	<header class="jluxe-pending-pay-header">
		<div>
			<div class="jluxe-pending-pay-header__meta"><span class="jluxe-pending-badge">در انتظار پرداخت</span><span class="text-caption text-text-secondary" dir="ltr">#<?php echo esc_html( jluxe_fa_digits( $order->get_order_number() ) ); ?></span></div>
			<h1 class="jluxe-pending-pay-header__title">پرداخت سفارش</h1>
			<?php if ( $expiry ) : ?><div class="mt-2"><?php jluxe_pending_order_card_timer( $order ); ?></div><?php endif; ?>
		</div>
		<a href="<?php echo esc_url( $jluxe_orders_url ); ?>" class="jluxe-pending-button jluxe-pending-button--secondary"><?php echo esc_html( $jluxe_orders_label ); ?></a>
	</header>
	<form id="order_review" method="post" class="jluxe-pending-pay-layout" data-default-gateway="<?php echo esc_attr( (string) $order->get_payment_method() ); ?>" action="<?php echo esc_url( $order->get_checkout_payment_url( false ) ); ?>">
		<section class="jluxe-pending-pay-panel">
			<h2 class="mb-4 text-h4 font-bold text-foreground">اقلام سفارش</h2>
			<div class="divide-y divide-border">
				<?php foreach ( $items as $item ) : $product = $item->get_product(); ?>
					<div class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
						<span class="size-16 shrink-0 overflow-hidden rounded-xl border border-border bg-muted"><?php echo $product ? $product->get_image( 'thumbnail', array( 'alt' => esc_attr( $item->get_name() ) ) ) : ''; ?></span>
						<div class="min-w-0 flex-1"><p class="line-clamp-2 text-small font-bold text-foreground"><?php echo esc_html( $item->get_name() ); ?></p><p class="mt-1 text-caption text-text-secondary">تعداد: <?php echo esc_html( jluxe_fa_digits( (string) $item->get_quantity() ) ); ?></p><?php if ( function_exists( 'wc_display_item_meta' ) ) : ?><div class="jluxe-pending-pay-item-meta"><?php echo wp_kses_post( wc_display_item_meta( $item, array( 'echo' => false ) ) ); ?></div><?php endif; ?></div>
						<strong class="shrink-0 text-caption text-foreground"><?php echo wp_kses_post( $order->get_formatted_line_subtotal( $item ) ); ?></strong>
					</div>
				<?php endforeach; ?>
			</div>
			<section class="jluxe-pending-pay-details" aria-label="مشخصات سفارش">
				<h2 class="mb-3 mt-6 text-h4 font-bold text-foreground">مشخصات گیرنده و ارسال</h2>
				<div class="jluxe-pending-pay-details__grid">
					<div><h3>گیرنده</h3><p><?php echo wp_kses_post( $order->get_formatted_billing_address() ?: esc_html( trim( $order->get_billing_first_name() . ' ' . $order->get_billing_last_name() ) ) ); ?></p><?php if ( $order->get_billing_phone() ) : ?><p dir="ltr"><?php echo esc_html( $order->get_billing_phone() ); ?></p><?php endif; ?></div>
					<div><h3>نشانی ارسال</h3><p><?php echo wp_kses_post( $order->get_formatted_shipping_address() ?: $order->get_formatted_billing_address() ); ?></p><?php foreach ( $order->get_items( 'shipping' ) as $shipping_item ) : ?><p><?php echo esc_html( $shipping_item->get_name() ); ?></p><?php endforeach; ?></div>
				</div>
			</section>
			<h2 class="mb-3 mt-6 text-h4 font-bold text-foreground">انتخاب یا تغییر درگاه پرداخت</h2>
			<?php if ( ! function_exists( 'jluxe_cart_checkout_option' ) || jluxe_cart_checkout_option( 'checkout_payment_warning_enabled', true ) ) : ?>
				<?php $pay_warning = function_exists( 'jluxe_cart_checkout_copy' ) ? jluxe_cart_checkout_copy( 'checkout_payment_warning', 'در صورتی که از فیلترشکن (VPN) استفاده می‌کنید، پیش از ورود به درگاه آن را خاموش کنید.' ) : 'در صورتی که از فیلترشکن (VPN) استفاده می‌کنید، پیش از ورود به درگاه آن را خاموش کنید.'; ?>
				<?php if ( is_scalar( $pay_warning ) && '' !== trim( (string) $pay_warning ) ) : ?><p class="jluxe-pending-pay-vpn-note" role="note"><?php echo nl2br( esc_html( (string) $pay_warning ) ); ?></p><?php endif; ?>
			<?php endif; ?>
			<div id="payment" class="woocommerce-checkout-payment">
				<?php if ( $available_gateways ) : ?>
					<ul class="wc_payment_methods payment_methods methods jluxe-pending-pay-gateways">
						<?php foreach ( $available_gateways as $gateway ) : ?>
							<?php wc_get_template( 'checkout/payment-method.php', array( 'gateway' => $gateway ) ); ?>
						<?php endforeach; ?>
					</ul>
				<?php else : ?>
					<p class="jluxe-pending-pay-no-gateway">در حال حاضر درگاه پرداختی برای این سفارش در دسترس نیست.</p>
				<?php endif; ?>
			</div>
		</section>
		<aside class="jluxe-pending-pay-summary">
			<h2 class="text-h4 font-bold text-foreground">خلاصه پرداخت</h2>
			<div class="jluxe-pending-pay-summary__row"><span><?php echo esc_html( function_exists( 'jluxe_cart_checkout_required_copy' ) ? jluxe_cart_checkout_required_copy( 'cart_subtotal_label', 'قیمت کالاها' ) : 'قیمت کالاها' ); ?></span><span><?php echo wp_kses_post( wc_price( (float) $order->get_subtotal(), array( 'currency' => $order->get_currency() ) ) ); ?></span></div>
			<?php if ( $order->get_shipping_methods() ) : ?><div class="jluxe-pending-pay-summary__row"><span>ارسال<?php foreach ( $order->get_shipping_methods() as $shipping_item ) : ?> · <?php echo esc_html( $shipping_item->get_name() ); ?><?php endforeach; ?></span><span><?php echo wp_kses_post( wc_price( (float) $order->get_shipping_total() + (float) $order->get_shipping_tax(), array( 'currency' => $order->get_currency() ) ) ); ?></span></div><?php endif; ?>
			<?php foreach ( $order->get_fees() as $fee ) : ?><div class="jluxe-pending-pay-summary__row"><span><?php echo esc_html( $fee->get_name() ); ?></span><span><?php echo wp_kses_post( wc_price( (float) $fee->get_total() + (float) $fee->get_total_tax(), array( 'currency' => $order->get_currency() ) ) ); ?></span></div><?php endforeach; ?>
			<?php if ( (float) $order->get_total_discount() > 0 ) : ?><div class="jluxe-pending-pay-summary__row is-discount"><span>تخفیف<?php if ( $order->get_coupon_codes() ) : ?> (<?php echo esc_html( implode( '، ', $order->get_coupon_codes() ) ); ?>)<?php endif; ?></span><span>−<?php echo wp_kses_post( wc_price( (float) $order->get_total_discount(), array( 'currency' => $order->get_currency() ) ) ); ?></span></div><?php endif; ?>
			<?php if ( (float) $order->get_cart_tax() > 0 ) : ?><div class="jluxe-pending-pay-summary__row"><span>مالیات کالاها</span><span><?php echo wp_kses_post( wc_price( (float) $order->get_cart_tax(), array( 'currency' => $order->get_currency() ) ) ); ?></span></div><?php endif; ?>
			<div class="jluxe-pending-pay-summary__total"><span>مبلغ قابل پرداخت</span><strong><?php echo wp_kses_post( $order->get_formatted_order_total() ); ?></strong></div>
			<div class="jluxe-pending-pay-validation" data-jluxe-pay-validation role="alert" hidden>لطفاً یک درگاه پرداخت را انتخاب کنید.</div>
			<?php do_action( 'woocommerce_pay_order_before_submit' ); ?>
			<?php wc_get_template( 'checkout/terms.php' ); ?>
			<?php wp_nonce_field( 'woocommerce-pay', 'woocommerce-pay-nonce' ); ?>
			<input type="hidden" name="woocommerce_pay" value="1" />
			<input type="hidden" name="order_id" value="<?php echo esc_attr( (string) $order_id ); ?>" />
			<input type="hidden" name="order_key" value="<?php echo esc_attr( $order->get_order_key() ); ?>" />
			<button type="submit" class="button alt wc-forward jluxe-pending-button jluxe-pending-button--primary w-full" id="place_order" value="<?php echo esc_attr( $order_button_text ); ?>" data-value="<?php echo esc_attr( $order_button_text ); ?>"<?php disabled( ! $available_gateways || ( $expiry && $remaining < 1 ) ); ?>><?php echo esc_html( $order_button_text ); ?></button>
			<?php do_action( 'woocommerce_pay_order_after_submit' ); ?>
		</aside>
	</form>
	<div class="jluxe-pending-pay-actions">
		<?php jluxe_pending_order_form( $order, 'jluxe_cancel_and_restore_cart', 'لغو و بازگردانی به سبد', 'jluxe-pending-button jluxe-pending-button--secondary', array( 'data-jluxe-action-form' => 'restore' ) ); ?>
		<?php jluxe_pending_order_form( $order, 'jluxe_cancel_unpaid_order', 'لغو کامل سفارش', 'jluxe-pending-button jluxe-pending-button--danger', array( 'data-jluxe-cancel-form' => '1' ) ); ?>
	</div>
</div>

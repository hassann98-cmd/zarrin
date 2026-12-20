<?php
/** Custom WooCommerce order-pay screen. Payment processing remains WooCommerce-native. */
defined( 'ABSPATH' ) || exit;

$order = isset( $order ) ? $order : null;
if ( ! $order instanceof WC_Order || ! $order->has_status( array( 'pending', 'failed' ) ) || (float) $order->get_total() <= 0 ) {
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
				<a class="jluxe-pending-button jluxe-pending-button--secondary" href="<?php echo esc_url( wc_get_account_endpoint_url( 'orders' ) ); ?>">بازگشت به سفارش‌ها</a>
			</div>
		</section>
	</div>
	<?php
	return;
endif;
if ( ! $order->needs_payment() ) {
	return;
}
$available_gateways = isset( $available_gateways ) && is_array( $available_gateways ) ? $available_gateways : ( WC()->payment_gateways() ? WC()->payment_gateways()->get_available_payment_gateways() : array() );
$order_button_text = isset( $order_button_text ) && is_string( $order_button_text ) ? $order_button_text : 'پرداخت آنلاین';
$expiry = function_exists( 'jluxe_pending_order_expiry' ) ? jluxe_pending_order_expiry( $order ) : 0;
$remaining = $expiry ? max( 0, $expiry - time() ) : 0;
$items = $order->get_items( 'line_item' );
?>
<div class="jluxe-pending-pay-page" data-jluxe-pay-order>
	<header class="jluxe-pending-pay-header">
		<div>
			<div class="jluxe-pending-pay-header__meta"><span class="jluxe-pending-badge">در انتظار پرداخت</span><span class="text-caption text-text-secondary" dir="ltr">#<?php echo esc_html( jluxe_fa_digits( $order->get_order_number() ) ); ?></span></div>
			<h1 class="jluxe-pending-pay-header__title">پرداخت سفارش</h1>
			<?php if ( $expiry ) : ?><div class="mt-2"><?php jluxe_pending_order_card_timer( $order ); ?></div><?php endif; ?>
		</div>
		<a href="<?php echo esc_url( wc_get_account_endpoint_url( 'orders' ) ); ?>" class="jluxe-pending-button jluxe-pending-button--secondary">بازگشت به سفارش‌ها</a>
	</header>
	<form id="order_review" method="post" class="jluxe-pending-pay-layout" data-default-gateway="<?php echo esc_attr( (string) $order->get_payment_method() ); ?>" action="<?php echo esc_url( $order->get_checkout_payment_url( false ) ); ?>">
		<section class="jluxe-pending-pay-panel">
			<h2 class="mb-4 text-h4 font-bold text-foreground">اقلام سفارش</h2>
			<div class="divide-y divide-border">
				<?php foreach ( $items as $item ) : $product = $item->get_product(); ?>
					<div class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
						<span class="size-16 shrink-0 overflow-hidden rounded-xl border border-border bg-muted"><?php echo $product ? $product->get_image( 'thumbnail', array( 'alt' => esc_attr( $item->get_name() ) ) ) : ''; ?></span>
						<div class="min-w-0 flex-1"><p class="line-clamp-2 text-small font-bold text-foreground"><?php echo esc_html( $item->get_name() ); ?></p><p class="mt-1 text-caption text-text-secondary">تعداد: <?php echo esc_html( jluxe_fa_digits( (string) $item->get_quantity() ) ); ?></p></div>
						<strong class="shrink-0 text-caption text-foreground"><?php echo wp_kses_post( $order->get_formatted_line_subtotal( $item ) ); ?></strong>
					</div>
				<?php endforeach; ?>
			</div>
			<h2 class="mb-3 mt-6 text-h4 font-bold text-foreground">انتخاب یا تغییر درگاه پرداخت</h2>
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
			<div class="jluxe-pending-pay-summary__row"><span>جمع جزء</span><span><?php echo wp_kses_post( wc_price( (float) $order->get_subtotal(), array( 'currency' => $order->get_currency() ) ) ); ?></span></div>
			<?php if ( (float) $order->get_shipping_total() > 0 ) : ?><div class="jluxe-pending-pay-summary__row"><span>هزینهٔ ارسال</span><span><?php echo wp_kses_post( wc_price( (float) $order->get_shipping_total(), array( 'currency' => $order->get_currency() ) ) ); ?></span></div><?php endif; ?>
			<?php if ( (float) $order->get_total_discount() > 0 ) : ?><div class="jluxe-pending-pay-summary__row is-discount"><span>تخفیف</span><span>−<?php echo wp_kses_post( wc_price( (float) $order->get_total_discount(), array( 'currency' => $order->get_currency() ) ) ); ?></span></div><?php endif; ?>
			<div class="jluxe-pending-pay-summary__total"><span>مبلغ قابل پرداخت</span><strong><?php echo wp_kses_post( $order->get_formatted_order_total() ); ?></strong></div>
			<?php do_action( 'woocommerce_pay_order_before_submit' ); ?>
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

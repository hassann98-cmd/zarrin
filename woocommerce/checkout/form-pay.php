<?php
/** Custom WooCommerce order-pay screen. Payment processing remains WooCommerce-native. */
defined( 'ABSPATH' ) || exit;

$order_id = isset( $order_id ) ? absint( $order_id ) : ( $order instanceof WC_Order ? absint( $order->get_id() ) : 0 );
if ( ! isset( $order ) || ! $order instanceof WC_Order || ! $order->needs_payment() ) {
	return;
}
$available_gateways = isset( $available_gateways ) && is_array( $available_gateways ) ? $available_gateways : ( WC()->payment_gateways() ? WC()->payment_gateways()->get_available_payment_gateways() : array() );
$order_button_text = isset( $order_button_text ) && is_string( $order_button_text ) ? $order_button_text : 'پرداخت آنلاین';
$expiry = function_exists( 'jluxe_pending_order_expiry' ) ? jluxe_pending_order_expiry( $order ) : 0;
$remaining = $expiry ? max( 0, $expiry - time() ) : 0;
$items = $order->get_items( 'line_item' );
?>
<div class="jluxe-pending-pay-page mx-auto w-full max-w-[1320px] px-3 py-6 md:px-4" data-jluxe-pay-order>
	<header class="jluxe-pending-pay-header mb-5 flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
		<div>
			<div class="flex flex-wrap items-center gap-2"><span class="rounded-full bg-amber-100 px-3 py-1 text-caption font-bold text-amber-800">در انتظار پرداخت</span><span class="text-caption text-text-secondary" dir="ltr">#<?php echo esc_html( jluxe_fa_digits( $order->get_order_number() ) ); ?></span></div>
			<h1 class="mt-2 text-h3 font-bold text-foreground">پرداخت سفارش</h1>
			<?php if ( $expiry ) : ?><div class="mt-2"><?php jluxe_pending_order_card_timer( $order ); ?></div><?php endif; ?>
		</div>
		<a href="<?php echo esc_url( wc_get_account_endpoint_url( 'orders' ) ); ?>" class="jluxe-pending-button jluxe-pending-button--secondary">بازگشت به سفارش‌ها</a>
	</header>
	<form id="order_review" method="post" class="jluxe-pending-pay-layout grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]" action="<?php echo esc_url( $order->get_checkout_payment_url( false ) ); ?>">
		<section class="rounded-2xl border border-border bg-surface p-4 sm:p-6">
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
						<?php foreach ( $available_gateways as $i => $gateway ) : ?>
							<li class="wc_payment_method payment_method_<?php echo esc_attr( $gateway->id ); ?> jluxe-pending-pay-gateway">
								<?php wc_get_template( 'checkout/payment-method.php', array( 'gateway' => $gateway, 'i' => $i ) ); ?>
							</li>
						<?php endforeach; ?>
					</ul>
				<?php else : ?>
					<p class="rounded-xl bg-error/10 p-3 text-caption text-error">در حال حاضر درگاه پرداختی برای این سفارش در دسترس نیست.</p>
				<?php endif; ?>
			</div>
		</section>
		<aside class="jluxe-pending-pay-summary flex h-fit flex-col gap-3 rounded-2xl border border-border bg-surface p-4 lg:sticky lg:top-24 sm:p-5">
			<h2 class="text-h4 font-bold text-foreground">خلاصه پرداخت</h2>
			<div class="flex items-center justify-between gap-2 text-caption text-text-secondary"><span>جمع جزء</span><span><?php echo wp_kses_post( wc_price( (float) $order->get_subtotal(), array( 'currency' => $order->get_currency() ) ) ); ?></span></div>
			<?php if ( (float) $order->get_shipping_total() > 0 ) : ?><div class="flex items-center justify-between gap-2 text-caption text-text-secondary"><span>هزینهٔ ارسال</span><span><?php echo wp_kses_post( wc_price( (float) $order->get_shipping_total(), array( 'currency' => $order->get_currency() ) ) ); ?></span></div><?php endif; ?>
			<?php if ( (float) $order->get_total_discount() > 0 ) : ?><div class="flex items-center justify-between gap-2 text-caption text-success"><span>تخفیف</span><span>−<?php echo wp_kses_post( wc_price( (float) $order->get_total_discount(), array( 'currency' => $order->get_currency() ) ) ); ?></span></div><?php endif; ?>
			<div class="mt-1 flex items-center justify-between gap-2 border-t border-border pt-3"><span class="text-small font-bold text-foreground">مبلغ قابل پرداخت</span><strong class="text-h3 font-extrabold text-foreground"><?php echo wp_kses_post( $order->get_formatted_order_total() ); ?></strong></div>
			<?php do_action( 'woocommerce_pay_order_before_submit' ); ?>
			<?php wp_nonce_field( 'woocommerce-pay', 'woocommerce-pay-nonce' ); ?>
			<input type="hidden" name="woocommerce_pay" value="1" />
			<input type="hidden" name="order_id" value="<?php echo esc_attr( (string) $order_id ); ?>" />
			<input type="hidden" name="order_key" value="<?php echo esc_attr( $order->get_order_key() ); ?>" />
			<button type="submit" class="button alt wc-forward jluxe-pending-button jluxe-pending-button--primary w-full" id="place_order" value="<?php echo esc_attr( $order_button_text ); ?>" data-value="<?php echo esc_attr( $order_button_text ); ?>"<?php disabled( ! $available_gateways || ( $expiry && $remaining < 1 ) ); ?>><?php echo esc_html( $order_button_text ); ?></button>
			<?php do_action( 'woocommerce_pay_order_after_submit' ); ?>
		</aside>
	</form>
	<div class="mt-4 flex flex-col gap-2 sm:flex-row">
		<?php jluxe_pending_order_form( $order, 'jluxe_cancel_and_restore_cart', 'لغو و بازگردانی به سبد', 'jluxe-pending-button jluxe-pending-button--secondary', array( 'data-jluxe-action-form' => 'restore' ) ); ?>
		<?php jluxe_pending_order_form( $order, 'jluxe_cancel_unpaid_order', 'لغو کامل سفارش', 'jluxe-pending-button jluxe-pending-button--danger', array( 'data-jluxe-cancel-form' => '1' ) ); ?>
	</div>
</div>

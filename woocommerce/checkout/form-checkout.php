<?php
/**
 * One-page checkout layout: address, shipping, and payment stay in the main column;
 * order summary and the single submit control remain in the sticky side panel.
 *
 * @see woocommerce/templates/checkout/form-checkout.php
 * @version 9.4.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

do_action( 'woocommerce_before_checkout_form', $checkout );

if ( ! $checkout->is_registration_enabled() && $checkout->is_registration_required() && ! is_user_logged_in() ) {
	$jluxe_login_url = function_exists( 'wc_get_page_permalink' ) ? add_query_arg( 'redirect_to', wc_get_checkout_url(), wc_get_page_permalink( 'myaccount' ) ) : wp_login_url( wc_get_checkout_url() );
	?>
	<div class="mx-auto w-full max-w-[600px] px-4 py-12 text-center">
		<div class="flex flex-col items-center gap-4 rounded-2xl border border-border bg-surface p-6 sm:p-8">
			<h1 class="text-h3 font-bold text-foreground">برای تکمیل خرید وارد حساب کاربری شوید</h1>
			<p class="text-body text-text-secondary">برای ثبت سفارش، لازم است ابتدا وارد حساب کاربری خود شوید تا سفارش در حساب شما ثبت شود.</p>
			<div class="mt-2 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
				<a href="<?php echo esc_url( $jluxe_login_url ); ?>" class="jluxe-checkout-action-button jluxe-checkout-action-button--primary">ورود و ادامه خرید</a>
				<a href="<?php echo esc_url( wc_get_cart_url() ); ?>" class="jluxe-checkout-action-button jluxe-checkout-action-button--secondary">بازگشت به سبد خرید</a>
			</div>
		</div>
	</div>
	<?php
	return;
}

jluxe_render_checkout_stepper( 'checkout' );
?>

<div class="mx-auto w-full max-w-[1320px] px-3 py-6 md:px-4">
	<noscript><p class="woocommerce-info" role="status"><?php echo esc_html( jluxe_cart_checkout_copy( 'checkout_no_js_notice', 'جاوااسکریپت فعال نیست؛ فرم کامل به‌صورت یک‌صفحه‌ای نمایش داده شده است. پیش از ثبت سفارش، مبلغ را با دکمهٔ «به‌روزرسانی مبلغ» بررسی کنید.' ) ); ?></p></noscript>
	<form name="checkout" method="post" class="checkout woocommerce-checkout" action="<?php echo esc_url( wc_get_checkout_url() ); ?>" enctype="multipart/form-data" aria-label="<?php echo esc_attr__( 'Checkout', 'woocommerce' ); ?>">
		<div class="jluxe-checkout-layout grid gap-6 lg:grid-cols-[1fr_320px]">
			<main class="jluxe-checkout-panel">
				<?php if ( $checkout->get_checkout_fields() ) : ?>
					<?php do_action( 'woocommerce_checkout_before_customer_details' ); ?>
					<?php if ( function_exists( 'jluxe_render_address_selector' ) ) { jluxe_render_address_selector(); } ?>
					<div id="customer_details">
						<?php do_action( 'woocommerce_checkout_billing' ); ?>
						<?php do_action( 'woocommerce_checkout_shipping' ); ?>
					</div>
					<?php do_action( 'woocommerce_checkout_after_customer_details' ); ?>
				<?php endif; ?>

				<?php if ( function_exists( 'jluxe_render_checkout_shipping_fragment' ) ) : ?>
					<?php jluxe_render_checkout_shipping_fragment(); ?>
				<?php endif; ?>

				<div id="jluxe-payment-column">
					<?php woocommerce_checkout_payment(); ?>
				</div>
			</main>

			<aside class="jluxe-checkout-summary flex h-fit flex-col lg:sticky lg:top-24">
				<?php do_action( 'woocommerce_checkout_before_order_review_heading' ); ?>
				<?php $summary_heading = jluxe_cart_checkout_copy( 'checkout_summary_heading', 'خلاصه سفارش' ); ?>
				<?php if ( '' !== trim( $summary_heading ) ) : ?>
					<p class="jluxe-checkout-summary-title"><?php echo esc_html( $summary_heading ); ?></p>
				<?php endif; ?>
				<?php do_action( 'woocommerce_checkout_before_order_review' ); ?>
				<div id="order_review" class="woocommerce-checkout-review-order">
					<?php do_action( 'woocommerce_checkout_order_review' ); ?>
				</div>
				<?php do_action( 'woocommerce_checkout_after_order_review' ); ?>
				<div id="jluxe-payment-submit">
					<?php jluxe_render_payment_submit(); ?>
				</div>
			</aside>
		</div>
	</form>
</div>

<?php do_action( 'woocommerce_after_checkout_form', $checkout ); ?>

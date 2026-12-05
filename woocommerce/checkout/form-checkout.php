<?php
/**
 * فرم تسویه‌حساب — چیدمان دو ستونه (فرم اصلی راست، خلاصه‌ی سفارش چپ در
 * دسکتاپ، طبق dir="rtl"). همه‌ی اکشن‌های اصلی ووکامرس حفظ شدن؛ فقط
 * div-بندی/چیدمان تغییر کرده.
 *
 * @see woocommerce/templates/checkout/form-checkout.php (نسخه‌ی اصلی)
 * @version 9.4.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

do_action( 'woocommerce_before_checkout_form', $checkout );

if ( ! $checkout->is_registration_enabled() && $checkout->is_registration_required() && ! is_user_logged_in() ) {
	echo esc_html( apply_filters( 'woocommerce_checkout_must_be_logged_in_message', __( 'You must be logged in to checkout.', 'woocommerce' ) ) );
	return;
}

?>

<div data-jluxe-island="cart-checkout-action" data-route="checkout" data-cart-url="<?php echo esc_url( wc_get_cart_url() ); ?>" data-checkout-url="<?php echo esc_url( wc_get_checkout_url() ); ?>"></div>
<div class="mx-auto w-full max-w-[1320px] px-3 md:px-4 py-6" data-jluxe-journey-content data-route-content="checkout">
	<noscript><p class="woocommerce-info" role="status"><?php echo esc_html( jluxe_cart_checkout_copy( 'checkout_no_js_notice', 'جاوااسکریپت فعال نیست؛ فرم کامل به‌صورت یک‌صفحه‌ای نمایش داده شده است. پیش از ثبت سفارش، مبلغ را با دکمهٔ «به‌روزرسانی مبلغ» بررسی کنید.' ) ); ?></p></noscript>
	<form name="checkout" method="post" class="checkout woocommerce-checkout" data-jluxe-postcode-shortcuts action="<?php echo esc_url( wc_get_checkout_url() ); ?>" enctype="multipart/form-data" aria-label="<?php echo esc_attr__( 'Checkout', 'woocommerce' ); ?>">

		<div class="jluxe-checkout-layout grid gap-6 lg:grid-cols-[1fr_320px]">
			<div class="jluxe-checkout-panel">
				<?php if ( function_exists( 'jluxe_render_checkout_inline_login' ) ) { jluxe_render_checkout_inline_login(); } ?>
				<?php if ( $checkout->get_checkout_fields() ) : ?>
					<?php do_action( 'woocommerce_checkout_before_customer_details' ); ?>

					<?php if ( function_exists( 'jluxe_render_address_selector' ) ) { jluxe_render_address_selector(); } ?>

					<div id="customer_details">
						<?php do_action( 'woocommerce_checkout_billing' ); ?>
						<?php do_action( 'woocommerce_checkout_shipping' ); ?>
					</div>

					<?php do_action( 'woocommerce_checkout_after_customer_details' ); ?>
				<?php endif; ?>

					<?php
					/* Payment methods remain visible in the same form as the customer fields. */
					?>
				<div id="jluxe-payment-column">
					<?php woocommerce_checkout_payment(); ?>
				</div>
			</div>

			<div class="jluxe-checkout-summary flex h-fit flex-col lg:sticky lg:top-24">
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

					<?php /* The order summary and place-order button stay visible in this one-page form. */ ?>
				<div id="jluxe-payment-submit">
					<?php jluxe_render_payment_submit(); ?>
				</div>
			</div>
		</div>
	</form>
</div>

<?php do_action( 'woocommerce_after_checkout_form', $checkout ); ?>

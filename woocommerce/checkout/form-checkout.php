<?php
/** Zero-refresh four-stage checkout. WooCommerce still owns one native form and final submission. */

defined( 'ABSPATH' ) || exit;

do_action( 'woocommerce_before_checkout_form', $checkout );

if ( ! $checkout->is_registration_enabled() && $checkout->is_registration_required() && ! is_user_logged_in() ) {
	$jluxe_login_url = function_exists( 'wc_get_page_permalink' ) ? add_query_arg( 'redirect_to', function_exists( 'jluxe_checkout_current_url' ) ? jluxe_checkout_current_url() : wc_get_checkout_url(), wc_get_page_permalink( 'myaccount' ) ) : wp_login_url( function_exists( 'jluxe_checkout_current_url' ) ? jluxe_checkout_current_url() : wc_get_checkout_url() );
	?>
	<div class="mx-auto w-full max-w-[600px] px-4 py-12 text-center"><div class="flex flex-col items-center gap-4 rounded-2xl border border-border bg-surface p-6 sm:p-8"><h1 class="text-h3 font-bold text-foreground">برای تکمیل خرید وارد حساب کاربری شوید</h1><p class="text-body text-text-secondary">برای ثبت سفارش، لازم است ابتدا وارد حساب کاربری شوید.</p><div class="mt-2 flex w-full flex-col gap-3 sm:w-auto sm:flex-row"><a href="<?php echo esc_url( $jluxe_login_url ); ?>" class="jluxe-checkout-action-button jluxe-checkout-action-button--primary">ورود و ادامه خرید</a><a href="<?php echo esc_url( wc_get_cart_url() ); ?>" class="jluxe-checkout-action-button jluxe-checkout-action-button--secondary">بازگشت به سبد خرید</a></div></div></div>
	<?php
	return;
}

$jluxe_initial_step = isset( $_GET['step'] ) && is_scalar( $_GET['step'] ) ? sanitize_key( wp_unslash( (string) $_GET['step'] ) ) : 'address'; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
if ( ! in_array( $jluxe_initial_step, array( 'cart', 'address' ), true ) ) { $jluxe_initial_step = 'address'; }
jluxe_render_checkout_stepper( $jluxe_initial_step );
?>
<div class="mx-auto w-full max-w-[1320px] px-3 py-6 md:px-4" data-jluxe-checkout-root data-jluxe-initial-step="<?php echo esc_attr( $jluxe_initial_step ); ?>" data-jluxe-current-step="<?php echo esc_attr( $jluxe_initial_step ); ?>" data-jluxe-hide-shipping-summary="<?php echo ! empty( jluxe_get_setting( 'cart_checkout.checkout_show_summary_on_shipping', false ) ) ? '0' : '1'; ?>">
	<noscript>
		<p class="woocommerce-info" role="status"><?php echo esc_html( jluxe_cart_checkout_copy( 'checkout_no_js_notice', 'جاوااسکریپت فعال نیست؛ همهٔ مراحل در یک صفحه نمایش داده می‌شوند.' ) ); ?></p>
		<style>.jluxe-checkout-step-panel[hidden],.jluxe-checkout-step-actions[hidden]{display:block!important}.jluxe-checkout-step-panel{margin-block:1.5rem}.jluxe-checkout-step-actions{display:block!important}</style>
	</noscript>
	<form name="checkout" method="post" class="checkout woocommerce-checkout" action="<?php echo esc_url( wc_get_checkout_url() ); ?>" enctype="multipart/form-data" aria-label="<?php echo esc_attr__( 'Checkout', 'woocommerce' ); ?>">
		<div class="jluxe-checkout-layout grid gap-6 lg:grid-cols-[1fr_320px]">
			<div class="jluxe-checkout-panel">
				<section class="jluxe-checkout-step-panel" data-jluxe-step-panel="cart" aria-labelledby="jluxe-step-title-cart"<?php echo 'cart' === $jluxe_initial_step ? '' : ' hidden'; ?>>
					<h1 id="jluxe-step-title-cart" class="jluxe-checkout-step-title" tabindex="-1"><?php echo esc_html( jluxe_cart_checkout_required_copy( 'checkout_step_cart', 'سبد خرید' ) ); ?></h1>
					<?php jluxe_render_checkout_cart_stage(); ?>
				</section>

				<section class="jluxe-checkout-step-panel" data-jluxe-step-panel="address" aria-labelledby="jluxe-step-title-address"<?php echo 'address' === $jluxe_initial_step ? '' : ' hidden'; ?>>
					<h1 id="jluxe-step-title-address" class="jluxe-checkout-step-title" tabindex="-1"><?php echo esc_html( jluxe_cart_checkout_required_copy( 'checkout_step_address', 'اطلاعات و آدرس' ) ); ?></h1>
					<?php if ( $checkout->get_checkout_fields() ) : ?>
						<?php do_action( 'woocommerce_checkout_before_customer_details' ); ?>
						<?php if ( function_exists( 'jluxe_render_address_selector' ) ) { jluxe_render_address_selector(); } ?>
						<div id="customer_details">
							<?php do_action( 'woocommerce_checkout_billing' ); ?>
							<?php do_action( 'woocommerce_checkout_shipping' ); ?>
						</div>
						<?php do_action( 'woocommerce_checkout_after_customer_details' ); ?>
					<?php endif; ?>
				</section>

				<section class="jluxe-checkout-step-panel" data-jluxe-step-panel="shipping" aria-labelledby="jluxe-step-title-shipping" hidden>
					<h1 id="jluxe-step-title-shipping" class="jluxe-checkout-step-title" tabindex="-1"><?php echo esc_html( jluxe_cart_checkout_required_copy( 'checkout_step_shipping', 'روش ارسال' ) ); ?></h1>
					<div class="jluxe-checkout-step-summary" data-jluxe-address-summary><span data-jluxe-address-summary-text>نشانی تحویل</span><button type="button" data-jluxe-step-go="address">ویرایش</button></div>
					<?php if ( function_exists( 'jluxe_render_checkout_shipping_fragment' ) ) { jluxe_render_checkout_shipping_fragment(); } ?>
					<div class="jluxe-checkout-step-postcode" data-jluxe-postcode-mirror-wrap hidden><label for="jluxe-step-postcode">کد پستی</label><p class="jluxe-checkout-postcode-hint">برای ارسال پستی الزامی است.</p><input id="jluxe-step-postcode" type="text" inputmode="numeric" autocomplete="postal-code" placeholder="برای ارسال پستی الزامی است" data-jluxe-postcode-mirror /></div><div class="jluxe-checkout-step-postcode-summary" data-jluxe-postcode-summary hidden><span>کد پستی: <strong data-jluxe-postcode-summary-value></strong></span><button type="button" data-jluxe-postcode-edit>ویرایش کد پستی</button></div>
					<?php if ( function_exists( 'jluxe_render_gift_wrap_box' ) ) { jluxe_render_gift_wrap_box(); } ?>
				</section>

				<section class="jluxe-checkout-step-panel" data-jluxe-step-panel="payment" aria-labelledby="jluxe-step-title-payment" hidden>
					<h1 id="jluxe-step-title-payment" class="jluxe-checkout-step-title" tabindex="-1"><?php echo esc_html( jluxe_cart_checkout_required_copy( 'checkout_step_payment', 'نحوه پرداخت' ) ); ?></h1>
					<div class="jluxe-checkout-step-summary"><div class="jluxe-checkout-step-summary__row"><span data-jluxe-address-summary-text>نشانی تحویل</span><button type="button" data-jluxe-step-go="address">ویرایش آدرس</button></div><div class="jluxe-checkout-step-summary__row"><span data-jluxe-shipping-summary-text>روش ارسال</span><button type="button" data-jluxe-step-go="shipping">ویرایش ارسال</button></div></div>
					<div id="jluxe-payment-column"><?php woocommerce_checkout_payment(); ?></div>
				</section>
			</div>

			<aside class="jluxe-checkout-summary flex h-fit flex-col lg:sticky lg:top-24">
				<?php do_action( 'woocommerce_checkout_before_order_review_heading' ); ?>
				<?php $summary_heading = jluxe_cart_checkout_copy( 'checkout_summary_heading', 'خلاصه سفارش' ); ?>
				<?php if ( '' !== trim( $summary_heading ) ) : ?><p class="jluxe-checkout-summary-title"><?php echo esc_html( $summary_heading ); ?></p><?php endif; ?>
				<?php do_action( 'woocommerce_checkout_before_order_review' ); ?>
				<div id="order_review" class="woocommerce-checkout-review-order"><?php do_action( 'woocommerce_checkout_order_review' ); ?></div>
				<?php do_action( 'woocommerce_checkout_after_order_review' ); ?>
				<div class="jluxe-mobile-step-total" data-jluxe-mobile-step-total><span><?php echo esc_html( jluxe_cart_checkout_required_copy( 'cart_total_label', 'مبلغ قابل پرداخت' ) ); ?></span><strong data-jluxe-step-total><?php wc_cart_totals_order_total_html(); ?></strong></div>
				<div class="jluxe-checkout-step-actions" data-jluxe-step-actions="cart"<?php echo 'cart' === $jluxe_initial_step ? '' : ' hidden'; ?>><a href="<?php echo esc_url( home_url( '/' ) ); ?>" class="jluxe-checkout-action-button jluxe-checkout-action-button--secondary"><?php echo esc_html( jluxe_cart_checkout_required_copy( 'cart_return_to_store', 'بازگشت به فروشگاه' ) ); ?></a><button type="button" data-jluxe-step-next="address" class="jluxe-checkout-action-button jluxe-checkout-action-button--primary">ادامه — ورود اطلاعات</button></div>
				<div class="jluxe-checkout-step-actions" data-jluxe-step-actions="address"<?php echo 'address' === $jluxe_initial_step ? '' : ' hidden'; ?>><button type="button" data-jluxe-step-back-to="cart" class="jluxe-checkout-action-button jluxe-checkout-action-button--secondary"><?php echo esc_html( jluxe_cart_checkout_required_copy( 'checkout_back_to_cart_button', 'بازگشت به سبد خرید' ) ); ?></button><button type="button" data-jluxe-step-next="shipping" class="jluxe-checkout-action-button jluxe-checkout-action-button--primary">ادامه — انتخاب روش ارسال</button></div>
				<div class="jluxe-checkout-step-actions" data-jluxe-step-actions="shipping" hidden><button type="button" data-jluxe-step-back-to="address" class="jluxe-checkout-action-button jluxe-checkout-action-button--secondary"><?php echo esc_html( jluxe_cart_checkout_required_copy( 'checkout_back_button', 'بازگشت به مرحله قبل' ) ); ?></button><button type="button" data-jluxe-step-next="payment" class="jluxe-checkout-action-button jluxe-checkout-action-button--primary">ادامه — نحوه پرداخت</button></div>
				<div id="jluxe-payment-submit" data-jluxe-step-actions="payment" hidden><?php jluxe_render_payment_submit(); ?></div>
			</aside>
		</div>
	</form>
</div>
<?php do_action( 'woocommerce_after_checkout_form', $checkout ); ?>

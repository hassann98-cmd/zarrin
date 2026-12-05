<?php
/**
 * صفحه‌ی سبد خرید — بازطراحی‌شده مطابق ظاهر تأییدشده‌ی CartCheckout.tsx،
 * ولی کاملاً روی داده‌ی واقعی WC()->cart. تمام هوک‌ها/اکشن‌های اصلی قالب
 * ووکامرس حفظ شدن (سازگاری با افزونه‌ها/اسکریپت AJAX سبد).
 *
 * ترتیب DOM عمدیه: محصول (فرزند اول) → جمع قیمت (دوم) → تعداد (سوم). در
 * dir="rtl" با CSS Grid معمولی (نه row-reverse)، فرزند اول سمت راست
 * می‌شینه — یعنی دقیقاً «محصول → جمع قیمت → تعداد» از راست به چپ، بدون
 * جابه‌جایی دستی بعدی.
 *
 * @see woocommerce/templates/cart/cart.php (نسخه‌ی اصلی)
 * @version 11.2.0
 */

defined( 'ABSPATH' ) || exit;

do_action( 'woocommerce_before_cart' );
?>
<div data-jluxe-island="cart-checkout-action" data-route="cart" data-cart-url="<?php echo esc_url( wc_get_cart_url() ); ?>" data-checkout-url="<?php echo esc_url( wc_get_checkout_url() ); ?>"></div>
<div class="mx-auto w-full max-w-[1320px] px-3 md:px-4 py-6" data-jluxe-cart-page-content data-jluxe-journey-content data-route-content="cart">
	<?php $cart_title = jluxe_cart_checkout_copy( 'cart_page_title', 'سبد خرید' ); ?>
	<?php if ( '' !== trim( $cart_title ) ) : ?>
		<h1 class="mb-6 text-h2 text-foreground"><?php echo esc_html( $cart_title ); ?></h1>
	<?php endif; ?>

	<div class="grid gap-6 lg:grid-cols-[1fr_320px]">
		<div>
			<form class="woocommerce-cart-form" action="<?php echo esc_url( wc_get_cart_url() ); ?>" method="post">
				<?php do_action( 'woocommerce_before_cart_table' ); ?>

				<div class="overflow-hidden rounded-2xl border border-border">
					<div class="hidden items-center gap-4 border-b border-border bg-muted/60 p-4 text-label text-text-secondary sm:grid sm:grid-cols-[1fr_8rem_8rem]">
						<span><?php echo esc_html( jluxe_cart_checkout_copy( 'cart_column_product', 'محصول' ) ); ?></span>
						<span class="text-center"><?php echo esc_html( jluxe_cart_checkout_copy( 'cart_column_total', 'جمع قیمت' ) ); ?></span>
						<span class="text-center"><?php echo esc_html( jluxe_cart_checkout_copy( 'cart_column_quantity', 'تعداد' ) ); ?></span>
					</div>

					<div class="divide-y divide-border">
						<?php do_action( 'woocommerce_before_cart_contents' ); ?>

						<?php
						foreach ( WC()->cart->get_cart() as $cart_item_key => $cart_item ) {
							$_product   = apply_filters( 'woocommerce_cart_item_product', $cart_item['data'], $cart_item, $cart_item_key );
							$product_id = apply_filters( 'woocommerce_cart_item_product_id', $cart_item['product_id'], $cart_item, $cart_item_key );
							$visible    = apply_filters( 'woocommerce_cart_item_visible', true, $cart_item, $cart_item_key );

							if ( ! ( $_product instanceof WC_Product && $_product->exists() && $cart_item['quantity'] > 0 && $visible ) ) {
								continue;
							}

							$cart_item_name    = method_exists( WC()->cart, 'get_item_product_name' )
								? WC()->cart->get_item_product_name( $cart_item, $_product )
								: $_product->get_name();
							$product_name      = apply_filters( 'woocommerce_cart_item_name', $cart_item_name, $cart_item, $cart_item_key );
							$product_permalink = apply_filters( 'woocommerce_cart_item_permalink', $_product->is_visible() ? $_product->get_permalink( $cart_item ) : '', $cart_item, $cart_item_key );
							$thumbnail         = apply_filters( 'woocommerce_cart_item_thumbnail', $_product->get_image( 'thumbnail' ), $cart_item, $cart_item_key );

							if ( $_product->is_sold_individually() ) {
								$min_quantity = 1;
								$max_quantity = 1;
							} else {
								$min_quantity = 0;
								$max_quantity = $_product->get_max_purchase_quantity();
							}
							?>
							<div class="woocommerce-cart-form__cart-item <?php echo esc_attr( apply_filters( 'woocommerce_cart_item_class', 'cart_item', $cart_item, $cart_item_key ) ); ?> flex flex-col gap-4 p-4 sm:grid sm:grid-cols-[1fr_8rem_8rem] sm:items-center sm:gap-4" data-jluxe-cart-item-key="<?php echo esc_attr( $cart_item_key ); ?>">

								<div class="flex items-center gap-3" data-title="<?php echo esc_attr( jluxe_cart_checkout_copy( 'cart_column_product', 'محصول' ) ); ?>">
									<?php
									echo apply_filters( // phpcs:ignore
										'woocommerce_cart_item_remove_link',
										sprintf(
											'<a role="button" href="%s" class="jluxe-remove-item order-last flex size-8 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-error/10 hover:text-error" aria-label="%s" data-product_id="%s" data-product_sku="%s" data-jluxe-cart-remove><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg></a>',
											esc_url( wc_get_cart_remove_url( $cart_item_key ) ),
											esc_attr( jluxe_cart_checkout_required_copy( 'cart_remove_item', 'حذف محصول از سبد خرید' ) ),
											esc_attr( $product_id ),
											esc_attr( $_product->get_sku() )
										),
										$cart_item_key
									);
									?>
									<a href="<?php echo esc_url( $product_permalink ); ?>" class="jluxe-cart-item-thumbnail size-16 shrink-0 overflow-hidden rounded-xl border border-border">
										<?php echo $thumbnail; // phpcs:ignore ?>
									</a>
									<div class="min-w-0">
										<a href="<?php echo esc_url( $product_permalink ); ?>" class="line-clamp-2 text-small font-medium text-foreground hover:text-primary">
											<?php echo wp_kses_post( $product_name ); ?>
										</a>
										<div class="mt-1 text-caption text-text-muted"><?php echo wc_get_formatted_cart_item_data( $cart_item ); // phpcs:ignore ?></div>
										<div class="mt-1 text-small font-medium text-foreground sm:hidden" data-jluxe-cart-item-total>
											<?php echo apply_filters( 'woocommerce_cart_item_subtotal', WC()->cart->get_product_subtotal( $_product, $cart_item['quantity'] ), $cart_item, $cart_item_key ); // phpcs:ignore ?>
										</div>
									</div>
								</div>

								<div class="hidden text-center text-small font-medium text-foreground sm:block" data-title="<?php echo esc_attr( jluxe_cart_checkout_copy( 'cart_column_total', 'جمع قیمت' ) ); ?>" data-jluxe-cart-item-total>
									<?php echo apply_filters( 'woocommerce_cart_item_subtotal', WC()->cart->get_product_subtotal( $_product, $cart_item['quantity'] ), $cart_item, $cart_item_key ); // phpcs:ignore ?>
								</div>

								<div class="flex justify-end sm:justify-self-end" data-title="<?php echo esc_attr( jluxe_cart_checkout_copy( 'cart_column_quantity', 'تعداد' ) ); ?>">
									<?php
									echo apply_filters( // phpcs:ignore
										'woocommerce_cart_item_quantity',
										woocommerce_quantity_input(
											array(
												'input_name'   => "cart[{$cart_item_key}][qty]",
												'input_value'  => $cart_item['quantity'],
												'max_value'    => $max_quantity,
												'min_value'    => $min_quantity,
												'product_name' => $product_name,
											),
											$_product,
											false
										),
										$cart_item_key,
										$cart_item
									);
									?>
								</div>
							</div>
							<?php
						}
						?>

						<?php do_action( 'woocommerce_cart_contents' ); ?>
					</div>
				</div>

				<div class="mt-4 flex flex-wrap items-center gap-3">
					<?php if ( wc_coupons_enabled() && jluxe_cart_checkout_option( 'show_cart_coupon', true ) ) : ?>
						<details class="jluxe-cart-coupon w-full">
							<summary><?php echo esc_html( jluxe_cart_checkout_required_copy( 'cart_coupon_toggle', 'کد تخفیف دارید؟' ) ); ?></summary>
							<div class="jluxe-cart-coupon__form">
								<label for="coupon_code" class="screen-reader-text"><?php echo esc_html( jluxe_cart_checkout_required_copy( 'cart_coupon_label', 'کد تخفیف' ) ); ?></label>
								<input type="text" name="coupon_code" id="coupon_code" value="" autocomplete="off" placeholder="<?php echo esc_attr( jluxe_cart_checkout_copy( 'cart_coupon_placeholder', 'کد تخفیف' ) ); ?>" />
								<button type="submit" class="h-11 shrink-0 rounded-lg border border-border px-4 text-button text-foreground transition-colors hover:bg-muted" name="apply_coupon" value="<?php echo esc_attr( jluxe_cart_checkout_required_copy( 'cart_coupon_apply', 'اعمال تخفیف' ) ); ?>"><?php echo esc_html( jluxe_cart_checkout_required_copy( 'cart_coupon_apply', 'اعمال تخفیف' ) ); ?></button>
								<?php do_action( 'woocommerce_cart_coupon' ); ?>
							</div>
						</details>
					<?php endif; ?>

					<button type="submit" class="sr-only" name="update_cart" value="<?php echo esc_attr( jluxe_cart_checkout_required_copy( 'cart_update_button', 'بروزرسانی سبد خرید' ) ); ?>"><?php echo esc_html( jluxe_cart_checkout_required_copy( 'cart_update_button', 'بروزرسانی سبد خرید' ) ); ?></button>
					<?php do_action( 'woocommerce_cart_actions' ); ?>
					<?php wp_nonce_field( 'woocommerce-cart', 'woocommerce-cart-nonce' ); ?>
				</div>

				<?php do_action( 'woocommerce_after_cart_table' ); ?>
			</form>
		</div>

		<div class="flex h-fit flex-col gap-3 rounded-2xl border border-border p-5 lg:sticky lg:top-24">
			<?php do_action( 'woocommerce_before_cart_collaterals' ); ?>
			<?php
				/**
				 * @hooked woocommerce_cross_sell_display
				 * @hooked woocommerce_cart_totals - 10
				 */
				do_action( 'woocommerce_cart_collaterals' );
			?>
		</div>
	</div>
</div>

<?php do_action( 'woocommerce_after_cart' ); ?>

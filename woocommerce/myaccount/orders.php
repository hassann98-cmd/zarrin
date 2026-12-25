<?php
/**
 * لیست سفارش‌های «حساب کاربری» — جایگزینِ جدول پیش‌فرض ووکامرس با کارت‌های
 * لمسی، مطابق طرح مرجع (jluxe.ir/account، بخش سفارش‌ها). داده‌ها همگی از
 * همون متغیرهایی میان که خودِ WC_Shortcode_My_Account::orders() قبل از
 * include این فایل ست می‌کنه ($customer_orders/$has_orders/$current_page) —
 * نه کوئری جدا، تا فیلتر/pagination اصلیِ ووکامرس دست‌نخورده بمونه.
 *
 * @see woocommerce/templates/myaccount/orders.php (نسخه‌ی اصلی)

 * @version 9.5.0
 */

defined( 'ABSPATH' ) || exit;

do_action( 'woocommerce_before_account_orders', $has_orders );
?>

<?php if ( $has_orders ) : ?>

	<div class="flex flex-col gap-3">
		<?php foreach ( $customer_orders->orders as $customer_order ) :
			$order         = wc_get_order( $customer_order ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
			if ( ! $order ) { continue; }
			$status        = $order->get_status();
			$status_label  = function_exists( 'jluxe_get_order_display_status_label' ) ? jluxe_get_order_display_status_label( $order ) : wc_get_order_status_name( $status );
			$date_created  = $order->get_date_created();
			$jalali_date   = ( $date_created && function_exists( 'jluxe_gregorian_timestamp_to_jalali_string' ) )
				? jluxe_gregorian_timestamp_to_jalali_string( $date_created->getTimestamp(), 'Y/m/d' )
				: ( $date_created ? wc_format_datetime( $date_created ) : '' );
			$status_color  = in_array( $status, array( 'cancelled', 'failed', 'refunded' ), true )
				? 'text-text-secondary'
				: ( 'completed' === $status ? 'text-success' : 'text-primary' );
			$status_icon_background = in_array( $status, array( 'cancelled', 'failed', 'refunded' ), true )
				? 'bg-muted'
				: ( 'completed' === $status ? 'bg-success/10' : 'bg-primary/10' );
			?>
			<div class="rounded-2xl border border-border bg-surface">
			<a
				href="<?php echo esc_url( $order->get_view_order_url() ); ?>"
				aria-label="<?php echo esc_attr( sprintf( __( 'View order number %s', 'woocommerce' ), $order->get_order_number() ) ); ?>"
				class="flex items-center justify-between gap-3 rounded-2xl p-4 transition-colors hover:border-primary/30"
			>
				<div class="flex min-w-0 items-center gap-3">
					<span class="grid size-11 shrink-0 place-items-center rounded-xl <?php echo esc_attr( $status_icon_background . ' ' . $status_color ); ?>">
						<svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 7.3 12 12l-8.5-4.7"/><path d="M12 22V12"/><path d="m20.5 7.3-8.4-4.6a1 1 0 0 0-1 0L3 7.3"/><path d="M3 7.3v9.4a1 1 0 0 0 .5.9l8 4.5a1 1 0 0 0 1 0l8-4.5a1 1 0 0 0 .5-.9V7.3"/></svg>
					</span>
					<div class="min-w-0">
						<p class="truncate text-small font-bold text-foreground"><?php echo wp_kses_post( $order->get_formatted_order_total() ); ?></p>
						<p class="text-caption text-text-secondary" dir="ltr">#<?php echo esc_html( jluxe_fa_digits( $order->get_order_number() ) ); ?></p>
					</div>
				</div>
				<div class="shrink-0 text-left">
					<p class="text-small font-bold <?php echo esc_attr( $status_color ); ?>"><?php echo esc_html( $status_label ); ?></p>
					<p class="text-caption text-text-secondary"><?php echo esc_html( $jalali_date ); ?></p>
				</div>
			</a>
			<?php
			$timeline = function_exists( 'jluxe_build_timeline_data' ) ? jluxe_build_timeline_data( $order ) : array();
			$tracking = function_exists( 'jluxe_get_tracking_info' ) ? jluxe_get_tracking_info( $order ) : array();
			?>
			<?php if ( ! empty( $timeline['steps'] ) && ! empty( $timeline['current_step'] ) && ! in_array( $status, array( 'cancelled', 'refunded' ), true ) ) : ?>
				<div class="jluxe-account-order-progress" aria-label="روند سفارش">
					<?php foreach ( $timeline['steps'] as $step ) : ?>
						<span class="jluxe-account-order-progress__step <?php echo ! empty( $step['done'] ) ? 'is-done' : ( ! empty( $step['active'] ) ? 'is-active' : '' ); ?>"><i aria-hidden="true"></i><small><?php echo esc_html( $step['label'] ); ?></small></span>
					<?php endforeach; ?>
				</div>
			<?php endif; ?>
			<?php if ( ! empty( $tracking['tracking_code'] ) ) : ?>
				<div class="jluxe-account-order-tracking"><span><?php echo esc_html( $tracking['shipping_company'] ?: 'شرکت حمل' ); ?></span><b dir="ltr"><?php echo esc_html( jluxe_convert_digits_to_en( $tracking['tracking_code'] ) ); ?></b><button type="button" class="jluxe-copy-tracking" data-copy-tracking="<?php echo esc_attr( jluxe_convert_digits_to_en( $tracking['tracking_code'] ) ); ?>">کپی کد</button></div>
			<?php endif; ?>
			<?php jluxe_render_customer_order_actions( $order ); ?>
			</div>
		<?php endforeach; ?>
	</div>

	<?php do_action( 'woocommerce_before_account_orders_pagination' ); ?>

	<?php if ( 1 < $customer_orders->max_num_pages ) : ?>
		<div class="mt-4 flex items-center justify-between gap-3">
			<?php if ( 1 !== $current_page ) : ?>
				<a class="flex h-11 items-center justify-center rounded-xl border border-border px-5 text-button font-medium text-foreground transition-colors hover:bg-muted" href="<?php echo esc_url( wc_get_endpoint_url( 'orders', $current_page - 1 ) ); ?>">صفحه قبل</a>
			<?php else : ?>
				<span></span>
			<?php endif; ?>

			<?php if ( intval( $customer_orders->max_num_pages ) !== $current_page ) : ?>
				<a class="flex h-11 items-center justify-center rounded-xl border border-border px-5 text-button font-medium text-foreground transition-colors hover:bg-muted" href="<?php echo esc_url( wc_get_endpoint_url( 'orders', $current_page + 1 ) ); ?>">صفحه بعد</a>
			<?php endif; ?>
		</div>
	<?php endif; ?>

<?php else : ?>

	<div class="flex flex-col items-center gap-3 rounded-2xl border border-border bg-surface py-14 text-center">
		<span class="grid size-14 place-items-center rounded-2xl bg-muted text-text-muted/60">
			<svg class="size-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 7.3 12 12l-8.5-4.7"/><path d="M12 22V12"/><path d="m20.5 7.3-8.4-4.6a1 1 0 0 0-1 0L3 7.3"/><path d="M3 7.3v9.4a1 1 0 0 0 .5.9l8 4.5a1 1 0 0 0 1 0l8-4.5a1 1 0 0 0 .5-.9V7.3"/></svg>
		</span>
		<p class="text-small font-bold text-foreground">هنوز سفارشی ثبت نکرده‌اید</p>
		<a href="<?php echo esc_url( apply_filters( 'woocommerce_return_to_shop_redirect', wc_get_page_permalink( 'shop' ) ) ); ?>" class="mt-1 rounded-xl bg-primary px-5 py-2.5 text-caption font-bold text-primary-foreground transition-all hover:bg-primary-hover active:scale-95">
			مشاهده فروشگاه
		</a>
	</div>

<?php endif; ?>

<?php do_action( 'woocommerce_after_account_orders', $has_orders ); ?>

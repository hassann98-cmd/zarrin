<?php
/**
 * سایدبار «حساب کاربری» — بازنویسیِ کامل قالب پیش‌فرض ووکامرس (نه پچ CSS)،
 * چون طرح مرجع (jluxe.ir/account) یک کارت پروفایل + آیتم‌های آیکون‌دار
 * داره که با <ul><li> ساده‌ی خودِ ووکامرس قابل ساخت نیست.
 *
 * آیتم‌ها همچنان از wc_get_account_menu_items() واقعی میان (نه هاردکد)،
 * پس اگر افزونه‌ای بعداً endpoint جدید اضافه/کم کنه، سایدبار خودش همگام
 * می‌مونه — فقط آیکونش fallback عمومی می‌گیره.

 * @version 9.3.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$jluxe_account_icons = array(
	'home'            => '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
	'dashboard'       => '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
	'orders'          => '<path d="M20.5 7.3 12 12l-8.5-4.7"/><path d="M12 22V12"/><path d="m20.5 7.3-8.4-4.6a1 1 0 0 0-1 0L3 7.3"/><path d="M3 7.3v9.4a1 1 0 0 0 .5.9l8 4.5a1 1 0 0 0 1 0l8-4.5a1 1 0 0 0 .5-.9V7.3"/>',
	'downloads'       => '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/>',
	'edit-address'    => '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
	'payment-methods' => '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
	'woo-wallet'     => '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 9h18M16 14h2"/><path d="M5 6V4h12v2"/>',
	'wallet'         => '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 9h18M16 14h2"/><path d="M5 6V4h12v2"/>',
	'jluxe-wallet'   => '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 9h18M16 14h2"/><path d="M5 6V4h12v2"/>',
	'edit-account'    => '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
	'customer-logout' => '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
);

$jluxe_current_user = wp_get_current_user();
$jluxe_unpaid_orders_count = function_exists( 'jluxe_get_customer_unpaid_orders' ) ? count( jluxe_get_customer_unpaid_orders( (int) $jluxe_current_user->ID, 20 ) ) : 0;
$jluxe_account_phone = '';
if ( empty( $jluxe_current_user->user_email ) && function_exists( 'jluxe_checkout_identity_phone_from_meta' ) ) {
	$jluxe_account_phone = jluxe_checkout_identity_phone_from_meta(
		get_user_meta( $jluxe_current_user->ID, 'jluxe_phone', true ),
		get_user_meta( $jluxe_current_user->ID, 'billing_phone', true )
	);
}

do_action( 'woocommerce_before_account_navigation' );
?>

<nav class="jluxe-account-nav woocommerce-MyAccount-navigation" style="width:100%;float:none" aria-label="<?php esc_html_e( 'Account pages', 'woocommerce' ); ?>">
	<div class="mb-4 flex items-center gap-3 rounded-2xl border border-border bg-surface p-4">
		<?php echo get_avatar( $jluxe_current_user->ID, 44, '', '', array( 'class' => 'rounded-full' ) ); ?>
		<div class="min-w-0">
			<p class="truncate text-small font-bold text-foreground"><?php echo esc_html( $jluxe_current_user->display_name ); ?></p>
			<?php if ( ! empty( $jluxe_current_user->user_email ) ) : ?>
				<p class="truncate text-caption text-text-secondary" dir="ltr"><?php echo esc_html( $jluxe_current_user->user_email ); ?></p>
			<?php elseif ( '' !== $jluxe_account_phone ) : ?>
				<p class="truncate text-caption text-text-secondary" dir="ltr"><?php echo esc_html( jluxe_fa_digits( $jluxe_account_phone ) ); ?></p>
			<?php endif; ?>
		</div>
	</div>

	<ul class="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-2">
		<li class="jluxe-account-home-item mb-1">
			<a href="<?php echo esc_url( jluxe_account_home_url() ); ?>" class="jluxe-account-home-link group flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-3 text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5">
				<span class="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
					<svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><?php echo $jluxe_account_icons['home']; ?></svg>
				</span>
				<span class="min-w-0 flex-1">
					<strong class="block text-small font-bold">صفحهٔ اصلی</strong>
				</span>
				<svg class="size-4 shrink-0 text-text-muted transition-colors group-hover:text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
			</a>
		</li>
		<?php foreach ( wc_get_account_menu_items() as $endpoint => $label ) :
			$is_current = wc_is_current_account_menu_item( $endpoint );
			$icon_path  = $jluxe_account_icons[ $endpoint ] ?? '<circle cx="12" cy="12" r="8"/>';
			?>
			<li class="<?php echo esc_attr( wc_get_account_menu_item_classes( $endpoint ) ); ?>">
				<a
					href="<?php echo esc_url( in_array( $endpoint, array( 'dashboard', 'orders' ), true ) ? jluxe_route_url( $endpoint ) : wc_get_account_endpoint_url( $endpoint ) ); ?>"
					<?php echo $is_current ? 'aria-current="page"' : ''; ?>
					class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-small font-medium transition-colors <?php echo $is_current ? 'border border-foreground/20 bg-foreground/5 text-foreground font-bold' : 'text-text-secondary hover:bg-muted hover:text-foreground'; ?>"
				>
					<svg class="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><?php echo $icon_path; ?></svg>
					<span class="jluxe-account-nav__label"><?php echo esc_html( $label ); ?></span>
					<?php if ( 'orders' === $endpoint && $jluxe_unpaid_orders_count > 0 ) : ?><span class="jluxe-account-nav__badge" aria-label="<?php echo esc_attr( sprintf( 'سفارش پرداخت‌نشده: %d', $jluxe_unpaid_orders_count ) ); ?>"><?php echo esc_html( jluxe_fa_digits( (string) $jluxe_unpaid_orders_count ) ); ?></span><?php endif; ?>
				</a>
			</li>
		<?php endforeach; ?>
	</ul>
</nav>

<?php do_action( 'woocommerce_after_account_navigation' ); ?>

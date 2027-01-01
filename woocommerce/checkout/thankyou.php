<?php
/**
 * صفحه‌ی «پایان خرید» — با داده‌ی واقعی سفارش (order number/total/status
 * واقعی از WC_Order). این تنها زمانی رندر می‌شه که ووکامرس واقعاً سفارش
 * رو ساخته باشه؛ هیچ صفحه‌ی موفقیت جعلی قبل از ساخته‌شدن سفارش وجود
 * نداره.
 *
 * @see woocommerce/templates/checkout/thankyou.php (نسخه‌ی اصلی)
 * @version 11.2.0
 * @var WC_Order|false $order
 *
 * صفحه فقط از اطلاعات واقعی WC_Order استفاده می‌کند: شماره و مبلغِ سفارش،
 * اقلام با واحد پول خود سفارش، نشانیِ ثبت‌شده (اگر موجود باشد) و لینکِ
 * پیگیری. وضعیتِ پرداخت ناموفق جدا نمایش داده می‌شود و وعدهٔ زمانِ ارسال
 * یا پیامکِ رهگیریِ تأییدنشده‌ای ساخته نمی‌شود.
 */

defined( 'ABSPATH' ) || exit;

if ( $order && ! $order->has_status( array( 'pending', 'on-hold', 'refunded' ) ) ) {
	$jluxe_stepper_result = $order->has_status( 'failed' ) ? 'failed' : ( $order->has_status( 'cancelled' ) ? 'cancelled' : 'success' );
	jluxe_render_checkout_stepper( 'done', $jluxe_stepper_result );
}

if ( $order && ! $order->has_status( 'failed' ) ) {
	$jluxe_ty_contact = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings()['contact'] : array();
	$jluxe_ty_phone   = $jluxe_ty_contact['phone'] ?? '';
	$jluxe_ty_items   = $order->get_items();
	$jluxe_ty_has_shipping_address = (bool) array_filter( $order->get_address( 'shipping' ) );
	$jluxe_ty_address = $jluxe_ty_has_shipping_address ? $order->get_formatted_shipping_address() : $order->get_formatted_billing_address();
	$jluxe_ty_date_created = $order->get_date_created();
	$jluxe_ty_date = ( $jluxe_ty_date_created && function_exists( 'jluxe_gregorian_timestamp_to_jalali_string' ) )
		? jluxe_gregorian_timestamp_to_jalali_string( $jluxe_ty_date_created->getTimestamp(), 'Y/m/d' )
		: ( $jluxe_ty_date_created ? jluxe_fa_digits( wc_format_datetime( $jluxe_ty_date_created ) ) : '' );
	// P1 (audit): a pending/on-hold order is NOT a confirmed payment — the
	// celebration hero would mislead the customer. Those orders get a
	// neutral "awaiting confirmation" state instead.
	$jluxe_ty_pending_payable = $order->has_status( 'pending' ) && $order->needs_payment();
	$jluxe_ty_on_hold = $order->has_status( 'on-hold' );
	$jluxe_ty_awaiting  = $jluxe_ty_pending_payable || $jluxe_ty_on_hold;
	$jluxe_ty_cancelled = $order->has_status( 'cancelled' );
	$jluxe_ty_refunded  = $order->has_status( 'refunded' );

	// کارت‌های اعتمادِ همون بخشِ فوتر (footer.feature_cards) — طبقِ اصلِ
	// «تکرار نکن»، به‌جایِ تعریفِ دوباره‌ی متنِ ارسال/پشتیبانی/امنیت اینجا.
	$jluxe_ty_trust_cards = array_filter(
		function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings()['footer']['feature_cards'] : array(),
		fn( $c ) => ! empty( $c['enabled'] )
	);
	// feature_cards دیفالت از کلیدِ badge-percent استفاده می‌کنه که توی
	// مجموعه‌ی مشترکِ jluxe_nav_icon_svg نیست (فقط «percent» ساده هست) —
	// این نگاشتِ کوچیک همون‌جا رو پوشش می‌ده، بدونِ اضافه‌کردنِ یک آیکونِ
	// جدید به یک مجموعه‌ی مشترکِ دیگه فقط برایِ یک صفحه.
	$jluxe_ty_icon_alias = array( 'badge-percent' => 'percent' );
}
?>

<div class="mx-auto w-full max-w-[760px] px-4 py-6">
	<?php if ( $order ) : ?>
		<?php do_action( 'woocommerce_before_thankyou', $order->get_id() ); ?>

		<?php if ( is_user_logged_in() && (int) $order->get_customer_id() === get_current_user_id() && 'yes' === $order->get_meta( '_jluxe_welcome_auto_account' ) ) : ?>
			<?php
			$jluxe_ty_welcome_phone = (string) $order->get_billing_phone();
			$jluxe_ty_normalized_phone = function_exists( 'jluxe_normalize_phone' ) ? jluxe_normalize_phone( $jluxe_ty_welcome_phone ) : '';
			if ( '' !== $jluxe_ty_normalized_phone ) $jluxe_ty_welcome_phone = '0' . $jluxe_ty_normalized_phone;
			?>
			<aside class="jluxe-account-banner jluxe-account-banner--welcome" data-jluxe-auto-account-welcome role="status">
				<div class="jluxe-account-banner__head">
					<span class="jluxe-account-banner__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>
					<strong class="jluxe-account-banner__title">حساب کاربری شما ساخته شد</strong>
				</div>
				<p class="jluxe-account-banner__text">حساب کاربری شما به‌صورت خودکار با شماره موبایل <bdi dir="ltr" class="font-bold"><?php echo esc_html( jluxe_fa_digits( $jluxe_ty_welcome_phone ) ); ?></bdi> ساخته شد. از این پس با ورود پیامکی به همهٔ سفارش‌ها، پیگیری و آدرس‌های ذخیره‌شدهٔ خود دسترسی دارید.</p>
			</aside>
		<?php endif; ?>

		<?php if ( ! is_user_logged_in() && 'yes' === $order->get_meta( '_jluxe_phone_account_otp_required' ) ) : ?>
			<?php
			$jluxe_ty_login_return = function_exists( 'jluxe_checkout_current_url' ) ? jluxe_checkout_current_url() : $order->get_checkout_order_received_url();
			$jluxe_ty_login_url = add_query_arg( 'redirect_to', $jluxe_ty_login_return, wc_get_page_permalink( 'myaccount' ) );
			?>
			<aside class="jluxe-account-banner jluxe-account-banner--otp" data-jluxe-order-otp-guidance role="status">
				<div class="jluxe-account-banner__head">
					<span class="jluxe-account-banner__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M9.5 7.5h5M10 17h4"/></svg></span>
					<strong class="jluxe-account-banner__title">ورود امن به حساب کاربری</strong>
				</div>
				<p class="jluxe-account-banner__text">برای این شماره موبایل قبلاً حساب کاربری ثبت شده است. برای مشاهده و مدیریت یکجای این سفارش در کنار سفارش‌های قبلی، با کد پیامکی وارد شوید.</p>
				<a class="jluxe-pending-button jluxe-pending-button--primary jluxe-account-banner__action" href="<?php echo esc_url( $jluxe_ty_login_url ); ?>">ورود پیامکی به حساب کاربری</a>
			</aside>
		<?php endif; ?>

		<?php if ( $order->has_status( 'failed' ) ) : ?>
			<div class="flex flex-col items-center gap-4 rounded-2xl border border-error/30 bg-error/5 px-5 py-12 text-center sm:p-8 sm:py-14">
				<svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.5" class="text-error" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>
				<h1 class="text-h2 text-foreground">پرداخت ناموفق بود</h1>
				<?php
				$jluxe_failed_order_message = apply_filters(
					'woocommerce_thankyou_order_failed_text',
					'متأسفانه سفارش شما توسط بانک/درگاه پرداخت رد شد. لطفاً دوباره تلاش کنید.',
					$order
				);
				if ( ! is_string( $jluxe_failed_order_message ) ) {
					$jluxe_failed_order_message = 'متأسفانه سفارش شما توسط بانک/درگاه پرداخت رد شد. لطفاً دوباره تلاش کنید.';
				}
				?>
				<p class="max-w-md text-body text-text-secondary"><?php echo wp_kses_post( $jluxe_failed_order_message ); ?></p>
				<div class="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full bg-surface px-4 py-2 text-small font-bold text-foreground shadow-sm">
					<span>شماره سفارش</span>
					<span class="text-primary" dir="ltr">#<?php echo esc_html( jluxe_fa_digits( $order->get_order_number() ) ); ?></span>
					<button type="button" data-order-number-copy="<?php echo esc_attr( $order->get_order_number() ); ?>" class="jluxe-ty-copy-btn min-h-[38px] touch-manipulation rounded-full border border-border px-3.5 py-1 text-caption font-medium text-text-secondary transition-colors hover:bg-muted">کپی</button>
				</div>
				<?php do_action( 'woocommerce_thankyou_' . $order->get_payment_method(), $order->get_id() ); ?>
				<?php
				$jluxe_ty_details_priority = has_action( 'woocommerce_thankyou', 'woocommerce_order_details_table' );
				if ( false !== $jluxe_ty_details_priority ) {
					remove_action( 'woocommerce_thankyou', 'woocommerce_order_details_table', $jluxe_ty_details_priority );
				}
				do_action( 'woocommerce_thankyou', $order->get_id() );
				if ( false !== $jluxe_ty_details_priority ) {
					add_action( 'woocommerce_thankyou', 'woocommerce_order_details_table', $jluxe_ty_details_priority );
				}
				?>
				<div class="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
					<?php if ( $order->needs_payment() && ! $order->has_status( 'cancelled' ) && !( function_exists( 'jluxe_pending_recovery_enabled' ) && jluxe_pending_recovery_enabled() && is_user_logged_in() && (int) $order->get_customer_id() === get_current_user_id() ) ) : ?>
						<a href="<?php echo esc_url( $order->get_checkout_payment_url() ); ?>" class="flex h-12 w-full items-center justify-center rounded-lg bg-primary px-6 text-button text-primary-foreground sm:w-auto">تلاش مجدد برای پرداخت</a>
					<?php endif; ?>
					<a href="<?php echo esc_url( wc_get_cart_url() ); ?>" class="flex h-12 w-full items-center justify-center rounded-lg border border-border px-6 text-button text-foreground sm:w-auto">بازگشت به سبد خرید</a>
					<a href="<?php echo esc_url( wc_get_page_permalink( 'shop' ) ); ?>" class="flex h-12 w-full items-center justify-center rounded-lg border border-border px-6 text-button text-foreground sm:w-auto">بازگشت به فروشگاه</a>
					<?php if ( is_user_logged_in() ) : ?>
						<a href="<?php echo esc_url( jluxe_route_url( 'dashboard' ) ); ?>" class="flex h-12 w-full items-center justify-center rounded-lg border border-border px-6 text-button text-foreground sm:w-auto">حساب کاربری</a>
					<?php endif; ?>
				</div>
			</div>
		<?php else : ?>

			<?php
			/*
			 * هدرِ جشن‌مانند — گرادیانِ گرمِ success→accent (نه فقط success تنها،
			 * تا حسِ «شاد» به‌جایِ صرفاً «تأیید» منتقل بشه)، با یک چک‌مارکِ
			 * SVG که خطش با stroke-dasharray/offset «کشیده می‌شه» (نه صرفاً
			 * fade-in) — الگویِ رایجِ صفحاتِ موفقیتِ مدرن. prefers-reduced-motion
			 * کاملاً خاموشش می‌کنه (globals.css).
			 */
			?>
			<?php if ( $jluxe_ty_awaiting ) : ?>
				<div class="jluxe-ty-hero relative overflow-hidden rounded-3xl border border-border bg-surface px-6 py-10 text-center sm:py-14">
					<div class="mx-auto mb-5 flex size-20 items-center justify-center rounded-full bg-muted text-foreground sm:size-24">
						<svg class="size-10 sm:size-12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
					</div>
					<h1 class="text-h1 font-extrabold text-foreground"><?php echo $jluxe_ty_pending_payable ? 'پرداخت سفارش تکمیل نشده است' : 'سفارش شما ثبت شد — در انتظار تأیید'; ?></h1>
					<p class="mx-auto mt-3 max-w-md text-body text-text-secondary"><?php echo $jluxe_ty_pending_payable ? 'سفارش در انتظار پرداخت است؛ برای تکمیل ثبت سفارش، پرداخت را ادامه دهید.' : 'پرداخت یا تأیید نهایی سفارش هنوز انجام نشده است. پس از تأیید، وضعیت سفارش به‌روزرسانی می‌شود.'; ?> برای پیگیری، از دکمهٔ «پیگیری سفارش» استفاده کنید.</p>
					<?php if ( $jluxe_ty_pending_payable ) : ?><a class="mt-4 inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 text-button text-primary-foreground" href="<?php echo esc_url( $order->get_checkout_payment_url() ); ?>">ادامه و پرداخت سفارش</a><?php endif; ?>
			<?php elseif ( $jluxe_ty_cancelled ) : ?>
				<div class="jluxe-ty-hero relative overflow-hidden rounded-3xl border border-border bg-surface px-6 py-10 text-center sm:py-14">
					<div class="mx-auto mb-5 flex size-20 items-center justify-center rounded-full bg-muted text-text-secondary sm:size-24">
						<svg class="size-10 sm:size-12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m15 9-6 6M9 9l6 6"></path></svg>
					</div>
					<h1 class="text-h1 font-extrabold text-foreground">سفارش لغو شده است</h1>
					<p class="mx-auto mt-3 max-w-md text-body text-text-secondary">این سفارش تکمیل نشده و دیگر قابل پرداخت نیست. اگر هنوز قصد خرید دارید، از فروشگاه سفارش تازه‌ای ثبت کنید.</p>
			<?php elseif ( $jluxe_ty_refunded ) : ?>
				<div class="jluxe-ty-hero relative overflow-hidden rounded-3xl border border-border bg-surface px-6 py-10 text-center sm:py-14">
					<div class="mx-auto mb-5 flex size-20 items-center justify-center rounded-full bg-muted text-text-secondary sm:size-24">
						<svg class="size-10 sm:size-12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M8 12h8"></path></svg>
					</div>
					<h1 class="text-h1 font-extrabold text-foreground">سفارش بازپرداخت شده است</h1>
					<p class="mx-auto mt-3 max-w-md text-body text-text-secondary">وضعیت این سفارش به بازپرداخت‌شده تغییر کرده است. برای جزئیات مبلغ بازپرداخت، با پشتیبانی فروشگاه تماس بگیرید.</p>
			<?php else : ?>
			<div class="jluxe-ty-hero relative overflow-hidden rounded-3xl border border-success/20 bg-gradient-to-br from-success/10 via-surface to-accent/10 px-6 py-10 text-center sm:py-14">
				<div class="mx-auto mb-5 flex size-20 items-center justify-center rounded-full bg-success text-white shadow-lg shadow-success/25 sm:size-24">
					<svg class="jluxe-ty-check-path size-10 sm:size-12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>
				</div>
				<h1 class="text-h1 font-extrabold text-foreground">سفارش شما با موفقیت ثبت شد 🎉</h1>
				<p class="mx-auto mt-3 max-w-md text-body text-text-secondary">جزئیات واقعی سفارش در همین صفحه قرار دارد. برای پیگیری، از دکمهٔ «پیگیری سفارش» استفاده کنید.</p>
			<?php endif; ?>
				<div class="mt-6 inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full bg-surface px-5 py-2 text-small font-bold text-foreground shadow-sm">
					شماره سفارش
					<span class="text-primary" dir="ltr">#<?php echo esc_html( jluxe_fa_digits( $order->get_order_number() ) ); ?></span>
					<button type="button" data-order-number-copy="<?php echo esc_attr( $order->get_order_number() ); ?>" class="jluxe-ty-copy-btn min-h-[38px] touch-manipulation rounded-full border border-border px-3.5 py-1 text-caption font-medium text-text-secondary transition-colors hover:bg-muted">کپی</button>
				</div>
			</div>

			<?php
			/*
			 * گریدِ اطلاعاتِ سفارش — طبقِ درخواستِ «پرامکانات»، به‌جایِ یک
			 * لیستِ متنیِ خطی، هر آیتم یک کارتِ کوچیکِ جداگونه با آیکون. روی
			 * موبایل ۲ستونه، از sm به بالا ۴ستونه — ریسپانسیوِ کامل.
			 */
			?>
			<div class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div class="min-w-0 flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-surface p-4 text-center">
					<span class="text-caption text-text-muted">شماره سفارش</span>
					<strong class="block max-w-full break-words text-small text-foreground" dir="ltr">#<?php echo esc_html( jluxe_fa_digits( $order->get_order_number() ) ); ?></strong>
				</div>
				<div class="min-w-0 flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-surface p-4 text-center">
					<span class="text-caption text-text-muted">تاریخ ثبت</span>
					<strong class="block max-w-full break-words text-small text-foreground"><?php echo esc_html( $jluxe_ty_date ); ?></strong>
				</div>
				<div class="min-w-0 flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-surface p-4 text-center">
					<span class="text-caption text-text-muted">مبلغ کل</span>
					<strong class="block max-w-full break-words text-small text-foreground"><?php echo wp_kses_post( $order->get_formatted_order_total() ); ?></strong>
				</div>
				<div class="min-w-0 flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-surface p-4 text-center">
					<span class="text-caption text-text-muted">روش پرداخت</span>
					<strong class="block max-w-full break-words text-small text-foreground"><?php echo esc_html( function_exists( 'jluxe_get_payment_method_label' ) ? jluxe_get_payment_method_label( $order ) : ( $order->get_payment_method_title() ?: '—' ) ); ?></strong>
				</div>
			</div>

			<?php if ( ! empty( $jluxe_ty_items ) ) : ?>
				<?php
				/*
				 * لیستِ واقعیِ اقلامِ خریداری‌شده — از خودِ $order (نه سبدِ خرید،
				 * که توسطِ خودِ ووکامرس بعدِ ثبتِ سفارش خالی می‌شه). تصویر/نام/
				 * تعداد/قیمتِ هرخط از WC_Order_Item_Product و فرمتِ مبلغ از واحد
				 * پول و تنظیماتِ قالب‌بندیِ خودِ سفارش می‌آید.
				 */
				?>
				<div class="mt-5 rounded-2xl border border-border bg-surface p-4 sm:p-5">
					<h2 class="mb-3 text-small font-bold text-foreground">محصولات این سفارش</h2>
					<ul class="flex flex-col divide-y divide-border">
						<?php foreach ( $jluxe_ty_items as $jluxe_ty_item ) :
							$jluxe_ty_product   = $jluxe_ty_item->get_product();
							$jluxe_ty_thumb_id  = $jluxe_ty_product ? $jluxe_ty_product->get_image_id() : 0;
							$jluxe_ty_thumb_url = $jluxe_ty_thumb_id ? wp_get_attachment_image_url( $jluxe_ty_thumb_id, 'thumbnail' ) : wc_placeholder_img_src( 'thumbnail' );
							?>
							<li class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
								<span class="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted/40">
									<img src="<?php echo esc_url( $jluxe_ty_thumb_url ); ?>" alt="<?php echo esc_attr( $jluxe_ty_item->get_name() ); ?>" class="size-full object-contain" loading="lazy" />
								</span>
								<div class="min-w-0 flex-1">
									<p class="line-clamp-2 text-small font-medium text-foreground"><?php echo esc_html( $jluxe_ty_item->get_name() ); ?></p>
									<div class="text-caption text-text-secondary"><?php echo wp_kses_post( wc_display_item_meta( $jluxe_ty_item, array( 'echo' => false ) ) ); ?></div>
									<p class="mt-0.5 text-caption text-text-muted"><?php echo esc_html( jluxe_fa_digits( (string) $jluxe_ty_item->get_quantity() ) ); ?> عدد</p>
								</div>
								<div class="shrink-0 text-small font-bold text-foreground">
									<?php echo wp_kses_post( $order->get_formatted_line_subtotal( $jluxe_ty_item ) ); ?>
								</div>
							</li>
						<?php endforeach; ?>
					</ul>
				</div>
			<?php endif; ?>

			<?php if ( $jluxe_ty_address ) : ?>
				<div class="mt-5 rounded-2xl border border-border bg-surface p-4 sm:p-5">
					<h2 class="mb-2 text-small font-bold text-foreground"><?php echo $jluxe_ty_has_shipping_address ? 'آدرس ارسال' : 'آدرس صورتحساب'; ?></h2>
					<p class="text-small text-text-secondary"><?php echo wp_kses_post( $jluxe_ty_address ); ?></p>
				</div>
			<?php endif; ?>
			<?php if ( function_exists( 'jluxe_render_order_gift_wrap_details' ) ) { jluxe_render_order_gift_wrap_details( $order ); } ?>

			<?php if ( ! empty( $jluxe_ty_trust_cards ) ) : ?>
				<div class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
					<?php foreach ( $jluxe_ty_trust_cards as $jluxe_ty_card ) : ?>
						<div class="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-surface p-3 text-center">
							<span class="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
								<?php if ( ! empty( $jluxe_ty_card['svg'] ) ) : ?>
									<span class="size-[18px] [&>svg]:size-full" aria-hidden="true"><?php echo $jluxe_ty_card['svg']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
								<?php else : ?>
									<?php echo jluxe_nav_icon_svg( $jluxe_ty_icon_alias[ $jluxe_ty_card['icon'] ] ?? $jluxe_ty_card['icon'], 'size-[18px]' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
								<?php endif; ?>
							</span>
							<p class="text-caption font-bold text-foreground"><?php echo esc_html( $jluxe_ty_card['title'] ); ?></p>
						</div>
					<?php endforeach; ?>
				</div>
			<?php endif; ?>

			<?php
			// Gateway payment instructions are misleading for terminal cancelled/refunded orders.
			if ( ! $jluxe_ty_cancelled && ! $jluxe_ty_refunded ) {
				do_action( 'woocommerce_thankyou_' . $order->get_payment_method(), $order->get_id() );
			}
			$jluxe_ty_details_priority = has_action( 'woocommerce_thankyou', 'woocommerce_order_details_table' );
			if ( false !== $jluxe_ty_details_priority ) {
				remove_action( 'woocommerce_thankyou', 'woocommerce_order_details_table', $jluxe_ty_details_priority );
			}
			do_action( 'woocommerce_thankyou', $order->get_id() );
			if ( false !== $jluxe_ty_details_priority ) {
				add_action( 'woocommerce_thankyou', 'woocommerce_order_details_table', $jluxe_ty_details_priority );
			}
			// مشتریِ لاگین‌کرده حسابِ واقعی داره، پس مستقیم به بخش سفارش‌های
			// همون حساب می‌ره (نیازی به وارد کردن دوباره‌ی شماره سفارش/موبایل
			// نیست)؛ فقط خریدِ مهمان (بدون حساب) به صفحه‌ی پیگیریِ عمومی می‌ره.
			$jluxe_ty_track_url = jluxe_route_url( 'thankyou_orders' );
			?>
			<?php if ( $jluxe_ty_cancelled ) : ?>
				<div class="mt-6 flex flex-col gap-3 sm:flex-row" data-jluxe-cancelled-order-recovery>
					<a href="<?php echo esc_url( wc_get_cart_url() ); ?>" class="flex h-12 flex-1 items-center justify-center rounded-xl border border-border px-6 text-button text-foreground transition-colors hover:bg-muted">بازگشت به سبد خرید</a>
					<a href="<?php echo esc_url( wc_get_page_permalink( 'shop' ) ); ?>" class="flex h-12 flex-1 items-center justify-center rounded-xl border border-border px-6 text-button text-foreground transition-colors hover:bg-muted">بازگشت به فروشگاه</a>
					<a href="<?php echo esc_url( $jluxe_ty_track_url ); ?>" class="flex h-12 flex-1 items-center justify-center rounded-xl bg-primary px-6 text-button text-primary-foreground transition-colors hover:bg-primary-hover">پیگیری سفارش</a>
				</div>
			<?php else : ?>
				<div class="mt-6 flex flex-col gap-3 sm:flex-row">
					<a href="<?php echo esc_url( $jluxe_ty_track_url ); ?>" class="flex h-12 flex-1 items-center justify-center rounded-xl bg-primary px-6 text-button text-primary-foreground transition-colors hover:bg-primary-hover">پیگیری سفارش</a>
					<a href="<?php echo esc_url( wc_get_page_permalink( 'shop' ) ); ?>" class="flex h-12 flex-1 items-center justify-center rounded-xl border border-border px-6 text-button text-foreground transition-colors hover:bg-muted">ادامه‌ی خرید</a>
					<?php if ( ! $jluxe_ty_cancelled && ! $jluxe_ty_refunded && function_exists( 'jluxe_invoice_customer_url' ) && '' !== ( $jluxe_ty_invoice_url = jluxe_invoice_customer_url( $order, 'thankyou' ) ) ) : ?>
						<a href="<?php echo esc_url( $jluxe_ty_invoice_url ); ?>" target="_blank" rel="noopener noreferrer" class="flex h-12 flex-1 items-center justify-center rounded-xl border border-border px-6 text-button text-foreground transition-colors hover:bg-muted">مشاهده و چاپ فاکتور</a>
					<?php endif; ?>
				</div>
			<?php endif; ?>

			<?php if ( $jluxe_ty_phone ) : ?>
				<p class="mt-4 text-center text-caption text-text-muted">
					سؤالی دارید؟ با شماره‌ی
					<a href="tel:<?php echo esc_attr( $jluxe_ty_phone ); ?>" class="font-bold text-foreground" dir="ltr"><?php echo esc_html( jluxe_fa_digits( $jluxe_ty_phone ) ); ?></a>
					در تماس باشید.
				</p>
			<?php endif; ?>

		<?php endif; ?>

	<?php else : ?>
		<div class="flex flex-col items-center gap-4 rounded-2xl border border-border bg-surface px-6 py-12 text-center">
			<h1 class="text-h3 font-bold text-foreground">اطلاعات سفارش در این لینک یافت نشد</h1>
			<p class="max-w-md text-body text-text-secondary">احتمالاً لینک پیگیری ناقص است یا نشست خرید منقضی شده است. می‌توانید وضعیت سفارش خود را از بخش پیگیری سفارش یا حساب کاربری مشاهده کنید.</p>
			<div class="mt-2 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
				<a href="<?php echo esc_url( jluxe_route_url( 'thankyou_orders' ) ); ?>" class="flex h-11 items-center justify-center rounded-xl bg-primary px-6 text-button text-primary-foreground transition-colors hover:bg-primary-hover">پیگیری سفارش</a>
				<a href="<?php echo esc_url( wc_get_page_permalink( 'shop' ) ); ?>" class="flex h-11 items-center justify-center rounded-xl border border-border px-6 text-button text-foreground transition-colors hover:bg-muted">بازگشت به فروشگاه</a>
			</div>
		</div>
	<?php endif; ?>
</div>

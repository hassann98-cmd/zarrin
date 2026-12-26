<?php
/**
 * رندر صفحات ادمین JLuxe. هر تابع jluxe_render_{page}_page() یک زیرمنو
 * رو رندر می‌کنه؛ منطق ذخیره (اگر ساده باشه) از jluxe_handle_generic_settings_save()
 * میاد، صفحات پیچیده‌تر (homepage/ai-assistant/import-export) handler
 * خودشون رو در فایل‌های جدا دارن.
 */

defined( 'ABSPATH' ) || exit;

/**
 * منوی پنل از صفحه‌های واقعی و موجودِ پوسته ساخته می‌شود؛ لینک‌ها همچنان به
 * همان admin.php?page=... می‌روند تا nonce، مجوز و ذخیره‌سازی دست‌نخورده بماند.
 * توضیح هر ردیف هم برای کارت‌های داشبورد و جست‌وجوی سریع استفاده می‌شود.
 *
 * @return array<string, array<int, array{0:string,1:string,2:string,3:string}>>
 */
function jluxe_settings_nav_item_url( string $slug ): string {
	if ( 0 === strpos( $slug, 'wp:' ) ) {
		return admin_url( substr( $slug, 3 ) );
	}
	$parts = explode( '#', $slug, 2 );
	$url   = admin_url( 'admin.php?page=' . $parts[0] );
	if ( isset( $parts[1] ) && '' !== $parts[1] ) {
		$url .= '#' . $parts[1];
	}
	return $url;
}

function jluxe_settings_nav_item_is_active( string $slug, string $current_slug ): bool {
	if ( 0 === strpos( $slug, 'wp:' ) ) {
		return false;
	}
	$parts = explode( '#', $slug, 2 );
	if ( $parts[0] !== $current_slug ) {
		return false;
	}
	if ( ! isset( $parts[1] ) || '' === $parts[1] ) {
		return true;
	}
	// SSR highlights each multi-section page's default anchor because browsers do not send URL #fragments to PHP;
	// client-side assets/js/theme-settings-app.js switches active state for #jluxe-sec-colors, #jluxe-sec-product-page,
	// #jluxe-sec-performance, #jluxe-sec-custom-code and #jluxe-sec-import-export cleanly.
	return in_array( $parts[1], array( 'jluxe-sec-seo', 'jluxe-sec-product-card', 'jluxe-sec-presets', 'jluxe-sec-ai-model' ), true );
}

function jluxe_settings_nav_groups(): array {
	return array(
		'پیشخوان' => array(
			array( JLUXE_SETTINGS_MENU_SLUG, 'داشبورد', 'dashboard', 'نمای کلی وضعیت پوسته و دسترسی سریع به بخش‌های تنظیمات.' ),
		),
		'ظاهر و صفحه‌ساز' => array(
			array( 'jluxe-identity', 'هویت سایت', 'id', 'نام فروشگاه، لوگو، فاویکون و توضیح کوتاه سایت.' ),
			array( 'jluxe-homepage', 'صفحهٔ اصلی', 'admin-home', 'چیدمان و ترتیب بخش‌های صفحهٔ اصلی.' ),
			array( 'jluxe-visual-builder', 'صفحه‌ساز بصری (آزمایشی)', 'layout', 'ویرایش جداگانهٔ پیش‌نویس صفحهٔ اصلی؛ انتشار فقط با تأیید صریح.' ),
			array( 'jluxe-colors-typography#jluxe-sec-presets', 'پریست و سبک کلی سایت', 'admin-appearance', 'انتخاب پریست رنگ، پوستهٔ نئومورفیسم یا مریم‌گلی و گردویی.' ),
			array( 'jluxe-colors-typography#jluxe-sec-colors', 'رنگ و تایپوگرافی', 'admin-customizer', 'تنظیم ۵ رنگ اصلی پوسته، اندازه فونت و فاصلهٔ خطوط.' ),
			array( 'jluxe-header', 'هدر و منوها', 'align-center', 'تنظیم اجزای هدر، منو و رفتار نمایش دسته‌بندی‌ها.' ),
			array( 'jluxe-announcement', 'نوار اطلاع‌رسانی', 'admin-comments', 'متن، تصویر یا پیام‌های نوار بالای هدر.' ),
			array( 'jluxe-footer', 'فوتر و نمادها', 'align-left', 'ستون‌ها، پیوندها، شبکه‌های اجتماعی و نمادهای اعتماد فوتر.' ),
			array( 'jluxe-mobile-contact', 'موبایل و تماس سریع', 'smartphone', 'ناوبری موبایل، دکمه‌های شناور و راه‌های تماس.' ),
		),
		'فروشگاه و کاتالوگ' => array(
			array( 'jluxe-product#jluxe-sec-product-card', 'کارت محصول', 'screenoptions', 'ظاهر و اطلاعات کارت‌های محصول در فهرست‌ها.' ),
			array( 'jluxe-product#jluxe-sec-product-page', 'صفحهٔ محصول', 'admin-page', 'چیدمان و اجزای صفحهٔ جزئیات محصول.' ),
			array( 'jluxe-shop', 'فروشگاه و دسته‌بندی', 'store', 'فهرست فروشگاه، جست‌وجو و مرتب‌سازی دسته‌بندی‌ها.' ),
			array( 'jluxe-categories-page', 'صفحهٔ دسته‌بندی‌ها', 'category', 'صفحهٔ مرور دسته‌ها و زیر‌دسته‌های ووکامرس.' ),
			array( 'jluxe-purchase-addons', 'پیشنهادهای پس از خرید', 'cart', 'خدمات و محصولات پیشنهادی در جریان افزودن به سبد.' ),
			array( 'wp:edit.php?post_type=product&page=jluxe-product-manager', 'مدیریت آسان محصولات و AI', 'products', 'ویرایش سریع قیمت/موجودی و تکمیل گروهی محتوا و سئو با AI.' ),
			array( 'wp:edit.php?post_type=jluxe_question', 'پرسش و پاسخ محصولات', 'format-chat', 'بررسی و پاسخ به پرسش‌های ثبت‌شدهٔ مشتریان در صفحهٔ کالا.' ),
		),
		'سفارش، پرداخت و ورود' => array(
			array( 'jluxe-cart-checkout', 'سبد خرید و تسویه‌حساب', 'cart', 'تنظیمات سبد خرید، ارسال، مرسوله و صفحهٔ پرداخت.' ),
			array( 'wp:admin.php?page=dsn-acf', 'نقشه نشان و آدرس‌ها', 'location-alt', 'کلیدهای نقشه نشان و انتخاب موقعیت روی نقشه در تسویه‌حساب.' ),
			array( 'wp:admin.php?page=jluxe-invoice-builder', 'فاکتورساز', 'media-spreadsheet', 'طراحی و چاپ فاکتور رسمی و برچسب پستی سفارش‌ها.' ),
			array( 'wp:admin.php?page=jluxe-store-status', 'وضعیت سفارش‌گیری', 'controls-play', 'باز یا بسته‌کردن موقت ثبت سفارش فروشگاه.' ),
			array( 'jluxe-sms', 'ورود با پیامک (OTP)', 'smartphone', 'اتصال پنل پیامک، پیام یادآوری پرداخت و کد یک‌بارمصرف.' ),
			array( 'jluxe-urls', 'آدرس‌های ورود و حساب', 'admin-links', 'آدرس صفحه‌های ورود، ثبت‌نام و حساب کاربری.' ),
		),
		'محتوا و اعتمادسازی' => array(
			array( 'jluxe-contact-pages', 'تماس و شبکه‌های اجتماعی', 'admin-users', 'اطلاعات تماس، ساعات پاسخگویی و متن صفحه‌های تماس/درباره ما.' ),
			array( 'jluxe-guide-pages', 'صفحات راهنما و اعتماد', 'welcome-learn-more', 'راهنماهای خرید، پرداخت، ارسال، پیگیری و بازگشت کالا.' ),
			array( 'jluxe-faq', 'سوالات متداول (FAQ)', 'editor-help', 'مدیریت پرسش‌ها و پاسخ‌های عمومی فروشگاه و Schema FAQ.' ),
			array( 'jluxe-review-criteria', 'معیارهای امتیاز دیدگاه', 'star-filled', 'معیارهای امتیازدهی و آپلود تصویر در دیدگاه محصولات.' ),
		),
		'هوش مصنوعی (AI)' => array(
			array( 'jluxe-ai-assistant#jluxe-sec-ai-model', 'تنظیمات دستیار و مدل AI', 'admin-site-alt3', 'اتصال API، انتخاب مدل، پایگاه دانش و ظاهر چت‌بات فروشگاهی.' ),
			array( 'jluxe-ai-comments', 'مدیریت خودکار دیدگاه (AI)', 'admin-comments', 'خلاصه‌سازی نظرات و پاسخ هوشمند خودکار به دیدگاه‌های مشتریان.' ),
			array( 'jluxe-ai-tickets', 'گزارش‌های دستیار', 'feedback', 'پیگیری پیام‌ها و درخواست‌های پشتیبانی ارسالی از دستیار.' ),
			array( 'wp:edit.php?post_type=product&page=jluxe-ai-bulk-writer', 'تکمیل دسته‌ای محصولات AI', 'edit', 'تولید ایمن و مرحله‌ای توضیحات، سئو، مشخصات و FAQ محصولات ناقص.' ),
		),
		'سئو، GEO و ابزارهای فنی' => array(
			array( 'jluxe-advanced#jluxe-sec-seo', 'سئو و جئو (Rank Math & AI)', 'search', 'همگام‌سازی Rank Math PRO، فایل /llms.txt، Alt تصاویر و اسکیما.' ),
			array( 'jluxe-advanced#jluxe-sec-performance', 'عملکرد و سرعت (PWA / Cache)', 'performance', 'بهینه‌سازی سرعت، PWA و وضعیت فنی سرور.' ),
			array( 'jluxe-advanced#jluxe-sec-custom-code', 'CSS و JavaScript سفارشی', 'editor-code', 'افزودن کدهای سفارشی با کنترل دسترسی پوسته.' ),
			array( 'jluxe-advanced#jluxe-sec-import-export', 'بکاپ، درون‌ریزی و بازنشانی', 'database-export', 'پشتیبان‌گیری، انتقال تنظیمات پوسته یا بازنشانی به پیش‌فرض.' ),
			array( 'jluxe-site-diagnosis', 'تشخیص سلامت سایت', 'shield', 'بررسی صفحه‌های ضروری و وضعیت فنی فروشگاه.' ),
		),
	);
}

/**
 * پوسته‌ی مشترک همه‌ی صفحات تنظیمات — نوار ابزار و سایدبار فقط پوستهٔ بصری
 * هستند؛ فرم‌ها و endpointهای واقعیِ هر بخش را تغییر نمی‌دهند.
 */
function jluxe_settings_page_shell( string $title, string $current_slug, ?string $status, callable $render_form ): void {
	$dashboard_url = admin_url( 'admin.php?page=' . JLUXE_SETTINGS_MENU_SLUG );
	$builder_url   = admin_url( 'admin.php?page=jluxe-homepage' );
	$theme_version = '';
	if ( function_exists( 'wp_get_theme' ) ) {
		$active_theme = wp_get_theme();
		if ( is_object( $active_theme ) && method_exists( $active_theme, 'get' ) ) {
			$theme_version = (string) $active_theme->get( 'Version' );
		}
	}
	?>
	<div class="wrap jluxe-settings" dir="rtl" data-jluxe-settings-app data-theme="light">
		<header class="jluxe-settings-topbar">
			<div class="jluxe-settings-brand-row">
				<button type="button" class="jluxe-settings-sidebar-toggle" data-jluxe-sidebar-toggle aria-label="باز یا بسته کردن منو" aria-controls="jluxe-settings-sidebar" aria-expanded="true" title="باز یا بسته کردن منو">
					<span class="dashicons dashicons-menu" aria-hidden="true"></span>
				</button>
				<a class="jluxe-settings-brand" href="<?php echo esc_url( $dashboard_url ); ?>" aria-label="زرین — پیشخوان تنظیمات">
					<span class="jluxe-settings-brand-mark" aria-hidden="true">ز</span>
					<span class="jluxe-settings-brand-name">زرین</span>
					<?php if ( '' !== $theme_version ) : ?><span class="jluxe-settings-version" dir="ltr">v<?php echo esc_html( $theme_version ); ?></span><?php endif; ?>
				</a>
			</div>

			<div class="jluxe-settings-search" role="search">
				<label class="screen-reader-text" for="jluxe-settings-search">جست‌وجوی بخش‌های تنظیمات</label>
				<span class="dashicons dashicons-search" aria-hidden="true"></span>
				<input id="jluxe-settings-search" type="search" data-jluxe-settings-search autocomplete="off" placeholder="جست‌وجوی بخش‌های پنل…" aria-controls="jluxe-settings-search-results" aria-expanded="false" aria-autocomplete="list" />
				<span class="jluxe-settings-search-shortcut" dir="ltr"><kbd>Ctrl</kbd><kbd>K</kbd></span>
				<div id="jluxe-settings-search-results" class="jluxe-settings-search-results" data-jluxe-search-results role="list" aria-label="نتیجه‌های جست‌وجو" hidden></div>
			</div>

			<div class="jluxe-settings-topbar-actions">
				<a class="jluxe-settings-topbar-link jluxe-settings-builder-link" href="<?php echo esc_url( $builder_url ); ?>" title="چیدمان بخش‌های صفحهٔ اصلی">
					<span class="dashicons dashicons-layout" aria-hidden="true"></span><span>صفحه‌ساز</span>
				</a>
				<a class="jluxe-settings-topbar-link jluxe-settings-view-site" href="<?php echo esc_url( home_url( '/' ) ); ?>" target="_blank" rel="noopener noreferrer" title="مشاهدهٔ سایت در زبانهٔ تازه">
					<span class="dashicons dashicons-external" aria-hidden="true"></span><span>مشاهدهٔ سایت</span>
				</a>
				<button type="button" class="jluxe-settings-theme-toggle" data-jluxe-theme-toggle aria-label="فعال‌کردن حالت شب" aria-pressed="false" title="حالت شب">
					<span class="dashicons dashicons-moon" aria-hidden="true"></span><span class="jluxe-settings-theme-toggle-label">حالت شب</span>
				</button>
			</div>
		</header>

		<div class="jluxe-settings-app-layout">
			<aside id="jluxe-settings-sidebar" class="jluxe-settings-sidebar" aria-label="بخش‌های پوسته">
				<div class="jluxe-settings-sidebar-heading">
					<strong>بخش‌های پوسته</strong>
					<span>تنظیمات زرین</span>
				</div>
				<?php jluxe_render_settings_nav( $current_slug ); ?>
			</aside>
			<button type="button" class="jluxe-settings-sidebar-backdrop" data-jluxe-sidebar-close aria-label="بستن منو" tabindex="-1" hidden></button>

			<main class="jluxe-settings-main" id="jluxe-settings-main">
				<header class="jluxe-settings-page-heading">
					<div>
						<p class="jluxe-settings-eyebrow">پنل مدیریت زرین</p>
						<h1><span class="dashicons dashicons-store" aria-hidden="true"></span><?php echo esc_html( $title ); ?></h1>
					</div>
					<?php if ( JLUXE_SETTINGS_MENU_SLUG !== $current_slug ) : ?>
						<a class="jluxe-settings-back-dashboard" href="<?php echo esc_url( $dashboard_url ); ?>"><span class="dashicons dashicons-arrow-right-alt2" aria-hidden="true"></span>بازگشت به پیشخوان</a>
					<?php endif; ?>
				</header>

				<?php if ( 'saved' === $status ) : ?>
					<div class="notice notice-success is-dismissible"><p>✓ تنظیمات با موفقیت ذخیره شد.</p></div>
				<?php elseif ( 'reset' === $status ) : ?>
					<div class="notice notice-success is-dismissible"><p>✓ این بخش به حالت پیش‌فرض بازگشت.</p></div>
				<?php elseif ( 'preset_applied' === $status ) : ?>
					<div class="notice notice-success is-dismissible"><p>✓ پریست اعمال شد — رنگ‌ها و تایپوگرافی به‌روزرسانی شدند.</p></div>
				<?php elseif ( 'homepage_backup_saved' === $status ) : ?>
					<div class="notice notice-success is-dismissible"><p>✓ بکاپِ تنظیمات واقعی صفحهٔ اصلی با موفقیت ثبت شد؛ تا پیش از ثبت آن، چیدمان فعال تغییر نکرده است.</p></div>
				<?php elseif ( 'homepage_backup_restored' === $status ) : ?>
					<div class="notice notice-success is-dismissible"><p>✓ چیدمان صفحهٔ اصلی از بکاپِ بررسی‌شده بازیابی شد.</p></div>
				<?php elseif ( 'homepage_preset_applied' === $status ) : ?>
					<div class="notice notice-success is-dismissible"><p>✓ پریست جدید فعال شد؛ چیدمان قبلی در بکاپ ذخیره است و از همین صفحه قابل‌بازیابی است. بخش‌های تصویری تا افزودن تصاویر واقعی غیرفعال می‌مانند.</p></div>
				<?php elseif ( 'error' === $status ) : ?>
					<div class="notice notice-error is-dismissible"><p>✕ درخواست ذخیره/بازیابی تأیید نشد (nonce یا یکپارچگی بکاپ نامعتبر است). صفحه را تازه کنید و دوباره تلاش کنید.</p></div>
				<?php endif; ?>

				<div class="jluxe-settings-content">
					<?php $render_form(); ?>
				</div>
			</main>
		</div>
	</div>
	<?php
}

/**
 * منوی کناریِ گروه‌بندی‌شده — همهٔ پیوندها به صفحه‌های موجود در وردپرس
 * اشاره می‌کنند و در موبایل/حالت فشرده نیز برچسب و دسترس‌پذیری حفظ می‌شود.
 */
function jluxe_render_settings_nav( string $current_slug ): void {
	$groups = jluxe_settings_nav_groups();
	?>
	<nav class="jluxe-settings-nav" aria-label="تنظیمات پوسته">
		<?php foreach ( $groups as $group_label => $items ) : ?>
			<section class="jluxe-settings-nav-group" data-jluxe-settings-nav-group>
				<h2 class="jluxe-settings-nav-group-title"><?php echo esc_html( $group_label ); ?><span><?php echo esc_html( jluxe_fa_digits( (string) count( $items ) ) ); ?></span></h2>
				<ul class="jluxe-settings-nav-list">
					<?php foreach ( $items as $item ) : [ $slug, $label, $icon, $description ] = $item; $url = jluxe_settings_nav_item_url( $slug ); $is_active = jluxe_settings_nav_item_is_active( $slug, $current_slug ); ?>
						<li>
							<a href="<?php echo esc_url( $url ); ?>" class="jluxe-settings-nav-item<?php echo $is_active ? ' jluxe-settings-nav-item-active' : ''; ?>" data-jluxe-settings-nav-item data-jluxe-nav-slug="<?php echo esc_attr( $slug ); ?>" data-jluxe-search-label="<?php echo esc_attr( $label ); ?>" data-jluxe-search-group="<?php echo esc_attr( $group_label ); ?>" data-jluxe-search-context="<?php echo esc_attr( $description ); ?>" title="<?php echo esc_attr( $label ); ?>"<?php echo $is_active ? ' aria-current="page"' : ''; ?>>
								<span class="dashicons dashicons-<?php echo esc_attr( $icon ); ?>" aria-hidden="true"></span>
								<span class="jluxe-settings-nav-label"><?php echo esc_html( $label ); ?></span>
							</a>
						</li>
					<?php endforeach; ?>
				</ul>
			</section>
		<?php endforeach; ?>
	</nav>
	<?php
}

function jluxe_settings_submit_button( bool $with_reset = true, string $reset_key = '' ): void {
	?>
	<p class="submit">
		<button type="submit" class="button button-primary">ذخیره تغییرات</button>
		<?php if ( $with_reset ) : ?>
			<button type="submit" name="jluxe_reset_section" value="<?php echo esc_attr( $reset_key ); ?>" class="button jluxe-reset-section" onclick="return confirm('این بخش به حالت پیش‌فرض برگرده؟');">بازنشانی این بخش</button>
		<?php endif; ?>
	</p>
	<?php
}

/** فیلد آپلود رسانه (لوگو/فاویکون/تصویر) — یک المان مینیمال، جاوااسکریپت مشترک در theme-settings-admin.js */
function jluxe_render_media_field( string $name, int $current_id, string $empty_label, string $preview_size = 'medium', string $preview_max_height = '60px', string $library_type = '' ): void {
	$field_id    = 'jluxe-media-' . sanitize_key( $name );
	$library_type = '' !== $library_type ? sanitize_key( $library_type ) : '';
	$preview_url = $current_id ? wp_get_attachment_image_url( $current_id, $preview_size ) : false;
	?>
	<div class="jluxe-media-field">
		<input type="hidden" name="<?php echo esc_attr( $name ); ?>" id="<?php echo esc_attr( $field_id ); ?>" value="<?php echo esc_attr( $current_id ); ?>" />
		<div class="jluxe-media-preview">
			<?php if ( $preview_url ) : ?>
				<img src="<?php echo esc_url( $preview_url ); ?>" alt="" style="max-height:<?php echo esc_attr( $preview_max_height ); ?>;max-width:100%;width:auto;height:auto;" />
			<?php else : ?>
				<span class="description"><?php echo esc_html( $empty_label ); ?></span>
			<?php endif; ?>
		</div>
		<p>
			<button type="button" class="button jluxe-media-select" data-target="<?php echo esc_attr( $field_id ); ?>" data-preview=".jluxe-media-field .jluxe-media-preview" data-preview-size="<?php echo esc_attr( $preview_size ); ?>" data-preview-max-height="<?php echo esc_attr( $preview_max_height ); ?>"<?php if ( '' !== $library_type ) : ?> data-library-type="<?php echo esc_attr( $library_type ); ?>"<?php endif; ?>>انتخاب تصویر</button>
			<button type="button" class="button jluxe-media-remove" data-target="<?php echo esc_attr( $field_id ); ?>" data-empty-label="<?php echo esc_attr( $empty_label ); ?>">حذف</button>
		</p>
	</div>
	<?php
}

// =====================================================================
// داشبورد
// =====================================================================
function jluxe_render_dashboard_page(): void {
	$settings = jluxe_get_theme_settings();
	$wc_active = class_exists( 'WooCommerce' );
	$ai_ready  = ! empty( $settings['ai_assistant']['enabled'] ) && '' !== jluxe_get_ai_api_key();
	$nav_groups = jluxe_settings_nav_groups();

	$wc_version = 'غیرفعال';
	if ( $wc_active ) {
		$wc_version = 'فعال';
		if ( function_exists( 'WC' ) ) {
			$woocommerce = WC();
			if ( is_object( $woocommerce ) && isset( $woocommerce->version ) ) {
				$wc_version = (string) $woocommerce->version;
			}
		}
	}

	$product_count = null;
	if ( $wc_active && function_exists( 'wp_count_posts' ) ) {
		$product_counts = wp_count_posts( 'product' );
		$product_count = isset( $product_counts->publish ) ? (int) $product_counts->publish : 0;
	}
	$pending_comments = null;
	if ( function_exists( 'wp_count_comments' ) ) {
		$comment_counts = wp_count_comments();
		$pending_comments = isset( $comment_counts->moderated ) ? (int) $comment_counts->moderated : 0;
	}
	$homepage_sections = isset( $settings['homepage']['sections'] ) && is_array( $settings['homepage']['sections'] )
		? $settings['homepage']['sections']
		: array();
	$active_homepage_sections = count( array_filter( $homepage_sections, static fn( $section ) => ! empty( $section['enabled'] ) ) );

	jluxe_settings_page_shell( 'داشبورد زرین', JLUXE_SETTINGS_MENU_SLUG, null, function () use ( $settings, $wc_active, $ai_ready, $wc_version, $product_count, $pending_comments, $active_homepage_sections, $nav_groups ) {
		$metrics = array(
			array( 'محصولات منتشرشده', null === $product_count ? '—' : jluxe_fa_digits( (string) $product_count ), 'products', $wc_active, null === $product_count ? 'آمار ووکامرس در دسترس نیست.' : 'محصولات منتشرشده در کاتالوگ فروشگاه.' ),
			array( 'دیدگاه‌های در انتظار', null === $pending_comments ? '—' : jluxe_fa_digits( (string) $pending_comments ), 'admin-comments', null === $pending_comments || 0 === $pending_comments, null === $pending_comments ? 'شمارش دیدگاه‌ها در این نصب در دسترس نیست.' : 'دیدگاه‌های سایت که هنوز بررسی نشده‌اند.' ),
			array( 'بخش‌های صفحهٔ اصلی', jluxe_fa_digits( (string) $active_homepage_sections ), 'admin-home', $active_homepage_sections > 0, 'بخش فعال از چیدمان ذخیره‌شدهٔ صفحهٔ اصلی.' ),
			array( 'ووکامرس', $wc_active ? 'فعال' : 'غیرفعال', 'cart', $wc_active, $wc_active ? 'نسخهٔ ' . $wc_version : 'برای امکانات فروشگاهی، ووکامرس را فعال کنید.' ),
		);
		?>
		<section class="jluxe-dashboard-welcome" aria-labelledby="jluxe-dashboard-welcome-title">
			<div class="jluxe-dashboard-welcome-copy">
				<p class="jluxe-dashboard-kicker">مدیریت فروشگاه، یک‌جا</p>
				<h2 id="jluxe-dashboard-welcome-title">به پنل زرین خوش آمدید</h2>
				<p>از این‌جا تنظیمات واقعی پوسته را پیدا کنید، وضعیت فروشگاه را ببینید و مستقیم به صفحه‌ساز یا مدیریت ووکامرس بروید.</p>
				<div class="jluxe-dashboard-welcome-actions">
					<a class="button button-primary" href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-homepage' ) ); ?>"><span class="dashicons dashicons-layout" aria-hidden="true"></span>تنظیم صفحهٔ اصلی</a>
					<a class="button" href="<?php echo esc_url( home_url( '/' ) ); ?>" target="_blank" rel="noopener noreferrer"><span class="dashicons dashicons-external" aria-hidden="true"></span>مشاهدهٔ سایت</a>
				</div>
			</div>
			<div class="jluxe-dashboard-welcome-mark" aria-hidden="true"><span class="dashicons dashicons-store"></span></div>
		</section>

		<section class="jluxe-dashboard-metrics" aria-label="آمار و وضعیت فعلی">
			<?php foreach ( $metrics as [ $label, $value, $icon, $ok, $detail ] ) : ?>
				<div class="jluxe-dashboard-metric<?php echo $ok ? ' is-ok' : ' is-warn'; ?>">
					<span class="jluxe-dashboard-metric-icon dashicons dashicons-<?php echo esc_attr( $icon ); ?>" aria-hidden="true"></span>
					<span class="jluxe-dashboard-metric-label"><?php echo esc_html( $label ); ?></span>
					<strong><?php echo esc_html( (string) $value ); ?></strong>
					<span class="jluxe-dashboard-metric-detail"><?php echo esc_html( $detail ); ?></span>
				</div>
			<?php endforeach; ?>
		</section>

		<?php if ( function_exists( 'jluxe_render_store_closure_control' ) ) { jluxe_render_store_closure_control( 'dashboard' ); } ?>

		<?php if ( empty( $settings['ai_assistant']['enabled'] ) ) : ?>
			<div class="notice notice-warning inline"><p>دستیار هوش مصنوعی غیرفعاله. از <a href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-ai-assistant' ) ); ?>">این‌جا</a> فعالش کن.</p></div>
		<?php elseif ( ! $ai_ready ) : ?>
			<div class="notice notice-warning inline"><p>دستیار فعال است، اما کلید API تنظیم نشده. <a href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-ai-assistant' ) ); ?>">بررسی تنظیمات دستیار</a></p></div>
		<?php endif; ?>
		<?php if ( empty( $settings['identity']['logo_id'] ) ) : ?>
			<div class="notice notice-info inline"><p>لوگوی سفارشی تنظیم نشده — از لوگوی سایت یا حالت متنی استفاده می‌شود. <a href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-identity' ) ); ?>">تنظیم هویت سایت</a></p></div>
		<?php endif; ?>
		<?php if ( ! $wc_active ) : ?>
			<div class="notice notice-error inline"><p>ووکامرس نصب/فعال نیست — بخش‌های فروشگاه، سبد و تسویه‌حساب به آن نیاز دارند.</p></div>
		<?php endif; ?>

		<section class="jluxe-dashboard-shortcuts" aria-labelledby="jluxe-dashboard-shortcuts-title">
			<div class="jluxe-dashboard-section-heading">
				<div><p class="jluxe-dashboard-kicker">میانبرها</p><h2 id="jluxe-dashboard-shortcuts-title">دسترسی سریع</h2></div>
			</div>
			<div class="jluxe-dashboard-shortcut-list">
				<a href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-advanced#jluxe-sec-seo' ) ); ?>"><span class="dashicons dashicons-search" aria-hidden="true"></span><span>تنظیمات سئو و GEO</span></a>
				<a href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-advanced#jluxe-sec-import-export' ) ); ?>"><span class="dashicons dashicons-database-export" aria-hidden="true"></span><span>برون‌بری تنظیمات</span></a>
				<?php if ( $wc_active ) : ?>
					<a href="<?php echo esc_url( admin_url( 'edit.php?post_type=product&page=jluxe-product-manager' ) ); ?>"><span class="dashicons dashicons-products" aria-hidden="true"></span><span>مدیریت آسان محصولات و AI</span></a>
					<a href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-invoice-builder' ) ); ?>"><span class="dashicons dashicons-media-spreadsheet" aria-hidden="true"></span><span>فاکتورساز</span></a>
					<a href="<?php echo esc_url( admin_url( 'admin.php?page=dsn-acf' ) ); ?>"><span class="dashicons dashicons-location-alt" aria-hidden="true"></span><span>نقشه نشان و آدرس</span></a>
					<a href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-store-status' ) ); ?>"><span class="dashicons dashicons-controls-play" aria-hidden="true"></span><span>وضعیت سفارش‌گیری</span></a>
					<a href="<?php echo esc_url( function_exists( 'jluxe_wc_orders_admin_url' ) ? jluxe_wc_orders_admin_url() : admin_url( 'edit.php?post_type=shop_order' ) ); ?>"><span class="dashicons dashicons-clipboard" aria-hidden="true"></span><span>مدیریت سفارش‌ها</span></a>
					<a href="<?php echo esc_url( admin_url( 'admin.php?page=wc-settings' ) ); ?>"><span class="dashicons dashicons-admin-settings" aria-hidden="true"></span><span>تنظیمات ووکامرس</span></a>
					<a href="<?php echo esc_url( admin_url( 'admin.php?page=wc-settings&tab=shipping' ) ); ?>"><span class="dashicons dashicons-car" aria-hidden="true"></span><span>روش‌های ارسال</span></a>
					<a href="<?php echo esc_url( admin_url( 'admin.php?page=wc-settings&tab=checkout' ) ); ?>"><span class="dashicons dashicons-money-alt" aria-hidden="true"></span><span>درگاه‌های پرداخت</span></a>
					<a href="<?php echo esc_url( wc_get_cart_url() ); ?>" target="_blank" rel="noopener noreferrer"><span class="dashicons dashicons-cart" aria-hidden="true"></span><span>مشاهدهٔ سبد خرید</span></a>
					<a href="<?php echo esc_url( wc_get_checkout_url() ); ?>" target="_blank" rel="noopener noreferrer"><span class="dashicons dashicons-yes-alt" aria-hidden="true"></span><span>مشاهدهٔ تسویه‌حساب</span></a>
				<?php endif; ?>
			</div>
			<p class="description">روش‌های ارسال، درگاه‌های پرداخت، مالیات و صفحات فروشگاه/سبد/تسویه‌حساب از تنظیمات خودِ ووکامرس خوانده می‌شوند؛ این پنل جایگزین آن‌ها نیست.</p>
		</section>

		<section class="jluxe-dashboard-feature-index" aria-labelledby="jluxe-dashboard-features-title">
			<div class="jluxe-dashboard-section-heading">
				<div><p class="jluxe-dashboard-kicker">تنظیمات موجود پوسته</p><h2 id="jluxe-dashboard-features-title">همهٔ بخش‌ها</h2></div>
				<span class="jluxe-dashboard-section-note">برای فیلتر از جست‌وجوی بالای صفحه استفاده کنید.</span>
			</div>
			<?php foreach ( $nav_groups as $group_label => $items ) : if ( 'پیشخوان' === $group_label ) { continue; } ?>
				<section class="jluxe-dashboard-feature-group" data-jluxe-settings-card-group>
					<h3><?php echo esc_html( $group_label ); ?><span><?php echo esc_html( jluxe_fa_digits( (string) count( $items ) ) ); ?></span></h3>
					<div class="jluxe-dashboard-feature-grid">
						<?php foreach ( $items as [ $slug, $label, $icon, $description ] ) : ?>
							<a class="jluxe-dashboard-feature-card" href="<?php echo esc_url( jluxe_settings_nav_item_url( $slug ) ); ?>" data-jluxe-settings-card data-jluxe-search-label="<?php echo esc_attr( $label ); ?>" data-jluxe-search-group="<?php echo esc_attr( $group_label ); ?>" data-jluxe-search-context="<?php echo esc_attr( $description ); ?>">
								<span class="jluxe-dashboard-feature-icon dashicons dashicons-<?php echo esc_attr( $icon ); ?>" aria-hidden="true"></span>
								<span class="jluxe-dashboard-feature-copy"><strong><?php echo esc_html( $label ); ?></strong><span><?php echo esc_html( $description ); ?></span></span>
								<span class="dashicons dashicons-arrow-left-alt2 jluxe-dashboard-feature-arrow" aria-hidden="true"></span>
							</a>
						<?php endforeach; ?>
					</div>
				</section>
			<?php endforeach; ?>
		</section>
		<?php
	} );
}

function jluxe_render_announcement_page(): void {
	$status   = jluxe_handle_generic_settings_save( 'jluxe-announcement' );
	$settings = jluxe_get_fresh_settings();
	$bar      = isset( $settings['announcement_bar'] ) && is_array( $settings['announcement_bar'] )
		? $settings['announcement_bar']
		: jluxe_theme_settings_defaults()['announcement_bar'];

	jluxe_settings_page_shell( 'نوار اطلاع‌رسانی', 'jluxe-announcement', $status, function () use ( $bar ) {
		$ticker_options = jluxe_announcement_ticker_options();
		?>
		<p class="description">این نوار بالای هدر نمایش داده می‌شود. پیش‌فرض، خود نوار هنگام اسکرول بالا نمی‌چسبد و فقط هدر ثابت می‌ماند؛ رفتار چسبندگی را از گزینهٔ زیر انتخاب کنید. تنظیمات نوار پایین موبایل تغییر نمی‌کند.</p>
		<form method="post">
			<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row">وضعیت</th>
					<td><label><input type="checkbox" name="announcement_bar[enabled]" value="1" <?php checked( $bar['enabled'] ); ?> /> نمایش نوار اطلاع‌رسانی در سایت</label></td>
				</tr>
				<tr>
					<th scope="row">چسبندگی هنگام اسکرول</th>
					<td>
						<label><input type="checkbox" name="announcement_bar[sticky]" value="1" <?php checked( ! empty( $bar['sticky'] ) ); ?> /> نوار اطلاع‌رسانی هنگام اسکرول به بالای صفحه بچسبد</label>
						<p class="description">خاموش: نوار با صفحه بالا می‌رود و فقط هدر ثابت می‌ماند. روشن: نوار زیر نوار مدیریت می‌ماند و هدر زیر آن قرار می‌گیرد.</p>
					</td>
				</tr>
				<tr>
					<th scope="row">نوع محتوا</th>
					<td>
						<label><input class="jluxe-announcement-mode" type="radio" name="announcement_bar[display_mode]" value="text" <?php checked( 'text', $bar['display_mode'] ?? 'text' ); ?> /> متن ثابت</label>
						&nbsp;&nbsp;
						<label><input class="jluxe-announcement-mode" type="radio" name="announcement_bar[display_mode]" value="ticker" <?php checked( 'ticker', $bar['display_mode'] ?? 'text' ); ?> /> پیام‌های متحرک (جایگزین GIF)</label>
						&nbsp;&nbsp;
						<label><input class="jluxe-announcement-mode" type="radio" name="announcement_bar[display_mode]" value="image" <?php checked( 'image', $bar['display_mode'] ?? 'text' ); ?> /> تصویر یا GIF متحرک</label>
						<p class="description">برای نوارِ «ارسال سریع»، حالتِ پیام‌های متحرک را انتخاب کنید تا نوشته‌ها بدون دانلودِ GIF و با حفظِ ظاهرِ بنر نمایش داده شوند.</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="jluxe-announcement-desktop-height">حداقل ارتفاع دسکتاپِ متن و پیام متحرک</label></th>
					<td>
						<input id="jluxe-announcement-desktop-height" type="number" name="announcement_bar[desktop_height_px]" min="48" max="120" step="1" value="<?php echo esc_attr( jluxe_announcement_height_px( $bar['desktop_height_px'] ?? 52, 48, 120, 52 ) ); ?>" class="small-text" /> <span>px</span>
						<p class="description">مقدار پیش‌فرض ۵۲px است (ارتفاع قبلیِ پیام متحرک ۶۴px بود). این مقدار حداقل است؛ اگر متن چندخطی شود، نوار برای جلوگیری از بریدن محتوا بلندتر می‌شود. ارتفاع موبایل همچنان ۴۴px می‌ماند.</p>
					</td>
				</tr>
				<tr class="jluxe-announcement-mode-panel" data-announcement-mode="text">
					<th scope="row"><label for="jluxe-announcement-message">متن پیام</label></th>
					<td>
						<textarea id="jluxe-announcement-message" name="announcement_bar[message]" rows="3" maxlength="500" class="large-text" placeholder="پیام کوتاه اطلاع‌رسانی را وارد کنید"><?php echo esc_textarea( $bar['message'] ); ?></textarea>
						<p class="description">متن به‌صورت ساده نمایش داده می‌شود؛ برای فعال‌شدن نوار، هم تیکِ نمایش را بزنید و هم متن وارد کنید.</p>
					</td>
				</tr>
				<tr class="jluxe-announcement-mode-panel" data-announcement-mode="ticker">
					<th scope="row">بنر پیام‌های متحرک</th>
					<td>
						<p>
							<label for="jluxe-announcement-ticker-layout">مدل نمایش اطلاع‌رسانی</label><br />
							<select id="jluxe-announcement-ticker-layout" name="announcement_bar[ticker_layout]">
								<?php foreach ( $ticker_options['layouts'] as $layout_value => $layout_label ) : ?>
									<option value="<?php echo esc_attr( $layout_value ); ?>" <?php selected( $bar['ticker_layout'] ?? 'classic', $layout_value ); ?>><?php echo esc_html( $layout_label ); ?></option>
								<?php endforeach; ?>
							</select>
						</p>
						<p class="description">در مدل کارت‌ها، عنوان و پیام داخل کادرهای جدا نمایش داده می‌شوند و پیوند اختیاری پایین صفحه به شکل دکمه درمی‌آید؛ برای نمایش دکمه، متن و نشانی پیوند را وارد کنید.</p>
						<p>
							<label for="jluxe-announcement-ticker-theme">رنگ‌بندی پس‌زمینه</label><br />
							<select id="jluxe-announcement-ticker-theme" name="announcement_bar[ticker_theme]">
								<option value="classic" <?php selected( $bar['ticker_theme'] ?? 'classic', 'classic' ); ?>>کلاسیک (فیروزه‌ای)</option>
								<option value="info" <?php selected( $bar['ticker_theme'] ?? 'classic', 'info' ); ?>>اطلاع‌رسانی (آبی)</option>
								<option value="warning" <?php selected( $bar['ticker_theme'] ?? 'classic', 'warning' ); ?>>هشدار (نارنجی)</option>
								<option value="discount" <?php selected( $bar['ticker_theme'] ?? 'classic', 'discount' ); ?>>تخفیف (قرمز)</option>
								<option value="success" <?php selected( $bar['ticker_theme'] ?? 'classic', 'success' ); ?>>موفقیت (سبز)</option>
								<option value="custom" <?php selected( $bar['ticker_theme'] ?? 'classic', 'custom' ); ?>>سفارشی (رنگ‌های انتخاب‌شده در بخش ظاهر)</option>
							</select>
						</p>
						<p class="description">رنگ‌بندی‌های آماده مستقل از پوسته و پالت سایت هستند؛ «سفارشی» فقط از رنگ‌های همین بخش استفاده می‌کند.</p>
						<p>
							<label for="jluxe-announcement-ticker-texture">بافت پس‌زمینه</label><br />
							<select id="jluxe-announcement-ticker-texture" name="announcement_bar[ticker_texture]">
								<?php foreach ( $ticker_options['textures'] as $texture_value => $texture_label ) : ?>
									<option value="<?php echo esc_attr( $texture_value ); ?>" <?php selected( $bar['ticker_texture'] ?? 'waves', $texture_value ); ?>><?php echo esc_html( $texture_label ); ?></option>
								<?php endforeach; ?>
							</select>
						</p>
						<p class="description">بافت به‌صورت لایه‌ای ظریف و پشت متن، جداکننده‌ها و تصویر نمایش داده می‌شود.</p>
						<p>
							<label for="jluxe-announcement-ticker-effect">افکت ورود و خروج پیام</label><br />
							<select id="jluxe-announcement-ticker-effect" name="announcement_bar[ticker_effect]">
								<?php foreach ( $ticker_options['effects'] as $effect_value => $effect_label ) : ?>
									<option value="<?php echo esc_attr( $effect_value ); ?>" <?php selected( $bar['ticker_effect'] ?? 'vertical', $effect_value ); ?>><?php echo esc_html( $effect_label ); ?></option>
								<?php endforeach; ?>
							</select>
						</p>
						<p>
							<label for="jluxe-announcement-ticker-duration">مدت نمایش کامل هر پیام</label><br />
							<select id="jluxe-announcement-ticker-duration" name="announcement_bar[ticker_message_duration_ms]">
								<?php foreach ( $ticker_options['display_duration_ms'] as $duration_value => $duration_label ) : ?>
									<option value="<?php echo esc_attr( $duration_value ); ?>" <?php selected( (int) ( $bar['ticker_message_duration_ms'] ?? 2500 ), (int) $duration_value ); ?>><?php echo esc_html( $duration_label ); ?></option>
								<?php endforeach; ?>
							</select>
						</p>
						<p>
							<label for="jluxe-announcement-ticker-gap">مکث بین پیام‌ها</label><br />
							<select id="jluxe-announcement-ticker-gap" name="announcement_bar[ticker_inter_message_gap_ms]">
								<?php foreach ( $ticker_options['inter_message_gap_ms'] as $gap_value => $gap_label ) : ?>
									<option value="<?php echo esc_attr( $gap_value ); ?>" <?php selected( (int) ( $bar['ticker_inter_message_gap_ms'] ?? 500 ), (int) $gap_value ); ?>><?php echo esc_html( $gap_label ); ?></option>
								<?php endforeach; ?>
							</select>
						</p>
						<p>
							<label for="jluxe-announcement-ticker-cycle-gap">مکث پس از آخرین پیام تا شروع دور بعد</label><br />
							<select id="jluxe-announcement-ticker-cycle-gap" name="announcement_bar[ticker_cycle_gap_ms]">
								<?php foreach ( $ticker_options['cycle_gap_ms'] as $gap_value => $gap_label ) : ?>
									<option value="<?php echo esc_attr( $gap_value ); ?>" <?php selected( (int) ( $bar['ticker_cycle_gap_ms'] ?? 500 ), (int) $gap_value ); ?>><?php echo esc_html( $gap_label ); ?></option>
								<?php endforeach; ?>
							</select>
						</p>
						<p>
							<label><input type="checkbox" name="announcement_bar[ticker_label_enabled]" value="1" <?php checked( ! empty( $bar['ticker_label_enabled'] ?? true ) ); ?> /> نمایش عنوان ثابت کنار پیام‌ها</label><br />
							<label for="jluxe-announcement-ticker-label">عنوان ثابت</label><br />
							<input id="jluxe-announcement-ticker-label" type="text" name="announcement_bar[ticker_label]" value="<?php echo esc_attr( $bar['ticker_label'] ?? 'ارسال سریع' ); ?>" class="regular-text" maxlength="80" />
						</p>
						<p class="description">با خاموش‌کردن عنوان ثابت، جداکنندهٔ کنار آن هم حذف می‌شود.</p>
						<p><label for="jluxe-announcement-ticker-messages">پیام‌های چرخشی (هر پیام در یک خط)</label><br /><textarea id="jluxe-announcement-ticker-messages" name="announcement_bar[ticker_messages]" rows="4" maxlength="500" class="large-text" placeholder="هر پیام را در یک خط بنویسید"><?php echo esc_textarea( $bar['ticker_messages'] ?? "ارسال سفارشات ثبت شده\nقبل از ساعت 11\nدر همان روز" ); ?></textarea></p>
						<p><label><input type="checkbox" name="announcement_bar[ticker_logo_enabled]" value="1" <?php checked( ! empty( $bar['ticker_logo_enabled'] ?? true ) ); ?> /> نمایش تصویر کنار پیام‌ها</label></p>
						<p><strong>تصویر کنار پیام (اختیاری)</strong></p>
						<?php jluxe_render_media_field( 'announcement_bar[ticker_logo_id]', absint( $bar['ticker_logo_id'] ?? 0 ), 'اگر انتخاب نشود، آیکون سایت استفاده می‌شود.', 'thumbnail', '56px', 'image' ); ?>
						<p><label><input type="checkbox" name="announcement_bar[ticker_logo_frame]" value="1" <?php checked( ! empty( $bar['ticker_logo_frame'] ?? true ) ); ?> /> نمایش تصویر داخل قاب دایره‌ای</label></p>
						<p class="description">با خاموش‌کردن قاب، تصویر بدون کادر و پس‌زمینه و با حفظ تناسب، متناسب با ارتفاع بنر کوچک می‌شود؛ می‌توانید تصویر شفافِ غیرلوگویی هم انتخاب کنید.</p>
						<p class="description">«مدت نمایش کامل» پس از پایان ورود و پیش از شروع محوشدن محاسبه می‌شود. مکث بین پیام‌ها جدا از مکث پایان چرخه است؛ دومی فقط پس از آخرین پیام اعمال می‌شود. حرکت با CSS اجرا می‌شود و در دستگاه‌هایی که کاهش حرکت را ترجیح می‌دهند، خلاصهٔ کامل پیام‌ها ثابت نمایش داده می‌شود.</p>
					</td>
				</tr>
				<tr class="jluxe-announcement-mode-panel" data-announcement-mode="image">
					<th scope="row">تصویر / GIF</th>
					<td>
						<?php jluxe_render_media_field( 'announcement_bar[image_id]', absint( $bar['image_id'] ?? 0 ), 'هنوز تصویری انتخاب نشده است.', 'full', '88px', 'image' ); ?>
						<p><label for="jluxe-announcement-image-alt">متن جایگزین (برای دسترس‌پذیری)</label><br /><input id="jluxe-announcement-image-alt" type="text" name="announcement_bar[image_alt]" value="<?php echo esc_attr( $bar['image_alt'] ?? '' ); ?>" class="regular-text" maxlength="250" /></p>
						<p><label for="jluxe-announcement-image-desktop-height">حداکثر ارتفاع دسکتاپِ تصویر/GIF</label><br /><input id="jluxe-announcement-image-desktop-height" type="number" name="announcement_bar[image_desktop_max_height_px]" min="0" max="600" step="1" value="<?php echo esc_attr( jluxe_announcement_height_px( $bar['image_desktop_max_height_px'] ?? 0, 0, 600, 0 ) ); ?>" class="small-text" /> <span>px</span></p>
						<p class="description">۰ یعنی اندازهٔ طبیعی فایل؛ با مقدار بزرگ‌تر، تصویر/GIF فقط متناسب کوچک می‌شود و بریده یا کشیده نمی‌شود. GIF همچنان از فایل اصلی و با همهٔ فریم‌ها نمایش داده می‌شود. قاب موبایل تغییر نمی‌کند.</p>
						<p class="description">فقط تصویرهای کتابخانهٔ رسانه قابل انتخاب‌اند. برای حفظ انیمیشن، GIF با نشانی فایل اصلی بارگذاری می‌شود، نه thumbnail.</p>
					</td>
				</tr>
				<tr>
					<th scope="row">پیوند اختیاری</th>
					<td>
						<p><label for="jluxe-announcement-link-text">متن پیوند</label><br /><input id="jluxe-announcement-link-text" type="text" name="announcement_bar[link_text]" value="<?php echo esc_attr( $bar['link_text'] ); ?>" class="regular-text" /></p>
						<p><label for="jluxe-announcement-link-url">نشانی پیوند (مسیر داخلی یا URL با http/https)</label><br /><input id="jluxe-announcement-link-url" type="text" inputmode="url" name="announcement_bar[link_url]" value="<?php echo esc_attr( $bar['link_url'] ); ?>" class="regular-text code" dir="ltr" placeholder="/shipping/ یا https://example.com" /></p>
					</td>
				</tr>
				<tr>
					<th scope="row">ظاهر</th>
					<td>
						<label>پس‌زمینه <input type="color" name="announcement_bar[background_color]" value="<?php echo esc_attr( $bar['background_color'] ); ?>" /></label>
						&nbsp;&nbsp;
						<label>رنگ متن <input type="color" name="announcement_bar[text_color]" value="<?php echo esc_attr( $bar['text_color'] ); ?>" /></label>
						<p class="description">بنرِ متن ثابت و مدلِ متحرکِ «سفارشی» از این رنگ‌ها استفاده می‌کنند؛ تغییر پوسته یا پالت سایت آن‌ها را بازنویسی نمی‌کند.</p>
					</td>
				</tr>
				<tr>
					<th scope="row">بستن نوار</th>
					<td><label><input type="checkbox" name="announcement_bar[dismissible]" value="1" <?php checked( $bar['dismissible'] ); ?> /> بازدیدکننده بتواند نوار را ببندد (تا پایان نشست مرورگر)</label></td>
				</tr>
			</table>
			<?php jluxe_settings_submit_button( true, 'announcement_bar' ); ?>
		</form>
		<?php
	} );
}

// =====================================================================
// هویت سایت + هدر (یک صفحه — لوگو/فاویکون بخشی از هدرن منطقاً)
// =====================================================================
function jluxe_render_header_page(): void {
	// طبق درخواستِ کاربر «هدر» و «منوی هدر» یک تب شدن — دو فرمِ مستقل زیرِ
	// هم، هرکدوم بخشِ خودشو ذخیره می‌کنن (جزئیات: jluxe_handle_header_combined_save).
	$status   = jluxe_handle_header_combined_save();
	$settings = jluxe_get_fresh_settings();

	jluxe_settings_page_shell( 'هدر', 'jluxe-header', $status, function () use ( $settings ) {
		?>
		<p class="description">لوگو/فاویکون/نام سایت به تب مجزای <a href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-identity' ) ); ?>">هویت سایت</a> منتقل شدن (چون روی هدر، فوتر، صفحه‌ی ورود و favicon مرورگر یکسان اثر می‌ذارن — نه فقط هدر).</p>
		<form method="post">
			<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>

			<h2>رفتار هدر</h2>
			<?php if ( function_exists( 'jluxe_hb_field_color_alpha' ) ) : ?>
				<fieldset><legend>رنگ‌های اختصاصی هدر (اختیاری)</legend><p class="description">خالی‌گذاشتن هر گزینه، رنگ فعلی پوسته را حفظ می‌کند.</p>
					<?php foreach ( array( 'background_color' => 'پس‌زمینهٔ ردیف هدر', 'text_color' => 'متن و آیکون‌های هدر', 'nav_background_color' => 'پس‌زمینهٔ ناوبری', 'nav_text_color' => 'متن ناوبری', 'nav_hover_color' => 'رنگ تأکید ناوبری' ) as $jluxe_color_key => $jluxe_color_label ) { jluxe_hb_field_color_alpha( 'header', $jluxe_color_key, $jluxe_color_label, (string) ( $settings['header'][ $jluxe_color_key ] ?? '' ) ); } ?>
				</fieldset>
			<?php endif; ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="jluxe-header-variant">طرح هدر</label></th>
					<td>
						<select id="jluxe-header-variant" name="header[variant]">
							<option value="current" <?php selected( $settings['header']['variant'] ?? 'current', 'current' ); ?>>نسخهٔ فعلی</option>
							<option value="premium" <?php selected( $settings['header']['variant'] ?? 'current', 'premium' ); ?>>بازطراحی خانه و آشپزخانه — طبیعی (اختیاری)</option>
						</select>
						<p class="description">ردیفِ جستجو و دکمه‌ها با نوار ناوبریِ کپسولی بازطراحی شده؛ نسخهٔ فعلی پیش‌فرض می‌ماند و لینک‌ها و تعاملات هدر حفظ می‌شوند.</p>
					</td>
				</tr>
				<tr>
					<th scope="row">هدر چسبان</th>
					<td><label><input type="checkbox" name="header[sticky]" value="1" <?php checked( $settings['header']['sticky'] ); ?> /> هنگام اسکرول بالای صفحه بمونه</label></td>
				</tr>
				<tr>
					<th scope="row">نمایش جستجو</th>
					<td>
						<label><input type="checkbox" name="header[show_search_desktop]" value="1" <?php checked( $settings['header']['show_search_desktop'] ?? true ); ?> /> دسکتاپ</label>
						&nbsp;&nbsp;
						<label><input type="checkbox" name="header[show_search_mobile]" value="1" <?php checked( $settings['header']['show_search_mobile'] ?? true ); ?> /> موبایل</label>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="jluxe-header-search-placeholder">متن راهنمای جستجو</label></th>
					<td>
						<input id="jluxe-header-search-placeholder" type="text" class="regular-text" maxlength="120" name="header[search_placeholder]" value="<?php echo esc_attr( $settings['header']['search_placeholder'] ?? 'جستجو در فروشگاه' ); ?>" />
						<p class="description">در کادر جستجوی موبایل، دسکتاپ و پنجرهٔ جستجو نمایش داده می‌شود.</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="jluxe-header-trending-searches">جستجوهای پرطرفدار (اختیاری)</label></th>
					<td>
						<textarea id="jluxe-header-trending-searches" name="header[trending_searches]" rows="3" maxlength="1200" class="regular-text" placeholder="عبارت‌ها را با ویرگول یا خط جدید جدا کنید"><?php echo esc_textarea( implode( "\n", (array) ( $settings['header']['trending_searches'] ?? array() ) ) ); ?></textarea>
						<p class="description">حداکثر ۱۰ عبارت، هرکدام تا ۴۰ نویسه؛ ویرگول فارسی یا انگلیسی پذیرفته می‌شود. خالی بماند، این بخش در جستجوی سایت پنهان است.</p>
					</td>
				</tr>
				<tr>
					<th scope="row">نمایش حساب کاربری</th>
					<td>
						<label><input type="checkbox" name="header[show_account_desktop]" value="1" <?php checked( $settings['header']['show_account_desktop'] ?? true ); ?> /> دسکتاپ</label>
						&nbsp;&nbsp;
						<label><input type="checkbox" name="header[show_account_mobile]" value="1" <?php checked( $settings['header']['show_account_mobile'] ?? true ); ?> /> موبایل</label>
					</td>
				</tr>
				<tr>
					<th scope="row">نمایش سبد خرید</th>
					<td>
						<label><input type="checkbox" name="header[show_cart_desktop]" value="1" <?php checked( $settings['header']['show_cart_desktop'] ?? true ); ?> /> دسکتاپ</label>
						&nbsp;&nbsp;
						<label><input type="checkbox" name="header[show_cart_mobile]" value="1" <?php checked( $settings['header']['show_cart_mobile'] ?? true ); ?> /> موبایل</label>
					</td>
				</tr>
			</table>
			<p class="description">این‌ها مربوط به ردیفِ بالای هدر هستن. نمایش/ترتیب آیتم‌های نوار پایین موبایل جدا و در تب <a href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-mobile-contact' ) ); ?>">موبایل و تماس</a> کنترل می‌شه.</p>
			<p class="description">تغییر رنگ/بک‌گراند/سایه‌ی هدر از تب <a href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-colors-typography' ) ); ?>">رنگ و تایپوگرافی</a> کنترل می‌شه (توکن‌های مشترک سراسر سایت).</p>

			<?php jluxe_settings_submit_button( false ); ?>
		</form>

		<hr style="margin:28px 0;" />

		<h2>منوی هدر</h2>
		<?php jluxe_render_header_nav_form_fields( $settings ); ?>
		<?php
	} );
}

/**
 * محتوای فرمِ «منوی هدر» — از jluxe_render_header_nav_page() جدا شده تا هم
 * از تبِ «هدر» (بالا) و هم مستقیم قابلِ رندر باشه.
 */
function jluxe_render_header_nav_form_fields( array $settings ): void {
	$items          = $settings['header_nav']['items'] ?? array();
	$categories_menu = $settings['header_nav']['categories_mega_menu'] ?? array();
	$icons          = jluxe_nav_icon_options();
	$menu_choices   = jluxe_categories_mega_menu_choices();
	?>
	<p class="description">مگامنوی «دسته‌بندی‌ها» همیشه اولین آیتمه و از دسته‌های واقعی ووکامرس ساخته می‌شه — این‌جا قابل‌مرتب‌سازی یا حذف نیست. ظاهر، آیکون، مدل بازشدن و افکت‌هایش را از بخش جداگانهٔ زیر تنظیم کن. آیتم‌های قابل‌تنظیمِ بعد از آن را با دکمه‌های بالا/پایین یا کشیدن دستگیره مرتب کن؛ لینک می‌تونه مسیر داخلی (مثلاً <code>/shop/</code>) یا آدرس کامل باشه.</p>
	<form method="post" class="jluxe-header-nav-form">
		<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>

		<p class="screen-reader-text" data-jluxe-header-nav-live aria-live="polite" aria-atomic="true"></p>
		<h3>ظاهر و رفتار مگامنوی ثابت «دسته‌بندی‌ها»</h3>
		<p class="description">در حالت «کلیک»، دکمهٔ فلش پنل را باز و بسته می‌کند؛ خودِ نوشته همچنان به مقصد فعلیِ دسته‌بندی‌ها می‌رود. آیکون SVG سفارشی، اگر وارد شود، جای آیکون آماده را می‌گیرد. این تنظیم‌ها به آیتم‌های مرتب‌شونده اضافه نمی‌شوند.</p>
		<table class="form-table" role="presentation">
			<tr>
				<th scope="row"><label for="jluxe-categories-menu-icon">آیکون نشانگر</label></th>
				<td>
					<select id="jluxe-categories-menu-icon" name="header_nav[categories_mega_menu][icon]">
						<?php foreach ( $icons as $value => $label ) : ?>
							<option value="<?php echo esc_attr( $value ); ?>" <?php selected( $categories_menu['icon'] ?? 'grid', $value ); ?>><?php echo esc_html( $label ); ?></option>
						<?php endforeach; ?>
					</select>
					<p class="description">«بدون آیکون» را انتخاب کن یا SVG دلخواه را در فیلد پایین بگذار.</p>
				</td>
			</tr>
			<tr>
				<th scope="row"><label for="jluxe-categories-menu-icon-svg">SVG سفارشی</label></th>
				<td><textarea id="jluxe-categories-menu-icon-svg" name="header_nav[categories_mega_menu][icon_svg]" rows="3" maxlength="20000" class="large-text code" dir="ltr" placeholder="&lt;svg viewBox=&quot;0 0 24 24&quot; ...&gt;...&lt;/svg&gt;"><?php echo esc_textarea( $categories_menu['icon_svg'] ?? '' ); ?></textarea><p class="description">تگ‌ها و ویژگی‌های SVG در زمان ذخیره پاک‌سازی می‌شوند؛ اسکریپت و handlerهای رویداد پذیرفته نمی‌شوند.</p></td>
			</tr>
			<tr>
				<th scope="row"><label for="jluxe-categories-menu-open-mode">مدل بازشدن پنل</label></th>
				<td>
					<select id="jluxe-categories-menu-open-mode" name="header_nav[categories_mega_menu][open_mode]">
						<?php foreach ( $menu_choices['open_mode'] as $value => $label ) : ?>
							<option value="<?php echo esc_attr( $value ); ?>" <?php selected( $categories_menu['open_mode'] ?? 'hover', $value ); ?>><?php echo esc_html( $label ); ?></option>
						<?php endforeach; ?>
					</select>
				</td>
			</tr>
			<tr>
				<th scope="row"><label for="jluxe-categories-menu-trigger-effect">افکت نشانگر</label></th>
				<td><select id="jluxe-categories-menu-trigger-effect" name="header_nav[categories_mega_menu][trigger_effect]"><?php foreach ( $menu_choices['trigger_effect'] as $value => $label ) : ?><option value="<?php echo esc_attr( $value ); ?>" <?php selected( $categories_menu['trigger_effect'] ?? 'lift', $value ); ?>><?php echo esc_html( $label ); ?></option><?php endforeach; ?></select></td>
			</tr>
			<tr>
				<th scope="row"><label for="jluxe-categories-menu-panel-effect">افکت بازشدن پنل</label></th>
				<td><select id="jluxe-categories-menu-panel-effect" name="header_nav[categories_mega_menu][panel_effect]"><?php foreach ( $menu_choices['panel_effect'] as $value => $label ) : ?><option value="<?php echo esc_attr( $value ); ?>" <?php selected( $categories_menu['panel_effect'] ?? 'fade', $value ); ?>><?php echo esc_html( $label ); ?></option><?php endforeach; ?></select></td>
			</tr>
			<tr>
				<th scope="row"><label for="jluxe-categories-menu-duration">سرعت انیمیشن</label></th>
				<td><select id="jluxe-categories-menu-duration" name="header_nav[categories_mega_menu][duration_ms]"><?php foreach ( $menu_choices['duration_ms'] as $value => $label ) : ?><option value="<?php echo esc_attr( $value ); ?>" <?php selected( (int) ( $categories_menu['duration_ms'] ?? 180 ), (int) $value ); ?>><?php echo esc_html( $label ); ?></option><?php endforeach; ?></select><p class="description">با فعال‌بودن تنظیم «کاهش حرکت» در دستگاه بازدیدکننده، انیمیشن‌ها خودکار خاموش می‌شوند.</p></td>
			</tr>
		</table>
		<h4>رنگ‌های نشانگر</h4>
		<table class="form-table" role="presentation">
			<?php foreach ( array(
				'text_color'             => 'متن نشانگر',
				'background_color'       => 'پس‌زمینهٔ عادی',
				'border_color'           => 'کادر عادی',
				'icon_background_color'  => 'پس‌زمینهٔ آیکون',
				'icon_color'             => 'رنگ آیکون',
				'hover_background_color' => 'پس‌زمینه هنگام تعامل',
				'hover_text_color'       => 'متن هنگام تعامل',
				'accent_color'           => 'رنگ تأکیدی فلش/فوکوس',
			) as $key => $label ) : ?>
				<tr><th scope="row"><label for="jluxe-categories-menu-<?php echo esc_attr( $key ); ?>"><?php echo esc_html( $label ); ?></label></th><td><input id="jluxe-categories-menu-<?php echo esc_attr( $key ); ?>" type="color" name="header_nav[categories_mega_menu][<?php echo esc_attr( $key ); ?>]" value="<?php echo esc_attr( $categories_menu[ $key ] ?? '#FFFFFF' ); ?>" /></td></tr>
			<?php endforeach; ?>
		</table>
		<h4>رنگ‌های پنل زیرمنو</h4>
		<table class="form-table" role="presentation">
			<?php foreach ( array(
				'panel_background_color' => 'پس‌زمینهٔ پنل',
				'panel_border_color'     => 'کادر پنل',
				'panel_text_color'       => 'رنگ متن پنل زیرمنو',
				'panel_accent_color'     => 'رنگِ انتخاب/تأکید در پنل',
			) as $key => $label ) : ?>
				<tr><th scope="row"><label for="jluxe-categories-menu-<?php echo esc_attr( $key ); ?>"><?php echo esc_html( $label ); ?></label></th><td><input id="jluxe-categories-menu-<?php echo esc_attr( $key ); ?>" type="color" name="header_nav[categories_mega_menu][<?php echo esc_attr( $key ); ?>]" value="<?php echo esc_attr( $categories_menu[ $key ] ?? '#FFFFFF' ); ?>" /></td></tr>
			<?php endforeach; ?>
		</table>
		<hr />
		<h3>آیتم‌های قابل‌مرتب‌سازیِ منوی هدر</h3>
		<div id="jluxe-header-nav-items" class="jluxe-header-nav-list" role="list" aria-label="آیتم‌های قابل‌تنظیمِ منوی هدر">
		<?php for ( $i = 0; $i < 8; $i++ ) :
			$item       = $items[ $i ] ?? array();
			$item_label = isset( $item['label'] ) && is_scalar( $item['label'] ) ? trim( (string) $item['label'] ) : '';
		?>
			<div class="jluxe-header-nav-item" role="listitem">
				<details class="jluxe-header-nav-item__accordion">
					<summary class="jluxe-header-nav-item__summary">
						<span class="jluxe-header-nav-item__summary-title">
							<strong class="jluxe-header-nav-item__number">آیتم <?php echo esc_html( jluxe_fa_digits( $i + 1 ) ); ?></strong>
							<span class="jluxe-header-nav-item__title" data-jluxe-header-nav-title><?php echo '' !== $item_label ? esc_html( $item_label ) : 'بدون عنوان'; ?></span>
						</span>
						<span class="jluxe-header-nav-item__summary-hint">برای ویرایش باز کنید</span>
					</summary>
					<div class="jluxe-header-nav-item__body">
						<div class="jluxe-header-nav-item__fields">
							<p>
								<label>عنوان<br />
									<input type="text" name="header_nav[items][<?php echo $i; ?>][label]" value="<?php echo esc_attr( $item['label'] ?? '' ); ?>" class="regular-text jluxe-header-nav-item__label" data-jluxe-header-nav-label />
								</label>
							</p>
							<p>
								<label>لینک<br />
									<input type="text" name="header_nav[items][<?php echo $i; ?>][url]" value="<?php echo esc_attr( $item['url'] ?? '' ); ?>" class="regular-text" dir="ltr" placeholder="/shop/" />
								</label>
							</p>
							<p>
								<label>آیکون<br />
									<select name="header_nav[items][<?php echo $i; ?>][icon]">
										<?php foreach ( $icons as $val => $label ) : ?>
											<option value="<?php echo esc_attr( $val ); ?>" <?php selected( $item['icon'] ?? '', $val ); ?>><?php echo esc_html( $label ); ?></option>
										<?php endforeach; ?>
									</select>
								</label>
							</p>
							<p>
								<label>یا کدِ SVG سفارشی (اختیاری — اگه پر بشه، به‌جای آیکونِ بالا استفاده می‌شه)<br />
									<textarea name="header_nav[items][<?php echo $i; ?>][svg]" rows="2" class="large-text code" dir="ltr" placeholder="&lt;svg viewBox=&quot;0 0 24 24&quot;&gt;...&lt;/svg&gt;"><?php echo esc_textarea( $item['svg'] ?? '' ); ?></textarea>
								</label>
							</p>
							<input type="hidden" name="header_nav[items][<?php echo $i; ?>][id]" value="<?php echo esc_attr( $item['id'] ?? '' ); ?>" />
						</div>

						<p class="description">زیرمنو (اختیاری — هر زیرمنوی بدون عنوان نادیده گرفته می‌شه):</p>
						<div class="jluxe-header-nav-item__children">
							<?php for ( $c = 0; $c < 5; $c++ ) : $child = $item['children'][ $c ] ?? array(); ?>
								<div class="jluxe-header-nav-child">
									<input type="text" name="header_nav[items][<?php echo $i; ?>][children][<?php echo $c; ?>][label]" value="<?php echo esc_attr( $child['label'] ?? '' ); ?>" placeholder="عنوان زیرمنو <?php echo esc_attr( jluxe_fa_digits( $c + 1 ) ); ?>" class="regular-text" />
									<input type="text" name="header_nav[items][<?php echo $i; ?>][children][<?php echo $c; ?>][url]" value="<?php echo esc_attr( $child['url'] ?? '' ); ?>" placeholder="/لینک/" class="regular-text" dir="ltr" />
									<select name="header_nav[items][<?php echo $i; ?>][children][<?php echo $c; ?>][icon]">
										<?php foreach ( $icons as $val => $label ) : ?>
											<option value="<?php echo esc_attr( $val ); ?>" <?php selected( $child['icon'] ?? '', $val ); ?>><?php echo esc_html( $label ); ?></option>
										<?php endforeach; ?>
									</select>
									<input type="text" name="header_nav[items][<?php echo $i; ?>][children][<?php echo $c; ?>][svg]" value="<?php echo esc_attr( $child['svg'] ?? '' ); ?>" placeholder="کدِ SVG سفارشی (اختیاری)" class="regular-text code" dir="ltr" />
								</div>
							<?php endfor; ?>
						</div>
					</div>
				</details>
				<div class="jluxe-header-nav-item__controls" role="group" aria-label="کنترل ترتیب آیتم <?php echo esc_attr( jluxe_fa_digits( $i + 1 ) ); ?>">
					<button type="button" class="jluxe-header-nav-item__drag" title="برای کشیدن و جابه‌جایی آیتم <?php echo esc_attr( jluxe_fa_digits( $i + 1 ) ); ?>" aria-label="دستگیرهٔ جابه‌جایی آیتم <?php echo esc_attr( jluxe_fa_digits( $i + 1 ) ); ?>">
						<span class="dashicons dashicons-move" aria-hidden="true"></span>
					</button>
					<button type="button" class="jluxe-header-nav-item__move-up" title="انتقال به بالا" aria-label="انتقال آیتم <?php echo esc_attr( jluxe_fa_digits( $i + 1 ) ); ?> به بالا"<?php echo 0 === $i ? ' disabled="disabled"' : ''; ?>>
						<span aria-hidden="true">↑</span>
					</button>
					<button type="button" class="jluxe-header-nav-item__move-down" title="انتقال به پایین" aria-label="انتقال آیتم <?php echo esc_attr( jluxe_fa_digits( $i + 1 ) ); ?> به پایین"<?php echo 7 === $i ? ' disabled="disabled"' : ''; ?>>
						<span aria-hidden="true">↓</span>
					</button>
				</div>
			</div>
		<?php endfor; ?>
		</div>

		<?php jluxe_settings_submit_button( false ); ?>
	</form>
	<?php
}

// =====================================================================
// هویت سایت — لوگو/فاویکون/نام سایت (روی هدر، فوتر، صفحه‌ی ورود، و
// favicon مرورگر یکسان اثر می‌ذاره؛ برای همین جدا از «هدر» شد).
// از map موجود ('jluxe-identity' → 'identity'/jluxe_sanitize_identity که
// از قبل در jluxe_settings_sections_map() تعریف شده بود) استفاده می‌کنه —
// option یا sanitizer جدید نساخته شد.
// =====================================================================
function jluxe_render_identity_page(): void {
	$status   = jluxe_handle_generic_settings_save( 'jluxe-identity' );
	$settings = jluxe_get_fresh_settings();

	jluxe_settings_page_shell( 'هویت سایت', 'jluxe-identity', $status, function () use ( $settings ) {
		?>
		<form method="post">
			<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row">لوگو (دسکتاپ)</th>
					<td><?php jluxe_render_media_field( 'identity[logo_id]', (int) $settings['identity']['logo_id'], 'اگه چیزی آپلود نکنی، لوگوی پیش‌فرضِ خودِ سایت (Customize ← هویت سایت) استفاده می‌شه؛ اگه اونم ست نشده باشه، فقط اسمِ سایت به‌صورتِ متن نشون داده می‌شه.' ); ?></td>
				</tr>
				<tr>
					<th scope="row">لوگو (موبایل)</th>
					<td><?php jluxe_render_media_field( 'identity[mobile_logo_id]', (int) $settings['identity']['mobile_logo_id'], 'اختیاریه — از همون لوگوی دسکتاپِ بالا استفاده می‌شه.' ); ?></td>
				</tr>
				<tr>
					<th scope="row">فاویکون</th>
					<td><?php jluxe_render_media_field( 'identity[favicon_id]', (int) $settings['identity']['favicon_id'], 'اگه چیزی آپلود نکنی، آیکونِ سایتِ خودِ وردپرس (Settings ← General ← Site Icon) استفاده می‌شه.' ); ?></td>
				</tr>
				<tr>
					<th scope="row"><label for="jluxe-site-name">نام سایت</label></th>
					<td><input type="text" id="jluxe-site-name" name="identity[site_name]" value="<?php echo esc_attr( $settings['identity']['site_name'] ); ?>" class="regular-text" /></td>
				</tr>
				<tr>
					<th scope="row"><label for="jluxe-short-desc">توضیح کوتاه سایت</label></th>
					<td><input type="text" id="jluxe-short-desc" name="identity[short_description]" value="<?php echo esc_attr( $settings['identity']['short_description'] ); ?>" class="large-text" /></td>
				</tr>
			</table>
			<?php jluxe_settings_submit_button( true, 'identity' ); ?>
		</form>
		<?php
	} );
}

function jluxe_render_urls_page(): void {
	$status = jluxe_handle_generic_settings_save( 'jluxe-urls' );
	$settings = jluxe_get_fresh_settings();
	$urls = $settings['urls'] ?? array();
	jluxe_settings_page_shell( 'آدرس‌های ورود و کاربر', 'jluxe-urls', $status, function () use ( $urls ) {
		$fields = array(
			'login' => array( 'آدرس صفحه ورود به سایت', jluxe_route_url( 'login' ), 'خالی = صفحهٔ حساب کاربری واقعی ووکامرس.' ),
			'dashboard' => array( 'آدرس صفحه داشبورد پنل کاربری', jluxe_route_url( 'dashboard' ), 'خالی = داشبورد واقعی ووکامرس؛ مسیر نسبی از ریشهٔ همین نصب سایت محاسبه می‌شود.' ),
			'orders' => array( 'آدرس صفحه سفارش‌های کاربر', jluxe_route_url( 'orders' ), 'خالی = مسیر سفارش‌های واقعی ووکامرس.' ),
			'track_order' => array( 'آدرس صفحه پیگیری سفارش', '/track-order', 'آدرس صفحه پیگیری سفارش (پیش‌فرض: /track-order)' ),
			'thankyou_orders' => array( 'آدرس مشاهده سفارش‌ها در صفحه تشکر از خرید', jluxe_route_url( 'thankyou_orders' ), 'خالی = سفارش‌های کاربر واردشده، یا پیگیری سفارش برای مهمان.' ),
		); ?>
		<form method="post"><?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?><table class="form-table" role="presentation">
		<?php foreach ( $fields as $key => $field ) : ?><tr><th scope="row"><label for="jluxe-url-<?php echo esc_attr( $key ); ?>"><?php echo esc_html( $field[0] ); ?></label></th><td><div class="custom-url-field"><input type="text" id="jluxe-url-<?php echo esc_attr( $key ); ?>" name="urls[<?php echo esc_attr( $key ); ?>]" value="<?php echo esc_attr( $urls[ $key ] ?? $field[1] ); ?>" class="regular-text" placeholder="<?php echo esc_attr( $field[1] ); ?>" dir="ltr"><p class="description"><?php echo esc_html( $field[2] ); ?></p></div></td></tr><?php endforeach; ?>
		</table><?php jluxe_settings_submit_button( true, 'urls' ); ?></form><?php
	} );
}

/**
 * یک آیتم HTML برای «نمادهای سایت» در فوتر — هر آیتم می‌تواند هر کد HTML
 * مجازِ دلخواهی داشته باشد (مثلاً enamad، ساماندهی، ترب، زرین‌پال و ...).
 */
function jluxe_render_trust_badge_item_fields( int $index, array $badge ): void {
	$name = "footer[trust_badges][{$index}]";
	$html = isset( $badge['html'] ) ? (string) $badge['html'] : '';
	$link = isset( $badge['link'] ) ? (string) $badge['link'] : '';

	// سازگاری با داده‌های قدیمی image_id/link.
	if ( '' === trim( $html ) && ! empty( $badge['image_id'] ) ) {
		$image_url = wp_get_attachment_image_url( (int) $badge['image_id'], 'full' );
		if ( $image_url ) {
			$img = '<img src="' . esc_url( $image_url ) . '" alt="نماد اعتماد" style="width:100%;height:auto;max-width:100%;object-fit:contain;" />';
			$html = ! empty( $badge['link'] ) ? '<a target="_blank" rel="noopener noreferrer" href="' . esc_url( $badge['link'] ) . '">' . $img . '</a>' : $img;
		}
	}
	?>
	<div class="custom-list-item jluxe-site-badge-item" data-id="<?php echo esc_attr( wp_generate_uuid4() ); ?>">
		<div class="jluxe-site-badge-field">
			<label>لینک اعتبارسنجی / مقصد (اختیاری)</label>
			<input type="url" name="footer[trust_badges][][link]" class="field-link regular-text" dir="ltr" placeholder="https://trustseal.enamad.ir/?id=..." value="<?php echo esc_attr( $link ); ?>" />
		</div>
		<div class="jluxe-site-badge-field">
			<label>کد HTML نماد (اختیاری)</label>
			<textarea name="footer[trust_badges][][html]" placeholder="کد HTML اینماد، ساماندهی، ترب، زرین‌پال و ..." class="field-html" rows="7" dir="ltr"><?php echo esc_textarea( $html ); ?></textarea>
		</div>
		<button type="button" class="button jluxe-site-badge-remove">حذف</button>
	</div>
	<?php
}

/**
 * یک لینکِ داخلِ یک ستونِ فوتر — repeater تودرتو (هر ستون خودش یک لیستِ
 * پویای لینک داره)؛ data-group="links" در هر سه ستون یکسانه چون
 * renumberRepeater فقط داخل نزدیک‌ترین .jluxe-repeater-list اسکوپ می‌شه
 * (نه سراسری)، پس تداخلی بین ستون‌ها پیش نمیاد.
 */
function jluxe_render_footer_link_item_fields( string $col_name, int $index, array $link, array $icons ): void {
	$name = "{$col_name}[links][{$index}]";
	?>
	<div class="jluxe-repeater-item">
		<div class="jluxe-repeater-item-head">
			<span class="jluxe-repeater-handle dashicons dashicons-menu"></span>
			<span>لینک <span class="jluxe-repeater-index"><?php echo esc_html( jluxe_fa_digits( $index + 1 ) ); ?></span></span>
			<a href="#" class="jluxe-repeater-remove" title="حذف">✕</a>
		</div>
		<div class="jluxe-repeater-row" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
			<input type="text" name="<?php echo esc_attr( $name ); ?>[label]" value="<?php echo esc_attr( $link['label'] ?? '' ); ?>" class="regular-text" placeholder="عنوان لینک" />
			<input type="text" name="<?php echo esc_attr( $name ); ?>[url]" value="<?php echo esc_attr( $link['url'] ?? '' ); ?>" class="regular-text" dir="ltr" placeholder="/لینک/" />
			<select name="<?php echo esc_attr( $name ); ?>[icon]">
				<?php foreach ( $icons as $val => $label ) : ?>
					<option value="<?php echo esc_attr( $val ); ?>" <?php selected( $link['icon'] ?? '', $val ); ?>><?php echo esc_html( $label ); ?></option>
				<?php endforeach; ?>
			</select>
			<input type="text" name="<?php echo esc_attr( $name ); ?>[svg]" value="<?php echo esc_attr( $link['svg'] ?? '' ); ?>" class="regular-text code" dir="ltr" placeholder="یا کدِ SVG سفارشی (اختیاری)" />
		</div>
	</div>
	<?php
}

// =====================================================================
// فوتر
// =====================================================================
function jluxe_render_footer_page(): void {
	$status   = jluxe_handle_generic_settings_save( 'jluxe-footer' );
	$settings = jluxe_get_fresh_settings();

	jluxe_settings_page_shell( 'فوتر', 'jluxe-footer', $status, function () use ( $settings ) {
		?>
		<form method="post">
			<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row">نمایش فوتر</th>
					<td><label><input type="checkbox" name="footer[enabled]" value="1" <?php checked( $settings['footer']['enabled'] ); ?> /> فوتر در سایت نمایش داده بشه</label></td>
				</tr>
				<tr>
					<th scope="row"><label for="jluxe-footer-variant">طرح فوتر</label></th>
					<td>
						<select id="jluxe-footer-variant" name="footer[variant]">
							<option value="current" <?php selected( $settings['footer']['variant'] ?? 'current', 'current' ); ?>>نسخهٔ فعلی</option>
							<option value="premium" <?php selected( $settings['footer']['variant'] ?? 'current', 'premium' ); ?>>بازطراحی خانه و آشپزخانه — طبیعی (اختیاری)</option>
						</select>
						<p class="description">ساختار چندبخشیِ تازه با نوار مزیت، پنل معرفی و پشتیبانی، کارت‌های لینک و نمادها؛ چیدمان واکنش‌گرا حفظ می‌شود و نسخهٔ فعلی پیش‌فرض می‌ماند.</p>
					</td>
				</tr>
				<tr>
					<th scope="row">نوار رنگیِ تزئینی زیر فوتر</th>
					<td>
						<label><input type="checkbox" name="footer[show_gradient_strip]" value="1" <?php checked( $settings['footer']['show_gradient_strip'] ); ?> /> یک نوار گرادیانِ نازک (بر پایه‌ی رنگ اصلی/ثانویه) زیر فوتر نشون بده</label>
						<p class="description">پیش‌فرض خاموشه — این المان قبلاً در زرین وجود نداشت.</p>
					</td>
				</tr>
			</table>

			<h3>پس‌زمینه‌ی فوتر</h3>
			<?php
			$jluxe_bg            = $settings['footer']['background'];
			$jluxe_palette          = jluxe_electric_indigo_palette();
			$jluxe_royal_palette    = jluxe_royal_orchid_palette();
			$jluxe_dodger_palette   = jluxe_dodger_blue_palette();
			$jluxe_bubblegum_palette = jluxe_bubblegum_pink_palette();
			// گزینه‌های قبلی و پالت‌های انتخابی حفظ می‌شوند؛ برای پس‌زمینهٔ فوتر
			// فقط shadeهای دارای کنتراست سفیدِ مناسب به swatchها اضافه می‌شوند.
			$jluxe_bg_presets  = array(
				'#1E293B', '#27272A', '#0F3D3E', '#3B0764', '#4C0519', '#334155', '#3F2A1D', '#E7DFD3',
				$jluxe_palette['900'], $jluxe_palette['800'], $jluxe_palette['700'], $jluxe_palette['600'],
				$jluxe_palette['500'], $jluxe_palette['400'], $jluxe_palette['300'], $jluxe_palette['50'],
				$jluxe_royal_palette['950'], $jluxe_royal_palette['900'], $jluxe_royal_palette['800'],
				$jluxe_royal_palette['700'], $jluxe_royal_palette['600'], $jluxe_royal_palette['500'],
				$jluxe_royal_palette['400'], $jluxe_royal_palette['300'], $jluxe_royal_palette['200'],
				$jluxe_royal_palette['100'], $jluxe_royal_palette['50'],
				$jluxe_dodger_palette['950'], $jluxe_dodger_palette['900'], $jluxe_dodger_palette['800'],
				$jluxe_dodger_palette['700'], $jluxe_dodger_palette['600'],
				$jluxe_bubblegum_palette['950'], $jluxe_bubblegum_palette['900'], $jluxe_bubblegum_palette['800'],
				$jluxe_bubblegum_palette['700'], $jluxe_bubblegum_palette['600'],
			);
			// گرادیان‌های قبلی دست‌نخورده‌اند؛ نمونه‌های رنگی تیره هم کنتراست سفید
			// و خوانایی متن روی تمام طولِ نوار را حفظ می‌کنند.
			$jluxe_gradient_presets = array(
				array( 'label' => 'آبی نیمه‌شب', 'colors' => array( '#0F172A', '#1E3A5F' ) ),
				array( 'label' => 'بنفش رویایی', 'colors' => array( '#2D1B4E', '#6B21A8' ) ),
				array( 'label' => 'زمردیِ تیره', 'colors' => array( '#052E16', '#0F3D2E' ) ),
				array( 'label' => 'طلاییِ گرم', 'colors' => array( '#451A03', '#92400E' ) ),
				array( 'label' => 'خاکستریِ شیک', 'colors' => array( '#18181B', '#3F3F46' ) ),
				array( 'label' => 'یاقوتیِ تیره', 'colors' => array( '#4C0519', '#881337' ) ),
				array( 'label' => 'نیلی الکتریکی', 'colors' => array( $jluxe_palette['500'], $jluxe_palette['700'] ) ),
				array( 'label' => 'نیلی روشن', 'colors' => array( $jluxe_palette['300'], $jluxe_palette['500'] ) ),
				array( 'label' => 'Royal Orchid', 'colors' => array( $jluxe_royal_palette['600'], $jluxe_royal_palette['800'] ) ),
				array( 'label' => 'ارکید روشن', 'colors' => array( $jluxe_royal_palette['400'], $jluxe_royal_palette['700'] ) ),
				array( 'label' => 'Dodger Blue تیره', 'colors' => array( $jluxe_dodger_palette['700'], $jluxe_dodger_palette['900'] ) ),
				array( 'label' => 'Bubblegum Pink تیره', 'colors' => array( $jluxe_bubblegum_palette['700'], $jluxe_bubblegum_palette['950'] ) ),
			);
			$jluxe_bg_dirs     = array(
				'to top'          => 'از پایین به بالا',
				'to bottom'       => 'از بالا به پایین',
				'to left'         => 'از راست به چپ',
				'to right'        => 'از چپ به راست',
				'to top left'     => 'مورب — پایین‌راست به بالا‌چپ',
				'to top right'    => 'مورب — پایین‌چپ به بالا‌راست',
				'to bottom left'  => 'مورب — بالا‌راست به پایین‌چپ',
				'to bottom right' => 'مورب — بالا‌چپ به پایین‌راست',
			);
			?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row">نوع پس‌زمینه</th>
					<td>
						<?php
						/*
						 * <select> عمداً به‌جای رادیو — applyConditionalFields()
						 * (assets/js/theme-settings-admin.js) روی هر
						 * [data-jluxe-toggle-id] مقدارِ .val() رو می‌خونه؛ روی
						 * یک select این دقیقاً گزینه‌ی انتخاب‌شده‌ست، ولی روی
						 * چند <input type="radio"> که همه data-jluxe-toggle-id
						 * یکسان دارن، .val() برای هرکدوم فقط valueِ ثابتِ خودشه
						 * (نه وضعیتِ checked)، پس نمایش/مخفیِ ردیف‌های
						 * پایین همیشه براساسِ آخرین رادیوی پردازش‌شده تعیین
						 * می‌شد، نه انتخابِ واقعیِ کاربر (باگِ واقعیِ گزارش‌شده:
						 * «رنگ ثابت» رو انتخاب می‌کنم ولی فیلدِ رنگ ظاهر
						 * نمی‌شه).
						 */
						?>
						<select id="jluxe-footer-bg-mode" name="footer[background][mode]" data-jluxe-toggle-id="jluxe-footer-bg">
							<option value="default" <?php selected( $jluxe_bg['mode'], 'default' ); ?>>پیش‌فرض (بدون رنگ اضافه)</option>
							<option value="solid" <?php selected( $jluxe_bg['mode'], 'solid' ); ?>>رنگ ثابت</option>
							<option value="gradient" <?php selected( $jluxe_bg['mode'], 'gradient' ); ?>>گرادیانت</option>
						</select>
					</td>
				</tr>
				<tr data-jluxe-show-if="jluxe-footer-bg:solid">
					<th scope="row">رنگ</th>
					<td>
						<input type="text" name="footer[background][solid_color]" value="<?php echo esc_attr( $jluxe_bg['solid_color'] ); ?>" class="jluxe-color-field" />
						<div class="jluxe-color-presets">
							<?php foreach ( $jluxe_bg_presets as $jluxe_preset ) : ?>
								<button type="button" class="jluxe-color-preset-swatch" data-jluxe-fill-color="<?php echo esc_attr( $jluxe_preset ); ?>" style="background:<?php echo esc_attr( $jluxe_preset ); ?>" title="<?php echo esc_attr( $jluxe_preset ); ?>"></button>
							<?php endforeach; ?>
						</div>
					</td>
				</tr>
				<tr data-jluxe-show-if="jluxe-footer-bg:gradient">
					<th scope="row">جهت گرادیانت</th>
					<td>
						<select name="footer[background][gradient_direction]">
							<?php foreach ( $jluxe_bg_dirs as $jluxe_dir_val => $jluxe_dir_label ) : ?>
								<option value="<?php echo esc_attr( $jluxe_dir_val ); ?>" <?php selected( $jluxe_bg['gradient_direction'], $jluxe_dir_val ); ?>><?php echo esc_html( $jluxe_dir_label ); ?></option>
							<?php endforeach; ?>
						</select>
					</td>
				</tr>
				<tr data-jluxe-show-if="jluxe-footer-bg:gradient">
					<th scope="row">رنگ‌های گرادیانت</th>
					<td>
						<p class="description">حداقل ۲، حداکثر ۴ رنگ — خونه‌ی خالی نادیده گرفته می‌شه.</p>
						<p class="description" style="margin-top:10px;margin-bottom:4px;">طیف‌های آماده — با یک کلیک رنگ ۱ و ۲ رو پر می‌کنه:</p>
						<div class="jluxe-gradient-presets" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
							<?php foreach ( $jluxe_gradient_presets as $jluxe_gp ) : ?>
								<button
									type="button"
									class="jluxe-gradient-preset-swatch"
									data-jluxe-fill-gradient="<?php echo esc_attr( implode( ',', $jluxe_gp['colors'] ) ); ?>"
									style="background:linear-gradient(135deg, <?php echo esc_attr( implode( ', ', $jluxe_gp['colors'] ) ); ?>);width:60px;height:34px;border-radius:8px;border:1px solid var(--jluxe-admin-border);cursor:pointer;"
									title="<?php echo esc_attr( $jluxe_gp['label'] ); ?>"
								></button>
							<?php endforeach; ?>
						</div>
						<?php for ( $jluxe_gc_i = 0; $jluxe_gc_i < 4; $jluxe_gc_i++ ) : ?>
							<div style="margin-bottom:8px;">
								<input type="text" name="footer[background][gradient_colors][<?php echo esc_attr( $jluxe_gc_i ); ?>]" value="<?php echo esc_attr( $jluxe_bg['gradient_colors'][ $jluxe_gc_i ] ?? '' ); ?>" class="jluxe-color-field" placeholder="رنگ <?php echo esc_html( jluxe_fa_digits( $jluxe_gc_i + 1 ) ); ?><?php echo $jluxe_gc_i < 2 ? '' : ' (اختیاری)'; ?>" />
								<div class="jluxe-color-presets">
									<?php foreach ( $jluxe_bg_presets as $jluxe_preset ) : ?>
										<button type="button" class="jluxe-color-preset-swatch" data-jluxe-fill-color="<?php echo esc_attr( $jluxe_preset ); ?>" style="background:<?php echo esc_attr( $jluxe_preset ); ?>" title="<?php echo esc_attr( $jluxe_preset ); ?>"></button>
									<?php endforeach; ?>
								</div>
							</div>
						<?php endfor; ?>
					</td>
				</tr>
			</table>

			<h3>رنگ متن و لینک‌های فوتر</h3>
			<p class="description">خالی = همون رنگ‌های پیش‌فرضِ فعلیِ تم (بدون تغییر).</p>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row">رنگ متن فوتر</th>
					<td>
						<input type="text" name="footer[text_color]" value="<?php echo esc_attr( $settings['footer']['text_color'] ); ?>" class="jluxe-color-field" />
						<p class="description">متن معرفی برند، عنوان و توضیح کارت‌های مزیت، ساعات و متن پشتیبانی، عنوان ستون‌های لینک و کپی‌رایت.</p>
					</td>
				</tr>
				<tr>
					<th scope="row">رنگ لینک‌ها</th>
					<td>
						<input type="text" name="footer[link_color]" value="<?php echo esc_attr( $settings['footer']['link_color'] ); ?>" class="jluxe-color-field" />
						<p class="description">رنگ لینک‌های ستون‌ها، شماره‌های تماس و شبکه‌های اجتماعی.</p>
					</td>
				</tr>
				<tr>
					<th scope="row">رنگ لینک‌ها (هاور/انتخاب)</th>
					<td>
						<input type="text" name="footer[link_hover_color]" value="<?php echo esc_attr( $settings['footer']['link_hover_color'] ); ?>" class="jluxe-color-field" />
						<p class="description">برای هاور، فوکوس صفحه‌کلید و فعال‌سازی لینک.</p>
					</td>
				</tr>
			</table>

			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="jluxe-footer-brand-description">معرفی برند در فوتر</label></th>
					<td>
						<textarea id="jluxe-footer-brand-description" name="footer[brand_description]" rows="4" class="large-text"><?php echo esc_textarea( $settings['footer']['brand_description'] ?? '' ); ?></textarea>
						<p class="description">این متن فقط در فوتر نمایش داده می‌شود و با توضیح کوتاه هویت سایت و متادیتای سئو یکی نیست.</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="jluxe-support-hours">ساعات پشتیبانی</label></th>
					<td>
						<input type="text" id="jluxe-support-hours" name="footer[support_hours]" value="<?php echo esc_attr( $settings['footer']['support_hours'] ); ?>" class="regular-text" />
						<p class="description">این متن توضیحیِ فوتر است. برای تعیین روزها/ساعت‌هایی که شمارهٔ فوتر تماس مستقیم می‌گیرد، <a href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-ai-assistant#jluxe-phone-hours-settings' ) ); ?>">برنامهٔ پاسخگویی تلفنی</a> را در تنظیمات دستیار هوشمند فعال کنید؛ بیرون از آن زمان‌ها، کلیک روی شماره به‌جای تماس، راه‌های آنلاینِ فعال را نشان می‌دهد.</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="jluxe-support-text">متن پشتیبانی متنی</label></th>
					<td>
						<input type="text" id="jluxe-support-text" name="footer[support_text]" value="<?php echo esc_attr( $settings['footer']['support_text'] ?? '' ); ?>" class="large-text" placeholder="فقط راه‌های پشتیبانیِ فعال و تأییدشده را بنویسید" />
						<p class="description">این متن در خط «پشتیبانی متنی» فوتر نمایش داده می‌شود.</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="jluxe-copyright">متن کپی‌رایت</label></th>
					<td><input type="text" id="jluxe-copyright" name="footer[copyright]" value="<?php echo esc_attr( $settings['footer']['copyright'] ); ?>" class="regular-text" placeholder="خالی = پیش‌فرض (© سال جاری + نام سایت)" /></td>
				</tr>
			</table>

			<h3>کارت‌های مزیت (نشان‌های اعتماد فوتر)</h3>
			<p class="description">
				<label for="jluxe-feature-cards-icon-color">رنگِ اختصاصیِ آیکون‌ها:</label>
				<input type="text" id="jluxe-feature-cards-icon-color" name="footer[feature_cards_icon_color]" value="<?php echo esc_attr( $settings['footer']['feature_cards_icon_color'] ); ?>" class="jluxe-color-field" />
				— خالی یعنی از رنگِ اصلیِ سایت (Primary) پیروی می‌کنه؛ اگه اینجا رنگی انتخاب کنی، فقط همین ۴ آیکون بدونِ توجه به پالتِ کلی همون رنگ می‌مونن.
			</p>
			<?php
			// آیکونِ هر کارتِ مزیت قبلاً کلاً از کد میومد (غیرقابل‌انتخاب) —
			// حالا از همون مجموعه‌ی مشترکِ منو + یک کلیدِ اضافیِ مخصوصِ فوتر
			// (badge-percent، برای سازگاری با دیتای پیش‌فرضِ «بهترین قیمت»)
			// قابل‌انتخابه.
			$jluxe_feature_icons = jluxe_nav_icon_options();
			unset( $jluxe_feature_icons[''] );
			$jluxe_feature_icons['badge-percent'] = 'برچسبِ درصد';
			?>
			<table class="form-table" role="presentation">
				<?php foreach ( $settings['footer']['feature_cards'] as $i => $card ) : ?>
					<tr>
						<th scope="row">مزیت <?php echo esc_html( jluxe_fa_digits( $i + 1 ) ); ?></th>
						<td>
							<label><input type="checkbox" name="footer[feature_cards][<?php echo esc_attr( $i ); ?>][enabled]" value="1" <?php checked( $card['enabled'] ); ?> /> فعال</label>
							<br /><br />
							<input type="text" name="footer[feature_cards][<?php echo esc_attr( $i ); ?>][title]" value="<?php echo esc_attr( $card['title'] ); ?>" class="regular-text" placeholder="عنوان" />
							<input type="text" name="footer[feature_cards][<?php echo esc_attr( $i ); ?>][subtitle]" value="<?php echo esc_attr( $card['subtitle'] ); ?>" class="regular-text" placeholder="توضیح کوتاه" />
							<select name="footer[feature_cards][<?php echo esc_attr( $i ); ?>][icon]">
								<?php foreach ( $jluxe_feature_icons as $val => $label ) : ?>
									<option value="<?php echo esc_attr( $val ); ?>" <?php selected( $card['icon'], $val ); ?>><?php echo esc_html( $label ); ?></option>
								<?php endforeach; ?>
							</select>
							<input type="text" name="footer[feature_cards][<?php echo esc_attr( $i ); ?>][svg]" value="<?php echo esc_attr( $card['svg'] ?? '' ); ?>" class="regular-text code" dir="ltr" placeholder="یا کدِ SVG سفارشی (اختیاری)" />
						</td>
					</tr>
				<?php endforeach; ?>
			</table>
			<p class="description">
				<label for="jluxe-feature-cards-mobile-columns">تعداد ستون در موبایل:</label>
				<select id="jluxe-feature-cards-mobile-columns" name="footer[feature_cards_mobile_columns]">
					<option value="1" <?php selected( $settings['footer']['feature_cards_mobile_columns'], 1 ); ?>>۱ ستونه (هر مزیت یک ردیف کامل)</option>
					<option value="2" <?php selected( $settings['footer']['feature_cards_mobile_columns'], 2 ); ?>>۲ ستونه</option>
				</select>
				— طرح پیشنهادیِ موبایل دو ستونه است؛ در دسکتاپ هر ۴ مزیت در یک ردیف نمایش داده می‌شن.
			</p>

			<h3>ستون‌های لینک فوتر</h3>
			<p class="description">حداکثر ۳ ستون؛ عنوان خالی یعنی اون ستون نمایش داده نمی‌شه. داخل هر ستون هر تعداد لینک که بخواید اضافه/حذف کنید.</p>
			<?php
			$jluxe_link_columns = $settings['footer']['link_columns'] ?? array();
			$jluxe_footer_icons = jluxe_nav_icon_options();
			for ( $jluxe_col_i = 0; $jluxe_col_i < 3; $jluxe_col_i++ ) :
				$jluxe_col      = $jluxe_link_columns[ $jluxe_col_i ] ?? array();
				$jluxe_col_name = "footer[link_columns][{$jluxe_col_i}]";
				?>
				<div style="border:1px solid var(--jluxe-admin-border);border-radius:6px;padding:12px;margin-bottom:12px;">
					<p>
						<label>عنوان ستون <?php echo esc_html( jluxe_fa_digits( $jluxe_col_i + 1 ) ); ?><br />
							<input type="text" name="<?php echo esc_attr( $jluxe_col_name ); ?>[title]" value="<?php echo esc_attr( $jluxe_col['title'] ?? '' ); ?>" class="regular-text" placeholder="مثلاً راهنما" />
						</label>
					</p>
					<div class="jluxe-repeater" data-max="8">
						<div class="jluxe-repeater-list" data-group="links">
							<?php foreach ( $jluxe_col['links'] ?? array() as $jluxe_link_i => $jluxe_link ) : ?>
								<?php jluxe_render_footer_link_item_fields( $jluxe_col_name, $jluxe_link_i, $jluxe_link, $jluxe_footer_icons ); ?>
							<?php endforeach; ?>
						</div>
						<script type="text/template" class="jluxe-repeater-template"><?php jluxe_render_footer_link_item_fields( $jluxe_col_name, 0, array(), $jluxe_footer_icons ); ?></script>
						<button type="button" class="button jluxe-repeater-add">+ افزودن لینک</button>
					</div>
				</div>
			<?php endfor; ?>

			<table class="form-table" role="presentation">
				<tr>
					<th scope="row">عنوانِ بخشِ نمادها</th>
					<td>
						<input type="text" name="footer[trust_badges_title]" class="regular-text" value="<?php echo esc_attr( $settings['footer']['trust_badges_title'] ?? 'نمادهای اعتماد' ); ?>" />
						<p class="description">متنی که بالای نمادهای سایت (اینماد، ساماندهی و ...) در فوتر نشون داده می‌شه.</p>
					</td>
				</tr>
				<tr>
					<th scope="row">نمادهای سایت (HTML)</th>
					<td>
						<div class="jluxe-site-badges-editor" data-jluxe-site-badges>
							<div class="jluxe-site-badges-items">
								<?php
								$jluxe_badge_rows = ! empty( $settings['footer']['trust_badges'] ) ? $settings['footer']['trust_badges'] : array( array() );
								foreach ( $jluxe_badge_rows as $i => $badge ) {
									jluxe_render_trust_badge_item_fields( (int) $i, is_array( $badge ) ? $badge : array() );
								}
								?>
							</div>
							<div class="jluxe-site-badges-actions">
								<button type="button" class="button button-primary jluxe-site-badge-add">افزودن آیتم جدید</button>
							</div>
							<template class="jluxe-site-badge-template"><?php jluxe_render_trust_badge_item_fields( 0, array() ); ?></template>
						</div>
						<textarea name="footer[trust_badges_json]" class="jluxe-site-badges-json" hidden><?php echo esc_textarea( wp_json_encode( array_values( array_map( static function ( $badge ) { return array( 'html' => isset( $badge['html'] ) ? (string) $badge['html'] : '', 'link' => isset( $badge['link'] ) ? (string) $badge['link'] : '' ); }, $settings['footer']['trust_badges'] ) ), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) ); ?></textarea>
						<p class="description">لینک اعتبارسنجی را جداگانه وارد کن یا کد HTML رسمی نماد را دقیقاً از سرویس مربوطه قرار بده. برای اینماد، کد رسمی شامل <code>&lt;script src="https://trustseal.enamad.ir/..."&gt;</code> را وارد کن.</p>
					</td>
				</tr>
			</table>
			<?php jluxe_settings_submit_button( true, 'footer' ); ?>
		</form>
		<?php
	} );
}

// =====================================================================
// رنگ و تایپوگرافی — طبق درخواستِ کاربر («رنگ و ظاهر + تایپوگرافی رو یکی
// کن») حالا دو فرمِ مستقل (رنگ‌ها، تایپوگرافی — هرکدوم توی آکاردئونِ خودش)
// روی یک صفحه‌ان؛ منطقِ ذخیره‌سازیِ هرکدوم دست‌نخورده مونده. صفحاتِ قدیمی
// (jluxe-colors/jluxe-typography) طبقِ همون الگوی jluxe-header-nav فقط
// ریدایرکت می‌کنن.
// =====================================================================
function jluxe_render_colors_page(): void {
	wp_safe_redirect( admin_url( 'admin.php?page=jluxe-colors-typography' ) );
	exit;
}

function jluxe_render_typography_page(): void {
	wp_safe_redirect( admin_url( 'admin.php?page=jluxe-colors-typography' ) );
	exit;
}

function jluxe_render_colors_typography_page(): void {
	$status   = jluxe_handle_colors_typography_combined_save();
	$settings = jluxe_get_fresh_settings();

	jluxe_settings_page_shell( 'رنگ و تایپوگرافی', 'jluxe-colors-typography', $status, function () use ( $settings ) {
		$color_labels = array(
			'primary'    => array( 'رنگ اصلی', 'همهٔ دکمه‌های عمومی، افزودن به سبد، ثبت سفارش و CTAهای storefront.' ),
			'secondary'  => array( 'رنگ ثانویه', 'لینک‌ها و عناصر کم‌اهمیت‌تر.' ),
			'background' => array( 'پس‌زمینه', 'پس‌زمینه‌ی کلی صفحات.' ),
			'success'    => array( 'رنگ موفقیت', 'وضعیت موجود/تکمیل‌شده.' ),
			'accent'     => array( 'رنگ تأکیدی', 'بج‌های ویژه/برچسب.' ),
		);
		$presets = jluxe_get_design_presets();
		?>

		<details class="jluxe-hb-section-details" id="jluxe-sec-presets" open>
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-art"></span>
				<strong class="jluxe-hb-type-label">پریست‌های آماده</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<p class="description">هرکدوم رو بزنی، رنگ‌ها و تایپوگرافی یکجا با مقادیرِ همون پریست جایگزین می‌شن — دقیقاً همون دو فرمِ پایین رو پر می‌کنه، پس بعدش هم می‌تونی دستی ریزه‌کاری کنی. هیچ بخشِ دیگه‌ای (لوگو، متن، تصاویر) دست‌نمی‌خوره.</p>
				<div class="jluxe-preset-grid">
					<?php foreach ( $presets as $id => $preset ) : ?>
						<form method="post" class="jluxe-preset-card">
							<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
							<input type="hidden" name="jluxe_apply_preset" value="1" />
							<input type="hidden" name="jluxe_preset_id" value="<?php echo esc_attr( $id ); ?>" />
							<div class="jluxe-preset-swatches" style="background:<?php echo esc_attr( $preset['colors']['background'] ); ?>">
								<?php foreach ( array( 'primary', 'secondary', 'accent', 'success' ) as $key ) : ?>
									<span class="jluxe-preset-dot" style="background:<?php echo esc_attr( $preset['colors'][ $key ] ); ?>"></span>
								<?php endforeach; ?>
							</div>
							<strong class="jluxe-preset-label"><?php echo esc_html( $preset['label'] ); ?></strong>
							<p class="description jluxe-preset-desc"><?php echo esc_html( $preset['description'] ); ?></p>
							<button type="submit" class="button button-secondary">اعمال این پریست</button>
						</form>
					<?php endforeach; ?>
				</div>
			</div>
		</details>

		<details class="jluxe-hb-section-details" id="jluxe-sec-visual-design" open>
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-admin-customizer"></span>
				<strong class="jluxe-hb-type-label">طراحی یکپارچهٔ کل سایت</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<p class="description">یک ظاهر کامل و اختیاری برای کل سایت، شامل هدر، فوتر، کارت‌های محصول، دکمه‌ها، فرم‌ها، سبد، تسویه‌حساب و صفحات محتوا. فقط لایهٔ بصری تغییر می‌کند؛ محتوای واقعی PHP/WooCommerce، سئو و تعامل‌ها حفظ می‌شوند. «نسخهٔ فعلی» پیش‌فرض است و انتخاب‌های جداگانهٔ هدر/فوتر/کارت محصول هم باقی می‌مانند. «مریم‌گلی و گردویی» پالت مستقل سبز عمیق، کرم گرم، گردویی، طلایی مات، سفید صدفی، مریم‌گلی، ذغالی گرم و تراکوتا را با گوشه‌های نرم، کنتراست خوانا و حرکت کم‌دامنه اعمال می‌کند؛ طلایی فقط برای جزئیات است و برای متن کوچک استفاده نمی‌شود. برای بازگشت، «نسخهٔ فعلی سایت» را انتخاب و ذخیره کنید.</p>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="jluxe-visual-design-variant">سبک کلی فروشگاه</label></th>
							<td>
								<select id="jluxe-visual-design-variant" name="visual_design[variant]">
									<option value="current" <?php selected( $settings['visual_design']['variant'] ?? 'current', 'current' ); ?>>نسخهٔ فعلی سایت (پیش‌فرض)</option>
									<option value="canva_home" <?php selected( $settings['visual_design']['variant'] ?? 'current', 'canva_home' ); ?>>خانهٔ رنگی و خانگی — الهام‌گرفته از Canva</option>
									<option value="neumorphism" <?php selected( $settings['visual_design']['variant'] ?? 'current', 'neumorphism' ); ?>>نئومورفیسم — سطح‌های نرم و برجسته (اختیاری)</option>
									<option value="warm_sage_walnut" <?php selected( $settings['visual_design']['variant'] ?? 'current', 'warm_sage_walnut' ); ?>>مریم‌گلی و گردویی — پالت لوکس و گرم (اختیاری)</option>
								</select>
								<p class="description">نئومورفیسم یک تم بصریِ اختیاری و مستقل است: پس‌زمینهٔ آبی‌ـ‌طوسی، سطح‌های سفیدِ سرد، آبی کبالت و گرادیان آبی را با سایه‌های نرم اعمال می‌کند. این استایل فقط وقتی همین گزینه انتخاب شود بارگذاری می‌شود؛ حالت «نسخهٔ فعلی سایت» پیش‌فرض می‌ماند و هیچ استایل یا محتوایی از آن تغییر نمی‌کند. انتخاب‌های دیگرِ هدر، فوتر و کارت محصول نیز حفظ می‌شوند. برای بازگشت، «نسخهٔ فعلی سایت» را انتخاب و ذخیره کنید؛ هیچ تنظیم رنگ یا داده‌ای حذف نمی‌شود. طرح Canva نیز مستقل از این گزینه است و فایل یا قالب اختصاصی Canva به‌کار نمی‌برد.</p>
							</td>
						</tr>
					</table>
					<?php jluxe_settings_submit_button( true, 'visual_design' ); ?>
				</form>
			</div>
		</details>

		<details class="jluxe-hb-section-details" id="jluxe-sec-colors">
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-color-picker"></span>
				<strong class="jluxe-hb-type-label">پالت رنگ‌ها</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<p class="description">این ۵ رنگ کل سیستم storefront را کنترل می‌کنند؛ دکمه‌های عمومی، افزودن به سبد، ثبت سفارش، CTA، صفحهٔ محصول، کارت محصول و اجزای اصلی هدر/فوتر از توکن‌های مشترک استفاده می‌کنند. hover/active و رنگ متن به‌صورت خودکار با محاسبهٔ کنتراست WCAG ساخته می‌شود. اگر برای ناوبری موبایل، مگامنوی دسته‌بندی‌ها یا فوتر رنگ جداگانه‌ای وارد کرده باشید، همان تنظیم اختصاصی اولویت دارد. بعد از اعمال هر پریست، همهٔ پنج رنگ دستی قابل‌ویرایش‌اند.</p>
					<table class="form-table" role="presentation">
						<?php foreach ( $color_labels as $key => [ $label, $desc ] ) : ?>
							<tr>
								<th scope="row"><?php echo esc_html( $label ); ?></th>
								<td>
									<input type="text" name="colors[<?php echo esc_attr( $key ); ?>]" value="<?php echo esc_attr( $settings['colors'][ $key ] ); ?>" class="jluxe-color-field" />
									<p class="description"><?php echo esc_html( $desc ); ?></p>
								</td>
							</tr>
						<?php endforeach; ?>
					</table>
					<?php jluxe_settings_submit_button( true, 'colors' ); ?>
				</form>
			</div>
		</details>

		<details class="jluxe-hb-section-details">
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-editor-textcolor"></span>
				<strong class="jluxe-hb-type-label">تایپوگرافی</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<p class="description">فونت خودِ سایت (IRANYekan، self-hosted در فایل‌های کامپایل‌شدهٔ پوسته) قابل تغییر نیست — این تنظیمات فقط اندازه/وزن رو کنترل می‌کنن.</p>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="jluxe-base-size">سایز پایه‌ی متن (px)</label></th>
							<td><input type="number" id="jluxe-base-size" name="typography[base_size]" value="<?php echo esc_attr( $settings['typography']['base_size'] ); ?>" min="12" max="22" class="small-text" /></td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-heading-weight">وزن عنوان‌ها</label></th>
							<td>
								<select id="jluxe-heading-weight" name="typography[heading_weight]">
									<?php foreach ( array( 400, 500, 600, 700, 800, 900 ) as $w ) : ?>
										<option value="<?php echo esc_attr( $w ); ?>" <?php selected( (int) $settings['typography']['heading_weight'], $w ); ?>><?php echo esc_html( $w ); ?></option>
									<?php endforeach; ?>
								</select>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-line-height">line-height متن بدنه</label></th>
							<td><input type="number" step="0.05" id="jluxe-line-height" name="typography[line_height]" value="<?php echo esc_attr( $settings['typography']['line_height'] ); ?>" min="1.2" max="2.2" class="small-text" /></td>
						</tr>
					</table>
					<?php jluxe_settings_submit_button( true, 'typography' ); ?>
				</form>
			</div>
		</details>
		<?php
	} );
}

// =====================================================================
// محصول (کارت محصول + صفحه محصول) — طبق درخواستِ کاربر یکی شدن؛ منطقِ
// ذخیره‌سازیِ هرکدوم دست‌نخورده مونده، فقط الان دو آکاردئونِ زیرِهم روی یک
// صفحه‌ان. صفحاتِ قدیمی (jluxe-product-card/jluxe-product-page) فقط
// ریدایرکت می‌کنن.
// =====================================================================
function jluxe_render_product_card_page(): void {
	wp_safe_redirect( admin_url( 'admin.php?page=jluxe-product#jluxe-sec-product-card' ) );
	exit;
}

function jluxe_render_product_page_page(): void {
	wp_safe_redirect( admin_url( 'admin.php?page=jluxe-product#jluxe-sec-product-page' ) );
	exit;
}

function jluxe_render_product_page(): void {
	$status   = jluxe_handle_product_combined_save();
	$settings = jluxe_get_fresh_settings();

	jluxe_settings_page_shell( 'محصول', 'jluxe-product', $status, function () use ( $settings ) {
		$pc = $settings['product_card'];
		$pp = $settings['product_page'];
		?>

		<details class="jluxe-hb-section-details" id="jluxe-sec-product-card" open>
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-id-alt"></span>
				<strong class="jluxe-hb-type-label">کارت محصول</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="jluxe-product-card-variant">طرح کارت محصول</label></th>
							<td>
								<select id="jluxe-product-card-variant" name="product_card[variant]">
									<option value="current" <?php selected( $pc['variant'] ?? 'current', 'current' ); ?>>نسخهٔ فعلی</option>
									<option value="premium" <?php selected( $pc['variant'] ?? 'current', 'premium' ); ?>>بازطراحی خانه و آشپزخانه — طبیعی (اختیاری)</option>
								</select>
								<p class="description">کارتِ دو‌سطحیِ تصویر و اطلاعات، رتبه‌بندیِ قیمت و CTA گرد؛ نسخهٔ فعلی پیش‌فرض می‌ماند و نام، قیمت، SEO و رفتار WooCommerce حفظ می‌شود.</p>
							</td>
						</tr>
						<tr>
							<th scope="row">نسبت تصویر</th>
							<td>
								<label><input type="radio" name="product_card[image_ratio]" value="square" <?php checked( $pc['image_ratio'], 'square' ); ?> /> مربع (۱:۱)</label>
								&nbsp;&nbsp;
								<label><input type="radio" name="product_card[image_ratio]" value="classic" <?php checked( $pc['image_ratio'], 'classic' ); ?> /> عمودی (۳:۴)</label>
								&nbsp;&nbsp;
								<label><input type="radio" name="product_card[image_ratio]" value="portrait" <?php checked( $pc['image_ratio'], 'portrait' ); ?> /> عمودی (۴:۵)</label>
							</td>
						</tr>
						<tr>
							<th scope="row">گردی گوشه‌ها</th>
							<td>
								<select name="product_card[radius]">
									<option value="sm" <?php selected( $pc['radius'], 'sm' ); ?>>کم</option>
									<option value="md" <?php selected( $pc['radius'], 'md' ); ?>>متوسط</option>
									<option value="lg" <?php selected( $pc['radius'], 'lg' ); ?>>زیاد</option>
								</select>
							</td>
						</tr>
						<tr>
							<th scope="row">گوشه‌ی خودِ عکس</th>
							<td>
								<label><input type="radio" name="product_card[image_corners]" value="rounded" <?php checked( $pc['image_corners'] ?? 'rounded', 'rounded' ); ?> /> گرد (طبقِ «گردی گوشه‌ها» بالا)</label>
								&nbsp;&nbsp;
								<label><input type="radio" name="product_card[image_corners]" value="sharp" <?php checked( $pc['image_corners'] ?? 'rounded', 'sharp' ); ?> /> تیز</label>
								<p class="description">مستقل از گردیِ کلیِ کارت — فقط گوشه‌های خودِ عکس رو کنترل می‌کنه.</p>
							</td>
						</tr>
						<tr>
							<th scope="row">نمایش امتیاز</th>
							<td><input type="hidden" name="product_card[show_rating]" value="0" /><label><input type="checkbox" name="product_card[show_rating]" value="1" <?php checked( $pc['show_rating'] ); ?> /></label></td>
						</tr>
						<tr>
							<th scope="row">نمایش نقاط رنگ روی کارت محصول</th>
							<td><input type="hidden" name="product_card[show_color_swatches]" value="0" /><label><input type="checkbox" name="product_card[show_color_swatches]" value="1" <?php checked( ! empty( $pc['show_color_swatches'] ) ); ?> /> نمایش رنگ‌های موجود زیر تصویر</label></td>
						</tr>
						<tr>
							<th scope="row">نمایش بج تخفیف</th>
							<td><label><input type="checkbox" name="product_card[show_sale_badge]" value="1" <?php checked( $pc['show_sale_badge'] ); ?> /></label></td>
						</tr>
						<tr>
							<th scope="row">نمایش بج ناموجود</th>
							<td><label><input type="checkbox" name="product_card[show_stock_badge]" value="1" <?php checked( $pc['show_stock_badge'] ); ?> /></label></td>
						</tr>
						<tr>
							<th scope="row">رنگ قیمت</th>
							<td>
								<input type="hidden" name="product_card[price_color]" id="jluxe-price-color-value" value="<?php echo esc_attr( $pc['price_color'] ); ?>" />
								<input type="color" id="jluxe-price-color-picker" value="<?php echo esc_attr( $pc['price_color'] ?: '#1F2937' ); ?>" />
								<label><input type="checkbox" id="jluxe-price-color-default" <?php checked( '' === $pc['price_color'] ); ?> /> استفاده از رنگ پیش‌فرض متن</label>
								<p class="description">اگه «رنگ پیش‌فرض» تیک بخوره، قیمت با رنگ استاندارد متن سایت نمایش داده می‌شه؛ در غیر این صورت همیشه با رنگ انتخاب‌شده.</p>
								<script>
								(function(){
									var hidden = document.getElementById('jluxe-price-color-value');
									var picker = document.getElementById('jluxe-price-color-picker');
									var cb = document.getElementById('jluxe-price-color-default');
									function sync(){
										picker.disabled = cb.checked;
										hidden.value = cb.checked ? '' : picker.value;
									}
									cb.addEventListener('change', sync);
									picker.addEventListener('input', sync);
									sync();
								})();
								</script>
							</td>
						</tr>
						<tr>
							<th scope="row">رنگ نقطه‌ی «موجود است»</th>
							<td>
								<input type="text" name="product_card[in_stock_color]" value="<?php echo esc_attr( $pc['in_stock_color'] ); ?>" class="jluxe-color-field" />
								<p class="description">خالی بگذارید تا از رنگِ semantic موفقیتِ پوسته استفاده شود؛ رنگِ انتخابی فقط همین نقطه را override می‌کند.</p>
							</td>
						</tr>
					</table>
					<?php jluxe_settings_submit_button( true, 'product_card' ); ?>
				</form>
			</div>
		</details>

		<details class="jluxe-hb-section-details" id="jluxe-sec-product-page">
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-admin-page"></span>
				<strong class="jluxe-hb-type-label">صفحهٔ محصول</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<p class="description">گالری، قیمت، انتخاب تنوع، افزودن به سبد و توضیحات همیشه واقعی و متصل به ووکامرسن (<code>woocommerce/content-single-product.php</code>) — این‌جا فقط چند تنظیم نمایشی کنترل می‌شه.</p>
					<p class="description">تنظیمات پنجرهٔ محصولات پیشنهادی در تبِ <strong>فروشگاه ← پیشنهادهای پس از خرید</strong> است. پنجره پس از افزودن موفق به سبد باز می‌شود؛ در ویرایش هر محصول هم از «داده‌های محصول ← همگانی ← پاپ‌آپ محصولات پیشنهادی» می‌توانید آن را خاموش کنید.</p>
					<p><a class="button button-secondary" href="<?php echo esc_url( admin_url( 'admin.php?page=jluxe-purchase-addons' ) ); ?>">رفتن به تنظیمات پیشنهادهای پس از خرید</a></p>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row">چیدمانِ صفحه‌ی محصول</th>
							<td>
								<label><input type="radio" name="product_page[layout]" value="default" <?php checked( $pp['layout'] ?? 'default', 'default' ); ?> /> پیش‌فرض (سه‌ستونه، گالریِ بزرگ)</label>
								<br />
								<label><input type="radio" name="product_page[layout]" value="classic" <?php checked( $pp['layout'] ?? 'default', 'classic' ); ?> /> کلاسیک (تصویر با ذره‌بین + جعبه‌ی خریدِ کناری)</label>
								<br />
								<label><input type="radio" name="product_page[layout]" value="reference" <?php checked( $pp['layout'] ?? 'default', 'reference' ); ?> /> طرح سوم (گالری، ویژگی‌ها، ارسال، توضیحات و دیدگاه‌ها)</label>
								<p class="description">هر سه چیدمان جداگانه قابل انتخاب‌اند و قیمت، موجودی، تنوع و افزودن به سبد همچنان به ووکامرس واقعی متصل است.</p>
							</td>
						</tr>
					</table>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="jluxe-product-mobile-layout">چیدمان مستقل موبایل</label></th>
							<td><select id="jluxe-product-mobile-layout" name="product_page[mobile_layout]">
								<option value="standard" <?php selected( $pp['mobile_layout'] ?? 'standard', 'standard' ); ?>>چیدمان فعلی</option>
								<option value="layered" <?php selected( $pp['mobile_layout'] ?? 'standard', 'layered' ); ?>>گالری چسبان با پنل اطلاعات روی تصویر</option>
							</select><p class="description">فقط زیر عرض ۷۶۸ پیکسل؛ مستقل از چیدمان دسکتاپ. پنل اطلاعات هنگام اسکرول روی عکس حرکت می‌کند. با انتخاب «چیدمان فعلی» به نمای قبلی برمی‌گردید.</p></td>
						</tr><tr>
							<th scope="row">عنوان و گزینه‌ها در موبایل</th>
							<td>
							<?php
							$mobile_design = jluxe_product_mobile_design_values( $pp );
							foreach ( array(
							 'mobile_title_size' => array( 'اندازهٔ عنوان (پیکسل)', 16, 24 ),
							 'mobile_option_height' => array( 'حداقل ارتفاع گزینه‌ها (پیکسل)', 32, 48 ),
							 'mobile_option_font' => array( 'اندازهٔ متن گزینه‌ها (پیکسل)', 12, 16 ),
							 'mobile_option_padding' => array( 'فاصلهٔ افقی داخل گزینه‌ها (پیکسل)', 6, 16 ),
							) as $mobile_key => $mobile_field ) : ?>
							<p><label><?php echo esc_html( $mobile_field[0] ); ?> <input type="number" name="product_page[<?php echo esc_attr( $mobile_key ); ?>]" value="<?php echo esc_attr( $mobile_design[ $mobile_key ] ); ?>" min="<?php echo esc_attr( $mobile_field[1] ); ?>" max="<?php echo esc_attr( $mobile_field[2] ); ?>" step="1" class="small-text" /></label></p>
							<?php endforeach; ?>
							<p><label>وزن عنوان <select name="product_page[mobile_title_weight]">
							<?php foreach ( array( 400 => 'معمولی', 500 => 'متوسط', 600 => 'نیمه‌ضخیم', 700 => 'ضخیم', 800 => 'خیلی ضخیم' ) as $mobile_weight => $mobile_label ) : ?>
							<option value="<?php echo esc_attr( $mobile_weight ); ?>" <?php selected( $mobile_design['mobile_title_weight'], $mobile_weight ); ?>><?php echo esc_html( $mobile_label ); ?></option>
							<?php endforeach; ?></select></label></p>
							<p class="description">فقط موبایل؛ در هر سه قالب و هر دو حالت چیدمان. پیش‌فرض: عنوان ۱۸ با وزن ۶۰۰، گزینه‌ها با ارتفاع حداقل ۳۶ و متن ۱۳ پیکسل. برای لمس راحت‌تر می‌توانید ارتفاع را ۴۴ انتخاب کنید. تعداد گزینه‌های هر خط به طول نام‌ها و عرض گوشی هم وابسته است.</p>
							</td>
						</tr><tr>
							<th scope="row">نمایش محصولات مرتبط</th>
							<td><label><input type="checkbox" name="product_page[show_related]" value="1" <?php checked( $pp['show_related'] ); ?> /></label></td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-related-count">تعداد محصولات مرتبط</label></th>
							<td><input type="number" id="jluxe-related-count" name="product_page[related_count]" value="<?php echo esc_attr( $pp['related_count'] ); ?>" min="2" max="8" class="small-text" /></td>
						</tr>
					</table>

					<h3>رنگ‌های صفحه‌ی محصول</h3>
					<p class="description">خالی‌بودنِ هر فیلد یعنی استفاده از توکنِ semantic (تخفیف: خطا، سود: موفقیت، ستاره: هشدارِ پرکنتراست)؛ رنگ مقدارِ ویژگیِ انتخاب‌شده هم در حالتِ خالی از رنگ اصلی پوسته پیروی می‌کند. مقدارِ انتخاب‌شدهٔ مدیر بدونِ تغییر حفظ می‌شود.</p>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row">رنگ بج/درصد تخفیف</th>
							<td><input type="text" name="product_page[discount_color]" value="<?php echo esc_attr( $pp['discount_color'] ); ?>" class="jluxe-color-field" /></td>
						</tr>
						<tr>
							<th scope="row">رنگ خط «سود شما از این خرید» و موجودی</th>
							<td><input type="text" name="product_page[savings_color]" value="<?php echo esc_attr( $pp['savings_color'] ); ?>" class="jluxe-color-field" /></td>
						</tr>
						<tr>
							<th scope="row">رنگ ستاره‌ی امتیاز</th>
							<td><input type="text" name="product_page[star_color]" value="<?php echo esc_attr( $pp['star_color'] ); ?>" class="jluxe-color-field" /></td>
						</tr>
						<tr>
							<th scope="row">رنگ مقدار انتخاب‌شدهٔ ویژگی (مثل رنگ یا سایز)</th>
							<td><input type="text" name="product_page[variation_label_color]" value="<?php echo esc_attr( $pp['variation_label_color'] ?? '' ); ?>" class="jluxe-color-field" data-default-color="#7A0F8A" placeholder="خالی = رنگ اصلی پوسته" /></td>
						</tr>
					</table>

					<h3>پیوندهای توضیحات محصول</h3>
					<p class="description">پیوندهای متنیِ توضیحات کوتاه و بلند به‌شکل دکمه نمایش داده می‌شوند؛ پیوندِ عکس‌های گالری تغییر نمی‌کند. خالی‌بودن رنگ‌ها، استایل هماهنگ با رنگ اصلی پوسته را نگه می‌دارد.</p>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row">پس‌زمینهٔ دکمهٔ پیوند</th>
							<td><input type="text" name="product_page[description_link_bg_color]" value="<?php echo esc_attr( $pp['description_link_bg_color'] ?? '' ); ?>" class="jluxe-color-field" data-default-color="#FAE8FD" placeholder="خالی = رنگ اصلی پوسته" /></td>
						</tr>
						<tr>
							<th scope="row">رنگ متن پیوند</th>
							<td><input type="text" name="product_page[description_link_text_color]" value="<?php echo esc_attr( $pp['description_link_text_color'] ?? '' ); ?>" class="jluxe-color-field" data-default-color="#7A0F8A" placeholder="خالی = رنگ اصلی پوسته" /></td>
						</tr>
						<tr>
							<th scope="row">رنگ کادر پیوند</th>
							<td><input type="text" name="product_page[description_link_border_color]" value="<?php echo esc_attr( $pp['description_link_border_color'] ?? '' ); ?>" class="jluxe-color-field" data-default-color="#A313B9" placeholder="خالی = رنگ اصلی پوسته" /></td>
						</tr>
					</table>

					<h3>ردیف‌های اعتماد (زیرِ جعبه‌ی خرید)</h3>
					<p class="description">عنوان/توضیح هر ردیف قابل‌ویرایش و هرکدوم جدا قابل‌فعال/غیرفعال‌سازیه؛ آیکونشون ثابته.</p>
					<table class="form-table" role="presentation">
						<?php $jluxe_trust_items = $pp['trust_items'] ?? array(); ?>
						<?php foreach ( $jluxe_trust_items as $jluxe_ti_i => $jluxe_ti ) : ?>
							<tr>
								<th scope="row">ردیف <?php echo esc_html( jluxe_fa_digits( $jluxe_ti_i + 1 ) ); ?></th>
								<td>
									<label><input type="checkbox" name="product_page[trust_items][<?php echo esc_attr( $jluxe_ti_i ); ?>][enabled]" value="1" <?php checked( $jluxe_ti['enabled'] ?? true ); ?> /> فعال</label>
									<br /><br />
									<input type="text" name="product_page[trust_items][<?php echo esc_attr( $jluxe_ti_i ); ?>][title]" value="<?php echo esc_attr( $jluxe_ti['title'] ?? '' ); ?>" class="regular-text" placeholder="عنوان" />
									<input type="text" name="product_page[trust_items][<?php echo esc_attr( $jluxe_ti_i ); ?>][subtitle]" value="<?php echo esc_attr( $jluxe_ti['subtitle'] ?? '' ); ?>" class="regular-text" placeholder="توضیح کوتاه" />
								</td>
							</tr>
						<?php endforeach; ?>
					</table>
					<?php jluxe_settings_submit_button( true, 'product_page' ); ?>
				</form>
			</div>
		</details>
		<?php
	} );
}

// =====================================================================
// فروشگاه و دسته‌بندی
// =====================================================================
/**
 * «اضافه خرید» — مودالِ پیشنهادِ هنگامِ افزودن به سبد، مطابقِ قالبِ مرجع.
 * خدمات (مثل بیمه) به‌شکلِ ردیف‌های تکرارشونده مدیریت می‌شوند؛ دکمه‌های
 * افزودن/حذفِ ردیف فقط سمتِ مرورگر DOM را می‌سازند و ذخیره‌سازی از همان
 * dispatcher عمومی (jluxe_handle_generic_settings_save) با sanitize
 * سخت‌گیرِ jluxe_sanitize_purchase_addons می‌گذرد.
 */
function jluxe_render_purchase_addons_page(): void {
	$status   = jluxe_handle_generic_settings_save( 'jluxe-purchase-addons' );
	$settings = jluxe_get_fresh_settings();
	$pa       = $settings['purchase_addons'];

	jluxe_settings_page_shell( 'پیشنهادهای پس از خرید', 'jluxe-purchase-addons', $status, function () use ( $pa ) {
		?>
		<form method="post">
		<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
		<table class="form-table" role="presentation">
			<tr>
				<th scope="row">فعال‌سازی آیتم‌های اضافه خرید</th>
				<td>
					<label>
						<input type="checkbox" name="purchase_addons[enabled]" value="1" <?php checked( $pa['enabled'] ); ?> />
						پس از افزودن موفق به سبد، مودال باز می‌شود. اگر محصول یا خدمت پیشنهادی نداشته باشید، پیامِ نبود پیشنهاد نمایش داده می‌شود؛ در صورت غیرفعال بودن، فرایند خرید به‌صورت عادی ادامه می‌یابد.
					</label>
				</td>
			</tr>
			<tr>
				<th scope="row">بستن خودکار پنجرهٔ پیشنهادها</th>
				<td>
					<label>
						<input type="checkbox" name="purchase_addons[auto_close_enabled]" value="1" <?php checked( $pa['auto_close_enabled'] ?? false ); ?> />
						پس از زمان تعیین‌شده، پنجرهٔ پیشنهادها بسته شود
					</label>
					<p class="description">در حالت خاموش، پنجره فقط با انتخابِ کاربر بسته می‌شود و رفتارِ فعلی تغییر نمی‌کند.</p>
					<label for="jluxe-pa-auto-close-seconds">زمان بازماندن پنجره (ثانیه)</label>
					<input type="number" id="jluxe-pa-auto-close-seconds" name="purchase_addons[auto_close_seconds]" value="<?php echo esc_attr( (string) ( $pa['auto_close_seconds'] ?? 15 ) ); ?>" min="3" max="300" step="1" class="small-text" />
					<p class="description">مقدار مجاز: ۳ تا ۳۰۰ ثانیه. پیش‌فرض ۱۵ ثانیه است؛ تا وقتی گزینهٔ بالا روشن نشود، تایمر اجرا نمی‌شود.</p>
				</td>
			</tr>
		</table>

		<h2>بخش‌های مودال و متن‌ها</h2>
		<p class="description">بخش‌های غیرضروری را خاموش کنید تا مودال خلوت بماند. خدمات را می‌توانید در جدول پایین به‌صورت ردیف‌های دلخواه اضافه یا حذف کنید؛ تعداد محصولات پیشنهادی حداکثر ۴ است.</p>
		<table class="form-table" role="presentation">
			<tr>
				<th scope="row">بخش‌های قابل نمایش</th>
				<td>
					<label style="display:block;margin-bottom:6px"><input type="checkbox" name="purchase_addons[show_main_product]" value="1" <?php checked( $pa['show_main_product'] ?? false ); ?> /> کارت محصولی که به سبد اضافه شد</label>
					<label style="display:block;margin-bottom:6px"><input type="checkbox" name="purchase_addons[show_products]" value="1" <?php checked( $pa['show_products'] ?? true ); ?> /> محصولات پیشنهادی</label>
					<label style="display:block;margin-bottom:6px"><input type="checkbox" name="purchase_addons[show_services]" value="1" <?php checked( $pa['show_services'] ?? false ); ?> /> خدمات تعریف‌شده</label>
					<label style="display:block;margin-bottom:6px"><input type="checkbox" name="purchase_addons[show_cart_summary]" value="1" <?php checked( $pa['show_cart_summary'] ?? false ); ?> /> خلاصهٔ سبد خرید</label>
					<label style="display:block;margin-bottom:6px"><input type="checkbox" name="purchase_addons[show_total]" value="1" <?php checked( $pa['show_total'] ?? true ); ?> /> مبلغ قابل پرداخت</label>
					<label style="display:block;margin-bottom:6px"><input type="checkbox" name="purchase_addons[show_cart_link]" value="1" <?php checked( $pa['show_cart_link'] ?? false ); ?> /> دکمهٔ مشاهدهٔ سبد خرید</label>
					<label style="display:block"><input type="checkbox" name="purchase_addons[show_continue]" value="1" <?php checked( $pa['show_continue'] ?? false ); ?> /> دکمهٔ ادامهٔ خرید</label>
				</td>
			</tr>
			<tr>
				<th scope="row"><label for="jluxe-pa-max-products">تعداد محصولات پیشنهادی</label></th>
				<td><input type="number" id="jluxe-pa-max-products" name="purchase_addons[max_products]" value="<?php echo esc_attr( (string) ( $pa['max_products'] ?? 4 ) ); ?>" min="1" max="4" class="small-text" /></td>
			</tr>
			<tr>
				<th scope="row">متن‌های مودال</th>
				<td>
					<label style="display:block;margin:8px 0">عنوان مودال<br /><input type="text" name="purchase_addons[modal_title]" value="<?php echo esc_attr( $pa['modal_title'] ?? 'افزودن به سبد خرید' ); ?>" class="regular-text" maxlength="100" /></label>
					<label style="display:block;margin:8px 0">عنوان بخش محصولات<br /><input type="text" name="purchase_addons[products_heading]" value="<?php echo esc_attr( 'این محصولات را هم اضافه کنید' === ( $pa['products_heading'] ?? '' ) ? 'ممکن است این‌ها را هم لازم داشته باشید' : ( $pa['products_heading'] ?? 'ممکن است این‌ها را هم لازم داشته باشید' ) ); ?>" class="regular-text" maxlength="100" /></label>
					<label style="display:block;margin:8px 0">عنوان بخش خدمات<br /><input type="text" name="purchase_addons[services_heading]" value="<?php echo esc_attr( $pa['services_heading'] ?? 'این خدمات را هم اضافه کنید' ); ?>" class="regular-text" maxlength="100" /></label>
					<label style="display:block;margin:8px 0">متن مبلغ قابل پرداخت<br /><input type="text" name="purchase_addons[total_label]" value="<?php echo esc_attr( $pa['total_label'] ?? 'مبلغ قابل پرداخت' ); ?>" class="regular-text" maxlength="100" /></label>
					<label style="display:block;margin:8px 0">دکمه هنگام انتخاب پیشنهاد<br /><input type="text" name="purchase_addons[confirm_selected_label]" value="<?php echo esc_attr( $pa['confirm_selected_label'] ?? 'افزودن انتخاب‌ها به سبد' ); ?>" class="regular-text" maxlength="100" /></label>
					<label style="display:block;margin:8px 0">دکمه بدون انتخاب پیشنهاد<br /><input type="text" name="purchase_addons[confirm_empty_label]" value="<?php echo esc_attr( $pa['confirm_empty_label'] ?? 'ادامه بدون افزودن' ); ?>" class="regular-text" maxlength="100" /></label>
					<label style="display:block;margin:8px 0">عنوان خلاصهٔ سبد<br /><input type="text" name="purchase_addons[cart_summary_label]" value="<?php echo esc_attr( $pa['cart_summary_label'] ?? 'سبد شما' ); ?>" class="regular-text" maxlength="100" /></label>
					<label style="display:block;margin:8px 0">متن دکمهٔ مشاهدهٔ سبد<br /><input type="text" name="purchase_addons[view_cart_label]" value="<?php echo esc_attr( $pa['view_cart_label'] ?? 'مشاهده سبد' ); ?>" class="regular-text" maxlength="100" /></label>
					<label style="display:block;margin:8px 0">متن دکمهٔ ادامهٔ خرید<br /><input type="text" name="purchase_addons[continue_label]" value="<?php echo esc_attr( $pa['continue_label'] ?? 'ادامه خرید' ); ?>" class="regular-text" maxlength="100" /></label>
				</td>
			</tr>
		</table>

		<h2>منبع محصولات پیشنهادی</h2>
		<table class="form-table" role="presentation">
			<tr>
				<th scope="row">حالت محصولات پیشنهادی</th>
				<td>
					<label style="display:block;margin-bottom:8px;">
						<input type="radio" name="purchase_addons[mode]" value="fixed" <?php checked( $pa['mode'], 'fixed' ); ?> />
						ثابت (انتخاب سراسری محصولات)
					</label>
					<label style="display:block;margin-bottom:8px;">
						<input type="radio" name="purchase_addons[mode]" value="per_product" <?php checked( $pa['mode'], 'per_product' ); ?> />
						انتخاب در هر محصول (صفحه ویرایش محصول)
					</label>
					<label style="display:block;margin-bottom:8px;">
						<input type="radio" name="purchase_addons[mode]" value="per_category" <?php checked( $pa['mode'], 'per_category' ); ?> />
						انتخاب در هر دسته‌بندی
					</label>
					<label style="display:block;margin-bottom:8px;">
						<input type="radio" name="purchase_addons[mode]" value="random" <?php checked( $pa['mode'], 'random' ); ?> />
						اتفاقی بین کالاهای موجود (R72)
					</label>
					<p class="description">در همهٔ حالت‌ها فقط کالای واقعاً موجود (برای محصول متغیر: دست‌کم یک تنوعِ موجود) و قابل‌نمایش پیشنهاد می‌شود. در حالت‌های «انتخاب در هر محصول» و «در هر دسته‌بندی»، ابتدا فیلد اختصاصیِ «کالاهای پیشنهادی پس از افزودن به سبد (اختیاری)» از تبِ محصولات پیوستهٔ همان محصول خوانده می‌شود. در «انتخاب در هر محصول»، اگر این فهرست خالی باشد Cross-sells قدیمی ووکامرس نیز پشتیبانی می‌شود؛ اسلات‌های خالی با گزینه‌های برترِ دستهٔ برگ، سپس والدها و در پایان کل فروشگاه پر می‌شوند. «در هر دسته‌بندی» فقط از دسته‌های همان محصول (برگ و سپس والدها) تکمیل می‌کند. «ثابت» و «اتفاقی» مانند قبل از تنظیم سراسری پیروی می‌کنند.</p>
				</td>
			</tr>
			<tr>
				<th scope="row"><label for="jluxe-pa-fixed">محصولات پیشنهادی ثابت</label></th>
				<td>
					<input type="text" id="jluxe-pa-fixed" name="purchase_addons[fixed_ids_csv]" value="<?php echo esc_attr( implode( '، ', $pa['fixed_ids'] ) ); ?>" class="regular-text" dir="ltr" placeholder="1024, 1028, 1041" />
					<p class="description">شناسهٔ محصولات را با کاما جدا کنید (فقط در حالت «ثابت» استفاده می‌شود). شناسه را از ستون ID در فهرست محصولات بردارید. محصولاتِ ناموجود یا غیرقابل‌خرید به‌طورِ خودکار نمایش داده نمی‌شوند.</p>
				</td>
			</tr>
		</table>

		<h2>خدمات قابل افزودن</h2>
		<p class="description">خدماتی مثل بیمه را تعریف کنید. برای هر خدمت می‌توانید محل نمایش (مودال / سبد خرید / هردو) و انتخاب خودکار را تعیین کنید. مبلغِ خدمات در سرور از همین تنظیمات خوانده می‌شود و به‌شکلِ فِی استانداردِ ووکامرس به جمعِ سفارش اضافه می‌شود.</p>
		<table class="widefat striped" id="jluxe-pa-services">
			<thead><tr><th>عنوان خدمت</th><th>مبلغ (واحدِ پولِ فروشگاه)</th><th>محل نمایش</th><th>انتخاب خودکار</th><th></th></tr></thead>
			<tbody>
			<?php if ( empty( $pa['services'] ) ) : ?>
				<tr class="jluxe-pa-empty-row"><td colspan="5">هنوز خدمتی اضافه نشده است. روی «افزودن خدمت» بزنید.</td></tr>
			<?php else : ?>
				<?php foreach ( $pa['services'] as $jluxe_pa_service ) : ?>
					<?php jluxe_pa_service_row_fields( $jluxe_pa_service ); ?>
				<?php endforeach; ?>
			<?php endif; ?>
			</tbody>
		</table>
		<p>
			<button type="button" class="button" id="jluxe-pa-add-service">+ افزودن خدمت</button>
		</p>
		<p class="submit">
			<button type="submit" class="button button-primary">ذخیرهٔ تغییرات</button>
		</p>
		</form>
		<template id="jluxe-pa-service-template"><?php jluxe_pa_service_row_fields( null ); ?></template>
		<script>
		( function () {
			var tbody = document.querySelector( '#jluxe-pa-services tbody' );
			var tpl = document.getElementById( 'jluxe-pa-service-template' );
			var nextIndex = tbody.querySelectorAll( 'tr:not(.jluxe-pa-empty-row)' ).length;
			function refreshEmpty() {
				var empty = tbody.querySelector( '.jluxe-pa-empty-row' );
				if ( empty && tbody.querySelectorAll( 'tr:not(.jluxe-pa-empty-row)' ).length ) { empty.remove(); }
				if ( ! empty && ! tbody.querySelectorAll( 'tr:not(.jluxe-pa-empty-row)' ).length ) {
					var tr = document.createElement( 'tr' );
					tr.className = 'jluxe-pa-empty-row';
					tr.innerHTML = '<td colspan="5">هنوز خدمتی اضافه نشده است. روی «افزودن خدمت» بزنید.</td>';
					tbody.appendChild( tr );
				}
			}
			document.getElementById( 'jluxe-pa-add-service' ).addEventListener( 'click', function () {
				if ( tbody.querySelectorAll( 'tr:not(.jluxe-pa-empty-row)' ).length >= 8 ) { return; }
				var row = tpl.content.cloneNode( true );
				row.querySelectorAll( '[name]' ).forEach( function ( field ) {
					field.name = field.name.replace( /__i__/g, String( nextIndex ) );
				} );
				nextIndex += 1;
				tbody.appendChild( row );
				refreshEmpty();
			} );
			tbody.addEventListener( 'click', function ( e ) {
				if ( e.target && e.target.classList.contains( 'jluxe-pa-remove' ) ) {
					e.target.closest( 'tr' ).remove();
					refreshEmpty();
				}
			} );
		}() );
		</script>
		<?php
	} );
}

/**
 * یک ردیفِ خدمت در جدولِ خدمات؛ null یعنی قالبِ ردیفِ جدید (ایندکسِ
 * __i__ که JS موقعِ افزودن به ایندکسِ واقعیِ بعدی تبدیلش می‌کند).
 */
function jluxe_pa_service_row_fields( ?array $service ): void {
	static $row_index = 0;
	$row = null === $service ? '__i__' : $row_index;
	if ( null !== $service ) {
		$row_index++;
	}
	$title   = $service['title'] ?? '';
	$amount  = $service['amount'] ?? '';
	$context = $service['context'] ?? 'modal';
	$auto    = ! empty( $service['auto'] );
	?>
	<tr>
		<td><input type="text" name="purchase_addons[services][<?php echo esc_attr( (string) $row ); ?>][title]" value="<?php echo esc_attr( (string) $title ); ?>" class="regular-text" placeholder="مثلاً بیمهٔ شکست" /></td>
		<td><input type="text" name="purchase_addons[services][<?php echo esc_attr( (string) $row ); ?>][amount]" value="<?php echo esc_attr( (string) $amount ); ?>" class="small-text" dir="ltr" /></td>
		<td>
			<select name="purchase_addons[services][<?php echo esc_attr( (string) $row ); ?>][context]">
				<option value="modal" <?php selected( $context, 'modal' ); ?>>مودال</option>
				<option value="cart" <?php selected( $context, 'cart' ); ?>>سبد خرید</option>
				<option value="both" <?php selected( $context, 'both' ); ?>>هردو</option>
			</select>
		</td>
		<td><input type="checkbox" name="purchase_addons[services][<?php echo esc_attr( (string) $row ); ?>][auto]" value="1" <?php checked( $auto ); ?> /></td>
		<td><button type="button" class="button jluxe-pa-remove" aria-label="حذف خدمت">حذف</button></td>
	</tr>
	<?php
}

function jluxe_render_shop_page(): void {
	$icon_status = jluxe_handle_category_icons_save();
	$status   = jluxe_handle_generic_settings_save( 'jluxe-shop' );
	$settings = jluxe_get_fresh_settings();

	jluxe_settings_page_shell( 'فروشگاه و دسته‌بندی', 'jluxe-shop', $icon_status ?: $status, function () use ( $settings ) {
		$shop = $settings['shop'];
		?>
		<h2>آیکون دسته‌بندی‌ها</h2>
		<p class="description">در مگامنوی دسکتاپ حالت خودکار از تصویر دسته در «محصولات ← دسته‌بندی‌ها» استفاده می‌کند. برای جایگزینی، آیکون آماده یا SVG تعیین کنید؛ SVG اولویت دارد. برای بازگشت به تصویر ووکامرس، حالت خودکار را انتخاب و SVG را خالی کنید.</p>
		<?php $jluxe_cat_terms = get_terms( array( 'taxonomy' => 'product_cat', 'hide_empty' => false, 'orderby' => 'name', 'order' => 'ASC' ) ); ?>
		<?php if ( ! is_wp_error( $jluxe_cat_terms ) ) : ?>
		<form method="post">
		<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
		<table class="widefat striped"><thead><tr><th>دسته‌بندی</th><th>آیکون آماده</th><th>SVG سفارشی</th></tr></thead><tbody><?php foreach ( $jluxe_cat_terms as $term ) : $ci=get_term_meta($term->term_id,'_jluxe_category_icon',true); $csvg=get_term_meta($term->term_id,'_jluxe_category_icon_svg',true); ?><tr><td><strong><?php echo esc_html($term->name); ?></strong><br><small><?php echo esc_html($term->count); ?> محصول</small></td><td><select name="category_icons[<?php echo esc_attr($term->term_id); ?>][icon]"><option value="" <?php selected( in_array( $ci, array( '', 'auto' ), true ) ); ?>>خودکار — تصویر دستهٔ ووکامرس</option><?php foreach(jluxe_nav_icon_options() as $val=>$label): if ( '' === $val ) { continue; } ?><option value="<?php echo esc_attr($val); ?>" <?php selected($ci,$val); ?>><?php echo esc_html($label); ?></option><?php endforeach; ?></select></td><td><textarea name="category_icons[<?php echo esc_attr($term->term_id); ?>][svg]" rows="2" class="large-text code" dir="ltr" placeholder="&lt;svg ...&gt;...&lt;/svg&gt;"><?php echo esc_textarea($csvg); ?></textarea></td></tr><?php endforeach; ?></tbody></table><p class="submit"><button type="submit" class="button button-primary">ذخیره آیکون‌های دسته‌بندی</button></p></form>
		<?php endif; ?>

		<form method="post">
		<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
			<p class="description">این تنظیمات مستقیماً روی صفحه‌ی فروشگاه و آرشیو دسته‌بندی (<code>archive-product.php</code> → قلاب‌های واقعیِ <code>loop_shop_per_page</code> / <code>loop_shop_columns</code> خودِ ووکامرس) اثر می‌ذارن؛ کوئری موازی یا محصول جعلی این‌جا نیست.</p>
			<table class="form-table" role="presentation">
				<tr><th scope="row">دیدگاه کاربران واردشده</th><td><label><input type="checkbox" name="shop[allow_logged_in_non_buyer_reviews]" value="1" <?php checked( ! empty( $shop['allow_logged_in_non_buyer_reviews'] ) ); ?> /> اجازهٔ ثبت دیدگاه به کاربران واردشده، حتی بدون خرید تأییدشده</label></td></tr>
				<tr><th scope="row">توضیحات آرشیو</th><td><label><input type="checkbox" name="shop[archive_description_enabled]" value="1" <?php checked( ! empty( $shop['archive_description_enabled'] ) ); ?> /> نمایش توضیحات دسته، برند، ویژگی و برچسب و محتوای برگهٔ فروشگاه</label><p><label for="jluxe-archive-description-mode">حالت نمایش </label><select id="jluxe-archive-description-mode" name="shop[archive_description_mode]"><option value="bottom_collapsed" <?php selected( $shop['archive_description_mode'] ?? 'bottom_collapsed', 'bottom_collapsed' ); ?>>پایین گرید، جمع‌شده</option><option value="bottom_open" <?php selected( $shop['archive_description_mode'] ?? '', 'bottom_open' ); ?>>پایین گرید، باز</option><option value="bottom_accordion" <?php selected( $shop['archive_description_mode'] ?? '', 'bottom_accordion' ); ?>>پایین گرید، بازشونده</option></select></p></td></tr>
				<tr>
					<th scope="row"><label for="jluxe-shop-per-page">تعداد محصول در هر صفحه</label></th>
					<td><input type="number" id="jluxe-shop-per-page" name="shop[products_per_page]" value="<?php echo esc_attr( $shop['products_per_page'] ); ?>" min="4" max="48" class="small-text" /></td>
				</tr>
				<tr>
					<th scope="row"><label for="jluxe-shop-oos-last">ناموجودها در انتهای بخش‌های خودکار</label></th>
					<td>
						<label>
							<input type="checkbox" id="jluxe-shop-oos-last" name="shop[out_of_stock_last]" value="1" <?php checked( ! empty( $shop['out_of_stock_last'] ) ); ?> />
							در فهرست‌های خودکارِ فرعی، محصولات ناموجود پس از محصولات موجود بیایند.
						</label>
						<p class="description">آرشیو اصلی فروشگاه، برند، دسته‌بندی و ویژگی، و نیز محصولات مرتبط، همیشه ابتدا موجودها را نشان می‌دهند و در هر گروه جدیدترین محصول جلوتر است؛ این ترتیب ثابت به این گزینه وابسته نیست.</p>
					</td>
				</tr>
				<tr><th scope="row">نمایش محصولات ناموجود</th><td>
					<label><input type="checkbox" name="shop[hide_out_of_stock_price]" value="1" <?php checked( ! empty( $shop['hide_out_of_stock_price'] ) ); ?> /> پنهان کردن قیمت محصولات ناموجود</label><br />
					<label><input type="checkbox" name="shop[hide_out_of_stock_variations]" value="1" <?php checked( ! empty( $shop['hide_out_of_stock_variations'] ) ); ?> /> پنهان کردن متغیرهای ناموجود</label>
				</td></tr>
				<tr>
					<th scope="row"><label for="jluxe-cols-desktop">تعداد ستون — دسکتاپ</label></th>
					<td><input type="number" id="jluxe-cols-desktop" name="shop[columns_desktop]" value="<?php echo esc_attr( $shop['columns_desktop'] ); ?>" min="2" max="6" class="small-text" /></td>
				</tr>
				<tr>
					<th scope="row"><label for="jluxe-cols-tablet">تعداد ستون — تبلت</label></th>
					<td><input type="number" id="jluxe-cols-tablet" name="shop[columns_tablet]" value="<?php echo esc_attr( $shop['columns_tablet'] ); ?>" min="2" max="4" class="small-text" /></td>
				</tr>
				<tr>
					<th scope="row"><label for="jluxe-cols-mobile">تعداد ستون — موبایل</label></th>
					<td><input type="number" id="jluxe-cols-mobile" name="shop[columns_mobile]" value="<?php echo esc_attr( $shop['columns_mobile'] ); ?>" min="1" max="3" class="small-text" /></td>
				</tr>
			</table>
			<p class="description">کنترل کاربر برای تغییر ترتیب/فیلتر محصولات در قالب آرشیوِ فعلی (<code>woocommerce_content()</code> پیش‌فرض) وجود ندارد؛ ترتیب ثابتِ فروشگاه، برند، دسته‌بندی و ویژگی «موجودها، سپس جدیدترین‌ها» است.</p>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row">تبِ «دانلودها» در حساب کاربری</th>
					<td>
						<label>
							<input type="checkbox" name="shop[show_account_downloads_tab]" value="1" <?php checked( $shop['show_account_downloads_tab'] ); ?> />
							نمایش تبِ «دانلودها» توی سایدبارِ حساب کاربری
						</label>
						<p class="description">اگر محصولِ دانلودی نمی‌فروشید، خاموش‌کردنِ این گزینه یک تبِ همیشه‌خالی رو از سایدبار حذف می‌کنه.</p>
					</td>
				</tr>
				<tr>
					<th scope="row">حرکتِ خودکارِ کاروسل‌ها</th>
					<td>
						<label>
							<input type="checkbox" name="shop[auto_scroll_carousels]" value="1" <?php checked( $shop['auto_scroll_carousels'] ); ?> />
							کاروسل‌های ردیفیِ محصول (جدیدترین، پیشنهادی، دسته‌بندی‌ها...) خودشون کند و ملایم اسکرول کنن
						</label>
						<p class="description">وقتی خاموشه، هر کاروسل فقط با کشیدن/کلیکِ فلش حرکت می‌کنه (رفتارِ پیش‌فرض). بخشِ «فروش ویژه» جدا از این تنظیمه و همیشه خودکار می‌مونه.</p>
					</td>
				</tr>
			</table>

			<h2>سبد خرید کشویی (مینی‌کارت)</h2>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row">فیلد کد تخفیف</th>
					<td>
						<label>
							<input type="checkbox" name="shop[mini_cart_show_coupon]" value="1" <?php checked( $shop['mini_cart_show_coupon'] ); ?> />
							نمایش فیلد «کد تخفیف» در سبد خرید کشویی
						</label>
					</td>
				</tr>
				<tr>
					<th scope="row">نوار ارسال رایگان</th>
					<td>
						<label>
							<input type="checkbox" name="shop[mini_cart_show_free_shipping]" value="1" <?php checked( $shop['mini_cart_show_free_shipping'] ); ?> />
							نمایش نوار پیشرفتِ ارسال رایگان در سبد خرید کشویی
						</label>
						<p class="description">این نوار حتی وقتی این گزینه فعاله، فقط زمانی واقعاً نمایش داده می‌شه که یک روشِ «ارسال رایگان» با شرطِ حداقل مبلغ سفارش، روی یکی از مناطقِ حمل‌ونقل (ووکامرس ← تنظیمات ← حمل‌ونقل) تنظیم شده باشه — آستانه‌ی مبلغ همیشه از همون‌جا خونده می‌شه، نه یک عددِ جدا.</p>
					</td>
				</tr>
			</table>
			<?php jluxe_settings_submit_button( true, 'shop' ); ?>
		</form>
		<?php
	} );
}

function jluxe_render_cart_checkout_copy_row( array $copy, string $key, string $label, bool $multiline = false ): void {
	$value = isset( $copy[ $key ] ) && is_scalar( $copy[ $key ] ) ? (string) $copy[ $key ] : '';
	$name  = 'cart_checkout[copy][' . $key . ']';
	?>
	<tr>
		<th scope="row"><label for="jluxe-copy-<?php echo esc_attr( $key ); ?>"><?php echo esc_html( $label ); ?></label></th>
		<td>
			<?php if ( $multiline ) : ?>
				<textarea id="jluxe-copy-<?php echo esc_attr( $key ); ?>" name="<?php echo esc_attr( $name ); ?>" rows="3" class="large-text"><?php echo esc_textarea( $value ); ?></textarea>
			<?php else : ?>
				<input type="text" id="jluxe-copy-<?php echo esc_attr( $key ); ?>" name="<?php echo esc_attr( $name ); ?>" value="<?php echo esc_attr( $value ); ?>" class="regular-text" />
			<?php endif; ?>
		</td>
	</tr>
	<?php
}

function jluxe_render_cart_checkout_toggle_row( array $settings, string $key, string $label ): void {
	?>
	<tr>
		<th scope="row"><?php echo esc_html( $label ); ?></th>
		<td><input type="hidden" name="cart_checkout[<?php echo esc_attr( $key ); ?>]" value="0" /><label><input type="checkbox" name="cart_checkout[<?php echo esc_attr( $key ); ?>]" value="1" <?php checked( ! empty( $settings[ $key ] ) ); ?> /> نمایش</label></td>
	</tr>
	<?php
}

function jluxe_render_cart_checkout_required_row( array $settings, string $key, string $label ): void {
	$id = 'jluxe-required-' . $key;
	?>
	<tr>
		<th scope="row"><label for="<?php echo esc_attr( $id ); ?>"><?php echo esc_html( $label ); ?></label></th>
		<td><label><input type="checkbox" id="<?php echo esc_attr( $id ); ?>" name="cart_checkout[<?php echo esc_attr( $key ); ?>]" value="1" <?php checked( ! empty( $settings[ $key ] ) ); ?> /> این فیلد الزامی باشد</label></td>
	</tr>
	<?php
}

function jluxe_render_cart_checkout_color_field( string $name, string $id, string $label, string $value, string $description = '' ): void {
	?>
	<tr>
		<th scope="row"><label for="<?php echo esc_attr( $id ); ?>"><?php echo esc_html( $label ); ?></label></th>
		<td>
			<input type="text" id="<?php echo esc_attr( $id ); ?>" name="<?php echo esc_attr( $name ); ?>" value="<?php echo esc_attr( $value ); ?>" class="jluxe-color-field" dir="ltr" />
			<?php if ( '' !== $description ) : ?><p class="description"><?php echo esc_html( $description ); ?></p><?php endif; ?>
		</td>
	</tr>
	<?php
}

/** Configure an optional fixed/percentage surcharge or discount for each registered WooCommerce gateway. */
function jluxe_render_checkout_payment_adjustments( array $checkout_settings ): void {
	$rows = array();
	$wc = function_exists( 'WC' ) ? WC() : null;
	$manager = null;
	if ( is_object( $wc ) ) {
		if ( method_exists( $wc, 'payment_gateways' ) ) {
			$manager = $wc->payment_gateways();
		} elseif ( isset( $wc->payment_gateways ) && is_object( $wc->payment_gateways ) ) {
			$manager = $wc->payment_gateways;
		}
	}
	if ( is_object( $manager ) && method_exists( $manager, 'payment_gateways' ) ) {
		foreach ( (array) $manager->payment_gateways() as $key => $gateway ) {
			if ( ! is_object( $gateway ) ) {
				continue;
			}
			$gateway_id = sanitize_key( (string) ( $gateway->id ?? $key ) );
			if ( '' === $gateway_id ) {
				continue;
			}
			$title = method_exists( $gateway, 'get_title' ) ? (string) $gateway->get_title() : (string) ( $gateway->method_title ?? $gateway_id );
			$rows[ $gateway_id ] = array( 'title' => '' !== trim( $title ) ? $title : $gateway_id, 'available' => true );
		}
	}

	$adjustments = isset( $checkout_settings['payment_adjustments'] ) && is_array( $checkout_settings['payment_adjustments'] )
		? $checkout_settings['payment_adjustments']
		: array();
	foreach ( $adjustments as $gateway_id => $config ) {
		$gateway_id = is_scalar( $gateway_id ) ? sanitize_key( (string) $gateway_id ) : '';
		if ( '' !== $gateway_id && ! isset( $rows[ $gateway_id ] ) ) {
			$rows[ $gateway_id ] = array( 'title' => 'درگاه نصب‌نشده یا غیرفعال', 'available' => false );
		}
	}

	?>
	<h3>تغییر مبلغ بر اساس روش پرداخت</h3>
	<p class="description">برای هر درگاه می‌توانید کارمزد/افزایش یا تخفیف ثابت و درصدی تعریف کنید. مبلغ ثابت با واحد پول فروشگاه است و درصد حداکثر ۱۰۰٪ می‌شود؛ مبنای درصد، جمع کالاها پس از تخفیف کوپن و پیش از هزینهٔ ارسال و مالیات است. تخفیف از جمع کالاها بیشتر نمی‌شود و هزینهٔ افزوده‌شده مشمول مالیات جداگانه نیست. اثر تنظیم‌شده هنگام محاسبهٔ نهایی سفارش در سمت سرور اعمال می‌شود؛ برای جلوگیری از بارگذاری دوبارهٔ جمع سفارش، مبلغِ پیش‌نمایش با تغییر درگاه به‌روزرسانی نمی‌شود. درگاه بدون تنظیم فعال، مبلغ را تغییر نمی‌دهد.</p>
	<?php if ( empty( $rows ) ) : ?>
		<p class="description">درگاه پرداختی برای تنظیم پیدا نشد. با نصب یا فعال‌سازی درگاه، تنظیم آن در این‌جا نمایش داده می‌شود.</p>
	<?php else : ?>
		<table class="widefat striped" style="max-width:1200px;margin:12px 0 24px">
			<thead><tr><th>روش پرداخت</th><th>وضعیت</th><th>اثر</th><th>نوع محاسبه</th><th>مقدار</th><th>عنوان در جمع سفارش</th></tr></thead>
			<tbody>
				<?php foreach ( $rows as $gateway_id => $gateway_row ) : ?>
					<?php
					$config = isset( $adjustments[ $gateway_id ] ) && is_array( $adjustments[ $gateway_id ] ) ? $adjustments[ $gateway_id ] : array();
					$name = 'cart_checkout[payment_adjustments][' . $gateway_id . ']';
					$effect = in_array( $config['direction'] ?? '', array( 'charge', 'discount' ), true ) ? $config['direction'] : 'charge';
					$type = in_array( $config['type'] ?? '', array( 'fixed', 'percent' ), true ) ? $config['type'] : 'fixed';
					?>
					<tr>
						<th scope="row">
							<?php echo esc_html( $gateway_row['title'] ); ?>
							<code dir="ltr"><?php echo esc_html( $gateway_id ); ?></code>
							<?php if ( empty( $gateway_row['available'] ) ) : ?><p class="description">برای نگهداری تنظیم قبلی؛ این شناسه اکنون ثبت نشده است.</p><?php endif; ?>
						</th>
						<td>
							<input type="hidden" name="<?php echo esc_attr( $name ); ?>[enabled]" value="0" />
							<label><input type="checkbox" name="<?php echo esc_attr( $name ); ?>[enabled]" value="1" <?php checked( ! empty( $config['enabled'] ) ); ?> /> فعال</label>
						</td>
						<td>
							<select name="<?php echo esc_attr( $name ); ?>[direction]">
								<option value="charge" <?php selected( $effect, 'charge' ); ?>>افزایش مبلغ / کارمزد</option>
								<option value="discount" <?php selected( $effect, 'discount' ); ?>>کاهش مبلغ / تخفیف</option>
							</select>
						</td>
						<td>
							<select name="<?php echo esc_attr( $name ); ?>[type]">
								<option value="fixed" <?php selected( $type, 'fixed' ); ?>>مبلغ ثابت</option>
								<option value="percent" <?php selected( $type, 'percent' ); ?>>درصد از جمع کالاها</option>
							</select>
						</td>
						<td><input type="number" min="0" step="any" name="<?php echo esc_attr( $name ); ?>[amount]" value="<?php echo esc_attr( (string) ( $config['amount'] ?? 0 ) ); ?>" class="small-text" /></td>
						<td><input type="text" maxlength="80" name="<?php echo esc_attr( $name ); ?>[label]" value="<?php echo esc_attr( (string) ( $config['label'] ?? '' ) ); ?>" class="regular-text" placeholder="مثلاً هزینه خدمات یا تخفیف پرداخت نقدی" /></td>
					</tr>
				<?php endforeach; ?>
			</tbody>
		</table>
	<?php endif; ?>
	<?php
}

function jluxe_render_cart_checkout_page(): void {
	$status   = jluxe_handle_generic_settings_save( 'jluxe-cart-checkout' );
	$settings = jluxe_get_fresh_settings();
	$cart     = $settings['cart_checkout'];
	$copy     = $cart['copy'];

	jluxe_settings_page_shell( 'سبد خرید و تسویه حساب', 'jluxe-cart-checkout', $status, function () use ( $cart, $copy ) {
		?>
		<p class="description">متن‌های این بخش برای سبد و جریان چهارمرحله‌ای تسویه‌حساب هستند. نرخ و محاسبهٔ ارسال همچنان در اختیار WooCommerce است؛ تنظیم اختیاری پایین صفحه می‌تواند برای هر درگاه پرداخت، کارمزد یا تخفیف مستقل به مبلغ سفارش اضافه کند.</p>
		<p class="description">«اشتراک‌گذاری سبد» یک پیوند امن از محتوای فعلی سبد می‌سازد تا بتوان آن را برای شخص دیگری فرستاد؛ قیمت، موجودی و شرایط سفارش هنگام بازکردن پیوند از فروشگاه دوباره بررسی می‌شوند.</p>

		<form method="post">
			<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
			<h2>سبد خرید</h2>
			<table class="form-table" role="presentation">
				<?php jluxe_render_cart_checkout_toggle_row( $cart, 'pending_recovery_enabled', 'نمایش و مدیریت سفارش‌های پرداخت‌نشده' ); ?>
				<tr><th scope="row"><label for="jluxe-pending-recovery-minutes">مهلت پرداخت (دقیقه)</label></th><td><input id="jluxe-pending-recovery-minutes" type="number" min="10" max="1440" step="1" name="cart_checkout[pending_recovery_minutes]" value="<?php echo esc_attr( (string) ( $cart['pending_recovery_minutes'] ?? 60 ) ); ?>" /><p class="description">محدودهٔ مجاز ۱۰ تا ۱۴۴۰ دقیقه. اگر «نگه‌داری موجودی (دقیقه)» در تنظیمات WooCommerce عددی بزرگ‌تر از صفر باشد، همان مقدار مبنا است.</p></td></tr>
				<?php jluxe_render_cart_checkout_toggle_row( $cart, 'show_cart_coupon', 'کد تخفیف' ); ?>
				<?php jluxe_render_cart_checkout_toggle_row( $cart, 'show_share_cart', 'دکمهٔ اشتراک‌گذاری سبد خرید' ); ?>
				<?php jluxe_render_cart_checkout_toggle_row( $cart, 'cart_empty_message_enabled', 'پیام سفارشیِ سبد خالی' ); ?>
				<?php jluxe_render_cart_checkout_toggle_row( $cart, 'cart_empty_return_enabled', 'دکمهٔ بازگشت از سبد خالی' ); ?>
			</table>
			<details class="jluxe-admin-details">
				<summary>پیام قدیمیِ ارسال در صفحهٔ سبد</summary>
				<p class="description">این تنظیمات قدیمی برای سازگاری حفظ شده‌اند؛ پیام آن در جریان چهارمرحله‌ای استفاده نمی‌شود.</p>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row">پیام اختیاریِ ارسال در سبد</th>
						<td>
							<label><input type="checkbox" name="cart_checkout[cart_shipping_notice_enabled]" value="1" <?php checked( ! empty( $cart['cart_shipping_notice_enabled'] ) ); ?> /> نمایش پیام سفارشی</label>
							<br /><textarea name="cart_checkout[cart_shipping_notice_text]" rows="2" class="large-text"><?php echo esc_textarea( (string) ( $cart['cart_shipping_notice_text'] ?? '' ) ); ?></textarea>
						</td>
					</tr>
				</table>
			</details>
			<h3>بسته‌بندی هدیه</h3>
			<table class="form-table" role="presentation">
				<tr><th scope="row">فعال‌سازی</th><td><input type="hidden" name="cart_checkout[gift_wrap_enabled]" value="0" /><label><input type="checkbox" name="cart_checkout[gift_wrap_enabled]" value="1" <?php checked( ! empty( $cart['gift_wrap_enabled'] ) ); ?> /> امکان افزودن بسته‌بندی هدیه به سبد و تسویه‌حساب</label></td></tr>
				<tr><th scope="row"><label for="jluxe-gift-wrap-label">عنوان هزینه</label></th><td><input id="jluxe-gift-wrap-label" class="regular-text" type="text" maxlength="80" name="cart_checkout[gift_wrap_label]" value="<?php echo esc_attr( (string) ( $cart['gift_wrap_label'] ?? 'بسته‌بندی هدیه ویژه' ) ); ?>" /></td></tr>
				<tr><th scope="row"><label for="jluxe-gift-wrap-fee">هزینه (واحد پول فروشگاه)</label></th><td><input id="jluxe-gift-wrap-fee" type="number" min="0" step="0.01" name="cart_checkout[gift_wrap_fee]" value="<?php echo esc_attr( (string) ( $cart['gift_wrap_fee'] ?? 0 ) ); ?>" /></td></tr>
				<tr><th scope="row"><label for="jluxe-gift-wrap-description">توضیح اختیاری</label></th><td><input id="jluxe-gift-wrap-description" class="large-text" type="text" maxlength="240" name="cart_checkout[gift_wrap_description]" value="<?php echo esc_attr( (string) ( $cart['gift_wrap_description'] ?? '' ) ); ?>" /></td></tr>
				<tr><th scope="row">کارت یادداشت</th><td><input type="hidden" name="cart_checkout[gift_wrap_note_enabled]" value="0" /><label><input type="checkbox" name="cart_checkout[gift_wrap_note_enabled]" value="1" <?php checked( ! empty( $cart['gift_wrap_note_enabled'] ) ); ?> /> امکان نوشتن متن کارت تا ۲۰۰ نویسه</label></td></tr>
			</table>
			<h3>متن‌های مرحلهٔ سبد و حالت خالی</h3>
			<table class="form-table" role="presentation">
				<?php foreach ( array(
					'cart_coupon_label' => array( 'عنوان کد تخفیف در مرحلهٔ سبد', false ),
					'cart_coupon_placeholder' => array( 'راهنمای ورودی کد تخفیف', false ),
					'cart_coupon_apply' => array( 'دکمهٔ اعمال کد تخفیف', false ),
					'cart_empty_title' => array( 'عنوان سبد خالی', false ),
					'cart_empty_message' => array( 'پیام سفارشیِ سبد خالی', true ),
					'cart_empty_return' => array( 'دکمهٔ بازگشت از سبد خالی', false ),
					'cart_total_label' => array( 'برچسب مبلغ در نوار موبایل مراحل ۱ تا ۳', false ),
					'cart_return_to_store' => array( 'دکمهٔ بازگشت از مرحلهٔ سبد به فروشگاه', false ),
				) as $key => $field ) { jluxe_render_cart_checkout_copy_row( $copy, $key, $field[0], $field[1] ); } ?>
			</table>
			<details class="jluxe-admin-details">
				<summary>متن‌های کلاسیک صفحهٔ /cart/ و برچسب‌های جایگزین</summary>
				<p class="description">این متن‌ها برای جدول کلاسیک سبد خرید و مسیرهای جایگزین/بدون جاوااسکریپت نگه‌داری شده‌اند؛ مراحل سفارشی چهارگانه از فیلدهای بالا استفاده می‌کنند.</p>
			<table class="form-table" role="presentation">
			<?php
			$cart_fields = array(
					'cart_page_title'        => array( 'عنوان صفحهٔ سبد', false ),
					'cart_column_product'    => array( 'ستون محصول', false ),
					'cart_column_quantity'   => array( 'ستون تعداد', false ),
					'cart_column_total'      => array( 'ستون جمع قیمت', false ),
					'cart_remove_item'       => array( 'برچسب دسترس‌پذیری حذف محصول', false ),
					'cart_update_button'     => array( 'دکمهٔ بروزرسانی سبد', false ),
					'cart_subtotal_label'    => array( 'عنوان جمع جزء', false ),
					'cart_checkout_button'   => array( 'دکمهٔ ادامه از سبد', false ),
			);
			foreach ( $cart_fields as $key => $field ) {
				jluxe_render_cart_checkout_copy_row( $copy, $key, $field[0], $field[1] );
			}
			?>
			</table>
			</details>

			<h2>تسویه‌حساب</h2>
			<table class="form-table" role="presentation">
				<?php jluxe_render_cart_checkout_toggle_row( $cart, 'show_stepper', 'نوار مراحل خرید' ); ?>
				<tr><th scope="row">نمایش خلاصه سفارش</th><td><input type="hidden" name="cart_checkout[checkout_show_summary_on_shipping]" value="0" /><label><input type="checkbox" name="cart_checkout[checkout_show_summary_on_shipping]" value="1" <?php checked( ! empty( $cart['checkout_show_summary_on_shipping'] ) ); ?> /> نمایش کارت خلاصه سفارش در مرحلهٔ روش ارسال</label><p class="description">برای زمانی که هزینهٔ ارسال آنلاین در مرحلهٔ ارسال محاسبه می‌شود؛ در حالت غیرفعال، صفحهٔ ارسال خلوت‌تر است و مبلغ قابل پرداخت در نوار پایین دیده می‌شود.</p></td></tr>
				<tr>
					<th scope="row">سازگاری افزونه‌های مینی‌سبد</th>
					<td>
						<input type="hidden" name="cart_checkout[cart_fragments_compatibility]" value="0" />
						<label><input type="checkbox" name="cart_checkout[cart_fragments_compatibility]" value="1" <?php checked( ! empty( $cart['cart_fragments_compatibility'] ) ); ?> /> بارگذاری اسکریپت wc-cart-fragments</label>
						<p class="description">به‌طور پیش‌فرض خاموش است چون مینی‌سبد پوسته از REST استفاده می‌کند. فقط اگر افزونه‌ای به رویدادها یا فرگمنت‌های مینی‌سبد WooCommerce وابسته است روشن کنید؛ ممکن است یک درخواست AJAX اضافه شود.</p>
					</td>
				</tr>
				<?php jluxe_render_cart_checkout_toggle_row( $cart, 'checkout_shipping_error_enabled', 'پیام خطای انتخاب روش ارسال' ); ?>
				<?php jluxe_render_cart_checkout_toggle_row( $cart, 'checkout_payment_warning_enabled', 'هشدار خاموش‌کردن VPN پیش از پرداخت' ); ?>
			</table>
			<h3>فیلدهای اجباریِ تسویه‌حساب</h3>
			<p class="description">نام و نام خانوادگی در فرم با یک ورودی نمایش داده می‌شوند و به دو فیلد استاندارد WooCommerce نگاشت می‌شوند. اگر هر دو گزینهٔ نام و نام خانوادگی خاموش باشند نام اختیاری است؛ اگر فقط یکی روشن باشد نام تک‌کلمه‌ای پذیرفته می‌شود و فیلد اجباری مربوطه همچنان اعتبارسنجی می‌شود؛ روشن‌بودن هر دو نیازمند نام کامل است. موبایل و آدرس جداگانه قابل تنظیم‌اند؛ استان و شهر همیشه باید انتخاب شوند.</p>
			<table class="form-table" role="presentation">
				<?php jluxe_render_cart_checkout_required_row( $cart, 'require_first_name', 'نام' ); ?>
				<?php jluxe_render_cart_checkout_required_row( $cart, 'require_last_name', 'نام خانوادگی' ); ?>
				<?php jluxe_render_cart_checkout_required_row( $cart, 'require_phone', 'شمارهٔ موبایل' ); ?>
				<?php jluxe_render_cart_checkout_required_row( $cart, 'require_address', 'آدرس' ); ?>
			</table>
			<table class="form-table" role="presentation">
				<?php
			$checkout_fields = array(
					'checkout_step_cart'                => array( 'مرحلهٔ سبد خرید', false ),
					'checkout_step_address'             => array( 'مرحلهٔ اطلاعات و آدرس', false ),
					'checkout_step_shipping'            => array( 'مرحلهٔ روش ارسال', false ),
					'checkout_step_payment'             => array( 'مرحلهٔ نحوهٔ پرداخت', false ),
					'checkout_first_name_label'         => array( 'برچسب نام', false ),
					'checkout_last_name_label'          => array( 'برچسب نام خانوادگی', false ),
					'checkout_province_label'           => array( 'برچسب استان', false ),
					'checkout_city_label'               => array( 'برچسب شهر', false ),
					'checkout_city_prompt'              => array( 'راهنمای انتخاب شهر', false ),
					'checkout_city_placeholder'         => array( 'متن انتخاب شهرستان', false ),
					'checkout_phone_label'              => array( 'برچسب موبایل', false ),
					'checkout_email_label'              => array( 'برچسب ایمیل', false ),
					'checkout_postcode_label'           => array( 'برچسب کد پستی', false ),
					'checkout_address_label'            => array( 'برچسب آدرس', false ),
					'checkout_landline_label'           => array( 'برچسب تلفن ثابت', false ),
					'checkout_summary_heading'          => array( 'عنوان خلاصهٔ سفارش', false ),
					'checkout_shipping_error'           => array( 'پیام خطای انتخاب روش ارسال', false ),
					'checkout_payment_error'            => array( 'پیام خطای انتخاب روش پرداخت', false ),
					'checkout_payment_warning'         => array( 'متن هشدار پرداخت', true ),
					'checkout_no_payment_methods'   => array( 'پیام نبود روش پرداخت', false ),
					'checkout_back_to_cart_button'      => array( 'دکمهٔ بازگشت به سبد', false ),
					'checkout_back_button'              => array( 'دکمهٔ بازگشت به مرحلهٔ قبل (مراحل ارسال و پرداخت)', false ),
					'checkout_place_order_button'       => array( 'دکمهٔ پرداخت مبلغ', false ),
					'checkout_order_notes_label'        => array( 'عنوان توضیحات سفارش', false ),
					'checkout_order_notes_placeholder'  => array( 'راهنمای توضیحات سفارش', false ),
					'checkout_no_shipping_options'      => array( 'پیام نبود روش ارسال', true ),
				);
			foreach ( $checkout_fields as $key => $field ) {
				jluxe_render_cart_checkout_copy_row( $copy, $key, $field[0], $field[1] );
			}
			?>
				</table>
				<details class="jluxe-admin-details">
					<summary>تنظیمات کلاسیک و متن‌های غیرفعال در جریان چهارمرحله‌ای</summary>
					<p class="description">این گزینه‌ها و متن‌ها برای سازگاری با قالب کلاسیک حفظ می‌شوند و در مراحل چهارگانهٔ فعلی کاربرد ندارند.</p>
					<table class="form-table" role="presentation">
						<?php jluxe_render_cart_checkout_toggle_row( $cart, 'checkout_shipping_heading_enabled', 'نمایش عنوان کلاسیک روش ارسال' ); ?>
						<?php foreach ( array(
							'checkout_step_done' => array( 'مرحلهٔ تأیید سفارش (قدیمی)', false ),
							'checkout_billing_heading' => array( 'عنوان اطلاعات ارسال (کلاسیک)', false ),
							'checkout_shipping_heading' => array( 'عنوان انتخاب روش ارسال (کلاسیک)', false ),
							'checkout_payment_heading' => array( 'عنوان روش پرداخت (کلاسیک)', false ),
							'checkout_payment_details_prompt' => array( 'پیام پیش از نمایش روش پرداخت', false ),
							'checkout_next_button' => array( 'دکمهٔ رفتن به پرداخت (کلاسیک)', false ),
						) as $key => $field ) { jluxe_render_cart_checkout_copy_row( $copy, $key, $field[0], $field[1] ); } ?>
					</table>
				</details>
				<details class="jluxe-admin-details">
					<summary>متن‌های قدیمی و جایگزین بدون JavaScript</summary>
					<p class="description">این متن‌ها برای نمایش جایگزین یا سازگاری با قالب کلاسیک حفظ شده‌اند و متن اصلی چهار مرحله را تغییر نمی‌دهند.</p>
					<table class="form-table" role="presentation">
						<?php jluxe_render_cart_checkout_copy_row( $copy, 'checkout_no_js_notice', 'راهنمای جایگزین بدون JavaScript', false ); ?>
						<?php jluxe_render_cart_checkout_copy_row( $copy, 'checkout_no_js_back', 'بازگشت جایگزین به سبد خرید', false ); ?>
					</table>
				</details>

				<h3>رنگ هشدار و کارت‌های درگاه</h3>
				<table class="form-table" role="presentation">
					<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[checkout_payment_warning_background]', 'jluxe-checkout-payment-warning-background', 'پس‌زمینهٔ هشدار VPN پیش از پرداخت', (string) $cart['checkout_payment_warning_background'] ); ?>
					<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[checkout_payment_warning_text_color]', 'jluxe-checkout-payment-warning-text-color', 'رنگ متن هشدار VPN', (string) $cart['checkout_payment_warning_text_color'] ); ?>
					<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[payment_card_background]', 'jluxe-payment-card-background', 'پس‌زمینهٔ عادی کارت درگاه‌ها', (string) $cart['payment_card_background'] ); ?>
					<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[payment_card_selected_background]', 'jluxe-payment-card-selected-background', 'پس‌زمینهٔ کارت درگاه انتخاب‌شده', (string) $cart['payment_card_selected_background'] ); ?>
				</table>

				<?php jluxe_render_checkout_payment_adjustments( $cart ); ?>

				<h2>کارت‌ها و توضیحات روش‌های ارسال</h2>
			<p class="description">این تنظیمات فقط ظاهر و توضیح هر کارت را کنترل می‌کنند؛ نرخ و عنوان روش ارسال از WooCommerce می‌آیند. در موبایل کارت‌ها عمودی و در نمایشگرهای بزرگ دوستونه‌اند. با انتخاب روش، رنگ و کادر همان کارت مشخص می‌شود و توضیحات همان روش زیر کارت باز می‌شود.</p>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="jluxe-shipping-card-radius">گردی گوشهٔ کارت‌ها</label></th>
					<td>
						<select id="jluxe-shipping-card-radius" name="cart_checkout[shipping_card_radius]">
							<?php foreach ( array( 10, 12, 16, 18, 22, 26 ) as $radius ) : ?>
								<option value="<?php echo esc_attr( (string) $radius ); ?>" <?php selected( (int) $cart['shipping_card_radius'], $radius ); ?>><?php echo esc_html( $radius . ' پیکسل' ); ?></option>
							<?php endforeach; ?>
						</select>
						<p class="description">این انتخاب برای همهٔ روش‌های ارسال یکسان است؛ رنگ‌ها را می‌توانید جداگانه برای هر روش تغییر دهید.</p>
					</td>
				</tr>
				<?php jluxe_render_cart_checkout_toggle_row( $cart, 'show_shipping_accordions', 'نمایش توضیحات روش‌های ارسال' ); ?>
			</table>
			<?php foreach ( array( 'post' => 'پست', 'tipax' => 'تیپاکس', 'chapar' => 'چاپار' ) as $method_key => $method_label ) : ?>
				<h3><?php echo esc_html( $method_label ); ?></h3>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row">وضعیت</th>
						<td><label><input type="checkbox" name="cart_checkout[shipping_methods][<?php echo esc_attr( $method_key ); ?>][enabled]" value="1" <?php checked( ! empty( $cart['shipping_methods'][ $method_key ]['enabled'] ) ); ?> /> نمایش توضیح این روش</label></td>
					</tr>
						<tr>
							<th scope="row"><label for="jluxe-shipping-description-<?php echo esc_attr( $method_key ); ?>">توضیح این روش ارسال</label></th>
							<td><textarea id="jluxe-shipping-description-<?php echo esc_attr( $method_key ); ?>" name="cart_checkout[shipping_methods][<?php echo esc_attr( $method_key ); ?>][description]" rows="3" class="large-text"><?php echo esc_textarea( (string) $cart['shipping_methods'][ $method_key ]['description'] ); ?></textarea></td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-shipping-note-<?php echo esc_attr( $method_key ); ?>">متن نشان کنار نام روش</label></th>
							<td><input type="text" id="jluxe-shipping-note-<?php echo esc_attr( $method_key ); ?>" name="cart_checkout[shipping_methods][<?php echo esc_attr( $method_key ); ?>][note]" value="<?php echo esc_attr( (string) $cart['shipping_methods'][ $method_key ]['note'] ); ?>" class="regular-text" /></td>
						</tr>
						<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[shipping_methods][' . $method_key . '][icon_background_color]', 'jluxe-shipping-icon-bg-' . $method_key, 'پس‌زمینهٔ آیکون', (string) $cart['shipping_methods'][ $method_key ]['icon_background_color'] ); ?>
						<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[shipping_methods][' . $method_key . '][icon_text_color]', 'jluxe-shipping-icon-text-' . $method_key, 'رنگ آیکون', (string) $cart['shipping_methods'][ $method_key ]['icon_text_color'] ); ?>
						<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[shipping_methods][' . $method_key . '][card_background_color]', 'jluxe-shipping-card-bg-' . $method_key, 'پس‌زمینهٔ کارت عادی', (string) $cart['shipping_methods'][ $method_key ]['card_background_color'] ); ?>
						<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[shipping_methods][' . $method_key . '][card_border_color]', 'jluxe-shipping-card-border-' . $method_key, 'رنگ کادر کارت عادی', (string) $cart['shipping_methods'][ $method_key ]['card_border_color'] ); ?>
						<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[shipping_methods][' . $method_key . '][selected_card_background_color]', 'jluxe-shipping-card-selected-bg-' . $method_key, 'پس‌زمینهٔ کارت انتخاب‌شده', (string) $cart['shipping_methods'][ $method_key ]['selected_card_background_color'] ); ?>
						<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[shipping_methods][' . $method_key . '][selected_card_border_color]', 'jluxe-shipping-card-selected-border-' . $method_key, 'رنگ کادر کارت انتخاب‌شده', (string) $cart['shipping_methods'][ $method_key ]['selected_card_border_color'] ); ?>
						<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[shipping_methods][' . $method_key . '][note_background_color]', 'jluxe-shipping-note-bg-' . $method_key, 'رنگ کادر نشان', (string) $cart['shipping_methods'][ $method_key ]['note_background_color'] ); ?>
						<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[shipping_methods][' . $method_key . '][note_text_color]', 'jluxe-shipping-note-text-' . $method_key, 'رنگ نوشتهٔ نشان', (string) $cart['shipping_methods'][ $method_key ]['note_text_color'] ); ?>
						<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[shipping_methods][' . $method_key . '][details_background_color]', 'jluxe-shipping-details-bg-' . $method_key, 'پس‌زمینهٔ کادر جزئیات', (string) $cart['shipping_methods'][ $method_key ]['details_background_color'] ); ?>
						<?php jluxe_render_cart_checkout_color_field( 'cart_checkout[shipping_methods][' . $method_key . '][details_text_color]', 'jluxe-shipping-details-text-' . $method_key, 'رنگ نوشتهٔ جزئیات', (string) $cart['shipping_methods'][ $method_key ]['details_text_color'] ); ?>
					</table>
			<?php endforeach; ?>

			<?php jluxe_settings_submit_button( true, 'cart_checkout' ); ?>
		</form>
		<?php
	} );
}

// =====================================================================
// سبد و تسویه‌حساب — این تب فقط متن‌های قابل‌ویرایش و کنترلِ نمایشِ اجزای
// ارائه را مدیریت می‌کند؛ نرخ‌ها، محاسبه و روش‌های واقعیِ WooCommerce ثابت
// می‌مانند. تنظیمات مینی‌کارت (سبدِ کشویی) جداگانه در تبِ فروشگاه است.
// =====================================================================
// موبایل و تماس (موبایل + تماس و شبکه‌های اجتماعی) — طبق درخواستِ کاربر
// یکی شدن؛ منطقِ ذخیره‌سازیِ هرکدوم دست‌نخورده مونده (جز رفعِ یک باگِ واقعی
// در ذخیره‌ی social — توضیح در jluxe_handle_mobile_contact_combined_save،
// theme-settings-admin.php). صفحاتِ قدیمی (jluxe-mobile/jluxe-contact) فقط
// ریدایرکت می‌کنن.
// =====================================================================
function jluxe_render_mobile_page(): void {
	wp_safe_redirect( admin_url( 'admin.php?page=jluxe-mobile-contact' ) );
	exit;
}

function jluxe_render_contact_page(): void {
	wp_safe_redirect( admin_url( 'admin.php?page=jluxe-mobile-contact' ) );
	exit;
}

function jluxe_render_mobile_contact_page(): void {
	$status         = jluxe_handle_mobile_contact_combined_save();
	$settings       = jluxe_get_fresh_settings();
	$icons          = jluxe_nav_icon_options();
	$floating_icons = jluxe_mobile_nav_icon_options();
	$nav_actions    = jluxe_mobile_nav_action_options();
	$id_names       = array(
		'track'   => 'پیگیری سفارش',
		'shop'    => 'دسته‌بندی‌ها',
		'home'    => 'خانه',
		'account' => 'حساب کاربری',
		'cart'    => 'سبد خرید',
	);
	$floating_names = array(
		'support'    => 'پشتیبانی',
		'categories' => 'دسته‌ها',
		'home'       => 'خانه',
		'account'    => 'اکانت',
		'cart'       => 'سبد خرید',
	);

	jluxe_settings_page_shell( 'موبایل و تماس', 'jluxe-mobile-contact', $status, function () use ( $settings, $icons, $floating_icons, $nav_actions, $id_names, $floating_names ) {
		$social_labels = array(
			'instagram' => 'اینستاگرام',
			'telegram'  => 'تلگرام',
			'whatsapp'  => 'واتس‌اپ',
			'rubika'    => 'روبیکا',
			'bale'      => 'بله',
		);
		?>

		<details class="jluxe-hb-section-details">
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-menu-alt3"></span>
				<strong class="jluxe-hb-type-label">موبایل</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<h3>طرح نوار پایین</h3>
					<p class="description">می‌توانی طرح فعلی را نگه داری یا نوار شناورِ کپسولیِ نمونه را انتخاب کنی. انتخاب طرح فقط ظاهر و مجموعهٔ آیتم‌های همان نوار را عوض می‌کند؛ طرح فعلی پیش‌فرض می‌ماند.</p>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="jluxe-mobile-nav-variant">طرح فعال</label></th>
							<td>
								<select id="jluxe-mobile-nav-variant" name="mobile[nav_variant]">
									<option value="classic" <?php selected( $settings['mobile']['nav_variant'] ?? 'classic', 'classic' ); ?>>نوار فعلی (تمام‌عرض)</option>
									<option value="floating" <?php selected( $settings['mobile']['nav_variant'] ?? 'classic', 'floating' ); ?>>نوار شناورِ کپسولی (طرح نمونه)</option>
								</select>
							</td>
						</tr>
					</table>
					<p class="description" role="status" aria-live="polite" data-mobile-nav-editor-status>فقط آیتم‌های طرح فعال زیر نمایش داده می‌شوند؛ تنظیمات طرح دیگر محفوظ می‌ماند.</p>
					<div data-mobile-nav-editor="classic" <?php echo 'floating' === ( $settings['mobile']['nav_variant'] ?? 'classic' ) ? 'hidden' : ''; ?>>
					<h3>آیتم‌های نوار فعلی — طرح تمام‌عرض</h3>
					<p class="description">این طرح همان رفتار قبلی را حفظ می‌کند. ترتیب، برچسب، آیکون و نمایش هر آیتم قابل تغییر است.</p>
					<div class="jluxe-repeater" data-sortable="true">
						<div class="jluxe-repeater-list" data-group="nav_items">
							<?php foreach ( $settings['mobile']['nav_items'] as $i => $item ) : ?>
								<div class="jluxe-repeater-item">
									<div class="jluxe-repeater-item-head">
										<span class="jluxe-repeater-handle dashicons dashicons-menu"></span>
										<span><?php echo esc_html( $id_names[ $item['id'] ] ?? $item['id'] ); ?></span>
									</div>
									<input type="hidden" name="mobile[nav_items][<?php echo esc_attr( $i ); ?>][id]" value="<?php echo esc_attr( $item['id'] ); ?>" />
									<div class="jluxe-repeater-row" style="display:flex;gap:8px;align-items:center;">
										<label>برچسب<br />
											<input type="text" name="mobile[nav_items][<?php echo esc_attr( $i ); ?>][label]" value="<?php echo esc_attr( $item['label'] ); ?>" class="regular-text" />
										</label>
										<label>آیکون<br />
											<select name="mobile[nav_items][<?php echo esc_attr( $i ); ?>][icon]">
												<?php foreach ( $icons as $val => $label ) : ?>
													<option value="<?php echo esc_attr( $val ); ?>" <?php selected( $item['icon'], $val ); ?>><?php echo esc_html( $label ); ?></option>
												<?php endforeach; ?>
											</select>
										</label>
										<label><input type="checkbox" name="mobile[nav_items][<?php echo esc_attr( $i ); ?>][enabled]" value="1" <?php checked( $item['enabled'] ); ?> /> نمایش داده بشه</label>
									</div>
								</div>
							<?php endforeach; ?>
						</div>
					</div>

					</div>
					<div data-mobile-nav-editor="floating" <?php echo 'floating' !== ( $settings['mobile']['nav_variant'] ?? 'classic' ) ? 'hidden' : ''; ?>>
					<h3>آیتم‌های نوار شناورِ نمونه — طرح فعال شناور</h3>
					<p class="description">۵ جایگاهِ نمونه را مستقل از نوار فعلی تنظیم کن: ترتیب را بکش‌ودراپ کن، آیکون و عنوان را عوض کن، هرکدام را پنهان کن یا عملکرد داخلی/لینک دلخواه تعیین کن. «دستیار» پنجرهٔ پشتیبانی را باز می‌کند؛ با فعال‌بودن آن در نوار شناور، دکمهٔ شناورِ جداگانهٔ دستیار در موبایل خودکار پنهان می‌شود. «دسته‌ها» و «سبد خرید» پنل‌های داخلی را باز می‌کنند.</p>
					<div class="jluxe-repeater jluxe-mobile-floating-nav-repeater" data-sortable="true">
						<div class="jluxe-repeater-list" data-group="floating_nav_items">
							<?php foreach ( $settings['mobile']['floating_nav_items'] as $i => $item ) : ?>
								<div class="jluxe-repeater-item jluxe-mobile-floating-nav-item">
									<div class="jluxe-repeater-item-head">
										<span class="jluxe-repeater-handle dashicons dashicons-menu" aria-hidden="true"></span>
										<strong><?php echo esc_html( $floating_names[ $item['id'] ] ?? $item['id'] ); ?></strong>
									</div>
									<input type="hidden" name="mobile[floating_nav_items][<?php echo esc_attr( $i ); ?>][id]" value="<?php echo esc_attr( $item['id'] ); ?>" />
									<div class="jluxe-repeater-row jluxe-mobile-floating-nav-fields">
										<label>برچسب<br />
											<input type="text" name="mobile[floating_nav_items][<?php echo esc_attr( $i ); ?>][label]" value="<?php echo esc_attr( $item['label'] ); ?>" class="regular-text" />
										</label>
										<label>آیکون<br />
											<select name="mobile[floating_nav_items][<?php echo esc_attr( $i ); ?>][icon]">
												<?php foreach ( $floating_icons as $val => $label ) : ?>
													<option value="<?php echo esc_attr( $val ); ?>" <?php selected( $item['icon'], $val ); ?>><?php echo esc_html( $label ); ?></option>
												<?php endforeach; ?>
											</select>
										</label>
										<label>عملکرد<br />
											<select class="jluxe-mobile-nav-action" name="mobile[floating_nav_items][<?php echo esc_attr( $i ); ?>][action]">
												<?php foreach ( $nav_actions as $action => $action_label ) : ?>
													<option value="<?php echo esc_attr( $action ); ?>" <?php selected( $item['action'], $action ); ?>><?php echo esc_html( $action_label ); ?></option>
												<?php endforeach; ?>
											</select>
										</label>
										<div class="jluxe-mobile-nav-link-options" data-mobile-nav-link-options>
											<label>لینک دلخواه (مسیر نسبی یا https)<br />
												<input type="text" dir="ltr" name="mobile[floating_nav_items][<?php echo esc_attr( $i ); ?>][url]" value="<?php echo esc_attr( $item['url'] ); ?>" class="regular-text" placeholder="/faq/ یا https://example.com/" />
											</label>
											<label class="jluxe-mobile-nav-new-tab"><input type="checkbox" name="mobile[floating_nav_items][<?php echo esc_attr( $i ); ?>][target_blank]" value="1" <?php checked( ! empty( $item['target_blank'] ) ); ?> /> بازشدن در زبانهٔ جدید</label>
										</div>
										<label class="jluxe-mobile-nav-enabled"><input type="checkbox" name="mobile[floating_nav_items][<?php echo esc_attr( $i ); ?>][enabled]" value="1" <?php checked( $item['enabled'] ); ?> /> نمایش</label>
									</div>
								</div>
							<?php endforeach; ?>
						</div>
					</div>

					</div>
					<h3>استایل نوار موبایل</h3>
					<p class="description">رنگ نوار، رنگ آیکون/حالت فعال و سایه در هر دو طرح استفاده می‌شوند. پس‌زمینهٔ جداگانهٔ آیکون‌ها، گردی و ارتفاع فقط روی طرح فعلی اثر دارند؛ طرح شناور به شکل کپسولی و دارای قاب ظریف می‌ماند.</p>
					<?php $mstyle = $settings['mobile']['nav_style'] ?? array(); ?>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row">رنگ‌ها</th>
							<td>
								<label>پس‌زمینه <input type="color" name="mobile[nav_style][background]" value="<?php echo esc_attr( $mstyle['background'] ?? '#ffffff' ); ?>"></label>
								<label style="margin-inline-start:18px;">رنگ فعال <input type="color" name="mobile[nav_style][active_color]" value="<?php echo esc_attr( $mstyle['active_color'] ?? '#A313B9' ); ?>"></label>
								<label style="margin-inline-start:18px;">رنگ آیکون <input type="color" name="mobile[nav_style][icon_color]" value="<?php echo esc_attr( $mstyle['icon_color'] ?? '#7A0F8A' ); ?>"></label>
								<label style="margin-inline-start:18px;">پس‌زمینه آیکون <input type="color" name="mobile[nav_style][icon_bg]" value="<?php echo esc_attr( $mstyle['icon_bg'] ?? '#FAE8FD' ); ?>"></label>
								<label style="margin-inline-start:18px;">پس‌زمینه فعال <input type="color" name="mobile[nav_style][active_bg]" value="<?php echo esc_attr( $mstyle['active_bg'] ?? '#FAE8FD' ); ?>"></label>
							</td>
						</tr>
						<tr>
							<th scope="row">سایه</th>
							<td><select name="mobile[nav_style][shadow]">
								<?php foreach ( array( 'none'=>'بدون سایه', 'soft'=>'نرم', 'medium'=>'متوسط', 'strong'=>'قوی' ) as $v => $label ) : ?>
									<option value="<?php echo esc_attr( $v ); ?>" <?php selected( $mstyle['shadow'] ?? 'medium', $v ); ?>><?php echo esc_html( $label ); ?></option>
								<?php endforeach; ?>
							</select></td>
						</tr>
						<tr>
							<th scope="row">ابعاد و افکت</th>
							<td>
								<label>گردی <input type="number" min="12" max="32" name="mobile[nav_style][radius]" value="<?php echo esc_attr( $mstyle['radius'] ?? '22' ); ?>" style="width:80px;"> px</label>
								<label style="margin-inline-start:18px;">ارتفاع <input type="number" min="60" max="82" name="mobile[nav_style][height]" value="<?php echo esc_attr( $mstyle['height'] ?? '68' ); ?>" style="width:80px;"> px</label>
								<label style="margin-inline-start:18px;"><input type="checkbox" name="mobile[nav_style][blur]" value="1" <?php checked( ! empty( $mstyle['blur'] ) ); ?>> شیشه‌ای/Blur</label>
								<label style="margin-inline-start:18px;"><input type="checkbox" name="mobile[nav_style][animate]" value="1" <?php checked( ! empty( $mstyle['animate'] ) ); ?>> افکت نرم آیکون‌ها</label>
							</td>
						</tr>
					</table>
					<?php jluxe_settings_submit_button( true, 'mobile' ); ?>
				</form>
			</div>
		</details>

		<details class="jluxe-hb-section-details">
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-phone"></span>
				<strong class="jluxe-hb-type-label">تماس و شبکه‌های اجتماعی</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>

						<h3>اطلاعات تماس</h3>
						<p class="description">شماره‌ها و ایمیلِ واردشده در صفحه‌ی «تماس با ما» هم نمایش داده می‌شوند. ساعتِ تماس تلفنی و متنِ صفحه را در بخش «متنِ صفحاتِ تماس/درباره» تنظیم کنید؛ ساعاتِ پشتیبانیِ فوتر، تنظیمی جداگانه است.</p>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="jluxe-phone">تلفن</label></th>
							<td><input type="text" id="jluxe-phone" name="contact[phone]" value="<?php echo esc_attr( $settings['contact']['phone'] ); ?>" class="regular-text" dir="ltr" /></td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-phone-secondary">تلفنِ دوم (اختیاری)</label></th>
							<td><input type="text" id="jluxe-phone-secondary" name="contact[phone_secondary]" value="<?php echo esc_attr( $settings['contact']['phone_secondary'] ?? '' ); ?>" class="regular-text" dir="ltr" placeholder="خالی = فقط یک شماره نشون داده می‌شه" /></td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-email">ایمیل</label></th>
							<td><input type="email" id="jluxe-email" name="contact[email]" value="<?php echo esc_attr( $settings['contact']['email'] ); ?>" class="regular-text" dir="ltr" /></td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-address">آدرس</label></th>
							<td><textarea id="jluxe-address" name="contact[address]" rows="3" class="large-text"><?php echo esc_textarea( $settings['contact']['address'] ); ?></textarea></td>
						</tr>
					</table>

					<h3>اطلاعیه‌ی داشبورد حساب کاربری</h3>
					<p class="description">اگر متن خالی باشه، این بخش در داشبورد «حساب کاربری» نمایش داده نمی‌شه.</p>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="jluxe-dashboard-announcement">متن اطلاعیه</label></th>
							<td><input type="text" id="jluxe-dashboard-announcement" name="contact[dashboard_announcement]" value="<?php echo esc_attr( $settings['contact']['dashboard_announcement'] ); ?>" class="regular-text" /></td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-dashboard-announcement-link">لینک اطلاعیه (اختیاری)</label></th>
							<td><input type="url" id="jluxe-dashboard-announcement-link" name="contact[dashboard_announcement_link]" value="<?php echo esc_attr( $settings['contact']['dashboard_announcement_link'] ); ?>" class="regular-text" dir="ltr" placeholder="https://" /></td>
						</tr>
					</table>

					<h3>شبکه‌های اجتماعی</h3>
					<table class="form-table" role="presentation">
						<?php foreach ( $social_labels as $key => $label ) : $row = $settings['social'][ $key ]; ?>
							<tr>
								<th scope="row"><?php echo esc_html( $label ); ?></th>
								<td>
									<label><input type="checkbox" name="social[<?php echo esc_attr( $key ); ?>][enabled]" value="1" <?php checked( $row['enabled'] ); ?> /> فعال</label>
									<br /><br />
									<input type="url" name="social[<?php echo esc_attr( $key ); ?>][url]" value="<?php echo esc_attr( $row['url'] ); ?>" class="regular-text" placeholder="https://" dir="ltr" />
									<br /><br />
									<label>آیکونِ SVG سفارشی (اختیاری — مخصوصاً برای واتس‌اپ/روبیکا/بله که آیکونِ اختصاصی ندارن)<br />
										<textarea name="social[<?php echo esc_attr( $key ); ?>][svg]" rows="2" class="large-text code" dir="ltr" placeholder="&lt;svg viewBox=&quot;0 0 24 24&quot;&gt;...&lt;/svg&gt;"><?php echo esc_textarea( $row['svg'] ?? '' ); ?></textarea>
									</label>
								</td>
							</tr>
						<?php endforeach; ?>
					</table>

					<?php jluxe_settings_submit_button( false ); ?>
				</form>
			</div>
		</details>
		<?php
	} );
}

/**
 * صفحه‌ی «تماس و صفحات» — یک محلِ واحد برای همه‌چیزِ مرتبط با اطلاعاتِ
 * تماس و صفحاتِ «تماس با ما»/«درباره ما» (طبقِ درخواستِ صریحِ کاربر).
 * فیلدهای contact/social همون بخش‌های موجودن (اینجا هم قابل‌ویرایشن، جای
 * دیگه هم هست — منبعِ داده یکیه)؛ ساعاتِ پاسخگویی و توضیحِ کوتاهِ سایت با
 * merge روی مقدارِ فعلیِ فوتر/هویت ذخیره می‌شن (جزئیاتش را در
 * jluxe_handle_contact_pages_combined_save ببین) تا چیزِ دیگه‌ای پاک نشه.
 */
function jluxe_render_contact_pages_page(): void {
	$status   = jluxe_handle_contact_pages_combined_save();
	$settings = jluxe_get_fresh_settings();

	jluxe_settings_page_shell( 'تماس و صفحات', 'jluxe-contact-pages', $status, function () use ( $settings ) {
		$social_labels = array(
			'instagram' => 'اینستاگرام',
			'telegram'  => 'تلگرام',
			'whatsapp'  => 'واتس‌اپ',
			'rubika'    => 'روبیکا',
			'bale'      => 'بله',
		);
		?>
		<p class="description">همه‌چیزِ مرتبط با اطلاعاتِ تماس و صفحاتِ «تماس با ما»/«درباره ما» — یک‌جا. هر بخش، فرمِ مستقلِ خودش رو داره؛ ذخیره‌ی یکی روی بقیه اثر نمی‌ذاره.</p>

		<details class="jluxe-hb-section-details" id="jluxe-sec-contact-info" open>
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-phone"></span>
				<strong class="jluxe-hb-type-label">شماره‌تلفن‌ها و آدرس</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<p class="description">اگر فیلدی خالی بمونه، در سایت نمایش داده نمی‌شه.</p>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="jluxe-cp-phone">تلفن</label></th>
							<td><input type="text" id="jluxe-cp-phone" name="contact[phone]" value="<?php echo esc_attr( $settings['contact']['phone'] ); ?>" class="regular-text" dir="ltr" /></td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-cp-phone2">تلفنِ دوم (اختیاری)</label></th>
							<td><input type="text" id="jluxe-cp-phone2" name="contact[phone_secondary]" value="<?php echo esc_attr( $settings['contact']['phone_secondary'] ?? '' ); ?>" class="regular-text" dir="ltr" /></td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-cp-email">ایمیل</label></th>
							<td><input type="email" id="jluxe-cp-email" name="contact[email]" value="<?php echo esc_attr( $settings['contact']['email'] ); ?>" class="regular-text" dir="ltr" /></td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-cp-address">آدرس</label></th>
							<td><textarea id="jluxe-cp-address" name="contact[address]" rows="3" class="large-text"><?php echo esc_textarea( $settings['contact']['address'] ); ?></textarea></td>
						</tr>
					</table>
					<?php jluxe_settings_submit_button( false ); ?>
				</form>
			</div>
		</details>

		<details class="jluxe-hb-section-details">
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-clock"></span>
				<strong class="jluxe-hb-type-label">ساعات پاسخگویی</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<p class="description">این مقدار فقط در فوتر سایت نمایش داده می‌شود؛ ساعات تماس تلفنیِ صفحه‌ی «تماس با ما» از بخش متنِ همان صفحه تنظیم می‌شود.</p>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="jluxe-cp-hours">ساعات پاسخگویی</label></th>
							<td><input type="text" id="jluxe-cp-hours" name="jluxe_support_hours_field" value="<?php echo esc_attr( $settings['footer']['support_hours'] ); ?>" class="regular-text" /></td>
						</tr>
					</table>
					<?php jluxe_settings_submit_button( false ); ?>
				</form>
			</div>
		</details>

		<details class="jluxe-hb-section-details">
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-share"></span>
				<strong class="jluxe-hb-type-label">شبکه‌های اجتماعی</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<p class="description">شبکه‌های فعال در فوتر نمایش داده می‌شوند؛ لینکِ اینستاگرامِ فعال در کارتِ شبکه‌های اجتماعیِ صفحه‌ی تماس هم می‌آید.</p>
					<table class="form-table" role="presentation">
						<?php foreach ( $social_labels as $key => $label ) : $row = $settings['social'][ $key ]; ?>
							<tr>
								<th scope="row"><?php echo esc_html( $label ); ?></th>
								<td>
									<label><input type="checkbox" name="social[<?php echo esc_attr( $key ); ?>][enabled]" value="1" <?php checked( $row['enabled'] ); ?> /> فعال</label>
									<br /><br />
									<input type="url" name="social[<?php echo esc_attr( $key ); ?>][url]" value="<?php echo esc_attr( $row['url'] ); ?>" class="regular-text" placeholder="https://" dir="ltr" />
									<br /><br />
									<label>آیکونِ SVG سفارشی (اختیاری)<br />
										<textarea name="social[<?php echo esc_attr( $key ); ?>][svg]" rows="2" class="large-text code" dir="ltr" placeholder="&lt;svg viewBox=&quot;0 0 24 24&quot;&gt;...&lt;/svg&gt;"><?php echo esc_textarea( $row['svg'] ?? '' ); ?></textarea>
									</label>
								</td>
							</tr>
						<?php endforeach; ?>
					</table>
					<?php jluxe_settings_submit_button( false ); ?>
				</form>
			</div>
		</details>

		<details class="jluxe-hb-section-details">
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-info"></span>
				<strong class="jluxe-hb-type-label">توضیح کوتاه سایت</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<p class="description">توضیحِ عمومیِ سایت — در عنوان/توضیحِ صفحاتی که مقدارِ اختصاصیِ خودشون رو ندارن استفاده می‌شه.</p>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="jluxe-cp-desc">توضیح کوتاه</label></th>
							<td><input type="text" id="jluxe-cp-desc" name="jluxe_site_description_field" value="<?php echo esc_attr( $settings['identity']['short_description'] ); ?>" class="large-text" /></td>
						</tr>
					</table>
					<?php jluxe_settings_submit_button( false ); ?>
				</form>
			</div>
		</details>

		<?php
		$info_pages_labels = array(
			'contact' => 'صفحه‌ی «تماس با ما»',
			'about'   => 'صفحه‌ی «درباره ما»',
		);
		?>
		<details class="jluxe-hb-section-details">
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-media-text"></span>
				<strong class="jluxe-hb-type-label">متنِ صفحاتِ تماس/درباره</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<?php foreach ( $info_pages_labels as $page_key => $page_label ) : $row = $settings['info_pages'][ $page_key ]; ?>
						<h3><?php echo esc_html( $page_label ); ?></h3>
						<table class="form-table" role="presentation">
							<tr>
								<th scope="row"><label for="jluxe-cp-<?php echo esc_attr( $page_key ); ?>-title">عنوان</label></th>
								<td><input type="text" id="jluxe-cp-<?php echo esc_attr( $page_key ); ?>-title" name="info_pages[<?php echo esc_attr( $page_key ); ?>][intro_title]" value="<?php echo esc_attr( $row['intro_title'] ); ?>" class="large-text" /></td>
							</tr>
							<tr>
								<th scope="row"><label for="jluxe-cp-<?php echo esc_attr( $page_key ); ?>-text">متنِ توضیح</label></th>
								<td><textarea id="jluxe-cp-<?php echo esc_attr( $page_key ); ?>-text" name="info_pages[<?php echo esc_attr( $page_key ); ?>][intro_text]" rows="3" class="large-text"><?php echo esc_textarea( $row['intro_text'] ); ?></textarea></td>
							</tr>
								<?php if ( 'contact' === $page_key ) : ?>
									<tr>
										<th scope="row"><label for="jluxe-cp-contact-phone-title">عنوان کارت تلفنی</label></th>
										<td><input type="text" id="jluxe-cp-contact-phone-title" name="info_pages[contact][phone_title]" value="<?php echo esc_attr( $row['phone_title'] ?? 'تماس تلفنی' ); ?>" class="regular-text" /></td>
									</tr>
									<tr>
										<th scope="row"><label for="jluxe-cp-contact-phone-hours">ساعات تماس تلفنی</label></th>
										<td><input type="text" id="jluxe-cp-contact-phone-hours" name="info_pages[contact][phone_hours]" value="<?php echo esc_attr( $row['phone_hours'] ?? '' ); ?>" class="regular-text" /></td>
									</tr>
									<tr>
										<th scope="row"><label for="jluxe-cp-contact-email-title">عنوان کارت ایمیل</label></th>
										<td><input type="text" id="jluxe-cp-contact-email-title" name="info_pages[contact][email_title]" value="<?php echo esc_attr( $row['email_title'] ?? 'ایمیل' ); ?>" class="regular-text" /></td>
									</tr>
									<tr>
										<th scope="row"><label for="jluxe-cp-contact-social-title">عنوان کارت شبکه‌های اجتماعی</label></th>
										<td><input type="text" id="jluxe-cp-contact-social-title" name="info_pages[contact][social_title]" value="<?php echo esc_attr( $row['social_title'] ?? 'شبکه‌های اجتماعی' ); ?>" class="regular-text" /></td>
									</tr>
									<tr>
										<th scope="row"><label for="jluxe-cp-contact-social-text">توضیح شبکه‌های اجتماعی</label></th>
										<td><textarea id="jluxe-cp-contact-social-text" name="info_pages[contact][social_text]" rows="2" class="large-text"><?php echo esc_textarea( $row['social_text'] ?? '' ); ?></textarea></td>
									</tr>
								<?php endif; ?>
							<tr>
								<th scope="row">لوگو بالای صفحه</th>
								<td><label><input type="checkbox" name="info_pages[<?php echo esc_attr( $page_key ); ?>][show_logo]" value="1" <?php checked( ! empty( $row['show_logo'] ) ); ?> /> نمایشِ لوگوی سایت بالای این صفحه</label></td>
							</tr>
							<?php if ( 'about' === $page_key ) : ?>
								<tr>
									<th scope="row"><label for="jluxe-cp-about-story">بخشِ «داستانِ ما»</label></th>
									<td>
										<?php
										wp_editor(
											$row['story_html'] ?? '',
											'jluxe-cp-about-story',
											array(
												'textarea_name' => 'info_pages[about][story_html]',
												'textarea_rows' => 8,
												'media_buttons' => false,
												'teeny'         => true,
											)
										);
										?>
										<p class="description">این HTML عیناً در صفحه‌ی «درباره ما» جایگزینِ بخشِ «داستانِ ما» می‌شه — قابلِ خزشِ کاملِ گوگل، چون سمتِ سرور رندر می‌شه.</p>
									</td>
								</tr>
								<tr>
									<th scope="row"><label for="jluxe-cp-about-why">بخشِ «چرا ما»</label></th>
									<td>
										<?php wp_editor( $row['why_html'] ?? '', 'jluxe-cp-about-why', array( 'textarea_name' => 'info_pages[about][why_html]', 'textarea_rows' => 8, 'media_buttons' => false, 'teeny' => true ) ); ?>
										<p class="description">این ویرایشگر محتوای کاملِ بخشِ «چرا ما» را کنترل می‌کند.</p>
									</td>
								</tr>
								<tr>
									<th scope="row"><label for="jluxe-cp-about-cta-text">متنِ دعوت‌به‌اقدام (CTA)</label></th>
									<td><input type="text" id="jluxe-cp-about-cta-text" name="info_pages[about][cta_text]" value="<?php echo esc_attr( $row['cta_text'] ?? '' ); ?>" class="large-text" /></td>
								</tr>
								<tr>
									<th scope="row"><label for="jluxe-cp-about-cta-btn-text">متنِ دکمه‌ی CTA</label></th>
									<td><input type="text" id="jluxe-cp-about-cta-btn-text" name="info_pages[about][cta_button_text]" value="<?php echo esc_attr( $row['cta_button_text'] ?? '' ); ?>" class="regular-text" /></td>
								</tr>
								<tr>
									<th scope="row"><label for="jluxe-cp-about-cta-btn-url">لینکِ دکمه‌ی CTA</label></th>
									<td><input type="text" id="jluxe-cp-about-cta-btn-url" name="info_pages[about][cta_button_url]" value="<?php echo esc_attr( $row['cta_button_url'] ?? '' ); ?>" class="regular-text" dir="ltr" /></td>
								</tr>
								<tr>
									<th scope="row"><label for="jluxe-cp-about-cta-btn-color">رنگِ دکمه‌ی CTA</label></th>
									<td><input type="text" id="jluxe-cp-about-cta-btn-color" name="info_pages[about][cta_button_color]" value="<?php echo esc_attr( $row['cta_button_color'] ?? '' ); ?>" class="jluxe-color-field" data-default-color="" /></td>
								</tr>
							<?php endif; ?>
						</table>
					<?php endforeach; ?>
					<?php jluxe_settings_submit_button( true, 'info_pages' ); ?>
				</form>
			</div>
		</details>
		<?php
	} );
}

/**
 * صفحه‌ی «صفحات راهنما»: عنوان، مقدمه و HTML هر پنج صفحه در همین فرم
 * ویرایش می‌شوند؛ CTA خرید/پرداخت، CTA تکمیلیِ اختیاریِ ارسال، CTA بازگشتِ
 * مرجوعی و چهار فیلد حساب نیز در دسترس‌اند.
 * فرمِ راهنماها عمداً یکپارچه است، چون jluxe_sanitize_guide_pages کل بخش را
 * ذخیره می‌کند و نبودنِ یک صفحه در POST مقدارش را به پیش‌فرض برمی‌گرداند؛
 * فرم‌های جداگانه می‌توانستند ناخواسته تنظیماتِ صفحه‌های دیگر را بازنشانی کنند.
 * آکاردئون‌ها فقط برای نظمِ بصری هستند، نه فرمِ مستقل.
 */
function jluxe_render_guide_pages_page(): void {
	$status   = jluxe_handle_guide_pages_combined_save();
	$settings = jluxe_get_fresh_settings();
	$guide    = $settings['guide_pages']['shopping_guide'] ?? array();
	$steps    = isset( $guide['steps'] ) && is_array( $guide['steps'] ) ? $guide['steps'] : array();

	jluxe_settings_page_shell( 'راهنمای خرید و صفحات راهنما', 'jluxe-guide-pages', $status, function () use ( $settings, $guide, $steps ) {
		?>
		<div class="jluxe-guide-admin-intro">
			<h2>راهنمای خرید</h2>
			<p>این بخش منبع اصلی محتوای صفحهٔ «راهنمای گام‌به‌گام خرید» است. تغییرات عنوان، مقدمه، تمام مراحل، باکس‌های نکته و دکمهٔ پایانی مستقیماً در صفحه اعمال می‌شود.</p>
			<p><strong>{site_name}</strong> در عنوان و متن‌ها با نام سایت جایگزین می‌شود.</p>
		</div>

		<?php
		$guide_page_slugs = array( 'shopping-guide', 'payment-guide', 'shipping-and-order-tracking', 'returns-and-exchanges', 'faq', 'jluxe-help-center', 'about-us', 'contact-us' );
		$editor_content_pages = function_exists( 'get_pages' ) ? get_pages( array( 'post_status' => array( 'publish', 'draft', 'private' ), 'number' => 500 ) ) : array();
		$pages_with_editor_content = array();
		$guide_page_templates = array( 'page-shopping-guide.php', 'page-payment-guide.php', 'page-shipping-and-order-tracking.php', 'page-returns-and-exchanges.php', 'page-faq.php', 'page-jluxe-help-center.php', 'page-about-us.php', 'page-contact-us.php' );
		foreach ( $editor_content_pages as $editor_page ) {
			if ( ! $editor_page instanceof WP_Post || '' === trim( wp_strip_all_tags( (string) $editor_page->post_content ) ) ) { continue; }
			$editor_template = function_exists( 'get_page_template_slug' ) ? basename( (string) get_page_template_slug( $editor_page ) ) : '';
			if ( ! in_array( (string) $editor_page->post_name, $guide_page_slugs, true ) && ! in_array( $editor_template, $guide_page_templates, true ) ) { continue; }
			$pages_with_editor_content[] = $editor_page;
		}
		?>
		<?php if ( $pages_with_editor_content ) : ?>
		<div class="notice notice-warning inline" role="status"><p><strong>توجه: محتوای اصلی این صفحه‌ها در تنظیمات «صفحات راهنما» مدیریت می‌شود.</strong> محتوای ویرایشگر برگه در این قالب‌ها به‌صورت پیش‌فرض نمایش داده نمی‌شود؛ متن‌های موجود حذف یا تغییر داده نشده‌اند. در صورت نیاز، نمایش محتوای غیرتکراری را از گزینهٔ پایین فعال کنید.</p><ul>
			<?php foreach ( $pages_with_editor_content as $editor_page ) : ?><li><a href="<?php echo esc_url( (string) get_edit_post_link( $editor_page->ID ) ); ?>"><?php echo esc_html( get_the_title( $editor_page ) ); ?></a> — محتوای ویرایشگر اصلی دارد.</li><?php endforeach; ?>
		</ul></div>
		<?php endif; ?>
		<form method="post" class="jluxe-guide-editor-form">
			<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
			<input type="hidden" name="_jluxe_guide_editor" value="1" />
			<p><label><input type="checkbox" name="guide_pages[show_editor_content]" value="1" <?php checked( ! empty( $settings['guide_pages']['show_editor_content'] ) ); ?> /> نمایش متن ویرایشگر اصلی برگه در پایین قالب (محتوای تکراری همچنان پنهان می‌ماند)</label></p>

			<details class="jluxe-hb-section-details" id="jluxe-sec-guide-intro" open>
				<summary class="jluxe-hb-section-head"><span class="dashicons dashicons-welcome-learn-more"></span><strong class="jluxe-hb-type-label">محتوای اصلی صفحه</strong><span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron"></span></summary>
				<div class="jluxe-hb-section-body">
					<table class="form-table" role="presentation">
						<tr><th><label for="jluxe-gp-eyebrow">متن بالای عنوان</label></th><td><input class="large-text" id="jluxe-gp-eyebrow" name="guide_pages[shopping_guide][eyebrow]" value="<?php echo esc_attr( $guide['eyebrow'] ?? '' ); ?>" /></td></tr>
						<tr><th><label for="jluxe-gp-title">عنوان اصلی</label></th><td><input class="large-text" id="jluxe-gp-title" name="guide_pages[shopping_guide][title]" value="<?php echo esc_attr( $guide['title'] ?? '' ); ?>" /></td></tr>
						<tr><th><label for="jluxe-gp-intro">مقدمه</label></th><td><textarea class="large-text" id="jluxe-gp-intro" name="guide_pages[shopping_guide][intro]" rows="4"><?php echo esc_textarea( $guide['intro'] ?? '' ); ?></textarea></td></tr>
					</table>
				</div>
			</details>

			<?php for ( $i = 0; $i < 5; $i++ ) : $step = $steps[ $i ] ?? array(); $n = $i + 1; ?>
			<details class="jluxe-hb-section-details" <?php echo 0 === $i ? 'open' : ''; ?>>
				<summary class="jluxe-hb-section-head"><span class="jluxe-guide-step-badge"><?php echo esc_html( $n ); ?></span><strong class="jluxe-hb-type-label">مرحله <?php echo esc_html( $n ); ?> — <?php echo esc_html( $step['title'] ?? '' ); ?></strong><span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron"></span></summary>
				<div class="jluxe-hb-section-body">
					<table class="form-table" role="presentation">
						<tr><th><label for="jluxe-gp-step-<?php echo esc_attr( $i ); ?>-title">عنوان مرحله</label></th><td><input class="large-text" id="jluxe-gp-step-<?php echo esc_attr( $i ); ?>-title" name="guide_pages[shopping_guide][steps][<?php echo esc_attr( $i ); ?>][title]" value="<?php echo esc_attr( $step['title'] ?? '' ); ?>" /></td></tr>
					</table>
					<?php
					wp_editor(
						$step['content'] ?? '',
						'jluxe_gp_step_' . $i . '_content',
						array(
							'textarea_name' => 'guide_pages[shopping_guide][steps][' . $i . '][content]',
							'textarea_rows' => 8,
							'quicktags'     => true,
							'media_buttons'=> false,
							'tinymce'      => array( 'directionality' => 'rtl', 'toolbar1' => 'formatselect,bold,italic,bullist,numlist,link,unlink,undo,redo' ),
						)
					);
					?>
					<div class="jluxe-guide-callout-editor">
						<h4>باکس نکته (اختیاری)</h4>
						<div class="jluxe-guide-inline-grid">
							<label>نوع باکس<select name="guide_pages[shopping_guide][steps][<?php echo esc_attr( $i ); ?>][callout_type]"><option value="" <?php selected( $step['callout_type'] ?? '', '' ); ?>>بدون باکس</option><option value="tip" <?php selected( $step['callout_type'] ?? '', 'tip' ); ?>>نکته</option><option value="note" <?php selected( $step['callout_type'] ?? '', 'note' ); ?>>توجه</option></select></label>
							<label>عنوان باکس<input type="text" name="guide_pages[shopping_guide][steps][<?php echo esc_attr( $i ); ?>][callout_title]" value="<?php echo esc_attr( $step['callout_title'] ?? '' ); ?>" /></label>
						</div>
						<label>متن باکس<textarea rows="3" name="guide_pages[shopping_guide][steps][<?php echo esc_attr( $i ); ?>][callout_text]"><?php echo esc_textarea( $step['callout_text'] ?? '' ); ?></textarea></label>
					</div>
				</div>
			</details>
			<?php endfor; ?>

			<details class="jluxe-hb-section-details" id="jluxe-sec-guide-cta" open>
				<summary class="jluxe-hb-section-head"><span class="dashicons dashicons-admin-links"></span><strong class="jluxe-hb-type-label">دکمهٔ پایانی</strong><span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron"></span></summary>
				<div class="jluxe-hb-section-body">
					<table class="form-table" role="presentation">
						<tr><th>نمایش دکمه</th><td><label><input type="checkbox" name="guide_pages[shopping_guide][button_enabled]" value="1" <?php checked( ! empty( $guide['button_enabled'] ) ); ?> /> نمایش دکمهٔ پایانی</label></td></tr>
						<tr><th><label>متن دکمه</label></th><td><input class="regular-text" name="guide_pages[shopping_guide][button_text]" value="<?php echo esc_attr( $guide['button_text'] ?? '' ); ?>" /></td></tr>
						<tr><th><label>لینک دکمه</label></th><td><input class="regular-text" dir="ltr" name="guide_pages[shopping_guide][button_url]" value="<?php echo esc_attr( $guide['button_url'] ?? '' ); ?>" /></td></tr>
						<tr><th><label>رنگ دکمه</label></th><td><input class="jluxe-color-field" name="guide_pages[shopping_guide][button_color]" value="<?php echo esc_attr( $guide['button_color'] ?? '' ); ?>" data-default-color="" /></td></tr>
					</table>
				</div>
			</details>

			<?php foreach ( array( 'payment_guide' => 'روش‌ها و راهنمای پرداخت سفارشات', 'shipping_tracking' => 'روش‌های ارسال و راهنمای پیگیری سفارشات', 'returns_exchanges' => 'رویهٔ شرایط مرجوعی و تعویض کالا' ) as $page_key => $page_label ) : $page_row = $settings['guide_pages'][ $page_key ] ?? array(); ?>
			<details class="jluxe-hb-section-details">
				<summary class="jluxe-hb-section-head"><span class="dashicons dashicons-media-document"></span><strong class="jluxe-hb-type-label"><?php echo esc_html( $page_label ); ?></strong><span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron"></span></summary>
				<div class="jluxe-hb-section-body">
					<table class="form-table" role="presentation"><tr><th>عنوان صفحه</th><td><input class="large-text" name="guide_pages[<?php echo esc_attr( $page_key ); ?>][title]" value="<?php echo esc_attr( $page_row['title'] ?? '' ); ?>"></td></tr><tr><th>مقدمه</th><td><textarea class="large-text" rows="3" name="guide_pages[<?php echo esc_attr( $page_key ); ?>][intro]"><?php echo esc_textarea( $page_row['intro'] ?? '' ); ?></textarea></td></tr>
					<?php if ( in_array( $page_key, array( 'payment_guide', 'shipping_tracking', 'returns_exchanges' ), true ) ) : ?>
					<?php $cta_label = 'shipping_tracking' === $page_key ? 'دکمهٔ پایانیِ اضافه (اختیاری)' : 'دکمهٔ بازگشت'; ?>
					<tr><th><label>متن <?php echo esc_html( $cta_label ); ?></label></th><td><input class="regular-text" name="guide_pages[<?php echo esc_attr( $page_key ); ?>][button_text]" value="<?php echo esc_attr( $page_row['button_text'] ?? '' ); ?>" /></td></tr>
					<tr><th><label>پیوند <?php echo esc_html( $cta_label ); ?></label></th><td><input class="regular-text" dir="ltr" name="guide_pages[<?php echo esc_attr( $page_key ); ?>][button_url]" value="<?php echo esc_attr( $page_row['button_url'] ?? '' ); ?>" /></td></tr>
					<tr><th><label>رنگ <?php echo esc_html( $cta_label ); ?></label></th><td><input class="jluxe-color-field" name="guide_pages[<?php echo esc_attr( $page_key ); ?>][button_color]" value="<?php echo esc_attr( $page_row['button_color'] ?? '' ); ?>" data-default-color="" /></td></tr>
					<?php endif; ?>
					</table>
					<?php wp_editor( $page_row['body_html'] ?? '', 'jluxe_gp_body_' . $page_key, array( 'textarea_name' => 'guide_pages[' . $page_key . '][body_html]', 'textarea_rows' => 18, 'media_buttons' => false, 'teeny' => false, 'tinymce' => array( 'directionality' => 'rtl' ) ) ); ?>
					<p class="description">توکن‌های قابل استفاده: <code>{site_name}</code> و در پرداخت <code>{card_number}</code>، <code>{sheba}</code>، <code>{holder_name}</code>، <code>{bank_name}</code>. برای مرجوعی نیز توکن‌های <code>{deny_title}</code>، <code>{deny_item_1_label}</code>، <code>{deny_item_1_text}</code>، <code>{deny_item_2_label}</code>، <code>{deny_item_2_text}</code>، <code>{tip_label}</code> و <code>{tip_text}</code> فعال هستند.</p>
				</div>
			</details>
			<?php endforeach; ?>

			<details class="jluxe-hb-section-details">
				<summary class="jluxe-hb-section-head"><span class="dashicons dashicons-location-alt"></span><strong class="jluxe-hb-type-label">پیگیری سریع سفارش</strong><span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron"></span></summary>
				<div class="jluxe-hb-section-body"><table class="form-table" role="presentation"><tr><th>عنوان فرم</th><td><input class="large-text" name="guide_pages[track_order][form_title]" value="<?php echo esc_attr( $settings['guide_pages']['track_order']['form_title'] ?? 'پیگیری سفارش' ); ?>"></td></tr><tr><th>توضیح فرم</th><td><textarea class="large-text" rows="3" name="guide_pages[track_order][form_note]"><?php echo esc_textarea( $settings['guide_pages']['track_order']['form_note'] ?? '' ); ?></textarea></td></tr><tr><th>عنوان صفحه</th><td><input class="large-text" name="guide_pages[track_order][title]" value="<?php echo esc_attr( $settings['guide_pages']['track_order']['title'] ?? '' ); ?>"></td></tr><tr><th>مقدمه</th><td><textarea class="large-text" rows="3" name="guide_pages[track_order][intro]"><?php echo esc_textarea( $settings['guide_pages']['track_order']['intro'] ?? '' ); ?></textarea></td></tr></table></div>
			</details>



			<?php jluxe_settings_submit_button( true, 'guide_pages' ); ?>
		</form>

		<details class="jluxe-hb-section-details">
			<summary class="jluxe-hb-section-head"><span class="dashicons dashicons-money-alt"></span><strong class="jluxe-hb-type-label">اطلاعات حساب کارت‌به‌کارت</strong><span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron"></span></summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<?php $pa = $settings['payment_account'] ?? array(); ?>
					<table class="form-table" role="presentation">
						<tr><th>شماره کارت</th><td><input class="regular-text" dir="ltr" name="payment_account[card_number]" value="<?php echo esc_attr( $pa['card_number'] ?? '' ); ?>" /></td></tr>
						<tr><th>شماره شبا</th><td><input class="regular-text" dir="ltr" name="payment_account[sheba]" value="<?php echo esc_attr( $pa['sheba'] ?? '' ); ?>" /></td></tr>
						<tr><th>نام صاحب حساب</th><td><input class="regular-text" name="payment_account[holder_name]" value="<?php echo esc_attr( $pa['holder_name'] ?? '' ); ?>" /></td></tr>
						<tr><th>نام بانک</th><td><input class="regular-text" name="payment_account[bank_name]" value="<?php echo esc_attr( $pa['bank_name'] ?? '' ); ?>" /></td></tr>
					</table>
					<p class="submit"><button type="submit" class="button button-primary">ذخیره اطلاعات کارت‌به‌کارت</button><button type="submit" name="jluxe_reset_section" value="payment_account" class="button jluxe-reset-section" onclick="return confirm('این بخش به حالت پیش‌فرض برگرده؟');">بازنشانی</button></p>
				</form>
			</div>
		</details>
		<?php
	} );
}

function jluxe_render_header_nav_page(): void {
	wp_safe_redirect( admin_url( 'admin.php?page=jluxe-header' ) );
	exit;
}

// =====================================================================
// سوالات متداول
// =====================================================================
function jluxe_render_faq_page(): void {
	$status   = jluxe_handle_generic_settings_save( 'jluxe-faq' );
	$settings = jluxe_get_fresh_settings();

	jluxe_settings_page_shell( 'سوالات متداول', 'jluxe-faq', $status, function () use ( $settings ) {
		$items = $settings['faq']['items'];
		?>
		<p class="description">پرسش‌های آغازین قابل‌ویرایش‌اند و همین‌جا می‌توانید پاسخ‌ها را با اطلاعات واقعی فروشگاه هماهنگ کنید؛ در پاسخ‌های نمونه شماره تماس یا شرایط حدسی درج نشده است. این فهرست در صفحه‌ی <code><?php echo esc_html( home_url( '/faq/' ) ); ?></code> نمایش داده می‌شود. برای حذف موردی، تیک «حذف این سوال» را بزنید و ذخیره کنید؛ برای افزودن، ردیف‌های خالیِ پایین صفحه را پر کنید — پس از ذخیره، ۳ ردیف خالیِ تازه ظاهر می‌شود.</p>
		<form method="post">
			<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
			<table class="form-table" role="presentation">
				<?php
				$i = 0;
				foreach ( $items as $item ) :
					?>
					<tr>
						<th scope="row">سوال <?php echo esc_html( jluxe_fa_digits( $i + 1 ) ); ?></th>
						<td>
							<input type="text" name="faq[items][<?php echo esc_attr( $i ); ?>][question]" value="<?php echo esc_attr( $item['question'] ); ?>" class="large-text" placeholder="متن سوال" />
							<br /><br />
							<textarea name="faq[items][<?php echo esc_attr( $i ); ?>][answer]" rows="3" class="large-text" placeholder="پاسخ"><?php echo esc_textarea( $item['answer'] ); ?></textarea>
							<p><label><input type="checkbox" name="faq[items][<?php echo esc_attr( $i ); ?>][remove]" value="1" /> حذف این سوال</label></p>
						</td>
					</tr>
					<?php
					$i++;
				endforeach;
				for ( $e = 0; $e < 3; $e++, $i++ ) :
					?>
					<tr>
						<th scope="row">سوال جدید</th>
						<td>
							<input type="text" name="faq[items][<?php echo esc_attr( $i ); ?>][question]" value="" class="large-text" placeholder="متن سوال" />
							<br /><br />
							<textarea name="faq[items][<?php echo esc_attr( $i ); ?>][answer]" rows="3" class="large-text" placeholder="پاسخ"></textarea>
						</td>
					</tr>
				<?php endfor; ?>
			</table>
			<?php jluxe_settings_submit_button( true, 'faq' ); ?>
		</form>
		<?php
	} );
}

/**
 * معیارهای امتیازِ دیدگاه — پورتِ فیچرِ پوسته‌ی قبلی. هر ردیف یک کلیدِ
 * انگلیسیِ یکتا (فیلدِ فرمِ دیدگاه/متایِ کامنت) + یک برچسبِ فارسیِ نمایشی.
 * دقیقاً همون الگویِ jluxe-faq (ردیف‌های موجود + تیکِ حذف + ۳ ردیفِ خالیِ
 * افزودن) — بدونِ نیاز به هیچ JSِ جدید.
 */
function jluxe_render_review_criteria_page(): void {
	$status   = jluxe_handle_generic_settings_save( 'jluxe-review-criteria' );
	$settings = jluxe_get_fresh_settings();

	jluxe_settings_page_shell( 'معیارهای امتیاز دیدگاه', 'jluxe-review-criteria', $status, function () use ( $settings ) {
		$items = $settings['review_criteria']['items'];
		?>
		<p class="description">
			معیارهایی که مشتری هنگامِ ثبتِ دیدگاه، به‌جز امتیازِ کلی، بهشون هم امتیاز می‌ده (مثلاً «کیفیت ساخت»). میانگینِ هر معیار زیرِ بخشِ دیدگاه‌های صفحه‌ی محصول نمایش داده می‌شه.
			«کلید» فقط برایِ ذخیره‌سازیِ داخلیه (انگلیسی/یکتا، اگه خالی بذاری خودکار از رویِ برچسب ساخته می‌شه)؛ «برچسب» همون متنیه که مشتری می‌بینه.
			برایِ حذف یک معیار، تیکِ «حذف این معیار» رو بزن و ذخیره کن.
		</p>
		<form method="post">
			<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
			<h2>دیدگاه تصویری خریداران</h2>
			<p class="description">امکان پیوست عکس به دیدگاه محصول را مدیریت کنید. تصاویر فقط پس از تأیید دیدگاه برای خریداران نمایش داده می‌شوند.</p>
			<table class="form-table" role="presentation">
				<tr><th scope="row">آپلود تصاویر</th><td><input type="hidden" name="review_criteria[photos_enabled]" value="0" /><label><input type="checkbox" name="review_criteria[photos_enabled]" value="1" <?php checked( ! empty( $settings['review_criteria']['photos_enabled'] ) ); ?> /> فعال‌سازی عکس در دیدگاه‌ها</label></td></tr>
				<tr><th scope="row">حداکثر تعداد عکس</th><td><input type="number" min="1" max="5" name="review_criteria[photos_max_count]" value="<?php echo esc_attr( (string) ( $settings['review_criteria']['photos_max_count'] ?? 3 ) ); ?>" /></td></tr>
				<tr><th scope="row">حداکثر حجم هر عکس (MB)</th><td><input type="number" min="1" max="5" name="review_criteria[photos_max_size_mb]" value="<?php echo esc_attr( (string) ( $settings['review_criteria']['photos_max_size_mb'] ?? 2 ) ); ?>" /></td></tr>
				<tr><th scope="row">محدودیت کاربران</th><td><input type="hidden" name="review_criteria[photos_logged_in_only]" value="0" /><label><input type="checkbox" name="review_criteria[photos_logged_in_only]" value="1" <?php checked( ! empty( $settings['review_criteria']['photos_logged_in_only'] ) ); ?> /> فقط کاربران واردشده اجازهٔ بارگذاری داشته باشند (پیشنهادی)</label></td></tr>
			</table>

			<table class="form-table" role="presentation">
				<?php
				$i = 0;
				foreach ( $items as $item ) :
					?>
					<tr>
						<th scope="row">معیار <?php echo esc_html( jluxe_fa_digits( $i + 1 ) ); ?></th>
						<td>
							<input type="text" name="review_criteria[items][<?php echo esc_attr( $i ); ?>][label]" value="<?php echo esc_attr( $item['label'] ); ?>" class="regular-text" placeholder="مثلاً: کیفیت ساخت" />
							<input type="text" dir="ltr" name="review_criteria[items][<?php echo esc_attr( $i ); ?>][key]" value="<?php echo esc_attr( $item['key'] ); ?>" class="regular-text" placeholder="quality" style="margin-inline-start:8px;" />
							<p><label><input type="checkbox" name="review_criteria[items][<?php echo esc_attr( $i ); ?>][remove]" value="1" /> حذف این معیار</label></p>
						</td>
					</tr>
					<?php
					$i++;
				endforeach;
				for ( $e = 0; $e < 3; $e++, $i++ ) :
					?>
					<tr>
						<th scope="row">معیار جدید</th>
						<td>
							<input type="text" name="review_criteria[items][<?php echo esc_attr( $i ); ?>][label]" value="" class="regular-text" placeholder="مثلاً: بسته‌بندی" />
							<input type="text" dir="ltr" name="review_criteria[items][<?php echo esc_attr( $i ); ?>][key]" value="" class="regular-text" placeholder="packaging (اختیاری)" style="margin-inline-start:8px;" />
						</td>
					</tr>
				<?php endfor; ?>
			</table>
			<?php jluxe_settings_submit_button( true, 'review_criteria' ); ?>
		</form>
		<?php
	} );
}

// =====================================================================
// سئو / عملکرد / CSS/JS سفارشی / درون‌ریزی-برون‌بری — چهار تبِ قبلاً جدا
// طبق درخواستِ کاربر («یکی‌شون کن، توی منوهای کشویی زیر هم») حالا یک تبِ
// واحدِ «تنظیمات»ان؛ هر بخش دقیقاً همون فرم/nonce/sanitize/handler قبلیِ
// خودش رو داره (بدونِ تغییر در منطقِ ذخیره‌سازی)، فقط به‌جای ۴ صفحه‌ی جدا
// حالا ۴ آکاردئونِ (<details>) زیرِهم روی یک صفحه‌ان. صفحاتِ قدیمی
// (jluxe-seo/jluxe-performance/jluxe-custom-code/jluxe-import-export) طبقِ
// همون الگویِ jluxe-header-nav (پایین‌تر در همین فایل) عمداً هنوز به‌عنوان
// submenu ثبت‌شده می‌مونن (برای سالم‌موندنِ capability resolution — نکته‌ی
// remove_submenu_page در بالای فایل) ولی رندرشون فقط یک ریدایرکت به تبِ
// جدیده.
// =====================================================================
function jluxe_render_seo_page(): void {
	wp_safe_redirect( admin_url( 'admin.php?page=jluxe-advanced#jluxe-sec-seo' ) );
	exit;
}

function jluxe_render_performance_page(): void {
	wp_safe_redirect( admin_url( 'admin.php?page=jluxe-advanced#jluxe-sec-performance' ) );
	exit;
}

function jluxe_render_custom_code_page(): void {
	wp_safe_redirect( admin_url( 'admin.php?page=jluxe-advanced#jluxe-sec-custom-code' ) );
	exit;
}

function jluxe_render_advanced_page(): void {
	$import_status      = jluxe_handle_import();
	$full_reset_status  = jluxe_handle_full_reset();
	$saved_status       = jluxe_handle_advanced_combined_save();
	$settings           = jluxe_get_fresh_settings();

	jluxe_settings_page_shell( 'سئو، عملکرد و ابزارهای فنی', 'jluxe-advanced', $saved_status, function () use ( $settings, $import_status, $full_reset_status ) {
		if ( 'imported' === $import_status ) {
			echo '<div class="notice notice-success is-dismissible"><p>✓ تنظیمات با موفقیت درون‌ریزی شد.</p></div>';
		} elseif ( 'import_error' === $import_status ) {
			echo '<div class="notice notice-error is-dismissible"><p>✕ فایل نامعتبره یا خراب — درون‌ریزی انجام نشد.</p></div>';
		}
		if ( 'reset' === $full_reset_status ) {
			echo '<div class="notice notice-success is-dismissible"><p>✓ همه‌ی تنظیمات زرین (و کلید API دستیار هوش مصنوعی) به حالت پیش‌فرض بازگشت.</p></div>';
		}

		$seo   = $settings['seo'];
		$perf  = $settings['performance'];
		$code  = $settings['custom_code'];
		global $wp_version;
		$theme = wp_get_theme();
		?>

		<details class="jluxe-hb-section-details" id="jluxe-sec-seo" open>
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-search"></span>
				<strong class="jluxe-hb-type-label">سئو و GEO (هماهنگ با Rank Math PRO)</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<?php $rm_active = function_exists( 'jluxe_seo_plugin_is_active' ) && jluxe_seo_plugin_is_active(); ?>
				<div class="notice <?php echo $rm_active ? 'notice-success' : 'notice-info'; ?> inline" style="margin:0 0 12px;">
					<p>
						<?php if ( defined( 'RANK_MATH_VERSION' ) ) : ?>
							✓ <strong>Rank Math <?php echo defined( 'RANK_MATH_PRO_VERSION' ) ? 'PRO ' : ''; ?>متصل است</strong> — پوسته تگ‌های تکراری robots/Schema را خاموش می‌کند و مشخصات فنی، برند، زمان ارسال، FAQ صفحه محصول، Q&amp;A مشتریان، اسکیمای آرشیو و اطلاعات تماس را مستقیماً به گراف Rank Math اضافه می‌کند.
						<?php elseif ( $rm_active ) : ?>
							✓ افزونه سئو فعال است و بدون تداخل با گراف آن کار می‌کند.
						<?php else : ?>
							حالت سئوی داخلی پوسته فعال است (عنوان، متا، OpenGraph، Canonical، FAQPage و Product Schema به‌صورت خودکار خروجی داده می‌شوند).
						<?php endif; ?>
					</p>
				</div>
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row">همگام‌سازی گراف Rank Math PRO</th>
							<td>
								<input type="hidden" name="seo[rankmath_sync_custom_data]" value="0" />
								<label><input type="checkbox" name="seo[rankmath_sync_custom_data]" value="1" <?php checked( $seo['rankmath_sync_custom_data'] ?? true ); ?> /> افزودن خودکار مشخصات فنی گروه‌بندی‌شده، برند، ضمانت/اصالت، FAQ و Q&amp;A به اسکیمای Rank Math</label>
							</td>
						</tr>
						<tr>
							<th scope="row">فایل راهنمای AI و جئو (<code>/llms.txt</code>)</th>
							<td>
								<input type="hidden" name="seo[llms_txt_enabled]" value="0" />
								<label><input type="checkbox" name="seo[llms_txt_enabled]" value="1" <?php checked( $seo['llms_txt_enabled'] ?? true ); ?> /> انتشار زندهٔ <code>/llms.txt</code> و <code>/llms-full.txt</code> برای خزنده‌های هوش مصنوعی (ChatGPT / Gemini / Perplexity)</label>
								<p class="description">پیش‌نمایش: <a href="<?php echo esc_url( home_url( '/llms.txt' ) ); ?>" target="_blank" rel="noopener" dir="ltr">/llms.txt</a> · <a href="<?php echo esc_url( home_url( '/llms-full.txt' ) ); ?>" target="_blank" rel="noopener" dir="ltr">/llms-full.txt</a></p>
							</td>
						</tr>
						<tr>
							<th scope="row">استانداردسازی واحد پول در اسکیما</th>
							<td>
								<input type="hidden" name="seo[schema_currency_irr]" value="0" />
								<input type="hidden" name="seo[schema_currency_irr_explicit]" value="1" />
								<label><input type="checkbox" name="seo[schema_currency_irr]" value="1" <?php checked( $seo['schema_currency_irr'] ?? false ); ?> /> تبدیل خودکار <code>IRT</code> به <code>IRR</code> (×۱۰) فقط داخل کد JSON-LD (پیشنهادی برای Rich Results گوگل)</label>
								<p class="description">قیمت نمایشی سایت برای مشتری همچنان تومان باقی می‌ماند؛ فقط کد ساختاریافته گوگل معادل استاندارد ISO-4217 ریال می‌گیرد.</p>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-default-shipping-rate">هزینهٔ ارسال پایه در اسکیما (اختیاری)</label></th>
							<td><input id="jluxe-default-shipping-rate" type="number" min="0" step="any" name="seo[default_shipping_rate]" value="<?php echo esc_attr( (string) ( $seo['default_shipping_rate'] ?? '' ) ); ?>" class="small-text" />
								<p class="description">اگر خالی بماند نرخ ساختگی چاپ نمی‌شود؛ فقط برای کالاهایی که قیمتشان به حد نصاب ارسال رایگان ووکامرس برسد، مقدار ۰ ثبت می‌شود. مبلغ به واحد پول فروشگاه است.</p>
								<div><label for="jluxe-default-handling-max-days">حداکثر آماده‌سازی (روز، ۰ تا ۳۰)</label> <input id="jluxe-default-handling-max-days" type="number" min="0" max="30" step="1" name="seo[default_handling_max_days]" value="<?php echo esc_attr( (string) ( $seo['default_handling_max_days'] ?? '' ) ); ?>" class="small-text" /></div>
								<div><label for="jluxe-default-delivery-min-days">حداقل ارسال سراسری (روز، ۱ تا ۹۰)</label> <input id="jluxe-default-delivery-min-days" type="number" min="1" max="90" step="1" name="seo[default_delivery_min_days]" value="<?php echo esc_attr( (string) ( $seo['default_delivery_min_days'] ?? '' ) ); ?>" class="small-text" /></div>
								<div><label for="jluxe-default-delivery-max-days">حداکثر ارسال سراسری (روز، ۱ تا ۹۰)</label> <input id="jluxe-default-delivery-max-days" type="number" min="1" max="90" step="1" name="seo[default_delivery_max_days]" value="<?php echo esc_attr( (string) ( $seo['default_delivery_max_days'] ?? '' ) ); ?>" class="small-text" /></div>
								<p class="description">زمان آماده‌سازی و ارسال فقط با مقادیر واقعیِ واردشده درج می‌شود؛ فیلدهای خالی زمان پیش‌فرض ساختگی ایجاد نمی‌کنند.</p></td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-store-schema-subtype">نوع فروشگاه در Entity اسکیما</label></th>
							<td>
								<?php $store_subtype_labels = array( '' => 'پیش‌فرض (فروشگاه آنلاین)', 'HomeGoodsStore' => 'فروشگاه لوازم خانه و آشپزخانه — HomeGoodsStore', 'JewelryStore' => 'فروشگاه نقره، طلا و زیورآلات — JewelryStore', 'ClothingStore' => 'فروشگاه پوشاک — ClothingStore', 'ElectronicsStore' => 'فروشگاه لوازم الکترونیکی — ElectronicsStore', 'HardwareStore' => 'فروشگاه ابزار و یراق — HardwareStore', 'Store' => 'فروشگاه عمومی — Store' ); ?>
								<select id="jluxe-store-schema-subtype" name="seo[store_schema_subtype]">
									<?php foreach ( $store_subtype_labels as $subtype_value => $subtype_label ) : ?><option value="<?php echo esc_attr( $subtype_value ); ?>" <?php selected( $seo['store_schema_subtype'] ?? '', $subtype_value ); ?>><?php echo esc_html( $subtype_label ); ?></option><?php endforeach; ?>
								</select>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-entity-same-as">پروفایل‌ها و مراجع رسمی فروشگاه</label></th>
							<td><textarea id="jluxe-entity-same-as" name="seo[entity_same_as_urls]" rows="5" class="large-text code" dir="ltr" placeholder="https://torob.com/...&#10;https://emalls.ir/..." ><?php echo esc_textarea( implode( "\n", (array) ( $seo['entity_same_as_urls'] ?? array() ) ) ); ?></textarea><p class="description">هر نشانی کامل HTTP یا HTTPS را در یک خط بنویسید؛ مانند صفحهٔ ترب، ایمالز، باسلام، اینماد یا نقشهٔ فروشگاه. حداکثر ۲۰ لینک معتبر ذخیره می‌شود.</p></td>
						</tr>
						<tr>
							<th scope="row">ساعت کاری فروشگاه در اسکیما (اختیاری)</th>
							<td>
								<?php $opening_day_labels = array( 'Saturday' => 'شنبه', 'Sunday' => 'یکشنبه', 'Monday' => 'دوشنبه', 'Tuesday' => 'سه‌شنبه', 'Wednesday' => 'چهارشنبه', 'Thursday' => 'پنجشنبه', 'Friday' => 'جمعه' ); ?>
								<div class="jluxe-opening-hours-days"><?php foreach ( $opening_day_labels as $day_key => $day_label ) : ?><label style="display:inline-block;margin-inline-end:12px"><input type="checkbox" name="seo[opening_hours_days][]" value="<?php echo esc_attr( $day_key ); ?>" <?php checked( in_array( $day_key, (array) ( $seo['opening_hours_days'] ?? array() ), true ) ); ?> /> <?php echo esc_html( $day_label ); ?></label><?php endforeach; ?></div>
								<label>از <input type="time" name="seo[opening_hours_opens]" value="<?php echo esc_attr( (string) ( $seo['opening_hours_opens'] ?? '' ) ); ?>" /></label>
								<label>تا <input type="time" name="seo[opening_hours_closes]" value="<?php echo esc_attr( (string) ( $seo['opening_hours_closes'] ?? '' ) ); ?>" /></label>
								<p class="description">فقط وقتی حداقل یک روز و هر دو ساعت معتبر ثبت شوند در اسکیما نمایش داده می‌شود؛ ساعت پیش‌فرضی ساخته نمی‌شود.</p>
							</td>
						</tr>
						<tr>
							<th scope="row">بودجهٔ خزش robots.txt</th>
							<td><input type="hidden" name="seo[robots_crawl_budget_enabled]" value="0" /><label><input type="checkbox" name="seo[robots_crawl_budget_enabled]" value="1" <?php checked( $seo['robots_crawl_budget_enabled'] ?? true ); ?> /> مسدودکردن تله‌های پارامتری فیلتر، مرتب‌سازی و عملیات سبد در robots.txt</label><p class="description">فقط پارامترهای فیلتر ووکامرس محدود می‌شوند؛ فایل‌های استاتیک، تصاویر، CSS/JS و admin-ajax مسدود نمی‌شوند.</p></td>
			</tr>
						<tr>
							<th scope="row">مجوز ربات‌های جستجو و استناد هوش مصنوعی</th>
							<td><input type="hidden" name="seo[robots_ai_search_allow]" value="0" /><label><input type="checkbox" name="seo[robots_ai_search_allow]" value="1" <?php checked( $seo['robots_ai_search_allow'] ?? true ); ?> /> افزودن Allow: / برای OAI-SearchBot، ChatGPT-User، PerplexityBot و Claude-SearchBot</label></td>
						</tr>
						<tr>
							<th scope="row">مهلت مرجوعی در اسکیما</th>
								<td><label for="jluxe-return-policy-days">تعداد روزهای مجاز مرجوعی (۰ تا ۹۰؛ صفر یعنی مرجوعی مجاز نیست)</label> <input id="jluxe-return-policy-days" type="number" min="0" max="90" step="1" name="seo[return_policy_days]" value="<?php echo esc_attr( (string) ( $seo['return_policy_days'] ?? 7 ) ); ?>" class="small-text" /></td>
							</tr>
							<tr>
								<th scope="row">متاتگ‌های ترب و ایمالز</th>
								<td><input type="hidden" name="seo[torob_emalls_meta_enabled]" value="0" /><label><input type="checkbox" name="seo[torob_emalls_meta_enabled]" value="1" <?php checked( $seo['torob_emalls_meta_enabled'] ?? true ); ?> /> انتشار متادیتای محصول در صفحهٔ محصول</label></td>
								</tr>
								<tr>
									<th scope="row">فید عمومی ایمالز و موتورهای مقایسه</th>
									<td><input type="hidden" name="seo[marketplace_feed_enabled]" value="0" /><label><input type="checkbox" name="seo[marketplace_feed_enabled]" value="1" <?php checked( $seo['marketplace_feed_enabled'] ?? true ); ?> /> فعال‌سازی فید محصولات صفحه‌بندی‌شده</label><p class="description">پیش‌نمایش: <a href="<?php echo esc_url( rest_url( 'jluxe/v1/marketplace-feed' ) ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( rest_url( 'jluxe/v1/marketplace-feed' ) ); ?></a> — نمونه: <code>?page=1&amp;per_page=50</code></p></td>
								</tr>
								<tr>
									<th scope="row">تکمیل خودکار Alt تصویر محصول</th>
							<td>
								<input type="hidden" name="seo[auto_image_alt]" value="0" />
								<label><input type="checkbox" name="seo[auto_image_alt]" value="1" <?php checked( $seo['auto_image_alt'] ?? true ); ?> /> پرکردن Alt تصاویرِ بدون متن جایگزین با نام و برند محصول (متن‌های دستی تغییر نمی‌کنند)</label>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-meta-desc">توضیحات متای پیش‌فرض (پشتیبان)</label></th>
							<td><textarea id="jluxe-meta-desc" name="seo[default_meta_description]" rows="3" class="large-text"><?php echo esc_textarea( $seo['default_meta_description'] ); ?></textarea></td>
						</tr>
						<tr>
							<th scope="row"><label for="jluxe-verification-meta-tags">تگ تأیید مالکیت سایت</label></th>
							<td>
								<textarea id="jluxe-verification-meta-tags" name="seo[verification_meta_tags]" rows="5" class="large-text code" dir="ltr" spellcheck="false"><?php echo esc_textarea( jluxe_verification_meta_tags_text( $seo['verification_meta_tags'] ?? array() ) ); ?></textarea>
								<p class="description">تگ کاملِ تأیید Search Console، Ahrefs یا سرویس‌های مشابه (هر تگ در یک خط؛ مثال: <code>&lt;meta name="google-site-verification" content="..."&gt;</code>).</p>
							</td>
						</tr>
						<tr>
							<th scope="row">تصویر اشتراک‌گذاری پیش‌فرض (og:image)</th>
							<td><?php jluxe_render_media_field( 'seo[og_image_id]', (int) $seo['og_image_id'], 'تنظیم نشده.' ); ?></td>
						</tr>
					</table>
					<?php jluxe_settings_submit_button( true, 'seo' ); ?>
				</form>
			</div>
		</details>

		<details class="jluxe-hb-section-details" id="jluxe-sec-performance">
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-performance"></span>
				<strong class="jluxe-hb-type-label">عملکرد</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<h3>وضعیت واقعی سیستم</h3>
				<table class="form-table" role="presentation">
					<tr><th scope="row">نسخه‌ی وردپرس</th><td><?php echo esc_html( $wp_version ); ?></td></tr>
					<tr><th scope="row">نسخه‌ی PHP</th><td><?php echo esc_html( phpversion() ); ?></td></tr>
					<tr><th scope="row">نسخه‌ی ووکامرس</th><td><?php echo esc_html( defined( 'WC_VERSION' ) ? WC_VERSION : 'ووکامرس فعال نیست' ); ?></td></tr>
					<tr><th scope="row">نسخه‌ی پوسته‌ی زرین</th><td><?php echo esc_html( $theme->get( 'Version' ) ?: '—' ); ?></td></tr>
					<tr><th scope="row">حالت دیباگ (WP_DEBUG)</th><td><?php echo defined( 'WP_DEBUG' ) && WP_DEBUG ? '<span style="color:#C2410C">روشن</span>' : '<span style="color:#16865A">خاموش</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></td></tr>
					<tr><th scope="row">کش آبجکت خارجی (Redis/Memcached)</th><td><?php echo wp_using_ext_object_cache() ? 'فعال' : 'غیرفعال (کش پیش‌فرض وردپرس)'; ?></td></tr>
					<tr><th scope="row">افزونه‌ی کش صفحه (LiteSpeed و مشابه)</th><td><?php echo defined( 'LSCWP_V' ) ? 'LiteSpeed Cache فعال' : 'شناسایی نشد'; ?></td></tr>
					<tr><th scope="row">حداکثر آپلود (PHP)</th><td><?php echo esc_html( size_format( wp_max_upload_size() ) ); ?></td></tr>
					<tr><th scope="row">memory_limit (PHP)</th><td><?php echo esc_html( ini_get( 'memory_limit' ) ); ?></td></tr>
					<tr><th scope="row">max_execution_time (PHP)</th><td><?php echo esc_html( ini_get( 'max_execution_time' ) ); ?> ثانیه</td></tr>
					<tr><th scope="row">WP-Cron</th><td><?php echo ( defined( 'DISABLE_WP_CRON' ) && DISABLE_WP_CRON ) ? '<span style="color:#C2410C">غیرفعال (DISABLE_WP_CRON)</span>' : 'فعال (پیش‌فرض وردپرس)'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></td></tr>
					<tr><th scope="row">نسخه‌ی تنظیمات پوسته</th><td><?php echo esc_html( (string) JLUXE_SETTINGS_VERSION ); ?></td></tr>
					<tr><th scope="row">حالت توسعه (JLUXE_DEV)</th><td><?php echo function_exists( 'jluxe_is_dev' ) && jluxe_is_dev() ? 'فعال (Vite dev server)' : 'غیرفعال (assets/compiled)'; ?></td></tr>
					<tr><th scope="row">آخرین به‌روزرسانی تنظیمات</th><td><?php echo esc_html( get_option( 'jluxe_theme_settings_updated_at', '—' ) ); ?></td></tr>
				</table>
				<p class="description">این بخش فقط تشخیصیه — چیزی رو خودکار تغییر نمی‌ده (مثلاً تنظیمات LiteSpeed/کش دست‌نخورده می‌مونه).</p>

				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<input type="hidden" name="performance[_submitted]" value="1" />
					<h3>تنظیمات</h3>
					<table class="form-table" role="presentation">
						<tr><th scope="row">نرمی جابه‌جایی صفحات</th><td><label><input type="checkbox" name="performance[page_transitions]" value="1" <?php checked( $perf['page_transitions'] ?? true ); ?> /> انتقال محوشوندهٔ کوتاه و نشانگر گرافیکی فوری هنگام لمس لینک، در موبایل و دسکتاپ</label><p class="description">بدون تغییر HTML و مسیریابی وردپرس؛ کاهش حرکت مرورگر رعایت می‌شود. سبد، پرداخت و حساب مستثنا هستند.</p></td></tr>
                        <tr><th scope="row">پیش‌دریافت محدود صفحات</th><td><label><input type="checkbox" name="performance[page_prefetch]" value="1" <?php checked( $perf['page_prefetch'] ?? true ); ?> /> پیش‌دریافت تأخیریِ مقصدهای بعدی برای مهمان</label><p class="description">پس از بارگذاری کامل صفحه و در زمان بیکاری، حداکثر دو لینک محصول یا مطلب آماده می‌شوند؛ خانه و لینک‌های دارای قصد لمس/فوکوس نیز با محدودیت انجام می‌شوند. سبد، تسویه‌حساب، حساب، فرم‌های نشانی/استان/شهر، لینک‌های عملیاتی، اتصال ضعیف و حالت صرفه‌جویی داده مستثنا هستند.</p></td></tr>
                        <tr>
							<th scope="row">غیرفعال‌سازی اسکریپت ایموجی وردپرس</th>
							<td><label><input type="checkbox" name="performance[disable_emojis]" value="1" <?php checked( $perf['disable_emojis'] ); ?> /> کاهش یک درخواست JS/CSS اضافه در هر صفحه</label></td>
						</tr>
						<tr>
							<th scope="row">Lazy-load تصاویر</th>
							<td><label><input type="checkbox" name="performance[lazy_load_images]" value="1" <?php checked( $perf['lazy_load_images'] ); ?> /> (رفتار پیش‌فرض خودِ وردپرس؛ فقط این‌جا قابل خاموش‌کردنه)</label></td>
						</tr>
						<tr>
							<th scope="row">به‌تعویق‌انداختنِ اسکریپت‌های افزونه‌های دیگر</th>
							<td>
								<label><input type="checkbox" name="performance[defer_third_party_scripts]" value="1" <?php checked( $perf['defer_third_party_scripts'] ?? false ); ?> /> اسکریپت‌های افزونه‌های دیگه (مثلِ Code Snippets) رو defer کن</label>
								<p class="description">
									پوسته اسکریپت‌های شناخته‌شدهٔ خودش و وابستگی‌های هسته/ووکامرس را با حفظ ترتیب defer می‌کند؛ افزونهٔ بهینه‌سازی ممکن است تگ‌ها را دوباره ترکیب یا بازنویسی کند، پس بعد از تغییر، کش را پاک و خروجی نهایی را دوباره بررسی کنید. این گزینه فقط اسکریپت‌های افزونه‌های دیگر را هدف می‌گیرد.
									<strong>قبل از فعال‌کردن روی سایتِ اصلی، حتماً اول امتحانش کن</strong> — اگر یک اسکریپت به اجرای هم‌زمان وابسته باشد، ممکن است همان قابلیت از کار بیفتد؛ در آن صورت این گزینه را خاموش کنید. فایل CSS ترکیب‌شدهٔ LiteSpeed از این گزینه پیروی نمی‌کند؛ برای بارگذاری غیرمسدودکنندهٔ CSS، Critical CSS را در تنظیمات LiteSpeed کامل و روی صفحات واقعی آزمایش کنید.
								</p>
							</td>
						</tr>
						<tr>
							<th scope="row">اپلیکیشنِ وب (PWA)</th>
							<td>
								<label><input type="checkbox" name="performance[pwa_enabled]" value="1" <?php checked( $perf['pwa_enabled'] ?? true ); ?> /> قابلِ نصب روی گوشی + صفحهٔ «اتصال برقرار نیست» هنگامِ قطعیِ اینترنت</label><br>
								<label><input type="checkbox" name="performance[pwa_install_prompt]" value="1" <?php checked( $perf['pwa_install_prompt'] ?? true ); ?> /> نوارِ کوچکِ «افزودن به صفحهٔ اصلی» در موبایل (بیرون از سبد، تسویه، حساب و صفحهٔ محصول)</label>
								<p class="description">
									هیچ صفحه‌ای (HTML) کش نمی‌شود — قیمت، موجودی، سبد و ورود همیشه زنده از سرور می‌آیند. فقط فایل‌های هش‌دارِ خودِ پوسته (JS/CSS/فونت) و یک صفحهٔ آفلاینِ کوچک ذخیره می‌شوند. سبد، تسویه، حساب کاربری، پیگیری سفارش، wp-admin، REST و بازگشتِ درگاه اصلاً از service worker عبور نمی‌کنند.
									با خاموش‌کردن، service workerِ نصب‌شده روی گوشیِ کاربران در بازدیدِ بعدی خودش را پاک می‌کند.
								</p>
							</td>
						</tr>
					</table>
					<?php jluxe_settings_submit_button( true, 'performance' ); ?>
				</form>
			</div>
		</details>

		<details class="jluxe-hb-section-details" id="jluxe-sec-custom-code">
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-editor-code"></span>
				<strong class="jluxe-hb-type-label">CSS و JavaScript سفارشی</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<form method="post">
					<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>
					<p class="description">این کد مستقیم روی هر صفحه‌ی سایت لود می‌شه — ویرایش آن علاوه بر مدیریت تنظیمات، به مجوز <code>unfiltered_html</code> نیاز دارد.</p>
					<h3>CSS سفارشی</h3>
					<textarea name="custom_code[css]" <?php echo current_user_can( 'unfiltered_html' ) ? '' : 'readonly'; ?> rows="10" class="large-text code" dir="ltr"><?php echo esc_textarea( $code['css'] ); ?></textarea>
					<h3>JavaScript سفارشی</h3>
					<textarea name="custom_code[js]" <?php echo current_user_can( 'unfiltered_html' ) ? '' : 'readonly'; ?> rows="10" class="large-text code" dir="ltr"><?php echo esc_textarea( $code['js'] ); ?></textarea>
					<?php jluxe_settings_submit_button( true, 'custom_code' ); ?>
				</form>
			</div>
		</details>

		<details class="jluxe-hb-section-details" id="jluxe-sec-import-export">
			<summary class="jluxe-hb-section-head">
				<span class="dashicons dashicons-database-export"></span>
				<strong class="jluxe-hb-type-label">درون‌ریزی، برون‌بری و بازنشانی</strong>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>
			<div class="jluxe-hb-section-body">
				<h3>برون‌بری (Export)</h3>
				<p class="description">فقط تنظیمات ظاهری/پیکربندی زرین صادر می‌شه — هیچ کاربر، سفارش، محصول یا کلید API صادر نمی‌شه.</p>
				<form method="post">
					<?php wp_nonce_field( 'jluxe_export_settings', 'jluxe_export_nonce' ); ?>
					<button type="submit" name="jluxe_export" value="1" class="button button-primary">دانلود فایل تنظیمات (JSON)</button>
				</form>

				<hr />

				<h3>درون‌ریزی (Import)</h3>
				<p class="description">فقط فایل JSON خروجی همین پنل رو آپلود کن. هر مقدار وارد شده دقیقاً از همون قوانین اعتبارسنجی فرم‌های معمولی رد می‌شه.</p>
				<form method="post" enctype="multipart/form-data">
					<?php wp_nonce_field( 'jluxe_import_settings', 'jluxe_import_nonce' ); ?>
					<input type="file" name="jluxe_import_file" accept="application/json" required />
					<button type="submit" name="jluxe_import" value="1" class="button" onclick="return confirm('همه‌ی تنظیمات فعلی با محتوای این فایل جایگزین می‌شن. ادامه بدم؟');">درون‌ریزی</button>
				</form>

				<hr />

				<h3>بازنشانی کامل</h3>
				<p class="description">همه‌ی تنظیمات زرین (رنگ‌ها، هدر، فوتر، صفحه اصلی، دستیار هوش مصنوعی و کلید API آن) به حالت پیش‌فرض کارخانه برمی‌گردن. <strong>هیچ محصول، سفارش، کاربر، صفحه یا رسانه‌ای حذف نمی‌شه.</strong></p>
				<form method="post">
					<?php wp_nonce_field( 'jluxe_reset_all_settings', 'jluxe_reset_nonce' ); ?>
					<button type="submit" name="jluxe_reset_all" value="1" class="button jluxe-reset-all" onclick="return confirm('همه‌ی تنظیمات زرین به حالت پیش‌فرض برگردن؟ این کار غیرقابل بازگشته.');">بازنشانی همه‌ی تنظیمات زرین</button>
				</form>
			</div>
		</details>
		<?php
	} );
}


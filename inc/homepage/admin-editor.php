<?php
defined( 'ABSPATH' ) || exit;

/** Homepage administration UI and form helpers. */



function jluxe_render_homepage_page(): void {
	$status   = jluxe_handle_homepage_layout_backup_action();
	if ( null === $status ) {
		$status = jluxe_handle_generic_settings_save( 'jluxe-homepage' );
	}
	$settings = jluxe_get_fresh_settings();
	$types    = jluxe_homepage_section_types();

	jluxe_settings_page_shell( 'صفحه اصلی', 'jluxe-homepage', $status, function () use ( $settings, $types ) {
		?>
		<p class="description">چیدمان صفحهٔ اصلی از همین‌جا کنترل می‌شود؛ هر سکشن را باز کنید تا تنظیماتش را ببینید. ترتیب کارت‌ها، ترتیب نمایش در سایت است.</p>

		<?php
		$jvb_draft_meta = function_exists( 'jluxe_visual_builder_get_draft_metadata' ) ? jluxe_visual_builder_get_draft_metadata() : array();
		if ( ! empty( $jvb_draft_meta['homepage']['sections'] ) ) :
			?>
			<div class="notice notice-warning inline" style="padding:10px 14px;margin:10px 0;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
				<span>
					<strong>پیش‌نویس صفحه‌ساز بصری فعال است</strong>
					<?php if ( ! empty( $jvb_draft_meta['updated_at'] ) ) : ?>
						— آخرین تغییر پیش‌نویس: <code><?php echo esc_html( (string) $jvb_draft_meta['updated_at'] ); ?></code>
					<?php endif; ?>
				</span>
				<a class="button" href="<?php echo esc_url( admin_url( 'admin.php?page=' . JLUXE_VISUAL_BUILDER_PAGE ) ); ?>">بازکردن صفحه‌ساز بصری</a>
			</div>
		<?php endif; ?>

		<?php jluxe_render_homepage_layout_backup_controls(); ?>

		<form method="post" id="jluxe-homepage-form">
			<?php wp_nonce_field( 'jluxe_save_settings', 'jluxe_settings_nonce' ); ?>

			<div class="jluxe-hb-mobile-category-hint-setting">
				<strong>راهنمای حرکت ردیف دسته‌بندی در موبایل</strong>
				<?php jluxe_hb_field_checkbox(
					'homepage',
					'mobile_category_swipe_hint_enabled',
					'نمایش یک‌بارهٔ حرکت کوتاه برای نشان‌دادن امکان کشیدن ردیف',
					! array_key_exists( 'mobile_category_swipe_hint_enabled', $settings['homepage'] ) || ! empty( $settings['homepage']['mobile_category_swipe_hint_enabled'] ),
					true
				); ?>
				<p class="description">این راهنما فقط برای دسته‌بندی‌هایی اجرا می‌شود که چیدمان موبایلشان «نوار افقی» است؛ حرکت با اولین لمس متوقف می‌شود و به تنظیم حرکتِ کاهش‌یافتهٔ دستگاه احترام می‌گذارد.</p>
			</div>

			<input type="hidden" name="homepage[sections_present]" value="1" />
			<div class="jluxe-hb-toolbar">
				<div class="jluxe-hb-toolbar-copy">
					<strong>سکشن‌های صفحهٔ اصلی</strong>
					<span>با فلش‌ها یا کشیدن دستگیره، ترتیب نمایش را عوض کنید.</span>
				</div>
				<div class="jluxe-hb-toolbar-actions">
					<span class="jluxe-hb-count" data-hb-section-count aria-live="polite"></span>
					<button type="button" class="button jluxe-hb-expand-all">بازکردن همه</button>
					<button type="button" class="button jluxe-hb-collapse-all">بستن همه</button>
				</div>
			</div>
			<div id="jluxe-hb-sections">
				<?php foreach ( $settings['homepage']['sections'] as $i => $section ) : ?>
					<?php jluxe_render_homepage_section_editor( $i, $section, $types ); ?>
				<?php endforeach; ?>
			</div>

			<p>
				<select id="jluxe-hb-add-type">
					<?php foreach ( $types as $type => $label ) : ?>
						<option value="<?php echo esc_attr( $type ); ?>"><?php echo esc_html( $label ); ?></option>
					<?php endforeach; ?>
				</select>
				<button type="button" class="button" id="jluxe-hb-add">+ افزودن بخش</button>
			</p>

			<?php jluxe_settings_submit_button( true, 'homepage' ); ?>
		</form>

		<div id="jluxe-hb-templates" style="display:none">
			<?php
			/*
			 * <template> (نه <script type="text/template">) عمداً — بخش‌های
			 * «هیرو»/«دسته‌بندی‌ها» خودشون یک <script type="text/template"
			 * class="jluxe-repeater-template"> تودرتو (برای ریپیترِ داخلی‌شون:
			 * اسلایدها/آیتم‌های دسته) دارن؛ مرورگر <script> رو تودرتو پارس
			 * نمی‌کنه (محتوای raw-text تا اولین </script> واقعی، صرف‌نظر از
			 * تودرتو بودن) — پس اون </script> داخلی زودتر از موعد کل
			 * <script data-hb-template="hero"> بیرونی رو می‌بست و بقیه‌ی
			 * تمپلیت‌ها (همه‌ی انواعِ بعد از hero) رو هم به‌هم می‌ریخت (باگِ
			 * واقعیِ گزارش‌شده: هیچ نوع سکشنی اضافه نمی‌شد). <template> این
			 * مشکل رو نداره چون محتواش یک DocumentFragmentِ خنثی/جدا از DOM
			 * اصلیه، نه raw-text.
			 */
			?>
			<?php foreach ( $types as $type => $label ) : ?>
				<template data-hb-template="<?php echo esc_attr( $type ); ?>">
					<?php jluxe_render_homepage_section_editor( '__INDEX__', array( 'id' => '', 'type' => $type, 'enabled' => true ), $types, true ); ?>
				</template>
			<?php endforeach; ?>
		</div>
		<?php
	} );
}
function jluxe_render_homepage_section_editor( $i, array $section, array $types, bool $is_template = false ): void {
	$type    = $section['type'] ?? 'text';
	$name    = "homepage[sections][{$i}]";
	$label   = $types[ $type ] ?? ( 'cta' === $type ? 'دعوت به اقدام' : $type );
	?>
	<div class="jluxe-hb-section" data-type="<?php echo esc_attr( $type ); ?>" data-hb-enabled="<?php echo ! empty( $section['enabled'] ) ? 'true' : 'false'; ?>">
		<input type="hidden" class="jluxe-hb-type-input" name="<?php echo esc_attr( $name ); ?>[type]" value="<?php echo esc_attr( $type ); ?>" />
		<input type="hidden" name="<?php echo esc_attr( $name ); ?>[id]" value="<?php echo esc_attr( $section['id'] ?? '' ); ?>" />

		<?php /* بخش‌های موجود بسته شروع می‌شن (جلوگیری از طول زیاد صفحه)؛ بخشِ تازه‌افزوده (کلون‌شده از قالب) باز شروع می‌شه تا بلافاصله قابل تنظیم باشه. */ ?>
		<details class="jluxe-hb-section-details" <?php echo $is_template ? 'open' : ''; ?>>
			<summary class="jluxe-hb-section-head">
				<span class="jluxe-hb-index" data-hb-index aria-hidden="true"></span>
				<span class="jluxe-hb-handle dashicons dashicons-menu" title="جابه‌جایی"></span>
				<span class="jluxe-hb-heading-copy">
					<strong class="jluxe-hb-type-label"><?php echo esc_html( $label ); ?></strong>
					<span class="jluxe-hb-title-preview" data-hb-title-preview></span>
				</span>
				<span class="jluxe-hb-state" data-hb-state aria-live="polite"></span>
				<label class="jluxe-hb-enabled">
					<input type="checkbox" name="<?php echo esc_attr( $name ); ?>[enabled]" value="1" <?php checked( ! empty( $section['enabled'] ) ); ?> /> فعال
				</label>
				<div class="jluxe-hb-actions">
					<button type="button" class="button-link jluxe-hb-move-up" aria-label="انتقال بخش به بالا" title="انتقال به بالا">↑</button>
					<button type="button" class="button-link jluxe-hb-move-down" aria-label="انتقال بخش به پایین" title="انتقال به پایین">↓</button>
					<button type="button" class="button-link jluxe-hb-duplicate" aria-label="تکثیر این سکشن" title="تکثیر">⧉</button>
					<button type="button" class="button-link jluxe-hb-remove" aria-label="حذف این سکشن" title="حذف">✕</button>
				</div>
				<span class="dashicons dashicons-arrow-down-alt2 jluxe-hb-chevron" aria-hidden="true"></span>
			</summary>

		<div class="jluxe-hb-section-body">
			<div class="jvb-inspector-group" data-jb-inspector-group="content">
			<?php
			switch ( $type ) {
				case 'container':
					printf( '<input type="hidden" name="%s[children_json]" value="%s" />', esc_attr( $name ), esc_attr( wp_json_encode( $section['children'] ?? array() ) ) );
					$layout = jluxe_builder_container_options( $section );
					jluxe_hb_field_number( $name, 'columns', 'ستون‌های دسکتاپ', $layout['columns'], 1, 6 );
					jluxe_hb_field_text( $name, 'column_ratios', 'نسبت ستون‌ها به ترتیب راست به چپ (با ویرگول انگلیسی؛ مثال 66.7,33.3)', $layout['column_ratios'] );
					jluxe_hb_field_select( $name, 'vertical_align', 'تراز عمودی', $layout['vertical_align'], array( 'start' => 'بالا', 'center' => 'وسط', 'end' => 'پایین', 'stretch' => 'کشیده' ) );
					jluxe_hb_field_select( $name, 'stack_on', 'زیر هم شدن ستون‌ها', $layout['stack_on'], array( 'mobile' => 'موبایل', 'tablet' => 'تبلت و موبایل', 'never' => 'هرگز' ) );
					jluxe_hb_field_number( $name, 'mobile_columns', 'ستون‌های موبایل', $layout['mobile_columns'], 1, 2 );
					jluxe_hb_field_number( $name, 'gap', 'فاصلهٔ بین المان‌ها (px)', $layout['gap'], 0, 100 );
					jluxe_hb_field_number( $name, 'max_width', 'حداکثر عرض کانتینر (px)', $layout['max_width'], 280, 1920 );
					jluxe_hb_field_number( $name, 'min_height', 'حداقل ارتفاع (px)', $section['min_height'] ?? 0, 0, 1600 );
					jluxe_hb_field_select( $name, 'horizontal_align', 'تراز افقی محتوا', $section['horizontal_align'] ?? 'stretch', array( 'start' => 'راست', 'center' => 'وسط', 'end' => 'چپ', 'stretch' => 'کشیده' ) );
					echo '<div class="jvb-ratio-presets" role="group" aria-label="نسبت ستون‌های آماده">';
					foreach ( array( '50,50' => '۵۰ / ۵۰', '66.7,33.3' => '۶۶ / ۳۳', '33.3,66.7' => '۳۳ / ۶۶', '25,50,25' => '۲۵ / ۵۰ / ۲۵', '33.3,33.3,33.3' => 'سه ستون مساوی' ) as $ratio => $caption ) { printf( '<button type="button" class="button" data-jb-ratio="%s">%s</button>', esc_attr( $ratio ), esc_html( $caption ) ); }
					echo '</div>';
					jluxe_hb_field_checkbox( $name, 'reverse_mobile', 'ترتیب معکوس در موبایل (با یک ستون)', $layout['reverse_mobile'] );
					break;
				case 'hero':
					$hero_opt = jluxe_hero_options( $section );
					?>
					<fieldset class="jluxe-hero-admin">
						<legend><strong>حرکت</strong></legend>
						<?php
						jluxe_hb_field_select( $name, 'effect', 'نحوهٔ اسلاید', $hero_opt['effect'], jluxe_hero_effects() );
						jluxe_hb_field_number( $name, 'speed_ms', 'سرعتِ جابه‌جایی (میلی‌ثانیه؛ ۱۵۰ تا ۲۰۰۰)', $hero_opt['speed_ms'], 150, 2000 );
						jluxe_hb_field_checkbox( $name, 'autoplay', 'چرخشِ خودکار', $hero_opt['autoplay'] );
						jluxe_hb_field_number( $name, 'duration_sec', 'مدت نمایش هر اسلاید (ثانیه)', (int) ( $hero_opt['duration_ms'] / 1000 ), 2, 15 );
						jluxe_hb_field_checkbox( $name, 'loop', 'حلقهٔ بی‌پایان (بعد از آخری، اولی — بدونِ برگشتِ طولانی)', $hero_opt['loop'] );
						jluxe_hb_field_checkbox( $name, 'zoom_enabled', 'افکتِ بزرگ‌نماییِ آرامِ تصویر در طولِ نمایش (Ken Burns)', $hero_opt['zoom'] );
						?>
					</fieldset>
					<fieldset class="jluxe-hero-admin">
						<legend><strong>ابعاد و ظاهر</strong></legend>
						<?php
						jluxe_hb_field_select(
							$name,
							'width_mode',
							'عرض بنر',
							$hero_opt['width_mode'],
							array(
								'container' => 'به‌اندازهٔ کانتینر (هم‌عرض با بقیهٔ بخش‌های صفحهٔ اصلی)',
								'full'      => 'تمام صفحه (لبه‌به‌لبه)',
							)
						);
						jluxe_hb_field_number( $name, 'desktop_height', 'ارتفاع در دسکتاپ (px) — نمونهٔ شما: ۳۶۰', $hero_opt['desktop_height'], 200, 720 );
						jluxe_hb_field_number( $name, 'mobile_height', 'ارتفاع در موبایل (px) — نمونهٔ شما: ۳۲۰', $hero_opt['mobile_height'], 160, 640 );
						jluxe_hb_field_select(
							$name,
							'radius',
							'گردیِ گوشه‌ها',
							$hero_opt['radius'],
							array(
								'auto'  => 'خودکار (کانتینر: ۳۲/۲۴px — تمام صفحه: بدونِ گردی)',
								'large' => 'زیاد — ۳۲px دسکتاپ / ۲۴px موبایل (مثلِ نمونه)',
								'small' => 'کم — ۱۶px / ۱۲px',
								'none'  => 'بدونِ گردی',
							)
						);
						jluxe_hb_field_select(
							$name,
							'top_spacing',
							'فاصله از بالا (زیرِ هدر)',
							$hero_opt['top_spacing'],
							array(
								'reference' => 'مثلِ نمونه — ۶۴px دسکتاپ / ۱۶px موبایل',
								'compact'   => 'کم — ۲۴px / ۱۲px',
								'none'      => 'بدونِ فاصله',
							)
						);
						jluxe_hb_field_checkbox( $name, 'border', 'حاشیهٔ نازکِ دورِ بنر', $hero_opt['border'] );
						jluxe_hb_field_checkbox( $name, 'show_arrows', 'فلش‌های قبلی/بعدی (در موبایل همیشه با کشیدنِ انگشت)', $hero_opt['show_arrows'] );
						jluxe_hb_field_select(
							$name,
							'indicators',
							'نشانگرِ اسلایدها',
							$hero_opt['indicators'],
							array(
								'bars' => 'نوارِ پیشرفت',
								'dots' => 'نقطه',
								'none' => 'هیچ',
							)
						);
						?>
					</fieldset>
					<p class="description">
						برای هر اسلاید عکسِ دسکتاپ و موبایل جدا انتخاب کنید. وقتی عکس موبایل ثبت شده، در عرضِ موبایل فقط همان منبع و نسخه‌های کوچک‌ترِ خودش دانلود می‌شود؛ فایل دسکتاپ درخواست نمی‌شود. اگر خالی باشد، srcset نسخهٔ کم‌عرض‌ترِ عکس دسکتاپ را انتخاب می‌کند.
						<br /><br />
						<strong>ابعادِ پیشنهادیِ فایل‌ها:</strong> دسکتاپ <strong>۱۹۲۰ × ۷۰۰</strong> پیکسل؛ موبایل <strong>۹۰۰ × ۱۲۰۰</strong> پیکسل (نسبتِ ۳:۴). این‌ها اندازهٔ فایلِ منبع‌اند؛ ارتفاعِ نمایشی همچنان از فیلدهای دسکتاپ/موبایل بالا کنترل می‌شود. همهٔ اسلایدها را با نسبتِ یکسان بسازید تا هنگامِ جابه‌جایی ارتفاع نپرد.
					</p>
					<div class="jluxe-repeater" data-max="10">
						<div class="jluxe-repeater-list" data-group="items">
							<?php
							foreach ( $section['items'] ?? array() as $hi => $hero_item ) {
								jluxe_render_hero_item_fields( $name, $hi, $hero_item );
							}
							?>
						</div>
						<script type="text/template" class="jluxe-repeater-template"><?php jluxe_render_hero_item_fields( $name, 0, array() ); ?></script>
						<button type="button" class="button jluxe-repeater-add">+ افزودن اسلاید</button>
					</div>
					<?php
					break;

				case 'stories':
					echo '<p class="description">هر اسلات یک استوری با بندانگشتی + یک فایل کامل (عکس یا ویدیو) داره. اسلات‌های خالی نمایش داده نمی‌شن — چیزی جعلی/پیش‌فرض نیست.</p>';
					$items = $section['items'] ?? array();
					for ( $s = 0; $s < 8; $s++ ) :
						$item = $items[ $s ] ?? array();
						?>
						<div class="jluxe-hb-banner-item">
							<strong>استوری <?php echo esc_html( jluxe_fa_digits( $s + 1 ) ); ?></strong>
							<?php jluxe_render_media_field( "{$name}[items][{$s}][thumb_id]", (int) ( $item['thumb_id'] ?? 0 ), 'بندانگشتی انتخاب نشده' ); ?>
							<?php jluxe_hb_field_text( "{$name}[items][{$s}]", 'title', 'عنوان', $item['title'] ?? '' ); ?>
							<?php jluxe_hb_field_text( "{$name}[items][{$s}]", 'link', 'لینک دکمهٔ استوری (اختیاری)', $item['link'] ?? '' ); ?>
							<?php jluxe_hb_field_text( "{$name}[items][{$s}]", 'button_text', 'متن دکمه (خالی = مشاهده محصول)', $item['button_text'] ?? '' ); ?>
							<?php jluxe_hb_field_select( "{$name}[items][{$s}]", 'media_type', 'نوع محتوا', $item['media_type'] ?? 'image', array( 'image' => 'عکس', 'video' => 'ویدیو' ) ); ?>
							<?php jluxe_render_media_field( "{$name}[items][{$s}][media_id]", (int) ( $item['media_id'] ?? 0 ), 'فایل کامل (عکس/ویدیو) انتخاب نشده' ); ?>
						</div>
						<?php
					endfor;
					break;

				case 'product_grid':
					jluxe_hb_field_text( $name, 'title', 'عنوان', $section['title'] ?? '' );
					jluxe_hb_field_text( $name, 'subtitle', 'زیرعنوان', $section['subtitle'] ?? '' );
					jluxe_hb_field_select(
						$name,
						'query',
						'منبع محصولات',
						$section['query'] ?? 'newest',
						array(
							'newest'     => 'جدیدترین',
							'sale'       => 'تخفیف‌دار',
							'bestseller' => 'پرفروش‌ترین',
							'featured'   => 'ویژه',
						)
					);
					?>
					<p class="description">منبعِ «ویژه» از ستارهٔ خودِ ووکامرس استفاده می‌کند؛ در صفحهٔ اصلی فقط محصولاتِ منتشرشده و موجود نمایش داده می‌شوند و محصولِ ناموجود از ردیف حذف می‌شود.</p>
					<?php
					jluxe_hb_field_select( $name, 'layout', 'چیدمان', $section['layout'] ?? 'grid', array( 'grid' => 'شبکه‌ای (ثابت)', 'carousel' => 'کاروسل (اسکرول افقی)' ) );
					jluxe_hb_field_select( $name, 'category', 'فیلتر دسته (اختیاری)', $section['category'] ?? '', array( '' => 'همه دسته‌ها' ) + jluxe_hb_category_options() );
					jluxe_hb_field_select( $name, 'style', 'استایل', $section['style'] ?? 'plain', array( 'plain' => 'ساده', 'highlight' => 'برجسته (پس‌زمینه‌ی رنگ اصلی، مثل «فروش ویژه»)' ) );
					?>
					<p class="description">حالت «برجسته» به‌طور پیش‌فرض از رنگ اصلی سایت استفاده می‌کند؛ از تب «استایل» می‌توانید رنگ یا گرادیان دلخواه را جایگزین کنید.</p>
					<?php
					jluxe_hb_field_select( $name, 'hide_out_of_stock', 'وضعیت موجودی در صفحهٔ اصلی', '1', array( '1' => 'فقط کالاهای موجود (الزامی در صفحهٔ اصلی)' ) );
					jluxe_hb_field_number( $name, 'count', 'تعداد محصول', $section['count'] ?? 8, 2, 16 );
					jluxe_hb_field_number( $name, 'columns_desktop', 'ستون دسکتاپ', $section['columns_desktop'] ?? 4, 2, 6 );
					jluxe_hb_field_number( $name, 'columns_tablet', 'ستون تبلت', $section['columns_tablet'] ?? 3, 2, 4 );
					jluxe_hb_field_number( $name, 'columns_mobile', 'ستون موبایل', $section['columns_mobile'] ?? 2, 1, 3 );
					break;

				case 'tabbed_products':
					jluxe_hb_field_text( $name, 'title', 'عنوان بخش', $section['title'] ?? 'ویترین دسته‌بندی‌ها' );
					jluxe_hb_field_text( $name, 'subtitle', 'زیرعنوان (اختیاری)', $section['subtitle'] ?? '' );
					jluxe_hb_field_select( $name, 'layout', 'چیدمان نمایش محصولات', $section['layout'] ?? 'carousel', array( 'carousel' => 'کاروسل افقی (پیشنهادی)', 'grid' => 'شبکه‌ای چندستونه' ) );
					jluxe_hb_field_number( $name, 'count', 'تعداد محصول هر زبانه', $section['count'] ?? 8, 4, 16 );
					jluxe_hb_field_number( $name, 'columns_desktop', 'ستون دسکتاپ (در حالت شبکه)', $section['columns_desktop'] ?? 4, 2, 6 );
					jluxe_hb_field_number( $name, 'columns_tablet', 'ستون تبلت (در حالت شبکه)', $section['columns_tablet'] ?? 3, 2, 4 );
					jluxe_hb_field_number( $name, 'columns_mobile', 'ستون موبایل (در حالت شبکه)', $section['columns_mobile'] ?? 2, 1, 3 );
					jluxe_hb_field_select( $name, 'hide_out_of_stock', 'وضعیت موجودی در صفحهٔ اصلی', '1', array( '1' => 'فقط کالاهای موجود (الزامی در صفحهٔ اصلی)' ) );
					?>
					<p class="description">۲ تا ۶ زبانهٔ دسته‌بندی بسازید؛ مشتری بدون ترک صفحهٔ اصلی بین دسته‌ها جابه‌جا می‌شود و دکمهٔ «مشاهده همه» خودکار با زبانهٔ فعال هماهنگ می‌شود.</p>
					<div class="jluxe-repeater" data-min="2" data-max="6">
						<div class="jluxe-repeater-list" data-group="tabs">
							<?php
							$tp_cat_options = array( 0 => 'کل فروشگاه' ) + array_diff_key( jluxe_hb_category_options(), array( 0 => true ) );
							$tp_tabs        = (array) ( $section['tabs'] ?? array() );
							if ( count( $tp_tabs ) < 2 ) {
								$tp_tabs = array_merge(
									$tp_tabs,
									array_slice(
										array(
											array( 'label' => 'جدیدترین‌ها', 'category' => 0, 'query' => 'newest', 'view_all_link' => '' ),
											array( 'label' => 'پرفروش‌ترین‌ها', 'category' => 0, 'query' => 'bestseller', 'view_all_link' => '' ),
										),
										count( $tp_tabs )
									)
								);
							}
							foreach ( $tp_tabs as $ti => $tp_tab ) {
								jluxe_render_tabbed_products_tab_fields( $name, (int) $ti, (array) $tp_tab, $tp_cat_options );
							}
							?>
						</div>
						<script type="text/template" class="jluxe-repeater-template"><?php jluxe_render_tabbed_products_tab_fields( $name, 0, array(), $tp_cat_options ); ?></script>
						<button type="button" class="button jluxe-repeater-add">+ افزودن زبانه</button>
					</div>
					<?php
					break;

				case 'countdown_deal':
					$cd_toggle_id = 'cd-src-' . sanitize_key( (string) ( $section['id'] ?? 'new' ) );
					jluxe_hb_field_text( $name, 'eyebrow', 'برچسب کوچک بالا', $section['eyebrow'] ?? 'زمان محدود' );
					jluxe_hb_field_text( $name, 'title', 'عنوان کمپین', $section['title'] ?? 'پیشنهاد ویژه لحظه‌ای' );
					?>
					<p><label>توضیح کوتاه<br />
						<textarea name="<?php echo esc_attr( $name ); ?>[description]" rows="2" class="large-text"><?php echo esc_textarea( $section['description'] ?? '' ); ?></textarea>
					</label></p>
					<p><label>تاریخ و ساعت پایان (مثال: 2026-12-31 23:59؛ به وقت سایت)<br />
						<input type="text" dir="ltr" name="<?php echo esc_attr( $name ); ?>[end_at]" value="<?php echo esc_attr( (string) ( $section['end_at'] ?? '' ) ); ?>" class="regular-text" placeholder="YYYY-MM-DD HH:MM" />
					</label></p>
					<?php
					jluxe_hb_field_select( $name, 'expire_behavior', 'پس از پایان زمان چه شود؟', $section['expire_behavior'] ?? 'hide', array( 'hide' => 'بخش خودکار مخفی شود', 'message' => 'نمایش پیام پایان‌یافتن' ) );
					jluxe_hb_field_text( $name, 'expire_message', 'پیام پس از اتمام زمان', $section['expire_message'] ?? 'مهلت این پیشنهاد به پایان رسیده است.' );
					jluxe_hb_field_select( $name, 'tone', 'پالت ظاهری بخش', $section['tone'] ?? 'brand', array( 'brand' => 'گرادیان رنگ اصلی برند', 'dark' => 'مشکی لوکس', 'soft' => 'روشن با کادر ظریف' ) );
					?>
					<p><label>منبع کالاهای کنار شمارنده<br />
						<select name="<?php echo esc_attr( $name ); ?>[source]" data-jluxe-toggle-id="<?php echo esc_attr( $cd_toggle_id ); ?>">
							<option value="sale_strip" <?php selected( $section['source'] ?? 'sale_strip', 'sale_strip' ); ?>>محصولات تخفیف‌دار دسته‌بندی</option>
							<option value="product" <?php selected( $section['source'] ?? 'sale_strip', 'product' ); ?>>اسپات‌لایت یک محصول خاص</option>
						</select>
					</label></p>
					<div data-jluxe-show-if="<?php echo esc_attr( $cd_toggle_id ); ?>:sale_strip">
						<?php jluxe_hb_field_select( $name, 'category', 'دسته‌بندی (خالی = کل تخفیف‌دارها)', (string) ( $section['category'] ?? 0 ), array( '0' => 'همهٔ محصولات تخفیف‌دار' ) + array_diff_key( jluxe_hb_category_options(), array( 0 => true ) ) ); ?>
						<?php jluxe_hb_field_number( $name, 'count', 'تعداد کارت محصول', $section['count'] ?? 4, 2, 6 ); ?>
					</div>
					<div data-jluxe-show-if="<?php echo esc_attr( $cd_toggle_id ); ?>:product">
						<p><label>انتخاب محصول ویژه<br />
							<select name="<?php echo esc_attr( $name ); ?>[product_id]" class="wc-product-search" style="width:100%" data-placeholder="جستجوی محصول…" data-action="woocommerce_json_search_products">
								<?php
								$cd_product = function_exists( 'wc_get_product' ) && ! empty( $section['product_id'] ) ? wc_get_product( absint( $section['product_id'] ) ) : false;
								if ( $cd_product ) {
									printf( '<option value="%d" selected="selected">%s</option>', (int) $cd_product->get_id(), esc_html( $cd_product->get_name() ) );
								}
								?>
							</select>
						</label></p>
					</div>
					<?php
					jluxe_hb_field_text( $name, 'button_label', 'متن دکمه اقدام', $section['button_label'] ?? 'مشاهده پیشنهادها' );
					jluxe_hb_field_text( $name, 'button_link', 'لینک دکمه (خالی = صفحه تخفیف‌دارها)', $section['button_link'] ?? '' );
					break;

				case 'category_grid':
					jluxe_hb_field_text( $name, 'title', 'عنوان', $section['title'] ?? '' );
					jluxe_render_category_view_all_fields( $name, $section );
					jluxe_hb_field_select( $name, 'cards_alignment', 'تراز گروه کادرهای دسته‌بندی', $section['cards_alignment'] ?? 'center', array( 'start' => 'راست', 'center' => 'وسط', 'end' => 'چپ' ) );
					jluxe_hb_field_select( $name, 'card_frame_mode', 'کادر و پس‌زمینهٔ کارت هر دسته', $section['card_frame_mode'] ?? 'card', array( 'card' => 'کارت با کادر و پس‌زمینه', 'frameless' => 'بدون کادر و پس‌زمینه (فقط تصویر و عنوان)' ) );
					jluxe_hb_field_checkbox( $name, 'show_section_border', 'نمایش کادر بیرونی بخش', ! empty( $section['show_section_border'] ) );
					jluxe_hb_field_number( $name, 'item_gap', 'فاصلهٔ کارت‌ها در دسکتاپ (px)', $section['item_gap'] ?? 12, 0, 48, 1 );
					jluxe_hb_field_number( $name, 'mobile_item_gap', 'فاصلهٔ کارت‌ها در موبایل (px)', $section['mobile_item_gap'] ?? 8, 0, 36, 1 );
					jluxe_hb_field_select( $name, 'mobile_layout', 'چیدمان دسته‌ها در موبایل', $section['mobile_layout'] ?? 'row', array( 'row' => 'افقی با فلش‌های قبلی/بعدی', 'grid' => 'شبکه‌ای چندستونه' ) );
										jluxe_hb_field_select( $name, 'mobile_columns', 'تعداد کادر در هر ردیف موبایل', $section['mobile_columns'] ?? 3, array( 2 => '۲ کادر', 3 => '۳ کادر', 4 => '۴ کادر', 5 => '۵ کادر', 6 => '۶ کادر' ) );
					$default_icon = '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M10 6a4 4 0 1 0-8 0a4 4 0 0 0 8 0Zm0 12a4 4 0 1 0-8 0a4 4 0 0 0 8 0ZM22 6a4 4 0 1 0-8 0a4 4 0 0 0 8 0Zm0 12a4 4 0 1 0-8 0a4 4 0 0 0 8 0Z"></path></svg>';
					$icon_value = ! empty( $section['icon_svg'] ) ? $section['icon_svg'] : $default_icon;
					?>
					<p><label>آیکون عنوان (SVG)<br />
						<textarea name="<?php echo esc_attr( $name ); ?>[icon_svg]" rows="5" class="large-text code" dir="ltr" placeholder="کد SVG آیکون"><?php echo esc_textarea( $icon_value ); ?></textarea>
					</label></p>
					<p class="description">در دسکتاپ دسته‌ها افقی هستند؛ در موبایل می‌توانی کاروسلِ دارای فلش یا شبکهٔ ۲ تا ۶ ستونه را انتخاب کنی. تراز گروه، کادرها را جابه‌جا می‌کند؛ تراز محتوا جداگانه است.</p>
					<?php
					jluxe_hb_field_select( $name, 'image_shape', 'شکل تصویر', $section['image_shape'] ?? 'circle', array( 'circle' => 'دایره‌ای', 'square' => 'مربع با گوشه گرد', 'none' => 'بدون کادر' ) );
					jluxe_hb_field_select( $name, 'alignment', 'تراز تصویر و نام داخل هر کارت', $section['alignment'] ?? 'center', array( 'start' => 'راست', 'center' => 'وسط', 'end' => 'چپ' ) );
					jluxe_hb_field_number( $name, 'section_radius', 'گردی کادر اصلی (px)', $section['section_radius'] ?? 20, 12, 56 );
					jluxe_hb_field_number( $name, 'card_radius', 'گردی کارت دسته (px)', $section['card_radius'] ?? 20, 0, 40 );
					jluxe_hb_field_number( $name, 'image_size', 'اندازه تصویر (px)', $section['image_size'] ?? 80, 64, 140 );
					jluxe_hb_field_select( $name, 'image_bg_mode', 'پس‌زمینه‌ی قاب تصویر', $section['image_bg_mode'] ?? 'transparent', array( 'color' => 'رنگ دلخواه', 'transparent' => 'شفاف' ) );
					jluxe_hb_field_color( $name, 'image_bg_color', 'رنگ پس‌زمینه‌ی قاب تصویر', $section['image_bg_color'] ?? '#FFFFFF' );
					jluxe_hb_field_color_alpha( $name, 'icon_color', 'رنگ آیکون عنوان', $section['icon_color'] ?? '#0F766E' );
					jluxe_hb_field_color_alpha( $name, 'icon_bg_color', 'رنگ پس‌زمینهٔ قاب آیکون', $section['icon_bg_color'] ?? '#FFFFFF' );
					jluxe_hb_field_select( $name, 'icon_frame_mode', 'کادر پشت آیکون', $section['icon_frame_mode'] ?? 'boxed', array( 'boxed' => 'با قاب و حاشیه', 'filled' => 'فقط پس‌زمینه (بدون خط دور)', 'none' => 'بدون قاب و پس‌زمینه' ) );
					jluxe_hb_field_select( $name, 'card_shadow', 'سایه کارت', $section['card_shadow'] ?? 'soft', array( 'none' => 'بدون سایه', 'soft' => 'نرم', 'medium' => 'متوسط', 'strong' => 'قوی' ) );
					jluxe_hb_field_checkbox( $name, 'hover_lift', 'افکت بالا آمدن کارت هنگام لمس/هاور', array_key_exists( 'hover_lift', $section ) ? ! empty( $section['hover_lift'] ) : true );
					jluxe_hb_field_checkbox( $name, 'zoom_enabled', 'فعال‌سازی افکت بزرگنمایی تصویر', array_key_exists( 'zoom_enabled', $section ) ? ! empty( $section['zoom_enabled'] ) : true );
					?>
					<p class="description">دسته‌بندی‌ها رو خودت از پایین اضافه، مرتب (با کشیدن ☰) و حذف کن — فقط دسته‌های واقعیِ ووکامرس قابل انتخابن. تصویر اختیاریه؛ اگه خالی بمونه، از تصویرِ خودِ دسته (Products → Categories → Thumbnail) استفاده می‌شه.</p>
					<div class="jluxe-repeater" data-max="16">
						<div class="jluxe-repeater-list" data-group="items">
							<?php
							$cat_options = jluxe_hb_category_options();
							foreach ( $section['items'] ?? array() as $ci => $cat_item ) {
								jluxe_render_category_grid_item_fields( $name, $ci, $cat_item, $cat_options );
							}
							?>
						</div>
						<script type="text/template" class="jluxe-repeater-template"><?php jluxe_render_category_grid_item_fields( $name, 0, array(), $cat_options ); ?></script>
						<button type="button" class="button jluxe-repeater-add">+ افزودن دسته‌بندی</button>
					</div>
					<?php
					break;

				case 'category_showcase':
					jluxe_hb_field_select( $name, 'layout', 'چیدمان دسکتاپ', $section['layout'] ?? 'grid', array( 'grid' => 'شبکه‌ای', 'row' => 'نوار افقی' ) );
					jluxe_hb_field_select( $name, 'desktop_columns', 'تعداد ستون‌های شبکه در دسکتاپ', (string) ( $section['desktop_columns'] ?? 0 ), array( 0 => 'خودکار (بر اساس عرض کارت)', 2 => '۲ ستون', 3 => '۳ ستون', 4 => '۴ ستون', 5 => '۵ ستون', 6 => '۶ ستون', 7 => '۷ ستون', 8 => '۸ ستون' ) );
					jluxe_hb_field_select( $name, 'mobile_layout', 'چیدمان موبایل', $section['mobile_layout'] ?? 'grid', array( 'grid' => 'شبکه‌ای', 'row' => 'نوار افقی' ) );
					jluxe_hb_field_select( $name, 'mobile_columns', 'تعداد ستون‌های شبکه در موبایل', (string) ( $section['mobile_columns'] ?? 3 ), array( 1 => '۱ ستون', 2 => '۲ ستون', 3 => '۳ ستون', 4 => '۴ ستون', 5 => '۵ ستون', 6 => '۶ ستون' ) );
					jluxe_hb_field_number( $name, 'item_gap', 'فاصلهٔ بین دسته‌ها در دسکتاپ (px)', $section['item_gap'] ?? 16, 0, 48, 1 );
					jluxe_hb_field_number( $name, 'mobile_item_gap', 'فاصلهٔ بین دسته‌ها در موبایل (px)', $section['mobile_item_gap'] ?? 12, 0, 36, 1 );
					jluxe_hb_field_select( $name, 'show_category_names', 'عنوان زیر تصویر', ( ! array_key_exists( 'show_category_names', $section ) || ! empty( $section['show_category_names'] ) ) ? '1' : '0', array( '1' => 'نمایش عنوان', '0' => 'فقط تصویر' ) );
					jluxe_hb_field_color_alpha( $name, 'card_text_color', 'رنگ عنوان زیر تصویر', $section['card_text_color'] ?? '#1F2937' );
					jluxe_hb_field_select( $name, 'image_shape', 'شکل تصویر', $section['image_shape'] ?? 'none', array( 'none' => 'بدون قاب/فرم', 'square' => 'مربع با گوشه‌های گرد', 'circle' => 'دایره‌ای' ) );
					jluxe_hb_field_select( $name, 'image_frame_mode', 'کادر دور تصویر', $section['image_frame_mode'] ?? 'none', array( 'none' => 'بدون کادر', 'transparent' => 'کادر شفاف', 'color' => 'کادر رنگی' ) );
					?>
					<div class="jluxe-showcase-frame-color" data-showcase-frame-mode="color"<?php echo 'color' === ( $section['image_frame_mode'] ?? 'none' ) ? '' : ' style="display:none" aria-hidden="true"'; ?>>
						<?php jluxe_hb_field_color_alpha( $name, 'image_frame_color', 'رنگ کادر تصویر', $section['image_frame_color'] ?? '#E5E7EB' ); ?>
					</div>
					<p class="description">هر آیتم یا یک دستهٔ ووکامرس با پیوند خودکار است، یا یک تصویر دلخواه با لینک مقصد. عنوان تصویر دلخواه اختیاری است. پس‌زمینهٔ سکشن و کارت‌ها همیشه شفاف می‌ماند.</p>
					<div class="jluxe-repeater" data-max="16">
						<div class="jluxe-repeater-list" data-group="items">
							<?php
							$showcase_cat_options = jluxe_hb_category_options();
							foreach ( $section['items'] ?? array() as $ci => $showcase_item ) {
								jluxe_render_category_showcase_item_fields( $name, (int) $ci, $showcase_item, $showcase_cat_options );
							}
							?>
						</div>
						<script type="text/template" class="jluxe-repeater-template"><?php jluxe_render_category_showcase_item_fields( $name, 0, array(), $showcase_cat_options ); ?></script>
						<button type="button" class="button jluxe-repeater-add">+ افزودن آیتم</button>
					</div>
					<?php
					break;

				case 'brand_marquee':
					jluxe_hb_field_text( $name, 'title', 'عنوان', $section['title'] ?? 'برندهای منتخب' );
					jluxe_hb_field_number( $name, 'speed_sec', 'مدت یک دور حرکت (ثانیه)', $section['speed_sec'] ?? 36, 15, 120 );
					jluxe_hb_field_checkbox( $name, 'grayscale', 'نمایش لوگوها به‌صورت خاکستری تا زمان هاور', array_key_exists( 'grayscale', $section ) ? ! empty( $section['grayscale'] ) : true );
					jluxe_hb_field_checkbox( $name, 'pause_hover', 'توقف حرکت هنگام هاور', array_key_exists( 'pause_hover', $section ) ? ! empty( $section['pause_hover'] ) : true );
					?>
					<div class="jluxe-repeater" data-max="24"><div class="jluxe-repeater-list" data-group="items">
					<?php foreach ( $section['items'] ?? array() as $bi => $brand_item ) : ?>
						<div class="jluxe-repeater-item"><div class="jluxe-repeater-item-head"><span class="jluxe-repeater-handle dashicons dashicons-menu"></span><span>برند <span class="jluxe-repeater-index"><?php echo esc_html( jluxe_fa_digits( $bi + 1 ) ); ?></span></span><a href="#" class="jluxe-repeater-remove">✕</a></div>
						<?php jluxe_render_media_field( "{$name}[items][{$bi}][image_id]", (int) ( $brand_item['image_id'] ?? 0 ), 'لوگو انتخاب نشده' ); ?>
						<?php jluxe_hb_field_text( "{$name}[items][{$bi}]", 'title', 'نام برند', $brand_item['title'] ?? '' ); ?>
						<?php jluxe_hb_field_text( "{$name}[items][{$bi}]", 'link', 'لینک برند', $brand_item['link'] ?? '' ); ?>
						</div>
					<?php endforeach; ?></div>
					<script type="text/template" class="jluxe-repeater-template"><div class="jluxe-repeater-item"><div class="jluxe-repeater-item-head"><span class="jluxe-repeater-handle dashicons dashicons-menu"></span><span>برند</span><a href="#" class="jluxe-repeater-remove">✕</a></div><div><label>تصویر برند</label><?php jluxe_render_media_field( "{$name}[items][0][image_id]", 0, 'لوگو انتخاب نشده' ); ?></div><?php jluxe_hb_field_text( "{$name}[items][0]", 'title', 'نام برند', '' ); ?><?php jluxe_hb_field_text( "{$name}[items][0]", 'link', 'لینک برند', '' ); ?></div></script>
					<button type="button" class="button jluxe-repeater-add">+ افزودن برند</button></div>
					<?php
					break;

				case 'brand_video_campaigns':
					jluxe_hb_field_text( $name, 'title', 'عنوان اصلی بخش', $section['title'] ?? 'تبلیغات ویدیویی برندها' );
					jluxe_hb_field_text( $name, 'eyebrow', 'برچسب کوچک بالای عنوان (اختیاری)', $section['eyebrow'] ?? 'کمپین‌های منتخب' );
					jluxe_hb_field_text( $name, 'view_all_text', 'متن لینک مشاهده همه', $section['view_all_text'] ?? 'مشاهده همه' );
					jluxe_hb_field_color( $name, 'background_color', 'رنگ پس‌زمینهٔ بخش', (string) ( $section['background_color'] ?? '#7E0820' ) );
					$brand_options = jluxe_hb_brand_options();
					$category_options = jluxe_hb_category_options();
					echo '<p class="description">این سکشن یک نوار کمپین می‌سازد: هر زبانه می‌تواند یک برند، دسته‌بندی یا محصول باشد؛ با انتخاب آن، تصویر/GIF یا ویدیو و ردیف محصولات همان کمپین نمایش داده می‌شود. برچسب کوچک و عنوان بالای زبانه‌ها قابل تغییرند. اگر رسانهٔ موبایل را خالی بگذارید، همان رسانهٔ دسکتاپ در موبایل هم استفاده می‌شود. برای ویدیو، MP4 فشرده با H.264 و پوستر کم‌حجم پیشنهاد می‌شود؛ ویدیو فقط نزدیک viewport و هنگام فعال‌بودن زبانه بارگذاری می‌شود. تصاویر با وضوح متناسب با اندازهٔ نمایش و نمایشگرهای پرتراکم بارگذاری می‌شوند. برای سبک‌ماندن ردیف، فقط محصولات ضروری هر کمپین را انتخاب کنید (حداکثر ۱۲ محصول).</p>';
					for ( $ci = 0; $ci < 6; $ci++ ) :
						$campaign = $section['campaigns'][ $ci ] ?? array();
						$target_type = in_array( $campaign['target_type'] ?? '', array( 'brand', 'category', 'product' ), true ) ? $campaign['target_type'] : 'brand';
						$media_type = 'image' === ( $campaign['media_type'] ?? '' ) ? 'image' : 'video';
						$media_id = (int) ( $campaign['media_id'] ?? ( $campaign['video_id'] ?? 0 ) );
						$campaign_bg = sanitize_hex_color( (string) ( $campaign['bg_color'] ?? '' ) ) ?: ( sanitize_hex_color( (string) ( $section['background_color'] ?? '' ) ) ?: '#7E0820' );
						$target_toggle_id = 'bvc-target-' . sanitize_key( (string) ( $section['id'] ?? 'new' ) ) . '-' . $ci;
						$media_toggle_id = 'bvc-media-' . sanitize_key( (string) ( $section['id'] ?? 'new' ) ) . '-' . $ci;
						?>
						<details class="jluxe-hb-campaign-details" <?php echo 0 === $ci ? 'open' : ''; ?>>
							<summary><strong>کمپین <?php echo esc_html( jluxe_fa_digits( $ci + 1 ) ); ?></strong></summary>
						<fieldset class="jluxe-hero-admin jluxe-brand-video-campaign-admin">
							<legend><strong>تنظیمات کمپین</strong></legend>
							<p><label>نوع تبلیغ<br /><select name="<?php echo esc_attr( $name ); ?>[campaigns][<?php echo esc_attr( (string) $ci ); ?>][target_type]" data-jluxe-bvc-target-select="<?php echo esc_attr( $target_toggle_id ); ?>"><option value="brand" <?php selected( $target_type, 'brand' ); ?>>برند</option><option value="category" <?php selected( $target_type, 'category' ); ?>>دسته‌بندی</option><option value="product" <?php selected( $target_type, 'product' ); ?>>محصول</option></select></label></p>
							<div data-jluxe-bvc-target="brand" data-jluxe-bvc-for="<?php echo esc_attr( $target_toggle_id ); ?>"><?php jluxe_hb_field_select( "{$name}[campaigns][{$ci}]", 'brand_id', 'انتخاب برند', (string) ( $campaign['brand_id'] ?? ( 'brand' === $target_type ? ( $campaign['term_id'] ?? 0 ) : 0 ) ), $brand_options ); ?></div>
							<div data-jluxe-bvc-target="category" data-jluxe-bvc-for="<?php echo esc_attr( $target_toggle_id ); ?>"><?php jluxe_hb_field_select( "{$name}[campaigns][{$ci}]", 'category_id', 'انتخاب دسته‌بندی', (string) ( $campaign['category_id'] ?? ( 'category' === $target_type ? ( $campaign['term_id'] ?? 0 ) : 0 ) ), $category_options ); ?></div>
							<div data-jluxe-bvc-target="product" data-jluxe-bvc-for="<?php echo esc_attr( $target_toggle_id ); ?>"><p><label>محصول اصلی کمپین<br /><select name="<?php echo esc_attr( $name ); ?>[campaigns][<?php echo esc_attr( (string) $ci ); ?>][product_id]" class="wc-product-search" style="width:100%" data-placeholder="جستجوی محصول…" data-action="woocommerce_json_search_products"><?php $primary_product = function_exists( 'wc_get_product' ) ? wc_get_product( (int) ( $campaign['product_id'] ?? 0 ) ) : false; if ( $primary_product ) : ?><option value="<?php echo esc_attr( (string) $primary_product->get_id() ); ?>" selected><?php echo esc_html( $primary_product->get_name() ); ?></option><?php endif; ?></select></label></p></div>
							<label>لوگوی کمپین (اختیاری)</label>
							<?php jluxe_render_media_field( "{$name}[campaigns][{$ci}][logo_id]", (int) ( $campaign['logo_id'] ?? 0 ), 'لوگو انتخاب نشده', 'thumbnail', '48px', 'image' ); ?>
							<p><label>نوع رسانه<br /><select name="<?php echo esc_attr( $name ); ?>[campaigns][<?php echo esc_attr( (string) $ci ); ?>][media_type]" data-jluxe-bvc-media-select="<?php echo esc_attr( $media_toggle_id ); ?>"><option value="video" <?php selected( $media_type, 'video' ); ?>>ویدیو</option><option value="image" <?php selected( $media_type, 'image' ); ?>>عکس یا GIF</option></select></label></p>
							<div data-jluxe-bvc-media-for="<?php echo esc_attr( $media_toggle_id ); ?>">
								<label>رسانهٔ دسکتاپ</label>
								<?php jluxe_render_media_field( "{$name}[campaigns][{$ci}][media_id]", $media_id, 'رسانه‌ای انتخاب نشده', 'full', '90px', $media_type ); ?>
								<div data-jluxe-bvc-fit-for="<?php echo esc_attr( $media_toggle_id ); ?>" <?php echo 'image' === $media_type ? '' : 'hidden'; ?>>
									<?php jluxe_hb_field_select( "{$name}[campaigns][{$ci}]", 'media_fit', 'نحوهٔ قرارگرفتن عکس/GIF در کادر', (string) ( $campaign['media_fit'] ?? 'cover' ), array( 'cover' => 'پرکردن کادر (ممکن است لبه‌ها برش بخورد)', 'contain' => 'نمایش کامل تصویر (ممکن است حاشیه بماند)' ) ); ?>
									<p class="description">این انتخاب فقط برای عکس و GIF است؛ ویدیو کادر را کامل می‌پوشاند.</p>
								</div>
								<label>رسانهٔ موبایل (اختیاری؛ اگر انتخاب نشود، رسانهٔ دسکتاپ استفاده می‌شود)</label>
								<?php jluxe_render_media_field( "{$name}[campaigns][{$ci}][mobile_media_id]", (int) ( $campaign['mobile_media_id'] ?? 0 ), 'خالی بماند = استفاده از رسانهٔ دسکتاپ', 'full', '70px', $media_type ); ?>
							</div>
							<div data-jluxe-bvc-media-poster="<?php echo esc_attr( $media_toggle_id ); ?>" <?php echo 'video' === $media_type ? '' : 'hidden'; ?>>
								<label>پوستر دسکتاپ ویدیو (اختیاری)</label>
								<?php jluxe_render_media_field( "{$name}[campaigns][{$ci}][poster_id]", (int) ( $campaign['poster_id'] ?? 0 ), 'پوستری انتخاب نشده', 'medium', '60px', 'image' ); ?>
								<label>پوستر موبایل ویدیو (اختیاری)</label>
								<?php jluxe_render_media_field( "{$name}[campaigns][{$ci}][mobile_poster_id]", (int) ( $campaign['mobile_poster_id'] ?? 0 ), 'پوستر موبایل انتخاب نشده', 'medium', '60px', 'image' ); ?>
							</div>
							<?php jluxe_hb_field_text( "{$name}[campaigns][{$ci}]", 'link', 'لینک مقصد (اختیاری)', $campaign['link'] ?? '' ); ?>
							<div class="jluxe-bvc-bg-control"><label>رنگ پس‌زمینهٔ کمپین (اختیاری)<br /><input type="color" value="<?php echo esc_attr( $campaign_bg ); ?>" data-jluxe-bvc-bg-picker aria-label="رنگ پس‌زمینهٔ کمپین" /></label><input type="hidden" name="<?php echo esc_attr( $name ); ?>[campaigns][<?php echo esc_attr( (string) $ci ); ?>][bg_color]" value="<?php echo esc_attr( (string) ( $campaign['bg_color'] ?? '' ) ); ?>" data-jluxe-bvc-bg-value /><button type="button" class="button-link" data-jluxe-bvc-bg-reset data-section-color="<?php echo esc_attr( sanitize_hex_color( (string) ( $section['background_color'] ?? '' ) ) ?: '#7E0820' ); ?>">استفاده از رنگ پس‌زمینهٔ بخش</button></div>
							<p><label>محصولات این کمپین<br />
							<select name="<?php echo esc_attr( $name ); ?>[campaigns][<?php echo esc_attr( (string) $ci ); ?>][product_ids][]" multiple="multiple" class="wc-product-search" style="width:100%" data-placeholder="جستجو و انتخاب محصولات…" data-action="woocommerce_json_search_products">
							<?php foreach ( (array) ( $campaign['product_ids'] ?? array() ) as $product_id ) : $product_obj = function_exists( 'wc_get_product' ) ? wc_get_product( (int) $product_id ) : false; if ( $product_obj ) : ?>
							<option value="<?php echo esc_attr( (string) $product_id ); ?>" selected><?php echo esc_html( $product_obj->get_name() ); ?></option>
							<?php endif; endforeach; ?>
							</select></label></p>
						</fieldset>
						</details>
					<?php endfor;
					break;

				case 'blog':
					jluxe_hb_field_text( $name, 'title', 'عنوان', $section['title'] ?? 'از وبلاگ' );
					jluxe_hb_field_number( $name, 'count', 'تعداد پست', $section['count'] ?? 3, 2, 8 );
					echo '<p class="description">از پست‌های واقعی وردپرس (منتشرشده) خونده می‌شه.</p>';
					break;

				case 'banner':
				case 'banner_two':
				case 'banner_three':
					$count = 'banner' === $type ? 1 : ( 'banner_two' === $type ? 2 : 3 );
					if ( 'banner' === $type ) {
						$desktop_dimensions = '۱۹۲۰ × ۶۰۰';
						$mobile_dimensions  = '۹۰۰ × ۱۲۰۰ (۳:۴)';
					} elseif ( 'banner_two' === $type ) {
						$desktop_dimensions = '۹۰۰ × ۵۰۰ برای هر بنر';
						$mobile_dimensions  = '۹۰۰ × ۱۲۰۰ (۳:۴) برای هر بنر';
					} else {
						$desktop_dimensions = '۶۰۰ × ۶۰۰ (مربع)';
						$mobile_dimensions  = '۶۰۰ × ۶۰۰ (مربع)';
					}
					?>
					<p class="description">
						<strong>اندازهٔ پیشنهادی فایل‌ها:</strong> دسکتاپ <?php echo esc_html( $desktop_dimensions ); ?>؛ موبایل <?php echo esc_html( $mobile_dimensions ); ?>.
						نسبت دسکتاپ را انتخاب کنید؛ اگر «دلخواه» را بزنید، عرض و ارتفاع را وارد کنید. برای موبایل فقط حالت نمایش را انتخاب کنید: نمایش کامل، یا پرکردن قاب و برش دو طرف. تصویر جداگانهٔ موبایل هم اختیاری است.
					</p>
					<?php
					for ( $b = 0; $b < $count; $b++ ) :
						$item = $section['items'][ $b ] ?? array();
						// اگه هنوز هیچ‌وقت با این نسخه ذخیره نشده (کلید overlay اصلاً
						// وجود نداره)، یعنی از نسخه‌ی قبلی میاد که overlay همیشه روشن
						// بود — پیش‌فرض true تا بنرهای موجود ظاهرشون یهو عوض نشه.
						$overlay_default = array_key_exists( 'overlay', $item ) ? ! empty( $item['overlay'] ) : true;
						?>
						<div class="jluxe-hb-banner-item">
							<strong>بنر <?php echo esc_html( jluxe_fa_digits( $b + 1 ) ); ?></strong>
							<label>تصویر دسکتاپ</label>
							<?php jluxe_render_media_field( "{$name}[items][{$b}][image_id]", (int) ( $item['image_id'] ?? 0 ), 'تصویری انتخاب نشده' ); ?>
							<label>نسخهٔ موبایل (اختیاری)</label>
							<?php jluxe_render_media_field( "{$name}[items][{$b}][mobile_image_id]", (int) ( $item['mobile_image_id'] ?? 0 ), 'تصویر موبایل انتخاب نشده' ); ?>
							<?php jluxe_hb_field_select( "{$name}[items][{$b}]", 'image_fit', 'نمایش دسکتاپ', 'original' === ( $item['image_fit'] ?? '' ) ? 'contain' : ( $item['image_fit'] ?? 'contain' ), array( 'cover' => 'پرکردن قاب', 'contain' => 'نمایش کامل، بدون برش' ) ); ?>
							<?php jluxe_hb_field_select( "{$name}[items][{$b}]", 'desktop_aspect', 'نسبت قاب دسکتاپ', $item['desktop_aspect'] ?? 'original', array( 'section' => 'پیش‌فرض سکشن', 'original' => 'نسبت اصلی عکس', '16/5' => '۱۶:۵', '16/9' => '۱۶:۹', '21/9' => '۲۱:۹', '3/1' => '۳:۱', '9/5' => '۹:۵', '4/3' => '۴:۳', '3/2' => '۳:۲', '1/1' => '۱:۱', '9/16' => '۹:۱۶', 'custom' => 'دلخواه…' ) ); ?>
							<div class="jluxe-hb-custom-aspect-fields" data-jluxe-custom-aspect="desktop" <?php echo 'custom' === ( $item['desktop_aspect'] ?? '' ) ? '' : 'hidden'; ?>>
								<span>نسبت دلخواه (عرض ÷ ارتفاع)</span>
								<?php jluxe_hb_field_number( "{$name}[items][{$b}]", 'desktop_aspect_width', 'عرض', $item['desktop_aspect_width'] ?? 16, 1, 10000 ); ?>
								<?php jluxe_hb_field_number( "{$name}[items][{$b}]", 'desktop_aspect_height', 'ارتفاع', $item['desktop_aspect_height'] ?? 5, 1, 10000 ); ?>
							</div>
							<?php jluxe_hb_field_select( "{$name}[items][{$b}]", 'mobile_display', 'نمایش موبایل', $item['mobile_display'] ?? 'full', array( 'full' => 'کامل؛ همان نسبت عکس و بدون برش', 'crop' => 'برش با نسبت دلخواه' ) ); ?>
							<p class="description">تصویر موبایل اختیاری است. اگر انتخاب شود، همان تصویر در موبایل نمایش داده می‌شود؛ اگر انتخاب نشود، تصویر دسکتاپ استفاده می‌شود. حالت «کامل» کل تصویر را حفظ می‌کند؛ حالت «برش» قاب ۴:۳ را پر می‌کند.</p>
							<?php jluxe_hb_field_select( "{$name}[items][{$b}]", 'mobile_aspect', 'نسبت قاب برش موبایل', $item['mobile_aspect'] ?? '4/3', array( '16/9' => '۱۶:۹', '21/9' => '۲۱:۹', '3/1' => '۳:۱', '9/5' => '۹:۵', '4/3' => '۴:۳', '3/2' => '۳:۲', '1/1' => '۱:۱', '9/16' => '۹:۱۶', 'custom' => 'دلخواه…' ) ); ?>
							<div class="jluxe-hb-custom-aspect-fields" data-jluxe-custom-aspect="mobile" <?php echo 'custom' === ( $item['mobile_aspect'] ?? '' ) ? '' : 'hidden'; ?>>
								<?php jluxe_hb_field_number( "{$name}[items][{$b}]", 'mobile_aspect_width', 'عرض', $item['mobile_aspect_width'] ?? 4, 1, 10000 ); ?>
								<?php jluxe_hb_field_number( "{$name}[items][{$b}]", 'mobile_aspect_height', 'ارتفاع', $item['mobile_aspect_height'] ?? 3, 1, 10000 ); ?>
							</div>
							<?php jluxe_hb_field_text( "{$name}[items][{$b}]", 'title', 'عنوان', $item['title'] ?? '' ); ?>
							<?php jluxe_hb_field_text( "{$name}[items][{$b}]", 'subtitle', 'زیرعنوان', $item['subtitle'] ?? '' ); ?>
							<?php jluxe_hb_field_text( "{$name}[items][{$b}]", 'button', 'متن دکمه', $item['button'] ?? '' ); ?>
							<?php jluxe_hb_field_text( "{$name}[items][{$b}]", 'link', 'لینک', $item['link'] ?? '' ); ?>
							<?php
							jluxe_hb_field_select(
								"{$name}[items][{$b}]",
								'content_position',
								'محل متن/دکمه روی تصویر',
								$item['content_position'] ?? 'bottom-start',
								array(
									'bottom-start'  => 'پایین - راست',
									'bottom-center' => 'پایین - وسط',
									'bottom-end'    => 'پایین - چپ',
									'center'        => 'وسط تصویر',
									'top-start'     => 'بالا - راست',
									'top-end'       => 'بالا - چپ',
								)
							);
							jluxe_hb_field_select(
								"{$name}[items][{$b}]",
								'button_style',
								'مدل دکمه',
								$item['button_style'] ?? 'solid',
								array(
									'solid'         => 'توپر (رنگی)',
									'white'         => 'سفید توپر',
									'outline-white' => 'خط‌دور سفید (شیشه‌ای)',
									'outline-primary' => 'خط‌دور رنگی روی زمینه‌ی سفید',
								)
							);
							jluxe_hb_field_color_alpha( "{$name}[items][{$b}]", 'text_color', 'رنگ متن', $item['text_color'] ?? '' );
							jluxe_hb_field_color_alpha( "{$name}[items][{$b}]", 'button_color', 'رنگ دکمه', $item['button_color'] ?? '' );
							$zoom_default = array_key_exists( 'zoom_enabled', $item ) ? ! empty( $item['zoom_enabled'] ) : false;
							$shine_default = array_key_exists( 'shine_enabled', $item ) ? ! empty( $item['shine_enabled'] ) : false;
							jluxe_hb_field_checkbox( "{$name}[items][{$b}]", 'overlay', 'هاله‌ی تیره روی تصویر (برای خوانا بودن متن سفید)', $overlay_default, true );
							jluxe_hb_field_checkbox( "{$name}[items][{$b}]", 'zoom_enabled', 'فعال‌سازی افکت بزرگنمایی نرم تصویر', $zoom_default, true );
							jluxe_hb_field_checkbox( "{$name}[items][{$b}]", 'shine_enabled', 'فعال‌سازی افکت براق (Shine) روی بنر', $shine_default, true );
							?>
						</div>
						<?php
					endfor;
					break;

				case 'banner_slider':
					jluxe_hb_field_text( $name, 'title', 'عنوان بخش (اختیاری)', $section['title'] ?? '' );
					echo '<p class="description">ابعاد پیشنهادی هر اسلاید: دسکتاپ <strong>۱۹۲۰ × ۶۰۰</strong>؛ موبایل <strong>۹۰۰ × ۱۲۰۰ (۳:۴)</strong>. نسخهٔ موبایل اختیاری است و با تگ picture جداگانه سرو می‌شود؛ بدون آن، srcset اندازهٔ متناسب را انتخاب می‌کند. اسلات‌های خالی نمایش داده نمی‌شوند. حداقل ۲ اسلاید پر برای فعال‌شدن چرخش خودکار لازم است.</p>';
					$items = $section['items'] ?? array();
					for ( $s = 0; $s < 5; $s++ ) :
						$item = $items[ $s ] ?? array();
						?>
						<div class="jluxe-hb-banner-item">
							<strong>اسلاید <?php echo esc_html( jluxe_fa_digits( $s + 1 ) ); ?></strong>
							<label>تصویر دسکتاپ</label>
							<?php jluxe_render_media_field( "{$name}[items][{$s}][image_id]", (int) ( $item['image_id'] ?? 0 ), 'تصویری انتخاب نشده' ); ?>
							<label>نسخهٔ موبایل (اختیاری)</label>
							<?php jluxe_render_media_field( "{$name}[items][{$s}][mobile_image_id]", (int) ( $item['mobile_image_id'] ?? 0 ), 'تصویر موبایل انتخاب نشده' ); ?>
							<?php jluxe_hb_field_text( "{$name}[items][{$s}]", 'category', 'برچسب دسته (مثل iPhone)', $item['category'] ?? '' ); ?>
							<?php jluxe_hb_field_text( "{$name}[items][{$s}]", 'title', 'عنوان', $item['title'] ?? '' ); ?>
							<?php jluxe_hb_field_text( "{$name}[items][{$s}]", 'description', 'توضیح', $item['description'] ?? '' ); ?>
							<?php jluxe_hb_field_text( "{$name}[items][{$s}]", 'link', 'لینک', $item['link'] ?? '' ); ?>
						</div>
						<?php
					endfor;
					break;

				case 'brick_products':
					$bp_toggle_id = 'brick-src-' . $section['id'];
					jluxe_hb_field_text( $name, 'title', 'عنوان', $section['title'] ?? 'پرفروش‌ترین‌ها' );
					?>
					<p>
						<label>منبع محصولات<br />
							<select name="<?php echo esc_attr( $name ); ?>[source]" data-jluxe-toggle-id="<?php echo esc_attr( $bp_toggle_id ); ?>">
								<?php foreach ( array( 'bestsellers' => 'پرفروش‌ترین‌ها (بر اساس فروش واقعی)', 'category' => 'یک دسته‌بندی مشخص', 'brand' => 'یک برند مشخص', 'manual' => 'لیست دستی محصولات' ) as $src_val => $src_label ) : ?>
									<option value="<?php echo esc_attr( $src_val ); ?>"<?php selected( $section['source'] ?? 'bestsellers', $src_val ); ?>><?php echo esc_html( $src_label ); ?></option>
								<?php endforeach; ?>
							</select>
						</label>
					</p>
					<p class="description">در حالت «پرفروش‌ترین‌ها» فقط کالاهای دارای فروش ثبت‌شده نمایش داده می‌شوند؛ برای نمایش کالای تازه یا بدون فروش، دسته‌بندی، برند یا فهرست دستی را انتخاب کنید.</p>

					<div data-jluxe-show-if="<?php echo esc_attr( $bp_toggle_id ); ?>:category">
						<?php jluxe_hb_field_select( $name, 'category', 'دسته‌ی ووکامرس', (string) ( $section['category'] ?? 0 ), jluxe_hb_category_options() ); ?>
					</div>

					<div data-jluxe-show-if="<?php echo esc_attr( $bp_toggle_id ); ?>:brand">
						<?php
						$bp_brand_options = jluxe_hb_brand_options();
						jluxe_hb_field_select( $name, 'brand', 'برند', (string) ( $section['brand'] ?? 0 ), $bp_brand_options );
						if ( count( $bp_brand_options ) < 2 ) :
							?>
							<p class="description">هنوز هیچ برندی ثبت نشده — از Products → Brands یه برند بساز و به محصولات مربوطه اختصاص بده.</p>
						<?php endif; ?>
					</div>

					<div data-jluxe-show-if="<?php echo esc_attr( $bp_toggle_id ); ?>:manual">
						<p>
							<label>لیست محصولات (جستجو و انتخاب)<br />
								<select name="<?php echo esc_attr( $name ); ?>[product_ids][]" multiple="multiple" class="wc-product-search" style="width:100%" data-placeholder="جستجوی محصول…" data-action="woocommerce_json_search_products">
									<?php
									foreach ( $section['product_ids'] ?? array() as $bp_pid ) {
										$bp_product = wc_get_product( $bp_pid );
										if ( $bp_product ) {
											printf( '<option value="%d" selected="selected">%s</option>', $bp_pid, esc_html( $bp_product->get_name() ) );
										}
									}
									?>
								</select>
							</label>
						</p>
						<p class="description">ترتیب انتخاب همون ترتیب نمایشه. اگه بیشتر از ظرفیت گرید (ستون × ردیف) انتخاب کنی، فقط همون تعداد اول نشون داده می‌شه.</p>
					</div>

					<?php jluxe_hb_field_select( $name, 'hide_out_of_stock', 'ناموجودها در صفحهٔ اصلی', '1', array( '1' => 'مخفی کن (الزامی در صفحهٔ اصلی)' ) ); ?>

					<p class="description">تعداد محصولِ نمایش‌داده‌شده خودکار از «ستون دسکتاپ × تعداد ردیف» محاسبه می‌شه — همیشه دقیقاً با چیدمان واقعی گرید یکیه.</p>
					<?php
					jluxe_hb_field_number( $name, 'columns_desktop', 'ستون دسکتاپ', $section['columns_desktop'] ?? 4, 2, 6 );
					jluxe_hb_field_number( $name, 'columns_tablet', 'ستون تبلت', $section['columns_tablet'] ?? 3, 2, 4 );
					jluxe_hb_field_number( $name, 'columns_mobile', 'ستون موبایل', $section['columns_mobile'] ?? 2, 1, 3 );
					jluxe_hb_field_number( $name, 'rows', 'تعداد ردیف', $section['rows'] ?? 2, 1, 4 );
					jluxe_hb_field_text( $name, 'view_all_link', 'لینک «نمایش همه» (اختیاری)', $section['view_all_link'] ?? '' );
					break;

				case 'special_products':
					jluxe_hb_field_text( $name, 'title', 'عنوان', $section['title'] ?? 'فروش ویژه' );
					jluxe_hb_field_number( $name, 'count', 'تعداد محصول', $section['count'] ?? 10, 4, 30 );
					jluxe_hb_field_select( $name, 'category', 'دسته‌بندی محصولات حراجی', (string) ( $section['category'] ?? 0 ), array( '0' => 'همهٔ فروش‌های ویژه' ) + array_diff_key( jluxe_hb_category_options(), array( 0 => true ) ) );
					jluxe_hb_field_select(
						$name,
						'sort',
						'ترتیب نمایش',
						$section['sort'] ?? 'discount',
						array(
							'discount'   => 'بیشترین تخفیف',
							'latest'     => 'جدیدترین',
							'popularity' => 'محبوب‌ترین',
							'sales'      => 'پرفروش‌ترین',
							'price_low'  => 'ارزان‌ترین',
							'price_high' => 'گران‌ترین',
							'rating'     => 'بیشترین امتیاز',
							'rand'       => 'تصادفی',
						)
					);
					jluxe_hb_field_text( $name, 'view_all_link', 'لینک دکمه‌ی «نمایش همه» (خالی = صفحه‌ی فروشگاه، فیلترشده روی تخفیف‌دارها)', $section['view_all_link'] ?? '' );
					jluxe_hb_field_select( $name, 'hide_out_of_stock', 'ناموجودها در صفحهٔ اصلی', '1', array( '1' => 'مخفی کن (الزامی در صفحهٔ اصلی)' ) );
					echo '<p class="description">فقط محصولاتی که واقعاً تخفیف‌خورده‌ن (get_product_ids_on_sale واقعیِ ووکامرس) نشون داده می‌شن — این بخش خودش به‌صورت خودکار و پیوسته اسکرول می‌شه، با نگه‌داشتنِ ماوس/لمس روش موقتاً می‌ایسته.</p>';
					break;

				case 'banner_collage':
					$bc_layouts        = jluxe_hb_collage_desktop_layouts();
					$bc_mobile_layouts = jluxe_hb_collage_mobile_layouts();
					$bc_desktop_key    = $section['desktop_layout'] ?? 'asymmetric_5';
					if ( ! isset( $bc_layouts[ $bc_desktop_key ] ) ) {
						$bc_desktop_key = 'asymmetric_5';
					}
					$bc_mobile_key = $section['mobile_layout'] ?? 'stacked';
					if ( ! isset( $bc_mobile_layouts[ $bc_mobile_key ] ) ) {
						$bc_mobile_key = 'stacked';
					}

					jluxe_hb_field_select(
						$name,
						'width_mode',
						'حالت عرض کلاژ',
						$section['width_mode'] ?? 'full',
						array(
							'full'      => 'تمام عرض صفحه',
							'boxed1100' => 'محدود به کانتینر (۱۱۰۰px)',
							'boxed1489' => 'محدود به کانتینر (۱۴۶۲px)',
						)
					);
					jluxe_hb_field_number( $name, 'radius', 'گردی گوشه‌های بیرونی کلاژ (px)', $section['radius'] ?? 14, 0, 40 );

					$bc_desktop_options = array();
					foreach ( $bc_layouts as $bc_key => $bc_def ) {
						$bc_desktop_options[ $bc_key ] = $bc_def['label'];
					}
					jluxe_hb_field_select( $name, 'desktop_layout', 'چیدمان — دسکتاپ', $bc_desktop_key, $bc_desktop_options );
					jluxe_hb_field_select( $name, 'mobile_layout', 'چیدمان — موبایل', $bc_mobile_key, $bc_mobile_layouts );
					?>
					<p class="description">چیدمانِ دسکتاپ و موبایل مستقل است. تصویرِ موبایل برای هر اسلات جدا انتخاب می‌شود و فقط در موبایل دانلود می‌شود؛ اگر خالی باشد، srcset نسخهٔ کوچک‌ترِ تصویر دسکتاپ را می‌دهد. برای چیدمانِ «دوتا-دوتا» تصویرِ مربعِ ۶۰۰ × ۶۰۰ و برای «پشت‌سرهم» تصویرِ افقیِ حدودِ ۹۰۰ × ۵۶۰ مناسب است. تصویر دسکتاپ را با نسبتِ کادرِ چیدمانِ انتخاب‌شده آماده کنید. اسلات‌های اضافه ذخیره می‌مانند، حتی اگر فعلاً در چیدمان نمایش داده نشوند.</p>

					<?php
					$bc_current_def = $bc_layouts[ $bc_desktop_key ];
					$bc_areas_css   = '"' . implode( '" "', $bc_current_def['areas'] ) . '"';
					?>
					<div
						class="jluxe-hb-collage-preview"
						data-jluxe-collage-preview
						data-collage-layouts="<?php echo esc_attr( wp_json_encode( $bc_layouts ) ); ?>"
						style="display:grid;grid-template-columns:<?php echo esc_attr( $bc_current_def['columns'] ); ?>;grid-template-rows:<?php echo esc_attr( $bc_current_def['rows'] ); ?>;grid-template-areas:<?php echo esc_attr( $bc_areas_css ); ?>;height:<?php echo esc_attr( $bc_current_def['height'] ); ?>;gap:4px;"
					>
						<?php
						for ( $bc = 0; $bc < 5; $bc++ ) :
							$slot         = $section['slots'][ $bc ] ?? array();
							$bc_slot_area = 's' . ( $bc + 1 );
							$bc_in_use    = ( $bc + 1 ) <= $bc_current_def['slot_count'];
							?>
							<div
								class="jxc-admin-slot"
								data-slot-index="<?php echo (int) $bc; ?>"
								style="grid-area:<?php echo esc_attr( $bc_slot_area ); ?>;<?php echo $bc_in_use ? '' : 'display:none;'; ?>"
							>
								<span class="jxc-admin-slot-num"><?php echo esc_html( jluxe_fa_digits( (string) ( $bc + 1 ) ) ); ?></span>
								<?php jluxe_render_media_field( "{$name}[slots][{$bc}][image_id]", (int) ( $slot['image_id'] ?? 0 ), 'بدون تصویر' ); ?>
							</div>
						<?php endfor; ?>
					</div>

					<?php
					for ( $bc = 0; $bc < 5; $bc++ ) :
						$slot = $section['slots'][ $bc ] ?? array();
						?>
						<details class="jluxe-hb-collage-slot-details" <?php echo 0 === $bc ? 'open' : ''; ?>>
							<summary><strong><?php echo esc_html( jluxe_hb_collage_slot_label( $bc ) ); ?></strong></summary>
						<div class="jluxe-hb-banner-item">
							<label>تصویر موبایل (اختیاری — فقط در موبایل دانلود می‌شود)</label>
							<?php jluxe_render_media_field( "{$name}[slots][{$bc}][mobile_image_id]", (int) ( $slot['mobile_image_id'] ?? 0 ), 'تصویر موبایل انتخاب نشده' ); ?>
							<?php jluxe_hb_field_text( "{$name}[slots][{$bc}]", 'link', 'لینک مقصد بنر (پس‌زمینه)', $slot['link'] ?? '' ); ?>
							<?php jluxe_hb_field_select( "{$name}[slots][{$bc}]", 'image_fit', 'نحوه نمایش عکس در کادر', $slot['image_fit'] ?? 'cover', array( 'cover' => 'پر کردن کامل کادر (ممکنه برش بخوره)', 'contain' => 'نمایش کامل عکس بدون برش' ) ); ?>
							<?php jluxe_hb_field_color_alpha( "{$name}[slots][{$bc}]", 'bg', 'رنگ پس‌زمینه (پشتِ عکس/قبل از لود شدنش)', $slot['bg'] ?? '' ); ?>
							<?php jluxe_hb_field_checkbox( "{$name}[slots][{$bc}]", 'shadow', 'سایه زیر این بنر فعال باشه', ! empty( $slot['shadow'] ) ); ?>

							<div style="margin-top:10px;margin-bottom:6px;font-size:12px;font-weight:bold;">نوشته‌های روی این بنر</div>
							<div class="jluxe-repeater" data-max="6">
								<div class="jluxe-repeater-list" data-group="layers" data-group-path="<?php echo esc_attr( "slots[{$bc}][layers]" ); ?>">
									<?php
									foreach ( $slot['layers'] ?? array() as $li => $layer ) {
										jluxe_render_banner_collage_layer_fields( "{$name}[slots][{$bc}]", $li, $layer );
									}
									?>
								</div>
								<script type="text/template" class="jluxe-repeater-template"><?php jluxe_render_banner_collage_layer_fields( "{$name}[slots][{$bc}]", 0, array() ); ?></script>
								<button type="button" class="button jluxe-repeater-add">+ افزودن نوشته</button>
							</div>
						</div>
						</details>
						<?php
					endfor;
					break;

				case 'recommended_panels':
					jluxe_hb_field_text( $name, 'title', 'عنوان بخش (اختیاری)', $section['title'] ?? '' );
					echo '<p class="description">هر پنل یک کارت مستقله که کنار هم نشون داده می‌شن (۳ تا در ردیف، در دسکتاپ). محصولات هر پنل از یک دسته‌ی واقعی کشیده می‌شن؛ پنل‌های بدون دسته یا بدون محصول نمایش داده نمی‌شن.</p>';
					$rp_cat_options = jluxe_hb_category_options();
					$panels         = $section['panels'] ?? array();
					for ( $p = 0; $p < 4; $p++ ) :
						$panel = $panels[ $p ] ?? array();
						?>
						<div class="jluxe-hb-banner-item">
							<strong>پنل <?php echo esc_html( jluxe_fa_digits( $p + 1 ) ); ?></strong>
							<?php jluxe_hb_field_text( "{$name}[panels][{$p}]", 'title', 'عنوان پنل (خالی = نام دسته)', $panel['title'] ?? '' ); ?>
							<?php jluxe_hb_field_text( "{$name}[panels][{$p}]", 'subtitle', 'زیرعنوان', $panel['subtitle'] ?? '' ); ?>
							<p>
								<label>دسته‌ی ووکامرس<br />
									<select name="<?php echo esc_attr( $name ); ?>[panels][<?php echo esc_attr( (string) $p ); ?>][category]" class="jluxe-select2-search">
										<?php foreach ( $rp_cat_options as $cat_id => $cat_label ) : ?>
											<option value="<?php echo esc_attr( (string) $cat_id ); ?>"<?php selected( (int) ( $panel['category'] ?? 0 ), (int) $cat_id ); ?>><?php echo esc_html( $cat_label ); ?></option>
										<?php endforeach; ?>
									</select>
								</label>
							</p>
							<?php
							jluxe_hb_field_number( "{$name}[panels][{$p}]", 'count', 'تعداد محصول', $panel['count'] ?? 4, 2, 8 );
							jluxe_hb_field_select(
								"{$name}[panels][{$p}]",
								'sort',
								'ترتیب محصولات',
								$panel['sort'] ?? 'date',
								array(
									'date'       => 'جدیدترین',
									'rating'     => 'محبوب‌ترین (بر اساس امتیاز)',
									'popularity' => 'پرفروش‌ترین (بر اساس فروش)',
									'rand'       => 'تصادفی',
								)
							);
							echo '<p class="description">نامِ دسته خودش لینک توصیفی است؛ فلش فقط راهنمای دیداریِ همان لینک است و متن تکراری ندارد.</p>';
							jluxe_hb_field_text( "{$name}[panels][{$p}]", 'button_link', 'لینک عنوان و فلش (خالی = صفحه‌ی آرشیو دسته)', $panel['button_link'] ?? '' );
							jluxe_hb_field_color_alpha( "{$name}[panels][{$p}]", 'button_color', 'رنگ فلش', $panel['button_color'] ?? '' );
							?>
						</div>
						<?php
					endfor;
					break;

				case 'trust':
					echo '<p class="description">از همون کارت‌های مزیت فوتر استفاده می‌کنه — ویرایش در تنظیمات فوتر.</p>';
					jluxe_hb_field_text( $name, 'title', 'عنوان بخش', $section['title'] ?? '' );
					break;

				case 'cta':
					echo '<p class="description">یک بلوکِ فراخوانِ مستقل با تیتر، توضیح و پیوند؛ رنگ‌ها از پالتِ فعالِ سایت پیروی می‌کنند.</p>';
					jluxe_hb_field_text( $name, 'eyebrow', 'برچسبِ کوچک (اختیاری)', (string) ( $section['eyebrow'] ?? '' ) );
					jluxe_hb_field_text( $name, 'title', 'عنوان', (string) ( $section['title'] ?? '' ) );
					?>
					<p><label>توضیح<br />
						<textarea name="<?php echo esc_attr( $name ); ?>[content]" rows="3" class="large-text"><?php echo esc_textarea( $section['content'] ?? '' ); ?></textarea>
					</label></p>
					<?php
					jluxe_hb_field_text( $name, 'button_label', 'متنِ دکمه', (string) ( $section['button_label'] ?? '' ) );
					jluxe_hb_field_text( $name, 'button_url', 'پیوندِ دکمه', (string) ( $section['button_url'] ?? '' ) );
					jluxe_hb_field_select( $name, 'tone', 'ظاهر', (string) ( $section['tone'] ?? 'soft' ), array( 'soft' => 'روشن و ملایم', 'brand' => 'پس‌زمینهٔ رنگ اصلی' ) );
					jluxe_hb_field_select( $name, 'alignment', 'تراز', (string) ( $section['alignment'] ?? 'start' ), array( 'start' => 'راست‌چین', 'center' => 'وسط‌چین' ) );
					break;

				case 'text':
					jluxe_hb_field_text( $name, 'title', 'عنوان', $section['title'] ?? '' );
					jluxe_hb_field_richtext( $name, 'content', 'متن', $section['content'] ?? '' );
					break;

				case 'html':
					?>
					<p><label>HTML</label><br />
						<textarea name="<?php echo esc_attr( $name ); ?>[content]" rows="6" class="large-text code" dir="ltr"><?php echo esc_textarea( $section['content'] ?? '' ); ?></textarea>
					</p>
					<?php
					break;

				case 'promo_card':
				case 'icon_box':
				case 'divider':
				case 'faq_accordion':
				case 'video_embed':
				case 'stats_counter':
				case 'testimonials':
				case 'promo_strip':
				case 'product_spotlight':
				case 'shoppable_image':
					jluxe_render_builder_block_admin_fields( $name, $section, $type );
					break;

				case 'heading':
					jluxe_hb_field_text( $name, 'eyebrow', 'برچسب کوچک بالای تیتر', $section['eyebrow'] ?? '' );
					jluxe_hb_field_text( $name, 'title', 'متن تیتر', $section['title'] ?? '' );
					jluxe_hb_field_text( $name, 'subtitle', 'زیرتیتر', $section['subtitle'] ?? '' );
					jluxe_hb_field_select( $name, 'tag', 'تگ HTML', $section['tag'] ?? 'h2', array( 'h2' => 'H2', 'h3' => 'H3', 'h4' => 'H4', 'p' => 'پاراگراف' ) );
					break;
				case 'image':
					jluxe_render_media_field( $name . '[image_id]', (int) ( $section['image_id'] ?? 0 ), 'انتخاب تصویر از کتابخانهٔ رسانه' );
					jluxe_render_media_field( $name . '[mobile_image_id]', (int) ( $section['mobile_image_id'] ?? 0 ), 'تصویر موبایل (اختیاری)' );
					jluxe_hb_field_text( $name, 'alt', 'متن جایگزین تصویر', $section['alt'] ?? '' );
					jluxe_hb_field_text( $name, 'url', 'پیوند اختیاری تصویر', $section['url'] ?? '' );
					jluxe_hb_field_checkbox( $name, 'new_tab', 'بازکردن پیوند در زبانهٔ جدید', ! empty( $section['new_tab'] ), true );
					jluxe_hb_field_select( $name, 'desktop_aspect', 'نسبت دسکتاپ', $section['desktop_aspect'] ?? 'original', array( 'original' => 'اصل تصویر', '16/5' => '۱۶:۵', '16/9' => '۱۶:۹', '21/9' => '۲۱:۹', '3/1' => '۳:۱', '9/5' => '۹:۵', '4/3' => '۴:۳', '3/2' => '۳:۲', '1/1' => '۱:۱', '9/16' => '۹:۱۶', 'custom' => 'دلخواه' ) );
					echo '<div class="jluxe-hb-custom-aspect-fields" data-jluxe-custom-aspect="desktop"' . ( 'custom' === ( $section['desktop_aspect'] ?? '' ) ? '>' : ' hidden>' );
					jluxe_hb_field_number( $name, 'desktop_aspect_width', 'عرض', $section['desktop_aspect_width'] ?? 16, 1, 10000 );
					jluxe_hb_field_number( $name, 'desktop_aspect_height', 'ارتفاع', $section['desktop_aspect_height'] ?? 5, 1, 10000 );
					echo '</div>';
					jluxe_hb_field_select( $name, 'mobile_display', 'نمایش موبایل', $section['mobile_display'] ?? 'full', array( 'full' => 'کامل، بدون برش', 'crop' => 'برش با نسبت قاب' ) );
					jluxe_hb_field_select( $name, 'mobile_aspect', 'نسبت قاب موبایل', $section['mobile_aspect'] ?? '4/3', array( '16/9' => '۱۶:۹', '21/9' => '۲۱:۹', '3/1' => '۳:۱', '9/5' => '۹:۵', '4/3' => '۴:۳', '3/2' => '۳:۲', '1/1' => '۱:۱', '9/16' => '۹:۱۶', 'custom' => 'دلخواه' ) );
					echo '<div class="jluxe-hb-custom-aspect-fields" data-jluxe-custom-aspect="mobile"' . ( 'custom' === ( $section['mobile_aspect'] ?? '' ) ? '>' : ' hidden>' );
					jluxe_hb_field_number( $name, 'mobile_aspect_width', 'عرض', $section['mobile_aspect_width'] ?? 4, 1, 10000 );
					jluxe_hb_field_number( $name, 'mobile_aspect_height', 'ارتفاع', $section['mobile_aspect_height'] ?? 3, 1, 10000 );
					echo '</div>';
					jluxe_hb_field_select( $name, 'image_fit', 'جای‌گیری تصویر', $section['image_fit'] ?? 'contain', array( 'contain' => 'کامل و بدون برش', 'cover' => 'پرکردن قاب' ) );
					jluxe_hb_field_number( $name, 'max_width', 'حداکثر عرض (px؛ صفر = خودکار)', $section['max_width'] ?? 0, 0, 2000 );
					jluxe_hb_field_select( $name, 'align', 'تراز', $section['align'] ?? 'center', array( 'start' => 'راست', 'center' => 'وسط', 'end' => 'چپ' ) );
					jluxe_hb_field_number( $name, 'radius', 'گردی گوشه‌ها (px)', $section['radius'] ?? 0, 0, 100 );
					break;
				case 'button':
					jluxe_hb_field_text( $name, 'title', 'متن دکمه', $section['title'] ?? '' );
					jluxe_hb_field_text( $name, 'url', 'آدرس مقصد', $section['url'] ?? '' );
					jluxe_hb_field_checkbox( $name, 'new_tab', 'بازشدن لینک در زبانهٔ جدید', ! empty( $section['new_tab'] ), true );
					break;

				case 'spacer':
					jluxe_hb_field_number( $name, 'height', 'ارتفاع (px)', $section['height'] ?? 40, 8, 200 );
					break;
			}
			?>
			</div>
			<?php
			$normalized_design = jluxe_sanitize_homepage_section_design( $section );
			$design = $normalized_design['design'];
			$shadow_options = array( 'default' => 'پیش‌فرض پوسته', 'none' => 'بدون سایه', 'small' => 'سایه کم', 'medium' => 'سایه متوسط', 'large' => 'سایه زیاد' );
			$section_shadow = in_array( $section['section_shadow'] ?? null, array_keys( $shadow_options ), true ) ? ( $section['section_shadow'] ?? 'default' ) : 'default';
			if ( ! array_key_exists( 'section_shadow', $section ) && ! empty( $section['design_enabled'] ) && in_array( $design['shadow'] ?? null, array( 'none', 'small', 'medium', 'large' ), true ) ) { $section_shadow = $design['shadow']; }
			?>
			<div class="jvb-inspector-group" data-jb-inspector-group="style">
				<div class="jvb-inspector-group__heading"><strong>استایل</strong><button type="button" class="button" data-jb-reset-design>بازنشانی استایل این بخش</button></div>
				<?php
				jluxe_hb_field_select( $name . '[design]', 'surface_tone', 'سطح پس‌زمینه', $design['surface_tone'], array( 'transparent' => 'شفاف', 'soft' => 'ملایم', 'card' => 'کارت برجسته', 'tinted' => 'رنگی لطیف', 'glass' => 'شیشه‌ای (با fallback)' ) );
				jluxe_hb_field_checkbox( $name . '[design]', 'remove_native_border', 'حذف کامل کادر/خط دور بومی این بخش', ! empty( $design['remove_native_border'] ) );
				jluxe_hb_field_checkbox( $name . '[design]', 'remove_native_bg', 'حذف کامل پس‌زمینهٔ بومی این بخش', ! empty( $design['remove_native_bg'] ) );
				echo '<fieldset class="jvb-design-presets"><legend>پیش‌تنظیم سریع طراحی</legend><div class="jvb-design-presets__buttons">';
				foreach ( array( 'soft-minimal' => 'مینیمال روشن', 'warm-editorial' => 'گرم و تحریریه‌ای', 'midnight-glass' => 'شیشه‌ای شبانه', 'brand-card' => 'کارت برند', 'soft-gradient' => 'گرادیان لطیف' ) as $preset_key => $preset_label ) { printf( '<button type="button" class="button" data-jb-design-preset="%s">%s</button>', esc_attr( $preset_key ), esc_html( $preset_label ) ); }
				echo '</div></fieldset><p class="jvb-contrast-warning" data-jb-contrast-warning role="status" aria-live="polite">کنتراست رنگ متن را بررسی کنید.</p>';
				jluxe_hb_field_select( $name . '[design]', 'shape_divider_top', 'شکل جداکنندهٔ بالا', $design['shape_divider_top'], array( 'none'=>'بدون شکل', 'wave'=>'موج', 'curve'=>'قوس', 'angle'=>'زاویه‌دار' ) );
				jluxe_hb_field_select( $name . '[design]', 'shape_divider_bottom', 'شکل جداکنندهٔ پایین', $design['shape_divider_bottom'], array( 'none'=>'بدون شکل', 'wave'=>'موج', 'curve'=>'قوس', 'angle'=>'زاویه‌دار' ) );
				jluxe_hb_field_color_alpha( $name . '[design]', 'shape_divider_color', 'رنگ شکل جداکننده', $design['shape_divider_color'] );
				jluxe_hb_field_range( $name . '[design]', 'shape_divider_height', 'ارتفاع شکل جداکننده', $design['shape_divider_height'], 20, 120, 2, 'px' );
				jluxe_hb_field_select( $name . '[design]', 'hover_effect', 'افکت هاور سکشن/کارت', $design['hover_effect'], array( 'none' => 'بدون افکت', 'lift' => 'بالا آمدن نرم', 'glow' => 'درخشش حاشیه', 'scale' => 'بزرگ‌نمایی ملایم' ) );
				jluxe_hb_field_checkbox( $name . '[design]', 'heading_gradient', 'گرادیان روی تیترها', $design['heading_gradient'] );
				jluxe_hb_field_select( $name . '[design]', 'heading_gradient_preset', 'پالت گرادیان تیتر', $design['heading_gradient_preset'], array( 'brand' => 'رنگ برند', 'gold' => 'طلایی زرین', 'emerald' => 'زمردی مدرن', 'coral' => 'مرجانی گرم' ) );
				jluxe_hb_field_checkbox( $name . '[design]', 'button_shine', 'درخشش لطیف دکمه‌ها', $design['button_shine'] );
				jluxe_hb_field_checkbox( $name . '[design]', 'pulse_badge', 'نبض نشان‌های تبلیغاتی', $design['pulse_badge'] );
				jluxe_hb_field_select( $name . '[design]', 'background_type', 'نوع پس‌زمینه', $design['background_type'], array( 'solid' => 'رنگ ساده', 'gradient' => 'گرادیان', 'image' => 'تصویر' ) );
				echo '<div class="jvb-solid-controls" data-jb-background-panel="solid">';
				jluxe_hb_field_color_alpha( $name . '[design]', 'background', 'رنگ پس‌زمینه', $design['background'] );
				echo '</div>';
				echo '<div class="jvb-gradient-controls" data-jb-background-panel="gradient">';
				jluxe_hb_field_color_alpha( $name . '[design]', 'gradient_start', 'رنگ شروع گرادیان', $design['gradient_start'] );
				jluxe_hb_field_color_alpha( $name . '[design]', 'gradient_end', 'رنگ پایان گرادیان', $design['gradient_end'] );
				jluxe_hb_field_range( $name . '[design]', 'gradient_angle', 'زاویه گرادیان', $design['gradient_angle'], 0, 360, 1, 'deg' );
				echo '<div class="jvb-gradient-presets" role="group" aria-label="پیش‌تنظیم گرادیان">';
				foreach ( array( '#0f766e,#14b8a6,135' => 'سبز زرین', '#0f172a,#334155,120' => 'شب مخملی', '#b45309,#f59e0b,135' => 'کهربایی' ) as $preset => $caption ) { printf( '<button type="button" class="button" data-jb-gradient-preset="%s">%s</button>', esc_attr( $preset ), esc_html( $caption ) ); }
				echo '</div></div>';
				echo '<div class="jvb-image-controls" data-jb-background-panel="image">';
				$image_id = absint( $design['background_image_id'] );
				$image_src = $image_id && function_exists( 'wp_get_attachment_image_url' ) ? wp_get_attachment_image_url( $image_id, 'thumbnail' ) : '';
				$image_url = $image_id && function_exists( 'wp_get_attachment_image_url' ) ? wp_get_attachment_image_url( $image_id, 'full' ) : '';
				$image_url = is_string( $image_url ) && '' !== $image_url ? $image_url : $design['background_image'];
				printf( '<input type="hidden" name="%s[background_image_id]" value="%d" data-jb-background-id />', esc_attr( $name . '[design]' ), $image_id );
				printf( '<input type="hidden" name="%s[background_image]" value="%s" data-jb-background-url />', esc_attr( $name . '[design]' ), esc_attr( $image_url ) );
				printf( '<button type="button" class="button" data-jb-background-media>انتخاب تصویر پس‌زمینه از رسانه</button> <button type="button" class="button" data-jb-background-clear>حذف تصویر</button><img data-jb-background-thumb src="%s" alt=""%s />', esc_url( is_string( $image_src ) ? $image_src : '' ), $image_src ? '' : ' hidden' );
				jluxe_hb_field_select( $name . '[design]', 'background_size', 'اندازه تصویر', $design['background_size'], array( 'cover' => 'پوشش کامل', 'contain' => 'نمایش کامل' ) );
				jluxe_hb_field_select( $name . '[design]', 'background_position', 'موقعیت تصویر', $design['background_position'], array( 'center' => 'وسط', 'top' => 'بالا', 'bottom' => 'پایین' ) );
				jluxe_hb_field_color_alpha( $name . '[design]', 'overlay_color', 'رنگ لایه روی تصویر', $design['overlay_color'] );
				jluxe_hb_field_range( $name . '[design]', 'overlay_opacity', 'شفافیت لایه', $design['overlay_opacity'], 0, 90, 1, '%' );
				echo '</div>';
				jluxe_hb_field_color_alpha( $name . '[design]', 'text_color', 'رنگ عمومی متن', $design['text_color'] );
				jluxe_hb_field_color_alpha( $name . '[design]', 'heading_color', 'رنگ عنوان بخش', $design['heading_color'] );
				jluxe_hb_field_color_alpha( $name . '[design]', 'body_color', 'رنگ متن بدنه', $design['body_color'] );
				jluxe_hb_field_select( $name . '[design]', 'line_height', 'ارتفاع خط', (string) $design['line_height'], array( '0' => 'پیش‌فرض', '1.2' => 'فشرده', '1.35' => 'معمولی', '1.5' => 'راحت', '1.7' => 'باز', '1.9' => 'متن طولانی', '2.2' => 'خیلی باز', '2.4' => 'حداکثر' ) );
				jluxe_hb_field_select( $name . '[design]', 'border_style', 'نوع حاشیه', $design['border_style'], array( 'none' => 'بدون خط', 'solid' => 'پیوسته', 'dashed' => 'خط‌چین', 'dotted' => 'نقطه‌چین' ) );
				jluxe_hb_field_range( $name . '[design]', 'border_width', 'ضخامت حاشیه', $design['border_width'], 0, 12, 1, 'px' );
				jluxe_hb_field_color_alpha( $name . '[design]', 'border_color', 'رنگ حاشیه', $design['border_color'] );
				echo '<fieldset class="jvb-corners" data-jb-corners data-linked="true"><legend>گردی گوشه‌ها (px)</legend><button type="button" class="button-link" data-jb-link-toggle aria-pressed="true">🔗 پیوند گوشه‌ها</button><div class="jvb-corners__grid">';
				foreach ( array( 'top_right' => 'بالا-راست', 'top_left' => 'بالا-چپ', 'bottom_right' => 'پایین-راست', 'bottom_left' => 'پایین-چپ' ) as $corner => $caption ) { jluxe_hb_field_range( $name . '[design]', 'radius_sides][' . $corner, $caption, $design['radius_sides'][ $corner ], 0, 100, 1, 'px' ); }
				echo '</div></fieldset>';
				jluxe_hb_field_select( $name, 'section_shadow', 'سایهٔ مستقل بخش', $section_shadow, $shadow_options );
				if ( ! in_array( $type, array( 'heading', 'text', 'button' ), true ) ) {
					jluxe_hb_field_range( $name . '[design]', 'font_size', 'اندازه فونت بخش', $design['font_size'], 0, 64, 1, 'px' );
					jluxe_hb_field_select( $name . '[design]', 'font_weight', 'وزن فونت بخش', (string) $design['font_weight'], array( '0' => 'پیش‌فرض پوسته', '400' => '۴۰۰', '500' => '۵۰۰', '600' => '۶۰۰', '700' => '۷۰۰', '800' => '۸۰۰', '900' => '۹۰۰' ) );
				}
				if ( 'heading' === $type ) {
					jluxe_hb_field_range( $name, 'font_size', 'اندازه تیتر دسکتاپ', $section['font_size'] ?? 0, 0, 64, 1, 'px' );
					jluxe_hb_field_range( $name, 'font_size_mobile', 'اندازه تیتر موبایل', $section['font_size_mobile'] ?? 0, 0, 64, 1, 'px' );
					jluxe_hb_field_select( $name, 'font_weight', 'وزن تیتر', (string) ( $section['font_weight'] ?? '0' ), array( '0' => 'پیش‌فرض پوسته', '400' => '۴۰۰', '500' => '۵۰۰', '600' => '۶۰۰', '700' => '۷۰۰', '800' => '۸۰۰', '900' => '۹۰۰' ) );
					jluxe_hb_field_color_alpha( $name, 'title_color', 'رنگ تیتر', $section['title_color'] ?? '' );
					jluxe_hb_field_color_alpha( $name, 'subtitle_color', 'رنگ زیرتیتر', $section['subtitle_color'] ?? '' );
					jluxe_hb_field_select( $name, 'text_align', 'تراز تیتر', $section['text_align'] ?? 'start', array( 'start' => 'راست', 'center' => 'وسط', 'end' => 'چپ' ) );
					jluxe_hb_field_select( $name, 'decoration', 'خط تأکید', $section['decoration'] ?? 'none', array( 'none' => 'بدون خط', 'accent-bar' => 'خط رنگی', 'underline' => 'زیرخط' ) );
				}
				if ( 'button' === $type ) {
					jluxe_hb_field_select( $name, 'button_style', 'سبک دکمه', $section['button_style'] ?? 'primary', array( 'primary' => 'توپر اصلی', 'outline' => 'توخالی', 'soft' => 'ملایم', 'ghost' => 'متنی' ) );
					jluxe_hb_field_select( $name, 'button_size', 'اندازه', $section['button_size'] ?? 'medium', array( 'small' => 'کوچک', 'medium' => 'متوسط', 'large' => 'بزرگ', 'full' => 'تمام‌عرض' ) );
					jluxe_hb_field_color_alpha( $name, 'button_background', 'رنگ پس‌زمینه دکمه', $section['button_background'] ?? '' );
					jluxe_hb_field_color_alpha( $name, 'button_color', 'رنگ متن دکمه', $section['button_color'] ?? '' );
					jluxe_hb_field_range( $name, 'button_radius', 'گردی دکمه', $section['button_radius'] ?? 12, 0, 999, 1, 'px' );
					jluxe_hb_field_select( $name, 'button_align', 'تراز دکمه', $section['button_align'] ?? 'start', array( 'start' => 'راست', 'center' => 'وسط', 'end' => 'چپ' ) );
					jluxe_builder_icon_picker_field( $name, 'button_icon', 'آیکون', $section['button_icon'] ?? 'none', true );
				}
				if ( 'text' === $type ) {
					jluxe_hb_field_range( $name, 'font_size', 'اندازه متن', $section['font_size'] ?? 0, 0, 64, 1, 'px' );
					jluxe_hb_field_color_alpha( $name, 'text_color', 'رنگ متن', $section['text_color'] ?? '' );
					jluxe_hb_field_select( $name, 'max_width', 'حداکثر عرض خوانایی', (string) ( $section['max_width'] ?? '680' ), array( '560' => '۵۶۰px', '600' => '۶۰۰px', '640' => '۶۴۰px', '680' => '۶۸۰px', '720' => '۷۲۰px', '800' => '۸۰۰px', '960' => '۹۶۰px', 'full' => 'تمام عرض' ) );
					jluxe_hb_field_select( $name, 'text_align', 'تراز متن', $section['text_align'] ?? 'start', array( 'start' => 'راست', 'center' => 'وسط', 'end' => 'چپ' ) );
				}
			?>
			</div>
			<div class="jvb-inspector-group" data-jb-inspector-group="advanced">
				<?php
				jluxe_hb_field_text( $name, 'editor_label', 'نام دلخواه در ساختار', $section['editor_label'] ?? '' );
				jluxe_hb_field_select( $name . '[design]', 'width', 'عرض بخش', $design['width'], array( 'default' => 'پیش‌فرض', 'boxed' => 'کادر', 'full' => 'تمام عرض' ) );
				jluxe_hb_field_select( $name . '[design]', 'align', 'تراز عمومی', $design['align'], array( 'start' => 'راست', 'center' => 'وسط', 'end' => 'چپ' ) );
				jluxe_hb_render_responsive_spacing( $name . '[design]', 'padding', 'فاصلهٔ داخلی', $design );
				jluxe_hb_render_responsive_spacing( $name . '[design]', 'margin', 'فاصلهٔ خارجی', $design, true );
				jluxe_hb_field_checkbox( $name . '[design]', 'spacing_override', 'حذف فاصلهٔ پیش‌فرض پوسته (امکان صفر کردن فاصله‌ها)', ! empty( $design['spacing_override'] ) );
				jluxe_hb_field_checkbox( $name . '[design]', 'hide_desktop', 'پنهان در دسکتاپ', ! empty( $design['hide_desktop'] ) );
				jluxe_hb_field_checkbox( $name . '[design]', 'hide_tablet', 'پنهان در تبلت', ! empty( $design['hide_tablet'] ) );
				jluxe_hb_field_checkbox( $name . '[design]', 'hide_mobile', 'پنهان در موبایل', ! empty( $design['hide_mobile'] ) );
				echo '<fieldset class="jvb-schedule-fields"><legend>زمان‌بندی خودکار نمایش (اختیاری)</legend>'; foreach ( array( 'schedule_start' => 'شروع نمایش', 'schedule_end' => 'پایان نمایش' ) as $schedule_key => $schedule_label ) { $schedule_value = (string) ( $design[ $schedule_key ] ?? '' ); printf( '<label>%s <input type="datetime-local" name="%s[design][%s]" value="%s" /></label>', esc_html( $schedule_label ), esc_attr( $name ), esc_attr( $schedule_key ), esc_attr( $schedule_value ) ); if ( $schedule_value && function_exists( 'jluxe_gregorian_timestamp_to_jalali_string' ) ) { $schedule_dt = DateTimeImmutable::createFromFormat( 'Y-m-d\\TH:i', $schedule_value, function_exists( 'wp_timezone' ) ? wp_timezone() : new DateTimeZone( 'Asia/Tehran' ) ); if ( $schedule_dt ) { echo '<small>' . esc_html( jluxe_gregorian_timestamp_to_jalali_string( $schedule_dt->getTimestamp() ) ) . '</small>'; } } } echo '</fieldset>';
				jluxe_hb_field_select( $name . '[design]', 'animation', 'حرکت هنگام ورود', $design['animation'], array( 'none' => 'بدون حرکت', 'fade' => 'محو', 'fade-up' => 'محو از پایین', 'fade-down' => 'محو از بالا', 'slide-right' => 'ورود از راست', 'slide-left' => 'ورود از چپ', 'zoom' => 'بزرگ‌نمایی' ) );
				echo '<button type="button" class="button" data-jb-replay-animation>▶ تست انیمیشن روی بوم</button>';
				jluxe_hb_field_range( $name . '[design]', 'animation_duration', 'مدت انیمیشن', $design['animation_duration'], 200, 1500, 50, 'ms' );
				jluxe_hb_field_range( $name . '[design]', 'animation_delay', 'تأخیر انیمیشن', $design['animation_delay'], 0, 1500, 50, 'ms' );
				jluxe_hb_field_checkbox( $name . '[design]', 'animation_repeat', 'تکرار انیمیشن', ! empty( $design['animation_repeat'] ) );
				jluxe_hb_field_text( $name . '[design]', 'anchor', 'لنگر بدون #', $design['anchor'] );
				jluxe_hb_field_text( $name . '[design]', 'class_name', 'کلاس CSS', $design['class_name'] );
			?>
			</div>
		</div>
		</details>
	</div>
	<?php
}

function jluxe_hb_field_richtext( string $prefix, string $key, string $label, string $value ): void {
	printf( '<div class="jvb-richtext-field"><label>%s</label><div class="jvb-richtext-toolbar" role="toolbar" aria-label="قالب‌بندی متن">', esc_html( $label ) );
	foreach ( array( 'bold' => 'B', 'italic' => 'I', 'link' => 'پیوند', 'list' => 'فهرست' ) as $command => $caption ) {
		printf( '<button type="button" class="button" data-jb-richtext-command="%s" aria-label="%s">%s</button>', esc_attr( $command ), esc_attr( $caption ), esc_html( $caption ) );
	}
	printf( '</div><textarea name="%s[%s]" rows="5" class="large-text" data-jb-richtext>%s</textarea></div>', esc_attr( $prefix ), esc_attr( $key ), esc_textarea( $value ) );
}

function jluxe_hb_field_color_alpha( string $prefix, string $key, string $label, string $value ): void {
	$value = is_string( $value ) ? $value : '';
	$hex = '#ffffff'; $alpha = 100;
	if ( preg_match( '/^#([a-f0-9]{6})$/i', $value ) ) { $hex = strtolower( $value ); }
	elseif ( preg_match( '/^rgba\((\d+),(\d+),(\d+),([0-9.]+)\)$/i', $value, $m ) ) { $hex = sprintf( '#%02x%02x%02x', (int) $m[1], (int) $m[2], (int) $m[3] ); $alpha = (int) round( max( 0, min( 1, (float) $m[4] ) ) * 100 ); }
	$palette = jluxe_get_theme_settings()['colors'] ?? array();
	$swatches = array(
		'رنگ اصلی' => sanitize_hex_color( (string) ( $palette['primary'] ?? '#705522' ) ) ?: '#705522',
		'پس‌زمینه' => sanitize_hex_color( (string) ( $palette['background'] ?? '#ffffff' ) ) ?: '#ffffff',
		'رنگ متن' => sanitize_hex_color( (string) ( $palette['secondary'] ?? '#242321' ) ) ?: '#242321',
		'تیره' => '#111827',
		'سفید' => '#ffffff',
	);
	printf( '<fieldset class="jvb-color-field"><legend>%s</legend><input type="hidden" name="%s[%s]" value="%s" data-jb-color-value /><div class="jvb-color-field__controls"><label>رنگ <input type="color" value="%s" data-jb-color /></label><label>شفافیت <input type="range" min="0" max="100" value="%d" data-jb-color-alpha /><output>%d%%</output></label></div><div class="jvb-color-field__tools" role="group" aria-label="نمونه‌های رنگ">', esc_html( $label ), esc_attr( $prefix ), esc_attr( $key ), esc_attr( $value ), esc_attr( $hex ), $alpha, $alpha );
	foreach ( $swatches as $caption => $swatch ) {
		printf( '<button type="button" class="jvb-color-swatch" data-jb-color-swatch="%s" aria-label="%s" title="%s" style="--jvb-swatch:%s"></button>', esc_attr( $swatch ), esc_attr( $caption ), esc_attr( $caption ), esc_attr( $swatch ) );
	}
	echo '<button type="button" class="button-link jvb-color-clear" data-jb-color-clear>پاک کردن</button></div></fieldset>';
}

function jluxe_hb_field_range( string $prefix, string $key, string $label, $value, int $min, int $max, int $step = 1, string $unit = '' ): void {
	printf( '<p class="jvb-range-field"><label>%s <output>%s%s</output><br /><input type="range" name="%s[%s]" value="%s" min="%d" max="%d" step="%d" data-jb-range data-jb-unit="%s" /></label></p>', esc_html( $label ), esc_html( (string) $value ), esc_html( $unit ), esc_attr( $prefix ), esc_attr( $key ), esc_attr( (string) $value ), $min, $max, $step, esc_attr( $unit ) );
}

function jluxe_hb_render_responsive_spacing( string $prefix, string $kind, string $label, array $design, bool $allow_negative = false ): void {
	$groups = array( 'desktop' => 'دسکتاپ', 'tablet' => 'تبلت', 'mobile' => 'موبایل' );
	$sides = array( 'top' => 'بالا', 'right' => 'راست', 'bottom' => 'پایین', 'left' => 'چپ' );
	echo '<fieldset class="jvb-spacing" data-jb-spacing-link data-linked="true"><legend>' . esc_html( $label ) . '</legend><div class="jvb-spacing__toolbar" role="group" aria-label="دستگاه">';
	foreach ( $groups as $device => $device_label ) {
		printf( '<button type="button" class="button" data-jb-spacing-device="%s" aria-pressed="%s">%s</button>', esc_attr( $device ), 'desktop' === $device ? 'true' : 'false', esc_html( $device_label ) );
	}
	echo '<button type="button" class="button-link" data-jb-link-toggle aria-pressed="true">🔗 پیوند چهار جهت</button></div>';
	foreach ( $groups as $device => $device_label ) {
		$values = $design[ $kind . '_' . $device ] ?? array();
		printf( '<div class="jvb-spacing__device" data-jb-spacing-panel="%s"%s><strong class="screen-reader-text">%s</strong><div class="jvb-spacing__grid">', esc_attr( $device ), 'desktop' === $device ? '' : ' hidden', esc_html( $device_label ) );
		foreach ( $sides as $side => $side_label ) {
			$value = $values[ $side ] ?? 0;
			printf( '<p><label>%s (px) <input type="number" name="%s[%s_%s][%s]" value="%s" min="%d" max="500" class="small-text" data-jb-spacing-value /></label></p>', esc_html( $side_label ), esc_attr( $prefix ), esc_attr( $kind ), esc_attr( $device ), esc_attr( $side ), esc_attr( (string) $value ), $allow_negative ? -200 : 0 );
		}
		echo '</div></div>';
	}
	echo '</fieldset>';
}

function jluxe_hb_field_text( string $prefix, string $key, string $label, string $value, string $extra_class = '' ): void {
	$classes = trim( 'regular-text ' . $extra_class );
	printf(
		'<p><label>%s<br /><input type="text" name="%s[%s]" value="%s" class="%s" /></label></p>',
		esc_html( $label ),
		esc_attr( $prefix ),
		esc_attr( $key ),
		esc_attr( $value ),
		esc_attr( $classes )
	);
}

function jluxe_hb_field_number( string $prefix, string $key, string $label, $value, int $min, int $max, int $step = 1 ): void {
	printf(
		'<p><label>%s <input type="number" name="%s[%s]" value="%s" min="%d" max="%d" step="%d" class="small-text" /></label></p>',
		esc_html( $label ),
		esc_attr( $prefix ),
		esc_attr( $key ),
		esc_attr( (string) $value ),
		$min,
		$max,
		max( 1, $step )
	);
}

function jluxe_hb_field_color( string $prefix, string $key, string $label, string $value ): void {
	// نکته‌ی مهم: <input type="color"> همیشه یک مقدار می‌فرسته، حتی وقتی ادمین
	// دست نزده باشه — پس اگه اینجا یک هگزِ ثابت (مثلاً قرمزِ برندِ قدیم) رو
	// به‌عنوانِ fallback بذاریم، همون هگز با اولین ذخیره‌ی فرم (برای هر تغییرِ
	// دیگه‌ای، نه لزوماً همین فیلد) دائمی می‌شه و دیگه هیچ‌وقت با تغییرِ پالتِ
	// رنگیِ سایت هم‌رنگ نمی‌مونه (باگِ واقعیِ گزارش‌شده). به‌جاش رنگِ primary
	// زنده‌ی همین لحظه رو نشون می‌دیم — دستِ‌کم ذخیره‌های جدید با پالتِ فعلی هم‌خوان می‌مونن.
	$fallback = jluxe_get_theme_settings()['colors']['primary'] ?? '#A313B9';
	printf(
		'<p><label>%s<br /><input type="color" name="%s[%s]" value="%s" /></label></p>',
		esc_html( $label ),
		esc_attr( $prefix ),
		esc_attr( $key ),
		esc_attr( $value ?: $fallback )
	);
}

function jluxe_hb_field_checkbox( string $prefix, string $key, string $label, bool $checked, bool $include_hidden_value = false ): void {
	if ( $include_hidden_value ) {
		printf( '<input type="hidden" name="%s[%s]" value="0" />', esc_attr( $prefix ), esc_attr( $key ) );
	}
	printf(
		'<p><label><input type="checkbox" name="%s[%s]" value="1" %s /> %s</label></p>',
		esc_attr( $prefix ),
		esc_attr( $key ),
		checked( $checked, true, false ),
		esc_html( $label )
	);
}

function jluxe_hb_field_select( string $prefix, string $key, string $label, string $value, array $options ): void {
	printf( '<p><label>%s<br /><select name="%s[%s]">', esc_html( $label ), esc_attr( $prefix ), esc_attr( $key ) );
	foreach ( $options as $opt_value => $opt_label ) {
		printf( '<option value="%s"%s>%s</option>', esc_attr( $opt_value ), selected( $value, $opt_value, false ), esc_html( $opt_label ) );
	}
	echo '</select></label></p>';
}

/**
 * R91 — دکمهٔ «نمایش همه»ِ بخش‌های دسته‌بندی (قبلاً ثابت و غیرقابلِ‌ویرایش،
 * همیشه به فروشگاه). مقصد/متن/پنهان‌بودن حالا از همین‌جا تعیین می‌شود.
 */
function jluxe_render_category_view_all_fields( string $name, array $section ): void {
	$default_text = 'category_showcase' === ( $section['type'] ?? '' ) ? 'مشاهده همه' : 'نمایش همه';
	jluxe_hb_field_select(
		$name,
		'view_all_mode',
		'دکمهٔ «' . $default_text . '» به کجا برود؟',
		(string) ( $section['view_all_mode'] ?? 'categories_page' ),
		array(
			'categories_page' => 'برگهٔ همه دسته‌بندی‌ها (پیشنهادی)',
			'shop'            => 'صفحهٔ فروشگاه',
			'custom'          => 'لینکِ دلخواه',
			'hidden'          => 'دکمه نمایش داده نشود',
		)
	);
	jluxe_hb_field_text( $name, 'view_all_text', 'متنِ دکمه (خالی = «' . $default_text . '»)', (string) ( $section['view_all_text'] ?? '' ) );
	jluxe_hb_field_text( $name, 'view_all_link', 'لینکِ دلخواه (فقط برای گزینهٔ «لینکِ دلخواه»)', (string) ( $section['view_all_link'] ?? '' ) );
	$settings_url = admin_url( 'admin.php?page=jluxe-categories-page' );
	echo '<p class="description">چیدمان، آیکون‌ها و ترتیبِ دسته‌های برگهٔ «همه دسته‌بندی‌ها» در <a href="' . esc_url( $settings_url ) . '">زرین ← صفحهٔ دسته‌بندی‌ها</a> تنظیم می‌شود.</p>';
}

/**
 * لیست واقعیِ دسته‌های ووکامرس برای select بخش «دسته‌بندی‌های محصول» —
 * hide_empty=false عمداً، چون دقیقاً همون دسته‌های تازه‌ساخته‌شده‌ی بدون
 * محصول باید این‌جا قابل‌انتخاب باشن (ادمینه که تصمیم می‌گیره کدوم دسته
 * رو فیچر کنه، نه اینکه سیستم بر اساس «خالی/پر بودن» خودکار حذفشون کنه).
 */
function jluxe_hb_category_options(): array {
	$options = array( 0 => '— انتخاب دسته —' );
	if ( ! class_exists( 'WooCommerce' ) ) {
		return $options;
	}
	$terms = get_terms( array( 'taxonomy' => 'product_cat', 'hide_empty' => false ) );
	if ( is_wp_error( $terms ) ) {
		return $options;
	}
	foreach ( $terms as $term ) {
		$options[ $term->term_id ] = $term->name . ' (' . $term->count . ' محصول)';
	}
	return $options;
}

/**
 * لیست واقعیِ برندها (تاکسونومیِ product_brand، ثبت‌شده در inc/woocommerce.php)
 * برای select منبعِ «بر اساس برند» در بخش «محصولات پرفروش». مثل دسته‌ها،
 * hide_empty=false — برند تازه‌ساخته‌شده‌ی بدون محصول هم قابل‌انتخابه.
 */
function jluxe_hb_brand_options(): array {
	$options = array( 0 => '— انتخاب برند —' );
	if ( ! taxonomy_exists( 'product_brand' ) ) {
		return $options;
	}
	$terms = get_terms( array( 'taxonomy' => 'product_brand', 'hide_empty' => false ) );
	if ( is_wp_error( $terms ) ) {
		return $options;
	}
	foreach ( $terms as $term ) {
		$options[ $term->term_id ] = $term->name . ' (' . $term->count . ' محصول)';
	}
	return $options;
}

function jluxe_render_tabbed_products_tab_fields( string $name, int $index, array $tab, array $cat_options ): void {
	$prefix = "{$name}[tabs][{$index}]";
	?>
	<div class="jluxe-repeater-item">
		<div class="jluxe-repeater-item-head">
			<span class="jluxe-repeater-handle dashicons dashicons-menu"></span>
			<span>زبانه <span class="jluxe-repeater-index"><?php echo esc_html( jluxe_fa_digits( $index + 1 ) ); ?></span></span>
			<a href="#" class="jluxe-repeater-remove" title="حذف">✕</a>
		</div>
		<?php jluxe_hb_field_select( $prefix, 'category', 'دسته‌بندی محصول', (string) ( $tab['category'] ?? 0 ), $cat_options ); ?>
		<?php jluxe_hb_field_text( $prefix, 'label', 'عنوان زبانه (خالی = نام دسته)', (string) ( $tab['label'] ?? '' ) ); ?>
		<?php
		jluxe_hb_field_select(
			$prefix,
			'query',
			'مرتب‌سازی محصولات زبانه',
			(string) ( $tab['query'] ?? 'newest' ),
			array(
				'newest'     => 'جدیدترین',
				'bestseller' => 'پرفروش‌ترین',
				'sale'       => 'تخفیف‌دار',
				'featured'   => 'ویژه (ستاره‌دار)',
				'rating'     => 'بیشترین امتیاز',
			)
		);
		?>
		<?php jluxe_hb_field_text( $prefix, 'view_all_link', 'لینک «مشاهده همه» (اختیاری)', (string) ( $tab['view_all_link'] ?? '' ) ); ?>
	</div>
	<?php
}

/**
 * یک ردیفِ repeater برای بخش «دسته‌بندی‌های محصول» — هم برای رندر ردیف‌های
 * موجود (SSR loop) و هم برای <script class="jluxe-repeater-template"> که
 * JS موقع کلیک «افزودن» کپی می‌کنه؛ برای همین یک تابع مشترکه، نه کد تکراری.
 */
function jluxe_render_category_grid_item_fields( string $name, int $index, array $item, array $cat_options ): void {
	?>
	<div class="jluxe-repeater-item">
		<div class="jluxe-repeater-item-head">
			<span class="jluxe-repeater-handle dashicons dashicons-menu"></span>
			<span>دسته‌بندی <span class="jluxe-repeater-index"><?php echo esc_html( jluxe_fa_digits( $index + 1 ) ); ?></span></span>
			<a href="#" class="jluxe-repeater-remove" title="حذف">✕</a>
		</div>
		<div class="jluxe-repeater-row">
			<?php jluxe_hb_field_select( "{$name}[items][{$index}]", 'term_id', 'دسته‌ی ووکامرس', (string) ( $item['term_id'] ?? 0 ), $cat_options ); ?>
			<?php jluxe_hb_field_text( "{$name}[items][{$index}]", 'display_name', 'نام نمایشی (اختیاری)', (string) ( $item['display_name'] ?? '' ) ); ?>
			<div>
				<label>تصویر (اختیاری — خالی = تصویر خودِ دسته)</label>
				<?php jluxe_render_media_field( "{$name}[items][{$index}][image_id]", (int) ( $item['image_id'] ?? 0 ), 'از تصویر خودِ دسته استفاده می‌شه' ); ?>
			</div>
		</div>
	</div>
	<?php
}

/**
 * یک ردیف برای «دسته‌بندی‌های ویژه»: یا دستهٔ محصول با لینک خودکار،
 * یا تصویر دلخواه با لینک اختیاری. فرم عمداً فقط کنترل‌های لازم را نشان می‌دهد.
 */
function jluxe_render_category_showcase_item_fields( string $name, int $index, array $item, array $cat_options ): void {
	$prefix = "{$name}[items][{$index}]";
	$mode   = 'image' === ( $item['mode'] ?? '' ) ? 'image' : 'category';
	?>
	<div class="jluxe-repeater-item jluxe-category-showcase-item">
		<div class="jluxe-repeater-item-head">
			<span class="jluxe-repeater-handle dashicons dashicons-menu"></span>
			<span>آیتم <span class="jluxe-repeater-index"><?php echo esc_html( jluxe_fa_digits( $index + 1 ) ); ?></span></span>
			<a href="#" class="jluxe-repeater-remove" title="حذف">✕</a>
		</div>
		<?php jluxe_hb_field_select( $prefix, 'mode', 'محتوای آیتم', $mode, array( 'category' => 'دسته‌بندی محصول', 'image' => 'تصویر دلخواه + لینک' ) ); ?>
		<div data-showcase-mode="category"<?php echo 'category' === $mode ? '' : ' style="display:none" aria-hidden="true"'; ?>>
			<?php jluxe_hb_field_select( $prefix, 'term_id', 'دستهٔ محصول', (string) ( $item['term_id'] ?? 0 ), $cat_options ); ?>
		</div>
		<div>
			<label>تصویر (برای تصویر دلخواه لازم؛ برای دسته اختیاری)</label>
			<?php jluxe_render_media_field( "{$prefix}[image_id]", (int) ( $item['image_id'] ?? 0 ), 'برای تصویر دلخواه، تصویری انتخاب کنید', 'medium', '90px', 'image' ); ?>
		</div>
		<?php jluxe_hb_field_text( $prefix, 'display_name', 'عنوان زیر تصویر (اختیاری)', (string) ( $item['display_name'] ?? '' ) ); ?>
		<div data-showcase-mode="image"<?php echo 'image' === $mode ? '' : ' style="display:none" aria-hidden="true"'; ?>>
			<?php jluxe_hb_field_text( $prefix, 'link', 'لینک مقصد (اختیاری)', (string) ( $item['link'] ?? '' ) ); ?>
		</div>
	</div>
	<?php
}

/**
 * یک ردیفِ repeater برای اسلاید هیرو — عکس دسکتاپ (اجباری) + عکس موبایل
 * (اختیاری، جدا) + نوشته/دکمه/محل/رنگ/لینک. هم برای ردیف‌های موجود (SSR
 * loop) و هم برای <script class="jluxe-repeater-template">.
 */
function jluxe_render_hero_item_fields( string $name, int $index, array $item ): void {
	?>
	<div class="jluxe-repeater-item">
		<div class="jluxe-repeater-item-head">
			<span class="jluxe-repeater-handle dashicons dashicons-menu"></span>
			<span>اسلاید <span class="jluxe-repeater-index"><?php echo esc_html( jluxe_fa_digits( $index + 1 ) ); ?></span></span>
			<a href="#" class="jluxe-repeater-remove" title="حذف">✕</a>
		</div>
		<div class="jluxe-repeater-row">
			<div>
				<label>عکس دسکتاپ (اجباری)</label>
				<?php jluxe_render_media_field( "{$name}[items][{$index}][image_id]", (int) ( $item['image_id'] ?? 0 ), 'تصویری انتخاب نشده' ); ?>
			</div>
			<div>
				<label>عکس موبایل (اختیاری — پیشنهاد: ۹۰۰ × ۱۲۰۰؛ در موبایل فقط همین تصویر دانلود می‌شود)</label>
				<?php jluxe_render_media_field( "{$name}[items][{$index}][mobile_image_id]", (int) ( $item['mobile_image_id'] ?? 0 ), 'از عکس دسکتاپ استفاده می‌شه' ); ?>
			</div>
		</div>
		<?php jluxe_hb_field_text( "{$name}[items][{$index}]", 'title', 'عنوان (اختیاری)', $item['title'] ?? '' ); ?>
		<?php jluxe_hb_field_text( "{$name}[items][{$index}]", 'subtitle', 'زیرعنوان (اختیاری)', $item['subtitle'] ?? '' ); ?>
		<?php
		$legacy_position = in_array( $item['content_position'] ?? '', array( 'start', 'center', 'end' ), true ) ? $item['content_position'] : 'start';
		$hero_prefix = "{$name}[items][{$index}]";
		jluxe_hb_field_select( $hero_prefix, 'content_position', 'جایگاه افقی قدیمی (برای سازگاری)', $legacy_position, array( 'start' => 'راست', 'center' => 'وسط', 'end' => 'چپ' ) );
		?>
		<fieldset class="jluxe-hero-content-position">
			<legend><strong>جایگاه متن و دکمه — دسکتاپ</strong></legend>
			<?php jluxe_hb_field_select( $hero_prefix, 'content_x_desktop', 'جایگاه افقی (شروع = راست)', $item['content_x_desktop'] ?? $legacy_position, array( 'start' => 'راست', 'center' => 'وسط', 'end' => 'چپ' ) ); ?>
			<?php jluxe_hb_field_select( $hero_prefix, 'content_y_desktop', 'جایگاه عمودی', $item['content_y_desktop'] ?? 'center', array( 'top' => 'بالا', 'center' => 'وسط', 'bottom' => 'پایین' ) ); ?>
			<?php jluxe_hb_field_number( $hero_prefix, 'offset_x_desktop', 'فاصلهٔ افقی از لبه (٪)', $item['offset_x_desktop'] ?? 3, 0, 40 ); ?>
			<?php jluxe_hb_field_number( $hero_prefix, 'offset_y_desktop', 'فاصلهٔ عمودی از لبه (٪)', $item['offset_y_desktop'] ?? 0, 0, 40 ); ?>
		</fieldset>
		<fieldset class="jluxe-hero-content-position">
			<legend><strong>جایگاه متن و دکمه — موبایل</strong></legend>
			<?php jluxe_hb_field_select( $hero_prefix, 'content_x_mobile', 'جایگاه افقی (شروع = راست)', $item['content_x_mobile'] ?? $legacy_position, array( 'start' => 'راست', 'center' => 'وسط', 'end' => 'چپ' ) ); ?>
			<?php jluxe_hb_field_select( $hero_prefix, 'content_y_mobile', 'جایگاه عمودی', $item['content_y_mobile'] ?? 'center', array( 'top' => 'بالا', 'center' => 'وسط', 'bottom' => 'پایین' ) ); ?>
			<?php jluxe_hb_field_number( $hero_prefix, 'offset_x_mobile', 'فاصلهٔ افقی از لبه (٪)', $item['offset_x_mobile'] ?? 6, 0, 40 ); ?>
			<?php jluxe_hb_field_number( $hero_prefix, 'offset_y_mobile', 'فاصلهٔ عمودی از لبه (٪)', $item['offset_y_mobile'] ?? 0, 0, 40 ); ?>
		</fieldset>
		<?php jluxe_hb_field_select( $hero_prefix, 'button_align', 'چیدمان دکمه', $item['button_align'] ?? 'same', array( 'same' => 'هم‌راستا با متن', 'start' => 'راست', 'center' => 'وسط', 'end' => 'چپ' ) ); ?>
		<?php jluxe_hb_field_number( $hero_prefix, 'overlay_opacity', 'شدت لایهٔ تیرهٔ خوانایی (٪)', $item['overlay_opacity'] ?? 70, 0, 80 ); ?>
		<?php jluxe_hb_field_text( $hero_prefix, 'button', 'متن دکمه (اختیاری)', $item['button'] ?? '' ); ?>
		<?php jluxe_hb_field_color_alpha( $hero_prefix, 'button_color', 'رنگ دکمه', $item['button_color'] ?? '' ); ?>
		<?php jluxe_hb_field_color_alpha( $hero_prefix, 'button_text_color', 'رنگ متن دکمه (اختیاری)', $item['button_text_color'] ?? '' ); ?>
		<?php jluxe_hb_field_text( $hero_prefix, 'link', 'لینک (اختیاری)', $item['link'] ?? '' ); ?>
	</div>
	<?php
}

/**
 * برچسبِ فارسیِ هر یک از ۵ اسلاتِ ثابتِ «کلاژ بنر» — مطابق موقعیتِ واقعیشون
 * توی چیدمان (jluxe_render_homepage_banner_collage پایین‌تر): دو مربعیِ
 * کوچک، دو افقیِ بزرگ (همه داخلِ گریدِ اصلی)، و یک عمودیِ کناری.
 */
function jluxe_hb_collage_slot_label( int $index ): string {
	$labels = array(
		0 => 'بنر ۱ (مربعی کوچک)',
		1 => 'بنر ۲ (افقی بزرگ)',
		2 => 'بنر ۳ (افقی بزرگ)',
		3 => 'بنر ۴ (مربعی کوچک)',
		4 => 'بنر ۵ (عمودی کناری)',
	);
	return $labels[ $index ] ?? ( 'بنر ' . jluxe_fa_digits( (string) ( $index + 1 ) ) );
}

/**
 * یک ردیفِ repeater برای «نوشته‌ی روی عکس» در اسلاتِ کلاژ بنر — هم برای
 * ردیف‌های موجود (SSR loop) و هم برای <script class="jluxe-repeater-template">.
 * موقعیت/اندازه‌ی فونت برای دسکتاپ و موبایل کاملاً جدا ذخیره می‌شه، دقیقاً
 * طبق طرحِ مرجعی که کاربر فرستاد («این دو تا کاملاً مستقل از هم ذخیره میشن»).
 */
function jluxe_render_banner_collage_layer_fields( string $prefix, int $index, array $layer ): void {
	?>
	<div class="jluxe-repeater-item">
		<div class="jluxe-repeater-item-head">
			<span class="jluxe-repeater-handle dashicons dashicons-menu"></span>
			<span>نوشته <span class="jluxe-repeater-index"><?php echo esc_html( jluxe_fa_digits( $index + 1 ) ); ?></span></span>
			<a href="#" class="jluxe-repeater-remove" title="حذف">✕</a>
		</div>
		<?php jluxe_hb_field_text( "{$prefix}[layers][{$index}]", 'text', 'متن (خالی بذاری، نمایش داده نمی‌شه)', $layer['text'] ?? '' ); ?>
		<?php jluxe_hb_field_text( "{$prefix}[layers][{$index}]", 'link', 'لینک مخصوص این نوشته (اختیاری)', $layer['link'] ?? '' ); ?>
		<div class="jluxe-repeater-row">
			<?php jluxe_hb_field_color_alpha( "{$prefix}[layers][{$index}]", 'color', 'رنگ نوشته', $layer['color'] ?? '' ); ?>
			<div>
				<?php jluxe_hb_field_checkbox( "{$prefix}[layers][{$index}]", 'bold', 'بولد', ! array_key_exists( 'bold', $layer ) || ! empty( $layer['bold'] ) ); ?>
				<?php jluxe_hb_field_checkbox( "{$prefix}[layers][{$index}]", 'as_button', 'حالت کپسول (پس‌زمینه‌ی سفید)', ! empty( $layer['as_button'] ) ); ?>
				<?php jluxe_hb_field_checkbox( "{$prefix}[layers][{$index}]", 'nowrap', 'بدون شکستن به دو خط', ! array_key_exists( 'nowrap', $layer ) || ! empty( $layer['nowrap'] ) ); ?>
				<?php jluxe_hb_field_checkbox( "{$prefix}[layers][{$index}]", 'hide_mobile', 'حذف کامل توی موبایل', ! empty( $layer['hide_mobile'] ) ); ?>
			</div>
		</div>
		<div class="jluxe-repeater-row">
			<div>
				<strong style="display:block;font-size:11px;margin-bottom:4px;">موقعیت/اندازه — دسکتاپ</strong>
				<?php jluxe_hb_field_number( "{$prefix}[layers][{$index}]", 'desktop_x', 'X (٪ از راست)', $layer['desktop_x'] ?? 50, 0, 100 ); ?>
				<?php jluxe_hb_field_number( "{$prefix}[layers][{$index}]", 'desktop_y', 'Y (٪ از بالا)', $layer['desktop_y'] ?? 82, 0, 100 ); ?>
				<?php jluxe_hb_field_number( "{$prefix}[layers][{$index}]", 'desktop_font_size', 'اندازه فونت (px)', $layer['desktop_font_size'] ?? 20, 10, 48 ); ?>
			</div>
			<div>
				<strong style="display:block;font-size:11px;margin-bottom:4px;">موقعیت/اندازه — موبایل</strong>
				<?php jluxe_hb_field_number( "{$prefix}[layers][{$index}]", 'mobile_x', 'X (٪ از راست)', $layer['mobile_x'] ?? 50, 0, 100 ); ?>
				<?php jluxe_hb_field_number( "{$prefix}[layers][{$index}]", 'mobile_y', 'Y (٪ از بالا)', $layer['mobile_y'] ?? 82, 0, 100 ); ?>
				<?php jluxe_hb_field_number( "{$prefix}[layers][{$index}]", 'mobile_font_size', 'اندازه فونت (px)', $layer['mobile_font_size'] ?? 18, 10, 48 ); ?>
			</div>
		</div>
	</div>
	<?php
}

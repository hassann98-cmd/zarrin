<?php
/**
 * Site header.
 */
?><!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<?php jluxe_render_announcement_bar(); ?>

<?php
/*
 * باگِ واقعیِ گزارش‌شده («قرار بود اسکلت داشته باشیم، الان فقط یک حلقه‌ی
 * چرخان داریم»): این لودرِ تمام‌صفحه (حلقه‌ی چرخان روی یک پردهٔ کاملاً
 * تیره‌کنندهٔ صفحه، z-index:9999) دقیقاً همون چیزی بود که جلوی دیده‌شدنِ
 * اسکلتِ واقعی رو می‌گرفت: assets/js/img-skeleton.js از قبل یک
 * شیمر/اسکلتِ per-image واقعی و سراسری (رو تک‌تکِ عکس‌های کل سایت) داره،
 * ولی چون این پردهٔ تمام‌صفحه تا لحظهٔ window.load (یعنی دقیقاً همون
 * لحظه‌ای که همهٔ عکس‌ها هم لود شدن) کل صفحه رو می‌پوشوند، کاربر هیچ‌وقت
 * فرصتِ دیدنِ اون شیمرهای تدریجی رو نداشت — فقط یک حلقهٔ چرخانِ یکنواخت
 * می‌دید و بعد یهو همه‌چیز کامل ظاهر می‌شد. با حذفِ همین پرده، محتوای
 * سرور-رندرشده بلافاصله دیده می‌شه و همون سیستمِ اسکلتِ per-image
 * (globals.css: img:not(.jluxe-img-loaded)) به‌جای این حلقه، به‌صورتِ
 * طبیعی برای هر عکس تا لودشدنش نمایان می‌مونه.
 */
?>

<?php /* Theme-colored translucent surface; keep header controls and navigation as separate rows. */ ?>
<a class="jluxe-skip-link" href="#primary">پرش به محتوای اصلی</a>
<?php
$jluxe_header_inline_styles = array();
foreach ( array( 'background_color' => '--jluxe-header-background', 'text_color' => '--jluxe-header-text', 'nav_background_color' => '--jluxe-header-nav-background', 'nav_text_color' => '--jluxe-header-nav-text', 'nav_hover_color' => '--jluxe-header-nav-hover' ) as $jluxe_header_color_key => $jluxe_header_css_var ) {
	$jluxe_header_color = function_exists( 'jluxe_get_setting' ) ? jluxe_get_setting( 'header.' . $jluxe_header_color_key, '' ) : '';
	$jluxe_header_color = function_exists( 'jluxe_sanitize_visual_builder_color' ) ? jluxe_sanitize_visual_builder_color( $jluxe_header_color ) : '';
	if ( '' !== $jluxe_header_color ) { $jluxe_header_inline_styles[] = $jluxe_header_css_var . ':' . $jluxe_header_color; }
}
?>
<header id="masthead" class="site-header" data-jluxe-header-variant="<?php echo esc_attr( ( function_exists( 'jluxe_get_setting' ) && 'premium' === jluxe_get_setting( 'header.variant', 'current' ) ) ? 'premium' : 'current' ); ?>"<?php echo $jluxe_header_inline_styles ? ' style="' . esc_attr( implode( ';', $jluxe_header_inline_styles ) ) . '"' : ''; ?>>
	<?php /* Native sticky keeps the action row in document flow; the navigation row scrolls beneath it. */ ?>
	<?php
	// header.sticky (JLuxe Theme → هدر) — وقتی خاموشه، ردیف اول یک بلوک عادی
	// (static) می‌مونه، بدون fixed/spacer. پیش‌فرض روشنه (رفتار فعلی، بدون تغییر).
	$jluxe_header_settings = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings()['header'] : array( 'sticky' => true );
	$jluxe_header_sticky   = ! empty( $jluxe_header_settings['sticky'] );
	$jluxe_header_has_mobile_search = ! empty( $jluxe_header_settings['show_search_mobile'] ?? true );
	?>
	<?php
	/*
	 * Position:sticky keeps this row in document flow. Its top offset comes from
	 * the admin bar and visible sticky announcement CSS tokens; no spacer/scroll JS.
	 * The header root becomes display:contents only while this row is sticky so
	 * existing #masthead navigation and category-panel selectors remain intact.
	 */
	?>
	<?php
	/*
	 * ترتیب موبایل در RTL با Flex حفظ می‌شود؛ جستجو فضای آزاد می‌گیرد و کنترل‌های
	 * فعال بدون track خالی کنار لوگو قرار می‌گیرند.
	 */
	?>
	<div class="<?php echo $jluxe_header_sticky ? 'z-40 jluxe-header-bar-sticky' : 'relative'; ?> jluxe-header-bar border-b border-border bg-surface/60 shadow-sm backdrop-blur-xl">
		<div class="jluxe-header-row mx-auto grid h-[72px] max-w-[1320px] items-center px-4 md:h-[90px]">
			<?php /* The logo island owns its home link; this wrapper remains non-interactive for valid nested markup. */ ?>
			<span class="site-title shrink-0" data-jluxe-island="header-logo" data-jluxe-header-grid="logo" data-jluxe-keep-ssr>
				<a class="jluxe-header-logo-link" href="<?php echo esc_url( home_url( '/' ) ); ?>" aria-label="<?php echo esc_attr( get_bloginfo( 'name' ) ); ?> — صفحهٔ اصلی">
				<?php
				$jluxe_header_logo        = function_exists( 'jluxe_get_logo_image_data' ) ? jluxe_get_logo_image_data() : array();
				$jluxe_header_mobile_logo = function_exists( 'jluxe_get_mobile_logo_image_data' ) ? jluxe_get_mobile_logo_image_data() : array();
				$jluxe_header_desktop_src = $jluxe_header_logo['src'] ?? '';
				$jluxe_header_mobile_src  = $jluxe_header_mobile_logo['src'] ?? $jluxe_header_desktop_src;
				$jluxe_header_desktop_srcset = ! empty( $jluxe_header_logo['srcset'] ) ? $jluxe_header_logo['srcset'] : $jluxe_header_desktop_src;
				$jluxe_header_desktop_sizes  = ! empty( $jluxe_header_logo['sizes'] ) ? $jluxe_header_logo['sizes'] : '240px';
				if ( '' !== $jluxe_header_mobile_src || '' !== $jluxe_header_desktop_src ) :
					$jluxe_header_mobile_src = '' !== $jluxe_header_mobile_src ? $jluxe_header_mobile_src : $jluxe_header_desktop_src;
					$jluxe_header_desktop_src = '' !== $jluxe_header_desktop_src ? $jluxe_header_desktop_src : $jluxe_header_mobile_src;
				?>
				<picture>
					<source media="(min-width: 768px)" srcset="<?php echo esc_attr( $jluxe_header_desktop_srcset ); ?>" sizes="<?php echo esc_attr( $jluxe_header_desktop_sizes ); ?>" />
					<img src="<?php echo esc_url( $jluxe_header_mobile_src ); ?>"<?php echo function_exists( 'jluxe_responsive_image_attributes' ) ? jluxe_responsive_image_attributes( $jluxe_header_mobile_logo ) : ''; ?> <?php if ( ! empty( $jluxe_header_mobile_logo['width'] ?? $jluxe_header_logo['width'] ?? 0 ) ) : ?>width="<?php echo absint( $jluxe_header_mobile_logo['width'] ?? $jluxe_header_logo['width'] ); ?>"<?php endif; ?> <?php if ( ! empty( $jluxe_header_mobile_logo['height'] ?? $jluxe_header_logo['height'] ?? 0 ) ) : ?>height="<?php echo absint( $jluxe_header_mobile_logo['height'] ?? $jluxe_header_logo['height'] ); ?>"<?php endif; ?> alt="<?php echo esc_attr( get_bloginfo( 'name' ) ); ?>" data-no-lazy="1" data-jluxe-no-skeleton="1" />
				</picture>
				<?php else : echo esc_html( get_bloginfo( 'name' ) ); endif; ?>
				</a>
			</span>
			<?php if ( $jluxe_header_has_mobile_search ) : ?>
				<div class="md:hidden" data-jluxe-island="header-mobile-search" data-jluxe-header-grid="search"></div>
			<?php endif; ?>
			<div data-jluxe-island="header-actions"></div>
		</div>
		<div data-jluxe-island="mini-cart"></div>
		<div data-jluxe-island="category-drawer"></div>
	</div>
	<div class="hidden border-t border-transparent border-b border-border/50 md:block">
		<nav class="mx-auto flex h-16 max-w-[1320px] items-center gap-6 px-4 text-body">
			<?php
			/*
			 * دسته‌بندی‌ها به‌صورت مگامنو (island) — لینک اصلیش سمت سرور رندر می‌شه (R93b: برگهٔ «همه دسته‌بندی‌ها»، وگرنه فروشگاه)
			 * تا قبل از اجرای JS هم کار کنه، پنل کشویی فقط enhancement روی هاوره.
			 *
			 * ساختار ۶ آیتمِ سطح اول («صفحات راهنما» و «درباره جهیزیه لوکس» به‌صورت
			 * زیرمنوی کشویی) دقیقاً مطابق منوی واقعیِ فعلیِ jluxe.ir — بررسی‌شده زنده،
			 * نه حدسی. قبلاً این‌ها به‌صورت ۱۱ لینک تخت (flat) اضافه شده بودن که هم با
			 * ساختار واقعی سایت فرق داشت هم باعث overflow-x-auto روی nav شده بود؛
			 * چون پنل مگامنوی «دسته‌بندی‌ها» یک absolute با عرض ۱۱۸۰px هست، هر
			 * overflow روی nav (که ancestor یاش هست) این پنل رو کلیپ/مخفی می‌کنه —
			 * دقیقاً همون باگی که کاربر گزارش داد («مگامنو زیر صفحات باز می‌شه»).
			 * با برگشت به ۶ آیتم، دیگه نیازی به overflow-x-auto نیست و این باگ هم حل می‌شه.
			 */
			$jluxe_chevron = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="jluxe-header-categories-chevron" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
			$jluxe_categories_menu_settings = function_exists( 'jluxe_categories_mega_menu_config' ) ? jluxe_categories_mega_menu_config() : array(
				'icon_markup' => '',
				'open_mode' => 'hover',
				'trigger_effect' => 'lift',
				'panel_effect' => 'fade',
			);
			$jluxe_categories_menu_style = function_exists( 'jluxe_categories_mega_menu_style' ) ? jluxe_categories_mega_menu_style( $jluxe_categories_menu_settings ) : '';
			$jluxe_nav_items = function_exists( 'jluxe_get_setting' ) ? jluxe_get_setting( 'header_nav.items', array() ) : array();
			?>
			<div id="jluxe-header-categories-menu" class="jluxe-header-categories-menu" data-jluxe-island="mega-menu" data-open-mode="<?php echo esc_attr( $jluxe_categories_menu_settings['open_mode'] ); ?>" data-trigger-effect="<?php echo esc_attr( $jluxe_categories_menu_settings['trigger_effect'] ); ?>" data-panel-effect="<?php echo esc_attr( $jluxe_categories_menu_settings['panel_effect'] ); ?>" style="<?php echo esc_attr( $jluxe_categories_menu_style ); ?>"><a href="<?php echo esc_url( function_exists( 'jluxe_header_categories_url' ) ? jluxe_header_categories_url() : jluxe_shop_url() ); ?>" class="jluxe-header-categories-trigger" aria-haspopup="true" aria-controls="jluxe-header-categories-panel"><?php if ( ! empty( $jluxe_categories_menu_settings['icon_markup'] ) ) : ?><span class="jluxe-header-categories-icon" aria-hidden="true"><?php echo $jluxe_categories_menu_settings['icon_markup']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- آیکون از whitelist یا SVG پاک‌سازی‌شده ساخته شده است. ?></span><?php endif; ?><span class="jluxe-header-categories-label">دسته‌بندی‌ها</span><span class="jluxe-header-categories-chevron-wrap" aria-hidden="true"><?php echo $jluxe_chevron; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span></a></div>

			<?php
			/*
			 * کدِ SVG سفارشی (اگه ادمین برای این آیتم تعریف کرده باشه، از
			 * jluxe_sanitize_svg_markup سالم‌سازی و ذخیره شده) به آیکونِ
			 * ثابتِ jluxe_nav_icon_svg اولویت داره — بسته‌بندیِ span با
			 * [&>svg]:size-full باعث می‌شه اندازه‌ی خودِ SVG (هرچی که باشه)
			 * با اندازه‌ی استانداردِ آیکون‌های دیگه یکی بشه.
			 */
			?>
			<?php foreach ( $jluxe_nav_items as $jluxe_item ) :
				$jluxe_icon = ! empty( $jluxe_item['svg'] )
					? '<span class="inline-flex size-4 shrink-0 [&>svg]:size-full">' . $jluxe_item['svg'] . '</span>'
					: jluxe_nav_icon_svg( $jluxe_item['icon'] ?? '', 'size-4' );
				if ( empty( $jluxe_item['children'] ) ) : ?>
					<a href="<?php echo esc_url( jluxe_resolve_site_link( $jluxe_item['url'] ?: '#' ) ); ?>" class="flex shrink-0 items-center gap-1.5 text-text-secondary transition-colors hover:text-foreground">
						<?php echo $jluxe_icon; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
						<?php echo esc_html( $jluxe_item['label'] ); ?>
					</a>
				<?php else : ?>
					<div class="group relative">
						<a href="<?php echo esc_url( jluxe_resolve_site_link( $jluxe_item['url'] ?: '#' ) ); ?>" class="flex shrink-0 items-center gap-1.5 text-text-secondary transition-colors hover:text-foreground">
							<?php echo $jluxe_icon; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
							<?php echo esc_html( $jluxe_item['label'] ); ?>
							<?php echo $jluxe_chevron; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
						</a>
						<div class="jluxe-header-submenu invisible absolute start-0 top-full z-40 min-w-[240px] rounded-xl border border-border bg-surface/95 py-2 opacity-0 shadow-lg backdrop-blur-xl transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
							<?php foreach ( $jluxe_item['children'] as $jluxe_child ) :
								$jluxe_child_icon = ! empty( $jluxe_child['svg'] )
									? '<span class="inline-flex size-4 shrink-0 [&>svg]:size-full">' . $jluxe_child['svg'] . '</span>'
									: jluxe_nav_icon_svg( $jluxe_child['icon'] ?? '', 'size-4' );
								?>
								<a href="<?php echo esc_url( jluxe_resolve_site_link( $jluxe_child['url'] ?: '#' ) ); ?>" class="flex items-center gap-1.5 px-4 py-2 text-small text-text-secondary transition-colors hover:bg-muted hover:text-primary">
									<?php echo $jluxe_child_icon; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
									<?php echo esc_html( $jluxe_child['label'] ); ?>
								</a>
							<?php endforeach; ?>
						</div>
					</div>
				<?php endif;
			endforeach; ?>
		</nav>
	</div>
</header>

<?php
/**
 * Site footer.
 */
?>
	<?php
	/*
	 * R88 — پوستهٔ فوتر سمتِ سرور. ستونِ «نمادهای سایت» مستقیم همین‌جا، داخلِ
	 * گریدِ اصلی و جلوی «شرکت»، چاپ می‌شود (تا <script> رسمیِ اینماد هنگامِ پارسِ
	 * HTML اجرا شود و بدونِ JS هم دیده شود). آیلندِ React فقط محتوای خودش را با
	 * portal در سه جایگاهِ data-jluxe-footer-slot می‌گذارد — هیچ جابه‌جاییِ DOM،
	 * polling یا MutationObserver در کار نیست (پیش‌تر بود: R87 همین را پیدا کرد).
	 */
	$jluxe_render_site_footer = jluxe_should_render_site_footer();
	if ( $jluxe_render_site_footer ) :
		$jluxe_footer_bg      = jluxe_footer_background_style();
		$jluxe_footer_variant = 'premium' === jluxe_get_setting( 'footer.variant', 'current' ) ? 'premium' : 'current';
		$jluxe_footer_colors = jluxe_get_theme_settings()['footer'] ?? array();
		$jluxe_footer_style_parts = array_filter( array( $jluxe_footer_bg,
			! empty( $jluxe_footer_colors['text_color'] ) ? '--jluxe-footer-text:' . jluxe_sanitize_visual_builder_color( (string) $jluxe_footer_colors['text_color'] ) . ';' : '',
			! empty( $jluxe_footer_colors['link_color'] ) ? '--jluxe-footer-link:' . jluxe_sanitize_visual_builder_color( (string) $jluxe_footer_colors['link_color'] ) . ';' : '',
			! empty( $jluxe_footer_colors['link_hover_color'] ) ? '--jluxe-footer-link-hover:' . jluxe_sanitize_visual_builder_color( (string) $jluxe_footer_colors['link_hover_color'] ) . ';' : '' ) );
		$jluxe_footer_style = implode( '', $jluxe_footer_style_parts );
		$jluxe_custom_footer_bg = '' !== $jluxe_footer_bg;
		?>
	<style id="jluxe-footer-ssr-layout">
		#jluxe-footer-root .jluxe-footer-ssr-columns{display:contents!important}
		#jluxe-footer-root .jluxe-footer-ssr-columns>.jluxe-footer-link-column{min-width:0}
		@media(min-width:640px){#jluxe-footer-root .jluxe-footer-content-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
		@media(min-width:1024px){#jluxe-footer-root .jluxe-footer-content-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
	</style>
	<footer id="jluxe-footer-root" data-jluxe-footer data-jluxe-footer-variant="<?php echo esc_attr( $jluxe_footer_variant ); ?>" class="flow-root<?php echo $jluxe_custom_footer_bg ? ' jluxe-footer-has-custom-bg' : ''; ?>"<?php echo '' !== $jluxe_footer_style ? ' style="' . esc_attr( $jluxe_footer_style ) . '"' : ''; ?> >
		<div class="jluxe-footer-content-wrap mx-auto mt-4 mb-24 w-full max-w-[1320px] px-3 md:px-4 md:mb-6">
			<div class="jluxe-footer-shell overflow-hidden rounded-2xl border border-border bg-muted/40">
				<div data-jluxe-footer-slot="features"></div>
				<div class="jluxe-footer-content-grid grid gap-8 p-5 sm:grid-cols-2 lg:grid-cols-4">
					<div data-jluxe-footer-slot="columns" style="display:contents"></div>
						<div data-jluxe-footer-ssr-columns class="jluxe-footer-ssr-columns" style="display:contents">
						<?php
						$jluxe_footer_settings = jluxe_get_theme_settings()['footer'] ?? array();
						$jluxe_footer_description = trim( (string) ( $jluxe_footer_settings['brand_description'] ?? '' ) );
						if ( '' !== $jluxe_footer_description ) : ?>
						<section class="jluxe-footer-brand-column"><h2 class="jluxe-footer-column-title"><?php echo esc_html( get_bloginfo( 'name' ) ); ?></h2><p><?php echo esc_html( $jluxe_footer_description ); ?></p></section>
						<?php endif; ?>
						<?php foreach ( (array) ( $jluxe_footer_settings['link_columns'] ?? array() ) as $jluxe_footer_column ) : if ( ! is_array( $jluxe_footer_column ) || '' === trim( (string) ( $jluxe_footer_column['title'] ?? '' ) ) ) { continue; } ?>
						<nav class="jluxe-footer-link-column" aria-label="<?php echo esc_attr( $jluxe_footer_column['title'] ); ?>"><h2 class="jluxe-footer-column-title"><?php echo esc_html( $jluxe_footer_column['title'] ); ?></h2><ul><?php foreach ( (array) ( $jluxe_footer_column['links'] ?? array() ) as $jluxe_footer_link ) : if ( ! is_array( $jluxe_footer_link ) || empty( $jluxe_footer_link['label'] ) || empty( $jluxe_footer_link['url'] ) ) { continue; } $jluxe_footer_url = function_exists( 'jluxe_resolve_site_link' ) ? jluxe_resolve_site_link( (string) $jluxe_footer_link['url'] ) : home_url( (string) $jluxe_footer_link['url'] ); ?><li><a href="<?php echo esc_url( $jluxe_footer_url ); ?>"><?php echo esc_html( $jluxe_footer_link['label'] ); ?></a></li><?php endforeach; ?></ul></nav>
						<?php endforeach; ?>
					</div>
					<?php jluxe_render_site_trust_badges(); ?>
				</div>
				<div data-jluxe-footer-slot="bottom"></div>
			</div>
		</div>
		<div data-jluxe-island="footer"></div>
	</footer>
	<?php endif; ?>

	<?php if ( ! jluxe_is_woocommerce_account_page() && ! empty( jluxe_get_setting( 'footer.show_gradient_strip', false ) ) ) : ?>
		<div aria-hidden="true" style="height:6px;width:100%;background:linear-gradient(90deg, hsl(var(--primary)) 0%, hsl(var(--accent)) 50%, hsl(var(--secondary)) 100%);"></div>
	<?php endif; ?>


	<?php
	$jluxe_mobile_nav_island = 'floating' === jluxe_get_setting( 'mobile.nav_variant', 'classic' )
		? 'mobile-nav-floating'
		: 'mobile-nav';
	?>
	<div data-jluxe-island="<?php echo esc_attr( $jluxe_mobile_nav_island ); ?>"></div>

	<?php
	// این آیلند فقط وقتی داخلش واقعاً چیزی رندر می‌کنه که سرور enabled=true
	// برگردونده باشه (هم فعال، هم کلید API واقعاً ست شده) — وگرنه null
	// برمی‌گردونه و هیچ اثری روی صفحه نداره. بدون شرط اضافه این‌جا چون خودِ
	// کامپوننت این چک رو انجام می‌ده (src/islands/AiAssistant.tsx).
	?>
	<div data-jluxe-island="ai-assistant"></div>

<?php wp_footer(); ?>
</body>
</html>

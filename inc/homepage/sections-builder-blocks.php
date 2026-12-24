<?php
defined( 'ABSPATH' ) || exit;

/** Phase 3 visual builder blocks: render only native, sanitized values. */
function jluxe_builder_block_icon( string $key, string $custom = '' ): string {
	$icons = array(
		'shield' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v5c0 5-3 8-8 10-5-2-8-5-8-10V6zM8 12l3 3 5-6"/></svg>',
		'spark' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"/></svg>',
		'delivery' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h11v11H3zM14 10h4l3 3v4h-7zM7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z"/></svg>',
		'heart' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5-8.8 11-8.8 11s-8.8-6-8.8-11a4.8 4.8 0 0 1 8.8-2.2 4.8 4.8 0 0 1 8.8 2.2Z"/></svg>',
		'clock' => '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
		'check' => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5L20 6"/></svg>',
	);
	if ( '' !== $custom ) { return jluxe_sanitize_svg_markup( $custom ); }
	if ( isset( $icons[ $key ] ) ) { return $icons[ $key ]; }
	if ( function_exists( 'jluxe_uicon_paths' ) && isset( jluxe_uicon_paths()[ $key ] ) ) { return jluxe_uicon_svg_markup( $key, 'jbb-icon-glyph' ); }
	return $icons['spark'];
}

function jluxe_render_homepage_builder_block( array $s ): void {
	$type = (string) ( $s['type'] ?? '' );
	$title = esc_html( (string) ( $s['title'] ?? '' ) );
	$desc = esc_html( (string) ( $s['description'] ?? '' ) );
	$style = '';
	if ( 'promo_strip' === $type ) {
		$background = '' !== (string) ( $s['background_color'] ?? '' ) ? (string) $s['background_color'] : '#7E0820';
		$background_end = '' !== (string) ( $s['background_end_color'] ?? '' ) ? (string) $s['background_end_color'] : $background;
		$accent = '' !== (string) ( $s['accent_color'] ?? '' ) ? (string) $s['accent_color'] : '#FFFFFF';
		$style = ' style="--jbb-bg:' . esc_attr( $background ) . ';--jbb-bg-end:' . esc_attr( $background_end ) . ';--jbb-accent:' . esc_attr( $accent ) . '"';
	}
	ob_start();
	switch ( $type ) {
		case 'promo_card':
			$id = absint( $s['image_id'] ?? 0 ); $mobile = absint( $s['mobile_image_id'] ?? 0 );
			$radius = max( 0, min( 48, absint( $s['radius'] ?? 24 ) ) );
			$aspect = in_array( $s['aspect'] ?? '', array( '16/9','4/3','3/2','1/1','3/1','auto' ), true ) ? $s['aspect'] : '16/9';
			$pos = in_array( $s['content_position'] ?? '', array( 'start','center','end' ), true ) ? $s['content_position'] : 'start';
			$overlay_color = (string) ( $s['overlay_color'] ?? '#000000' ); $opacity = max( 0, min( 90, absint( $s['overlay_opacity'] ?? 35 ) ) );
			$overlay = jluxe_homepage_visual_color_with_opacity( $overlay_color, $opacity );
			$tag = ! empty( $s['url'] ) ? 'a' : 'div';
			echo '<' . $tag . ' class="jbb-promo-card jbb-promo-card--' . esc_attr( $pos ) . ( ! empty( $s['zoom'] ) ? ' is-zoom' : '' ) . ( ! empty( $s['overlay_gradient'] ) ? ' is-gradient' : '' ) . '"' . ( 'a' === $tag ? ' href="' . esc_url( $s['url'] ) . '"' : '' ) . ' style="--jbb-radius:' . $radius . 'px;--jbb-aspect:' . esc_attr( $aspect ) . ';--jbb-overlay:' . esc_attr( $overlay ) . '">';
			if ( $id && function_exists( 'wp_get_attachment_image' ) ) {
				if ( $mobile ) { echo '<picture><source media="(max-width: 767px)" srcset="' . esc_url( wp_get_attachment_image_url( $mobile, 'large' ) ?: '' ) . '">'; }
				echo wp_get_attachment_image( $id, 'large', false, array( 'class' => 'jbb-promo-card__image', 'loading' => 'lazy' ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				if ( $mobile ) { echo '</picture>'; }
			}
			echo '<span class="jbb-promo-card__overlay"></span><span class="jbb-promo-card__content">';
			if ( ! empty( $s['badge'] ) ) { echo '<span class="jbb-badge">' . esc_html( $s['badge'] ) . '</span>'; }
			if ( $title ) { echo '<strong>' . $title . '</strong>'; } if ( $desc ) { echo '<span>' . $desc . '</span>'; }
			if ( ! empty( $s['button'] ) ) { echo '<span class="jbb-button">' . esc_html( $s['button'] ) . '</span>'; }
			echo '</span></' . $tag . '>'; break;
		case 'icon_box':
			$icon = jluxe_builder_block_icon( (string) ( $s['icon'] ?? 'spark' ), (string) ( $s['icon_svg'] ?? '' ) );
			if ( ! empty( $s['icon_image_id'] ) && function_exists( 'wp_get_attachment_image' ) ) { $icon = wp_get_attachment_image( absint( $s['icon_image_id'] ), 'thumbnail', false, array( 'class'=>'jbb-icon-image','loading'=>'lazy' ) ); }
			$tag = ! empty( $s['url'] ) ? 'a' : 'div'; $frame_style = in_array( $s['icon_frame_style'] ?? '', array( 'none', 'soft', 'outline', 'solid', 'gradient' ), true ) ? $s['icon_frame_style'] : ( ! empty( $s['frame'] ) ? 'soft' : 'none' ); $icon_motion = in_array( $s['icon_motion'] ?? '', array( 'none', 'float', 'pulse', 'rotate' ), true ) ? $s['icon_motion'] : 'none';
			$tag = ! empty( $s['url'] ) ? 'a' : 'div'; echo '<' . $tag . ' class="jbb-icon-box jbb-icon-box--' . esc_attr( $s['layout'] ?? 'top' ) . ' jbb-icon-box--frame-' . esc_attr( $frame_style ) . ' jbb-icon-box--motion-' . esc_attr( $icon_motion ) . ( ! empty( $s['frame'] ) ? ' has-frame' : '' ) . '"' . ( 'a' === $tag ? ' href="' . esc_url( $s['url'] ) . '"' : '' ) . '><span class="jbb-icon-box__icon" style="--jbb-icon-size:' . max( 20, min( 80, absint( $s['icon_size'] ?? 40 ) ) ) . 'px;--jbb-icon-color:' . esc_attr( $s['icon_color'] ?? '#7E0820' ) . '">' . $icon . '</span><span><strong data-jbb-title>' . $title . '</strong><span data-jbb-description>' . $desc . '</span></span></' . $tag . '>'; break;
		case 'divider':
			$kind = in_array( $s['style'] ?? '', array( 'solid','dashed','dotted','gradient' ), true ) ? $s['style'] : 'solid'; $width = max( 10, min( 100, absint( $s['width'] ?? 100 ) ) );
			$divider_center = ! empty( $s['icon'] ) && 'none' !== $s['icon'] ? jluxe_builder_block_icon( (string) $s['icon'] ) : ( $title ? '<b data-jbb-title>' . $title . '</b>' : '' );
			echo '<div class="jbb-divider jbb-divider--' . esc_attr( $kind ) . '" style="--jbb-divider-width:' . $width . '%;--jbb-divider-color:' . esc_attr( $s['color'] ?? '#e5e7eb' ) . ';--jbb-divider-thickness:' . max( 1, min( 8, absint( $s['thickness'] ?? 1 ) ) ) . 'px"><span></span>' . $divider_center . '<span></span></div>'; break;
		case 'faq_accordion':
			if ( $title ) { echo '<h2 class="jbb-section-title">' . $title . '</h2>'; }
			$entities = array(); echo '<div class="jbb-faq jbb-faq--' . esc_attr( $s['style'] ?? 'card' ) . '">';
			foreach ( (array) ( $s['items'] ?? array() ) as $i => $item ) { if ( empty( $item['question'] ) || empty( $item['answer'] ) ) { continue; } $question = (string) $item['question']; $answer = (string) $item['answer']; echo '<details' . ( $i === 0 && ! empty( $s['first_open'] ) ? ' open' : '' ) . '><summary>' . esc_html( $question ) . '</summary><div class="jbb-faq__answer">' . wp_kses_post( nl2br( $answer ) ) . '</div></details>'; $entities[] = array( '@type'=>'Question', 'name'=>wp_strip_all_tags( $question ), 'acceptedAnswer'=>array( '@type'=>'Answer', 'text'=>wp_strip_all_tags( $answer ) ) ); }
			echo '</div>';
			if ( ! empty( $s['schema'] ) && $entities && ( ! function_exists( 'jluxe_seo_plugin_is_active' ) || ! jluxe_seo_plugin_is_active() ) ) { echo '<script type="application/ld+json">' . wp_json_encode( array( '@context'=>'https://schema.org','@type'=>'FAQPage','mainEntity'=>$entities ), JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT ) . '</script>'; }
			break;
		case 'video_embed':
			$ratio = in_array( $s['ratio'] ?? '', array( '16/9','4/3','1/1','9/16' ), true ) ? $s['ratio'] : '16/9';
			if ( 'mp4' === ( $s['provider'] ?? '' ) && ! empty( $s['video_url'] ) ) { echo '<video class="jbb-video" controls preload="none" playsinline style="--jbb-ratio:' . esc_attr( $ratio ) . '"' . ( ! empty( $s['poster_id'] ) && function_exists( 'wp_get_attachment_image_url' ) ? ' poster="' . esc_url( wp_get_attachment_image_url( absint( $s['poster_id'] ), 'large' ) ?: '' ) . '"' : '' ) . '><source src="' . esc_url( $s['video_url'] ) . '" type="video/mp4"></video>'; }
			elseif ( ! empty( $s['video_url'] ) ) { $poster = ! empty( $s['poster_id'] ) && function_exists( 'wp_get_attachment_image_url' ) ? wp_get_attachment_image_url( absint( $s['poster_id'] ), 'large' ) : ''; echo '<button type="button" class="jbb-video-button" data-jbb-video="' . esc_attr( $s['video_url'] ) . '" style="--jbb-ratio:' . esc_attr( $ratio ) . '">' . ( $poster ? '<img src="' . esc_url( $poster ) . '" alt="" loading="lazy">' : '' ) . '<span aria-label="پخش ویدیو">▶</span></button>'; }
			if ( $desc ) { echo '<p class="jbb-caption">' . $desc . '</p>'; } break;
		case 'stats_counter':
			if ( $title ) { echo '<h2 class="jbb-section-title">' . $title . '</h2>'; }
			echo '<div class="jbb-stats jbb-stats--' . esc_attr( $s['style'] ?? 'card' ) . '" style="--jbb-cols:' . max( 1, min( 6, absint( $s['columns'] ?? 3 ) ) ) . '">'; foreach ( (array) ( $s['items'] ?? array() ) as $item ) { $raw_value = sanitize_text_field( (string) ( $item['value'] ?? '' ) ); $normalized_value = strtr( $raw_value, array( '۰'=>'0','۱'=>'1','۲'=>'2','۳'=>'3','۴'=>'4','۵'=>'5','۶'=>'6','۷'=>'7','۸'=>'8','۹'=>'9' ) ); $clean_value = str_replace( array( ',', '٬', ' ' ), '', $normalized_value ); $numeric_value = preg_match( '/^\d+$/', $clean_value ) ? $clean_value : ''; echo '<article><span class="jbb-stat-icon">' . jluxe_builder_block_icon( (string) ( $item['icon'] ?? 'spark' ) ) . '</span><strong data-jbb-counter data-target="' . esc_attr( $numeric_value ) . '">' . esc_html( $raw_value ) . '<small>' . esc_html( $item['suffix'] ?? '' ) . '</small></strong><span>' . esc_html( $item['label'] ?? '' ) . '</span></article>'; } echo '</div>'; break;
		case 'testimonials':
			if ( $title ) { echo '<h2 class="jbb-section-title">' . $title . '</h2>'; }
			echo '<div class="jbb-testimonials jbb-testimonials--' . esc_attr( $s['layout'] ?? 'grid' ) . '" data-jbb-testimonials>';
			foreach ( (array) ( $s['items'] ?? array() ) as $item ) {
				$stars = max( 1, min( 5, absint( $item['stars'] ?? 5 ) ) );
				echo '<article><div class="jbb-stars" aria-label="' . $stars . ' از ۵">' . str_repeat( '★', $stars ) . '</div><blockquote>' . esc_html( $item['text'] ?? '' ) . '</blockquote><div class="jbb-testimonial-author">';
				if ( ! empty( $item['avatar_id'] ) && function_exists( 'wp_get_attachment_image' ) ) { echo wp_get_attachment_image( absint( $item['avatar_id'] ), 'thumbnail', false, array( 'class'=>'jbb-avatar','loading'=>'lazy' ) ); }
				echo '<span><strong>' . esc_html( $item['name'] ?? '' ) . '</strong><small>' . esc_html( $item['role'] ?? '' ) . '</small></span></div></article>';
			}
			echo '</div>'; break;
		case 'promo_strip':
			$marquee = ! empty( $s['marquee'] ); echo '<div class="jbb-strip' . ( $marquee ? ' is-marquee' : '' ) . '"><div class="jbb-strip__track"><span>' . jluxe_builder_block_icon( (string) ( $s['icon'] ?? 'spark' ) ) . '</span><strong data-jbb-title>' . $title . '</strong><span data-jbb-description>' . $desc . '</span>';
			if ( ! empty( $s['coupon'] ) ) { echo '<button type="button" class="jbb-coupon" data-jbb-copy="' . esc_attr( $s['coupon'] ) .'">' . esc_html( $s['coupon'] ) . ' <span>کپی</span></button>'; }
			if ( ! empty( $s['button'] ) && ! empty( $s['url'] ) ) { echo '<a href="' . esc_url( $s['url'] ) . '">' . esc_html( $s['button'] ) . '</a>'; } echo '</div></div>'; break;
		case 'shoppable_image':
			$image_id = absint( $s['image_id'] ?? 0 ); if ( ! $image_id || ! function_exists( 'wp_get_attachment_image' ) || ( function_exists( 'wp_attachment_is_image' ) && ! wp_attachment_is_image( $image_id ) ) ) { break; } $aspect = in_array( $s['aspect'] ?? '', array( '16/9','4/3','3/2','1/1','auto' ), true ) ? $s['aspect'] : '16/9'; $mobile_id = absint( $s['mobile_image_id'] ?? 0 );
			$subtitle = esc_html( (string) ( $s['subtitle'] ?? '' ) );
			if ( '' !== trim( $title ) || '' !== trim( $subtitle ) ) {
				echo '<div class="jbb-lookbook-head">';
				if ( '' !== trim( $title ) ) { echo '<h2 class="jbb-section-title">' . $title . '</h2>'; }
				if ( '' !== trim( $subtitle ) ) { echo '<p class="jbb-lookbook-subtitle">' . $subtitle . '</p>'; }
				echo '</div>';
			}
			echo '<div class="jbb-lookbook" style="--jbb-radius:' . max( 0, min( 48, absint( $s['radius'] ?? 24 ) ) ) . 'px;--jbb-aspect:' . esc_attr( $aspect ) . '">'; if ( $mobile_id ) { echo '<picture><source media="(max-width:639px)" srcset="' . esc_url( wp_get_attachment_image_url( $mobile_id, 'large' ) ?: '' ) . '">'; } echo wp_get_attachment_image( $image_id, 'large', false, array( 'class'=>'jbb-lookbook__image', 'loading'=>'lazy' ) ); if ( $mobile_id ) { echo '</picture>'; }
			foreach ( array_slice( (array) ( $s['pins'] ?? array() ), 0, 10 ) as $pin ) { $product = function_exists( 'wc_get_product' ) ? wc_get_product( absint( $pin['product_id'] ?? 0 ) ) : false; if ( ! $product || ! $product->is_visible() ) { continue; } $pid = $product->get_id(); $name = $product->get_name(); echo '<button type="button" class="jbb-lookbook__pin" data-jbb-pin style="left:' . esc_attr( (string) max( 5, min( 95, (float) ( $pin['x'] ?? 50 ) ) ) ) . '%;top:' . esc_attr( (string) max( 5, min( 95, (float) ( $pin['y'] ?? 50 ) ) ) ) . '%" aria-expanded="false" aria-label="' . esc_attr( 'مشاهدهٔ ' . $name ) . '"><span></span></button><div class="jbb-lookbook__card" data-jbb-pin-card hidden>'; echo $product->get_image( 'thumbnail', array( 'loading'=>'lazy' ) ); echo '<div><strong>' . esc_html( $name ) . '</strong>'; if ( ! empty( $pin['note'] ) ) { echo '<small>' . esc_html( $pin['note'] ) . '</small>'; } echo '<div class="price">' . wp_kses_post( $product->get_price_html() ) . '</div><a href="' . esc_url( get_permalink( $pid ) ) . '">مشاهده</a> '; if ( $product->is_type( 'simple' ) && $product->is_in_stock() && $product->is_purchasable() ) { echo '<a class="button" href="' . esc_url( $product->add_to_cart_url() ) . '">افزودن به سبد</a>'; } echo '</div></div>'; } echo '</div>'; break;
		case 'product_spotlight':
			$id = absint( $s['product_id'] ?? 0 ); $product = function_exists( 'wc_get_product' ) && $id ? wc_get_product( $id ) : false; if ( ! $product || ! $product->is_visible() ) { break; }
			$img = $product->get_image( 'woocommerce_single', array( 'loading'=>'lazy' ) ); $price = $product->get_price_html(); $sale = $product->is_on_sale() && (float) $product->get_regular_price() > 0 ? round( ( 1 - (float)$product->get_price() / (float)$product->get_regular_price() ) * 100 ) : 0;
			$spotlight_desc = trim( wp_strip_all_tags( (string) ( $s['description'] ?? '' ) ) );
			if ( '' === $spotlight_desc && method_exists( $product, 'get_short_description' ) ) { $spotlight_desc = wp_trim_words( wp_strip_all_tags( (string) $product->get_short_description() ), 28 ); }
			echo '<article class="jbb-spotlight jbb-spotlight--' . esc_attr( $s['layout'] ?? 'split' ) . '"><div class="jbb-spotlight__image">' . $img . '</div><div class="jbb-spotlight__content">'; if ( ! empty( $s['badge'] ) ) { echo '<span class="jbb-badge">' . esc_html( $s['badge'] ) . '</span>'; } echo '<h2>' . esc_html( $product->get_name() ) . '</h2>'; if ( '' !== $spotlight_desc ) { echo '<p>' . esc_html( $spotlight_desc ) . '</p>'; } echo '<div class="jbb-price">' . wp_kses_post( $price ) . '</div>'; if ( $sale ) { echo '<span class="jbb-discount">' . esc_html( jluxe_fa_digits( (string) $sale ) ) . '% تخفیف</span>'; } echo '<p class="jbb-stock">' . esc_html( $product->is_in_stock() ? 'موجود' : 'ناموجود' ) . '</p><a class="jbb-button" href="' . esc_url( $product->get_permalink() ) . '">مشاهده محصول</a> '; if ( $product->is_purchasable() && $product->is_in_stock() && $product->is_type( 'simple' ) ) { echo '<a class="jbb-button jbb-button--primary" href="' . esc_url( $product->add_to_cart_url() ) . '">افزودن به سبد</a>'; } echo '</div></article>'; break;
	}
	$inner = (string) ob_get_clean();
	if ( '' === trim( $inner ) ) { return; }
	echo '<section class="jluxe-jbb jluxe-jbb--' . esc_attr( $type ) . '"' . $style . '>' . $inner . '</section>';
}

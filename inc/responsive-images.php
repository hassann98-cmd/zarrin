<?php
/**
 * Responsive attachment-image helpers.
 *
 * @package JLuxe
 */

defined( 'ABSPATH' ) || exit;

/**
 * Calculate the `sizes` value for a product card inside a configurable grid.
 *
 * The card template is used by homepage grids, product archives and fixed-size
 * carousels. A single guessed width caused `srcset` to under-select on wide
 * cards (notably the 300px homepage carousel card). This calculation mirrors
 * the shared 1320px section/archive container, 16px grid gap, 1px card border
 * and the card image's `inset-4` (32px total). A highlighted homepage grid has
 * an extra `p-3 sm:p-4` wrapper, which is included when requested.
 *
 * @param int  $columns_mobile     Number of columns below the tablet breakpoint.
 * @param int  $columns_tablet     Number of columns from tablet to desktop.
 * @param int  $columns_desktop    Number of desktop columns.
 * @param bool $highlight         Whether the grid has the homepage highlight padding.
 * @param int  $tablet_breakpoint Viewport width where tablet columns begin.
 * @param int  $container_max     Outer container max-width in CSS pixels.
 * @return string
 */
function jluxe_product_card_grid_image_sizes(
	int $columns_mobile,
	int $columns_tablet,
	int $columns_desktop,
	bool $highlight = false,
	int $tablet_breakpoint = 640,
	int $container_max = 1320
): string {
	$columns_mobile     = max( 1, min( 3, $columns_mobile ) );
	$columns_tablet     = max( 1, min( 4, $columns_tablet ) );
	$columns_desktop    = max( 1, min( 6, $columns_desktop ) );
	$tablet_breakpoint  = max( 1, min( 767, $tablet_breakpoint ) );
	$container_max      = max( 320, $container_max );
	$highlight_sm_pad   = $highlight ? 16 : 0;

	$slot_size = static function ( int $columns, int $outer_side_padding, int $highlight_side_padding ): string {
		$columns = max( 1, $columns );
		$vw      = rtrim( rtrim( number_format( 100 / $columns, 4, '.', '' ), '0' ), '.' );
		$fixed   = ( ( 2 * $outer_side_padding ) + ( 2 * $highlight_side_padding ) + ( 16 * ( $columns - 1 ) ) ) / $columns + 34;
		$fixed   = rtrim( rtrim( number_format( $fixed, 2, '.', '' ), '0' ), '.' );

		return 'calc(' . $vw . 'vw - ' . $fixed . 'px)';
	};

	$mobile_size       = $slot_size( $columns_mobile, 12, $highlight ? 12 : 0 );
	$tablet_sm_size    = $slot_size( $columns_tablet, 12, $highlight_sm_pad );
	$tablet_md_size    = $slot_size( $columns_tablet, 16, $highlight_sm_pad );
	$desktop_size      = $slot_size( $columns_desktop, 16, $highlight_sm_pad );
	$max_image_width   = ( ( $container_max - 32 - ( 2 * $highlight_sm_pad ) - ( 16 * ( $columns_desktop - 1 ) ) ) / $columns_desktop ) - 34;
	$max_image_width   = max( 1, (int) ceil( $max_image_width ) );

	return sprintf(
		'(max-width: %1$dpx) %2$s, (max-width: 767px) %3$s, (max-width: 1023px) %4$s, (max-width: %5$dpx) %6$s, %7$dpx',
		$tablet_breakpoint - 1,
		$mobile_size,
		$tablet_sm_size,
		$tablet_md_size,
		$container_max - 1,
		$desktop_size,
		$max_image_width
	);
}

/**
 * Temporarily provide the card renderer with the exact image slot size for
 * its current homepage grid/carousel, then restore any enclosing context.
 *
 * @param string   $sizes Responsive image slot sizes.
 * @param callable $render Renderer that includes one or more product cards.
 * @param string   $item_class Optional classes applied to each product list item.
 * @return void
 */
function jluxe_with_product_card_image_sizes( string $sizes, callable $render, string $item_class = '' ): void {
	$sizes_key           = 'jluxe_product_card_image_sizes';
	$item_class_key      = 'jluxe_product_card_item_class';
	$had_sizes           = array_key_exists( $sizes_key, $GLOBALS );
	$previous_sizes      = $had_sizes ? $GLOBALS[ $sizes_key ] : null;
	$had_item_class      = array_key_exists( $item_class_key, $GLOBALS );
	$previous_item_class = $had_item_class ? $GLOBALS[ $item_class_key ] : null;
	$GLOBALS[ $sizes_key ]      = $sizes;
	$GLOBALS[ $item_class_key ] = $item_class;

	try {
		$render();
	} finally {
		if ( $had_sizes ) {
			$GLOBALS[ $sizes_key ] = $previous_sizes;
		} else {
			unset( $GLOBALS[ $sizes_key ] );
		}
		if ( $had_item_class ) {
			$GLOBALS[ $item_class_key ] = $previous_item_class;
		} else {
			unset( $GLOBALS[ $item_class_key ] );
		}
	}
}

/**
 * Resolve a usable responsive image without ever replacing an animated GIF
 * with WordPress's generated (static) intermediate frame.
 *
 * @param int    $attachment_id WordPress attachment ID.
 * @param string $size          Registered WordPress image size.
 * @param string $sizes         The rendered CSS slot size.
 * @return array{src:string,srcset:string,sizes:string,width:int,height:int,mime_type:string}
 */
function jluxe_get_responsive_attachment_image( int $attachment_id, string $size = 'large', string $sizes = '100vw' ): array {
	$empty = array(
		'src'       => '',
		'srcset'    => '',
		'sizes'     => $sizes,
		'width'     => 0,
		'height'    => 0,
		'mime_type' => '',
	);

	$attachment_id = absint( $attachment_id );
	if ( ! $attachment_id || ! function_exists( 'wp_get_attachment_image_url' ) ) {
		return $empty;
	}

	$mime_type = function_exists( 'get_post_mime_type' ) ? (string) get_post_mime_type( $attachment_id ) : '';
	if ( '' !== $mime_type && 0 !== strpos( $mime_type, 'image/' ) ) {
		return $empty;
	}

	$src = wp_get_attachment_image_url( $attachment_id, $size );
	if ( ! $src && function_exists( 'wp_get_attachment_url' ) ) {
		$src = wp_get_attachment_url( $attachment_id );
	}
	if ( ! $src ) {
		return $empty;
	}

	$is_animated_gif = 'image/gif' === strtolower( $mime_type );
	if ( $is_animated_gif && function_exists( 'wp_get_attachment_url' ) ) {
		// An intermediate GIF is often only its first frame; always use the original.
		$original_src = wp_get_attachment_url( $attachment_id );
		if ( $original_src ) {
			$src = $original_src;
		}
	}

	$srcset = '';
	if ( ! $is_animated_gif && function_exists( 'wp_get_attachment_image_srcset' ) ) {
		$srcset = (string) wp_get_attachment_image_srcset( $attachment_id, $size );
	}

	$dimensions = function_exists( 'wp_get_attachment_image_src' ) ? wp_get_attachment_image_src( $attachment_id, $size ) : false;
	$width      = is_array( $dimensions ) && isset( $dimensions[1] ) ? absint( $dimensions[1] ) : 0;
	$height     = is_array( $dimensions ) && isset( $dimensions[2] ) ? absint( $dimensions[2] ) : 0;

	return array(
		'src'       => (string) $src,
		'srcset'    => $srcset,
		'sizes'     => $sizes,
		'width'     => $width,
		'height'    => $height,
		'mime_type' => $mime_type,
	);
}

/** Determine whether an attachment has a real generated intermediate for a registered size. */
function jluxe_attachment_has_generated_size( int $attachment_id, string $size ): bool {
	$size = trim( $size );
	if ( $attachment_id <= 0 || '' === $size ) { return false; }
	if ( 'full' === $size ) {
		return function_exists( 'wp_get_attachment_url' ) && (bool) wp_get_attachment_url( $attachment_id );
	}
	if ( function_exists( 'image_get_intermediate_size' ) ) {
		return (bool) image_get_intermediate_size( $attachment_id, $size );
	}
	if ( function_exists( 'wp_get_attachment_image_src' ) ) {
		$image = wp_get_attachment_image_src( $attachment_id, $size );
		return is_array( $image ) && ! empty( $image[0] ) && ! empty( $image[3] );
	}
	return function_exists( 'wp_get_attachment_image_url' ) && (bool) wp_get_attachment_image_url( $attachment_id, $size );
}

/** Animated GIFs must keep their original file instead of a static generated frame. */
function jluxe_attachment_is_animated_gif( int $attachment_id ): bool {
	return function_exists( 'get_post_mime_type' ) && 'image/gif' === strtolower( (string) get_post_mime_type( $attachment_id ) );
}

/** Resolve the first available registered image size and preserve responsive candidates. */
function jluxe_get_responsive_attachment_image_fallback( int $attachment_id, array $sizes, string $slot_sizes = '100vw' ): array {
	if ( jluxe_attachment_is_animated_gif( $attachment_id ) ) {
		return jluxe_get_responsive_attachment_image( $attachment_id, 'full', $slot_sizes );
	}
	foreach ( $sizes as $size ) {
		$size = is_string( $size ) ? trim( $size ) : '';
		if ( jluxe_attachment_has_generated_size( $attachment_id, $size ) ) {
			return jluxe_get_responsive_attachment_image( $attachment_id, $size, $slot_sizes );
		}
	}
	return jluxe_get_responsive_attachment_image( $attachment_id, 'full', $slot_sizes );
}

/** Resolve an attachment URL using ordered available registered image-size candidates. */
function jluxe_attachment_image_url_fallback( int $attachment_id, array $sizes ): string {
	if ( jluxe_attachment_is_animated_gif( $attachment_id ) ) {
		return function_exists( 'wp_get_attachment_url' ) ? (string) wp_get_attachment_url( $attachment_id ) : '';
	}
	foreach ( $sizes as $size ) {
		$size = is_string( $size ) ? trim( $size ) : '';
		if ( ! jluxe_attachment_has_generated_size( $attachment_id, $size ) ) { continue; }
		$url = function_exists( 'wp_get_attachment_image_url' ) ? wp_get_attachment_image_url( $attachment_id, $size ) : false;
		if ( $url ) { return (string) $url; }
	}
	return function_exists( 'wp_get_attachment_url' ) ? (string) wp_get_attachment_url( $attachment_id ) : '';
}

/** Select the first registered image size that has an actual generated intermediate. */
function jluxe_attachment_image_size_fallback( int $attachment_id, array $sizes ): string {
	if ( jluxe_attachment_is_animated_gif( $attachment_id ) ) { return 'full'; }
	foreach ( $sizes as $size ) {
		$size = is_string( $size ) ? trim( $size ) : '';
		if ( jluxe_attachment_has_generated_size( $attachment_id, $size ) ) { return $size; }
	}
	return 'full';
}

/**
 * Build escaped srcset/sizes HTML attributes for an image or its data-* fields.
 *
 * @param array  $image  Result from jluxe_get_responsive_attachment_image().
 * @param string $prefix Either an empty string or "data-".
 * @return string
 */
function jluxe_responsive_image_attributes( array $image, string $prefix = '' ): string {
	if ( empty( $image['srcset'] ) ) {
		return '';
	}

	$prefix = 'data-' === $prefix ? 'data-' : '';
	$sizes  = isset( $image['sizes'] ) ? (string) $image['sizes'] : '100vw';

	return ' ' . $prefix . 'srcset="' . esc_attr( (string) $image['srcset'] ) . '" ' . $prefix . 'sizes="' . esc_attr( $sizes ) . '"';
}

/**
 * Keep the original GIF as the source even when WordPress has generated
 * intermediate thumbnails that contain only a still frame.
 *
 * @param array|false $downsize Existing image_downsize result.
 * @param int         $attachment_id Attachment ID.
 * @param string|int[] $size Requested image size.
 * @return array|false
 */
function jluxe_keep_animated_gif_original( $downsize, $attachment_id, $size ) {
	$attachment_id = absint( $attachment_id );
	if ( ! $attachment_id || ! function_exists( 'get_post_mime_type' ) || 'image/gif' !== strtolower( (string) get_post_mime_type( $attachment_id ) ) ) {
		return $downsize;
	}

	$url = function_exists( 'wp_get_attachment_url' ) ? wp_get_attachment_url( $attachment_id ) : false;
	if ( ! $url ) {
		return $downsize;
	}

	$metadata = function_exists( 'wp_get_attachment_metadata' ) ? wp_get_attachment_metadata( $attachment_id ) : array();
	$width    = is_array( $metadata ) && isset( $metadata['width'] ) ? absint( $metadata['width'] ) : 0;
	$height   = is_array( $metadata ) && isset( $metadata['height'] ) ? absint( $metadata['height'] ) : 0;

	return array( (string) $url, $width, $height, false );
}
add_filter( 'image_downsize', 'jluxe_keep_animated_gif_original', 100, 3 );

/**
 * Generated GIF srcsets can point at static intermediate frames. Do not expose
 * them to the browser; the original animated file is used at every size.
 *
 * @param array|false $sources Candidate sources.
 * @param array       $size_array Requested dimensions.
 * @param string      $image_src Source URL.
 * @param array       $image_meta Attachment metadata.
 * @param int         $attachment_id Attachment ID.
 * @return array|false
 */
function jluxe_disable_animated_gif_srcset( $sources, $size_array, $image_src, $image_meta, $attachment_id ) {
	if ( $attachment_id && function_exists( 'get_post_mime_type' ) && 'image/gif' === strtolower( (string) get_post_mime_type( absint( $attachment_id ) ) ) ) {
		return false;
	}
	return $sources;
}
add_filter( 'wp_calculate_image_srcset', 'jluxe_disable_animated_gif_srcset', 100, 5 );

/** Resolve meaningful alt text from media metadata with a contextual product fallback. */
function jluxe_attachment_alt_text( int $attachment_id, string $fallback = '' ): string {
	$alt = $attachment_id ? trim( (string) get_post_meta( $attachment_id, '_wp_attachment_image_alt', true ) ) : '';
	return '' !== $alt ? $alt : trim( $fallback );
}

// Keep explicit image dimensions authoritative; avoid WordPress auto sizes overriding them.
add_filter( 'wp_img_tag_add_auto_sizes', '__return_false' );

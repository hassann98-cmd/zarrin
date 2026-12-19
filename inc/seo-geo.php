<?php
/**
 * Zarrin Technical SEO, GEO (Generative Engine Optimization) & Rank Math PRO Integration
 *
 * Unifies structured data with Rank Math PRO's JSON-LD graph (zero duplicate graphs),
 * prevents duplicate robots/meta output, provides standalone fallbacks when no SEO
 * plugin is active, enriches empty product image alt attributes, and serves GEO
 * discovery files (/llms.txt and /llms-full.txt) strictly from real store data.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Return true when checkout/cart/account/search utility pages should be noindex, follow. */
function jluxe_is_utility_noindex_page(): bool {
	if ( is_admin() ) {
		return false;
	}
	if ( function_exists( 'is_cart' ) && is_cart() ) {
		return true;
	}
	if ( function_exists( 'is_checkout' ) && is_checkout() ) {
		return true;
	}
	if ( function_exists( 'is_account_page' ) && is_account_page() ) {
		return true;
	}
	if ( is_search() ) {
		return true;
	}
	if ( function_exists( 'jluxe_is_filtered_catalog_request' ) && jluxe_is_filtered_catalog_request() ) {
		return true;
	}
	if ( function_exists( 'is_page_template' ) && is_page_template( 'page-track-order.php' ) ) {
		return true;
	}
	return false;
}

/** Enforce noindex, follow cleanly inside Rank Math PRO's robots array without duplicating <meta name="robots">. */
function jluxe_rankmath_utility_robots( array $robots ): array {
	if ( jluxe_is_utility_noindex_page() ) {
		$robots['index']  = 'noindex';
		$robots['follow'] = 'follow';
	} elseif ( ( $robots['index'] ?? '' ) !== 'noindex' && ! array_key_exists( 'max-image-preview', $robots ) ) {
		$robots['max-image-preview'] = 'max-image-preview:large';
	}
	return $robots;
}
add_filter( 'rank_math/frontend/robots', 'jluxe_rankmath_utility_robots', 50 );

/** Enforce noindex, follow cleanly via WordPress core wp_robots API when no SEO plugin handles it. */
function jluxe_wp_robots_utility_pages( array $robots ): array {
	if ( function_exists( 'jluxe_seo_plugin_is_active' ) && jluxe_seo_plugin_is_active() ) {
		return $robots;
	}
	if ( jluxe_is_utility_noindex_page() ) {
		$robots['noindex']  = true;
		$robots['nofollow'] = false;
		$robots['follow']   = true;
	} elseif ( empty( $robots['noindex'] ) && empty( $robots['max-image-preview'] ) ) {
		$robots['max-image-preview'] = 'large';
	}
	return $robots;
}
add_filter( 'wp_robots', 'jluxe_wp_robots_utility_pages', 50 );

/** Detect filtered catalog URLs before bots crawl unbounded parameter combinations. */
function jluxe_is_filtered_catalog_request(): bool {
	if ( is_admin() ) { return false; }
	$is_catalog = ( function_exists( 'is_shop' ) && is_shop() )
		|| ( function_exists( 'is_product_taxonomy' ) && is_product_taxonomy() )
		|| ( function_exists( 'is_tax' ) && function_exists( 'jluxe_seo_brand_taxonomies' ) && is_tax( jluxe_seo_brand_taxonomies() ) );
	if ( ! $is_catalog ) { return false; }
	$exact = array( 'filter_stock', 'min_price', 'max_price', 'orderby', 'on_sale', 'product_cat', 'product_brand', 'rating_filter', 'per_page' );
	foreach ( array_keys( $_GET ) as $key ) {
		$key = (string) $key;
		if ( in_array( $key, $exact, true ) || 0 === strpos( $key, 'filter_' ) || 0 === strpos( $key, 'query_type_' ) ) { return true; }
	}
	return false;
}

/** Return the clean archive permalink, excluding filtering/sort query arguments. */
function jluxe_seo_clean_catalog_canonical(): string {
	if ( function_exists( 'is_shop' ) && is_shop() ) {
		return function_exists( 'jluxe_shop_url' ) ? (string) jluxe_shop_url() : ( function_exists( 'wc_get_page_permalink' ) ? (string) wc_get_page_permalink( 'shop' ) : '' );
	}
	$term = get_queried_object();
	if ( $term instanceof WP_Term ) {
		$url = get_term_link( $term );
		return is_wp_error( $url ) ? '' : (string) $url;
	}
	return '';
}

function jluxe_rankmath_filtered_catalog_canonical( $canonical ) {
	if ( jluxe_is_filtered_catalog_request() && function_exists( 'jluxe_current_canonical_url' ) ) {
		$clean = jluxe_current_canonical_url();
		return '' !== $clean ? $clean : $canonical;
	}
	return $canonical;
}
add_filter( 'rank_math/frontend/canonical', 'jluxe_rankmath_filtered_catalog_canonical', 20 );

/** Append crawler-budget rules and AI discovery guidance without blocking runtime assets. */
function jluxe_seo_robots_txt_guidance( string $output, bool $public ): string {
	if ( ! $public ) { return $output; }
	$settings = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
	$seo = (array) ( $settings['seo'] ?? array() );
	$lines = preg_split( '/\r\n|\r|\n/', trim( $output, "\r\n" ) );
	if ( ! is_array( $lines ) ) { $lines = array(); }
	if ( count( $lines ) === 1 && '' === $lines[0] ) { $lines = array(); }

	if ( ! array_key_exists( 'robots_crawl_budget_enabled', $seo ) || ! empty( $seo['robots_crawl_budget_enabled'] ) ) {
		$rules = array( 'Disallow: /*?filter_*', 'Disallow: /*?query_type_*', 'Disallow: /*?orderby=*', 'Disallow: /*?min_price=*', 'Disallow: /*?max_price=*', 'Disallow: /*?rating_filter=*', 'Disallow: /*?per_page=*', 'Disallow: /*?add-to-cart=*', 'Disallow: /*?remove_item=*' );
		$wildcard_index = null;
		foreach ( $lines as $index => $line ) { if ( preg_match( '/^\s*User-agent\s*:\s*\*\s*$/i', trim( (string) $line ) ) ) { $wildcard_index = $index; break; } }
		if ( null === $wildcard_index ) {
			if ( $lines ) { $lines[] = ''; }
			$lines[] = 'User-agent: *';
			$lines = array_merge( $lines, $rules );
		} else {
			$block_end = count( $lines );
			for ( $index = $wildcard_index + 1; $index < count( $lines ); ++$index ) {
				if ( preg_match( '/^\s*User-agent\s*:/i', trim( (string) $lines[ $index ] ) ) ) { $block_end = $index; break; }
			}
			while ( $block_end > $wildcard_index + 1 ) {
				$previous_line = trim( (string) $lines[ $block_end - 1 ] );
				if ( '' === $previous_line || 0 === stripos( $previous_line, 'Sitemap:' ) || '#' === substr( $previous_line, 0, 1 ) ) { --$block_end; continue; }
				break;
			}
			$existing = array_map( static fn( $line ) => trim( (string) $line ), array_slice( $lines, $wildcard_index + 1, $block_end - $wildcard_index - 1 ) );
			$missing = array_values( array_diff( $rules, $existing ) );
			if ( $missing ) { array_splice( $lines, $block_end, 0, $missing ); }
		}
	}

	if ( ! array_key_exists( 'robots_ai_search_allow', $seo ) || ! empty( $seo['robots_ai_search_allow'] ) ) {
		foreach ( array( 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Claude-SearchBot' ) as $bot ) {
			$has_agent = false;
			foreach ( $lines as $line ) {
				if ( preg_match( '/^\s*User-agent\s*:\s*' . preg_quote( $bot, '/' ) . '\s*$/i', trim( (string) $line ) ) ) { $has_agent = true; break; }
			}
			if ( ! $has_agent ) { $lines[] = ''; $lines[] = 'User-agent: ' . $bot; $lines[] = 'Allow: /'; }
		}
	}

	$append_line = static function ( string $line ) use ( &$lines ): void {
		foreach ( $lines as $existing ) { if ( trim( (string) $existing ) === $line ) { return; } }
		$lines[] = $line;
	};
	if ( ! preg_match( '/^\s*Sitemap\s*:/mi', implode( "\n", $lines ) ) ) {
		$sitemap = defined( 'RANK_MATH_VERSION' )
			? home_url( '/sitemap_index.xml' )
			: ( function_exists( 'get_sitemap_url' ) ? (string) get_sitemap_url() : home_url( '/wp-sitemap.xml' ) );
		$append_line( 'Sitemap: ' . esc_url_raw( $sitemap ) );
	}
	if ( ( ! array_key_exists( 'marketplace_feed_enabled', $seo ) || ! empty( $seo['marketplace_feed_enabled'] ) ) && preg_match( '/^\s*Disallow:\s*\/wp-json\b/im', implode( "\n", $lines ) ) ) {
		$allow_line = 'Allow: /wp-json/jluxe/v1/marketplace-feed';
		$wildcard = null;
		foreach ( $lines as $i => $line ) { if ( preg_match( '/^\s*User-agent\s*:\s*\*\s*$/i', trim( (string) $line ) ) ) { $wildcard = $i; break; } }
		if ( null === $wildcard ) {
			if ( $lines ) { $lines[] = ''; }
			$lines[] = 'User-agent: *';
			$lines[] = $allow_line;
		} else {
			$end = count( $lines );
			for ( $i = $wildcard + 1; $i < count( $lines ); ++$i ) { if ( preg_match( '/^\s*User-agent\s*:/i', trim( (string) $lines[ $i ] ) ) ) { $end = $i; break; } }
			$block_lines = array_map( 'trim', array_slice( $lines, $wildcard + 1, $end - $wildcard - 1 ) );
			if ( ! in_array( $allow_line, $block_lines, true ) ) {
				while ( $end > $wildcard + 1 && ( '' === trim( (string) $lines[ $end - 1 ] ) || 0 === stripos( trim( (string) $lines[ $end - 1 ] ), 'Sitemap:' ) || '#' === substr( trim( (string) $lines[ $end - 1 ] ), 0, 1 ) ) ) { --$end; }
				array_splice( $lines, $end, 0, array( $allow_line ) );
			}
		}
	}
	if ( ! array_key_exists( 'llms_txt_enabled', $seo ) || ! empty( $seo['llms_txt_enabled'] ) ) {
		$append_line( '# LLMs guide: ' . esc_url_raw( home_url( '/llms.txt' ) ) );
		$append_line( '# LLMs full guide: ' . esc_url_raw( home_url( '/llms-full.txt' ) ) );
	}
	return implode( "\n", $lines ) . ( $lines ? "\n" : '' );
}
add_filter( 'robots_txt', 'jluxe_seo_robots_txt_guidance', 20, 2 );

/** Detect active brand taxonomy name if registered on the store. */
function jluxe_seo_brand_taxonomies(): array {
	return array( 'product_brand', 'pwb-brand', 'yith_product_brand', 'berocket_brand', 'pa_brand' );
}

/** Read the single, sanitized FAQ source shared by brand/category UI, rendering and schema. */
function jluxe_seo_get_term_faq_items( int $term_id ): array {
	$stored = get_term_meta( $term_id, '_jluxe_term_faq_items', true );
	return function_exists( 'jluxe_sanitize_product_faq_items' )
		? array_slice( jluxe_sanitize_product_faq_items( $stored ), 0, 15 )
		: array();
}

/** Render the taxonomy term FAQ editor without requiring a JavaScript build. */
function jluxe_seo_render_term_faq_field( $term ): void {
	if ( ! $term instanceof WP_Term || ! current_user_can( 'manage_product_terms' ) ) { return; }
	$items = jluxe_seo_get_term_faq_items( (int) $term->term_id );
	$lines = array_map( static fn( $item ) => $item['question'] . ' | ' . $item['answer'], $items );
	$nonce = wp_nonce_field( 'jluxe_term_faq_' . $term->taxonomy . '_' . $term->term_id, 'jluxe_term_faq_nonce', true, false );
	?>
	<tr class="form-field">
		<th scope="row"><label for="jluxe-term-faq-items">سوالات متداول این صفحه (سئو و جئو)</label></th>
		<td><?php echo $nonce; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><textarea id="jluxe-term-faq-items" name="jluxe_term_faq_items" rows="8" class="large-text" dir="rtl"><?php echo esc_textarea( implode( "\n", $lines ) ); ?></textarea><p class="description">هر پرسش و پاسخ را در یک خط با جداکننده <code>|</code> بنویسید؛ مثال: <code>آیا محصولات لیمون ضمانت دارند؟ | بله، تمام کالاها با ضمانت اصالت و سلامت فیزیکی ارسال می‌شوند.</code></p></td>
	</tr>
	<?php
}

/** Save or delete the taxonomy term's editorial FAQ after capability and nonce checks. */
function jluxe_seo_save_term_faq_items( int $term_id, string $taxonomy ): void {
	$nonce = isset( $_POST['jluxe_term_faq_nonce'] ) && is_scalar( $_POST['jluxe_term_faq_nonce'] ) ? sanitize_text_field( wp_unslash( $_POST['jluxe_term_faq_nonce'] ) ) : '';
	if ( ! current_user_can( 'manage_product_terms' ) || '' === $nonce || ! wp_verify_nonce( $nonce, 'jluxe_term_faq_' . $taxonomy . '_' . $term_id ) ) { return; }
	$raw = isset( $_POST['jluxe_term_faq_items'] ) && is_string( $_POST['jluxe_term_faq_items'] ) ? wp_unslash( $_POST['jluxe_term_faq_items'] ) : '';
	$items = array();
	foreach ( preg_split( '/\r\n|\r|\n/', $raw ) ?: array() as $line ) {
		$parts = explode( '|', $line, 2 );
		if ( 2 !== count( $parts ) ) { continue; }
		$items[] = array( 'question' => trim( sanitize_text_field( $parts[0] ) ), 'answer' => trim( sanitize_textarea_field( $parts[1] ) ) );
		if ( count( $items ) >= 15 ) { break; }
	}
	$items = function_exists( 'jluxe_sanitize_product_faq_items' ) ? jluxe_sanitize_product_faq_items( $items ) : array();
	if ( ! $items ) { delete_term_meta( $term_id, '_jluxe_term_faq_items' ); return; }
	update_term_meta( $term_id, '_jluxe_term_faq_items', $items );
}

/** Register term FAQ field hooks after all WooCommerce/plugin brand taxonomies exist. */
function jluxe_seo_register_term_faq_hooks(): void {
	$taxonomies = array_values( array_unique( array_merge( array( 'product_cat' ), jluxe_seo_brand_taxonomies() ) ) );
	foreach ( $taxonomies as $taxonomy ) {
		if ( ! taxonomy_exists( $taxonomy ) ) { continue; }
		add_action( $taxonomy . '_edit_form_fields', 'jluxe_seo_render_term_faq_field', 20, 1 );
		add_action( 'edited_' . $taxonomy, static function ( $term_id ) use ( $taxonomy ): void { jluxe_seo_save_term_faq_items( absint( $term_id ), $taxonomy ); }, 20, 1 );
	}
}
add_action( 'init', 'jluxe_seo_register_term_faq_hooks', 20 );

/** Return assigned brand names for a product from real taxonomy terms or local attribute fallback. */
function jluxe_seo_get_brand_names( WC_Product $product ): array {
	$product_id = (int) $product->get_id();
	$names      = array();

	foreach ( jluxe_seo_brand_taxonomies() as $taxonomy ) {
		if ( ! taxonomy_exists( $taxonomy ) ) {
			continue;
		}
		$terms = wc_get_product_terms( $product_id, $taxonomy, array( 'fields' => 'names' ) );
		if ( is_array( $terms ) && ! empty( $terms ) ) {
			foreach ( $terms as $term_name ) {
				$clean = is_scalar( $term_name ) ? trim( wp_strip_all_tags( (string) $term_name ) ) : '';
				if ( '' !== $clean ) {
					$names[] = $clean;
				}
			}
			if ( ! empty( $names ) ) {
				break;
			}
		}
	}

	if ( empty( $names ) && method_exists( $product, 'get_attribute' ) ) {
		foreach ( array( 'برند', 'brand', 'تولیدکننده', 'سازنده' ) as $attr_key ) {
			$attr_val = trim( wp_strip_all_tags( (string) $product->get_attribute( $attr_key ) ) );
			if ( '' !== $attr_val ) {
				$names[] = $attr_val;
				break;
			}
		}
	}

	return array_values( array_unique( $names ) );
}

/** Build Schema.org PropertyValue entries from Zarrin grouped specs, WooCommerce attributes, badges, and delivery info. */
function jluxe_seo_get_product_specs_properties( WC_Product $product ): array {
	$product_id = (int) $product->get_id();
	$groups     = function_exists( 'jluxe_get_product_advanced_attribute_groups' )
		? jluxe_get_product_advanced_attribute_groups( $product_id )
		: array();
	$properties = array();

	foreach ( (array) $groups as $group ) {
		$group_title = isset( $group['title'] ) && is_scalar( $group['title'] ) ? sanitize_text_field( (string) $group['title'] ) : '';
		$items       = isset( $group['items'] ) && is_array( $group['items'] ) ? $group['items'] : array();
		foreach ( $items as $item ) {
			if ( ! is_array( $item ) || ! isset( $item['label'], $item['value'] ) || ! is_scalar( $item['label'] ) || ! is_scalar( $item['value'] ) ) {
				continue;
			}
			$name  = sanitize_text_field( (string) $item['label'] );
			$value = sanitize_text_field( (string) $item['value'] );
			if ( '' === $name || '' === $value ) {
				continue;
			}
			$prop = array(
				'@type' => 'PropertyValue',
				'name'  => $name,
				'value' => $value,
			);
			if ( '' !== $group_title ) {
				$prop['description'] = $group_title;
			}
			$properties[] = $prop;
		}
	}

	if ( function_exists( 'jluxe_get_additional_product_specification_rows' ) ) {
		foreach ( (array) jluxe_get_additional_product_specification_rows( $product, is_array( $groups ) ? $groups : array() ) as $row ) {
			$name  = isset( $row['label'] ) ? sanitize_text_field( (string) $row['label'] ) : '';
			$value = isset( $row['value'] ) ? sanitize_text_field( (string) $row['value'] ) : '';
			if ( '' === $name || '' === $value ) {
				continue;
			}
			$properties[] = array(
				'@type'       => 'PropertyValue',
				'name'        => $name,
				'value'       => $value,
				'description' => $groups ? 'سایر مشخصات' : 'مشخصات فنی',
			);
		}
	}

	if ( 'yes' === get_post_meta( $product_id, '_jluxe_badge_authenticity', true ) ) {
		$properties[] = array(
			'@type' => 'PropertyValue',
			'name'  => 'اصالت کالا',
			'value' => 'تضمین اصالت و سلامت فیزیکی کالا',
		);
	}
	if ( 'yes' === get_post_meta( $product_id, '_jluxe_badge_warranty', true ) ) {
		$properties[] = array(
			'@type' => 'PropertyValue',
			'name'  => 'ضمانت',
			'value' => 'دارای ضمانت‌نامه معتبر',
		);
	}
	if ( function_exists( 'jluxe_is_product_delivery_time_enabled' ) && function_exists( 'jluxe_get_product_delivery_time' ) && jluxe_is_product_delivery_time_enabled( $product_id ) ) {
		$delivery_text = trim( sanitize_text_field( (string) jluxe_get_product_delivery_time( $product_id ) ) );
		if ( '' !== $delivery_text ) {
			$properties[] = array(
				'@type' => 'PropertyValue',
				'name'  => 'زمان ارسال',
				'value' => $delivery_text,
			);
		}
	}

	return $properties;
}

/** Merge custom PropertyValue array into an existing additionalProperty schema field without duplicates. */
function jluxe_seo_merge_additional_properties( $existing, array $new_properties ): array {
	if ( is_array( $existing ) && ( isset( $existing['@type'] ) || isset( $existing['name'] ) ) ) {
		$existing = array( $existing );
	}
	$list = is_array( $existing ) ? array_values( $existing ) : array();
	$seen = array();

	foreach ( $list as $prop ) {
		if ( ! is_array( $prop ) || ! isset( $prop['name'], $prop['value'] ) || ! is_scalar( $prop['name'] ) || ! is_scalar( $prop['value'] ) ) {
			continue;
		}
		$key          = strtolower( trim( (string) $prop['name'] ) ) . "\0" . trim( (string) $prop['value'] );
		$seen[ $key ] = true;
	}

	foreach ( $new_properties as $prop ) {
		$key = strtolower( trim( (string) $prop['name'] ) ) . "\0" . trim( (string) $prop['value'] );
		if ( isset( $seen[ $key ] ) ) {
			continue;
		}
		$list[]       = $prop;
		$seen[ $key ] = true;
	}

	return $list;
}

/** Convert IRT Toman schema prices to ISO-4217 IRR (*10) cleanly only for JSON-LD output when requested. */
function jluxe_seo_convert_offers_irt_to_irr( $offers ) {
	if ( ! is_array( $offers ) ) {
		return $offers;
	}
	// List of offers
	if ( isset( $offers[0] ) && is_array( $offers[0] ) ) {
		foreach ( $offers as $idx => $offer ) {
			$offers[ $idx ] = jluxe_seo_convert_offers_irt_to_irr( $offer );
		}
		return $offers;
	}
	if ( isset( $offers['offers'] ) && is_array( $offers['offers'] ) ) {
		$offers['offers'] = jluxe_seo_convert_offers_irt_to_irr( $offers['offers'] );
	}
	$currency = isset( $offers['priceCurrency'] ) && is_scalar( $offers['priceCurrency'] )
		? strtoupper( trim( (string) $offers['priceCurrency'] ) )
		: '';
	if ( 'IRT' !== $currency ) {
		return $offers;
	}
	$offers['priceCurrency'] = 'IRR';
	foreach ( array( 'price', 'lowPrice', 'highPrice', 'minPrice', 'maxPrice' ) as $price_key ) {
		if ( isset( $offers[ $price_key ] ) && is_numeric( $offers[ $price_key ] ) ) {
			$offers[ $price_key ] = (string) round( (float) $offers[ $price_key ] * 10 );
		}
	}
	if ( isset( $offers['priceSpecification'] ) && is_array( $offers['priceSpecification'] ) ) {
		$offers['priceSpecification'] = jluxe_seo_convert_offers_irt_to_irr( $offers['priceSpecification'] );
	}
	return $offers;
}

/** Return real published returns page URL if configured cleanly on the store. */
function jluxe_seo_get_published_page_url( string $slug ): string {
	$page = get_page_by_path( $slug );
	if ( $page instanceof WP_Post && 'publish' === $page->post_status ) {
		return (string) get_permalink( $page->ID );
	}
	return '';
}

/** Resolve WooCommerce Refund & Returns page ID first, then theme returns page slugs. */
function jluxe_seo_get_returns_page_id(): int {
	$wc_refund_id = (int) get_option( 'woocommerce_refund_returns_page_id', 0 );
	if ( $wc_refund_id > 0 && 'publish' === get_post_status( $wc_refund_id ) ) {
		return $wc_refund_id;
	}
	foreach ( array( 'returns-and-exchanges', 'بازگشت-کالا', 'رویه-بازگشت-کالا' ) as $slug ) {
		$page = get_page_by_path( $slug );
		if ( $page instanceof WP_Post && 'publish' === $page->post_status ) {
			return (int) $page->ID;
		}
	}
	return 0;
}

/** Resolve WooCommerce Refund & Returns option page first, then theme returns page slugs. */
function jluxe_seo_get_returns_page_url(): string {
	$page_id = jluxe_seo_get_returns_page_id();
	return $page_id > 0 ? (string) get_permalink( $page_id ) : '';
}

/** Collect merged product FAQ + answered customer Q&A pairs for structured data & AI. */
function jluxe_seo_get_product_merged_faq_items( int $product_id ): array {
	$merged = array();
	$seen   = array();

	$add_pair = static function ( string $q, string $a ) use ( &$merged, &$seen ): void {
		$q = trim( preg_replace( '/\s+/u', ' ', wp_strip_all_tags( $q ) ) ?? '' );
		$a = trim( preg_replace( '/\s+/u', ' ', wp_strip_all_tags( $a ) ) ?? '' );
		if ( '' === $q || '' === $a ) {
			return;
		}
		$key = jluxe_strtolower( $q );
		if ( isset( $seen[ $key ] ) ) {
			return;
		}
		$seen[ $key ] = true;
		$merged[]     = array(
			'question' => $q,
			'answer'   => $a,
		);
	};

	if ( function_exists( 'jluxe_get_product_faq_items' ) ) {
		foreach ( (array) jluxe_get_product_faq_items( $product_id ) as $item ) {
			if ( is_array( $item ) && isset( $item['question'], $item['answer'] ) ) {
				$add_pair( (string) $item['question'], (string) $item['answer'] );
			}
		}
	}

	if ( function_exists( 'jluxe_get_product_questions' ) ) {
		foreach ( (array) jluxe_get_product_questions( $product_id ) as $q_post ) {
			if ( ! $q_post instanceof WP_Post ) {
				continue;
			}
			$ans = get_post_meta( $q_post->ID, '_jluxe_qa_answer', true );
			if ( is_scalar( $ans ) && '' !== trim( (string) $ans ) ) {
				$add_pair( (string) $q_post->post_content, (string) $ans );
			}
		}
	}

	return array_slice( $merged, 0, 20 );
}

/** Convert an array of question/answer pairs to Schema.org Question entities. */
function jluxe_seo_faq_items_to_schema_entities( array $items ): array {
	$entities = array();
	foreach ( $items as $item ) {
		$q = isset( $item['question'] ) ? trim( wp_strip_all_tags( (string) $item['question'] ) ) : '';
		$a = isset( $item['answer'] ) ? trim( wp_strip_all_tags( (string) $item['answer'] ) ) : '';
		if ( '' === $q || '' === $a ) {
			continue;
		}
		$entities[] = array(
			'@type'          => 'Question',
			'name'           => $q,
			'acceptedAnswer' => array(
				'@type' => 'Answer',
				'text'  => $a,
			),
		);
	}
	return $entities;
}

/** Determine whether a Schema.org JSON-LD entity matches a given @type string. */
function jluxe_seo_entity_has_type( array $entity, string $target ): bool {
	if ( ! isset( $entity['@type'] ) ) {
		return false;
	}
	$types = is_array( $entity['@type'] ) ? $entity['@type'] : array( $entity['@type'] );
	foreach ( $types as $type ) {
		if ( is_scalar( $type ) && 0 === strcasecmp( (string) $type, $target ) ) {
			return true;
		}
	}
	return false;
}

/** Resolve the first real assigned brand term archive for Schema.org Brand.url. */
function jluxe_seo_get_product_brand_url( WC_Product $product ): string {
	foreach ( jluxe_seo_brand_taxonomies() as $taxonomy ) {
		if ( ! taxonomy_exists( $taxonomy ) ) { continue; }
		$terms = wc_get_product_terms( (int) $product->get_id(), $taxonomy, array( 'fields' => 'all' ) );
		if ( is_wp_error( $terms ) || empty( $terms ) ) { continue; }
		$link = get_term_link( reset( $terms ) );
		if ( ! is_wp_error( $link ) ) { return esc_url_raw( (string) $link ); }
	}
	return '';
}

/** Build a conservative shipping delivery window from the product's actual configured delivery text. */
function jluxe_seo_product_delivery_schema( WC_Product $product, array $seo_settings = array() ): ?array {
	$product_id = (int) $product->get_id();
	$text = '';
	if ( function_exists( 'jluxe_is_product_delivery_time_enabled' ) && jluxe_is_product_delivery_time_enabled( $product_id ) && function_exists( 'jluxe_get_product_delivery_time' ) ) { $text = trim( (string) jluxe_get_product_delivery_time( $product_id ) ); }
	if ( '' === $text ) {
		$handling = isset( $seo_settings['default_handling_max_days'] ) && '' !== (string) $seo_settings['default_handling_max_days'] ? max( 0, min( 30, absint( $seo_settings['default_handling_max_days'] ) ) ) : null;
		$min = isset( $seo_settings['default_delivery_min_days'] ) && '' !== (string) $seo_settings['default_delivery_min_days'] ? max( 1, min( 90, absint( $seo_settings['default_delivery_min_days'] ) ) ) : null;
		$max = isset( $seo_settings['default_delivery_max_days'] ) && '' !== (string) $seo_settings['default_delivery_max_days'] ? max( 1, min( 90, absint( $seo_settings['default_delivery_max_days'] ) ) ) : null;
		if ( null === $max ) { return null; }
		$min = null === $min ? 1 : $min; $max = max( $min, $max );
		return array( '@type' => 'ShippingDeliveryTime', 'handlingTime' => array( '@type' => 'QuantitativeValue', 'minValue' => 0, 'maxValue' => null === $handling ? 1 : $handling, 'unitCode' => 'DAY' ), 'transitTime' => array( '@type' => 'QuantitativeValue', 'minValue' => $min, 'maxValue' => $max, 'unitCode' => 'DAY' ) );
	}
	$normalized = strtr( $text, array( '۰'=>'0', '۱'=>'1', '۲'=>'2', '۳'=>'3', '۴'=>'4', '۵'=>'5', '۶'=>'6', '۷'=>'7', '۸'=>'8', '۹'=>'9', '٠'=>'0', '١'=>'1', '٢'=>'2', '٣'=>'3', '٤'=>'4', '٥'=>'5', '٦'=>'6', '٧'=>'7', '٨'=>'8', '٩'=>'9' ) );
	preg_match_all( '/\d+/', (string) $normalized, $matches );
	$numbers = array_map( 'intval', $matches[0] ?? array() );
	$is_hourly = 1 === preg_match( '/(?:ساعت|ساعته|hour|hr)/iu', $text ) && false === strpos( $text, 'روز' );
	if ( $is_hourly ) {
		$numbers = array_map( static fn( $number ) => max( 1, (int) ceil( $number / 24 ) ), $numbers );
	}
	$max_days = $numbers ? max( 1, min( 90, max( $numbers ) ) ) : 3;
	$min_days = $numbers && count( $numbers ) > 1 ? max( 1, min( $max_days, min( $numbers ) ) ) : 1;
	return array(
		'@type' => 'ShippingDeliveryTime',
		'handlingTime' => array( '@type' => 'QuantitativeValue', 'minValue' => 0, 'maxValue' => 1, 'unitCode' => 'DAY' ),
		'transitTime' => array( '@type' => 'QuantitativeValue', 'minValue' => $min_days, 'maxValue' => $max_days, 'unitCode' => 'DAY' ),
	);
}

/** Resolve an actual configured WooCommerce shipping charge for the product. */
function jluxe_seo_resolve_shipping_rate_schema( WC_Product $product, array $seo_settings ): ?array {
	$price = $product->get_price();
	if ( ! isset( $GLOBALS['jluxe_seo_free_shipping_rules'] ) && class_exists( 'WC_Shipping_Zones' ) && method_exists( 'WC_Shipping_Zones', 'get_zones' ) ) {
		$GLOBALS['jluxe_seo_free_shipping_rules'] = array();
		$zone_objects = array();
		foreach ( (array) WC_Shipping_Zones::get_zones() as $zone ) {
			if ( $zone instanceof WC_Shipping_Zone ) { $zone_objects[] = $zone; }
			elseif ( is_array( $zone ) && isset( $zone['zone_id'] ) && method_exists( 'WC_Shipping_Zones', 'get_zone' ) ) { $zone_objects[] = WC_Shipping_Zones::get_zone( absint( $zone['zone_id'] ) ); }
		}
		if ( method_exists( 'WC_Shipping_Zones', 'get_zone' ) ) { $zone_objects[] = WC_Shipping_Zones::get_zone( 0 ); }
		foreach ( $zone_objects as $zone ) {
			if ( ! $zone instanceof WC_Shipping_Zone || ! method_exists( $zone, 'get_shipping_methods' ) ) { continue; }
			foreach ( (array) $zone->get_shipping_methods( true ) as $method ) {
				if ( ! is_object( $method ) || 'free_shipping' !== ( $method->id ?? '' ) || 'no' === ( $method->enabled ?? 'yes' ) ) { continue; }
				$method_settings = isset( $method->instance_settings ) && is_array( $method->instance_settings ) ? $method->instance_settings : array();
				if ( empty( $method_settings ) && method_exists( $method, 'get_option' ) ) { $method_settings = array( 'requires' => $method->get_option( 'requires', '' ), 'min_amount' => $method->get_option( 'min_amount', '' ) ); }
				$GLOBALS['jluxe_seo_free_shipping_rules'][] = array( (string) ( $method_settings['requires'] ?? '' ), $method_settings['min_amount'] ?? '' );
			}
		}
	}
	$free_shipping_rules = is_array( $GLOBALS['jluxe_seo_free_shipping_rules'] ?? null ) ? $GLOBALS['jluxe_seo_free_shipping_rules'] : array();
	if ( is_numeric( $price ) ) {
		foreach ( $free_shipping_rules as $rule ) {
			if ( '' === $rule[0] || ( in_array( $rule[0], array( 'min_amount', 'either' ), true ) && is_numeric( $rule[1] ) && (float) $price >= (float) $rule[1] ) ) {
				$currency = function_exists( 'get_woocommerce_currency' ) ? (string) get_woocommerce_currency() : '';
				if ( ! empty( $seo_settings['schema_currency_irr'] ) && 'IRT' === $currency ) { $currency = 'IRR'; }
				return array( '@type' => 'MonetaryAmount', 'value' => 0.0, 'currency' => $currency );
			}
		}
	}
	$default = $seo_settings['default_shipping_rate'] ?? '';
	if ( ! is_scalar( $default ) || '' === trim( (string) $default ) || ! is_numeric( $default ) || (float) $default < 0 ) { return null; }
	$amount = (float) $default;
	$currency = function_exists( 'get_woocommerce_currency' ) ? (string) get_woocommerce_currency() : '';
	if ( ! empty( $seo_settings['schema_currency_irr'] ) && 'IRT' === $currency ) { $amount *= 10; $currency = 'IRR'; }
	return array( '@type' => 'MonetaryAmount', 'value' => $amount, 'currency' => $currency );
}

/** Build bounded Offer nodes for published, priced variations without triggering stock/visibility hooks. */
function jluxe_seo_offer_seller_schema(): array {
	$settings = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
	$name = trim( (string) ( $settings['identity']['site_name'] ?? '' ) );
	if ( '' === $name ) { $name = trim( (string) get_bloginfo( 'name' ) ); }
	return array( '@type' => 'Organization', '@id' => home_url( '/#organization' ), 'name' => $name );
}

/** Return only real WooCommerce weight and dimensions with UNECE unit codes. */
function jluxe_seo_product_dimensions_schema( WC_Product $product ): array {
	$weight_units = array( 'kg' => 'KGM', 'g' => 'GRM', 'lbs' => 'LBR', 'oz' => 'ONZ' );
	$dimension_units = array( 'cm' => 'CMT', 'mm' => 'MMT', 'm' => 'MTR', 'in' => 'INH', 'yd' => 'YRD' );
	$weight_unit = function_exists( 'get_option' ) ? strtolower( (string) get_option( 'woocommerce_weight_unit', 'kg' ) ) : 'kg';
	$dimension_unit = function_exists( 'get_option' ) ? strtolower( (string) get_option( 'woocommerce_dimension_unit', 'cm' ) ) : 'cm';
	$results = array();
	$values = array( 'weight' => array( method_exists( $product, 'get_weight' ) ? $product->get_weight() : '', $weight_units[ $weight_unit ] ?? '' ), 'depth' => array( method_exists( $product, 'get_length' ) ? $product->get_length() : '', $dimension_units[ $dimension_unit ] ?? '' ), 'width' => array( method_exists( $product, 'get_width' ) ? $product->get_width() : '', $dimension_units[ $dimension_unit ] ?? '' ), 'height' => array( method_exists( $product, 'get_height' ) ? $product->get_height() : '', $dimension_units[ $dimension_unit ] ?? '' ) );
	foreach ( $values as $key => $data ) { if ( '' !== $data[1] && is_numeric( $data[0] ) && (float) $data[0] > 0 ) { $results[ $key ] = array( '@type' => 'QuantitativeValue', 'value' => (float) $data[0], 'unitCode' => $data[1] ); } }
	return $results;
}

function jluxe_seo_build_variation_offer_nodes( WC_Product $product, array $policy, array $seo_settings ): array {
	if ( ! $product->is_type( 'variable' ) || ! method_exists( $product, 'get_children' ) ) { return array(); }
	$nodes = array();
	$currency = function_exists( 'get_woocommerce_currency' ) ? (string) get_woocommerce_currency() : 'IRT';
	foreach ( array_slice( (array) $product->get_children(), 0, 30 ) as $variation_id ) {
		$variation_id = absint( $variation_id );
		$variation = wc_get_product( $variation_id );
		if ( ! $variation instanceof WC_Product_Variation || 'publish' !== $variation->get_status() ) { continue; }
		$price = $variation->get_price();
		if ( '' === $price || ! is_numeric( $price ) || (float) $price < 0 ) { continue; }
		$stock = function_exists( 'jluxe_variation_raw_is_in_stock' ) ? jluxe_variation_raw_is_in_stock( $variation_id, (int) $product->get_id(), $variation ) : $variation->is_in_stock();
		$stock_status = method_exists( $variation, 'get_stock_status' ) ? $variation->get_stock_status() : '';
		$availability = 'onbackorder' === $stock_status ? 'https://schema.org/PreOrder' : ( $stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' );
		$schema_price = (float) $price;
		$schema_currency = $currency;
		if ( ! empty( $seo_settings['schema_currency_irr'] ) && 'IRT' === $schema_currency ) { $schema_price *= 10; $schema_currency = 'IRR'; }
		$url = (string) get_permalink( $product->get_id() );
		$attributes = method_exists( $variation, 'get_variation_attributes' ) ? (array) $variation->get_variation_attributes() : array();
		$attributes = array_filter( $attributes, static fn( $value ) => is_scalar( $value ) && '' !== trim( (string) $value ) );
		if ( $attributes && function_exists( 'add_query_arg' ) ) { $url = add_query_arg( $attributes, $url ); }
		$offer = array( '@type' => 'Offer', 'price' => $schema_price, 'priceCurrency' => $schema_currency, 'availability' => $availability, 'url' => $url, 'itemCondition' => 'https://schema.org/NewCondition', 'seller' => jluxe_seo_offer_seller_schema() );
		$sku = trim( (string) $variation->get_sku() );
		if ( '' !== $sku && ( ! function_exists( 'wc_get_product_id_by_sku' ) || (int) wc_get_product_id_by_sku( $sku ) === $variation_id ) ) { $offer['sku'] = $sku; }
		$offer['hasMerchantReturnPolicy'] = $policy;
		$shipping = array( '@type' => 'OfferShippingDetails', 'shippingDestination' => array( '@type' => 'DefinedRegion', 'addressCountry' => 'IR' ) );
		$rate = jluxe_seo_resolve_shipping_rate_schema( $variation, $seo_settings );
		if ( $rate ) { $shipping['shippingRate'] = $rate; }
		$delivery = jluxe_seo_product_delivery_schema( $product, $seo_settings );
		if ( $delivery ) { $shipping['deliveryTime'] = $delivery; }
		$offer['shippingDetails'] = $shipping;
		$sale_to = $variation->get_date_on_sale_to();
		$offer['priceValidUntil'] = ( $variation->is_on_sale() && $sale_to instanceof WC_DateTime ) ? $sale_to->date( 'Y-m-d' ) : gmdate( 'Y-m-d', strtotime( '+6 months' ) );
		$nodes[] = $offer;
	}
	return $nodes;
}

/** Enrich Offer/AggregateOffer nodes with truthful return, shipping and price validity data. */
function jluxe_seo_enrich_offer_data( $offers, WC_Product $product, array $policy, array $seo_settings = array() ): array {
	if ( ! is_array( $offers ) ) { return array(); }
	$is_list = empty( $offers ) || array_keys( $offers ) === range( 0, count( $offers ) - 1 );
	if ( $is_list ) {
		foreach ( $offers as $index => $offer ) { if ( is_array( $offer ) ) { $offers[ $index ] = jluxe_seo_enrich_offer_data( $offer, $product, $policy, $seo_settings ); } }
		return $offers;
	}
	$type = $offers['@type'] ?? '';
	$is_aggregate = 'AggregateOffer' === $type || ( is_array( $type ) && in_array( 'AggregateOffer', $type, true ) );
	if ( $is_aggregate ) {
		if ( empty( $offers['seller'] ) ) { $offers['seller'] = jluxe_seo_offer_seller_schema(); }
		$offers['hasMerchantReturnPolicy'] = array_merge( is_array( $offers['hasMerchantReturnPolicy'] ?? null ) ? $offers['hasMerchantReturnPolicy'] : array(), $policy );
		$shipping = is_array( $offers['shippingDetails'] ?? null ) ? $offers['shippingDetails'] : array( '@type' => 'OfferShippingDetails', 'shippingDestination' => array( '@type' => 'DefinedRegion', 'addressCountry' => 'IR' ) );
		if ( empty( $shipping['shippingRate'] ) ) { $rate = jluxe_seo_resolve_shipping_rate_schema( $product, $seo_settings ); if ( $rate ) { $shipping['shippingRate'] = $rate; } }
		$delivery = jluxe_seo_product_delivery_schema( $product, $seo_settings );
		if ( $delivery && empty( $shipping['deliveryTime'] ) ) { $shipping['deliveryTime'] = $delivery; }
		$offers['shippingDetails'] = $shipping;
		if ( $product->is_type( 'variable' ) && ( empty( $offers['offers'] ) || ! is_array( $offers['offers'] ) ) ) {
			$variation_offers = jluxe_seo_build_variation_offer_nodes( $product, $policy, $seo_settings );
			if ( ! empty( $variation_offers ) ) { $offers['offers'] = $variation_offers; }
			else { unset( $offers['offers'] ); }
		} elseif ( isset( $offers['offers'] ) && is_array( $offers['offers'] ) ) {
			if ( empty( $offers['offers'] ) ) { unset( $offers['offers'] ); }
			else { $offers['offers'] = jluxe_seo_enrich_offer_data( $offers['offers'], $product, $policy, $seo_settings ); }
		}
		return $offers;
	}
	if ( ! empty( $offers['offers'] ) && is_array( $offers['offers'] ) ) { $offers['offers'] = jluxe_seo_enrich_offer_data( $offers['offers'], $product, $policy, $seo_settings ); }
	$is_offer = 'Offer' === $type || isset( $offers['price'] ) || isset( $offers['priceCurrency'] );
	if ( ! $is_offer ) { return $offers; }
	if ( empty( $offers['itemCondition'] ) ) { $offers['itemCondition'] = 'https://schema.org/NewCondition'; }
	if ( empty( $offers['seller'] ) ) { $offers['seller'] = jluxe_seo_offer_seller_schema(); }
	$offers['hasMerchantReturnPolicy'] = array_merge( is_array( $offers['hasMerchantReturnPolicy'] ?? null ) ? $offers['hasMerchantReturnPolicy'] : array(), $policy );
	$shipping = is_array( $offers['shippingDetails'] ?? null ) ? $offers['shippingDetails'] : array( '@type' => 'OfferShippingDetails', 'shippingDestination' => array( '@type' => 'DefinedRegion', 'addressCountry' => 'IR' ) );
	if ( empty( $shipping['shippingRate'] ) ) { $rate = jluxe_seo_resolve_shipping_rate_schema( $product, $seo_settings ); if ( $rate ) { $shipping['shippingRate'] = $rate; } }
	$delivery = jluxe_seo_product_delivery_schema( $product, $seo_settings );
	if ( $delivery && empty( $shipping['deliveryTime'] ) ) { $shipping['deliveryTime'] = $delivery; }
	$offers['shippingDetails'] = $shipping;
	if ( empty( $offers['priceValidUntil'] ) ) {
		$sale_to = $product->get_date_on_sale_to();
		$offers['priceValidUntil'] = ( $product->is_on_sale() && $sale_to instanceof WC_DateTime ) ? $sale_to->date( 'Y-m-d' ) : gmdate( 'Y-m-d', strtotime( '+6 months' ) );
	}
	return $offers;
}

/** Extract a product GTIN from WooCommerce's native field, falling back to legacy theme metadata. */
function jluxe_seo_extract_product_gtin( WC_Product $product ): array {
	$value = method_exists( $product, 'get_global_unique_id' ) ? (string) $product->get_global_unique_id() : '';
	if ( '' === trim( $value ) ) { $value = (string) get_post_meta( (int) $product->get_id(), '_jluxe_product_gtin', true ); }
	$value = strtr( trim( $value ), array( '۰'=>'0','۱'=>'1','۲'=>'2','۳'=>'3','۴'=>'4','۵'=>'5','۶'=>'6','۷'=>'7','۸'=>'8','۹'=>'9','٠'=>'0','١'=>'1','٢'=>'2','٣'=>'3','٤'=>'4','٥'=>'5','٦'=>'6','٧'=>'7','٨'=>'8','٩'=>'9' ) );
	$value = preg_replace( '/[\s\-‐‑‒–—]+/u', '', $value );
	if ( '' === $value ) { return array(); }
	$key = ctype_digit( $value ) ? ( array( 8 => 'gtin8', 12 => 'gtin12', 13 => 'gtin13', 14 => 'gtin14' )[ strlen( $value ) ] ?? 'gtin' ) : 'gtin';
	return array( $key => $value );
}

/** Build a VideoObject only when both the real media URL and required thumbnail exist. */
function jluxe_seo_build_product_video_schema( WC_Product $product ): ?array {
	$video = function_exists( 'jluxe_product_gallery_video' ) ? jluxe_product_gallery_video( (int) $product->get_id() ) : ( function_exists( 'jluxe_get_product_gallery_video' ) ? jluxe_get_product_gallery_video( (int) $product->get_id() ) : null );
	if ( ! is_array( $video ) || empty( $video['video_url'] ) || empty( $video['poster_url'] ) ) { return null; }
	$url = (string) get_permalink( $product->get_id() );
	$name = wp_strip_all_tags( $product->get_name() );
	$description = function_exists( 'jluxe_seo_plain_text' ) ? jluxe_seo_plain_text( (string) ( $product->get_short_description() ?: $name ) ) : $name;
	$video_id = absint( $video['video_id'] ?? 0 );
	$upload = $video_id && function_exists( 'get_post_time' ) ? get_post_time( 'c', true, $video_id ) : '';
	if ( ! $upload ) { $upload = get_post_time( 'c', true, $product->get_id() ); }
	return array( '@type' => 'VideoObject', '@id' => trailingslashit( $url ) . '#video', 'name' => $name, 'description' => $description, 'thumbnailUrl' => array( esc_url_raw( (string) $video['poster_url'] ) ), 'contentUrl' => esc_url_raw( (string) $video['video_url'] ), 'encodingFormat' => sanitize_mime_type( (string) ( $video['mime'] ?? '' ) ), 'uploadDate' => $upload, 'mainEntityOfPage' => array( '@id' => $url . '#webpage' ) );
}

/** Enrich a single Schema.org Product entity with Zarrin specifications, brand, badges, and ISO currency option. */
function jluxe_seo_enrich_product_node( array $node, WC_Product $product, array $seo_settings ): array {
	$props = jluxe_seo_get_product_specs_properties( $product );
	if ( ! empty( $props ) ) {
		$node['additionalProperty'] = jluxe_seo_merge_additional_properties( $node['additionalProperty'] ?? array(), $props );

		foreach ( $props as $prop ) {
			$pname = isset( $prop['name'] ) ? (string) $prop['name'] : '';
			if ( empty( $node['material'] ) && in_array( trim( $pname ), array( 'جنس', 'متریال', 'جنس بدنه' ), true ) ) {
				$node['material'] = $prop['value'];
				break;
			}
		}
	}

	foreach ( jluxe_seo_product_dimensions_schema( $product ) as $dimension_key => $dimension_value ) { if ( empty( $node[ $dimension_key ] ) ) { $node[ $dimension_key ] = $dimension_value; } }
	$brands = jluxe_seo_get_brand_names( $product );
	if ( empty( $node['brand'] ) && ! empty( $brands ) ) {
		$node['brand'] = array( '@type' => 'Brand', 'name' => $brands[0] );
	}
	$brand_url = jluxe_seo_get_product_brand_url( $product );
	if ( '' !== $brand_url ) {
		if ( is_string( $node['brand'] ?? null ) && '' !== $node['brand'] ) { $node['brand'] = array( '@type' => 'Brand', 'name' => $node['brand'], 'url' => $brand_url ); }
		elseif ( is_array( $node['brand'] ?? null ) && empty( $node['brand']['url'] ) ) { $node['brand']['url'] = $brand_url; }
	}

	$has_gtin = false;
	foreach ( array( 'gtin', 'gtin8', 'gtin12', 'gtin13', 'gtin14' ) as $gtin_key ) { if ( ! empty( $node[ $gtin_key ] ) ) { $has_gtin = true; break; } }
	if ( ! $has_gtin ) { $node = array_merge( $node, jluxe_seo_extract_product_gtin( $product ) ); }
	$mpn = trim( (string) get_post_meta( (int) $product->get_id(), '_jluxe_product_mpn', true ) );
	if ( '' !== $mpn && empty( $node['mpn'] ) ) { $node['mpn'] = sanitize_text_field( $mpn ); }

	$sku = trim( (string) $product->get_sku() );
	if ( '' !== $sku && empty( $node['sku'] ) ) {
		$node['sku'] = $sku;
	}

	if ( empty( $node['category'] ) ) {
		$cats = wc_get_product_terms( (int) $product->get_id(), 'product_cat', array( 'fields' => 'names' ) );
		if ( is_array( $cats ) && ! empty( $cats ) ) {
			$node['category'] = implode( ' > ', array_slice( $cats, 0, 3 ) );
		}
	}

	if ( ! empty( $seo_settings['schema_currency_irr'] ) && ! empty( $node['offers'] ) ) {
		$node['offers'] = jluxe_seo_convert_offers_irt_to_irr( $node['offers'] );
	}

	if ( ! empty( $node['offers'] ) && is_array( $node['offers'] ) ) {
		$seo_settings = is_array( $seo_settings ) ? $seo_settings : array();
		$return_days = max( 0, min( 90, absint( $seo_settings['return_policy_days'] ?? 7 ) ) );
		$policy = array(
			'@type' => 'MerchantReturnPolicy',
			'applicableCountry' => 'IR',
			'returnPolicyCategory' => $return_days > 0 ? 'https://schema.org/MerchantReturnFiniteReturnWindow' : 'https://schema.org/MerchantReturnNotPermitted',
		);
		if ( $return_days > 0 ) {
			$policy['merchantReturnDays'] = $return_days;
			$policy['returnMethod'] = 'https://schema.org/ReturnByMail';
			$policy['returnFees'] = 'https://schema.org/ReturnShippingFees';
		}
		$returns_url = jluxe_seo_get_returns_page_url();
		if ( '' !== $returns_url ) { $policy['url'] = $returns_url; }
		$node['offers'] = jluxe_seo_enrich_offer_data( $node['offers'], $product, $policy, $seo_settings );
	}

	return $node;
}

/** Return a plain decimal price with no locale grouping for marketplace feeds. */
function jluxe_seo_marketplace_raw_price( $price ): string {
	if ( ! is_numeric( $price ) || (float) $price < 0 ) { return ''; }
	$decimals = function_exists( 'wc_get_price_decimals' ) ? max( 0, min( 6, (int) wc_get_price_decimals() ) ) : 0;
	$value = number_format( (float) $price, $decimals, '.', '' );
	if ( false !== strpos( $value, '.' ) ) { $value = rtrim( rtrim( $value, '0' ), '.' ); }
	return $value;
}

/** Return the explicit warranty copy or the actual enabled trust badge labels. */
function jluxe_seo_get_product_guarantee_text( WC_Product $product ): string {
	$text = trim( (string) get_post_meta( (int) $product->get_id(), '_jluxe_guarantee_text', true ) );
	if ( '' !== $text ) { return sanitize_text_field( $text ); }
	$badges = function_exists( 'jluxe_get_product_trust_badges' ) ? jluxe_get_product_trust_badges( (int) $product->get_id() ) : array();
	$labels = array();
	foreach ( (array) $badges as $badge ) { if ( is_array( $badge ) && ! empty( $badge['label'] ) ) { $labels[] = sanitize_text_field( (string) $badge['label'] ); } }
	return implode( ' + ', array_unique( $labels ) );
}

/** Detect the official Torob integration's wp_head metadata callback. */
function jluxe_seo_torob_plugin_outputs_meta(): bool {
	$active = class_exists( 'Torob_Woocommerce' ) || class_exists( 'Torob_Woocommerce_Plugin' ) || function_exists( 'torob_meta_tags' ) || function_exists( 'torob_woocommerce' );
	if ( ! $active ) { return false; }
	if ( function_exists( 'has_action' ) && has_action( 'wp_head', 'torob_meta_tags' ) ) { return true; }
	global $wp_filter;
	$callbacks = $wp_filter['wp_head']->callbacks ?? array();
	foreach ( (array) $callbacks as $priority_callbacks ) { foreach ( (array) $priority_callbacks as $entry ) {
		$callback = $entry['function'] ?? null;
		if ( is_array( $callback ) && is_object( $callback[0] ?? null ) && false !== stripos( get_class( $callback[0] ), 'torob' ) ) { return true; }
		if ( is_array( $callback ) && is_string( $callback[0] ?? null ) && false !== stripos( $callback[0], 'torob' ) ) { return true; }
		if ( is_string( $callback ) && false !== stripos( $callback, 'torob' ) ) { return true; }
	} }
	return false;
}

/** Select the lowest currently purchasable variation price and its matching regular price. */
function jluxe_seo_marketplace_product_prices( WC_Product $product ): array {
	$price = $product->get_price(); $regular = $product->get_regular_price();
	if ( ! $product->is_type( 'variable' ) || ! method_exists( $product, 'get_children' ) ) { return array( 'price' => $price, 'regular' => $regular, 'in_stock' => $product->is_in_stock() ); }
	$best_in_stock = null; $best_any = null; $default = function_exists( 'jluxe_default_variation_pick' ) ? jluxe_default_variation_pick( $product ) : array();
	$default_match = null;
	foreach ( (array) $product->get_children() as $variation_id ) {
		$variation_id = absint( $variation_id ); $variation = wc_get_product( $variation_id );
		if ( ! $variation instanceof WC_Product_Variation || 'publish' !== $variation->get_status() ) { continue; }
		$variation_price = $variation->get_price(); if ( '' === $variation_price || ! is_numeric( $variation_price ) ) { continue; }
		$raw_stock = function_exists( 'jluxe_variation_raw_is_in_stock' ) ? jluxe_variation_raw_is_in_stock( $variation_id, (int) $product->get_id(), $variation ) : $variation->is_in_stock();
		$row = array( 'price' => $variation_price, 'regular' => $variation->get_regular_price(), 'in_stock' => $raw_stock && $variation->is_purchasable() );
		if ( null === $best_any || (float) $variation_price < (float) $best_any['price'] ) { $best_any = $row; }
		if ( $row['in_stock'] && ( null === $best_in_stock || (float) $variation_price < (float) $best_in_stock['price'] ) ) { $best_in_stock = $row; }
		if ( $default && method_exists( $variation, 'get_variation_attributes' ) && $default === (array) $variation->get_variation_attributes() ) { $default_match = $row; }
	}
	$chosen = $best_in_stock ?: $best_any;
	if ( $default_match && $default_match['in_stock'] && ( ! $chosen || (float) $default_match['price'] < (float) $chosen['price'] ) ) { $chosen = $default_match; }
	return array( 'price' => $chosen['price'] ?? '', 'regular' => $chosen['regular'] ?? '', 'in_stock' => ! empty( $chosen['in_stock'] ) );
}

/** Convert a marketplace price only for the explicitly requested IRR representation. */
function jluxe_seo_marketplace_feed_price( $price, string $store_currency, string $requested_currency ): string {
	$raw = jluxe_seo_marketplace_raw_price( $price );
	if ( '' !== $raw && 'IRT' === $store_currency && 'IRR' === $requested_currency ) { $raw = jluxe_seo_marketplace_raw_price( (float) $raw * 10 ); }
	return $raw;
}

/** Return up to three hierarchical product-category labels for a feed row. */
function jluxe_seo_marketplace_product_category( int $product_id ): string {
	if ( ! function_exists( 'get_the_terms' ) ) { return ''; }
	$terms = get_the_terms( $product_id, 'product_cat' );
	if ( ! is_array( $terms ) || ! $terms ) { return ''; }
	$best_path = array();
	foreach ( $terms as $term ) {
		if ( ! $term instanceof WP_Term ) { continue; }
		$path = array();
		$ancestor_ids = function_exists( 'get_ancestors' ) ? array_reverse( array_map( 'absint', (array) get_ancestors( (int) $term->term_id, 'product_cat', 'taxonomy' ) ) ) : array();
		foreach ( $ancestor_ids as $ancestor_id ) {
			$ancestor = get_term( $ancestor_id, 'product_cat' );
			if ( $ancestor instanceof WP_Term ) { $path[] = wp_strip_all_tags( (string) $ancestor->name ); }
		}
		$path[] = wp_strip_all_tags( (string) $term->name );
		if ( count( $path ) > count( $best_path ) ) { $best_path = $path; }
	}
	return implode( ' > ', array_slice( $best_path, 0, 3 ) );
}

/** Build a compact list of up to thirty actual published, priced product variations. */
function jluxe_seo_marketplace_feed_variants( WC_Product $product, string $store_currency, string $requested_currency ): array {
	if ( ! $product->is_type( 'variable' ) || ! method_exists( $product, 'get_children' ) ) { return array(); }
	$variants = array();
	foreach ( (array) $product->get_children() as $variation_id ) {
		$variation_id = absint( $variation_id );
		$variation = wc_get_product( $variation_id );
		if ( ! $variation instanceof WC_Product_Variation || 'publish' !== $variation->get_status() || ! is_numeric( $variation->get_price() ) || '' === (string) $variation->get_price() ) { continue; }
		$prices = array( 'price' => $variation->get_price(), 'regular' => $variation->get_regular_price() );
		$current_price = jluxe_seo_marketplace_feed_price( $prices['price'], $store_currency, $requested_currency );
		$regular_price = jluxe_seo_marketplace_feed_price( $prices['regular'], $store_currency, $requested_currency );
		if ( '' === $current_price ) { continue; }
		$attributes = method_exists( $variation, 'get_variation_attributes' ) ? (array) $variation->get_variation_attributes() : array();
		$attributes = array_filter( $attributes, static fn( $value ) => is_scalar( $value ) && '' !== trim( (string) $value ) );
		$variation_image = method_exists( $variation, 'get_image_id' ) ? absint( $variation->get_image_id() ) : 0;
		$image_url = $variation_image && function_exists( 'wp_get_attachment_image_url' ) ? (string) wp_get_attachment_image_url( $variation_image, 'large' ) : '';
		$variants[] = array(
			'variation_id' => $variation_id,
			'sku' => (string) $variation->get_sku(),
			'current_price' => $current_price,
			'old_price' => '' !== $regular_price && (float) $regular_price > (float) $current_price ? $regular_price : $current_price,
			'availability' => ( function_exists( 'jluxe_variation_raw_is_in_stock' ) ? jluxe_variation_raw_is_in_stock( $variation_id, (int) $product->get_id(), $variation ) : $variation->is_in_stock() ) && $variation->is_purchasable() ? 'instock' : 'outofstock',
			'attributes' => $attributes,
			'image_url' => $image_url,
		);
		if ( count( $variants ) >= 30 ) { break; }
	}
	return $variants;
}

/** Build one marketplace-feed product row using the same variation price/stock resolver as page metadata. */
function jluxe_seo_marketplace_feed_product( WC_Product $product, string $store_currency, string $requested_currency, bool $include_variants ): array {
	$product_id = (int) $product->get_id();
	$prices = jluxe_seo_marketplace_product_prices( $product );
	$current_price = jluxe_seo_marketplace_feed_price( $prices['price'] ?? '', $store_currency, $requested_currency );
	$regular_price = jluxe_seo_marketplace_feed_price( $prices['regular'] ?? '', $store_currency, $requested_currency );
	$gtin_data = jluxe_seo_extract_product_gtin( $product );
	$brand_names = jluxe_seo_get_brand_names( $product );
	$image_url = function_exists( 'get_the_post_thumbnail_url' ) ? (string) get_the_post_thumbnail_url( $product_id, 'large' ) : '';
	if ( '' === $image_url && function_exists( 'get_the_post_thumbnail_url' ) ) { $image_url = (string) get_the_post_thumbnail_url( $product_id, 'full' ); }
	$modified = function_exists( 'get_post_modified_time' ) ? (string) get_post_modified_time( 'c', true, $product_id ) : '';
	$row = array(
		'product_id' => $product_id,
		'title' => wp_strip_all_tags( (string) $product->get_name() ),
		'page_url' => (string) get_permalink( $product_id ),
		'image_url' => $image_url,
		'current_price' => $current_price,
		'old_price' => '' !== $regular_price && '' !== $current_price && (float) $regular_price > (float) $current_price ? $regular_price : $current_price,
		'currency' => 'IRR' === $requested_currency && 'IRT' === $store_currency ? 'IRR' : $store_currency,
		'availability' => ! empty( $prices['in_stock'] ) ? 'instock' : 'outofstock',
		'sku' => (string) $product->get_sku(),
		'gtin' => $gtin_data ? (string) reset( $gtin_data ) : '',
		'mpn' => sanitize_text_field( (string) get_post_meta( $product_id, '_jluxe_product_mpn', true ) ),
		'brand' => (string) ( $brand_names[0] ?? '' ),
		'category' => jluxe_seo_marketplace_product_category( $product_id ),
		'guarantee' => jluxe_seo_get_product_guarantee_text( $product ),
		'modified_gmt' => $modified,
	);
	if ( $include_variants && $product->is_type( 'variable' ) ) { $row['variants'] = jluxe_seo_marketplace_feed_variants( $product, $store_currency, $requested_currency ); }
	return $row;
}

/** Validate request parameters, serve the public paginated feed and cache each versioned parameter set. */
function jluxe_rest_marketplace_feed( WP_REST_Request $request ) {
	$settings = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
	$seo = (array) ( $settings['seo'] ?? array() );
	if ( array_key_exists( 'marketplace_feed_enabled', $seo ) && empty( $seo['marketplace_feed_enabled'] ) ) { return new WP_Error( 'jluxe_feed_disabled', 'Marketplace feed is disabled.', array( 'status' => 404 ) ); }
	$read_int = static function ( $value, int $default ) {
		if ( null === $value || '' === $value ) { return $default; }
		if ( is_int( $value ) ) { return $value; }
		return is_string( $value ) && 1 === preg_match( '/^\\d+$/', $value ) ? (int) $value : null;
	};
	$page = $read_int( $request->get_param( 'page' ), 1 );
	$per_page = $read_int( $request->get_param( 'per_page' ), 50 );
	$in_stock_only = $request->get_param( 'in_stock_only' );
	$include_variants = $request->get_param( 'include_variants' );
	if ( null !== $page && $page < 1 ) { $page = null; }
	if ( null !== $per_page && ( $per_page < 1 || $per_page > 100 ) ) { $per_page = null; }
	$valid_flag = static fn( $value ) => null === $value || '' === $value || in_array( $value, array( 0, 1, '0', '1' ), true );
	if ( null === $page || null === $per_page || ! $valid_flag( $in_stock_only ) || ! $valid_flag( $include_variants ) ) { return new WP_Error( 'jluxe_feed_invalid_parameter', 'Invalid marketplace feed parameter.', array( 'status' => 400 ) ); }
	$in_stock_only = '1' === (string) $in_stock_only;
	$include_variants = '1' === (string) $include_variants;
	$currency_param = $request->get_param( 'currency' );
	if ( null !== $currency_param && ! is_scalar( $currency_param ) ) { return new WP_Error( 'jluxe_feed_invalid_currency', 'Unsupported marketplace feed currency.', array( 'status' => 400 ) ); }
	$requested_currency = strtoupper( trim( (string) ( $currency_param ?? '' ) ) );
	if ( ! in_array( $requested_currency, array( '', 'IRR' ), true ) ) { return new WP_Error( 'jluxe_feed_invalid_currency', 'Unsupported marketplace feed currency.', array( 'status' => 400 ) ); }
	$store_currency = function_exists( 'get_woocommerce_currency' ) ? (string) get_woocommerce_currency() : 'IRT';
	$version = (string) get_option( 'jluxe_marketplace_feed_cache_version', '1' );
	$cache_args = array( 'page' => $page, 'per_page' => $per_page, 'in_stock_only' => $in_stock_only ? 1 : 0, 'include_variants' => $include_variants ? 1 : 0, 'currency' => $requested_currency, 'version' => $version );
	$cache_key = 'jluxe_mfeed_v1_' . substr( hash( 'sha256', wp_json_encode( $cache_args ) ), 0, 40 );
	$payload = get_transient( $cache_key );
	if ( ! is_array( $payload ) ) {
		$tax_query = array();
		$hidden_terms = function_exists( 'wc_get_product_visibility_term_ids' ) ? wc_get_product_visibility_term_ids() : array();
		$hidden_term = absint( $hidden_terms['exclude-from-catalog'] ?? 0 );
		if ( $hidden_term ) { $tax_query[] = array( 'taxonomy' => 'product_visibility', 'field' => 'term_taxonomy_id', 'terms' => array( $hidden_term ), 'operator' => 'NOT IN' ); }
		$query_args = array( 'post_type' => 'product', 'post_status' => 'publish', 'fields' => 'ids', 'orderby' => 'ID', 'order' => 'DESC', 'paged' => $page, 'posts_per_page' => $per_page, 'update_post_meta_cache' => true, 'update_post_term_cache' => true, 'no_found_rows' => false );
		if ( $tax_query ) { $query_args['tax_query'] = $tax_query; }
		if ( $in_stock_only ) { $query_args['meta_query'] = array( array( 'key' => '_stock_status', 'value' => 'instock', 'compare' => '=' ) ); }
		$query = new WP_Query( $query_args );
		$products = array();
		foreach ( (array) $query->posts as $product_id ) {
			$product = wc_get_product( absint( $product_id ) );
			if ( ! $product instanceof WC_Product ) { continue; }
			$prices = jluxe_seo_marketplace_product_prices( $product );
			if ( $in_stock_only && empty( $prices['in_stock'] ) ) { continue; }
			$products[] = jluxe_seo_marketplace_feed_product( $product, $store_currency, $requested_currency, $include_variants );
		}
		$store_name = trim( (string) ( $settings['identity']['site_name'] ?? '' ) ) ?: (string) get_bloginfo( 'name' );
		$payload = array(
			'store' => array( 'name' => $store_name, 'url' => home_url( '/' ), 'currency' => $store_currency ),
			'feed_currency' => ( 'IRR' === $requested_currency && 'IRT' === $store_currency ) ? 'IRR' : $store_currency,
			'pagination' => array( 'page' => $page, 'per_page' => $per_page, 'total' => (int) ( $query->found_posts ?? count( $products ) ), 'total_pages' => (int) ( $query->max_num_pages ?? 0 ), 'returned' => count( $products ) ),
			'generated_at' => gmdate( 'c' ),
			'products' => $products,
		);
		set_transient( $cache_key, $payload, 10 * MINUTE_IN_SECONDS );
	}
	$response = new WP_REST_Response( $payload, 200 );
	$response->header( 'Cache-Control', 'public, max-age=300' );
	$response->header( 'X-Robots-Tag', 'noindex, noarchive' );
	return $response;
}
function jluxe_register_marketplace_feed_route(): void {
	register_rest_route( 'jluxe/v1', '/marketplace-feed', array( 'methods' => WP_REST_Server::READABLE, 'callback' => 'jluxe_rest_marketplace_feed', 'permission_callback' => '__return_true' ) );
}
add_action( 'rest_api_init', 'jluxe_register_marketplace_feed_route' );

/** Emit Torob/Emalls product metadata using actual WooCommerce product/variation pricing. */
function jluxe_output_product_marketplace_meta(): void {
	if ( is_admin() || ! function_exists( 'is_product' ) || ! is_product() || ! function_exists( 'wc_get_product' ) ) { return; }
	$settings = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
	$seo = (array) ( $settings['seo'] ?? array() );
	if ( array_key_exists( 'torob_emalls_meta_enabled', $seo ) && empty( $seo['torob_emalls_meta_enabled'] ) ) { return; }
	$product = wc_get_product( get_queried_object_id() );
	if ( ! $product instanceof WC_Product ) { return; }
	$prices = jluxe_seo_marketplace_product_prices( $product );
	$current_price = jluxe_seo_marketplace_raw_price( $prices['price'] );
	$regular_price = jluxe_seo_marketplace_raw_price( $prices['regular'] );
	$old_price = ( '' !== $regular_price && '' !== $current_price && (float) $regular_price > (float) $current_price ) ? $regular_price : $current_price;
	$availability = ! empty( $prices['in_stock'] ) ? 'instock' : 'outofstock';
	$torob_meta_owned = jluxe_seo_torob_plugin_outputs_meta();
	if ( ! $torob_meta_owned ) {
	printf( '<meta name="product_id" content="%s">' . "\n", esc_attr( (string) $product->get_id() ) );
	printf( '<meta name="product_name" content="%s">' . "\n", esc_attr( wp_strip_all_tags( $product->get_name() ) ) );
	printf( '<meta name="product_price" content="%s">' . "\n", esc_attr( $current_price ) );
	printf( '<meta name="product_old_price" content="%s">' . "\n", esc_attr( $old_price ) );
	printf( '<meta name="availability" content="%s">' . "\n", esc_attr( $availability ) );
	$guarantee = jluxe_seo_get_product_guarantee_text( $product );
	if ( '' !== $guarantee ) { printf( '<meta name="guarantee" content="%s">' . "\n", esc_attr( $guarantee ) ); }
	}
	if ( ! function_exists( 'jluxe_seo_plugin_is_active' ) || ! jluxe_seo_plugin_is_active() ) {
		$currency = function_exists( 'get_woocommerce_currency' ) ? get_woocommerce_currency() : 'IRT';
		printf( '<meta property="product:price:amount" content="%s">' . "\n", esc_attr( $current_price ) );
		printf( '<meta property="product:price:currency" content="%s">' . "\n", esc_attr( $currency ) );
		printf( '<meta property="product:availability" content="%s">' . "\n", esc_attr( $availability ) );
	}
}
add_action( 'wp_head', 'jluxe_output_product_marketplace_meta', 5 );

/** Hook WooCommerce's standalone Product JSON-LD as well when no external SEO plugin owns it. */
function jluxe_seo_enrich_wc_product_schema( array $markup, $product = null ): array {
	if ( ! $product instanceof WC_Product || ( function_exists( 'jluxe_seo_plugin_is_active' ) && jluxe_seo_plugin_is_active() ) ) {
		return $markup;
	}
	$settings = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
	return jluxe_seo_enrich_product_node( $markup, $product, (array) ( $settings['seo'] ?? array() ) );
}
add_filter( 'woocommerce_structured_data_product', 'jluxe_seo_enrich_wc_product_schema', 20, 2 );

/** Build ItemList array of visible loop products for Shop & Product Archive schemas. */
function jluxe_seo_get_archive_item_list_entity( string $archive_url = '' ): ?array {
	global $wp_query;
	if ( ! $wp_query instanceof WP_Query || empty( $wp_query->posts ) || ! is_array( $wp_query->posts ) ) {
		return null;
	}
	$list_items = array();
	$position   = 1;
	foreach ( array_slice( $wp_query->posts, 0, 24 ) as $post_obj ) {
		if ( ! $post_obj instanceof WP_Post || 'product' !== $post_obj->post_type || 'publish' !== $post_obj->post_status ) {
			continue;
		}
		$item_url = (string) get_permalink( $post_obj->ID );
		if ( '' === $item_url ) {
			continue;
		}
		$list_items[] = array(
			'@type'    => 'ListItem',
			'position' => $position,
			'url'      => $item_url,
			'name'     => wp_strip_all_tags( get_the_title( $post_obj->ID ) ),
		);
		++$position;
	}
	if ( empty( $list_items ) ) {
		return null;
	}
	$entity = array(
		'@type'           => 'ItemList',
		'numberOfItems'   => count( $list_items ),
		'itemListElement' => $list_items,
	);
	if ( '' !== $archive_url ) {
		$entity['@id'] = trailingslashit( $archive_url ) . '#itemlist';
	}
	return $entity;
}

/** Apply the single source of truth for the store's Organization/OnlineStore entity. */
function jluxe_seo_enrich_organization_node( array $node, array $settings ): array {
	$seo = (array) ( $settings['seo'] ?? array() );
	$description = jluxe_seo_plain_text( (string) ( $settings['identity']['short_description'] ?? '' ) );
	if ( '' !== $description && empty( $node['description'] ) ) { $node['description'] = $description; }

	$phones = array();
	if ( function_exists( 'jluxe_schema_telephone' ) ) {
		$phones = array_values( array_filter( array_unique( array_map( 'jluxe_schema_telephone', array( $settings['contact']['phone'] ?? '', $settings['contact']['phone_secondary'] ?? '' ) ) ) ) );
	}
	$email = sanitize_email( (string) ( $settings['contact']['email'] ?? '' ) );
	if ( empty( $node['contactPoint'] ) && ( $phones || is_email( $email ) ) ) {
		$contact = array( '@type' => 'ContactPoint', 'contactType' => 'customer service' );
		if ( $phones ) { $contact['telephone'] = 1 === count( $phones ) ? $phones[0] : $phones; }
		if ( is_email( $email ) ) { $contact['email'] = $email; }
		$node['contactPoint'] = $contact;
	}
	if ( ! empty( $node['contactPoint'] ) ) {
		$contact_points = isset( $node['contactPoint'][0] ) && is_array( $node['contactPoint'][0] ) ? $node['contactPoint'] : array( $node['contactPoint'] );
		foreach ( $contact_points as &$contact_point ) {
			if ( ! is_array( $contact_point ) ) { continue; }
			if ( empty( $contact_point['availableLanguage'] ) ) { $contact_point['availableLanguage'] = array( 'Persian', 'fa' ); }
			if ( empty( $contact_point['description'] ) && ! empty( $settings['footer']['support_hours'] ) ) { $contact_point['description'] = jluxe_seo_plain_text( (string) $settings['footer']['support_hours'] ); }
		}
		unset( $contact_point );
		$node['contactPoint'] = isset( $node['contactPoint'][0] ) && is_array( $node['contactPoint'][0] ) ? $contact_points : reset( $contact_points );
	}

	$address = jluxe_seo_plain_text( (string) ( $settings['contact']['address'] ?? '' ) );
	if ( '' !== $address && empty( $node['address'] ) ) { $node['address'] = array( '@type' => 'PostalAddress', 'streetAddress' => $address, 'addressCountry' => 'IR' ); }
	elseif ( is_array( $node['address'] ?? null ) && empty( $node['address']['addressCountry'] ) ) { $node['address']['addressCountry'] = 'IR'; }
	if ( empty( $node['areaServed'] ) ) { $node['areaServed'] = array( '@type' => 'Country', 'name' => 'IR' ); }

	$types = is_array( $node['@type'] ?? null ) ? $node['@type'] : array( $node['@type'] ?? '' );
	$types = array_values( array_filter( $types, 'is_scalar' ) );
	$is_org_entity = (bool) array_intersect( array( 'Organization', 'LocalBusiness', 'Store' ), $types );
	if ( $is_org_entity && ! in_array( 'OnlineStore', $types, true ) ) { $types[] = 'OnlineStore'; }
	$allowed_subtypes = array( 'HomeGoodsStore', 'JewelryStore', 'ClothingStore', 'ElectronicsStore', 'HardwareStore', 'Store' );
	$subtype = is_scalar( $seo['store_schema_subtype'] ?? null ) ? (string) $seo['store_schema_subtype'] : '';
	if ( $is_org_entity && in_array( $subtype, $allowed_subtypes, true ) && ! in_array( $subtype, $types, true ) ) { $types[] = $subtype; }
	if ( isset( $node['@type'] ) ) { $node['@type'] = array_values( array_unique( $types ) ); }

	$same_as = array();
	$raw_same_as = array_merge( (array) ( $node['sameAs'] ?? array() ), (array) ( $seo['entity_same_as_urls'] ?? array() ) );
	foreach ( (array) ( $settings['social'] ?? array() ) as $row ) {
		if ( is_array( $row ) && ! empty( $row['enabled'] ) && ! empty( $row['url'] ) ) { $raw_same_as[] = $row['url']; }
	}
	foreach ( $raw_same_as as $raw_url ) {
		if ( ! is_scalar( $raw_url ) ) { continue; }
		$url = esc_url_raw( trim( (string) $raw_url ), array( 'http', 'https' ) );
		$parts = $url ? wp_parse_url( $url ) : false;
		if ( is_array( $parts ) && in_array( strtolower( (string) ( $parts['scheme'] ?? '' ) ), array( 'http', 'https' ), true ) && ! empty( $parts['host'] ) && ! in_array( $url, $same_as, true ) ) { $same_as[] = $url; }
	}
	if ( $same_as ) { $node['sameAs'] = $same_as; }

	$allowed_days = array( 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday' );
	$days = array_values( array_intersect( $allowed_days, array_unique( array_map( 'strval', array_filter( (array) ( $seo['opening_hours_days'] ?? array() ), 'is_scalar' ) ) ) ) );
	$opens = is_scalar( $seo['opening_hours_opens'] ?? null ) ? trim( (string) $seo['opening_hours_opens'] ) : '';
	$closes = is_scalar( $seo['opening_hours_closes'] ?? null ) ? trim( (string) $seo['opening_hours_closes'] ) : '';
	$valid_time = static fn( $time ) => 1 === preg_match( '/^(?:[01]\d|2[0-3]):[0-5]\d$/', $time );
	if ( $days && $valid_time( $opens ) && $valid_time( $closes ) && empty( $node['openingHoursSpecification'] ) ) {
		$node['openingHoursSpecification'] = array( '@type' => 'OpeningHoursSpecification', 'dayOfWeek' => array_map( static fn( $day ) => 'https://schema.org/' . $day, $days ), 'opens' => $opens, 'closes' => $closes );
	}
	return $node;
}

/** Resolve only canonical, first-page product category/brand term context for archive FAQ and Brand schema. */
function jluxe_seo_archive_term_schema_context(): array {
	if ( ( function_exists( 'is_paged' ) && is_paged() ) || ( function_exists( 'jluxe_is_filtered_catalog_request' ) && jluxe_is_filtered_catalog_request() ) ) { return array(); }
	$term = function_exists( 'get_queried_object' ) ? get_queried_object() : null;
	if ( ! $term instanceof WP_Term || ( 'product_cat' !== $term->taxonomy && ! in_array( $term->taxonomy, jluxe_seo_brand_taxonomies(), true ) ) ) { return array(); }
	$term_link = get_term_link( $term );
	if ( is_wp_error( $term_link ) || ! is_string( $term_link ) || '' === $term_link ) { return array(); }
	$faq_items = function_exists( 'jluxe_seo_get_term_faq_items' ) ? jluxe_seo_get_term_faq_items( (int) $term->term_id ) : array();
	return array(
		'term' => $term,
		'url' => $term_link,
		'is_brand' => in_array( $term->taxonomy, jluxe_seo_brand_taxonomies(), true ),
		'faq_entities' => jluxe_seo_faq_items_to_schema_entities( $faq_items ),
	);
}

/** Create a normalized Brand schema node for an unfiltered first-page brand archive. */
function jluxe_seo_archive_brand_node( array $context ): array {
	$term = $context['term'] ?? null;
	if ( ! ( $term instanceof WP_Term ) || empty( $context['is_brand'] ) ) { return array(); }
	$node = array( '@type' => 'Brand', '@id' => trailingslashit( (string) $context['url'] ) . '#brand', 'name' => wp_strip_all_tags( (string) $term->name ), 'url' => (string) $context['url'] );
	$description = jluxe_seo_plain_text( (string) $term->description );
	if ( '' !== $description ) { $node['description'] = $description; }
	return $node;
}

/**
 * Integrate custom Zarrin store/product/FAQ/Q&A/archive entities directly inside Rank Math PRO's JSON-LD graph.
 */
function jluxe_rankmath_enrich_json_ld( $data, $jsonld = null ) {
	if ( ! is_array( $data ) || is_admin() ) {
		return $data;
	}
	$settings     = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
	$seo_settings = (array) ( $settings['seo'] ?? array() );
	if ( array_key_exists( 'rankmath_sync_custom_data', $seo_settings ) && empty( $seo_settings['rankmath_sync_custom_data'] ) ) {
		return $data;
	}


	$is_single_product = function_exists( 'is_product' ) && is_product();
	$product           = $is_single_product && function_exists( 'wc_get_product' )
		? wc_get_product( get_queried_object_id() )
		: null;
	if ( ! $product instanceof WC_Product ) {
		$product = null;
	}

	// Pass 1: Enrich existing nodes cleanly whether Rank Math stores flat keys or @graph items.
	$archive_context = jluxe_seo_archive_term_schema_context();
	$archive_faq_entities = (array) ( $archive_context['faq_entities'] ?? array() );
	$archive_brand_node = jluxe_seo_archive_brand_node( $archive_context );
	$faq_merged_into_existing = false;
	$product_faq_entities     = array();
	$page_faq_entities        = array();
	$has_item_list            = false;
	$has_brand_node           = false;
	$has_video_object         = false;
	$product_video_schema     = $product ? jluxe_seo_build_product_video_schema( $product ) : null;
	$is_about_page = ( function_exists( 'is_page' ) && is_page( 'about-us' ) ) || ( function_exists( 'is_page_template' ) && is_page_template( 'page-about-us.php' ) );
	$is_blog_post = function_exists( 'is_singular' ) && is_singular( 'post' );
	$is_product_page = function_exists( 'is_product' ) && is_product();

	if ( $product ) {
		$product_faq_entities = jluxe_seo_faq_items_to_schema_entities( jluxe_seo_get_product_merged_faq_items( (int) $product->get_id() ) );
	} elseif ( is_page( 'faq' ) || is_page_template( 'page-faq.php' ) ) {
		$page_faq_entities = jluxe_seo_faq_items_to_schema_entities( (array) ( $settings['faq']['items'] ?? array() ) );
	}

	$visit_node = static function ( array $node ) use (
		$settings,
		$product,
		$seo_settings,
		$product_faq_entities,
		$page_faq_entities,
		$archive_faq_entities,
		&$faq_merged_into_existing,
		&$has_item_list,
		&$has_video_object,
		&$has_brand_node,
		$is_about_page,
		$is_blog_post,
		$is_product_page
	): array {
		if ( jluxe_seo_entity_has_type( $node, 'Organization' ) || jluxe_seo_entity_has_type( $node, 'LocalBusiness' ) || jluxe_seo_entity_has_type( $node, 'Store' ) ) {
			$node = jluxe_seo_enrich_organization_node( $node, $settings );
		}
		if ( $product && jluxe_seo_entity_has_type( $node, 'Product' ) ) {
			$node = jluxe_seo_enrich_product_node( $node, $product, $seo_settings );
		}
		if ( jluxe_seo_entity_has_type( $node, 'Brand' ) ) { $has_brand_node = true; }
		if ( jluxe_seo_entity_has_type( $node, 'FAQPage' ) ) {
			$extra = ! empty( $product_faq_entities ) ? $product_faq_entities : ( ! empty( $page_faq_entities ) ? $page_faq_entities : $archive_faq_entities );
			if ( ! empty( $extra ) ) {
				$existing_q = is_array( $node['mainEntity'] ?? null ) ? $node['mainEntity'] : array();
				$seen_q     = array();
				foreach ( $existing_q as $item ) {
					if ( is_array( $item ) && ! empty( $item['name'] ) ) {
						$seen_q[ trim( (string) $item['name'] ) ] = true;
					}
				}
				foreach ( $extra as $ex ) {
					if ( ! isset( $seen_q[ $ex['name'] ] ) ) {
						$existing_q[]               = $ex;
						$seen_q[ $ex['name'] ]      = true;
					}
				}
				$node['mainEntity']       = $existing_q;
				$faq_merged_into_existing = true;
			}
		}
		if ( $is_about_page && jluxe_seo_entity_has_type( $node, 'WebPage' ) ) {
			$type = $node['@type'] ?? 'WebPage'; $types = is_array( $type ) ? $type : array( $type );
			if ( ! in_array( 'AboutPage', $types, true ) ) { $types[] = 'AboutPage'; }
			$node['@type'] = array_values( array_unique( $types ) );
			if ( empty( $node['about'] ) ) { $node['about'] = array( '@id' => home_url( '/#organization' ) ); }
		}
		if ( $is_blog_post && ( jluxe_seo_entity_has_type( $node, 'Article' ) || jluxe_seo_entity_has_type( $node, 'BlogPosting' ) || jluxe_seo_entity_has_type( $node, 'WebPage' ) ) && empty( $node['speakable'] ) ) {
			$node['speakable'] = array( '@type' => 'SpeakableSpecification', 'cssSelector' => array( '.jluxe-article-header h1', '.jluxe-article-content > p:first-of-type' ) );
		}
		if ( $is_product_page && jluxe_seo_entity_has_type( $node, 'WebPage' ) && empty( $node['speakable'] ) ) {
			$node['speakable'] = array( '@type' => 'SpeakableSpecification', 'cssSelector' => array( '.cp3-title', '[data-jluxe-product-title]', '.cp3-short-body', '[data-jluxe-short-desc-text]' ) );
		}
		if ( jluxe_seo_entity_has_type( $node, 'VideoObject' ) ) { $has_video_object = true; }
		if ( jluxe_seo_entity_has_type( $node, 'ItemList' ) ) {
			$has_item_list = true;
		}
		return $node;
	};

	foreach ( $data as $key => $value ) {
		if ( ! is_array( $value ) ) {
			continue;
		}
		if ( '@graph' === $key ) {
			foreach ( $value as $idx => $graph_item ) {
				if ( is_array( $graph_item ) ) {
					$data['@graph'][ $idx ] = $visit_node( $graph_item );
				}
			}
		} else {
			$data[ $key ] = $visit_node( $value );
		}
	}

	if ( $product_video_schema && ! $has_video_object ) {
		$contains_video = static function ( $value ) use ( &$contains_video ): bool {
			if ( ! is_array( $value ) ) { return false; }
			if ( jluxe_seo_entity_has_type( $value, 'VideoObject' ) ) { return true; }
			foreach ( $value as $child ) { if ( is_array( $child ) && $contains_video( $child ) ) { return true; } }
			return false;
		};
		$has_video_object = $contains_video( $data );
		if ( ! $has_video_object ) {
			if ( isset( $data['@graph'] ) && is_array( $data['@graph'] ) ) { $data['@graph'][] = $product_video_schema; }
			else { $data['jluxeVideoObject'] = $product_video_schema; }
		}
	}

	// Pass 2: Append FAQPage if not already present inside Rank Math's graph.
	$faq_entities = ! empty( $product_faq_entities ) ? $product_faq_entities : ( ! empty( $page_faq_entities ) ? $page_faq_entities : $archive_faq_entities );
	if ( ! $faq_merged_into_existing && ! empty( $faq_entities ) ) {
		$queried_id  = (int) get_queried_object_id();
		$current_url = ! empty( $archive_context['url'] ) ? (string) $archive_context['url'] : ( $queried_id > 0 ? (string) get_permalink( $queried_id ) : '' );
		$faq_node    = array(
			'@type'      => 'FAQPage',
			'@id'        => ( '' !== $current_url ? trailingslashit( $current_url ) : home_url( '/' ) ) . '#faq',
			'mainEntity' => $faq_entities,
		);
		if ( '' !== $current_url ) {
			$faq_node['mainEntityOfPage'] = array( '@id' => $current_url . '#webpage' );
		}
		if ( isset( $data['@graph'] ) && is_array( $data['@graph'] ) ) {
			$data['@graph'][] = $faq_node;
		} else {
			$data['jluxeFaqPage'] = $faq_node;
		}
	}

	if ( $archive_brand_node && ! $has_brand_node ) {
		if ( isset( $data['@graph'] ) && is_array( $data['@graph'] ) ) { $data['@graph'][] = $archive_brand_node; }
		else { $data['jluxeArchiveBrand'] = $archive_brand_node; }
	}

	// Pass 3: Append ItemList on product archives (Shop / Category / Tag / Brand) when missing.
	$is_product_archive = ( function_exists( 'is_shop' ) && is_shop() )
		|| ( function_exists( 'is_product_taxonomy' ) && is_product_taxonomy() )
		|| is_tax( jluxe_seo_brand_taxonomies() );
	if ( $is_product_archive && ! $has_item_list ) {
		$archive_url = '';
		if ( function_exists( 'is_shop' ) && is_shop() && function_exists( 'wc_get_page_permalink' ) ) {
			$archive_url = (string) wc_get_page_permalink( 'shop' );
		} elseif ( get_queried_object() instanceof WP_Term ) {
			$term_link = get_term_link( get_queried_object() );
			if ( ! is_wp_error( $term_link ) ) {
				$archive_url = (string) $term_link;
			}
		}
		$item_list = jluxe_seo_get_archive_item_list_entity( $archive_url );
		if ( is_array( $item_list ) ) {
			if ( isset( $data['@graph'] ) && is_array( $data['@graph'] ) ) {
				$data['@graph'][] = $item_list;
			} else {
				$data['jluxeItemList'] = $item_list;
			}
		}
	}

	return $data;
}
add_filter( 'rank_math/json_ld', 'jluxe_rankmath_enrich_json_ld', 99, 2 );

/** Output standalone FAQPage (for page-faq) and CollectionPage/ItemList (for product archives) when no SEO plugin is active. */
function jluxe_output_standalone_page_schemas(): void {
	if ( is_admin() || ( function_exists( 'jluxe_seo_plugin_is_active' ) && jluxe_seo_plugin_is_active() ) ) {
		return;
	}

	$settings = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();

	if ( ( ( function_exists( 'is_page' ) && is_page( 'about-us' ) ) || ( function_exists( 'is_page_template' ) && is_page_template( 'page-about-us.php' ) ) ) && function_exists( 'jluxe_jsonld_encode' ) ) {
		$page_id = (int) get_queried_object_id(); $url = (string) get_permalink( $page_id );
		$description = function_exists( 'jluxe_seo_plain_text' ) ? jluxe_seo_plain_text( (string) ( get_post_field( 'post_excerpt', $page_id ) ?: get_post_field( 'post_content', $page_id ) ) ) : wp_strip_all_tags( (string) get_post_field( 'post_content', $page_id ) );
		$schema = array( '@context' => 'https://schema.org', '@type' => 'AboutPage', '@id' => $url . '#webpage', 'url' => $url, 'name' => wp_strip_all_tags( (string) get_the_title( $page_id ) ), 'description' => $description, 'about' => array( '@id' => home_url( '/#organization' ) ) );
		echo '<script type="application/ld+json">' . jluxe_jsonld_encode( $schema ) . '</script>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}

	if ( is_page( 'faq' ) || is_page_template( 'page-faq.php' ) ) {
		$entities = jluxe_seo_faq_items_to_schema_entities( (array) ( $settings['faq']['items'] ?? array() ) );
		if ( ! empty( $entities ) && function_exists( 'jluxe_jsonld_encode' ) ) {
			$url    = (string) get_permalink( get_queried_object_id() );
			$schema = array(
				'@context'   => 'https://schema.org',
				'@type'      => 'FAQPage',
				'@id'        => ( '' !== $url ? trailingslashit( $url ) : home_url( '/faq/' ) ) . '#faq',
				'name'       => get_the_title( get_queried_object_id() ) ?: 'سوالات متداول',
				'mainEntity' => $entities,
			);
			echo '<script type="application/ld+json">' . jluxe_jsonld_encode( $schema ) . '</script>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
		return;
	}

	$is_product_archive = ( function_exists( 'is_shop' ) && is_shop() )
		|| ( function_exists( 'is_product_taxonomy' ) && is_product_taxonomy() )
		|| is_tax( jluxe_seo_brand_taxonomies() );
	$archive_context = jluxe_seo_archive_term_schema_context();
	$archive_brand_node = jluxe_seo_archive_brand_node( $archive_context );
	if ( $is_product_archive && function_exists( 'jluxe_jsonld_encode' ) ) {
		$archive_url = '';
		$title       = '';
		if ( function_exists( 'is_shop' ) && is_shop() && function_exists( 'wc_get_page_permalink' ) ) {
			$archive_url = (string) wc_get_page_permalink( 'shop' );
			$title       = get_the_title( wc_get_page_id( 'shop' ) ) ?: 'فروشگاه';
		} elseif ( get_queried_object() instanceof WP_Term ) {
			$term      = get_queried_object();
			$term_link = get_term_link( $term );
			$archive_url = ! is_wp_error( $term_link ) ? (string) $term_link : '';
			$title       = $term->name;
		}
		$item_list = jluxe_seo_get_archive_item_list_entity( $archive_url );
		if ( is_array( $item_list ) || $archive_brand_node ) {
			$schema = array( '@context' => 'https://schema.org', '@type' => 'CollectionPage', 'name' => wp_strip_all_tags( $title ), 'url' => $archive_url ?: home_url( '/' ) );
			if ( is_array( $item_list ) ) { $schema['mainEntity'] = $item_list; }
			if ( $archive_brand_node ) { $schema['about'] = $archive_brand_node; }
			echo '<script type="application/ld+json">' . jluxe_jsonld_encode( $schema ) . '</script>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
	}
	$archive_faq_entities = (array) ( $archive_context['faq_entities'] ?? array() );
	if ( $archive_faq_entities && function_exists( 'jluxe_jsonld_encode' ) ) {
		$archive_url = (string) $archive_context['url'];
		$faq_schema = array( '@context' => 'https://schema.org', '@type' => 'FAQPage', '@id' => trailingslashit( $archive_url ) . '#faq', 'mainEntity' => $archive_faq_entities, 'mainEntityOfPage' => array( '@id' => $archive_url . '#webpage' ) );
		echo '<script type="application/ld+json">' . jluxe_jsonld_encode( $faq_schema ) . '</script>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
	if ( function_exists( 'is_product' ) && is_product() && function_exists( 'wc_get_product' ) && function_exists( 'jluxe_jsonld_encode' ) ) {
		$video_product = wc_get_product( get_queried_object_id() );
		if ( $video_product instanceof WC_Product ) { $video_schema = jluxe_seo_build_product_video_schema( $video_product ); if ( $video_schema ) { $video_schema['@context'] = 'https://schema.org'; echo '<script type="application/ld+json">' . jluxe_jsonld_encode( $video_schema ) . '</script>' . "\n"; } }
	}
}
add_action( 'wp_head', 'jluxe_output_standalone_page_schemas', 24 );

/**
 * Fill empty product image alt attributes cleanly for Google Images & AI crawlers
 * without overwriting human-authored alt texts.
 */
function jluxe_seo_product_image_alt_fallback( array $attr, $attachment = null ): array {
	if ( is_admin() ) {
		return $attr;
	}
	if ( ! empty( $attr['alt'] ) && '' !== trim( (string) $attr['alt'] ) ) {
		return $attr;
	}
	$settings = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
	$seo      = (array) ( $settings['seo'] ?? array() );
	if ( array_key_exists( 'auto_image_alt', $seo ) && empty( $seo['auto_image_alt'] ) ) {
		return $attr;
	}

	global $product;
	$ctx_product = null;
	if ( $product instanceof WC_Product ) {
		$ctx_product = $product;
	} elseif ( function_exists( 'is_product' ) && is_product() && function_exists( 'wc_get_product' ) ) {
		$maybe = wc_get_product( get_queried_object_id() );
		if ( $maybe instanceof WC_Product ) {
			$ctx_product = $maybe;
		}
	}

	if ( ! $ctx_product instanceof WC_Product ) {
		return $attr;
	}

	$name   = trim( wp_strip_all_tags( $ctx_product->get_name() ) );
	$brands = jluxe_seo_get_brand_names( $ctx_product );
	if ( '' !== $name ) {
		$has_brand_in_name = ! empty( $brands ) && false !== ( jluxe_stripos( $name, $brands[0] ) );
		$alt               = ( ! empty( $brands ) && ! $has_brand_in_name ) ? ( $name . ' | ' . $brands[0] ) : $name;
		$attr['alt']       = $alt;
	}
	return $attr;
}
add_filter( 'wp_get_attachment_image_attributes', 'jluxe_seo_product_image_alt_fallback', 20, 2 );

/** Emit discoverable alternate link for GEO /llms.txt in <head>. */
function jluxe_output_llms_txt_head_link(): void {
	if ( is_admin() ) {
		return;
	}
	$settings = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
	$seo      = (array) ( $settings['seo'] ?? array() );
	if ( array_key_exists( 'llms_txt_enabled', $seo ) && empty( $seo['llms_txt_enabled'] ) ) {
		return;
	}
	echo '<link rel="alternate" type="text/plain" title="LLMs Store Guide" href="' . esc_url( home_url( '/llms.txt' ) ) . '" />' . "\n";
}
add_action( 'wp_head', 'jluxe_output_llms_txt_head_link', 4 );

/** Check product visibility and real stock, including whether any variation can actually sell. */
function jluxe_seo_llms_product_is_available( $product ): bool {
	if ( ! $product instanceof WC_Product || 'publish' !== $product->get_status() || ( method_exists( $product, 'get_catalog_visibility' ) && 'hidden' === $product->get_catalog_visibility() ) ) { return false; }
	if ( method_exists( $product, 'is_visible' ) && ! $product->is_visible() ) { return false; }
	if ( $product->is_type( 'variable' ) && method_exists( $product, 'get_children' ) ) {
		foreach ( (array) $product->get_children() as $variation_id ) {
			$variation_id = absint( $variation_id );
			$variation = wc_get_product( $variation_id );
			if ( ! $variation instanceof WC_Product_Variation || 'publish' !== $variation->get_status() || ! $variation->is_purchasable() ) { continue; }
			$stock = function_exists( 'jluxe_variation_raw_is_in_stock' ) ? jluxe_variation_raw_is_in_stock( $variation_id, (int) $product->get_id(), $variation ) : $variation->is_in_stock();
			if ( $stock ) { return true; }
		}
		return false;
	}
	return method_exists( $product, 'get_stock_status' ) && 'instock' === $product->get_stock_status() && $product->is_in_stock();
}

/** Select top sellers first, then fill the requested limit with the newest eligible in-stock products. */
function jluxe_seo_llms_catalog_products( bool $full ): array {
	$limit = $full ? 150 : 18;
	$picked = array();
	global $wpdb;
	if ( isset( $wpdb ) && method_exists( $wpdb, 'get_col' ) && method_exists( $wpdb, 'prepare' ) && method_exists( $wpdb, 'get_var' ) ) {
		$table = $wpdb->prefix . 'wc_product_meta_lookup';
		$table_exists = get_transient( 'jluxe_llms_lookup_exists_v1' );
		if ( false === $table_exists ) {
			$table_exists = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $table ) ) === $table ? '1' : '0';
			set_transient( 'jluxe_llms_lookup_exists_v1', $table_exists, DAY_IN_SECONDS );
		}
		if ( '1' === (string) $table_exists ) {
			$visibility = function_exists( 'wc_get_product_visibility_term_ids' ) ? wc_get_product_visibility_term_ids() : array();
			$hidden_ids = array_values( array_filter( array_map( 'absint', array( $visibility['exclude-from-catalog'] ?? 0, $visibility['exclude-from-search'] ?? 0 ) ) ) );
			$hidden_sql = $hidden_ids ? ' AND NOT EXISTS (SELECT 1 FROM ' . $wpdb->term_relationships . ' tr JOIN ' . $wpdb->term_taxonomy . ' tt ON tt.term_taxonomy_id = tr.term_taxonomy_id WHERE tr.object_id = p.ID AND tt.taxonomy = \'product_visibility\' AND tt.term_id IN (' . implode( ',', $hidden_ids ) . '))' : '';
			$sql = $wpdb->prepare( 'SELECT l.product_id FROM ' . $table . ' l INNER JOIN ' . $wpdb->posts . ' p ON p.ID = l.product_id WHERE p.post_type = %s AND p.post_status = %s AND l.stock_status = %s AND l.total_sales > 0' . $hidden_sql . ' ORDER BY l.total_sales DESC, p.ID DESC LIMIT %d', 'product', 'publish', 'instock', $limit );
			$ids = array_values( array_filter( array_map( 'absint', (array) $wpdb->get_col( $sql ) ) ) );
			if ( $ids && function_exists( 'wc_get_products' ) ) {
				$leaders = wc_get_products( array( 'include' => $ids, 'orderby' => 'include', 'limit' => count( $ids ), 'status' => 'publish' ) );
				foreach ( (array) $leaders as $product ) {
					if ( count( $picked ) >= $limit ) { break; }
					if ( jluxe_seo_llms_product_is_available( $product ) ) { $picked[ (int) $product->get_id() ] = $product; }
				}
			}
		}
	}
	$recent_exclude = array_map( 'intval', array_keys( $picked ) );
	$page = 1;
	$seen_recent_ids = array();
	while ( count( $picked ) < $limit && function_exists( 'wc_get_products' ) ) {
		$batch_limit = max( 50, $limit - count( $picked ) );
		$recent = wc_get_products( array( 'status' => 'publish', 'stock_status' => 'instock', 'visibility' => 'visible', 'orderby' => 'date', 'order' => 'DESC', 'exclude' => $recent_exclude, 'limit' => $batch_limit, 'page' => $page ) );
		if ( empty( $recent ) ) { break; }
		$new_ids = 0;
		foreach ( (array) $recent as $product ) {
			if ( ! $product instanceof WC_Product ) { continue; }
			$product_id = (int) $product->get_id();
			if ( isset( $seen_recent_ids[ $product_id ] ) ) { continue; }
			$seen_recent_ids[ $product_id ] = true; ++$new_ids;
			if ( count( $picked ) >= $limit ) { break; }
			if ( jluxe_seo_llms_product_is_available( $product ) ) { $picked[ $product_id ] = $product; }
		}
		if ( count( $picked ) >= $limit || count( (array) $recent ) < $batch_limit || 0 === $new_ids ) { break; }
		++$page;
	}
	return array_values( $picked );
}

/** Build cached Markdown guide text for AI crawlers (/llms.txt and /llms-full.txt) strictly from real DB records. */
function jluxe_build_llms_txt_content( bool $full = false ): string {
	$cache_key = $full ? 'jluxe_llms_txt_full_v3' : 'jluxe_llms_txt_summary_v3';
	$cached    = get_transient( $cache_key );
	if ( is_string( $cached ) && '' !== $cached ) {
		return $cached;
	}

	$settings  = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
	$seo       = (array) ( $settings['seo'] ?? array() );
	$site_name = trim( (string) ( $settings['identity']['site_name'] ?? '' ) );
	if ( '' === $site_name ) {
		$site_name = trim( (string) get_bloginfo( 'name' ) ) ?: 'Zarrin Store';
	}
	$short_desc = trim( (string) ( $settings['identity']['short_description'] ?? '' ) );
	if ( '' === $short_desc ) {
		$short_desc = trim( (string) get_bloginfo( 'description' ) );
	}
	$short_desc = function_exists( 'jluxe_seo_plain_text' ) ? jluxe_seo_plain_text( $short_desc ) : wp_strip_all_tags( $short_desc );

	$lines   = array();
	$lines[] = '# ' . $site_name;
	$lines[] = '';
	if ( '' !== $short_desc ) {
		$lines[] = '> ' . $short_desc;
		$lines[] = '';
	}
	$lines[] = '- Website: ' . home_url( '/' );
	$currency = function_exists( 'get_woocommerce_currency' ) ? get_woocommerce_currency() : 'IRT';
	$lines[]  = '- Store Currency: ' . ( 'IRT' === $currency ? 'Iranian Toman (IRT)' : $currency );
	$phone    = trim( (string) ( $settings['contact']['phone'] ?? '' ) );
	$email    = sanitize_email( (string) ( $settings['contact']['email'] ?? '' ) );
	$hours    = trim( (string) ( $settings['footer']['support_hours'] ?? '' ) );
	$address  = trim( wp_strip_all_tags( (string) ( $settings['contact']['address'] ?? '' ) ) );
	if ( '' !== $phone ) {
		$lines[] = '- Support Phone: ' . $phone;
	}
	if ( is_email( $email ) ) {
		$lines[] = '- Email: ' . $email;
	}
	if ( '' !== $hours ) {
		$lines[] = '- Support Hours: ' . $hours;
	}
	if ( '' !== $address ) {
		$lines[] = '- Address: ' . $address;
	}
	$social_links = array();
	foreach ( (array) ( $settings['social'] ?? array() ) as $social_key => $social_row ) {
		if ( ! is_array( $social_row ) || empty( $social_row['enabled'] ) || empty( $social_row['url'] ) ) { continue; }
		$social_url = esc_url_raw( (string) $social_row['url'] );
		if ( '' === $social_url ) { continue; }
		$social_label = trim( wp_strip_all_tags( (string) ( $social_row['label'] ?? $social_row['name'] ?? $social_row['platform'] ?? ucfirst( sanitize_key( (string) $social_key ) ) ) ) );
		$social_links[] = '[' . ( '' !== $social_label ? $social_label : 'Social' ) . '](' . $social_url . ')';
	}
	if ( $social_links ) { $lines[] = '- Social: ' . implode( ' | ', array_unique( $social_links ) ); }
	$lines[] = '';
	$lines[] = '## Store Facts & Policies';
	$lines[] = '- Last-Updated: ' . gmdate( 'c' );
	global $wpdb;
	$active_stock_count = 0;
	if ( isset( $wpdb ) && method_exists( $wpdb, 'get_var' ) && method_exists( $wpdb, 'prepare' ) ) {
		$posts_table = $wpdb->posts ?? $wpdb->prefix . 'posts'; $meta_table = $wpdb->postmeta ?? $wpdb->prefix . 'postmeta';
		$active_stock_count = absint( $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$posts_table} p WHERE p.post_type = %s AND p.post_status = %s AND EXISTS (SELECT 1 FROM {$meta_table} stock WHERE stock.post_id = p.ID AND stock.meta_key = %s AND stock.meta_value = %s)", 'product', 'publish', '_stock_status', 'instock' ) ) );
	}
	$lines[] = '- Active In-Stock Catalog Size: ' . $active_stock_count . ' products';
	if ( ! array_key_exists( 'marketplace_feed_enabled', $seo ) || ! empty( $seo['marketplace_feed_enabled'] ) ) { $lines[] = '- Live Paginated Product Feed (JSON): ' . rest_url( 'jluxe/v1/marketplace-feed' ) . ' (supports ?page=1&per_page=50&in_stock_only=1&include_variants=1&currency=IRR)'; }
	$shipping_titles = array(); $free_shipping_facts = array();
	if ( class_exists( 'WC_Shipping_Zones' ) && method_exists( 'WC_Shipping_Zones', 'get_zones' ) ) {
		$zone_objects = array();
		foreach ( (array) WC_Shipping_Zones::get_zones() as $zone ) {
			if ( $zone instanceof WC_Shipping_Zone ) { $zone_objects[] = $zone; }
			elseif ( is_array( $zone ) && isset( $zone['zone_id'] ) && method_exists( 'WC_Shipping_Zones', 'get_zone' ) ) { $zone_objects[] = WC_Shipping_Zones::get_zone( absint( $zone['zone_id'] ) ); }
		}
		if ( method_exists( 'WC_Shipping_Zones', 'get_zone' ) ) { $zone_objects[] = WC_Shipping_Zones::get_zone( 0 ); }
		foreach ( $zone_objects as $zone ) {
			if ( ! $zone instanceof WC_Shipping_Zone || ! method_exists( $zone, 'get_shipping_methods' ) ) { continue; }
			foreach ( (array) $zone->get_shipping_methods( true ) as $method ) {
				if ( ! is_object( $method ) || 'no' === ( $method->enabled ?? 'yes' ) ) { continue; }
				$title = method_exists( $method, 'get_title' ) ? trim( wp_strip_all_tags( (string) $method->get_title() ) ) : trim( wp_strip_all_tags( (string) ( $method->title ?? $method->method_title ?? '' ) ) );
				if ( '' !== $title ) { $shipping_titles[] = $title; }
				if ( 'free_shipping' !== ( $method->id ?? '' ) ) { continue; }
				$method_settings = isset( $method->instance_settings ) && is_array( $method->instance_settings ) ? $method->instance_settings : array();
				$requires = (string) ( $method_settings['requires'] ?? ( method_exists( $method, 'get_option' ) ? $method->get_option( 'requires', '' ) : '' ) );
				$minimum = $method_settings['min_amount'] ?? ( method_exists( $method, 'get_option' ) ? $method->get_option( 'min_amount', '' ) : '' );
				if ( '' === $requires ) { $free_shipping_facts['unconditional'] = 'Free shipping is available without a minimum order threshold'; }
				elseif ( in_array( $requires, array( 'min_amount', 'either' ), true ) && is_numeric( $minimum ) && (float) $minimum >= 0 ) { $free_shipping_facts[ 'minimum:' . (string) (float) $minimum ] = 'Free shipping threshold: ' . number_format_i18n( (float) $minimum ) . ( 'IRT' === $currency ? ' Toman' : ' ' . $currency ); }
			}
		}
	}
	$shipping_titles = array_values( array_unique( $shipping_titles ) );
	if ( $shipping_titles ) { $lines[] = '- Active shipping methods: ' . implode( ', ', $shipping_titles ); }
	foreach ( array_unique( $free_shipping_facts ) as $free_shipping_fact ) { $lines[] = '- ' . $free_shipping_fact; }
	$payment_titles = array();
	if ( function_exists( 'WC' ) && WC() && method_exists( WC(), 'payment_gateways' ) ) {
		$gateway_manager = WC()->payment_gateways();
		$gateways = is_object( $gateway_manager ) && method_exists( $gateway_manager, 'payment_gateways' )
			? $gateway_manager->payment_gateways()
			: ( is_object( $gateway_manager ) && method_exists( $gateway_manager, 'get_available_payment_gateways' ) ? $gateway_manager->get_available_payment_gateways() : array() );
		foreach ( (array) $gateways as $gateway ) {
			if ( ! is_object( $gateway ) || ( isset( $gateway->enabled ) && ! in_array( $gateway->enabled, array( true, 1, 'yes' ), true ) ) ) { continue; }
			$title = trim( wp_strip_all_tags( (string) ( method_exists( $gateway, 'get_title' ) ? $gateway->get_title() : ( $gateway->title ?? '' ) ) ) );
			if ( '' !== $title ) { $payment_titles[] = $title; }
		}
	}
	$payment_titles = array_values( array_unique( $payment_titles ) );
	if ( $payment_titles ) { $lines[] = '- Active payment methods: ' . implode( ', ', $payment_titles ); }
	$return_days = max( 0, min( 90, absint( $seo['return_policy_days'] ?? 0 ) ) );
	if ( $return_days > 0 ) {
		$return_url = function_exists( 'jluxe_seo_get_returns_page_url' ) ? jluxe_seo_get_returns_page_url() : '';
		$lines[] = '- Return policy: ' . $return_days . ' days' . ( '' !== $return_url ? ' (' . esc_url_raw( $return_url ) . ')' : '' );
	}
	$reference_links = array();
	foreach ( array_merge( (array) ( $seo['entity_same_as_urls'] ?? array() ), array_map( static fn( $row ) => is_array( $row ) && ! empty( $row['enabled'] ) ? ( $row['url'] ?? '' ) : '', (array) ( $settings['social'] ?? array() ) ) ) as $reference ) {
		if ( ! is_scalar( $reference ) ) { continue; }
		$reference_url = esc_url_raw( trim( (string) $reference ), array( 'http', 'https' ) );
		$parts = $reference_url ? wp_parse_url( $reference_url ) : false;
		if ( is_array( $parts ) && in_array( strtolower( (string) ( $parts['scheme'] ?? '' ) ), array( 'http', 'https' ), true ) && ! empty( $parts['host'] ) ) { $reference_links[] = $reference_url; }
	}
	$reference_links = array_values( array_unique( $reference_links ) );
	if ( $reference_links ) { $lines[] = '- Official profiles and references: ' . implode( ' | ', $reference_links ); }
	$sitemap_url = defined( 'RANK_MATH_VERSION' ) ? home_url( '/sitemap_index.xml' ) : ( function_exists( 'get_sitemap_url' ) ? (string) get_sitemap_url() : home_url( '/wp-sitemap.xml' ) );
	if ( '' !== $sitemap_url ) { $lines[] = '- XML Sitemap: ' . esc_url_raw( $sitemap_url ); }
	$lines[] = '';

	$lines[] = '## Key Store & Trust Pages';
	$guide_slugs = array(
		'shop'                        => 'Shop Catalog',
		'shopping-guide'              => 'Shopping Guide',
		'payment-guide'               => 'Payment Guide',
		'shipping-and-order-tracking' => 'Shipping & Order Tracking',
		'returns-and-exchanges'       => 'Returns & Exchanges Policy',
		'faq'                         => 'Frequently Asked Questions',
		'contact-us'                  => 'Contact Us',
		'about-us'                    => 'About Us',
	);
	$seen_page_urls = array();
	foreach ( $guide_slugs as $slug => $fallback_label ) {
		if ( 'shop' === $slug && function_exists( 'wc_get_page_id' ) ) {
			$shop_id = wc_get_page_id( 'shop' );
			if ( $shop_id > 0 && 'publish' === get_post_status( $shop_id ) ) {
				$shop_url = (string) get_permalink( $shop_id );
				if ( '' !== $shop_url && ! isset( $seen_page_urls[ $shop_url ] ) ) {
					$seen_page_urls[ $shop_url ] = true;
					$lines[]                     = '- [' . ( get_the_title( $shop_id ) ?: $fallback_label ) . '](' . $shop_url . ')';
				}
			}
			continue;
		}
		if ( 'returns-and-exchanges' === $slug ) {
			$returns_id = jluxe_seo_get_returns_page_id();
			if ( $returns_id > 0 ) {
				$refund_url = (string) get_permalink( $returns_id );
				if ( '' !== $refund_url && ! isset( $seen_page_urls[ $refund_url ] ) ) {
					$seen_page_urls[ $refund_url ] = true;
					$lines[]                       = '- [' . ( get_the_title( $returns_id ) ?: $fallback_label ) . '](' . $refund_url . ')';
				}
			}
			continue;
		}
		$page = get_page_by_path( $slug );
		if ( $page instanceof WP_Post && 'publish' === $page->post_status ) {
			$page_url = (string) get_permalink( $page->ID );
			if ( '' !== $page_url && ! isset( $seen_page_urls[ $page_url ] ) ) {
				$seen_page_urls[ $page_url ] = true;
				$lines[]                     = '- [' . ( get_the_title( $page->ID ) ?: $fallback_label ) . '](' . $page_url . ')';
			}
		}
	}
	$wc_terms_id = (int) get_option( 'woocommerce_terms_page_id', 0 );
	if ( $wc_terms_id > 0 && 'publish' === get_post_status( $wc_terms_id ) ) {
		$terms_url = (string) get_permalink( $wc_terms_id );
		if ( '' !== $terms_url && ! isset( $seen_page_urls[ $terms_url ] ) ) {
			$seen_page_urls[ $terms_url ] = true;
			$lines[]                      = '- [' . ( get_the_title( $wc_terms_id ) ?: 'Terms & Conditions' ) . '](' . $terms_url . ')';
		}
	}
	$lines[] = '';

	$cats = get_terms(
		array(
			'taxonomy'   => 'product_cat',
			'hide_empty' => true,
			'number'     => 25,
			'orderby'    => 'count',
			'order'      => 'DESC',
		)
	);
	if ( is_array( $cats ) && ! is_wp_error( $cats ) && ! empty( $cats ) ) {
		$lines[] = '## Product Categories';
		foreach ( $cats as $cat ) {
			$link = get_term_link( $cat );
			if ( is_wp_error( $link ) ) {
				continue;
			}
			$desc = trim( wp_strip_all_tags( (string) $cat->description ) );
			if ( jluxe_strlen( $desc ) > 140 ) {
				$desc = jluxe_substr( $desc, 0, 140 ) . '...';
			}
			$lines[] = '- [' . $cat->name . '](' . $link . ') (' . (int) $cat->count . ' products)' . ( '' !== $desc ? ': ' . $desc : '' );
		}
		$lines[] = '';
	}

	$brand_taxonomy = '';
	foreach ( jluxe_seo_brand_taxonomies() as $candidate_taxonomy ) {
		if ( taxonomy_exists( $candidate_taxonomy ) ) { $brand_taxonomy = $candidate_taxonomy; break; }
	}
	if ( '' !== $brand_taxonomy ) {
		$brands = get_terms( array( 'taxonomy' => $brand_taxonomy, 'hide_empty' => true, 'number' => 30, 'orderby' => 'count', 'order' => 'DESC' ) );
		if ( is_array( $brands ) && ! is_wp_error( $brands ) && $brands ) {
			$lines[] = '## Brands';
			foreach ( $brands as $brand_term ) {
				$brand_link = get_term_link( $brand_term );
				if ( is_wp_error( $brand_link ) ) { continue; }
				$brand_desc = jluxe_seo_plain_text( (string) $brand_term->description );
				if ( jluxe_strlen( $brand_desc ) > 140 ) { $brand_desc = jluxe_substr( $brand_desc, 0, 140 ) . '…'; }
				$lines[] = '- [' . $brand_term->name . '](' . $brand_link . ') (' . (int) $brand_term->count . ' products)' . ( '' !== $brand_desc ? ': ' . $brand_desc : '' );
			}
			$lines[] = '';
		}
	}

	if ( $full && ! empty( $settings['faq']['items'] ) && is_array( $settings['faq']['items'] ) ) {
		$lines[] = '## Store Frequently Asked Questions';
		foreach ( array_slice( $settings['faq']['items'], 0, 15 ) as $faq_row ) {
			$q = isset( $faq_row['question'] ) ? trim( wp_strip_all_tags( (string) $faq_row['question'] ) ) : '';
			$a = isset( $faq_row['answer'] ) ? trim( wp_strip_all_tags( (string) $faq_row['answer'] ) ) : '';
			if ( '' !== $q && '' !== $a ) {
				$lines[] = '### ' . $q;
				$lines[] = $a;
				$lines[] = '';
			}
		}
	}

	$recent_posts = get_posts( array( 'post_type' => 'post', 'post_status' => 'publish', 'numberposts' => 10, 'orderby' => 'date', 'order' => 'DESC', 'suppress_filters' => false ) );
	if ( $recent_posts ) {
		$lines[] = '## Buying Guides & Blog';
		foreach ( $recent_posts as $blog_post ) {
			$blog_url = get_permalink( $blog_post );
			$blog_summary = jluxe_seo_plain_text( has_excerpt( $blog_post ) ? get_the_excerpt( $blog_post ) : $blog_post->post_content );
			if ( jluxe_strlen( $blog_summary ) > 180 ) { $blog_summary = jluxe_substr( $blog_summary, 0, 180 ) . '…'; }
			$lines[] = '- [' . wp_strip_all_tags( get_the_title( $blog_post ) ) . '](' . esc_url_raw( (string) $blog_url ) . ')' . ( '' !== $blog_summary ? ': ' . $blog_summary : '' );
		}
		$lines[] = '';
	}

	$products = jluxe_seo_llms_catalog_products( $full );
	if ( ! empty( $products ) ) {
		$lines[] = $full ? '## Catalog Highlights (Detailed)' : '## Featured / Recent Products';
		foreach ( $products as $prod ) {
			if ( ! $prod instanceof WC_Product ) { continue; }
			$pid = (int) $prod->get_id();
			$title = wp_strip_all_tags( $prod->get_name() );
			$url = (string) get_permalink( $pid );
			$price_data = jluxe_seo_marketplace_product_prices( $prod );
			$price = $price_data['price'] ?? '';
			$stock = jluxe_seo_llms_product_is_available( $prod ) ? 'In Stock' : 'Out of Stock';
			$sku = trim( (string) $prod->get_sku() );
			$brands = jluxe_seo_get_brand_names( $prod );
			$meta_parts = array( $stock );
			if ( '' !== $sku ) { $meta_parts[] = 'SKU: ' . $sku; }
			if ( '' !== $price && is_numeric( $price ) ) { $meta_parts[] = number_format_i18n( (float) $price ) . ( 'IRT' === $currency ? ' Toman' : ' ' . $currency ); }
			if ( $brands ) { $meta_parts[] = 'Brand: ' . $brands[0]; }
			if ( $full ) {
				$mpn = trim( (string) get_post_meta( $pid, '_jluxe_product_mpn', true ) );
				if ( '' !== $mpn ) { $meta_parts[] = 'MPN: ' . sanitize_text_field( $mpn ); }
				$gtin = jluxe_seo_extract_product_gtin( $prod );
				if ( $gtin ) { $gtin_key = (string) array_key_first( $gtin ); $meta_parts[] = strtoupper( $gtin_key ) . ': ' . reset( $gtin ); }
				$guarantee = jluxe_seo_get_product_guarantee_text( $prod );
				if ( '' !== $guarantee ) { $meta_parts[] = 'Guarantee: ' . $guarantee; }
			}
			$lines[] = '- [' . $title . '](' . $url . ') — ' . implode( ' | ', $meta_parts );

			if ( $full ) {
				$short = trim( wp_strip_all_tags( (string) $prod->get_short_description() ) );
				if ( '' !== $short ) { if ( jluxe_strlen( $short ) > 240 ) { $short = jluxe_substr( $short, 0, 240 ) . '...'; } $lines[] = '  Summary: ' . $short; }
				$review_count = (int) $prod->get_review_count(); $average_rating = (float) $prod->get_average_rating();
				if ( $review_count > 0 && $average_rating > 0 ) { $lines[] = '  Rating: ' . number_format_i18n( $average_rating, 1 ) . '/5 from ' . $review_count . ' reviews'; }
				if ( $review_count > 0 && function_exists( 'jluxe_get_ai_review_summary' ) ) { $review_summary = jluxe_seo_plain_text( jluxe_get_ai_review_summary( $pid ) ); if ( '' !== $review_summary ) { $lines[] = '  Review summary: ' . ( jluxe_strlen( $review_summary ) > 200 ? jluxe_substr( $review_summary, 0, 200 ) . '…' : $review_summary ); } }
				$props = jluxe_seo_get_product_specs_properties( $prod );
				if ( $props ) { $spec_pairs = array(); foreach ( array_slice( $props, 0, 8 ) as $prop ) { $spec_pairs[] = $prop['name'] . ': ' . $prop['value']; } $lines[] = '  Specs: ' . implode( '; ', $spec_pairs ); }
				$faq_items = function_exists( 'jluxe_seo_get_product_merged_faq_items' ) ? jluxe_seo_get_product_merged_faq_items( $pid ) : array();
				foreach ( array_slice( (array) $faq_items, 0, 2 ) as $faq_item ) {
					$q = trim( preg_replace( '/\s+/u', ' ', wp_strip_all_tags( (string) ( $faq_item['question'] ?? '' ) ) ) ?? '' );
					$a = trim( preg_replace( '/\s+/u', ' ', wp_strip_all_tags( (string) ( $faq_item['answer'] ?? '' ) ) ) ?? '' );
					if ( '' === $q || '' === $a ) { continue; }
					$faq_line = '  FAQ: ' . $q . ' — ' . $a;
					if ( jluxe_strlen( $faq_line ) > 220 ) { $faq_line = jluxe_substr( $faq_line, 0, 217 ) . '...'; }
					$lines[] = $faq_line;
				}
			}
		}
		$lines[] = '';
	}
	if ( ! $full ) {
		$lines[] = '## Extended Catalog File';
		$lines[] = '- [Full Catalog Context (llms-full.txt)](' . home_url( '/llms-full.txt' ) . ')';
	}

	$text = implode( "\n", $lines ) . "\n";
	set_transient( $cache_key, $text, 6 * HOUR_IN_SECONDS );
	return $text;
}

/** Serve /llms.txt and /llms-full.txt directly before 404 resolution without requiring rewrite flush. */
function jluxe_serve_llms_txt_endpoint(): void {
	if ( is_admin() ) {
		return;
	}
	$request_uri = isset( $_SERVER['REQUEST_URI'] ) && is_string( $_SERVER['REQUEST_URI'] ) ? wp_unslash( $_SERVER['REQUEST_URI'] ) : '';
	if ( '' === $request_uri ) {
		return;
	}
	$req_path  = trim( (string) wp_parse_url( $request_uri, PHP_URL_PATH ), '/' );
	$home_path = trim( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ), '/' );
	if ( '' !== $home_path && 0 === strpos( $req_path, $home_path . '/' ) ) {
		$req_path = substr( $req_path, strlen( $home_path ) + 1 );
	}
	if ( 'llms.txt' !== $req_path && 'llms-full.txt' !== $req_path ) {
		return;
	}

	$settings = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
	$seo      = (array) ( $settings['seo'] ?? array() );
	if ( array_key_exists( 'llms_txt_enabled', $seo ) && empty( $seo['llms_txt_enabled'] ) ) {
		return;
	}

	status_header( 200 );
	header( 'Content-Type: text/plain; charset=utf-8' );
	header( 'X-Robots-Tag: noindex, follow', true );
	header( 'Cache-Control: public, max-age=3600' );
	echo jluxe_build_llms_txt_content( 'llms-full.txt' === $req_path ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Plain text Markdown manifest for LLM crawlers.
	exit;
}
add_action( 'parse_request', 'jluxe_serve_llms_txt_endpoint', 1 );

/** Clear cached llms.txt output when products or theme settings are updated. */
function jluxe_purge_llms_txt_cache(): void {
	delete_transient( 'jluxe_llms_txt_summary_v1' );
	delete_transient( 'jluxe_llms_txt_full_v1' );
	delete_transient( 'jluxe_llms_txt_summary_v2' );
	delete_transient( 'jluxe_llms_txt_full_v2' );
	delete_transient( 'jluxe_llms_txt_summary_v3' );
	delete_transient( 'jluxe_llms_txt_full_v3' );
	update_option( 'jluxe_marketplace_feed_cache_version', (string) time(), false );
}
add_action( 'save_post_product', 'jluxe_purge_llms_txt_cache' );
add_action( 'woocommerce_update_product', 'jluxe_purge_llms_txt_cache' );
add_action( 'woocommerce_update_product_variation', 'jluxe_purge_llms_txt_cache' );
add_action( 'update_option_jluxe_theme_settings', 'jluxe_purge_llms_txt_cache' );
add_action( 'edited_product_cat', 'jluxe_purge_llms_txt_cache' );
add_action( 'edited_product_brand', 'jluxe_purge_llms_txt_cache' );
add_action( 'created_product_brand', 'jluxe_purge_llms_txt_cache' );
add_action( 'delete_product_brand', 'jluxe_purge_llms_txt_cache' );
add_action( 'woocommerce_product_set_stock_status', 'jluxe_purge_llms_txt_cache' );
add_action( 'woocommerce_variation_set_stock_status', 'jluxe_purge_llms_txt_cache' );
add_action( 'save_post_post', 'jluxe_purge_llms_txt_cache' );
add_action( 'save_post_page', 'jluxe_purge_llms_txt_cache' );

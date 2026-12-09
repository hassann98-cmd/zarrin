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
	return false;
}

/** Enforce noindex, follow cleanly inside Rank Math PRO's robots array without duplicating <meta name="robots">. */
function jluxe_rankmath_utility_robots( array $robots ): array {
	if ( jluxe_is_utility_noindex_page() ) {
		$robots['index']  = 'noindex';
		$robots['follow'] = 'follow';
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
	}
	return $robots;
}
add_filter( 'wp_robots', 'jluxe_wp_robots_utility_pages', 50 );

/** Detect active brand taxonomy name if registered on the store. */
function jluxe_seo_brand_taxonomies(): array {
	return array( 'product_brand', 'pwb-brand', 'yith_product_brand', 'berocket_brand', 'pa_brand' );
}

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
		$key = function_exists( 'mb_strtolower' ) ? mb_strtolower( $q, 'UTF-8' ) : strtolower( $q );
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

	if ( empty( $node['brand'] ) ) {
		$brands = jluxe_seo_get_brand_names( $product );
		if ( ! empty( $brands ) ) {
			$node['brand'] = array(
				'@type' => 'Brand',
				'name'  => $brands[0],
			);
		}
	}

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
		$returns_url = jluxe_seo_get_returns_page_url();
		if ( '' !== $returns_url ) {
			$policy = array(
				'@type'             => 'MerchantReturnPolicy',
				'applicableCountry' => 'IR',
				'url'               => $returns_url,
			);
			if ( isset( $node['offers'][0] ) && is_array( $node['offers'][0] ) ) {
				foreach ( $node['offers'] as $offer_idx => $offer_row ) {
					if ( is_array( $offer_row ) && 'AggregateOffer' !== ( $offer_row['@type'] ?? '' ) && empty( $offer_row['hasMerchantReturnPolicy'] ) ) {
						$node['offers'][ $offer_idx ]['hasMerchantReturnPolicy'] = $policy;
					}
				}
			} elseif ( isset( $node['offers']['offers'][0] ) && is_array( $node['offers']['offers'][0] ) ) {
				foreach ( $node['offers']['offers'] as $sub_idx => $sub_row ) {
					if ( is_array( $sub_row ) && 'AggregateOffer' !== ( $sub_row['@type'] ?? '' ) && empty( $sub_row['hasMerchantReturnPolicy'] ) ) {
						$node['offers']['offers'][ $sub_idx ]['hasMerchantReturnPolicy'] = $policy;
					}
				}
			} elseif ( 'AggregateOffer' !== ( $node['offers']['@type'] ?? '' ) && ! ( is_array( $node['offers']['@type'] ?? null ) && in_array( 'AggregateOffer', $node['offers']['@type'], true ) ) && empty( $node['offers']['hasMerchantReturnPolicy'] ) ) {
				$node['offers']['hasMerchantReturnPolicy'] = $policy;
			}
		}
	}

	return $node;
}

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

	$enrich_org = static function ( array $node ) use ( $settings ): array {
		$description = function_exists( 'jluxe_seo_plain_text' )
			? jluxe_seo_plain_text( (string) ( $settings['identity']['short_description'] ?? '' ) )
			: '';
		if ( '' !== $description && empty( $node['description'] ) ) {
			$node['description'] = $description;
		}
		$phones = array();
		if ( function_exists( 'jluxe_schema_telephone' ) ) {
			$phones = array_values( array_filter( array_unique( array_map(
				'jluxe_schema_telephone',
				array( $settings['contact']['phone'] ?? '', $settings['contact']['phone_secondary'] ?? '' )
			) ) ) );
		}
		$email = sanitize_email( (string) ( $settings['contact']['email'] ?? '' ) );
		if ( empty( $node['contactPoint'] ) && ( ! empty( $phones ) || is_email( $email ) ) ) {
			$cp = array( '@type' => 'ContactPoint', 'contactType' => 'customer service' );
			if ( ! empty( $phones ) ) {
				$cp['telephone'] = 1 === count( $phones ) ? $phones[0] : $phones;
			}
			if ( is_email( $email ) ) {
				$cp['email'] = $email;
			}
			$node['contactPoint'] = $cp;
		}
		$address = function_exists( 'jluxe_seo_plain_text' )
			? jluxe_seo_plain_text( (string) ( $settings['contact']['address'] ?? '' ) )
			: '';
		if ( '' !== $address && empty( $node['address'] ) ) {
			$node['address'] = array(
				'@type'         => 'PostalAddress',
				'streetAddress' => $address,
			);
		}
		$same_as = is_array( $node['sameAs'] ?? null ) ? $node['sameAs'] : array();
		foreach ( (array) ( $settings['social'] ?? array() ) as $row ) {
			if ( ! empty( $row['enabled'] ) && ! empty( $row['url'] ) ) {
				$u = esc_url_raw( (string) $row['url'] );
				if ( '' !== $u && ! in_array( $u, $same_as, true ) ) {
					$same_as[] = $u;
				}
			}
		}
		if ( ! empty( $same_as ) ) {
			$node['sameAs'] = array_values( array_unique( $same_as ) );
		}
		return $node;
	};

	$is_single_product = function_exists( 'is_product' ) && is_product();
	$product           = $is_single_product && function_exists( 'wc_get_product' )
		? wc_get_product( get_queried_object_id() )
		: null;
	if ( ! $product instanceof WC_Product ) {
		$product = null;
	}

	// Pass 1: Enrich existing nodes cleanly whether Rank Math stores flat keys or @graph items.
	$faq_merged_into_existing = false;
	$product_faq_entities     = array();
	$page_faq_entities        = array();
	$has_item_list            = false;

	if ( $product ) {
		$product_faq_entities = jluxe_seo_faq_items_to_schema_entities( jluxe_seo_get_product_merged_faq_items( (int) $product->get_id() ) );
	} elseif ( is_page( 'faq' ) || is_page_template( 'page-faq.php' ) ) {
		$page_faq_entities = jluxe_seo_faq_items_to_schema_entities( (array) ( $settings['faq']['items'] ?? array() ) );
	}

	$visit_node = static function ( array $node ) use (
		$enrich_org,
		$product,
		$seo_settings,
		$product_faq_entities,
		$page_faq_entities,
		&$faq_merged_into_existing,
		&$has_item_list
	): array {
		if ( jluxe_seo_entity_has_type( $node, 'Organization' ) || jluxe_seo_entity_has_type( $node, 'LocalBusiness' ) || jluxe_seo_entity_has_type( $node, 'Store' ) ) {
			$node = $enrich_org( $node );
		}
		if ( $product && jluxe_seo_entity_has_type( $node, 'Product' ) ) {
			$node = jluxe_seo_enrich_product_node( $node, $product, $seo_settings );
		}
		if ( jluxe_seo_entity_has_type( $node, 'FAQPage' ) ) {
			$extra = ! empty( $product_faq_entities ) ? $product_faq_entities : $page_faq_entities;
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

	// Pass 2: Append FAQPage if not already present inside Rank Math's graph.
	$faq_entities = ! empty( $product_faq_entities ) ? $product_faq_entities : $page_faq_entities;
	if ( ! $faq_merged_into_existing && ! empty( $faq_entities ) ) {
		$queried_id  = (int) get_queried_object_id();
		$current_url = $queried_id > 0 ? (string) get_permalink( $queried_id ) : '';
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

	// Pass 3: Append ItemList on product archives (Shop / Category / Tag / Brand) when missing.
	$is_product_archive = ( function_exists( 'is_shop' ) && is_shop() )
		|| ( function_exists( 'is_product_category' ) && is_product_category() )
		|| ( function_exists( 'is_product_tag' ) && is_product_tag() )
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
		|| ( function_exists( 'is_product_category' ) && is_product_category() )
		|| ( function_exists( 'is_product_tag' ) && is_product_tag() )
		|| is_tax( jluxe_seo_brand_taxonomies() );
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
		if ( is_array( $item_list ) ) {
			$schema = array(
				'@context'   => 'https://schema.org',
				'@type'      => 'CollectionPage',
				'name'       => wp_strip_all_tags( $title ),
				'url'        => $archive_url ?: home_url( '/' ),
				'mainEntity' => $item_list,
			);
			echo '<script type="application/ld+json">' . jluxe_jsonld_encode( $schema ) . '</script>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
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
		$has_brand_in_name = ! empty( $brands ) && false !== ( function_exists( 'mb_stripos' ) ? mb_stripos( $name, $brands[0], 0, 'UTF-8' ) : stripos( $name, $brands[0] ) );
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

/** Build cached Markdown guide text for AI crawlers (/llms.txt and /llms-full.txt) strictly from real DB records. */
function jluxe_build_llms_txt_content( bool $full = false ): string {
	$cache_key = $full ? 'jluxe_llms_txt_full_v1' : 'jluxe_llms_txt_summary_v1';
	$cached    = get_transient( $cache_key );
	if ( is_string( $cached ) && '' !== $cached ) {
		return $cached;
	}

	$settings  = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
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
			if ( function_exists( 'mb_substr' ) && mb_strlen( $desc, 'UTF-8' ) > 140 ) {
				$desc = mb_substr( $desc, 0, 140, 'UTF-8' ) . '...';
			}
			$lines[] = '- [' . $cat->name . '](' . $link . ') (' . (int) $cat->count . ' products)' . ( '' !== $desc ? ': ' . $desc : '' );
		}
		$lines[] = '';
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

	if ( function_exists( 'wc_get_products' ) ) {
		$limit    = $full ? 40 : 12;
		$products = wc_get_products(
			array(
				'status'     => 'publish',
				'visibility' => 'visible',
				'limit'      => $limit,
				'orderby'    => 'date',
				'order'      => 'DESC',
			)
		);
		if ( ! empty( $products ) ) {
			$lines[] = $full ? '## Catalog Highlights (Detailed)' : '## Featured / Recent Products';
			foreach ( $products as $prod ) {
				if ( ! $prod instanceof WC_Product ) {
					continue;
				}
				$pid    = (int) $prod->get_id();
				$title  = wp_strip_all_tags( $prod->get_name() );
				$url    = (string) get_permalink( $pid );
				$price  = $prod->get_price();
				$stock  = $prod->is_in_stock() ? 'In Stock' : 'Out of Stock';
				$sku    = trim( (string) $prod->get_sku() );
				$brands = jluxe_seo_get_brand_names( $prod );
				$meta_parts = array( $stock );
				if ( '' !== $sku ) {
					$meta_parts[] = 'SKU: ' . $sku;
				}
				if ( '' !== $price && is_numeric( $price ) ) {
					$meta_parts[] = number_format_i18n( (float) $price ) . ( 'IRT' === $currency ? ' Toman' : ' ' . $currency );
				}
				if ( ! empty( $brands ) ) {
					$meta_parts[] = 'Brand: ' . $brands[0];
				}
				$lines[] = '- [' . $title . '](' . $url . ') — ' . implode( ' | ', $meta_parts );

				if ( $full ) {
					$short = trim( wp_strip_all_tags( (string) $prod->get_short_description() ) );
					if ( '' !== $short ) {
						if ( function_exists( 'mb_substr' ) && mb_strlen( $short, 'UTF-8' ) > 240 ) {
							$short = mb_substr( $short, 0, 240, 'UTF-8' ) . '...';
						}
						$lines[] = '  Summary: ' . $short;
					}
					$props = jluxe_seo_get_product_specs_properties( $prod );
					if ( ! empty( $props ) ) {
						$spec_pairs = array();
						foreach ( array_slice( $props, 0, 8 ) as $prop ) {
							$spec_pairs[] = $prop['name'] . ': ' . $prop['value'];
						}
						$lines[] = '  Specs: ' . implode( '; ', $spec_pairs );
					}
				}
			}
			$lines[] = '';
		}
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
}
add_action( 'save_post_product', 'jluxe_purge_llms_txt_cache' );
add_action( 'update_option_jluxe_theme_settings', 'jluxe_purge_llms_txt_cache' );
add_action( 'edited_product_cat', 'jluxe_purge_llms_txt_cache' );

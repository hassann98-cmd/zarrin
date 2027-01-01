<?php
/** Lightweight, Persian-aware WooCommerce catalog search and live suggestions. */
defined( 'ABSPATH' ) || exit;

const JLUXE_SEARCH_INDEX_TRANSIENT = 'jluxe_search_catalog_index_v1';
const JLUXE_SEARCH_TYPO_TRANSIENT = 'jluxe_search_typo_dictionary_v2';
const JLUXE_SEARCH_INDEX_LIMIT = 4000;
const JLUXE_SEARCH_FALLBACK_LIMIT = 300;

/** Normalize Persian/Arabic forms, digits, punctuation and Unicode spaces once. */
function jluxe_normalize_persian_query( string $term ): string {
	if ( class_exists( 'Normalizer' ) ) {
		$normalized = Normalizer::normalize( $term, Normalizer::FORM_KC );
		if ( is_string( $normalized ) ) $term = $normalized;
	}
	$term = strtr( $term, array(
		'ي' => 'ی', 'ى' => 'ی', 'ئ' => 'ی', 'ﻱ' => 'ی', 'ﻲ' => 'ی', 'ﻳ' => 'ی', 'ﻴ' => 'ی', 'ﻯ' => 'ی', 'ﻰ' => 'ی',
		'ك' => 'ک', 'ڪ' => 'ک', 'ﻙ' => 'ک', 'ﻚ' => 'ک', 'ﻛ' => 'ک', 'ﻜ' => 'ک',
		'أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ٱ' => 'ا', 'ﺍ' => 'ا', 'ﺎ' => 'ا',
		'ة' => 'ه', 'ۀ' => 'ه', 'ہ' => 'ه', 'ھ' => 'ه', 'ﻩ' => 'ه', 'ﻪ' => 'ه', 'ﻫ' => 'ه', 'ﻬ' => 'ه',
		'۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
		'٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
		'０' => '0', '１' => '1', '２' => '2', '３' => '3', '４' => '4', '５' => '5', '６' => '6', '７' => '7', '８' => '8', '９' => '9',
		"\u{200C}" => ' ', "\u{200B}" => ' ', "\u{200D}" => ' ', "\u{00A0}" => ' ', "\u{202F}" => ' ',
		'-' => ' ', '_' => ' ', '/' => ' ', '،' => ' ', ',' => ' ', '.' => ' ', '٫' => ' ', '؛' => ' ', ':' => ' ',
	) );
	$term = preg_replace( '/[\p{M}\x{0640}]/u', '', $term );
	$term = preg_replace( '/[\x{200E}\x{200F}\x{202A}-\x{202E}\x{2060}\x{FEFF}]/u', ' ', (string) $term );
	$term = preg_replace( '/[^\p{L}\p{N}\s]+/u', ' ', (string) $term );
	$term = preg_replace( '/\s+/u', ' ', (string) $term );
	$term = trim( (string) $term );
	return jluxe_strtolower( $term );
}

function jluxe_search_compact( string $text ): string {
	return preg_replace( '/\s+/u', '', jluxe_normalize_persian_query( $text ) ) ?? '';
}

function jluxe_search_phrase_tokens( string $term ): array {
	$tokens = preg_split( '/[^\p{L}\p{N}]+/u', jluxe_normalize_persian_query( $term ), -1, PREG_SPLIT_NO_EMPTY );
	return is_array( $tokens ) ? array_values( $tokens ) : array();
}

function jluxe_search_stem_token( string $token ): string {
	$token = jluxe_normalize_persian_query( $token );
	if ( jluxe_strlen( $token ) < 4 || ! preg_match( '/^[\x{0600}-\x{06FF}\x{0750}-\x{077F}\x{08A0}-\x{08FF}]+$/u', $token ) ) return $token;
	foreach ( array( 'های', 'ها', 'ان', 'ای', 'ی' ) as $suffix ) {
		if ( jluxe_strlen( $token ) - jluxe_strlen( $suffix ) >= 3 && substr( $token, -strlen( $suffix ) ) === $suffix ) {
			$root = substr( $token, 0, strlen( $token ) - strlen( $suffix ) );
			if ( jluxe_strlen( $root ) >= 3 ) return $root;
		}
	}
	return $token;
}

function jluxe_search_tokens( string $term ): array {
	$stop = array( 'و', 'یا', 'در', 'با', 'برای', 'از', 'به', 'ها', 'های', 'the', 'and', 'or', 'for', 'with' );
	$out = array();
	foreach ( jluxe_search_phrase_tokens( $term ) as $token ) {
		if ( ! in_array( $token, $stop, true ) && ! in_array( $token, $out, true ) ) $out[] = $token;
	}
	return $out;
}

function jluxe_search_digit_variants( string $term ): array {
	return array_values( array_unique( array(
		$term,
		strtr( $term, array( '0'=>'۰','1'=>'۱','2'=>'۲','3'=>'۳','4'=>'۴','5'=>'۵','6'=>'۶','7'=>'۷','8'=>'۸','9'=>'۹' ) ),
		strtr( $term, array( '0'=>'٠','1'=>'١','2'=>'٢','3'=>'٣','4'=>'٤','5'=>'٥','6'=>'٦','7'=>'٧','8'=>'٨','9'=>'٩' ) ),
	) ) );
}

function jluxe_search_letter_variants( string $term ): array {
	// Compatibility helper only. Matching itself always compares normalized text.
	$variants = array( $term );
	foreach ( array( 'ی' => array( 'ي', 'ى' ), 'ک' => array( 'ك', 'ڪ' ) ) as $source => $forms ) {
		$next = $variants;
		foreach ( $variants as $variant ) {
			$characters = preg_split( '//u', $variant, -1, PREG_SPLIT_NO_EMPTY );
			if ( ! is_array( $characters ) ) continue;
			foreach ( $characters as $position => $character ) if ( $character === $source ) foreach ( $forms as $form ) { $copy = $characters; $copy[$position] = $form; $next[] = implode( '', $copy ); }
		}
		$variants = array_values( array_unique( $next ) );
	}
	return array_values( array_diff( $variants, array( $term ) ) );
}

function jluxe_search_edit_distance( string $left, string $right ): int {
	$a = preg_split( '//u', $left, -1, PREG_SPLIT_NO_EMPTY ); $b = preg_split( '//u', $right, -1, PREG_SPLIT_NO_EMPTY );
	if ( ! is_array( $a ) || ! is_array( $b ) ) return max( strlen( $left ), strlen( $right ) );
	$n = count( $a ); $m = count( $b ); if ( $n > 32 || $m > 32 ) return max( $n, $m );
	$d = array(); for ( $i=0; $i<=$n; $i++ ) $d[$i][0]=$i; for ( $j=0; $j<=$m; $j++ ) $d[0][$j]=$j;
	for ( $i=1; $i<=$n; $i++ ) for ( $j=1; $j<=$m; $j++ ) {
		$c = $a[$i-1] === $b[$j-1] ? 0 : 1;
		$d[$i][$j] = min( $d[$i-1][$j]+1, $d[$i][$j-1]+1, $d[$i-1][$j-1]+$c );
		if ( $i>1 && $j>1 && $a[$i-1] === $b[$j-2] && $a[$i-2] === $b[$j-1] ) $d[$i][$j] = min( $d[$i][$j], $d[$i-2][$j-2]+1 );
	}
	return (int) $d[$n][$m];
}

function jluxe_search_max_edit_distance( string $token ): int {
	$length = jluxe_strlen( $token ); return $length < 3 ? 0 : ( $length < 6 ? 1 : 2 );
}

function jluxe_search_term_cache_key( string $taxonomy ): string { return 'jluxe_search_terms_v4_' . md5( $taxonomy ); }

function jluxe_search_cached_taxonomy_terms( string $taxonomy ): array {
	$cache_key = jluxe_search_term_cache_key( $taxonomy );
	$cached = get_transient( $cache_key );
	if ( is_array( $cached ) ) return $cached;
	$terms = get_terms( array( 'taxonomy'=>$taxonomy, 'hide_empty'=>true, 'number'=>0 ) );
	if ( is_wp_error( $terms ) || ! is_array( $terms ) ) return array();
	$terms = array_values( array_filter( $terms, static fn( $term ) => is_object( $term ) && isset( $term->term_id, $term->name ) ) );
	set_transient( $cache_key, $terms, 6 * HOUR_IN_SECONDS );
	return $terms;
}

function jluxe_search_taxonomy_term_score( string $name, array $tokens ): int {
	$score = 0; $term_tokens = jluxe_search_tokens( $name );
	foreach ( $tokens as $token ) foreach ( $term_tokens as $candidate ) {
		if ( $token === $candidate ) $score += 100;
		elseif ( jluxe_search_stem_token( $token ) === jluxe_search_stem_token( $candidate ) ) $score += 85;
		elseif ( 0 === strpos( $candidate, $token ) && jluxe_strlen( $token ) > 2 ) $score += 78;
		elseif ( false !== strpos( $candidate, $token ) && jluxe_strlen( $token ) > 3 ) $score += 68;
	}
	return $score;
}

function jluxe_search_flatten_values( $value ): array {
	$out = array();
	if ( is_array( $value ) || is_object( $value ) ) {
		foreach ( (array) $value as $item ) $out = array_merge( $out, jluxe_search_flatten_values( $item ) );
	} elseif ( is_scalar( $value ) && '' !== trim( (string) $value ) ) {
		$out[] = sanitize_text_field( (string) $value );
	}
	return $out;
}

function jluxe_search_compact_index_field( string $value ): string {
	return strtolower( jluxe_search_compact( $value ) );
}

function jluxe_search_index_visibility_sql(): string {
	global $wpdb;
	return "NOT EXISTS (SELECT 1 FROM {$wpdb->term_relationships} jlsi_tr INNER JOIN {$wpdb->term_taxonomy} jlsi_tt ON jlsi_tt.term_taxonomy_id = jlsi_tr.term_taxonomy_id INNER JOIN {$wpdb->terms} jlsi_t ON jlsi_t.term_id = jlsi_tt.term_id WHERE jlsi_tr.object_id = p.ID AND jlsi_tt.taxonomy = 'product_visibility' AND jlsi_t.slug = 'exclude-from-search')";
}

function jluxe_search_like_escape( string $term ): string { global $wpdb; return method_exists( $wpdb, 'esc_like' ) ? $wpdb->esc_like( $term ) : addcslashes( $term, '_%' ); }

function jluxe_search_db_rows( string $sql, array $params = array() ): array {
	global $wpdb;
	$query = $params ? $wpdb->prepare( $sql, ...$params ) : $sql;
	$rows = $wpdb->get_results( $query, ARRAY_A );
	return is_array( $rows ) ? $rows : array();
}

function jluxe_search_fetch_records( array $posts ): array {
	global $wpdb;
	if ( empty( $posts ) ) return array();
	$ids = array_values(
		array_unique(
			array_filter(
				array_map( static fn( $row ) => is_array( $row ) ? absint( $row['id'] ?? 0 ) : jluxe_search_post_id( $row ), $posts )
			)
		)
	);
	if ( ! $ids ) return array();
	$placeholders = implode( ',', array_fill( 0, count( $ids ), '%d' ) );
	$terms = jluxe_search_db_rows(
		"SELECT tr.object_id, tt.taxonomy, tt.term_id, t.name FROM {$wpdb->term_relationships} tr INNER JOIN {$wpdb->term_taxonomy} tt ON tt.term_taxonomy_id = tr.term_taxonomy_id INNER JOIN {$wpdb->terms} t ON t.term_id = tt.term_id WHERE tr.object_id IN ($placeholders) AND (tt.taxonomy IN ('product_cat','product_brand','product_tag') OR tt.taxonomy LIKE 'pa_%')",
		$ids
	);
	$terms_by_product = array();
	foreach ( $terms as $term ) $terms_by_product[(int)$term['object_id']][] = $term;
	$meta_rows = jluxe_search_db_rows(
		"SELECT post_id, meta_key, meta_value FROM {$wpdb->postmeta} WHERE post_id IN ($placeholders) AND meta_key IN ('_sku','_jluxe_product_mpn','_mpn','mpn','_jluxe_product_gtin','_gtin','_global_unique_id','_wpm_gtin_code','_barcode','_product_attributes','_jluxe_product_advanced_attributes','_stock_status','_total_sales')",
		$ids
	);
	$meta_by_product = array();
	foreach ( $meta_rows as $meta ) $meta_by_product[(int)$meta['post_id']][(string)$meta['meta_key']] = maybe_unserialize( $meta['meta_value'] );
	$lookup = isset( $wpdb->wc_product_meta_lookup ) ? (string) $wpdb->wc_product_meta_lookup : '';
	$variation_stock = array();
	if ( '' !== $lookup ) {
		$variation_rows = jluxe_search_db_rows(
			"SELECT v.post_parent, MAX(CASE WHEN COALESCE(NULLIF(l.stock_status,''),NULLIF(pm.meta_value,''),'instock') <> 'outofstock' THEN 1 ELSE 0 END) AS has_stock FROM {$wpdb->posts} v LEFT JOIN $lookup l ON l.product_id = v.ID LEFT JOIN {$wpdb->postmeta} pm ON pm.post_id = v.ID AND pm.meta_key = '_stock_status' WHERE v.post_type = 'product_variation' AND v.post_status = 'publish' AND v.post_parent IN ($placeholders) GROUP BY v.post_parent",
			$ids
		);
		foreach ( $variation_rows as $row ) $variation_stock[(int)$row['post_parent']] = (bool) $row['has_stock'];
	}
	$out = array();
	foreach ( $posts as $post ) {
		if ( ! is_array( $post ) ) {
			$source_post = $post;
			$post = array( 'id'=>jluxe_search_post_id( $source_post ), 'post_title'=>(string) ( $source_post->post_title ?? '' ), 'stock_status'=>(string) ( $source_post->stock_status ?? '' ), 'sku'=>(string) ( $source_post->sku ?? '' ), 'total_sales'=>(int) ( $source_post->total_sales ?? 0 ) );
		}
		$id = (int) $post['id']; $meta = $meta_by_product[$id] ?? array(); $names = array(); $brand_ids = array(); $cat_ids = array();
		foreach ( $terms_by_product[$id] ?? array() as $term ) {
			$names[] = (string) $term['name'];
			if ( 'product_brand' === $term['taxonomy'] ) $brand_ids[] = (int) $term['term_id'];
			if ( 'product_cat' === $term['taxonomy'] ) $cat_ids[] = (int) $term['term_id'];
		}
		$attributes = array_merge( jluxe_search_flatten_values( $meta['_product_attributes'] ?? array() ), jluxe_search_flatten_values( $meta['_jluxe_product_advanced_attributes'] ?? array() ) );
		$meta_text = implode( ' ', array_merge( $names, $attributes ) );
		$meta_tokens = array_slice( jluxe_search_tokens( $meta_text ), 0, 40 );
		$meta_text = implode( ' ', $meta_tokens );
		$title_tokens = jluxe_search_tokens( $title = (string) $post['post_title'] );
		$title_stems = array_map( 'jluxe_search_stem_token', $title_tokens );
		$meta_stems = array_map( 'jluxe_search_stem_token', $meta_tokens );
		$mpn = ''; foreach ( array( '_jluxe_product_mpn', '_mpn', 'mpn' ) as $key ) if ( ! empty( $meta[$key] ) ) { $mpn = (string) $meta[$key]; break; }
		$gtin = ''; foreach ( array( '_jluxe_product_gtin', '_gtin', '_global_unique_id', '_wpm_gtin_code', '_barcode' ) as $key ) if ( ! empty( $meta[$key] ) ) { $gtin = (string) $meta[$key]; break; }
		$stock_status = (string) ( ! empty( $post['stock_status'] ) ? $post['stock_status'] : ( $meta['_stock_status'] ?? 'instock' ) );
		$sku_value = ! empty( $post['sku'] ) ? (string) $post['sku'] : (string) ( $meta['_sku'] ?? '' );
		$in_stock = 'outofstock' !== $stock_status;
		if ( array_key_exists( $id, $variation_stock ) ) $in_stock = $variation_stock[$id];
		$out[] = array(
			'id' => $id,
			'title_norm' => jluxe_normalize_persian_query( $title ),
			'title_compact' => jluxe_search_compact( $title ),
			'title_tokens' => $title_tokens,
			'title_stems' => $title_stems,
			'meta_norm' => jluxe_normalize_persian_query( $meta_text ),
			'meta_tokens' => $meta_tokens,
			'meta_stems' => $meta_stems,
			'sku_norm' => jluxe_search_compact_index_field( $sku_value ),
			'mpn_norm' => jluxe_search_compact_index_field( $mpn ),
			'gtin_norm' => jluxe_search_compact_index_field( $gtin ),
			'brand_ids' => array_values( array_unique( $brand_ids ) ),
			'cat_ids' => array_values( array_unique( $cat_ids ) ),
			'in_stock' => $in_stock,
			'sales' => max( 0, (int) ( $post['total_sales'] ?? $meta['_total_sales'] ?? 0 ) ),
		);
	}
	return $out;
}

function jluxe_search_catalog_index(): array {
	if ( array_key_exists( 'jluxe_search_catalog_index_runtime', $GLOBALS ) ) return (array) $GLOBALS['jluxe_search_catalog_index_runtime'];
	$cached = get_transient( JLUXE_SEARCH_INDEX_TRANSIENT );
	if ( is_array( $cached ) ) {
		$schema_valid = true;
		foreach ( $cached as $record ) if ( ! is_array( $record ) || ! array_key_exists( 'title_stems', $record ) || ! array_key_exists( 'meta_tokens', $record ) || array_key_exists( 'post_content', $record ) ) { $schema_valid = false; break; }
		if ( $schema_valid ) {
			$GLOBALS['jluxe_search_catalog_index_runtime'] = $cached;
			$GLOBALS['jluxe_search_catalog_index_large'] = false;
			return $cached;
		}
		// Expire the 1.8.105 cache shape, which included raw post_content and no precomputed tokens.
		delete_transient( JLUXE_SEARCH_INDEX_TRANSIENT );
	}
	global $wpdb;
	$visible_sql = jluxe_search_index_visibility_sql();
	$count_query = $wpdb->prepare( "SELECT COUNT(*) FROM {$wpdb->posts} p WHERE p.post_type = %s AND p.post_status = %s AND $visible_sql", 'product', 'publish' );
	$count = (int) $wpdb->get_var( $count_query );
	if ( $count > JLUXE_SEARCH_INDEX_LIMIT ) {
		$GLOBALS['jluxe_search_catalog_index_runtime'] = array();
		$GLOBALS['jluxe_search_catalog_index_large'] = true;
		return array();
	}
	$lookup = isset( $wpdb->wc_product_meta_lookup ) ? (string) $wpdb->wc_product_meta_lookup : '';
	$lookup_join = '' !== $lookup ? " LEFT JOIN $lookup l ON l.product_id = p.ID " : '';
	$lookup_fields = '' !== $lookup
		? "COALESCE(l.sku,'') AS sku, COALESCE(l.stock_status,'') AS stock_status, COALESCE(l.total_sales,0) AS total_sales"
		: "'' AS sku, '' AS stock_status, 0 AS total_sales";
	$rows = jluxe_search_db_rows(
		"SELECT p.ID AS id, p.post_title, $lookup_fields FROM {$wpdb->posts} p $lookup_join WHERE p.post_type = %s AND p.post_status = %s AND $visible_sql ORDER BY p.ID DESC LIMIT " . ( JLUXE_SEARCH_INDEX_LIMIT + 1 ),
		array( 'product', 'publish' )
	);
	if ( count( $rows ) > JLUXE_SEARCH_INDEX_LIMIT ) {
		$GLOBALS['jluxe_search_catalog_index_runtime'] = array(); $GLOBALS['jluxe_search_catalog_index_large'] = true; return array();
	}
	$records = jluxe_search_fetch_records( $rows );
	set_transient( JLUXE_SEARCH_INDEX_TRANSIENT, $records, 6 * HOUR_IN_SECONDS );
	$GLOBALS['jluxe_search_catalog_index_runtime'] = $records;
	$GLOBALS['jluxe_search_catalog_index_large'] = false;
	return $records;
}

function jluxe_search_fallback_records( string $raw_term ): array {
	global $wpdb;
	$tokens = array_slice( jluxe_search_tokens( $raw_term ), 0, 8 );
	if ( ! $tokens ) return array();
	$conditions = array(); $params = array();
	foreach ( $tokens as $token ) {
		$variants = array( $token );
		foreach ( jluxe_search_digit_variants( $token ) as $digit_variant ) {
			$variants[] = $digit_variant;
			$variants = array_merge( $variants, jluxe_search_letter_variants( $digit_variant ) );
		}
		foreach ( jluxe_search_letter_variants( $token ) as $letter_variant ) $variants = array_merge( $variants, array( $letter_variant ), jluxe_search_digit_variants( $letter_variant ) );
		$likes = array_values( array_unique( array_map( static fn( $variant ) => '%' . jluxe_search_like_escape( $variant ) . '%', $variants ) ) );
		$title_clauses = array();
		foreach ( $likes as $like ) { $title_clauses[] = 'p.post_title LIKE %s'; $params[] = $like; }
		$conditions[] = '(' . implode( ' OR ', $title_clauses ) . ')';
		foreach ( array( '_sku', '_jluxe_product_mpn', '_mpn', 'mpn', '_jluxe_product_gtin', '_gtin', '_global_unique_id', '_wpm_gtin_code', '_barcode', '_product_attributes', '_jluxe_product_advanced_attributes' ) as $meta_key ) {
			foreach ( $likes as $like ) { $conditions[] = "EXISTS (SELECT 1 FROM {$wpdb->postmeta} fp WHERE fp.post_id = p.ID AND fp.meta_key = %s AND fp.meta_value LIKE %s)"; $params[] = $meta_key; $params[] = $like; }
		}
		$term_clauses = array();
		foreach ( $likes as $like ) { $term_clauses[] = "ft.name LIKE %s"; $params[] = $like; }
		$conditions[] = "EXISTS (SELECT 1 FROM {$wpdb->term_relationships} ftr INNER JOIN {$wpdb->term_taxonomy} ftt ON ftt.term_taxonomy_id = ftr.term_taxonomy_id INNER JOIN {$wpdb->terms} ft ON ft.term_id = ftt.term_id WHERE ftr.object_id = p.ID AND (" . implode( ' OR ', $term_clauses ) . ") AND (ftt.taxonomy IN ('product_cat','product_brand','product_tag') OR ftt.taxonomy LIKE 'pa_%'))";
	}
	$visible = jluxe_search_index_visibility_sql();
	$lookup = isset( $wpdb->wc_product_meta_lookup ) ? (string) $wpdb->wc_product_meta_lookup : '';
	$join = '' !== $lookup ? " LEFT JOIN $lookup l ON l.product_id=p.ID " : '';
	$fields = '' !== $lookup ? "COALESCE(l.sku,'') sku, COALESCE(l.stock_status,'') stock_status, COALESCE(l.total_sales,0) total_sales" : "'' sku, '' stock_status, 0 total_sales";
	$rows = jluxe_search_db_rows( "SELECT p.ID id,p.post_title,$fields FROM {$wpdb->posts} p $join WHERE p.post_type=%s AND p.post_status=%s AND $visible AND (" . implode( ' OR ', $conditions ) . ') ORDER BY (p.post_title LIKE %s) DESC,p.ID DESC LIMIT ' . JLUXE_SEARCH_FALLBACK_LIMIT, array_merge( array( 'product', 'publish' ), $params, array( '%' . jluxe_search_like_escape( jluxe_normalize_persian_query( $raw_term ) ) . '%' ) ) );
	return jluxe_search_fetch_records( $rows );
}

function jluxe_search_catalog_records( string $query ): array {
	$index = jluxe_search_catalog_index();
	if ( ! empty( $GLOBALS['jluxe_search_catalog_index_large'] ) ) return jluxe_search_fallback_records( $query );
	return $index;
}

function jluxe_search_synonyms(): array {
	$groups = array(
		array( 'بانکه', 'پاسماوری', 'ظرف حبوبات', 'جا ادویه', 'جادویه' ),
		array( 'قابلمه', 'سرویس قابلمه', 'سرویس پخت و پز', 'دیگ' ),
		array( 'فنجان', 'استکان', 'ماگ', 'لیوان' ),
		array( 'قاشق چنگال', 'سرویس قاشق', 'قاشق و چنگال' ),
		array( 'بشقاب', 'سرویس غذاخوری', 'سرویس چینی', 'ارکوپال', 'اوپال' ),
		array( 'چای ساز', 'چایساز', 'سماور', 'کتری قوری' ),
		array( 'سینی', 'دیس' ),
		array( 'پارچ', 'تنگ', 'بطری' ),
		array( 'شکلات خوری', 'شیرینی خوری', 'اجیل خوری', 'گزخوری' ),
	);
	$groups = apply_filters( 'jluxe_search_synonyms', $groups );
	return is_array( $groups ) ? $groups : array();
}

function jluxe_search_synonym_groups_index(): array {
	static $index = null;
	if ( is_array( $index ) ) return $index;
	$index = array();
	foreach ( jluxe_search_synonyms() as $group ) {
		$phrases = array(); $members = array();
		foreach ( (array) $group as $phrase ) {
			$phrase_tokens = jluxe_search_tokens( (string) $phrase );
			if ( ! $phrase_tokens ) continue;
			foreach ( $phrase_tokens as $token ) $members[$token] = true;
			$phrases[] = array( 'tokens'=>$phrase_tokens, 'compact'=>jluxe_search_compact( (string) $phrase ) );
		}
		if ( $phrases ) $index[] = array( 'phrases'=>$phrases, 'members'=>$members );
	}
	return $index;
}

function jluxe_search_synonym_bonus( array $query_tokens, array $title_tokens, string $title_compact, ?array $unmatched_tokens = null ): int {
	$unmatched_tokens = null === $unmatched_tokens ? $query_tokens : $unmatched_tokens;
	if ( ! $unmatched_tokens ) return 0;
	$replaced = array();
	foreach ( jluxe_search_synonym_groups_index() as $group ) foreach ( $unmatched_tokens as $query_token ) {
		if ( ! isset( $group['members'][$query_token] ) || isset( $replaced[$query_token] ) ) continue;
		foreach ( $group['phrases'] as $phrase ) {
			if ( in_array( $query_token, $phrase['tokens'], true ) ) continue;
			$phrase_found = false; $phrase_length = count( $phrase['tokens'] );
			for ( $offset = 0; $offset + $phrase_length <= count( $title_tokens ); $offset++ ) {
				if ( array_slice( $title_tokens, $offset, $phrase_length ) === $phrase['tokens'] ) { $phrase_found = true; break; }
			}
			if ( ! $phrase_found && $phrase['compact'] !== '' && false !== strpos( $title_compact, $phrase['compact'] ) ) $phrase_found = true;
			if ( $phrase_found ) { $replaced[$query_token] = true; break; }
		}
	}
	return 45 * count( $replaced );
}

function jluxe_search_en_to_fa_keyboard( string $text ): string {
	if ( ! preg_match( '/^[a-zA-Z\s[:punct:]]+$/', $text ) || ! preg_match( '/[a-zA-Z]/', $text ) ) return '';
	$map = array(
		'q'=>'ض','w'=>'ص','e'=>'ث','r'=>'ق','t'=>'ف','y'=>'غ','u'=>'ع','i'=>'ه','o'=>'خ','p'=>'ح','['=>'ج',']'=>'چ',
		'a'=>'ش','s'=>'س','d'=>'ی','f'=>'ب','g'=>'ل','h'=>'ا','j'=>'ت','k'=>'ن','l'=>'م',';'=>'ک',"'"=>'گ',
		'z'=>'ظ','x'=>'ط','c'=>'ز','v'=>'ر','b'=>'ذ','n'=>'د','m'=>'پ',','=>'و','.'=>'.','/'=>'/',
	);
	$out=''; foreach ( str_split( strtolower( $text ) ) as $char ) $out .= $map[$char] ?? ( ctype_space( $char ) ? ' ' : $char );
	return jluxe_normalize_persian_query( $out );
}

function jluxe_search_brand_matches( array $tokens ): array {
	if ( ! taxonomy_exists( 'product_brand' ) ) return array();
	$ranked = array();
	foreach ( jluxe_search_cached_taxonomy_terms( 'product_brand' ) as $term ) {
		$score = jluxe_search_taxonomy_term_score( (string) $term->name, $tokens );
		if ( $score > 0 ) $ranked[] = array( 'term'=>$term, 'score'=>$score );
	}
	usort( $ranked, static fn( $a, $b ) => $b['score'] <=> $a['score'] );
	return $ranked;
}

function jluxe_search_query_context( string $query, array $tokens ): array {
	$token_context = array();
	foreach ( $tokens as $token ) {
		$stem = jluxe_search_stem_token( (string) $token );
		$token_context[$token] = array( 'stem'=>$stem, 'compact'=>jluxe_search_compact( (string) $token ), 'compact_stem'=>jluxe_search_compact( $stem ), 'is_persian'=>1 === preg_match( '/^[\x{0600}-\x{06FF}\x{0750}-\x{077F}\x{08A0}-\x{08FF}]+$/u', (string) $token ) );
	}
	$compact_query = jluxe_search_compact( $query );
	return array(
		'query_norm'=>jluxe_normalize_persian_query( $query ),
		'compact_query'=>$compact_query,
		'compact_query_is_persian'=>1 === preg_match( '/^[\x{0600}-\x{06FF}\x{0750}-\x{077F}\x{08A0}-\x{08FF}]+$/u', $compact_query ),
		'code'=>jluxe_search_compact_index_field( $query ),
		'code_length'=>jluxe_strlen( jluxe_search_compact_index_field( $query ) ),
		'tokens'=>$token_context,
	);
}

function jluxe_search_score_record( array $record, string $query, array $tokens, array $brand_matches, array $query_context = array() ): array {
	if ( ! $query_context ) $query_context = jluxe_search_query_context( $query, $tokens );
	$title = (string) ( $record['title_norm'] ?? '' );
	$compact_title = (string) ( $record['title_compact'] ?? jluxe_search_compact( $title ) );
	$title_tokens = (array) ( $record['title_tokens'] ?? jluxe_search_tokens( $title ) );
	$title_stems = (array) ( $record['title_stems'] ?? array_map( 'jluxe_search_stem_token', $title_tokens ) );
	$meta_tokens = (array) ( $record['meta_tokens'] ?? array_slice( jluxe_search_tokens( (string) ( $record['meta_norm'] ?? '' ) ), 0, 40 ) );
	$meta_stems = (array) ( $record['meta_stems'] ?? array_map( 'jluxe_search_stem_token', $meta_tokens ) );
	$query_norm = (string) $query_context['query_norm'];
	$compact_query = (string) $query_context['compact_query'];
	$score = 0; $complete_title = true; $complete_all = true; $matched = 0; $unmatched_tokens = array(); $code_match = false;
	$code = (string) $query_context['code'];
	foreach ( array( 'sku_norm', 'mpn_norm', 'gtin_norm' ) as $key ) {
		$value = (string) ( $record[$key] ?? '' );
		if ( '' !== $value && $code === $value ) { $score = max( $score, 2000 ); $code_match = true; }
		elseif ( '' !== $value && (int) $query_context['code_length'] >= 3 && 0 === strpos( $value, $code ) ) { $score = max( $score, 1200 ); $code_match = true; }
	}
	if ( '' !== $query_norm && false !== strpos( $title, $query_norm ) ) {
		$score += 1000;
		if ( 0 === strpos( $title, $query_norm ) ) $score += 250;
	}
	$compact_query_match = '' !== $compact_query && jluxe_strlen( $compact_query ) >= 3 && ( count( $tokens ) > 1 || ! empty( $query_context['compact_query_is_persian'] ) ) && false !== strpos( $compact_title, $compact_query );
	if ( $compact_query_match ) $score += 850;
	foreach ( $tokens as $token ) {
		$best_title = 0; $best_meta = 0;
		$token_info = $query_context['tokens'][$token] ?? array( 'stem'=>$token, 'compact'=>$token, 'compact_stem'=>$token, 'is_persian'=>false );
		$stem = (string) $token_info['stem'];
		foreach ( $title_tokens as $position => $candidate ) {
			$candidate = (string) $candidate; $candidate_stem = (string) ( $title_stems[$position] ?? jluxe_search_stem_token( $candidate ) );
			if ( $token === $candidate ) $best_title = max( $best_title, 140 );
			elseif ( $stem === $candidate_stem || 0 === strpos( $candidate, $token ) || ( jluxe_strlen( $stem ) >= 3 && 0 === strpos( $candidate, $stem ) ) ) $best_title = max( $best_title, 105 );
		}
		if ( 0 === $best_title && ! empty( $token_info['is_persian'] ) && jluxe_strlen( $token ) >= 3 ) {
			$compact_token = (string) $token_info['compact']; $compact_stem = (string) $token_info['compact_stem'];
			if ( ( $compact_token !== '' && false !== strpos( $compact_title, $compact_token ) ) || ( $compact_stem !== '' && jluxe_strlen( $stem ) >= 3 && false !== strpos( $compact_title, $compact_stem ) ) ) $best_title = 70;
		}
		foreach ( $meta_tokens as $position => $candidate ) {
			$candidate = (string) $candidate; $candidate_stem = (string) ( $meta_stems[$position] ?? jluxe_search_stem_token( $candidate ) );
			if ( $token === $candidate ) $best_meta = max( $best_meta, 65 );
			elseif ( $stem === $candidate_stem || 0 === strpos( $candidate, $token ) || ( jluxe_strlen( $stem ) >= 3 && 0 === strpos( $candidate, $stem ) ) ) $best_meta = max( $best_meta, 45 );
		}
		if ( $best_title > 0 ) { $score += $best_title; $matched++; $matched_title_tokens[] = $token; }
		elseif ( $best_meta > 0 ) { $score += $best_meta; $complete_title = false; $matched++; }
		else { $complete_title = false; $complete_all = false; $unmatched_tokens[] = $token; }
	}
	if ( $compact_query_match ) { $complete_title = true; $complete_all = true; $matched = count( $tokens ); $unmatched_tokens = array(); }
	if ( $tokens && $complete_title ) $score += 550;
	elseif ( $tokens && $complete_all ) $score += 320;
	foreach ( $brand_matches as $match ) {
		if ( (int) ( $match['score'] ?? 0 ) < 78 ) continue;
		$id = (int) ( $match['term']->term_id ?? 0 );
		if ( $id && in_array( $id, (array) ( $record['brand_ids'] ?? array() ), true ) ) { $score += 120; break; }
	}
	$synonym_match = jluxe_search_synonym_bonus( $tokens, $title_tokens, $compact_title, $unmatched_tokens );
	if ( $synonym_match > 0 ) { $score += $synonym_match; $matched += (int) ( $synonym_match / 45 ); }
	$all_covered = $matched >= count( $tokens );
	return array( 'score'=>$score, 'matched'=>$matched, 'complete'=>($tokens && ( $all_covered || $compact_query_match )) || $code_match, 'in_title'=>$complete_title, 'in_stock'=>!empty( $record['in_stock'] ) );
}

function jluxe_search_typo_dictionary( array $records ): array {
	$dictionary=get_transient(JLUXE_SEARCH_TYPO_TRANSIENT); if(is_array($dictionary))return $dictionary;
	$dictionary=array();
	foreach($records as $record)foreach(array_merge((array)($record['title_tokens']??array()),(array)($record['meta_tokens']??array_slice(jluxe_search_tokens((string)($record['meta_norm']??'')),0,40))) as $token){if(jluxe_strlen($token)>=3)$dictionary[$token]=($dictionary[$token]??0)+1;}
	set_transient(JLUXE_SEARCH_TYPO_TRANSIENT,$dictionary,6*HOUR_IN_SECONDS);return $dictionary;
}

function jluxe_search_correct_tokens( array $tokens, array $dictionary ): array {
	$corrected=$tokens;
	foreach($tokens as $index=>$token){if(jluxe_strlen($token)<3 || isset($dictionary[$token]))continue;$max=jluxe_search_max_edit_distance($token);$best=$max+1;$candidates=array();foreach($dictionary as $candidate=>$weight){if(abs(jluxe_strlen($candidate)-jluxe_strlen($token))>$max)continue;$distance=jluxe_search_edit_distance($token,$candidate);if($distance>$max)continue;if($distance<$best){$best=$distance;$candidates=array();}if($distance===$best)$candidates[$candidate]=(int)$weight;}if(!$candidates)continue;arsort($candidates,SORT_NUMERIC);$words=array_keys($candidates);$first=$words[0];$second=$candidates[$words[1]??'']??0;if(count($words)===1 || $candidates[$first]>=max(4,2*$second))$corrected[$index]=$first;}
	return array_values($corrected);
}

function jluxe_search_rank_records( array $records, string $query, array $tokens, array $brand_matches, int $limit ): array {
	$ranked=array();$full=0;$query_context=jluxe_search_query_context($query,$tokens);
	foreach($records as $record){$match=jluxe_search_score_record($record,$query,$tokens,$brand_matches,$query_context);if($match['score']<=0)continue;$match['record']=$record;$ranked[]=$match;if($match['complete'])$full++;}
	$minimum = max( 1, (int) ceil( count( $tokens ) / 2 ) );
	$selected = array_values( array_filter( $ranked, static fn( $result ) => $result['complete'] ) );
	if ( count( $selected ) < 3 && count( $tokens ) >= 2 ) {
		foreach ( $ranked as $result ) if ( ! $result['complete'] && $result['matched'] >= $minimum ) $selected[] = $result;
	}
	$stock_first = true; // Search acceptance is availability-first regardless of the archive display preference.
	usort( $selected, static function( $a, $b ) use ( $stock_first ) {
		if ( $stock_first && $a['in_stock'] !== $b['in_stock'] ) return $a['in_stock'] ? -1 : 1;
		if ( $a['complete'] !== $b['complete'] ) return $a['complete'] ? -1 : 1;
		if ( $a['score'] !== $b['score'] ) return $b['score'] <=> $a['score'];
		$as = (int) ( $a['record']['sales'] ?? 0 ); $bs = (int) ( $b['record']['sales'] ?? 0 );
		if ( $as !== $bs ) return $bs <=> $as;
		return (int) $b['record']['id'] <=> (int) $a['record']['id'];
	});
	return array('ranked'=>$selected,'full_count'=>$full,'total'=>count($selected),'product_ids'=>array_map(static fn($r)=>(int)$r['record']['id'],array_slice($selected,0,$limit)));
}

function jluxe_search_engine_run( string $raw_term, array $options, bool $allow_correction=true ): array {
	$query=jluxe_normalize_persian_query($raw_term);$tokens=jluxe_search_tokens($query);$limit=max(1,min(4000,(int)($options['limit']??8)));
	if(!$tokens)return array('product_ids'=>array(),'total'=>0,'correctedQuery'=>'','scores'=>array(),'records'=>array());
	$records=jluxe_search_catalog_records($query);$brand_matches=jluxe_search_brand_matches($tokens);
	$ranked=jluxe_search_rank_records($records,$query,$tokens,$brand_matches,$limit);$corrected='';
	if($ranked['total']===0 && preg_match('/[a-z]/i',$query) && !preg_match('/[0-9]/',$query)){
		$keyboard=jluxe_search_en_to_fa_keyboard($query);
		if($keyboard!=='' && $keyboard!==$query){$candidate=jluxe_search_engine_run($keyboard,$options,false);if($candidate['total']>0){$candidate['correctedQuery']=$keyboard;return $candidate;}}
	}
	if($allow_correction && $ranked['full_count']===0){$dictionary=jluxe_search_typo_dictionary($records);$corrected_tokens=jluxe_search_correct_tokens($tokens,$dictionary);if($corrected_tokens!==$tokens){$corrected=implode(' ',$corrected_tokens);$retry=jluxe_search_rank_records($records,$corrected,$corrected_tokens,$brand_matches,$limit);if($retry['full_count']>0){$ranked=$retry;}}}
	$scores=array();$record_map=array();foreach(array_slice($ranked['ranked'],0,$limit) as $item){$id=(int)$item['record']['id'];$scores[$id]=(int)$item['score'];$record_map[$id]=$item['record'];}
	return array('product_ids'=>array_map('intval',array_keys($scores)),'total'=>$ranked['total'],'correctedQuery'=>$corrected,'scores'=>$scores,'records'=>$record_map);
}

/** One ranked engine powers both AJAX suggestions and the main product search query. */
function jluxe_search_engine( string $raw_term, array $options = array() ): array {
	$result=jluxe_search_engine_run($raw_term,$options,true);
	if($result['total']===0 && preg_match('/^[a-zA-Z\s[:punct:]]+$/',$raw_term) && preg_match('/[a-z]/i',$raw_term)){
		$keyboard=jluxe_search_en_to_fa_keyboard($raw_term);if($keyboard!=='' && $keyboard!==jluxe_normalize_persian_query($raw_term)){$retry=jluxe_search_engine_run($keyboard,$options,false);if($retry['total']>0){$retry['correctedQuery']=$keyboard;$result=$retry;}}
	}
	return $result;
}

function jluxe_search_clear_catalog_index_cache( ...$args ): void {
	delete_transient(JLUXE_SEARCH_INDEX_TRANSIENT);delete_transient(JLUXE_SEARCH_TYPO_TRANSIENT);
	$taxonomies = array( 'product_cat', 'product_brand', 'product_tag' );
	if ( function_exists( 'get_object_taxonomies' ) ) $taxonomies = array_merge( $taxonomies, (array) get_object_taxonomies( 'product', 'names' ) );
	foreach ( array_unique( $taxonomies ) as $taxonomy ) delete_transient( jluxe_search_term_cache_key( (string) $taxonomy ) );
	unset($GLOBALS['jluxe_search_catalog_index_runtime'],$GLOBALS['jluxe_search_catalog_index_large']);
}
add_action('save_post_product','jluxe_search_clear_catalog_index_cache',10,1);
add_action('save_post_product_variation','jluxe_search_clear_catalog_index_cache',10,1);
add_action('deleted_post','jluxe_search_clear_catalog_index_cache',10,1);
add_action('trashed_post','jluxe_search_clear_catalog_index_cache',10,1);
add_action('untrashed_post','jluxe_search_clear_catalog_index_cache',10,1);
add_action('woocommerce_product_set_stock_status','jluxe_search_clear_catalog_index_cache',10,1);
add_action('woocommerce_variation_set_stock_status','jluxe_search_clear_catalog_index_cache',10,1);
function jluxe_search_product_meta_changed( $meta_id, $object_id, $meta_key ): void {
	if ( in_array( (string) $meta_key, array( '_sku', '_stock_status', '_total_sales', '_jluxe_product_mpn', '_mpn', 'mpn', '_jluxe_product_gtin', '_gtin', '_global_unique_id', '_wpm_gtin_code', '_barcode', '_product_attributes', '_jluxe_product_advanced_attributes', '_yoast_wpseo_metadesc', '_rank_math_description' ), true ) && 'product' === get_post_type( (int) $object_id ) ) jluxe_search_clear_catalog_index_cache();
}
add_action('added_post_meta','jluxe_search_product_meta_changed',10,3);
add_action('updated_post_meta','jluxe_search_product_meta_changed',10,3);
add_action('deleted_post_meta','jluxe_search_product_meta_changed',10,3);
function jluxe_search_terms_changed( $object_id, $terms, $tt_ids, $taxonomy ): void { if(in_array((string)$taxonomy,array('product_cat','product_brand','product_tag'),true) || 0===strpos((string)$taxonomy,'pa_'))jluxe_search_clear_catalog_index_cache(); }
add_action('set_object_terms','jluxe_search_terms_changed',10,4);
function jluxe_search_taxonomy_changed( $term_id, $tt_id, $taxonomy ): void { if(in_array((string)$taxonomy,array('product_cat','product_brand','product_tag'),true) || 0===strpos((string)$taxonomy,'pa_'))jluxe_search_clear_catalog_index_cache(); }
add_action('created_term','jluxe_search_taxonomy_changed',10,3);add_action('edited_term','jluxe_search_taxonomy_changed',10,3);add_action('delete_term','jluxe_search_taxonomy_changed',10,3);

function jluxe_search_post_id( $post ): int { return is_object( $post ) ? absint( $post->ID ?? 0 ) : absint( $post ); }

function jluxe_search_title_only_posts_search( string $search, WP_Query $query ): string {
	if ( '1' !== (string) $query->get( 'jluxe_search_title_only' ) ) return $search;
	global $wpdb; $term = (string) $query->get( 's' );
	if ( '' === $term ) return $search;
	return $search . $wpdb->prepare( " AND {$wpdb->posts}.post_title LIKE %s", '%' . jluxe_search_like_escape( $term ) . '%' );
}

function jluxe_search_run_product_query( string $search_term, array $brand_ids = array(), int $limit = 12 ): array {
	add_filter( 'posts_search', 'jluxe_search_title_only_posts_search', PHP_INT_MAX, 2 );
	try {
		$query = new WP_Query( array( 'post_type'=>'product', 'post_status'=>'publish', 's'=>$search_term, 'posts_per_page'=>max(1,min(300,$limit)), 'search_columns'=>array('post_title'), 'jluxe_search_title_only'=>'1', 'no_found_rows'=>true ) );
		return is_array( $query->posts ) ? $query->posts : array();
	} finally {
		remove_filter( 'posts_search', 'jluxe_search_title_only_posts_search', PHP_INT_MAX );
	}
}

function jluxe_search_category_product_posts( array $category_matches, array $brand_ids = array(), int $limit = 12 ): array {
	$terms=array();foreach($category_matches as $match)if(isset($match['term']->term_id))$terms[]=(int)$match['term']->term_id;if(!$terms)return array();
	$query=new WP_Query(array('post_type'=>'product','post_status'=>'publish','posts_per_page'=>max(1,min(300,$limit)),'tax_query'=>array(array('taxonomy'=>'product_cat','field'=>'term_id','terms'=>$terms)),'no_found_rows'=>true));return $query->posts;
}

function jluxe_search_collect_product_posts( string $search_term, array $brand_ids = array() ): array {
	$posts=jluxe_search_run_product_query($search_term,$brand_ids,JLUXE_SEARCH_FALLBACK_LIMIT);$full=!empty($posts);
	if(!$posts){$normalized=jluxe_normalize_persian_query($search_term);foreach(jluxe_search_letter_variants($normalized) as $variant){$posts=jluxe_search_run_product_query($variant,$brand_ids,JLUXE_SEARCH_FALLBACK_LIMIT);if($posts){$full=true;break;}}}
	return array('posts'=>$posts,'full_match'=>$full);
}

function jluxe_search_product_score( string $product_name, array $query_tokens ): int {
	$record=array('title_norm'=>jluxe_normalize_persian_query($product_name),'title_compact'=>jluxe_search_compact($product_name),'title_tokens'=>jluxe_search_tokens($product_name),'meta_norm'=>'','brand_ids'=>array());
	return (int)jluxe_search_score_record($record,implode(' ',$query_tokens),$query_tokens,array())['score'];
}

function jluxe_search_product_name_matches_tokens( string $name, array $tokens ): bool {
	$record=array('title_norm'=>jluxe_normalize_persian_query($name),'title_compact'=>jluxe_search_compact($name),'title_tokens'=>jluxe_search_tokens($name),'meta_norm'=>'','brand_ids'=>array());
	return !empty(jluxe_search_score_record($record,implode(' ',$tokens),$tokens,array())['complete']);
}

function jluxe_search_format_products( array $records, array $tokens=array(), int $limit=8 ): array {
	$items=array();$facet_ids=array();$by_id=array();$legacy_products=array();
	foreach($records as $record){if(is_array($record)&&isset($record['id']))$by_id[(int)$record['id']]=$record;else{$id=jluxe_search_post_id($record);if($id<1)continue;if(is_object($record)&&isset($record->post_title)&&$tokens&&!jluxe_search_product_name_matches_tokens((string)$record->post_title,$tokens))continue;$by_id[$id]=array('id'=>$id,'in_stock'=>false);if(is_object($record))$legacy_products[$id]=$record;}}
	foreach(array_slice(array_keys($by_id),0,$limit) as $id){$product=wc_get_product($id);if(!is_object($product)&&isset($GLOBALS['products'][$id])&&is_object($GLOBALS['products'][$id]))$product=$GLOBALS['products'][$id];if(!is_object($product)&&isset($legacy_products[$id])&&isset($legacy_products[$id]->post_title)){$items[]=array('id'=>$id,'name'=>(string)$legacy_products[$id]->post_title,'price'=>'','image'=>wc_placeholder_img_src('thumbnail'),'url'=>get_permalink($id),'inStock'=>false);$facet_ids[]=$id;continue;}if(!is_object($product)||!method_exists($product,'get_name'))continue;$row=$by_id[$id];$image_id=method_exists($product,'get_image_id')?(int)$product->get_image_id():0;$items[]=array('id'=>$id,'name'=>(string)$product->get_name(),'price'=>method_exists($product,'get_price_html')?$product->get_price_html():'','image'=>$image_id?jluxe_attachment_image_url_fallback($image_id,array('jluxe-uncropped-320','woocommerce_thumbnail','thumbnail')):wc_placeholder_img_src('thumbnail'),'url'=>get_permalink($id),'inStock'=>!empty($row['in_stock']));$facet_ids[]=$id;}
	return array('items'=>$items,'facet_ids'=>$facet_ids);
}

function jluxe_search_related_terms( string $taxonomy, array $product_ids ): array {
	$product_ids=array_values(array_unique(array_filter(array_map('absint',$product_ids))));if(!$product_ids)return array();
	$terms=get_terms(array('taxonomy'=>$taxonomy,'object_ids'=>$product_ids,'hide_empty'=>true,'number'=>30,'orderby'=>'count','order'=>'DESC'));if(is_wp_error($terms)||!is_array($terms))return array();$out=array();foreach($terms as $term)if(is_object($term)&&isset($term->term_id))$out[(int)$term->term_id]=$term;
	if('product_cat'===$taxonomy)foreach(array_values($out) as $term){$parent=(int)($term->parent??0);$depth=0;while($parent>0&&$depth<8&&!isset($out[$parent])){$p=get_term($parent,$taxonomy);if(is_wp_error($p)||!is_object($p))break;$out[(int)$p->term_id]=$p;$parent=(int)($p->parent??0);$depth++;}}
	return array_values($out);
}

function jluxe_search_taxonomy_candidates( string $taxonomy, array $tokens ): array {
	$matches = array();
	foreach ( jluxe_search_cached_taxonomy_terms( $taxonomy ) as $term ) {
		if ( jluxe_search_taxonomy_term_score( (string) $term->name, $tokens ) > 0 ) $matches[(int) $term->term_id] = $term;
	}
	return array_values( $matches );
}
function jluxe_search_rank_taxonomy_terms( array $terms, array $tokens ): array {
	$out=array();foreach($terms as $term){$score=0;$term_tokens=jluxe_search_tokens((string)($term->name??''));foreach($tokens as $token)foreach($term_tokens as $candidate){if($token===$candidate)$score+=100;elseif(jluxe_search_stem_token($token)===jluxe_search_stem_token($candidate))$score+=85;elseif(0===strpos($candidate,$token)&&jluxe_strlen($token)>2)$score+=78;elseif(false!==strpos($candidate,$token)&&jluxe_strlen($token)>3)$score+=68;}if($score>0)$out[]=array('term'=>$term,'score'=>$score);}usort($out,static fn($a,$b)=>$b['score']<=>$a['score']);return $out;
}
function jluxe_search_format_taxonomy_results( string $taxonomy, array $direct_matches, array $product_ids, int $limit=4 ): array {
	$terms=array();foreach($direct_matches as $match)if(isset($match['term']))$terms[]=$match['term'];foreach(jluxe_search_related_terms($taxonomy,$product_ids) as $term)$terms[]=$term;$out=array();$seen=array();foreach($terms as $term){$id=(int)($term->term_id??0);if(!$id||isset($seen[$id]))continue;$url=get_term_link($term);if(is_wp_error($url))continue;$seen[$id]=1;$out[]=array('name'=>(string)$term->name,'url'=>$url,'count'=>(int)($term->count??0));if(count($out)>=$limit)break;}return $out;
}
function jluxe_search_taxonomy_terms( string $taxonomy, string $term ): array {return jluxe_search_format_taxonomy_results($taxonomy,jluxe_search_rank_taxonomy_terms(jluxe_search_taxonomy_candidates($taxonomy,jluxe_search_tokens($term)),jluxe_search_tokens($term)),array(),4);}

function jluxe_search_ajax_products( array $engine_result, int $limit ): array {
	$out=array();$records=(array)($engine_result['records']??array());foreach(array_slice((array)($engine_result['product_ids']??array()),0,$limit) as $id){$product=wc_get_product((int)$id);if(!is_object($product))continue;$record=$records[(int)$id]??array();$image=method_exists($product,'get_image_id')?(int)$product->get_image_id():0;$out[]=array('id'=>(int)$id,'name'=>(string)$product->get_name(),'price'=>method_exists($product,'get_price_html')?$product->get_price_html():'','image'=>$image?jluxe_attachment_image_url_fallback($image,array('jluxe-uncropped-320','woocommerce_thumbnail','thumbnail')):wc_placeholder_img_src('thumbnail'),'url'=>get_permalink((int)$id),'inStock'=>!empty($record['in_stock']));}return $out;
}

function jluxe_ajax_search(): void {
	if ( 'GET' !== strtoupper( (string) ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) ) {
		wp_send_json_error( array( 'message' => 'روش درخواست پشتیبانی نمی‌شود.' ), 405 );
	}
	$nonce = isset( $_GET['nonce'] ) && is_string( $_GET['nonce'] )
		? sanitize_text_field( wp_unslash( $_GET['nonce'] ) )
		: '';
	$nonce_valid = '' !== $nonce && wp_verify_nonce( $nonce, 'jluxe_search' );
	if ( ! jluxe_security_request_is_same_origin() && ! $nonce_valid ) {
		wp_send_json_error( array( 'message' => 'درخواست از مبدأ معتبر ارسال نشده است.' ), 403 );
	}
	$client_ip = function_exists( 'jluxe_theme_get_client_ip' ) ? jluxe_theme_get_client_ip() : '0.0.0.0';
	if ( ! jluxe_security_rate_limit( 'live_search_ip', $client_ip, 60, MINUTE_IN_SECONDS ) ) {
		wp_send_json_error( array( 'message' => 'تعداد درخواست‌های جست‌وجو زیاد است؛ کمی بعد دوباره تلاش کنید.' ), 429 );
	}
	$raw = isset( $_GET['s'] ) && is_string( $_GET['s'] ) ? sanitize_text_field( wp_unslash( $_GET['s'] ) ) : '';
	$raw = jluxe_substr( trim( $raw ), 0, 100 );
	$query = jluxe_normalize_persian_query( $raw );
	$engine = jluxe_search_engine( $raw, array( 'limit' => 8 ) );
	$ids = (array) $engine['product_ids'];
	$products = jluxe_search_ajax_products( $engine, 8 );
	$tokens = jluxe_search_tokens( $engine['correctedQuery'] ?: $raw );
	$category_matches = jluxe_search_rank_taxonomy_terms( jluxe_search_taxonomy_candidates( 'product_cat', $tokens ), $tokens );
	$brand_matches = taxonomy_exists( 'product_brand' ) ? jluxe_search_rank_taxonomy_terms( jluxe_search_taxonomy_candidates( 'product_brand', $tokens ), $tokens ) : array();
	$corrected = (string) ( $engine['correctedQuery'] ?? '' );
	$view_query = '' !== $corrected ? $corrected : $raw;
	wp_send_json_success( array(
		'products' => $products,
		'categories' => jluxe_search_format_taxonomy_results( 'product_cat', $category_matches, $ids, 4 ),
		'brands' => taxonomy_exists( 'product_brand' ) ? jluxe_search_format_taxonomy_results( 'product_brand', $brand_matches, $ids, 4 ) : array(),
		'viewAllUrl' => add_query_arg( array( 's' => $view_query, 'post_type' => 'product' ), home_url( '/' ) ),
		'query' => $query,
		'correctedQuery' => $corrected,
		'total' => (int) $engine['total'],
	) );
}
add_action('wp_ajax_jluxe_search','jluxe_ajax_search');add_action('wp_ajax_nopriv_jluxe_search','jluxe_ajax_search');

function jluxe_search_main_pre_get_posts( WP_Query $query ): void {
	$is_search = method_exists($query,'is_search') ? $query->is_search() : ( function_exists('is_search') && is_search() );
	if(is_admin()||!$query->is_main_query()||!$is_search)return;
	$post_type=$query->get('post_type');$is_shop_search=in_array('product',(array)$post_type,true)||'product'===$post_type||$query->get('wc_query')==='product_query';
	if(!$is_shop_search)return;$raw=(string)$query->get('s');if(trim($raw)==='')return;
	$engine=jluxe_search_engine($raw,array('limit'=>JLUXE_SEARCH_INDEX_LIMIT));$ids=array_map('absint',(array)$engine['product_ids']);
	$query->set('jluxe_search_engine_active','1');
	$query->set('jluxe_search_matched_ids',$ids);$query->set('jluxe_search_original_query',$raw);$query->set('jluxe_search_corrected_query',(string)$engine['correctedQuery']);
	$query->set('s','');$query->set('post_type','product');
	$explicit=isset($_GET['orderby'])&&trim((string)wp_unslash($_GET['orderby']))!==''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	if($ids&&!$explicit)$query->set('jluxe_search_relevance_order','1');
}
add_action('pre_get_posts','jluxe_search_main_pre_get_posts',25);
function jluxe_search_main_query_clauses( array $clauses, WP_Query $query ): array {
	if('1'!==(string)$query->get('jluxe_search_engine_active'))return $clauses;
	$ids=array_values(array_filter(array_map('absint',(array)$query->get('jluxe_search_matched_ids'))));global $wpdb;
	if(!$ids){$clauses['where'].=' AND 1=0';return $clauses;}
	$clauses['where'].=' AND '.$wpdb->posts.'.ID IN ('.implode(',',$ids).')';
	if('1'===(string)$query->get('jluxe_search_relevance_order'))$clauses['orderby']='FIELD('.$wpdb->posts.'.ID,'.implode(',',$ids).')';
	return $clauses;
}
add_filter('posts_clauses','jluxe_search_main_query_clauses',25,2);
function jluxe_search_restore_query_text( $search, $escaped=false ) { global $wp_query;if($wp_query instanceof WP_Query){$original=$wp_query->get('jluxe_search_original_query');if(is_string($original)&&$original!=='')return $escaped?esc_attr($original):$original;}return $search; }
add_filter('get_search_query','jluxe_search_restore_query_text',10,2);
function jluxe_search_corrected_notice(): void { global $wp_query;if(!$wp_query instanceof WP_Query)return;$corrected=(string)$wp_query->get('jluxe_search_corrected_query');if($corrected==='')return;echo '<div class="woocommerce-info jluxe-search-correction" role="status">نتایج برای عبارت اصلاح‌شدهٔ «'.esc_html($corrected).'» نمایش داده شد.</div>'; }
add_action('woocommerce_before_shop_loop','jluxe_search_corrected_notice',6);

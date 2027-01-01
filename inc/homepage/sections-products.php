<?php
defined( 'ABSPATH' ) || exit;

/** Homepage product-section renderers and WooCommerce queries. */

/** Bump the short-lived popularity-ID cache after product or order changes. */
function jluxe_invalidate_homepage_bestseller_cache(): void {
	update_option( 'jluxe_home_bestseller_cache_version', (string) microtime( true ), false );
}
add_action( 'woocommerce_update_product', 'jluxe_invalidate_homepage_bestseller_cache' );
add_action( 'woocommerce_product_set_stock', 'jluxe_invalidate_homepage_bestseller_cache' );
add_action( 'woocommerce_order_status_changed', 'jluxe_invalidate_homepage_bestseller_cache' );
add_action( 'updated_post_meta', static function ( $meta_id, $post_id, $meta_key ): void {
	if ( 'total_sales' === $meta_key && 'product' === get_post_type( $post_id ) ) {
		jluxe_invalidate_homepage_bestseller_cache();
	}
}, 10, 3 );

/**
 * Read a small bestseller ID list from WooCommerce's indexed lookup table.
 * Null means the lookup table is unavailable and callers should use WooCommerce's fallback query.
 *
 * @return array<int, WC_Product>|null
 */
function jluxe_get_homepage_bestsellers_from_lookup( int $limit, string $category_slug = '' ): ?array {
	global $wpdb;
	if ( ! isset( $wpdb ) || ! method_exists( $wpdb, 'get_var' ) || ! method_exists( $wpdb, 'get_col' ) ) {
		return null;
	}
	$table = $wpdb->prefix . 'wc_product_meta_lookup';
	$exists = get_transient( 'jluxe_home_product_lookup_exists' );
	if ( false === $exists ) {
		$exists = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $table ) ) === $table ? '1' : '0';
		set_transient( 'jluxe_home_product_lookup_exists', $exists, DAY_IN_SECONDS );
	}
	if ( '1' !== (string) $exists ) {
		return null;
	}

	$limit = max( 1, min( 48, $limit ) );
	$version = (string) get_option( 'jluxe_home_bestseller_cache_version', '1' );
	$cache_key = 'jluxe_home_bestseller_' . md5( $version . '|' . $limit . '|' . $category_slug );
	$product_ids = get_transient( $cache_key );
	if ( false === $product_ids ) {
		$visibility_ids = function_exists( 'wc_get_product_visibility_term_ids' ) ? wc_get_product_visibility_term_ids() : array();
		$hidden_ids = array_values( array_filter( array_map( 'absint', array(
			$visibility_ids['exclude-from-catalog'] ?? 0,
			$visibility_ids['exclude-from-search'] ?? 0,
		) ) ) );
		$hidden_sql = $hidden_ids ? ' AND NOT EXISTS (SELECT 1 FROM ' . $wpdb->term_relationships . ' tr JOIN ' . $wpdb->term_taxonomy . ' tt ON tt.term_taxonomy_id = tr.term_taxonomy_id WHERE tr.object_id = p.ID AND tt.taxonomy = \'product_visibility\' AND tt.term_id IN (' . implode( ',', $hidden_ids ) . '))' : '';
		$category_sql = '';
		if ( '' !== $category_slug ) {
			$category = get_term_by( 'slug', sanitize_title( $category_slug ), 'product_cat' );
			if ( ! $category || is_wp_error( $category ) ) {
				return array();
			}
			$category_sql = $wpdb->prepare(
				' AND EXISTS (SELECT 1 FROM ' . $wpdb->term_relationships . ' ctr JOIN ' . $wpdb->term_taxonomy . ' ctt ON ctt.term_taxonomy_id = ctr.term_taxonomy_id WHERE ctr.object_id = p.ID AND ctt.taxonomy = %s AND ctt.term_id = %d)',
				'product_cat',
				(int) $category->term_id
			);
		}
		$sql = $wpdb->prepare(
			'SELECT l.product_id FROM ' . $table . ' l INNER JOIN ' . $wpdb->posts . ' p ON p.ID = l.product_id WHERE p.post_type = %s AND p.post_status = %s AND l.stock_status = %s AND l.total_sales > 0' . $hidden_sql . $category_sql . ' ORDER BY l.total_sales DESC, p.ID DESC LIMIT %d',
			'product',
			'publish',
			'instock',
			$limit
		);
		$product_ids = array_values( array_filter( array_map( 'absint', (array) $wpdb->get_col( $sql ) ) ) );
		set_transient( $cache_key, $product_ids, 10 * MINUTE_IN_SECONDS );
	}
	if ( ! $product_ids ) {
		return array();
	}
	$products = function_exists( 'jluxe_get_products_in_query_order' )
		? jluxe_get_products_in_query_order( array( 'include' => $product_ids, 'orderby' => 'include', 'limit' => count( $product_ids ), 'status' => 'publish' ) )
		: wc_get_products( array( 'include' => $product_ids, 'orderby' => 'include', 'limit' => count( $product_ids ), 'status' => 'publish' ) );
	return is_array( $products ) ? $products : array();
}

/** Canonical homepage product eligibility check: public, catalog-visible, and truly in stock (checking variations too). */
function jluxe_homepage_product_is_in_stock( $product ): bool {
	if ( ! $product instanceof WC_Product ) {
		return false;
	}
	if ( function_exists( 'jluxe_product_is_public' ) && ! jluxe_product_is_public( $product ) ) {
		return false;
	}
	if ( 'publish' !== $product->get_status() || 'hidden' === $product->get_catalog_visibility() ) {
		return false;
	}
	if ( method_exists( $product, 'is_visible' ) && ! $product->is_visible() ) {
		return false;
	}
	if ( $product->is_type( 'variable' ) ) {
		if ( function_exists( 'jluxe_variable_has_available_variation' ) ) {
			return jluxe_variable_has_available_variation( $product );
		}
		if ( method_exists( $product, 'get_children' ) ) {
			foreach ( (array) $product->get_children() as $child_id ) {
				$child = wc_get_product( absint( $child_id ) );
				if ( $child instanceof WC_Product_Variation && 'publish' === $child->get_status() && $child->is_purchasable() && $child->is_in_stock() && 'outofstock' !== $child->get_stock_status() ) {
					return true;
				}
			}
			if ( ! empty( $product->get_children() ) ) {
				return false;
			}
		}
	}
	if ( method_exists( $product, 'managing_stock' ) && $product->managing_stock() && method_exists( $product, 'backorders_allowed' ) && ! $product->backorders_allowed() && method_exists( $product, 'get_stock_quantity' ) ) {
		$qty = $product->get_stock_quantity();
		if ( null !== $qty && (float) $qty <= 0 ) {
			return false;
		}
	}
	return method_exists( $product, 'get_stock_status' ) &&
		method_exists( $product, 'is_in_stock' ) &&
		'instock' === $product->get_stock_status() &&
		$product->is_in_stock();
}

/** A featured homepage card is eligible only when WooCommerce reports it truly in stock. */
function jluxe_homepage_featured_product_is_available( $product ): bool {
	return jluxe_homepage_product_is_in_stock( $product );
}

/** Shared heading/action row for homepage product and editorial sections. */
function jluxe_render_homepage_section_header( string $title, string $url, string $label, string $subtitle = '', bool $inverse = false ): void {
	if ( '' === trim( $title ) ) {
		return;
	}
	$heading_color = $inverse ? 'text-white' : 'text-foreground';
	$action_style  = $inverse ? 'border-white/40 text-white' : 'border-border text-foreground';
	$inverse_class = $inverse ? ' jluxe-home-section-view-all--inverse' : '';
	?>
	<div class="jluxe-home-section-heading mb-4 flex items-center justify-between gap-3">
		<div class="min-w-0">
			<h2 class="text-h2 <?php echo esc_attr( $heading_color ); ?>"><?php echo esc_html( $title ); ?></h2>
			<?php if ( '' !== trim( $subtitle ) ) : ?><p class="mt-1 text-small <?php echo $inverse ? 'text-white/80' : 'text-text-muted'; ?>"><?php echo esc_html( $subtitle ); ?></p><?php endif; ?>
		</div>
		<?php if ( '' !== $url ) : ?><a href="<?php echo esc_url( $url ); ?>" aria-label="<?php echo esc_attr( sprintf( 'مشاهده همهٔ %s', $label ) ); ?>" class="jluxe-home-section-view-all<?php echo esc_attr( $inverse_class ); ?> shrink-0 rounded-lg border px-3 py-1.5 text-caption font-medium <?php echo esc_attr( $action_style ); ?>">مشاهده همه <span aria-hidden="true">←</span></a><?php endif; ?>
	</div>
	<?php
}

function jluxe_render_homepage_product_grid( array $section ): void {
	if ( ! class_exists( 'WooCommerce' ) ) {
		return;
	}

	$count       = max( 1, (int) ( $section['count'] ?? 8 ) );
	$fetch_limit = min( 48, max( $count, $count * 3 ) );
	$args        = array(
		'status'       => 'publish',
		'limit'        => $fetch_limit,
		'orderby'      => 'date',
		'order'        => 'DESC',
		'stock_status' => 'instock',
	);
	$products = null;

	switch ( $section['query'] ?? 'newest' ) {
		case 'sale':
			$args['include'] = wc_get_product_ids_on_sale();
			if ( empty( $args['include'] ) ) {
				return;
			}
			break;
		case 'bestseller':
			$category_slug = ! empty( $section['category'] ) ? sanitize_title( (string) $section['category'] ) : '';
			$products      = jluxe_get_homepage_bestsellers_from_lookup( $fetch_limit, $category_slug );
			if ( null === $products ) {
				$args['orderby']  = 'meta_value_num';
				$args['meta_key'] = 'total_sales'; // Fallback for stores without WooCommerce's lookup table or stock filter.
				$args['order']    = 'DESC';
			}
			break;
		case 'featured':
			$count                = max( 2, min( 16, absint( $count ) ) );
			$args['featured']     = true;
			unset( $args['stock_status'] ); // Filter availability after retrieval so purchasable variable parents are not lost to stale lookup rows.
			$args['visibility']   = 'visible';
			$args['orderby']      = 'menu_order';
			$args['order']        = 'ASC';
			// Fetch a reserve so stale variable-parent stock flags can be filtered cleanly.
			$args['limit']        = min( 48, $count * 3 );
			break;
	}

	if ( ! empty( $section['category'] ) ) {
		$args['category'] = array( sanitize_title( $section['category'] ) );
	}

	if ( null === $products ) {
		$products = jluxe_get_products_in_query_order( $args );
	}
	if ( function_exists( 'jluxe_prime_variable_products_stock_map' ) ) { jluxe_prime_variable_products_stock_map( (array) $products ); }
	$products = array_values( array_filter( (array) $products, 'jluxe_homepage_product_is_in_stock' ) );
	$products = array_slice( $products, 0, $count );
	if ( empty( $products ) ) {
		return;
	}

	$cols_d    = (int) ( $section['columns_desktop'] ?? 4 );
	$cols_t    = (int) ( $section['columns_tablet'] ?? 3 );
	$cols_m    = (int) ( $section['columns_mobile'] ?? 2 );
	$layout    = $section['layout'] ?? 'grid';
	$highlight = 'highlight' === ( $section['style'] ?? 'plain' );
	$is_carousel = 'carousel' === $layout;
	$grid_view_all = wc_get_page_permalink( 'shop' );
	if ( 'sale' === ( $section['query'] ?? '' ) ) {
		$grid_view_all = add_query_arg( 'on_sale', '1', $grid_view_all );
	} elseif ( ! empty( $section['category'] ) ) {
		$grid_term = get_term_by( 'slug', sanitize_title( (string) $section['category'] ), 'product_cat' );
		if ( $grid_term && ! is_wp_error( $grid_term ) ) {
			$grid_term_link = get_term_link( $grid_term );
			if ( ! is_wp_error( $grid_term_link ) ) { $grid_view_all = $grid_term_link; }
		}
	}

	// عمداً تعداد ستون رو به تعداد واقعیِ محصولات محدود نمی‌کنیم: با
	// repeat(N,1fr) وقتی محصولات کمتر از N تا باشن، همون N تراک ساخته می‌شه
	// و آیتم‌های موجود فقط سلول‌های خودشون (1/N عرض) رو می‌گیرن — نه کل
	// عرض؛ محدودکردنِ N به تعداد محصولات (مثلاً با ۱ محصول → ۱ ستون) باعث
	// می‌شد همون یک کارت کل عرضِ کانتینر رو بگیره و غول‌پیکر بشه (باگ واقعی).
	$cols_d = max( 1, $cols_d );
	$cols_t = max( 1, $cols_t );
	$cols_m = max( 1, $cols_m );
	?>
	<section class="jluxe-home-section mx-auto max-w-[1320px] px-3 md:px-4 py-6">
		<div class="jluxe-home-product-band<?php echo $highlight ? ' jluxe-home-product-band--highlight rounded-2xl p-3 sm:p-4' : ''; ?>">
			<?php jluxe_render_homepage_section_header( (string) ( $section['title'] ?? '' ), $grid_view_all, (string) ( $section['title'] ?? 'محصولات' ), (string) ( $section['subtitle'] ?? '' ), $highlight ); ?>

			<?php if ( $is_carousel ) : ?>
				<div class="relative">
					<ul data-jluxe-scroller<?php echo jluxe_carousel_autoscroll_attr(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?> class="jluxe-scroll-x jluxe-hide-scrollbar m-0 flex list-none gap-4 overflow-x-auto p-0 scroll-smooth pb-2" aria-label="<?php echo esc_attr( $section['title'] ?: 'محصولات' ); ?>">
						<?php
						jluxe_with_product_card_image_sizes(
							'(max-width: 639px) 144px, (max-width: 1023px) 246px, 300px',
							static function () use ( $products ): void {
								/*
								 * lg (دسکتاپ) طبقِ اندازه‌گیریِ زنده از صفحه‌ی فروشگاه به w-[300px]
								 * عریض شده تا کارتِ محصولِ کروسلِ صفحه‌ی اصلی هم‌اندازه‌ی کارتِ
								 * صفحه‌ی فروشگاه (grid ستون‌بندیِ ۴تایی، ~304px در 1440px) بشه —
								 * طبقِ درخواستِ صریحِ کاربر. موبایل (w-[160px]) و تبلت
								 * (sm:w-[190px]) دست‌نخورده مونده، چون کاربر گفته اونا از قبل
								 * درستن.
								 */
								foreach ( $products as $product ) {
									$GLOBALS['product'] = $product; // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
									wc_get_template_part( 'content', 'product' );
								}
								wp_reset_postdata();
							},
							'w-[160px] shrink-0 sm:w-[190px] md:w-[clamp(220px,24vw,246px)] lg:w-[clamp(246px,24vw,300px)]'
						);
						?>
					</ul>
					<?php jluxe_scroll_arrows(); ?>
				</div>
			<?php else : ?>
				<?php $pg_id = sanitize_key( (string) ( $section['id'] ?? '' ) ) ?: 'pg-' . wp_unique_id(); ?>
				<style>
					@media(min-width:640px){.jluxe-pg-<?php echo esc_attr( $pg_id ); ?>{grid-template-columns:repeat(<?php echo esc_attr( (string) $cols_t ); ?>,1fr)!important}}
					@media(min-width:1024px){.jluxe-pg-<?php echo esc_attr( $pg_id ); ?>{grid-template-columns:repeat(<?php echo esc_attr( (string) $cols_d ); ?>,1fr)!important}}
				</style>
				<ul class="jluxe-pg-<?php echo esc_attr( $pg_id ); ?> m-0 grid list-none gap-4 p-0" style="grid-template-columns:repeat(<?php echo esc_attr( (string) $cols_m ); ?>,1fr)" aria-label="<?php echo esc_attr( $section['title'] ?: 'محصولات' ); ?>">
					<?php
					jluxe_with_product_card_image_sizes(
						jluxe_product_card_grid_image_sizes( $cols_m, $cols_t, $cols_d, $highlight, 640 ),
						static function () use ( $products ): void {
							foreach ( $products as $product ) {
								$GLOBALS['product'] = $product; // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
								wc_get_template_part( 'content', 'product' );
							}
							wp_reset_postdata();
						}
					);
					?>
				</ul>
			<?php endif; ?>
		</div>
	</section>
	<?php
}

/**
 * کاروسلِ «محصولات فروش ویژه» — همون کارتِ واقعیِ محصولِ سایت
 * (content-product.php، همون‌جوری که در برچ فروشگاه/محصولاتِ مرتبط استفاده
 * می‌شه)، فقط منبعش محصولاتِ واقعاً تخفیف‌خورده‌ست
 * (wc_get_product_ids_on_sale واقعیِ ووکامرس، نه یک لیستِ دستی). ساختارِ
 * اسکرولر دقیقاً همونِ data-jluxe-scroller مشترکه (drag با ماوس + فلش‌ها
 * از assets/js/homepage.js خودکار روش کار می‌کنن)؛ data-jluxe-autoscroll
 * فقط پخشِ خودکار/مداومِ اضافه‌ای رو فعال می‌کنه که با نگه‌داشتنِ ماوس/لمس
 * موقتاً می‌ایسته.
 */
function jluxe_sale_grid_query_args( array $args, array $query_vars ): array {
	if ( ! empty( $query_vars['jluxe_sale_grid'] ) ) {
		$args['has_password'] = false;
		$args['jluxe_discount_order'] = ! empty( $query_vars['jluxe_discount_order'] );
		$args['jluxe_sale_price_order'] = $query_vars['jluxe_sale_price_order'] ?? '';
		$args['jluxe_discount_instock'] = 'instock' === ( $query_vars['stock_status'] ?? '' );
	}
	return $args;
}

/** Standard WooCommerce CPT/lookup store: highest active simple/variation discount first. */
function jluxe_discount_orderby( string $orderby, $query ): string {
	global $wpdb;
	$price_order = $query->get( 'jluxe_sale_price_order' );
	if ( in_array( $price_order, array( 'low', 'high' ), true ) ) {
		$field = 'low' === $price_order ? 'min_price' : 'max_price';
		$order = 'low' === $price_order ? 'ASC' : 'DESC';
		return "(SELECT $field FROM {$wpdb->wc_product_meta_lookup} WHERE product_id = {$wpdb->posts}.ID) $order, {$wpdb->posts}.ID DESC";
	}
	if ( ! $query->get( 'jluxe_discount_order' ) ) { return $orderby; }
	$stock_clause = $query->get( 'jluxe_discount_instock' ) ? " AND jluxe_lookup.stock_status = 'instock'" : '';
	// Only identifiers from wpdb and literal clauses are interpolated. No request values enter SQL.
	return "COALESCE((SELECT MAX(100 - 100 * jluxe_lookup.min_price / NULLIF(CAST(jluxe_regular.meta_value AS DECIMAL(20,6)), 0))
		FROM {$wpdb->posts} AS jluxe_sale
		INNER JOIN {$wpdb->wc_product_meta_lookup} AS jluxe_lookup ON jluxe_lookup.product_id = jluxe_sale.ID AND jluxe_lookup.onsale = 1
		INNER JOIN {$wpdb->postmeta} AS jluxe_regular ON jluxe_regular.post_id = jluxe_sale.ID AND jluxe_regular.meta_key = '_regular_price'
		WHERE (jluxe_sale.ID = {$wpdb->posts}.ID OR jluxe_sale.post_parent = {$wpdb->posts}.ID)
		AND jluxe_sale.post_status = 'publish' AND CAST(jluxe_regular.meta_value AS DECIMAL(20,6)) > 0
		$stock_clause), 0) DESC, {$wpdb->posts}.ID DESC";
}

function jluxe_render_homepage_special_products( array $section ): void {
	if ( ! class_exists( 'WooCommerce' ) ) {
		return;
	}

	$sale_ids    = wc_get_product_ids_on_sale();
	$category_id = absint( $section['category'] ?? 0 );
	if ( $category_id ) {
		$category = get_term( $category_id, 'product_cat' );
		if ( is_wp_error( $category ) || ! $category || empty( $category->slug ) ) {
			return;
		}
		$category_sale_ids = wc_get_products(
			array(
				'status'       => 'publish',
				'stock_status' => 'instock',
				'include'      => array_map( 'absint', (array) $sale_ids ),
				'category'     => array( (string) $category->slug ),
				'limit'        => max( 1, count( (array) $sale_ids ) ),
				'return'       => 'ids',
			)
		);
		$sale_ids = array_values( array_map( 'absint', (array) $category_sale_ids ) );
	}
	if ( empty( $sale_ids ) ) {
		return;
	}

	$count       = max( 4, min( 30, (int) ( $section['count'] ?? 10 ) ) );
	$sort        = $section['sort'] ?? 'discount';
	$fetch_limit = min( 60, max( $count, $count * 3 ) );

	$args = array(
		'status'          => 'publish',
		'include'         => $sale_ids,
		'limit'           => $fetch_limit,
		'visibility'      => 'catalog',
		'stock_status'    => 'instock',
		'jluxe_sale_grid' => true,
	);

	switch ( $sort ) {
		case 'latest':
			$args['orderby'] = 'date';
			$args['order']   = 'DESC';
			break;
		case 'popularity':
		case 'sales':
			$args['orderby']  = 'meta_value_num';
			$args['meta_key'] = 'total_sales'; // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
			$args['order']    = 'DESC';
			break;
		case 'price_low':
			$args['jluxe_sale_price_order'] = 'low';
			$args['orderby'] = 'date';
			$args['order']   = 'ASC';
			break;
		case 'price_high':
			$args['jluxe_sale_price_order'] = 'high';
			$args['orderby'] = 'date';
			$args['order']   = 'DESC';
			break;
		case 'rating':
			$args['orderby']  = 'meta_value_num';
			$args['meta_key'] = '_wc_average_rating'; // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
			$args['order']    = 'DESC';
			break;
		case 'rand':
			// Randomize sale IDs in PHP, then query small ordered batches. This
			// preserves a random eligible sequence without asking MySQL to RAND()
			// across the entire (potentially very large) on-sale ID list.
			$random_sale_ids = array_values( array_unique( array_filter( array_map( 'absint', (array) $sale_ids ) ) ) );
			shuffle( $random_sale_ids );
			$batch_size = max( 12, min( 90, $count * 3 ) );
			$products   = array();

			foreach ( array_chunk( $random_sale_ids, $batch_size ) as $random_batch ) {
				$remaining_ids = $random_batch;
				while ( ! empty( $remaining_ids ) && count( $products ) < $count ) {
					$batch_args             = $args;
					// Keep the randomized candidate query broad; the authoritative
					// WooCommerce/PHP visibility and stock checks below decide which
					// candidates are usable and allow safe retries within the batch.
					unset( $batch_args['stock_status'] );
					$batch_args['include']  = $remaining_ids;
					$batch_args['limit']    = min( count( $remaining_ids ), $count - count( $products ) );
					$batch_args['orderby']  = 'include';
					$batch_products         = jluxe_get_products_in_query_order( $batch_args );
					$returned_ids           = array();

					foreach ( (array) $batch_products as $product ) {
						if ( ! $product instanceof WC_Product ) {
							continue;
						}
						$product_id = (int) $product->get_id();
						if ( ! in_array( $product_id, $remaining_ids, true ) ) {
							continue;
					}
						$returned_ids[] = $product_id;
						if ( jluxe_homepage_product_is_in_stock( $product ) ) {
							$products[] = $product;
							if ( count( $products ) >= $count ) {
								break;
							}
						}
					}

					// If an extension or a stale visibility record makes a returned
					// product unsuitable, retry the rest of this small batch before
					// moving on; never return a short row just because of sampling.
					if ( empty( $returned_ids ) ) {
						break;
					}
					$remaining_ids = array_values( array_diff( $remaining_ids, $returned_ids ) );
				}
				if ( count( $products ) >= $count ) {
					break;
				}
			}
			$products = array_slice( $products, 0, $count );
			break;
		case 'discount':
		default:
			$args['jluxe_discount_order'] = true;
			$args['orderby'] = 'date';
			break;
	}

	// The database sorts BEFORE LIMIT; never instantiate every sale product just to slice it.
	if ( 'rand' !== $sort ) {
		$products = array_slice(
			array_values( array_filter( jluxe_get_products_in_query_order( $args ), 'jluxe_homepage_product_is_in_stock' ) ),
			0,
			$count
		);
	}
	if ( empty( $products ) ) {
		return;
	}

	$view_all_link = ! empty( $section['view_all_link'] )
		? $section['view_all_link']
		: add_query_arg( 'on_sale', '1', wc_get_page_permalink( 'shop' ) );
	?>
	<section class="jluxe-home-section mx-auto max-w-[1320px] px-3 md:px-4 py-6">
		<div class="jluxe-home-special-band">
		<?php jluxe_render_homepage_section_header( (string) ( $section['title'] ?? 'فروش ویژه' ), $view_all_link, (string) ( $section['title'] ?? 'فروش ویژه' ) ); ?>
		<div class="relative">
			<ul data-jluxe-scroller data-jluxe-autoscroll class="jluxe-scroll-x jluxe-hide-scrollbar m-0 flex list-none gap-4 overflow-x-auto p-0 scroll-smooth pb-2" aria-label="<?php echo esc_attr( $section['title'] ?? 'فروش ویژه' ); ?>">
				<?php
				jluxe_with_product_card_image_sizes(
					'(max-width: 639px) 144px, (max-width: 1023px) 246px, 300px',
					static function () use ( $products ): void {
						/*
						 * lg (دسکتاپ) طبقِ اندازه‌گیریِ زنده از صفحه‌ی فروشگاه به w-[300px]
						 * عریض شده تا کارتِ محصولِ کروسلِ صفحه‌ی اصلی هم‌اندازه‌ی کارتِ
						 * صفحه‌ی فروشگاه (grid ستون‌بندیِ ۴تایی، ~304px در 1440px) بشه —
						 * طبقِ درخواستِ صریحِ کاربر. موبایل (w-[160px]) و تبلت
						 * (sm:w-[190px]) دست‌نخورده مونده، چون کاربر گفته اونا از قبل
						 * درستن.
						 */
						foreach ( $products as $product ) {
							$GLOBALS['product'] = $product; // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
							wc_get_template_part( 'content', 'product' );
						}
						wp_reset_postdata();
					},
					'w-[160px] shrink-0 sm:w-[190px] md:w-[clamp(220px,24vw,246px)] lg:w-[clamp(246px,24vw,300px)]'
				);
				?>
			</ul>
			<?php jluxe_scroll_arrows(); ?>
		</div>
		</div>
	</section>
	<?php
}

/**
 * درصدِ تخفیفِ واقعیِ یک محصول (ساده یا متغیر — برای متغیر، بازه‌ی
 * min/max قیمت رو در نظر می‌گیره)، برای مرتب‌سازیِ «بیشترین تخفیف» در
 * jluxe_render_homepage_special_products بالا.
 */
function jluxe_product_discount_percent( WC_Product $product ): float {
	$regular = (float) $product->get_regular_price();
	$sale    = (float) $product->get_sale_price();
	if ( $regular <= 0 || $sale <= 0 || $sale >= $regular ) {
		return 0.0;
	}
	return round( 100 - ( $sale / $regular ) * 100, 2 );
}

function jluxe_render_homepage_brick_products( array $section ): void {
	if ( ! class_exists( 'WooCommerce' ) ) {
		return;
	}

	$cols_d = max( 2, min( 6, (int) ( $section['columns_desktop'] ?? 4 ) ) );
	$cols_t = max( 2, min( 4, (int) ( $section['columns_tablet'] ?? 3 ) ) );
	$cols_m = max( 1, min( 3, (int) ( $section['columns_mobile'] ?? 2 ) ) );
	$rows   = max( 1, min( 4, (int) ( $section['rows'] ?? 2 ) ) );
	// تعداد محصول همیشه از چیدمانِ واقعی محاسبه می‌شه (ستون دسکتاپ × ردیف)
	// نه یک عدد دستیِ جدا — باگ قبلی دقیقاً همین بود: «تعداد محصول» می‌تونست
	// با گرید واقعی هم‌خونی نداشته باشه.
	$count       = $cols_d * $rows;
	$fetch_limit = min( 48, max( $count, $count * 3 ) );

	$source = $section['source'] ?? 'bestsellers';
	$args   = array(
		'status'       => 'publish',
		'limit'        => $fetch_limit,
		'stock_status' => 'instock',
	);

	switch ( $source ) {
		case 'category':
			unset( $args['stock_status'] ); // Availability is checked against real variation stock after retrieval.
			if ( empty( $section['category'] ) ) {
				return;
			}
			$term = get_term( (int) $section['category'], 'product_cat' );
			if ( ! $term || is_wp_error( $term ) ) {
				return;
			}
			$args['category'] = array( $term->slug );
			$args['orderby']  = 'date';
			$args['order']    = 'DESC';
			$products         = jluxe_get_products_in_query_order( $args );
			break;

		case 'brand':
			unset( $args['stock_status'] ); // Avoid hiding variable parents whose children remain purchasable.
			if ( empty( $section['brand'] ) || ! taxonomy_exists( 'product_brand' ) ) {
				return;
			}
			$term = get_term( (int) $section['brand'], 'product_brand' );
			if ( ! $term || is_wp_error( $term ) ) {
				return;
			}
			$args['tax_query'] = array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query
				array(
					'taxonomy' => 'product_brand',
					'field'    => 'term_id',
					'terms'    => (int) $section['brand'],
				),
			);
			$args['orderby'] = 'date';
			$args['order']   = 'DESC';
			$products        = jluxe_get_products_in_query_order( $args );
			break;

		case 'manual':
			unset( $args['stock_status'] ); // Preserve selected variable parents; the shared eligibility check filters results.
			$ids = array_values( array_filter( array_map( 'absint', $section['product_ids'] ?? array() ) ) );
			if ( empty( $ids ) ) {
				return;
			}
			$args['include'] = $ids;
			$args['limit']   = count( $ids );
			$args['orderby'] = 'include';
			$products        = jluxe_get_products_in_query_order( $args );
			break;

		default: // bestsellers
			$products = jluxe_get_homepage_bestsellers_from_lookup( $fetch_limit );
			if ( null === $products ) {
				// wc_get_products() forwards these meta_* query vars to WP_Query;
				// the WooCommerce CPT data store does not forward a generic meta_query.
				// Thus only products with numeric total_sales > 0 stay eligible.
				$args['meta_key']     = 'total_sales';
				$args['meta_value']   = 0;
				$args['meta_compare'] = '>';
				$args['meta_type']    = 'NUMERIC';
				// wc_get_products() forwards orderby to WP_Query; 'popularity' is
				// not a WP_Query orderby token here and silently falls back to date.
				// The active meta_key makes meta_value_num the explicit sales sort.
				$args['orderby']      = 'meta_value_num';
				$args['order']        = 'DESC';
				$products             = jluxe_get_products_in_query_order( $args );
			}
	}

	$products = array_slice(
		array_values( array_filter( (array) $products, 'jluxe_homepage_product_is_in_stock' ) ),
		0,
		$count
	);
	if ( empty( $products ) ) {
		return;
	}
	$bp_id      = sanitize_key( (string) ( $section['id'] ?? '' ) ) ?: 'bp-' . wp_unique_id();
	$grid_class = 'jluxe-bp-' . $bp_id;

	// لینکِ «نمایش همه» — طبقِ منبعِ انتخاب‌شده، به آرشیوِ واقعیِ همون
	// دسته/برند می‌ره (نه همیشه صفحه‌ی کلیِ فروشگاه)، مگر اینکه کاربر خودش
	// لینکِ دستی وارد کرده باشه.
	$view_all = trim( (string) ( $section['view_all_link'] ?? '' ) );
	if ( '' === $view_all ) {
		$view_all = wc_get_page_permalink( 'shop' );
		if ( 'category' === $source && ! empty( $section['category'] ) ) {
			$vt = get_term( (int) $section['category'], 'product_cat' );
			if ( $vt && ! is_wp_error( $vt ) ) {
				$view_all = get_term_link( $vt );
			}
		} elseif ( 'brand' === $source && ! empty( $section['brand'] ) ) {
			$vt = get_term( (int) $section['brand'], 'product_brand' );
			if ( $vt && ! is_wp_error( $vt ) ) {
				$view_all = get_term_link( $vt );
			}
		}
	}
	?>
	<section class="jluxe-home-section mx-auto max-w-[1320px] px-3 md:px-4 py-6">
		<?php jluxe_render_homepage_section_header( (string) ( $section['title'] ?? '' ), (string) $view_all, (string) ( $section['title'] ?? 'محصولات' ) ); ?>
		<?php
		/*
		 * طبقِ درخواستِ صریحِ کاربر («چیدمانِ آجری») — به‌جایِ کارتِ کاملِ
		 * محصول (content-product.php، با تصویرِ بزرگ/بج/ستاره)، یک ردیفِ
		 * جمع‌وجورِ افقی (تصویرِ کوچیک + نام + قیمت) توی یک گریدِ خط‌جداشده
		 * (بوردر به‌جایِ gap، دقیقاً مثلِ مرجعِ تصویریِ کاربر). خطوطِ جداکننده
		 * با nth-child خودِ CSS محاسبه می‌شن (نه PHP) چون تعدادِ ستون بینِ
		 * موبایل/تبلت/دسکتاپ فرق داره و این تنها راهیه که هر سه حالت رو
		 * بدونِ سه‌بار رندرِ جداگانه پوشش می‌ده.
		 *
		 * نکته‌ی مهم: به‌جایِ nth-last-child(-n+cols) از nth-child(n+start)
		 * استفاده شده — چون وقتی تعدادِ محصول بر تعدادِ ستونِ اون بریک‌پوینت
		 * بخش‌پذیر نباشه (مثلاً ۸ محصول روی ۳ ستونِ تبلت)، آخرین ردیف ناقصه و
		 * «N آیتمِ آخر» دیگه دقیقاً معادلِ «ردیفِ آخر» نیست؛ nth-last-child
		 * باعث می‌شد یک آیتم از ردیفِ ماقبلِ آخر هم border-bottom‌ش غلط صفر بشه.
		 */
		$total           = count( $products );
		$last_row_start  = static function ( int $cols ) use ( $total ): int {
			$in_last_row = $total % $cols;
			if ( 0 === $in_last_row ) {
				$in_last_row = $cols;
			}
			return $total - $in_last_row + 1;
		};
		$row_start_m = $last_row_start( $cols_m );
		$row_start_t = $last_row_start( $cols_t );
		$row_start_d = $last_row_start( $cols_d );
		?>
		<style>
			@media(max-width:639px){
				.<?php echo esc_attr( $grid_class ); ?>>*:nth-child(n+<?php echo esc_attr( (string) $row_start_m ); ?>){border-bottom-width:0}
				.<?php echo esc_attr( $grid_class ); ?>>*:not(:nth-child(<?php echo esc_attr( (string) $cols_m ); ?>n)){border-inline-end-width:1px}
			}
			@media(min-width:640px) and (max-width:1023px){
				.<?php echo esc_attr( $grid_class ); ?>{grid-template-columns:repeat(<?php echo esc_attr( (string) $cols_t ); ?>,minmax(0,1fr))!important}
				.<?php echo esc_attr( $grid_class ); ?>>*:nth-child(n+<?php echo esc_attr( (string) $row_start_t ); ?>){border-bottom-width:0!important}
				.<?php echo esc_attr( $grid_class ); ?>>*:not(:nth-child(<?php echo esc_attr( (string) $cols_t ); ?>n)){border-inline-end-width:1px}
			}
			@media(min-width:1024px){
				.<?php echo esc_attr( $grid_class ); ?>{grid-template-columns:repeat(<?php echo esc_attr( (string) $cols_d ); ?>,minmax(0,1fr))!important}
				.<?php echo esc_attr( $grid_class ); ?>>*:nth-child(n+<?php echo esc_attr( (string) $row_start_d ); ?>){border-bottom-width:0!important}
				.<?php echo esc_attr( $grid_class ); ?>>*:not(:nth-child(<?php echo esc_attr( (string) $cols_d ); ?>n)){border-inline-end-width:1px!important}
			}
			.<?php echo esc_attr( $grid_class ); ?>>*{border-color:hsl(var(--border))}
			body:not(.jluxe-design-neumorphism) .<?php echo esc_attr( $grid_class ); ?>{border:1px solid hsl(var(--border)/.85)!important;background:hsl(var(--surface))!important}
			body:not(.jluxe-design-neumorphism) .<?php echo esc_attr( $grid_class ); ?>>*{border-color:hsl(var(--border)/.7)!important}
		</style>
		<div class="jluxe-home-brick-grid <?php echo esc_attr( $grid_class ); ?> grid grid-cols-<?php echo esc_attr( (string) $cols_m ); ?> overflow-hidden rounded-2xl border border-border bg-surface [&>*]:border-b [&>*]:border-border [&>*:last-child]:border-b-0">
			<?php foreach ( $products as $product ) : ?>
				<?php jluxe_render_homepage_brick_card( $product ); ?>
			<?php endforeach; ?>
		</div>
	</section>
	<?php
}

/**
 * کارتِ جمع‌وجورِ افقیِ «چیدمانِ آجری» — تصویرِ کوچیکِ مربعی + نام (دو خط) +
 * قیمت، داخلِ یک گریدِ خط‌جداشده (نه فاصله‌دار). طبقِ مرجعِ تصویریِ صریحِ
 * کاربر؛ عمداً بدونِ بج/ستاره/سواچ نگه داشته شده چون خودِ مرجع همینه —
 * این کارت برایِ نمایشِ فشرده و پرشمار طراحی شده، نه ویترینِ کاملِ محصول.
 */
function jluxe_render_homepage_brick_card( WC_Product $product ): void {
	$image_id         = $product->get_image_id();
	$image_dimensions = $image_id ? wp_get_attachment_image_src( $image_id, 'large' ) : false;
	$image_url        = $image_id ? ( wp_get_attachment_image_url( $image_id, 'large' ) ?: wp_get_attachment_image_url( $image_id, 'full' ) ) : wc_placeholder_img_src( 'woocommerce_thumbnail' );
	$image_srcset     = $image_id ? wp_get_attachment_image_srcset( $image_id, 'jluxe-uncropped-200' ) : '';
	$image_width      = $image_dimensions ? absint( $image_dimensions[1] ) : 0;
	$image_height     = $image_dimensions ? absint( $image_dimensions[2] ) : 0;
	if ( ! $image_id && function_exists( 'wc_get_image_size' ) ) {
		$placeholder_dimensions = wc_get_image_size( 'woocommerce_thumbnail' );
		$image_width             = absint( $placeholder_dimensions['width'] ?? 0 );
		$image_height            = absint( $placeholder_dimensions['height'] ?? 0 );
	}
	if ( $image_id && ! $image_srcset ) {
		$image_srcset = wp_get_attachment_image_srcset( $image_id, 'large' );
	}

	$is_variable = $product->is_type( 'variable' );
	$price_data = function_exists( 'jluxe_product_card_price_data' )
		? jluxe_product_card_price_data( $product )
		: array( 'current' => (float) $product->get_price(), 'regular' => null, 'discount' => false, 'percent' => 0 );
	$regular_price = (float) ( $price_data['regular'] ?? 0 );
	$has_discount = ! empty( $price_data['discount'] );
	$has_price = null !== ( $price_data['current'] ?? null );
	$price = (float) ( $price_data['current'] ?? 0 );
	?>
	<a data-jluxe-product-link href="<?php echo esc_url( get_permalink( $product->get_id() ) ); ?>" class="group flex flex-col justify-between p-2.5 sm:p-4 transition-colors hover:bg-muted/40">
		<div class="flex items-center gap-2 sm:gap-3 max-[639px]:flex-col max-[639px]:items-start">
			<div class="flex size-[54px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/40 sm:size-[65px]">
				<img
					data-jluxe-card-main-img
					src="<?php echo esc_url( $image_url ); ?>"
					<?php if ( $image_width > 0 && $image_height > 0 ) : ?>width="<?php echo esc_attr( (string) $image_width ); ?>" height="<?php echo esc_attr( (string) $image_height ); ?>"<?php endif; ?>
					<?php if ( $image_srcset ) : ?>srcset="<?php echo esc_attr( $image_srcset ); ?>" sizes="65px"<?php endif; ?>
					alt="<?php echo esc_attr( $product->get_name() ); ?>"
					loading="lazy"
					data-jluxe-no-skeleton
					class="size-full object-cover transition-transform duration-300 group-hover:scale-105"
				/>
			</div>
			<h3 class="line-clamp-2 min-w-0 flex-1 pt-1 text-[12.5px] leading-5 text-text-secondary sm:text-[13px]"><?php echo esc_html( $product->get_name() ); ?></h3>
		</div>
		<div class="mt-2 flex flex-col items-end gap-0.5 text-foreground">
			<?php if ( $has_price && $price > 0 ) : ?>
				<?php if ( $has_discount ) : ?>
					<del class="text-[11px] leading-tight font-normal text-text-muted/85"><?php echo esc_html( jluxe_fa_digits( number_format( $regular_price, 0 ) ) ); ?></del>
				<?php endif; ?>
				<span class="inline-flex items-center gap-1">
					<span class="text-[13px] font-bold"><?php echo esc_html( jluxe_fa_digits( number_format( (float) $price, 0 ) ) ); ?></span>
					<?php echo jluxe_toman_display_icon_svg( 'shrink-0 text-text-muted', '16px', '13px' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				</span>
			<?php else : ?>
				<span class="text-[11px] font-medium text-text-muted">تماس بگیرید</span>
			<?php endif; ?>
		</div>
	</a>
	<?php
}

/**
 * پنل‌های پیشنهادی — بازطراحی‌شده طبق تصویر مرجع کاربر: به‌جای تب (فقط
 * یک پنل هم‌زمان دیده می‌شد)، حالا همه‌ی پنل‌ها کنار هم (۳ تا در ردیف در
 * دسکتاپ) با یک هدر (عنوان دسته + دکمه‌ی «بیشتر») و گرید ۲ستونه‌ی محصول
 * زیرش نشون داده می‌شن.
 *
 * طبقِ درخواستِ صریحِ بعدیِ کاربر («باید توی یک خط باشن، بشه با دست
 * جابجاشون کرد، نه اینکه برن زیر هم») گریدِ wrap-شونده‌ی قبلی (grid-cols-1
 * sm:grid-cols-2 lg:grid-cols-3 — که با بیش از ۳/۲/۱ پنل به ردیفِ بعدی
 * می‌رفت) به همون کاروسلِ افقیِ استاندارد سایت تبدیل شد
 * (data-jluxe-scroller + .jluxe-scroll-x؛ همون زیرساختِ درگ‌با‌ماوس/فلش‌ها/
 * لمس که برای کاروسلِ محصولات هم استفاده می‌شه — jluxe_scroll_arrows() +
 * assets/js/homepage.js). عرضِ هر پنل عمداً طوری انتخاب شده که در دسکتاپ
 * دقیقاً ۳ پنلِ کامل + کمی از پنلِ چهارم (لبه‌ی بریده + هاله‌ی نرم) دیده
 * بشه، در موبایل هم یک پنلِ کامل + پیش‌نمایشِ پنلِ بعدی.
 */
function jluxe_render_homepage_recommended_panels( array $section ): void {
	if ( ! class_exists( 'WooCommerce' ) ) {
		return;
	}
	$sort_map = array(
		'date'       => array( 'orderby' => 'date', 'order' => 'DESC' ),
		'rating'     => array( 'orderby' => 'rating', 'order' => 'DESC' ),
		// 'popularity' مثل brick_products — روی total_sales با LEFT JOIN
		// کار می‌کنه، پس محصولِ بدون فروش هم از نتیجه حذف نمی‌شه.
		'popularity' => array( 'orderby' => 'popularity', 'order' => 'DESC' ),
		'rand'       => array( 'orderby' => 'rand' ),
	);

	$panels = array();
	foreach ( $section['panels'] ?? array() as $panel ) {
		if ( empty( $panel['category'] ) ) {
			continue;
		}
		$term = get_term( (int) $panel['category'], 'product_cat' );
		if ( ! $term || is_wp_error( $term ) ) {
			continue;
		}
		$panel_count = max( 2, min( 8, (int) ( $panel['count'] ?? 4 ) ) );
		$sort_args   = $sort_map[ $panel['sort'] ?? 'date' ] ?? $sort_map['date'];
		$products    = jluxe_get_products_in_query_order(
			array_merge(
				array(
					'status'       => 'publish',
					'stock_status' => 'instock',
					'limit'        => min( 24, max( 6, $panel_count * 3 ) ),
					'category'     => array( $term->slug ),
				),
				$sort_args
			)
		);
		$products = array_slice(
			array_values( array_filter( (array) $products, 'jluxe_homepage_product_is_in_stock' ) ),
			0,
			$panel_count
		);
		if ( empty( $products ) ) {
			continue;
		}
		if ( empty( $panel['title'] ) ) {
			$panel['title'] = $term->name;
		}
		$panel['products'] = $products;
		$panel['term']      = $term;
		$panels[]           = $panel;
	}
	if ( empty( $panels ) ) {
		return;
	}
	$has_multiple_panels = count( $panels ) > 1;
	$panel_scroller_class = $has_multiple_panels ? ' jluxe-recommended-panels-scroller' : '';
	$panel_frame_class    = $has_multiple_panels ? ' jluxe-recommended-panels-frame--multiple' : '';
	?>
	<section class="jluxe-home-section mx-auto max-w-[1320px] px-3 md:px-4 py-6">
		<?php jluxe_render_homepage_section_header( (string) ( $section['title'] ?? '' ), '', (string) ( $section['title'] ?? 'محصولات پیشنهادی' ) ); ?>
		<?php
		/*
		 * R111 — زیرِ 640px، یک پنلِ کامل به‌اضافهٔ 40px از پنلِ بعدی
		 * دیده می‌شود تا وجودِ اسلاید بعد معلوم باشد؛ اندازه از عرضِ همین
		 * قاب و gap-4 محاسبه شده و فقط وقتی بیش از یک پنل داریم اعمال می‌شود.
		 * Snap/drag/touch و فلش‌های موجود باقی می‌مانند. در دسکتاپ (lg+)
		 * پنل‌ها مثل قبل هم‌عرض و بدونِ کاروسل‌اند.
		 */
		?>
		<div class="jluxe-recommended-panels-frame relative<?php echo esc_attr( $panel_frame_class ); ?>">
			<div data-jluxe-scroller class="jluxe-scroll-x jluxe-hide-scrollbar flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 lg:overflow-visible lg:snap-none<?php echo esc_attr( $panel_scroller_class ); ?>">
				<?php foreach ( $panels as $panel ) :
				$term_link   = get_term_link( $panel['term'] );
				$button_link = ! empty( $panel['button_link'] ) ? $panel['button_link'] : ( is_wp_error( $term_link ) ? '' : $term_link );
				$arrow_color = jluxe_sanitize_visual_builder_color( (string) ( $panel['button_color'] ?? '' ) );
			$arrow_style = '' !== $arrow_color ? ' style="background-color:' . esc_attr( $arrow_color ) . '"' : '';
				?>
				<div class="jluxe-home-panel snap-start shrink-0 basis-full rounded-3xl border border-border bg-surface p-4 lg:basis-0 lg:flex-1">
					<div class="mb-3">
						<div class="min-w-0 text-right">
							<h2 class="min-w-0 text-base font-extrabold text-foreground sm:text-lg">
								<?php if ( $button_link ) : ?>
									<a href="<?php echo esc_url( $button_link ); ?>" aria-label="<?php echo esc_attr( sprintf( 'مشاهده‌ی محصولاتِ دسته‌ی %s', $panel['title'] ) ); ?>" class="jluxe-home-panel__category-link">
										<span class="jluxe-home-panel__category-title"><?php echo esc_html( $panel['title'] ); ?></span>
										<span class="jluxe-home-panel__category-arrow" aria-hidden="true">
											<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M19 12H5m7 7-7-7 7-7"></path></svg>
										</span>
									</a>
								<?php else : ?>
									<?php echo esc_html( $panel['title'] ); ?>
								<?php endif; ?>
							</h2>
							<p class="mt-1 truncate text-[12px] text-text-muted sm:text-[13px]"><?php echo esc_html( ! empty( $panel['subtitle'] ) ? $panel['subtitle'] : 'محصولات پیشنهادی از دسته' ); ?></p>
						</div>
					</div>
					<?php
					/*
					 * طبقِ درخواستِ صریحِ کاربر («دقیقاً همین طراحیِ jluxe.ir» + یک
					 * مرجعِ HTML/کلاسِ کاملِ Tailwind پیست شد) — این دیگه کارتِ
					 * استانداردِ content-product.php نیست (اون برای آرشیوِ فروشگاه/
					 * محصولاتِ مرتبط باقی می‌مونه، دست‌نخورده). یک کارتِ کاملاً
					 * جداگونه‌ی مخصوصِ همین بخش: گریدِ ۲ستونه بدونِ gap، با
					 * جداکننده‌ی خط بینِ سلول‌ها (به‌جایِ فاصله)، بجِ تخفیف، سواچِ
					 * رنگ (اگه محصول متغیره)، آیکونِ تکیِ امتیاز + تعدادِ دیدگاه،
					 * و قیمت با آیکونِ تومان — jluxe_render_homepage_recommended_card
					 * پایین‌ترِ همین فایل.
					 */
					$rp_total      = count( $panel['products'] );
					$rp_total_rows = (int) ceil( $rp_total / 2 );
					?>
					<div class="grid grid-cols-2">
						<?php foreach ( $panel['products'] as $rp_i => $rp_product ) :
							$rp_row        = intdiv( $rp_i, 2 );
							$rp_col        = $rp_i % 2;
							$rp_is_last_row = ( $rp_row === $rp_total_rows - 1 );
							$rp_is_last_col = ( 1 === $rp_col ) || ( $rp_i === $rp_total - 1 );
							jluxe_render_homepage_recommended_card( $rp_product, ! $rp_is_last_col, ! $rp_is_last_row );
						endforeach;
						?>
					</div>
				</div>
			<?php endforeach; ?>
			</div>
			<?php jluxe_scroll_arrows(); ?>
			<?php if ( $has_multiple_panels ) : ?><p class="jluxe-recommended-panels-hint" aria-label="برای دیدن پنل‌های بیشتر، افقی بکشید">برای دیدن پنل‌های بیشتر، افقی بکشید <span aria-hidden="true">←</span></p><?php endif; ?>
		</div>
	</section>
	<?php
}

/**
 * یک کارتِ محصول برایِ بخشِ «پنل‌های پیشنهادی» — دقیقاً مطابقِ طراحیِ
 * ارسالیِ کاربر (رفرنسِ واقعیِ jluxe.ir): گریدِ ۲ستونه با جداکننده‌ی خط
 * (نه gap)، بجِ تخفیف بالا-راست، سواچِ رنگ بالا-چپ (فقط محصولِ متغیر با
 * ویژگیِ رنگ)، تصویر بدون تغییرِ رنگ و با object-contain تا کلِ محصول دیده بشه (نه object-cover)،
 * عنوانِ تک‌خط، و ردیفِ امتیاز/قیمت.
 */
function jluxe_render_homepage_recommended_card( WC_Product $product, bool $border_end, bool $border_bottom ): void {
	$image_id         = $product->get_image_id();
	$image_dimensions = $image_id ? wp_get_attachment_image_src( $image_id, 'large' ) : false;
	$image_url        = $image_id ? ( wp_get_attachment_image_url( $image_id, 'large' ) ?: wp_get_attachment_image_url( $image_id, 'full' ) ) : wc_placeholder_img_src( 'woocommerce_thumbnail' );
	$image_srcset     = $image_id ? wp_get_attachment_image_srcset( $image_id, 'jluxe-uncropped-480' ) : '';
	$image_width      = $image_dimensions ? absint( $image_dimensions[1] ) : 0;
	$image_height     = $image_dimensions ? absint( $image_dimensions[2] ) : 0;
	if ( ! $image_id && function_exists( 'wc_get_image_size' ) ) {
		$placeholder_dimensions = wc_get_image_size( 'woocommerce_thumbnail' );
		$image_width             = absint( $placeholder_dimensions['width'] ?? 0 );
		$image_height            = absint( $placeholder_dimensions['height'] ?? 0 );
	}
	if ( $image_id && ! $image_srcset ) {
		$image_srcset = wp_get_attachment_image_srcset( $image_id, 'large' );
	}

	$price_data = function_exists( 'jluxe_product_card_price_data' )
		? jluxe_product_card_price_data( $product )
		: array( 'current' => (float) $product->get_price(), 'regular' => null, 'discount' => false, 'percent' => 0 );
	$has_discount = ! empty( $price_data['discount'] );
	$discount_pct = (int) ( $price_data['percent'] ?? 0 );
	$price = (float) ( $price_data['current'] ?? 0 );
	$regular_price = (float) ( $price_data['regular'] ?? 0 );
	$average_rating = (float) $product->get_average_rating();

	// سواچ‌های ویژگی رنگ (حداکثر ۴) از همان resolver مشترکِ صفحه‌ی محصول،
	// quick-pick و مشخصات فنی؛ برای محصول ساده هم از termهایِ اختصاص‌داده‌شده
	// خوانده می‌شوند، نه این‌که فقط محصول متغیر را پوشش بدهیم.
	$swatches = function_exists( 'jluxe_product_color_swatch_options' )
		? array_slice( jluxe_product_color_swatch_options( $product ), 0, 4 )
		: array();

	$border_classes = array( 'border-border' );
	if ( $border_end ) {
		$border_classes[] = 'border-e';
	}
	if ( $border_bottom ) {
		$border_classes[] = 'border-b';
	}
	?>
	<a data-jluxe-product-link href="<?php echo esc_url( get_permalink( $product->get_id() ) ); ?>" class="group relative flex flex-col p-3 sm:p-4 <?php echo esc_attr( implode( ' ', $border_classes ) ); ?>">
		<div class="relative h-6">
			<?php if ( $has_discount && $discount_pct > 0 ) : ?>
				<span dir="ltr" class="jluxe-recommended-card-discount-badge absolute top-0 inline-flex w-fit items-center gap-0.5 rounded-lg bg-primary px-2 py-1 text-[11px] font-bold text-primary-foreground">
					<span><?php echo esc_html( jluxe_fa_digits( $discount_pct ) ); ?></span><span>٪</span>
				</span>
			<?php endif; ?>
			<?php if ( ! empty( $swatches ) ) : ?>
				<div class="absolute start-0 top-0 z-10 flex flex-col items-center gap-1" role="group" aria-label="<?php echo esc_attr( 'رنگ‌های ' . $product->get_name() ); ?>">
					<?php foreach ( $swatches as $rp_swatch ) : ?>
						<?php if ( 'color' === $rp_swatch['type'] ) : ?>
							<span class="h-2.5 w-2.5 rounded-full border border-border" role="img" title="<?php echo esc_attr( $rp_swatch['label'] ); ?>" aria-label="<?php echo esc_attr( $rp_swatch['label'] ); ?>" style="background:<?php echo esc_attr( $rp_swatch['value'] ); ?>"></span>
						<?php elseif ( 'image' === $rp_swatch['type'] ) : ?>
							<span class="h-2.5 w-2.5 overflow-hidden rounded-full border border-border" role="img" title="<?php echo esc_attr( $rp_swatch['label'] ); ?>" aria-label="<?php echo esc_attr( $rp_swatch['label'] ); ?>"><img src="<?php echo esc_url( $rp_swatch['value'] ); ?>" alt="" loading="lazy" /></span>
						<?php endif; ?>
					<?php endforeach; ?>
				</div>
			<?php endif; ?>
		</div>

		<div class="my-2 aspect-square w-full overflow-hidden rounded-[15px]">
			<img
				src="<?php echo esc_url( $image_url ); ?>"
				<?php if ( $image_width > 0 && $image_height > 0 ) : ?>width="<?php echo esc_attr( (string) $image_width ); ?>" height="<?php echo esc_attr( (string) $image_height ); ?>"<?php endif; ?>
				<?php if ( $image_srcset ) : ?>srcset="<?php echo esc_attr( $image_srcset ); ?>" sizes="(max-width:639px) 160px, (max-width:1023px) 220px, 240px"<?php endif; ?>
				alt="<?php echo esc_attr( $product->get_name() ); ?>"
				loading="lazy"
				data-jluxe-no-skeleton
				class="size-full rounded-[15px] object-cover transition-transform duration-300 group-hover:scale-105"
			/>
		</div>

		<h3 class="line-clamp-1 text-right text-[12px] leading-6 text-text-secondary sm:text-[13px]"><?php echo esc_html( $product->get_name() ); ?></h3>

		<div class="jluxe-recommended-card-meta mt-2 flex flex-wrap items-center justify-between gap-1">
			<?php if ( $average_rating > 0 ) : ?><div class="flex items-center gap-1" aria-label="<?php echo esc_attr( sprintf( 'امتیاز %s از ۵', number_format_i18n( $average_rating, 1 ) ) ); ?>">
				<svg class="size-[15px] shrink-0 text-boom-star" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m7.625 6.4l2.8-3.625q.3-.4.713-.587T12 2t.863.188t.712.587l2.8 3.625l4.25 1.425q.65.2 1.025.738t.375 1.187q0 .3-.088.6t-.287.575l-2.75 3.9l.1 4.1q.025.875-.575 1.475t-1.4.6q-.05 0-.55-.075L12 19.675l-4.475 1.25q-.125.05-.275.063T6.975 21q-.8 0-1.4-.6T5 18.925l.1-4.125l-2.725-3.875q-.2-.275-.288-.575T2 9.75q0-.625.363-1.162t1.012-.763z"/></svg>
				<span class="text-[13px] font-medium text-text-secondary"><?php echo esc_html( jluxe_fa_digits( number_format_i18n( $average_rating, 1 ) ) ); ?></span>
			</div><?php else : ?><span aria-hidden="true"></span><?php endif; ?>
			<div class="jluxe-recommended-card-price-row flex flex-col items-end gap-0.5 text-foreground">
				<?php if ( (float) $price > 0 ) : ?>
					<?php if ( $has_discount && $discount_pct > 0 && $regular_price > (float) $price ) : ?><del class="jluxe-recommended-card-old-price"><?php echo esc_html( jluxe_fa_digits( number_format( $regular_price, 0 ) ) ); ?></del><?php endif; ?>
					<span class="jluxe-recommended-card-current inline-flex items-center gap-1">
						<span class="jluxe-recommended-card-price text-[14px] font-bold sm:text-[15px]"><?php echo esc_html( jluxe_fa_digits( number_format( (float) $price, 0 ) ) ); ?></span>
						<?php echo jluxe_toman_display_icon_svg( 'jluxe-recommended-card-currency shrink-0 text-text-muted', '18px', '15px' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					</span>
				<?php else : ?>
					<span class="text-[11px] font-medium text-text-muted">تماس بگیرید</span>
				<?php endif; ?>
			</div>
		</div>
	</a>
	<?php
}

/**
 * Resolve product query arrays shared by homepage sections (newest/bestseller/sale/featured/rating).
 */
function jluxe_homepage_query_products( array $opts ): array {
	$query       = in_array( $opts['query'] ?? '', array( 'newest', 'bestseller', 'sale', 'featured', 'rating' ), true ) ? $opts['query'] : 'newest';
	$count       = max( 2, min( 16, absint( $opts['count'] ?? 8 ) ) );
	$fetch_limit = min( 48, max( $count, $count * 3 ) );
	$cat_slug    = '';
	$cat_id      = absint( $opts['category_id'] ?? 0 );
	if ( $cat_id ) {
		$term = get_term( $cat_id, 'product_cat' );
		if ( ! $term || is_wp_error( $term ) ) {
			return array();
		}
		$cat_slug = (string) $term->slug;
	}

	if ( 'bestseller' === $query ) {
		$lookup_products = jluxe_get_homepage_bestsellers_from_lookup( $fetch_limit, $cat_slug );
		if ( is_array( $lookup_products ) ) {
			if ( function_exists( 'jluxe_prime_variable_products_stock_map' ) ) { jluxe_prime_variable_products_stock_map( $lookup_products ); }
			return array_slice(
				array_values( array_filter( $lookup_products, 'jluxe_homepage_product_is_in_stock' ) ),
				0,
				$count
			);
		}
	}

	$args = array(
		'status'       => 'publish',
		'limit'        => $fetch_limit,
		'orderby'      => 'date',
		'order'        => 'DESC',
		'stock_status' => 'instock',
	);
	if ( '' !== $cat_slug ) {
		$args['category'] = array( $cat_slug );
	}
	if ( 'sale' === $query ) {
		$sale_ids = wc_get_product_ids_on_sale();
		if ( empty( $sale_ids ) ) {
			return array();
		}
		$args['include'] = array_map( 'absint', (array) $sale_ids );
	} elseif ( 'bestseller' === $query ) {
		$args['meta_key'] = 'total_sales'; // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
		$args['orderby']  = 'meta_value_num';
	} elseif ( 'rating' === $query ) {
		$args['meta_key'] = '_wc_average_rating'; // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
		$args['orderby']  = 'meta_value_num';
	} elseif ( 'featured' === $query ) {
		$args['featured']     = true;
		$args['stock_status'] = 'instock';
		$args['visibility']   = 'visible';
		$args['orderby']      = 'menu_order';
		$args['order']        = 'ASC';
	}

	$products = jluxe_get_products_in_query_order( $args );
	if ( function_exists( 'jluxe_prime_variable_products_stock_map' ) ) { jluxe_prime_variable_products_stock_map( (array) $products ); }
	$products = array_values( array_filter( (array) $products, 'jluxe_homepage_product_is_in_stock' ) );
	return array_slice( $products, 0, $count );
}

/**
 * ویترین تب‌دار دسته‌بندی‌ها — مشتری بدون خروج از صفحهٔ اصلی بین ۲ تا ۶ دسته/مجموعه جابه‌جا می‌شود.
 */
function jluxe_render_homepage_tabbed_products( array $section ): void {
	static $printed = false;
	if ( ! class_exists( 'WooCommerce' ) ) {
		return;
	}

	$raw_tabs          = array_slice( (array) ( $section['tabs'] ?? array() ), 0, 6 );
	$count             = max( 4, min( 16, absint( $section['count'] ?? 8 ) ) );
	$hide_out_of_stock = true;
	$layout            = 'grid' === ( $section['layout'] ?? 'carousel' ) ? 'grid' : 'carousel';
	$cols_d            = max( 2, min( 6, absint( $section['columns_desktop'] ?? 4 ) ) );
	$cols_t            = max( 2, min( 4, absint( $section['columns_tablet'] ?? 3 ) ) );
	$cols_m            = max( 1, min( 3, absint( $section['columns_mobile'] ?? 2 ) ) );

	$tabs = array();
	foreach ( $raw_tabs as $tab ) {
		if ( ! is_array( $tab ) ) {
			continue;
		}
		$cat_id    = absint( $tab['category'] ?? 0 );
		$query     = (string) ( $tab['query'] ?? 'newest' );
		$label     = trim( (string) ( $tab['label'] ?? '' ) );
		$link      = trim( (string) ( $tab['view_all_link'] ?? '' ) );
		$cat_term  = $cat_id ? get_term( $cat_id, 'product_cat' ) : null;
		if ( $cat_id && ( ! $cat_term || is_wp_error( $cat_term ) ) ) {
			continue;
		}
		if ( '' === $label ) {
			if ( $cat_term ) {
				$label = (string) $cat_term->name;
			} elseif ( 'sale' === $query ) {
				$label = 'فروش ویژه';
			} elseif ( 'bestseller' === $query ) {
				$label = 'پرفروش‌ها';
			} else {
				$label = 'منتخب فروشگاه';
			}
		}
		if ( '' === $link ) {
			if ( $cat_term ) {
				$term_link = get_term_link( $cat_term );
				$link      = ! is_wp_error( $term_link ) ? (string) $term_link : wc_get_page_permalink( 'shop' );
			} elseif ( 'sale' === $query ) {
				$link = add_query_arg( 'on_sale', '1', wc_get_page_permalink( 'shop' ) );
			} else {
				$link = wc_get_page_permalink( 'shop' );
			}
		}
		$products = jluxe_homepage_query_products(
			array(
				'category_id'       => $cat_id,
				'query'             => $query,
				'count'             => $count,
				'hide_out_of_stock' => $hide_out_of_stock,
			)
		);
		if ( empty( $products ) ) {
			continue;
		}
		$tabs[] = array(
			'label'    => $label,
			'link'     => $link,
			'products' => $products,
		);
	}
	if ( empty( $tabs ) ) {
		return;
	}

	$sec_id   = 'jluxe-tp-' . ( sanitize_key( (string) ( $section['id'] ?? '' ) ) ?: wp_unique_id() );
	$title    = trim( (string) ( $section['title'] ?? 'ویترین دسته‌بندی‌ها' ) );
	$subtitle = trim( (string) ( $section['subtitle'] ?? '' ) );
	?>
	<section id="<?php echo esc_attr( $sec_id ); ?>" class="jluxe-home-section jluxe-tabbed-products mx-auto max-w-[1320px] px-3 md:px-4 py-6" data-jluxe-tabbed-products dir="rtl">
		<div class="jluxe-tp-head">
			<div class="jluxe-tp-title-wrap">
				<?php if ( '' !== $title ) : ?><h2 class="text-h2 text-foreground"><?php echo esc_html( $title ); ?></h2><?php endif; ?>
				<?php if ( '' !== $subtitle ) : ?><p class="jluxe-tp-subtitle"><?php echo esc_html( $subtitle ); ?></p><?php endif; ?>
			</div>
			<div class="jluxe-tp-controls">
				<div class="jluxe-tp-tabs" role="tablist" aria-label="<?php echo esc_attr( $title ?: 'انتخاب دسته‌بندی' ); ?>">
					<?php foreach ( $tabs as $ti => $tab ) : ?>
						<button
							type="button"
							role="tab"
							class="jluxe-tp-tab<?php echo 0 === $ti ? ' is-active' : ''; ?>"
							id="<?php echo esc_attr( $sec_id . '-tab-' . $ti ); ?>"
							aria-selected="<?php echo 0 === $ti ? 'true' : 'false'; ?>"
							aria-controls="<?php echo esc_attr( $sec_id . '-panel-' . $ti ); ?>"
							tabindex="<?php echo 0 === $ti ? '0' : '-1'; ?>"
							data-jluxe-tp-tab="<?php echo esc_attr( (string) $ti ); ?>"
							data-view-all-url="<?php echo esc_url( $tab['link'] ); ?>"
							data-view-all-label="<?php echo esc_attr( sprintf( 'مشاهده همهٔ %s', $tab['label'] ) ); ?>"
						><?php echo esc_html( $tab['label'] ); ?></button>
					<?php endforeach; ?>
				</div>
				<a class="jluxe-home-section-view-all jluxe-tp-view-all shrink-0 rounded-lg border border-border px-3 py-1.5 text-caption font-medium text-foreground" data-jluxe-tp-view-all href="<?php echo esc_url( $tabs[0]['link'] ); ?>" aria-label="<?php echo esc_attr( sprintf( 'مشاهده همهٔ %s', $tabs[0]['label'] ) ); ?>">مشاهده همه <span aria-hidden="true">←</span></a>
			</div>
		</div>

		<?php if ( 'grid' === $layout ) : ?>
			<style>
				@media(min-width:640px){#<?php echo esc_attr( $sec_id ); ?> .jluxe-tp-grid{grid-template-columns:repeat(<?php echo esc_attr( (string) $cols_t ); ?>,1fr)!important}}
				@media(min-width:1024px){#<?php echo esc_attr( $sec_id ); ?> .jluxe-tp-grid{grid-template-columns:repeat(<?php echo esc_attr( (string) $cols_d ); ?>,1fr)!important}}
			</style>
		<?php endif; ?>

		<?php foreach ( $tabs as $ti => $tab ) : ?>
			<div
				class="jluxe-tp-panel<?php echo 0 === $ti ? ' is-active' : ''; ?>"
				role="tabpanel"
				id="<?php echo esc_attr( $sec_id . '-panel-' . $ti ); ?>"
				aria-labelledby="<?php echo esc_attr( $sec_id . '-tab-' . $ti ); ?>"
				data-jluxe-tp-panel="<?php echo esc_attr( (string) $ti ); ?>"
				<?php echo 0 === $ti ? '' : 'hidden'; ?>
			>
				<?php if ( 'carousel' === $layout ) : ?>
					<div class="relative">
						<ul data-jluxe-scroller class="jluxe-scroll-x jluxe-hide-scrollbar m-0 flex list-none gap-4 overflow-x-auto p-0 scroll-smooth pb-2" aria-label="<?php echo esc_attr( $tab['label'] ); ?>">
							<?php
							jluxe_with_product_card_image_sizes(
								'(max-width: 639px) 144px, (max-width: 1023px) 246px, 300px',
								static function () use ( $tab ): void {
									foreach ( $tab['products'] as $product ) {
										$GLOBALS['product'] = $product; // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
										wc_get_template_part( 'content', 'product' );
									}
									wp_reset_postdata();
								},
								'w-[160px] shrink-0 sm:w-[190px] md:w-[clamp(220px,24vw,246px)] lg:w-[clamp(246px,24vw,300px)]'
							);
							?>
						</ul>
						<?php jluxe_scroll_arrows(); ?>
					</div>
				<?php else : ?>
					<ul class="jluxe-tp-grid m-0 grid list-none gap-4 p-0" style="grid-template-columns:repeat(<?php echo esc_attr( (string) $cols_m ); ?>,1fr)" aria-label="<?php echo esc_attr( $tab['label'] ); ?>">
						<?php
						jluxe_with_product_card_image_sizes(
							jluxe_product_card_grid_image_sizes( $cols_m, $cols_t, $cols_d, false, 640 ),
							static function () use ( $tab ): void {
								foreach ( $tab['products'] as $product ) {
									$GLOBALS['product'] = $product; // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
									wc_get_template_part( 'content', 'product' );
								}
								wp_reset_postdata();
							}
						);
						?>
					</ul>
				<?php endif; ?>
			</div>
		<?php endforeach; ?>
	</section>
	<?php if ( ! $printed ) : $printed = true; ?>
	<style>
	.jluxe-tp-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:12px;margin-bottom:16px}
	.jluxe-tp-title-wrap{min-width:0}
	.jluxe-tp-subtitle{margin:4px 0 0;color:hsl(var(--text-muted));font-size:13px;line-height:1.7}
	.jluxe-tp-controls{display:flex;align-items:center;gap:10px;max-width:100%;min-width:0;flex:1 1 auto;justify-content:flex-end}
	.jluxe-tp-tabs{display:flex;align-items:center;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 0;max-width:100%}
	.jluxe-tp-tabs::-webkit-scrollbar{display:none}
	.jluxe-tp-tab{appearance:none;border:1px solid hsl(var(--border));background:hsl(var(--surface));color:hsl(var(--text-secondary));border-radius:999px;padding:8px 16px;min-height:38px;font:inherit;font-size:12.5px;font-weight:600;white-space:nowrap;cursor:pointer;transition:background-color .18s ease,color .18s ease,border-color .18s ease,box-shadow .18s ease}
	.jluxe-tp-tab:hover{border-color:hsl(var(--foreground) / .45);color:hsl(var(--foreground))}
	body:not(.jluxe-design-neumorphism) .jluxe-tp-tab:not(.is-active){border:0;background:hsl(var(--muted)/.72)}
	body:not(.jluxe-design-neumorphism) .jluxe-tp-tab:not(.is-active):hover{border:0;background:hsl(var(--muted))}
	.jluxe-tp-tab.is-active{background:hsl(var(--foreground));border-color:hsl(var(--foreground));color:hsl(var(--surface));box-shadow:none}
	.jluxe-tp-panel[hidden]{display:none!important}
	.jluxe-tp-panel.is-active{animation:jluxe-tp-fade .22s ease both}
	@keyframes jluxe-tp-fade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
	@media(max-width:767px){.jluxe-tp-controls{justify-content:space-between;width:100%}.jluxe-tp-tab{padding:7px 13px;font-size:12px}}
	@media(prefers-reduced-motion:reduce){.jluxe-tp-panel.is-active{animation:none!important}.jluxe-tp-tab{transition:none!important}}
	</style>
	<?php endif;
}

/**
 * پیشنهاد لحظه‌ای تایمردار — ایجاد فوریت واقعی با شمارنده زنده و اتصال به محصولات دارای تخفیف.
 */
function jluxe_render_homepage_countdown_deal( array $section ): void {
	static $printed = false;
	if ( ! class_exists( 'WooCommerce' ) ) {
		return;
	}

	$end_raw = trim( (string) ( $section['end_at'] ?? '' ) );
	if ( function_exists( 'wp_timezone' ) ) {
		$timezone = wp_timezone();
	} else {
		$tz_str   = function_exists( 'get_option' ) ? (string) get_option( 'timezone_string', '' ) : '';
		$timezone = null;
		if ( '' !== $tz_str ) {
			try {
				$timezone = new DateTimeZone( $tz_str );
			} catch ( Exception $e ) {
				$timezone = null;
			}
		}
		if ( ! $timezone ) {
			$offset_min = function_exists( 'get_option' ) ? (int) round( (float) get_option( 'gmt_offset', 0 ) * 60 ) : 0;
			$sign       = $offset_min < 0 ? '-' : '+';
			$abs_min    = abs( $offset_min );
			$timezone   = new DateTimeZone( sprintf( '%s%02d:%02d', $sign, (int) floor( $abs_min / 60 ), $abs_min % 60 ) );
		}
	}
	$end_ts   = 0;
	if ( '' !== $end_raw ) {
		try {
			$dt     = new DateTimeImmutable( str_replace( 'T', ' ', $end_raw ), $timezone );
			$end_ts = $dt->getTimestamp();
		} catch ( Exception $e ) {
			$end_ts = 0;
		}
	}
	$now             = time();
	$is_expired      = $end_ts > 0 && $end_ts <= $now;
	$expire_behavior = 'message' === ( $section['expire_behavior'] ?? 'hide' ) ? 'message' : 'hide';
	if ( $is_expired && 'hide' === $expire_behavior ) {
		return;
	}

	$source = 'product' === ( $section['source'] ?? 'sale_strip' ) ? 'product' : 'sale_strip';
	$products = array();
	if ( 'product' === $source && ! empty( $section['product_id'] ) ) {
		$spotlight = wc_get_product( absint( $section['product_id'] ) );
		if ( jluxe_homepage_product_is_in_stock( $spotlight ) ) {
			$products = array( $spotlight );
		}
	} else {
		$products = jluxe_homepage_query_products(
			array(
				'query'             => 'sale',
				'category_id'       => absint( $section['category'] ?? 0 ),
				'count'             => max( 2, min( 6, absint( $section['count'] ?? 4 ) ) ),
				'hide_out_of_stock' => true,
			)
		);
		if ( empty( $products ) ) {
			$products = jluxe_homepage_query_products(
				array(
					'query'             => 'featured',
					'category_id'       => absint( $section['category'] ?? 0 ),
					'count'             => max( 2, min( 6, absint( $section['count'] ?? 4 ) ) ),
					'hide_out_of_stock' => true,
				)
			);
		}
	}

	$title          = trim( (string) ( $section['title'] ?? 'پیشنهاد ویژه لحظه‌ای' ) );
	$eyebrow        = trim( (string) ( $section['eyebrow'] ?? 'زمان محدود' ) );
	$description    = trim( (string) ( $section['description'] ?? '' ) );
	$button_label   = trim( (string) ( $section['button_label'] ?? 'مشاهده پیشنهادها' ) );
	$button_link    = trim( (string) ( $section['button_link'] ?? '' ) );
	$expire_message = trim( (string) ( $section['expire_message'] ?? 'مهلت این پیشنهاد به پایان رسیده است.' ) );
	$tone           = in_array( $section['tone'] ?? 'brand', array( 'brand', 'dark', 'soft' ), true ) ? $section['tone'] : 'brand';
	if ( '' === $button_link ) {
		$button_link = add_query_arg( 'on_sale', '1', wc_get_page_permalink( 'shop' ) );
	}
	if ( empty( $products ) && ! $end_ts && '' === $description ) {
		return;
	}
	?>
	<section class="jluxe-home-section jluxe-countdown jluxe-countdown--<?php echo esc_attr( $tone ); ?>" dir="rtl" data-jluxe-countdown data-end-ts="<?php echo esc_attr( (string) $end_ts ); ?>" data-expire-behavior="<?php echo esc_attr( $expire_behavior ); ?>" aria-label="<?php echo esc_attr( $title ?: 'پیشنهاد لحظه‌ای' ); ?>">
		<div class="jluxe-cd-wrap">
			<div class="jluxe-cd-info">
				<?php if ( '' !== $eyebrow ) : ?><span class="jluxe-cd-eyebrow"><?php echo esc_html( $eyebrow ); ?></span><?php endif; ?>
				<?php if ( '' !== $title ) : ?><h2 class="jluxe-cd-title"><?php echo esc_html( $title ); ?></h2><?php endif; ?>
				<?php if ( '' !== $description ) : ?><p class="jluxe-cd-desc"><?php echo esc_html( $description ); ?></p><?php endif; ?>

				<?php if ( $end_ts > 0 ) : ?>
					<div class="jluxe-cd-timer" data-jluxe-cd-timer <?php echo $is_expired ? 'hidden' : ''; ?> aria-label="زمان باقی‌مانده">
						<div class="jluxe-cd-unit"><strong data-cd-seconds>۰۰</strong><span>ثانیه</span></div>
						<span class="jluxe-cd-sep" aria-hidden="true">:</span>
						<div class="jluxe-cd-unit"><strong data-cd-minutes>۰۰</strong><span>دقیقه</span></div>
						<span class="jluxe-cd-sep" aria-hidden="true">:</span>
						<div class="jluxe-cd-unit"><strong data-cd-hours>۰۰</strong><span>ساعت</span></div>
						<span class="jluxe-cd-sep" aria-hidden="true">:</span>
						<div class="jluxe-cd-unit"><strong data-cd-days>۰</strong><span>روز</span></div>
					</div>
					<p class="jluxe-cd-expired" data-jluxe-cd-expired <?php echo $is_expired ? '' : 'hidden'; ?>><?php echo esc_html( $expire_message ); ?></p>
				<?php endif; ?>

				<?php if ( '' !== $button_label && '' !== $button_link ) : ?>
					<a class="jluxe-cd-cta" href="<?php echo esc_url( $button_link ); ?>"><?php echo esc_html( $button_label ); ?> <span aria-hidden="true">←</span></a>
				<?php endif; ?>
			</div>

			<?php if ( ! empty( $products ) ) : ?>
				<div class="jluxe-cd-products jluxe-cd-products--<?php echo 'product' === $source ? 'single' : 'strip'; ?>">
					<?php foreach ( $products as $product ) :
						$price_html = $product->get_price_html();
						$pct        = $product->is_on_sale() ? (int) round( jluxe_product_discount_percent( $product ) ) : 0;
						?>
						<a class="jluxe-cd-card" data-jluxe-product-link href="<?php echo esc_url( $product->get_permalink() ); ?>">
							<?php if ( $pct > 0 ) : ?><span class="jluxe-cd-badge"><?php echo esc_html( jluxe_fa_digits( (string) $pct ) ); ?>٪ تخفیف</span><?php endif; ?>
							<div class="jluxe-cd-card-img"><?php echo wp_kses_post( $product->get_image( 'woocommerce_thumbnail', array( 'loading' => 'lazy', 'decoding' => 'async' ) ) ); ?></div>
							<div class="jluxe-cd-card-body">
								<h3><?php echo esc_html( $product->get_name() ); ?></h3>
								<?php if ( $price_html ) : ?><div class="jluxe-cd-card-price"><?php echo wp_kses_post( $price_html ); ?></div><?php endif; ?>
							</div>
						</a>
					<?php endforeach; ?>
				</div>
			<?php endif; ?>
		</div>
	</section>
	<?php if ( ! $printed ) : $printed = true; ?>
	<style>
	.jluxe-countdown{width:min(calc(100% - 32px),1288px);margin:24px auto;padding:0;border-radius:20px;overflow:hidden}
	.jluxe-countdown--brand .jluxe-cd-wrap{background:linear-gradient(135deg,hsl(var(--primary)) 0%,hsl(var(--primary-active)) 100%);color:hsl(var(--primary-foreground))}
	.jluxe-countdown--dark .jluxe-cd-wrap{background:linear-gradient(135deg,#18181b 0%,#27272a 100%);color:#fafafa}
	.jluxe-countdown--soft .jluxe-cd-wrap{background:hsl(var(--surface));border:1px solid hsl(var(--border));color:hsl(var(--foreground));box-shadow:0 6px 24px -10px rgba(15,23,42,.08)}
	body:not(.jluxe-design-neumorphism) .jluxe-countdown--soft .jluxe-cd-wrap{background:hsl(var(--muted)/.55);border:0;box-shadow:none}
	.jluxe-cd-wrap{display:grid;grid-template-columns:minmax(260px,360px) minmax(0,1fr);gap:24px;padding:clamp(20px,3vw,32px);align-items:center}
	.jluxe-cd-eyebrow{display:inline-flex;align-items:center;padding:4px 12px;border-radius:999px;background:rgba(255,255,255,.16);font-size:11.5px;font-weight:700;margin-bottom:10px}
	.jluxe-countdown--soft .jluxe-cd-eyebrow{background:hsl(var(--primary) / .1);color:hsl(var(--primary))}
	.jluxe-cd-title{margin:0;font-size:clamp(19px,2.2vw,26px);font-weight:800;line-height:1.45;color:inherit!important}
	.jluxe-cd-desc{margin:8px 0 0;font-size:13.5px;line-height:1.8;opacity:.88}
	.jluxe-cd-timer{display:flex;align-items:center;gap:6px;margin-top:16px;direction:ltr;justify-content:flex-end;flex-wrap:wrap}
	.jluxe-cd-unit{min-width:56px;padding:8px 6px;border-radius:12px;background:rgba(255,255,255,.94);color:#111827;text-align:center;box-shadow:0 4px 12px rgba(0,0,0,.08)}
	.jluxe-countdown--soft .jluxe-cd-unit{background:hsl(var(--muted) / .7);border:1px solid hsl(var(--border))}
	body:not(.jluxe-design-neumorphism) .jluxe-countdown--soft .jluxe-cd-unit{background:#fff;border:0;box-shadow:none}
	body:not(.jluxe-design-neumorphism) .jluxe-cd-card{border:0;box-shadow:none}
	.jluxe-cd-unit strong{display:block;font-size:18px;font-weight:800;line-height:1.2}
	.jluxe-cd-unit span{display:block;font-size:10.5px;color:#52525b;margin-top:2px}
	.jluxe-cd-sep{font-size:18px;font-weight:800;opacity:.75}
	.jluxe-cd-expired{margin:14px 0 0;padding:8px 12px;border-radius:10px;background:rgba(0,0,0,.2);font-size:13px;font-weight:600}
	.jluxe-cd-cta{display:inline-flex;align-items:center;gap:8px;margin-top:18px;padding:10px 20px;border-radius:999px;background:#fff;color:hsl(var(--primary));font-size:13px;font-weight:700;text-decoration:none;transition:transform .16s ease}
	.jluxe-countdown--dark .jluxe-cd-cta{color:#18181b}
	.jluxe-countdown--soft .jluxe-cd-cta{background:hsl(var(--primary));color:hsl(var(--primary-foreground))}
	.jluxe-cd-cta:hover{transform:translateY(-2px)}
	.jluxe-cd-products{display:grid;gap:12px}
	.jluxe-cd-products--strip{grid-template-columns:repeat(auto-fit,minmax(165px,1fr))}
	.jluxe-cd-products--single{max-width:340px;margin-inline-start:auto}
	.jluxe-cd-card{position:relative;display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:14px;background:#fff;color:#111827;text-decoration:none;border:1px solid rgba(15,23,42,.08);transition:transform .18s ease,box-shadow .18s ease}
	.jluxe-cd-card:hover{transform:translateY(-2px);box-shadow:0 10px 24px -10px rgba(0,0,0,.22)}
	.jluxe-cd-badge{position:absolute;top:8px;inset-inline-start:8px;z-index:1;padding:3px 8px;border-radius:999px;background:#292929;color:#fff;font-size:10.5px;font-weight:700}
	.jluxe-cd-card-img{aspect-ratio:1/1;display:grid;place-items:center;overflow:hidden;border-radius:10px;background:#fff}
	.jluxe-cd-card-img img{width:100%;height:100%;object-fit:cover;object-position:center;display:block}
	.jluxe-cd-card-body h3{margin:0;font-size:12.5px;font-weight:600;line-height:1.6;color:#1f2937;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:40px}
	.jluxe-cd-card-price{margin-top:4px;font-size:13px;font-weight:800;color:#111827}
	.jluxe-cd-card-price del{font-size:11px;font-weight:400;color:#71717a;margin-inline-end:6px}
	.jluxe-cd-card-price ins{text-decoration:none}
	@media(max-width:900px){.jluxe-cd-wrap{grid-template-columns:1fr}.jluxe-cd-timer{justify-content:flex-start}.jluxe-cd-products--strip{grid-template-columns:repeat(2,minmax(0,1fr))}}
	@media(max-width:639px){.jluxe-countdown{width:calc(100% - 24px);border-radius:16px}.jluxe-cd-unit{min-width:48px}}
	@media(prefers-reduced-motion:reduce){.jluxe-cd-cta,.jluxe-cd-card{transition:none!important}}
	</style>
	<?php endif;
}

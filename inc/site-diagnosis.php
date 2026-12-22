<?php
/**
 * تشخیص و ترمیمِ «آدرس‌ها و فروشگاه» — پاسخِ مستقیم به گزارشِ کاربر:
 * /shop/ خالی است و آدرس‌های ورود/حساب/بلاگ خراب‌اند. این صفحه فقط
 * «وضعیتِ واقعی» را از دادهٔ خودِ وردپرس/ووکامرس می‌خواند و گزارش می‌دهد؛
 * ترمیم هم فقط با کلیکِ ادمین (admin-post + nonce) انجام می‌شود — طبق
 * اصلِ همیشگیِ پوسته، هیچ برگه‌ای در درخواستِ فرانت‌اند ساخته نمی‌شود.
 *
 * مرزِ صادقانه: اگر /shop/ باز می‌شود ولی محصولی نیست، این صفحه علتش را
 * (تعدادِ محصولِ منتشرشده = صفر یا نبودِ برگهٔ فروشگاه) نشان می‌دهد؛
 * محصول جایگزینی نمی‌شود و هیچ دادهٔ جعلی‌ای ساخته نمی‌شود.
 */

defined( 'ABSPATH' ) || exit;

/** وضعیتِ یک برگه از روی شناسهٔ ذخیره‌شده (option یا تنظیمِ ووکامرس). */
function jluxe_diagnosis_page_status( int $page_id ): string {
	if ( $page_id <= 0 ) {
		return 'unset';
	}
	$post = get_post( $page_id );
	if ( ! $post instanceof WP_Post || 'page' !== $post->post_type ) {
		return 'missing';
	}
	if ( 'publish' === $post->post_status ) {
		return 'ok';
	}
	if ( 'trash' === $post->post_status ) {
		return 'trash';
	}
	return 'draft';
}

function jluxe_diagnosis_status_label( string $status ): array {
	$labels = array(
		'ok'      => array( 'برگه منتشر است', 'success' ),
		'draft'   => array( 'پیش‌نویس — منتشر نشده', 'warning' ),
		'trash'   => array( 'در زباله‌دان است', 'error' ),
		'missing' => array( 'شناسه تنظیم شده ولی برگه پیدا نمی‌شود', 'error' ),
		'unset'   => array( 'تنظیم نشده است', 'error' ),
		'no_woo'  => array( 'ووکامرس فعال نیست', 'error' ),
	);
	return $labels[ $status ] ?? array( $status, 'error' );
}

/**
 * گزارشِ کامل: برگه‌های پشتیبانِ آدرس‌ها (فروشگاه/سبد/تسویه/حساب/بلاگ)
 * + شمارشِ محصولِ منتشرشده و ناموجود — همان چیزی که برای پاسخ به
 * «چرا /shop/ خالی است» لازم است.
 */
function jluxe_diagnosis_report(): array {
	$has_woo = function_exists( 'wc_get_page_id' );
	$pages   = array();
	$map     = array(
		'shop'     => array( 'فروشگاه', 'shop' ),
		'cart'     => array( 'سبد خرید', 'cart' ),
		'checkout' => array( 'تسویه حساب', 'checkout' ),
		'myaccount' => array( 'حساب کاربری / ورود', 'login' ),
	);
	foreach ( $map as $key => [ $label, $route ] ) {
		$page_id = $has_woo ? (int) wc_get_page_id( $key ) : 0;
		$pages[] = array(
			'key'     => $key,
			'label'   => $label,
			'page_id' => $page_id,
			'status'  => $has_woo ? jluxe_diagnosis_page_status( $page_id ) : 'no_woo',
			'url'     => jluxe_route_url( $route ),
		);
	}
	$blog_id = (int) get_option( 'page_for_posts' );
	$blog_status = 'posts' === get_option( 'show_on_front' ) ? 'ok' : jluxe_diagnosis_page_status( $blog_id );
	$pages[]     = array(
		'key'     => 'blog',
		'label'   => 'بلاگ (نوشته‌ها)',
		'page_id' => $blog_id,
		'status'  => $blog_status,
		'url'     => $blog_id > 0 ? get_permalink( $blog_id ) : home_url( '/' ),
	);

	$counts = function_exists( 'wp_count_posts' ) ? wp_count_posts( 'product' ) : null;
	$products = array(
		'publish' => (int) ( $counts->publish ?? 0 ),
		'draft'   => (int) ( $counts->draft ?? 0 ),
	);

	$shop_bad = $has_woo && in_array( jluxe_diagnosis_page_status( (int) wc_get_page_id( 'shop' ) ), array( 'unset', 'missing', 'trash' ), true );
	return array(
		'pages'    => $pages,
		'products' => $products,
		'has_woo'  => $has_woo,
		'shop_bad' => $shop_bad,
	);
}

/**
 * ترمیمِ برگه‌های پشتیبانِ آدرس‌ها — فقطِ ناقص‌ها:
 *  - پیش‌نویس → منتشر می‌شود (برگه‌های سبد/تسویه/حساب محتوای_shortcode دارند
 *    و باید عمومی باشند؛ این خودِ قراردادِ ووکامرس است).
 *  - تنظیم‌نشده/گم‌شده → اول برگهٔ موجودِ هم‌اسلاگ وصل می‌شود، وگرنه
 *    برگهٔ تازه با محتوای استانداردِ ووکامرس ساخته و تنظیم می‌شود.
 * برگه‌های سالم دست‌نخورده می‌مانند. خروجی: فهرستِ کارهای انجام‌شده/خطاها.
 */
function jluxe_diagnosis_repair_pages(): array {
	$fixed  = array();
	$errors = array();
	if ( ! current_user_can( 'manage_options' ) ) {
		return array( 'fixed' => $fixed, 'errors' => array( 'دسترسی غیرمجاز.' ) );
	}
	if ( function_exists( 'wc_get_page_id' ) ) {
		$map = array(
			'woocommerce_shop_page_id'      => array( 'shop', 'فروشگاه', '' ),
			'woocommerce_cart_page_id'      => array( 'cart', 'سبد خرید', '[woocommerce_cart]' ),
			'woocommerce_checkout_page_id'  => array( 'checkout', 'تسویه حساب', '[woocommerce_checkout]' ),
			'woocommerce_myaccount_page_id' => array( 'my-account', 'حساب کاربری', '[woocommerce_my_account]' ),
		);
		foreach ( $map as $option => [ $slug, $title, $content ] ) {
			$status = jluxe_diagnosis_page_status( (int) get_option( $option ) );
			if ( 'ok' === $status ) {
				continue;
			}
			if ( 'draft' === $status ) {
				$page_id = (int) get_option( $option );
				$result  = wp_update_post( array( 'ID' => $page_id, 'post_status' => 'publish' ), true );
				if ( is_wp_error( $result ) ) {
					$errors[] = sprintf( 'انتشارِ «%s» انجام نشد.', $title );
				} else {
					$fixed[] = sprintf( 'برگهٔ «%s» منتشر شد.', $title );
				}
				continue;
			}
			$existing = get_page_by_path( $slug, OBJECT, 'page' );
			if ( $existing instanceof WP_Post ) {
				update_option( $option, (int) $existing->ID );
				$fixed[] = sprintf( 'برگهٔ موجودِ «%s» به تنظیماتِ ووکامرس وصل شد.', $title );
				continue;
			}
			$created = wp_insert_post( array(
				'post_type'   => 'page',
				'post_status' => 'publish',
				'post_title'  => $title,
				'post_name'   => $slug,
				'post_content' => $content,
			), true );
			if ( is_wp_error( $created ) ) {
				$errors[] = sprintf( 'ساختِ «%s» انجام نشد.', $title );
				continue;
			}
			update_option( $option, (int) $created );
			$fixed[] = sprintf( 'برگهٔ «%s» ساخته و تنظیم شد.', $title );
		}
	}
	// بلاگ: فقط وقتی صفحهٔ اولِ جدا (page_on_front) فعال است و برگهٔ نوشته‌ها ناقص است.
	if ( 'page' === get_option( 'show_on_front' ) ) {
		$blog_status = jluxe_diagnosis_page_status( (int) get_option( 'page_for_posts' ) );
		if ( in_array( $blog_status, array( 'unset', 'missing', 'trash' ), true ) ) {
			$existing = get_page_by_path( 'blog', OBJECT, 'page' );
			if ( $existing instanceof WP_Post ) {
				update_option( 'page_for_posts', (int) $existing->ID );
				$fixed[] = 'برگهٔ موجودِ «بلاگ» به «نوشته‌های اخیر» وصل شد.';
			} else {
				$created = wp_insert_post( array(
					'post_type'   => 'page',
					'post_status' => 'publish',
					'post_title'  => 'بلاگ',
					'post_name'   => 'blog',
					'post_content' => '',
				), true );
				if ( is_wp_error( $created ) ) {
					$errors[] = 'ساختِ برگهٔ «بلاگ» انجام نشد.';
				} else {
					update_option( 'page_for_posts', (int) $created );
					$fixed[] = 'برگهٔ «بلاگ» ساخته و به «نوشته‌های اخیر» وصل شد.';
				}
			}
		}
	}
	return array( 'fixed' => $fixed, 'errors' => $errors );
}

function jluxe_repair_site_urls_action(): void {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( 'دسترسی غیرمجاز.' );
	}
	check_admin_referer( 'jluxe_repair_site_urls' );
	$result = jluxe_diagnosis_repair_pages();
	wp_safe_redirect( add_query_arg(
		array(
			'page'                => 'jluxe-site-diagnosis',
			'jluxe_repair_result' => empty( $result['errors'] ) ? 'success' : 'partial',
			'jluxe_repair_count'  => count( $result['fixed'] ),
		),
		admin_url( 'admin.php' )
	) );
	exit;
}
add_action( 'admin_post_jluxe_repair_site_urls', 'jluxe_repair_site_urls_action' );

/** Collect bounded SQL counters and live SEO/GEO endpoint settings only on the admin diagnosis screen. */
function jluxe_diagnosis_seo_geo_report(): array {
	if ( ! is_admin() ) { return array( 'endpoints' => array( 'llms' => false, 'feed' => false, 'robots_crawl' => false, 'robots_ai' => false ), 'schema' => array( 'currency_irr' => false, 'subtype' => '', 'same_as_count' => 0, 'opening_hours' => false, 'default_shipping_rate' => '', 'default_delivery_window' => '' ), 'catalog' => array_fill_keys( array( 'published', 'without_sku', 'without_brand', 'without_mpn', 'without_gtin', 'without_short_description', 'without_faq', 'without_thumbnail', 'without_specs', 'category_with_description', 'category_with_faq', 'brand_with_description', 'brand_with_faq' ), 0 ) ); }
	$settings = function_exists( 'jluxe_get_theme_settings' ) ? jluxe_get_theme_settings() : array();
	$seo = (array) ( $settings['seo'] ?? array() );
	global $wpdb;
	$count_query = static function ( string $key, string $sql ) use ( $wpdb ): int {
		if ( ! isset( $wpdb ) || ! method_exists( $wpdb, 'get_var' ) || ! method_exists( $wpdb, 'prepare' ) ) { return 0; }
		$prepared = $wpdb->prepare( '/* jluxe_diag:' . $key . ' */ ' . $sql . ' AND %s = %s', $key, $key );
		return absint( $wpdb->get_var( $prepared ) );
	};
	$posts = $wpdb->posts ?? $wpdb->prefix . 'posts';
	$postmeta = $wpdb->postmeta ?? $wpdb->prefix . 'postmeta';
	$relationships = $wpdb->term_relationships ?? $wpdb->prefix . 'term_relationships';
	$term_taxonomy = $wpdb->term_taxonomy ?? $wpdb->prefix . 'term_taxonomy';
	$taxonomies = array_values( array_filter( array_unique( array_merge( array( 'product_cat' ), jluxe_seo_brand_taxonomies() ) ), 'taxonomy_exists' ) );
	$brand_taxonomies = array_values( array_filter( jluxe_seo_brand_taxonomies(), 'taxonomy_exists' ) );
	$taxonomy_sql = "'" . implode( "','", array_map( 'sanitize_key', $taxonomies ) ) . "'";
	$published = "p.post_type = 'product' AND p.post_status = 'publish'";
	$counts = array(
		'published' => $count_query( 'published', "SELECT COUNT(*) FROM {$posts} p WHERE {$published}" ),
		'without_sku' => $count_query( 'without_sku', "SELECT COUNT(DISTINCT p.ID) FROM {$posts} p LEFT JOIN {$postmeta} m ON m.post_id = p.ID AND m.meta_key = '_sku' WHERE {$published} AND (m.post_id IS NULL OR TRIM(m.meta_value) = '')" ),
		'without_brand' => $count_query( 'without_brand', "SELECT COUNT(DISTINCT p.ID) FROM {$posts} p WHERE {$published} AND NOT EXISTS (SELECT 1 FROM {$relationships} tr INNER JOIN {$term_taxonomy} tt ON tt.term_taxonomy_id = tr.term_taxonomy_id WHERE tr.object_id = p.ID AND tt.taxonomy IN ({$taxonomy_sql}) AND tt.taxonomy <> 'product_cat')" ),
		'without_mpn' => $count_query( 'without_mpn', "SELECT COUNT(DISTINCT p.ID) FROM {$posts} p LEFT JOIN {$postmeta} m ON m.post_id = p.ID AND m.meta_key = '_jluxe_product_mpn' WHERE {$published} AND (m.post_id IS NULL OR TRIM(m.meta_value) = '')" ),
		'without_gtin' => $count_query( 'without_gtin', "SELECT COUNT(DISTINCT p.ID) FROM {$posts} p LEFT JOIN {$postmeta} g ON g.post_id = p.ID AND g.meta_key = '_global_unique_id' LEFT JOIN {$postmeta} l ON l.post_id = p.ID AND l.meta_key = '_jluxe_product_gtin' WHERE {$published} AND (g.post_id IS NULL OR TRIM(g.meta_value) = '') AND (l.post_id IS NULL OR TRIM(l.meta_value) = '')" ),
		'without_short_description' => $count_query( 'without_short_description', "SELECT COUNT(*) FROM {$posts} p WHERE {$published} AND (p.post_excerpt IS NULL OR p.post_excerpt = '')" ),
		'without_faq' => $count_query( 'without_faq', "SELECT COUNT(DISTINCT p.ID) FROM {$posts} p LEFT JOIN {$postmeta} o ON o.post_id = p.ID AND o.meta_key = '_jluxe_product_faq_override' LEFT JOIN {$postmeta} oi ON oi.post_id = p.ID AND oi.meta_key = '_jluxe_product_faq_override_items' LEFT JOIN {$postmeta} f ON f.post_id = p.ID AND f.meta_key = '_jluxe_product_faq' LEFT JOIN {$postmeta} b ON b.post_id = p.ID AND b.meta_key = '_boom_product_faq' WHERE {$published} AND NOT ((o.meta_value = '1' AND oi.meta_value IS NOT NULL AND oi.meta_value <> '' AND oi.meta_value <> 'a:0:{}') OR ((o.meta_value IS NULL OR o.meta_value <> '1') AND ((f.meta_value IS NOT NULL AND f.meta_value <> '' AND f.meta_value <> 'a:0:{}') OR (b.meta_value IS NOT NULL AND b.meta_value <> '' AND b.meta_value <> 'a:0:{}'))))" ),
		'without_thumbnail' => $count_query( 'without_thumbnail', "SELECT COUNT(DISTINCT p.ID) FROM {$posts} p LEFT JOIN {$postmeta} t ON t.post_id = p.ID AND t.meta_key = '_thumbnail_id' WHERE {$published} AND (t.post_id IS NULL OR TRIM(t.meta_value) = '' OR t.meta_value = '0')" ),
		'without_specs' => $count_query( 'without_specs', "SELECT COUNT(*) FROM {$posts} p WHERE {$published} AND NOT EXISTS (SELECT 1 FROM {$postmeta} a WHERE a.post_id = p.ID AND a.meta_key = '_jluxe_product_advanced_attributes' AND TRIM(a.meta_value) <> '' AND a.meta_value <> 'a:0:{}') AND NOT EXISTS (SELECT 1 FROM {$postmeta} e WHERE e.post_id = p.ID AND e.meta_key = '_jluxe_product_specs_export_snapshot' AND TRIM(e.meta_value) <> '' AND e.meta_value <> 'a:0:{}' AND e.meta_value <> '[]' AND e.meta_value <> '{}') AND NOT EXISTS (SELECT 1 FROM {$postmeta} w WHERE w.post_id = p.ID AND w.meta_key = '_product_attributes' AND TRIM(w.meta_value) <> '' AND w.meta_value <> 'a:0:{}')" ),
	);
	$term_counts = array();
	foreach ( array( 'category' => array( 'product_cat' ), 'brand' => $brand_taxonomies ) as $kind => $kind_taxonomies ) {
		$description_total = 0;
		$faq_total = 0;
		foreach ( $kind_taxonomies as $taxonomy ) {
			$taxonomy = sanitize_key( $taxonomy );
			$description_total += $count_query( 'term_desc_' . $taxonomy, "SELECT COUNT(*) FROM {$term_taxonomy} tt WHERE tt.taxonomy = '{$taxonomy}' AND TRIM(tt.description) <> ''" );
			$faq_total += $count_query( 'term_faq_' . $taxonomy, "SELECT COUNT(DISTINCT tt.term_id) FROM {$term_taxonomy} tt INNER JOIN {$wpdb->prefix}termmeta tm ON tm.term_id = tt.term_id WHERE tt.taxonomy = '{$taxonomy}' AND tm.meta_key = '_jluxe_term_faq_items' AND tm.meta_value <> '' AND tm.meta_value <> 'a:0:{}'" );
		}
		$term_counts[ $kind . '_with_description' ] = $description_total;
		$term_counts[ $kind . '_with_faq' ] = $faq_total;
	}
	$days = (array) ( $seo['opening_hours_days'] ?? array() );
	$opens = (string) ( $seo['opening_hours_opens'] ?? '' );
	$closes = (string) ( $seo['opening_hours_closes'] ?? '' );
	$hours_valid = $days && preg_match( '/^(?:[01]\\d|2[0-3]):[0-5]\\d$/', $opens ) && preg_match( '/^(?:[01]\\d|2[0-3]):[0-5]\\d$/', $closes );
	return array(
		'endpoints' => array(
			'llms' => ! array_key_exists( 'llms_txt_enabled', $seo ) || ! empty( $seo['llms_txt_enabled'] ),
			'feed' => ! array_key_exists( 'marketplace_feed_enabled', $seo ) || ! empty( $seo['marketplace_feed_enabled'] ),
			'robots_crawl' => ! array_key_exists( 'robots_crawl_budget_enabled', $seo ) || ! empty( $seo['robots_crawl_budget_enabled'] ),
			'robots_ai' => ! array_key_exists( 'robots_ai_search_allow', $seo ) || ! empty( $seo['robots_ai_search_allow'] ),
		),
		'schema' => array(
			'currency_irr' => ! empty( $seo['schema_currency_irr'] ),
			'subtype' => (string) ( $seo['store_schema_subtype'] ?? '' ),
			'same_as_count' => count( (array) ( $seo['entity_same_as_urls'] ?? array() ) ),
			'opening_hours' => (bool) $hours_valid,
			'default_shipping_rate' => (string) ( $seo['default_shipping_rate'] ?? '' ),
			'default_delivery_window' => ( (string) ( $seo['default_delivery_min_days'] ?? '' ) !== '' || (string) ( $seo['default_delivery_max_days'] ?? '' ) !== '' ) ? 'حداقل ' . ( (string) ( $seo['default_delivery_min_days'] ?? '' ) !== '' ? (string) $seo['default_delivery_min_days'] : '—' ) . ' / حداکثر ' . ( (string) ( $seo['default_delivery_max_days'] ?? '' ) !== '' ? (string) $seo['default_delivery_max_days'] : '—' ) . ' روز' : '',
		),
		'catalog' => array_merge( $counts, $term_counts ),
	);
}

function jluxe_render_site_diagnosis_page(): void {
	$repair_result = isset( $_GET['jluxe_repair_result'] ) ? sanitize_key( wp_unslash( $_GET['jluxe_repair_result'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	$repair_count  = isset( $_GET['jluxe_repair_count'] ) ? absint( $_GET['jluxe_repair_count'] ) : 0; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	$report        = jluxe_diagnosis_report();
	$seo_geo_report = jluxe_diagnosis_seo_geo_report();

	jluxe_settings_page_shell( 'تشخیص سایت', 'jluxe-site-diagnosis', null, function () use ( $report, $repair_result, $repair_count, $seo_geo_report ) {
		if ( 'success' === $repair_result ) {
			printf( '<div class="notice notice-success"><p>✓ ترمیم انجام شد (%d مورد). وضعیتِ زیر به‌روز است.</p></div>', esc_html( jluxe_fa_digits( (string) $repair_count ) ) );
		} elseif ( 'partial' === $repair_result ) {
			echo '<div class="notice notice-warning"><p>⚠ برخی موارد ترمیم شد؛ ردیف‌های باقی‌مانده را در فهرستِ زیر ببینید.</p></div>';
		}
		?>
		<h2>برگه‌های پشتیبانِ آدرس‌ها</h2>
		<p class="description">آدرس‌های هدر/فوتر/حساب از این برگه‌ها می‌آیند (یا از آدرسِ دستیِ «آدرس‌های ورود و کاربر»). اگر ورود/حساب کاربری خطای ۴۰۴ می‌دهد، علتش در همین جدول است.</p>
		<table class="widefat striped">
			<thead><tr><th>بخش</th><th>وضعیت</th><th>شناسهٔ برگه</th><th>آدرسِ نهایی</th></tr></thead>
			<tbody>
			<?php foreach ( $report['pages'] as $page ) : ?>
				<?php [ $label, $tone ] = jluxe_diagnosis_status_label( (string) $page['status'] ); ?>
				<tr>
					<td><strong><?php echo esc_html( $page['label'] ); ?></strong></td>
					<td>
						<span style="color:<?php echo 'success' === $tone ? 'green' : ( 'warning' === $tone ? '#996800' : '#b32d2e' ); ?>;font-weight:600"><?php echo esc_html( $label ); ?></span>
					</td>
					<td><?php echo 'no_woo' === $page['status'] ? '—' : esc_html( jluxe_fa_digits( (string) $page['page_id'] ) ); ?></td>
					<td><code dir="ltr"><?php echo esc_html( (string) $page['url'] ); ?></code></td>
				</tr>
			<?php endforeach; ?>
			</tbody>
		</table>

		<h2>محصولات</h2>
		<table class="widefat striped">
			<tbody>
				<tr><td><strong>منتشرشده</strong></td><td><?php echo esc_html( jluxe_fa_digits( (string) $report['products']['publish'] ) ); ?></td></tr>
				<tr><td><strong>پیش‌نویس</strong></td><td><?php echo esc_html( jluxe_fa_digits( (string) $report['products']['draft'] ) ); ?></td></tr>
			</tbody>
		</table>
		<h2>سلامت سئو، جئو و آمادگی مارکت‌پلیس‌ها</h2>
		<table class="widefat striped">
			<tbody>
				<tr><th colspan="2">وضعیت اندپوینت‌ها و خوراک‌ها</th></tr>
				<?php foreach ( array( 'llms' => array( '/llms.txt', 'LLMs guide' ), 'llms_full' => array( '/llms-full.txt', 'LLMs full guide' ), 'feed' => array( '/wp-json/jluxe/v1/marketplace-feed', 'Marketplace feed' ) ) as $key => $endpoint ) : $enabled = 'llms' === $key || 'llms_full' === $key ? $seo_geo_report['endpoints']['llms'] : $seo_geo_report['endpoints']['feed']; $url = home_url( $endpoint[0] ); ?>
				<tr><td><?php echo esc_html( $endpoint[1] ); ?></td><td><a href="<?php echo esc_url( $url ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $url ); ?></a> — <?php echo $enabled ? 'فعال' : 'غیرفعال'; ?></td></tr>
				<?php endforeach; ?>
				<tr><td>robots.txt</td><td><a href="<?php echo esc_url( home_url( '/robots.txt' ) ); ?>" target="_blank" rel="noopener noreferrer">مشاهدهٔ robots.txt</a> — بودجهٔ خزش: <?php echo ! empty( $seo_geo_report['endpoints']['robots_crawl'] ) ? 'فعال' : 'غیرفعال'; ?>؛ مجوز ربات‌های AI: <?php echo ! empty( $seo_geo_report['endpoints']['robots_ai'] ) ? 'فعال' : 'غیرفعال'; ?></td></tr>
				<tr><th colspan="2">پیکربندی Entity و اسکیما</th></tr>
				<tr><td>تبدیل تومان به ریال در اسکیما</td><td><?php echo ! empty( $seo_geo_report['schema']['currency_irr'] ) ? 'فعال' : 'غیرفعال'; ?></td></tr>
				<tr><td>زیرنوع فروشگاه</td><td><?php echo esc_html( $seo_geo_report['schema']['subtype'] ?: 'پیش‌فرض' ); ?></td></tr>
				<tr><td>لینک‌های رسمی sameAs</td><td><?php echo esc_html( jluxe_fa_digits( (string) $seo_geo_report['schema']['same_as_count'] ) ); ?></td></tr>
				<tr><td>ساعت کاری ساختاریافته</td><td><?php echo $seo_geo_report['schema']['opening_hours'] ? 'فعال' : 'تنظیم نشده'; ?></td></tr>
				<tr><td>هزینهٔ ارسال پایه</td><td><?php echo '' !== $seo_geo_report['schema']['default_shipping_rate'] ? esc_html( jluxe_fa_digits( $seo_geo_report['schema']['default_shipping_rate'] ) ) : 'تنظیم نشده'; ?></td></tr>
				<tr><td>بازهٔ تحویل پایه در اسکیما</td><td><?php echo '' !== $seo_geo_report['schema']['default_delivery_window'] ? esc_html( jluxe_fa_digits( $seo_geo_report['schema']['default_delivery_window'] ) ) : 'تنظیم نشده'; ?></td></tr>
				<tr><th colspan="2">آمادگی کاتالوگ (شمارش محصولات منتشرشده)</th></tr>
				<?php foreach ( array( 'published' => 'کل محصولات منتشرشده', 'without_sku' => 'بدون SKU', 'without_brand' => 'بدون برند', 'without_mpn' => 'بدون کد مدل MPN', 'without_gtin' => 'بدون بارکد / GTIN', 'without_short_description' => 'بدون توضیحات کوتاه', 'without_faq' => 'بدون FAQ محصول', 'without_thumbnail' => 'بدون تصویر شاخص', 'without_specs' => 'بدون مشخصات فنی', 'category_with_description' => 'دسته‌بندی دارای توضیحات', 'category_with_faq' => 'دسته‌بندی دارای FAQ', 'brand_with_description' => 'صفحهٔ برند دارای توضیحات', 'brand_with_faq' => 'صفحهٔ برند دارای FAQ' ) as $key => $label ) : ?>
				<tr><td><?php echo esc_html( $label ); ?></td><td><?php echo esc_html( jluxe_fa_digits( (string) ( $seo_geo_report['catalog'][ $key ] ?? 0 ) ) ); ?></td></tr>
				<?php endforeach; ?>
			</tbody>
		</table>
		<?php if ( $report['shop_bad'] ) : ?>
			<p class="description" style="color:#b32d2e">آدرسِ فروشگاه به برگه‌ای سالم اشاره نمی‌کند — همین علتِ خالی‌بودنِ /shop/ است. با دکمهٔ پایین ترمیمش کنید.</p>
		<?php elseif ( 0 === $report['products']['publish'] ) : ?>
			<p class="description" style="color:#996800">برگهٔ فروشگاه سالم است اما هیچ محصولِ منتشرشده‌ای وجود ندارد؛ محصولات را از «محصولات ← افزودن» منتشر کنید تا در /shop/ دیده شوند.</p>
		<?php else : ?>
			<p class="description">برگهٔ فروشگاه سالم است و محصولِ منتشرشده وجود دارد. اگر با این حال فهرست خالی است، وضعیتِ موجودی (ناموجود) یا «پنهان» بودنِ فروشگاهیِ محصولات را در ویرایشِ خودِ محصولات بررسی کنید.</p>
		<?php endif; ?>

		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="jluxe_repair_site_urls" />
			<?php wp_nonce_field( 'jluxe_repair_site_urls' ); ?>
			<p>
				<button type="submit" class="button button-primary">ترمیمِ برگه‌های ناقص (فروشگاه، سبد، تسویه، حساب، بلاگ)</button>
			</p>
			<p class="description">برگه‌های سالم دست‌نخورده می‌مانند؛ فقط پیش‌نویس‌ها منتشر و مواردِ تنظیم‌نشده/حذف‌شده ساخته یا وصل می‌شوند. برگه‌های ووکامرس با محتوای استانداردِ خودش (<code>[woocommerce_cart]</code> و…) ساخته می‌شوند.</p>
		</form>
		<?php
	} );
}

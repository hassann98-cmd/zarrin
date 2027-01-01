<?php
/**
 * پرسش و پاسخ محصول.
 *
 * این یک فیچر سفارشیِ جدید است، نه بخشی از ووکامرس استاندارد — بوم هم آن را
 * با یک افزونه/فیچر اختصاصی پیاده کرده بود، نه با هسته‌ی ووکامرس. این‌جا با
 * یک Custom Post Type واقعی (jluxe_question) پیاده شده که هر پرسش تا وقتی
 * ادمین از طریق متاباکس زیر پاسخ ندهد و پست را منتشر نکند، در سایت دیده
 * نمی‌شود — یعنی داده‌ی واقعیه، نه دموی ثابت.
 */

defined( 'ABSPATH' ) || exit;

/**
 * ثبت نوع پست پرسش‌وپاسخ.
 */
function jluxe_register_qa_post_type() {
	register_post_type(
		'jluxe_question',
		array(
			'labels'          => array(
				'name'          => __( 'پرسش و پاسخ محصولات', 'jluxe' ),
				'singular_name' => __( 'پرسش', 'jluxe' ),
				'all_items'     => __( 'همه‌ی پرسش‌ها', 'jluxe' ),
				'edit_item'     => __( 'ویرایش / پاسخ به پرسش', 'jluxe' ),
				'search_items'  => __( 'جستجوی پرسش‌ها', 'jluxe' ),
				'not_found'     => __( 'پرسشی یافت نشد.', 'jluxe' ),
			),
			'public'          => false,
			'show_ui'         => true,
			'show_in_menu'    => 'edit.php?post_type=product',
			'menu_icon'       => 'dashicons-editor-help',
			'menu_position'   => 26,
			'supports'        => array( 'editor' ),
			'capability_type' => 'post',
		)
	);
}
add_action( 'init', 'jluxe_register_qa_post_type' );

/**
 * ستون‌های اختصاصی در لیست ادمین: محصول مرتبط + وضعیت پاسخ.
 */
function jluxe_qa_admin_columns( array $columns ): array {
	$date = $columns['date'] ?? null;
	unset( $columns['date'] );

	$columns['jluxe_qa_product'] = __( 'محصول', 'jluxe' );
	$columns['jluxe_qa_answer']  = __( 'وضعیت پاسخ', 'jluxe' );

	if ( $date ) {
		$columns['date'] = $date;
	}

	return $columns;
}
add_filter( 'manage_jluxe_question_posts_columns', 'jluxe_qa_admin_columns' );

function jluxe_qa_admin_column_content( string $column, int $post_id ): void {
	if ( 'jluxe_qa_product' === $column ) {
		$product_id = (int) get_post_meta( $post_id, '_jluxe_qa_product_id', true );
		$product    = $product_id ? get_post( $product_id ) : null;

		if ( $product ) {
			printf(
				'<a href="%s">%s</a>',
				esc_url( (string) get_edit_post_link( $product_id ) ),
				esc_html( $product->post_title )
			);
		} else {
			echo '—';
		}
	}

	if ( 'jluxe_qa_answer' === $column ) {
		$answer = get_post_meta( $post_id, '_jluxe_qa_answer', true );

		if ( $answer ) {
			echo '<span style="color:#0e6d7a;font-weight:600;">' . esc_html__( 'پاسخ داده شده', 'jluxe' ) . '</span>';
		} else {
			echo '<span style="color:#a15c00;font-weight:600;">' . esc_html__( 'بدون پاسخ', 'jluxe' ) . '</span>';
		}
	}
}
add_action( 'manage_jluxe_question_posts_custom_column', 'jluxe_qa_admin_column_content', 10, 2 );

/**
 * متاباکس پاسخ فروشگاه — روی صفحه‌ی ویرایش پرسش.
 */
function jluxe_qa_register_meta_box(): void {
	add_meta_box(
		'jluxe_qa_answer_box',
		__( 'جزئیات پرسش و پاسخ فروشگاه', 'jluxe' ),
		'jluxe_qa_render_meta_box',
		'jluxe_question',
		'normal',
		'high'
	);
}
add_action( 'add_meta_boxes', 'jluxe_qa_register_meta_box' );

function jluxe_qa_render_meta_box( WP_Post $post ): void {
	wp_nonce_field( 'jluxe_qa_save_answer', 'jluxe_qa_answer_nonce' );

	$product_id  = (int) get_post_meta( $post->ID, '_jluxe_qa_product_id', true );
	$product     = $product_id ? get_post( $product_id ) : null;
	$author_name = get_post_meta( $post->ID, '_jluxe_qa_author_name', true );
	$answer      = get_post_meta( $post->ID, '_jluxe_qa_answer', true );
	?>
	<p>
		<strong><?php esc_html_e( 'محصول:', 'jluxe' ); ?></strong>
		<?php if ( $product ) : ?>
			<a href="<?php echo esc_url( (string) get_edit_post_link( $product_id ) ); ?>"><?php echo esc_html( $product->post_title ); ?></a>
		<?php else : ?>
			<?php esc_html_e( 'نامشخص', 'jluxe' ); ?>
		<?php endif; ?>
	</p>

	<?php if ( $author_name ) : ?>
		<p><strong><?php esc_html_e( 'نام مشتری:', 'jluxe' ); ?></strong> <?php echo esc_html( $author_name ); ?></p>
	<?php endif; ?>

	<p><strong><?php esc_html_e( 'متن پرسش:', 'jluxe' ); ?></strong></p>
	<p style="background:#f6f7f7;padding:10px;border-radius:6px;"><?php echo esc_html( $post->post_content ); ?></p>

	<p>
		<label for="jluxe_qa_answer"><strong><?php esc_html_e( 'پاسخ فروشگاه:', 'jluxe' ); ?></strong></label>
	</p>
	<textarea name="jluxe_qa_answer" id="jluxe_qa_answer" rows="4" style="width:100%;"><?php echo esc_textarea( $answer ); ?></textarea>
	<p class="description">
		<?php esc_html_e( 'برای نمایش پرسش و پاسخ در سایت، این متن را پر کنید و سپس پست را «منتشر» کنید.', 'jluxe' ); ?>
	</p>
	<?php
}

function jluxe_qa_save_meta_box( int $post_id ): void {
	if ( ! isset( $_POST['jluxe_qa_answer_nonce'] )
		|| ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['jluxe_qa_answer_nonce'] ) ), 'jluxe_qa_save_answer' )
	) {
		return;
	}

	if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) {
		return;
	}

	if ( ! current_user_can( 'edit_post', $post_id ) ) {
		return;
	}

	if ( isset( $_POST['jluxe_qa_answer'] ) ) {
		update_post_meta(
			$post_id,
			'_jluxe_qa_answer',
			sanitize_textarea_field( wp_unslash( $_POST['jluxe_qa_answer'] ) )
		);
	}
}
add_action( 'save_post_jluxe_question', 'jluxe_qa_save_meta_box' );

/**
 * ثبت پرسش از سمت مشتری — AJAX، بدون نیاز به لاگین. پست با وضعیت «در
 * انتظار بررسی» (pending) ذخیره می‌شود و تا پاسخ و انتشار توسط ادمین،
 * در سایت نمایش داده نمی‌شود.
 */
function jluxe_qa_handle_submit(): void {
	if ( 'POST' !== strtoupper( (string) ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) ) {
		wp_send_json_error( array( 'message' => 'روش درخواست پشتیبانی نمی‌شود.' ), 405 );
	}
	$nonce = isset( $_POST['jluxe_qa_nonce'] ) && is_string( $_POST['jluxe_qa_nonce'] )
		? sanitize_text_field( wp_unslash( $_POST['jluxe_qa_nonce'] ) )
		: '';
	$nonce_valid = '' !== $nonce && wp_verify_nonce( $nonce, 'jluxe_qa_submit' );
	if ( ! jluxe_security_request_is_same_origin() && ! $nonce_valid ) {
		wp_send_json_error( array( 'message' => 'درخواست از مبدأ معتبر ارسال نشده است.' ), 403 );
	}

	if ( ! jluxe_security_rate_limit( 'qa_ip', jluxe_theme_get_client_ip(), 5, 10 * MINUTE_IN_SECONDS ) ) {
		wp_send_json_error( array( 'message' => 'تعداد درخواست‌ها زیاد است؛ چند دقیقه دیگر دوباره تلاش کنید.' ), 429 );
	}
	if ( ! empty( $_POST['jluxe_qa_company'] ) || ( isset( $_POST['question'] ) && ( ! is_string( $_POST['question'] ) || strlen( $_POST['question'] ) > 8000 ) ) ) {
		wp_send_json_error( array( 'message' => 'درخواست معتبر نیست.' ), 400 );
	}

	$product_id = isset( $_POST['product_id'] ) ? absint( $_POST['product_id'] ) : 0;
	$question   = isset( $_POST['question'] ) ? sanitize_textarea_field( wp_unslash( $_POST['question'] ) ) : '';
	$name       = isset( $_POST['name'] ) ? sanitize_text_field( wp_unslash( $_POST['name'] ) ) : '';

	if ( ! $product_id || '' === trim( $question ) ) {
		wp_send_json_error( array( 'message' => __( 'لطفاً متن پرسش را وارد کنید.', 'jluxe' ) ) );
	}

	if ( ! function_exists( 'wc_get_product' ) || ! jluxe_product_is_public( wc_get_product( $product_id ) ) ) {
		wp_send_json_error( array( 'message' => 'محصول در دسترس نیست.' ), 404 );
	}
	if ( jluxe_strlen($question) < 5 || jluxe_strlen($question) > 2000 || jluxe_strlen($name) > 80 ) {
		wp_send_json_error( array( 'message' => 'پرسش باید بین ۵ تا ۲۰۰۰ کاراکتر و نام حداکثر ۸۰ کاراکتر باشد.' ), 400 );
	}
	if ( ! jluxe_security_rate_limit( 'qa_product', jluxe_theme_get_client_ip() . ':' . $product_id, 2, 10 * MINUTE_IN_SECONDS ) ) {
		wp_send_json_error( array( 'message' => 'برای این محصول چند دقیقه بعد دوباره پرسش ثبت کنید.' ), 429 );
	}

	$post_id = wp_insert_post(
		array(
			'post_type'    => 'jluxe_question',
			'post_status'  => 'pending',
			'post_title'   => wp_trim_words( $question, 8, '…' ),
			'post_content' => $question,
		),
		true
	);

	if ( is_wp_error( $post_id ) ) {
		wp_send_json_error( array( 'message' => __( 'خطایی رخ داد. لطفاً دوباره تلاش کنید.', 'jluxe' ) ) );
	}

	update_post_meta( $post_id, '_jluxe_qa_product_id', $product_id );

	if ( $name ) {
		update_post_meta( $post_id, '_jluxe_qa_author_name', $name );
	}

	wp_send_json_success(
		array( 'message' => __( 'پرسش شما ثبت شد و پس از بررسی فروشگاه نمایش داده می‌شود.', 'jluxe' ) )
	);
}
add_action( 'wp_ajax_jluxe_qa_submit', 'jluxe_qa_handle_submit' );
add_action( 'wp_ajax_nopriv_jluxe_qa_submit', 'jluxe_qa_handle_submit' );

/**
 * پرسش‌های منتشرشده‌ی یک محصول.
 *
 * @return WP_Post[]
 */
function jluxe_get_product_questions( int $product_id ): array {
	return get_posts(
		array(
			'post_type'      => 'jluxe_question',
			'post_status'    => 'publish',
			'posts_per_page' => 20,
			'orderby'        => 'date',
			'order'          => 'DESC',
			'meta_query'     => array(
				array(
					'key'     => '_jluxe_qa_product_id',
					'value'   => $product_id,
					'compare' => '=',
				),
			),
		)
	);
}

/**
 * رندر بخش پرسش‌وپاسخ زیر خلاصه‌ی صفحه‌ی محصول ووکامرس.
 */
function jluxe_render_qa_section( array $args = array() ): void {
	static $rendered = false;
	if ( $rendered ) { return; }
	global $product;

	if ( ! $product instanceof WC_Product ) {
		return;
	}
	$rendered = true;

	$variant        = ( 'cp3' === (string) ( $args['variant'] ?? 'default' ) ) ? 'cp3' : 'default';
	$section_number = max( 1, absint( $args['section_number'] ?? 4 ) );
	$product_id     = (int) $product->get_id();
	$questions      = jluxe_get_product_questions( $product_id );
	?>
	<?php if ( 'cp3' === $variant ) : ?>
		<section id="qa" class="cp3-sec cp3-qa" data-cp3-section="پرسش‌وپاسخ">
			<div class="cp3-sechead">
				<span class="cp3-num" dir="rtl"><?php echo esc_html( jluxe_fa_digits( (string) $section_number ) ); ?></span>
				<h2><?php esc_html_e( 'پرسش و پاسخ', 'jluxe' ); ?></h2>
				<span class="line" aria-hidden="true"></span>
			</div>
			<div class="cp3-panelcard">
	<?php else : ?>
		<section id="qa" class="jluxe-qa jluxe-product-section-anchor mt-10 scroll-mt-24" data-cp3-section="پرسش‌وپاسخ">
			<h2 class="flex items-center gap-2 text-h2 text-foreground">
				<span class="h-5 w-1 rounded-full bg-primary" aria-hidden="true"></span>
				<?php esc_html_e( 'پرسش و پاسخ', 'jluxe' ); ?>
			</h2>
			<div class="jluxe-panel mt-4">
	<?php endif; ?>
				<details class="cp3-faq-item cp3-qa-ask">
					<summary class="cp3-qa-summary"><span class="q"><?php esc_html_e( 'پرسشی درباره این کالا دارید؟', 'jluxe' ); ?> <span class="text-small text-text-muted"><?php esc_html_e( 'ثبت پرسش جدید', 'jluxe' ); ?></span></span><span class="qa-ic" aria-hidden="true">⌄</span></summary>
				<form class="jluxe-qa-form cp3-qa-form" data-jluxe-qa-form>
					<input type="text" name="jluxe_qa_company" value="" tabindex="-1" aria-hidden="true" autocomplete="off" style="display:none" />
					<input type="hidden" name="product_id" value="<?php echo esc_attr( (string) $product_id ); ?>" />

					<textarea
						name="question"
						aria-label="متن پرسش"
						minlength="5" maxlength="2000"
						required
						rows="3"
						class="w-full rounded-lg border border-foreground/25 bg-surface p-3 text-small text-foreground placeholder:text-text-muted focus:border-primary focus:outline-none"
						placeholder="<?php esc_attr_e( 'سوال خود را بنویسید…', 'jluxe' ); ?>"
					></textarea>
					<div class="cp3-qa-form-row">
						<input
							type="text"
							name="name"
							aria-label="نام شما (اختیاری)" maxlength="80"
							class="min-h-11 w-full max-w-xs rounded-lg border border-foreground/25 bg-surface px-3 py-2 text-small text-foreground placeholder:text-text-muted focus:border-primary focus:outline-none"
							placeholder="<?php esc_attr_e( 'نام شما (اختیاری)', 'jluxe' ); ?>"
						/>
						<button
							type="submit"
							class="jluxe-qa-submit cp3-qa-submit w-fit rounded-lg bg-primary px-5 py-2.5 text-button text-primary-foreground transition-colors hover:bg-primary-hover"
						>
							<?php esc_html_e( 'ثبت پرسش', 'jluxe' ); ?>
						</button>
					</div>
					<p class="jluxe-qa-form-message hidden text-small" data-jluxe-qa-message role="status" aria-live="polite"></p>
				</form>
				</details>

				<div class="jluxe-qa-list mt-6 flex flex-col divide-y divide-border">
					<?php if ( empty( $questions ) ) : ?>
						<p class="py-4 text-center text-small text-text-muted">
							<?php esc_html_e( 'هنوز پرسشی ثبت نشده است. اولین نفر باشید!', 'jluxe' ); ?>
						</p>
					<?php else : ?>
						<?php foreach ( $questions as $q ) :
							$answer = get_post_meta( $q->ID, '_jluxe_qa_answer', true );
							$name   = get_post_meta( $q->ID, '_jluxe_qa_author_name', true );
							?>
							<details class="cp3-faq-item cp3-qa-item">
								<summary class="cp3-qa-summary"><span class="q"><?php echo esc_html( $q->post_content ); ?><small><?php echo esc_html( $name ? $name : __( 'کاربر زرین', 'jluxe' ) ); ?> · <?php echo esc_html( get_the_date( '', $q ) ); ?></small></span><span class="qa-ic" aria-hidden="true">⌄</span></summary>
								<div class="a">
									<?php if ( $answer ) : ?>
										<p class="text-caption font-medium text-primary"><?php esc_html_e( 'پاسخ زرین', 'jluxe' ); ?></p><p><?php echo esc_html( $answer ); ?></p>
									<?php else : ?>
										<p><?php esc_html_e( 'پاسخ این پرسش پس از بررسی منتشر می‌شود.', 'jluxe' ); ?></p>
									<?php endif; ?>
								</div>
							</details>
						<?php endforeach; ?>
					<?php endif; ?>
				</div>
			</div>
		</section>
	<?php
}
add_action( 'woocommerce_after_single_product_summary', 'jluxe_render_qa_section', 15 );

/**
 * اسکریپت ارسال AJAX فرم پرسش — فقط در صفحه‌ی محصول لود می‌شه.
 */
function jluxe_qa_enqueue_script(): void {
	if ( ! function_exists( 'is_product' ) || ! is_product() ) {
		return;
	}

	wp_enqueue_script(
		'jluxe-qa',
		JLUXE_THEME_URI . '/assets/js/qa.js',
		array(),
		'1.0.0',
		true
	);

	wp_localize_script( 'jluxe-qa', 'jluxeQa', array( 'ajaxUrl' => admin_url( 'admin-ajax.php' ) ) );
}
add_action( 'wp_enqueue_scripts', 'jluxe_qa_enqueue_script' );

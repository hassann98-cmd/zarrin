<?php
/** New document-driven editor. Legacy form layout is not used by this screen. */
defined( 'ABSPATH' ) || exit;

const JLUXE_BUILDER2_SAVED_BLOCKS_OPTION = 'jluxe_visual_builder_saved_blocks';

function jluxe_builder2_revision(): string {
	return hash( 'sha256', wp_json_encode( get_option( JLUXE_VISUAL_BUILDER_DRAFT_OPTION, array() ) ) );
}

function jluxe_builder2_landing_revision( int $post_id ): string {
	$draft = get_post_meta( $post_id, JLUXE_LANDING_BUILDER_DRAFT_META, true );
	return hash( 'sha256', wp_json_encode( is_array( $draft ) ? $draft : array() ) );
}

function jluxe_builder2_landing_access_allowed( int $post_id ): bool {
	return $post_id > 0 && 'page' === get_post_type( $post_id ) && current_user_can( 'edit_post', $post_id ) && current_user_can( 'manage_options' );
}

/** Missing post_id means the homepage; malformed values are explicitly rejected. */
function jluxe_builder2_requested_post_id( $raw ): int {
	if ( null === $raw ) { return 0; }
	if ( ! is_scalar( $raw ) ) { return -1; }
	if ( '0' === (string) $raw ) { return 0; }
	$id = jluxe_visual_builder_landing_request_id( $raw );
	return $id > 0 ? $id : -1;
}

/** Stable semantic comparison that preserves list order but ignores map key ordering. */
function jluxe_builder2_canonicalize( $value ) {
	if ( ! is_array( $value ) ) { return $value; }
	foreach ( $value as $key => $child ) { $value[ $key ] = jluxe_builder2_canonicalize( $child ); }
	$is_list = array() === $value || array_keys( $value ) === range( 0, count( $value ) - 1 );
	if ( ! $is_list ) { ksort( $value ); }
	return $value;
}

function jluxe_builder2_enqueue(): void {
	if ( ! current_user_can( 'manage_options' ) ) { return; }
	$post_id = jluxe_builder2_requested_post_id( $_GET['post_id'] ?? null );
	if ( $post_id < 0 || ( $post_id > 0 && ! jluxe_builder2_landing_access_allowed( $post_id ) ) ) { wp_die( 'به این برگه دسترسی ندارید.', '', array( 'response' => 403 ) ); return; }
	if ( $post_id > 0 && ! jluxe_builder2_landing_access_allowed( $post_id ) ) { wp_die( 'به این برگه دسترسی ندارید.', '', array( 'response' => 403 ) ); return; }
	$page_title = $post_id > 0 ? get_the_title( $post_id ) : '';
	$page_homepage = $post_id > 0 ? jluxe_visual_builder_get_landing_page_homepage( $post_id, true ) : null;
	$page_live_homepage = $post_id > 0 ? jluxe_visual_builder_get_landing_page_homepage( $post_id, false ) : null;
	wp_enqueue_media();
	$base = JLUXE_THEME_URI . '/assets/';
	foreach ( array( 'builder-tree', 'visual-builder-v2' ) as $file ) {
		wp_enqueue_script( 'jluxe-' . $file, $base . 'js/' . $file . '.js', 'builder-tree' === $file ? array() : array( 'jluxe-builder-tree', 'jluxe-settings-admin' ), (string) filemtime( JLUXE_THEME_DIR . '/assets/js/' . $file . '.js' ), true );
	}
	wp_enqueue_style( 'jluxe-builder2', $base . 'css/visual-builder-v2.css', array(), (string) filemtime( JLUXE_THEME_DIR . '/assets/css/visual-builder-v2.css' ) );
	$presets_js = array();
	if ( function_exists( 'jluxe_get_homepage_layout_presets_catalog' ) ) {
		foreach ( jluxe_get_homepage_layout_presets_catalog() as $pid => $pitem ) {
			$presets_js[ $pid ] = array(
				'id'          => (string) ( $pitem['id'] ?? $pid ),
				'label'       => (string) ( $pitem['label'] ?? '' ),
				'badge'       => (string) ( $pitem['badge'] ?? '' ),
				'audience'    => (string) ( $pitem['audience'] ?? '' ),
				'description' => (string) ( $pitem['description'] ?? '' ),
				'preview'     => (array) ( $pitem['preview'] ?? array() ),
				'homepage'    => (array) ( $pitem['homepage'] ?? array() ),
			);
		}
	}
	$live_settings = jluxe_get_theme_settings();
	$live_chrome = jluxe_visual_builder_sanitize_chrome( array_intersect_key( $live_settings, array_flip( array( 'announcement_bar', 'header', 'header_nav', 'footer' ) ) ), $live_settings );
	wp_localize_script( 'jluxe-visual-builder-v2', 'jluxeBuilder2', array(
		'ajaxUrl' => admin_url( 'admin-ajax.php' ), 'nonce' => wp_create_nonce( 'jluxe_builder2' ),
		'savedBlocks' => array_values( (array) get_option( JLUXE_BUILDER2_SAVED_BLOCKS_OPTION, array() ) ),
		'homepage' => $post_id > 0 ? $page_homepage : jluxe_visual_builder_get_homepage(),
		'chrome' => $post_id > 0 ? array() : jluxe_visual_builder_get_chrome(),
		'liveHomepage' => $post_id > 0 ? $page_live_homepage : ( $live_settings['homepage'] ?? array() ),
		'liveChrome' => $post_id > 0 ? array() : $live_chrome,
		'postId' => $post_id, 'pageTitle' => $page_title,
		'presets' => $presets_js,
		'icons' => function_exists( 'jluxe_builder_icon_catalog' ) ? jluxe_builder_icon_catalog() : array(),
		'types' => jluxe_visual_builder_section_types(),
		'revision' => $post_id > 0 ? jluxe_builder2_landing_revision( $post_id ) : jluxe_builder2_revision(), 'previewOrigin' => wp_parse_url( home_url(), PHP_URL_SCHEME ) . '://' . wp_parse_url( home_url(), PHP_URL_HOST ) . ( wp_parse_url( home_url(), PHP_URL_PORT ) ? ':' . wp_parse_url( home_url(), PHP_URL_PORT ) : '' ),
	) );
}

function jluxe_render_visual_builder_page(): void {
	if ( ! current_user_can( 'manage_options' ) ) { wp_die( 'دسترسی ندارید.', '', array( 'response' => 403 ) ); }
	$post_id = jluxe_builder2_requested_post_id( $_GET['post_id'] ?? null );
	if ( $post_id < 0 || ( $post_id > 0 && ! jluxe_builder2_landing_access_allowed( $post_id ) ) ) { wp_die( 'به این برگه دسترسی ندارید.', '', array( 'response' => 403 ) ); return; }
	if ( $post_id > 0 && ! jluxe_builder2_landing_access_allowed( $post_id ) ) { wp_die( 'به این برگه دسترسی ندارید.', '', array( 'response' => 403 ) ); return; }
	$page_title = $post_id > 0 ? get_the_title( $post_id ) : '';
	$exit_url = $post_id > 0 ? admin_url( 'post.php?post=' . $post_id . '&action=edit' ) : admin_url( 'admin.php?page=jluxe-homepage' );
	?>
	<div id="jluxe-builder2" dir="rtl" data-page-mode="<?php echo $post_id > 0 ? 'landing' : 'home'; ?>">
		<header class="jb-topbar">
			<a href="<?php echo esc_url( $exit_url ); ?>" class="jb-exit">خروج از ویرایشگر</a>
			<strong><?php echo $post_id > 0 ? 'سازندهٔ برگه: ' . esc_html( $page_title ) : 'سازندهٔ صفحهٔ اصلی'; ?> <small><?php echo $post_id > 0 ? 'پیش‌نویس همین برگه' : 'پیش‌نویس صفحهٔ اصلی'; ?></small></strong>
			<details class="jb-quick-links"><summary>بخش‌های دیگر ▾</summary><nav aria-label="تنظیمات بخش‌های دیگر">
				<?php foreach ( array( 'jluxe-product-page' => 'تنظیمات صفحهٔ محصول', 'jluxe-product-card' => 'تنظیمات کارت محصول', 'jluxe-header' => 'هدر و منو', 'jluxe-footer' => 'فوتر', 'jluxe-colors' => 'رنگ و تایپوگرافی سایت' ) as $page => $label ) : ?>
					<a href="<?php echo esc_url( admin_url( 'admin.php?page=' . $page ) ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $label ); ?></a>
				<?php endforeach; ?>
			</nav></details>
			<div class="jb-devices" role="group" aria-label="اندازه پیش‌نمایش">
				<button type="button" data-jb-device="desktop" aria-pressed="true">دسکتاپ</button><button type="button" data-jb-device="tablet" aria-pressed="false">تبلت</button><button type="button" data-jb-device="mobile" aria-pressed="false">موبایل</button>
			</div>
			<button type="button" data-jb-action="undo" aria-label="واگرد">واگرد</button><button type="button" data-jb-action="redo" aria-label="ازنو">ازنو</button>
			<button type="button" data-jb-action="save">ذخیرهٔ پیش‌نویس</button><button type="button" class="jb-primary" data-jb-action="publish">انتشار در سایت</button>
		</header>
		<div class="jb-status" role="status" aria-live="polite" data-jb-status>در حال آماده‌سازی…</div>
		<div class="jb-workspace">
			<aside class="jb-sidebar" aria-label="المان‌ها و تنظیمات">
				<nav class="jb-tabs" aria-label="پنل ویرایشگر"><button type="button" data-jb-tab="library" aria-pressed="true">المان‌ها</button><button type="button" data-jb-tab="presets" aria-pressed="false">چیدمان‌ها</button><button type="button" data-jb-tab="inspector" aria-pressed="false">تنظیمات</button><button type="button" data-jb-tab="layers" aria-pressed="false">ساختار</button><button type="button" data-jb-tab="history" aria-pressed="false">تاریخچه</button><button type="button" data-jb-tab="page" aria-pressed="false">برگه</button><?php if ( $post_id < 1 ) : ?><button type="button" data-jb-tab="chrome" aria-pressed="false">ساختار کلی سایت</button><?php endif; ?></nav>
				<section data-jb-panel="library"><label class="jb-search">جست‌وجوی المان<input type="search" data-jb-search placeholder="تیتر، تصویر، محصول…" /></label><p>برای افزودن داخل کانتینر، ابتدا آن را انتخاب کنید. انتخاب سایر المان‌ها، درج بعد از همان المان را انجام می‌دهد.</p><button type="button" data-jb-action="root">درج در انتهای صفحه</button><details class="jb-saved-templates" open><summary>الگوهای ذخیره‌شدهٔ من</summary><div data-jb-saved-templates></div></details><div class="jb-library" data-jb-library></div></section>
				<section data-jb-panel="presets" hidden><h2>مدل‌های چیدمان پیشنهادی</h2><p class="description">پیش‌نمایش ساختار هر مدل را ببینید و با یک کلیک در پیش‌نویس بارگذاری کنید (تا «انتشار»، سایت زنده تغییر نمی‌کند و واگرد همیشه در دسترس است).</p><div class="jb-presets-grid" data-jb-presets></div></section>
				<section data-jb-panel="inspector" hidden><h2 data-jb-selected>المانی انتخاب نشده</h2><div class="jb-actions" data-jb-node-actions><button type="button" data-jb-action="parent">والد</button><button type="button" data-jb-action="up">بالا</button><button type="button" data-jb-action="down">پایین</button><button type="button" data-jb-action="duplicate">تکثیر</button><button type="button" data-jb-action="save-template">ذخیره در الگوهای من</button><button type="button" data-jb-style-action="copy">کپی استایل</button><button type="button" data-jb-style-action="paste" disabled>چسباندن استایل</button><button type="button" data-jb-action="remove">حذف</button><button type="button" data-jb-tab="library">افزودن المان</button></div><div class="jb-inspector-tabs" role="tablist" aria-label="تنظیمات المان"><button type="button" role="tab" data-jb-inspector-tab="content" aria-selected="true">محتوا</button><button type="button" role="tab" data-jb-inspector-tab="style" aria-selected="false">استایل</button><button type="button" role="tab" data-jb-inspector-tab="advanced" aria-selected="false">پیشرفته</button></div><form data-jb-inspector aria-label="مشخصات المان انتخاب‌شده"></form></section>
				<section data-jb-panel="layers" hidden><p>المان را روی نام کانتینر رها کنید تا داخل آن قرار بگیرد؛ روی المان‌های دیگر، پیش از آن درج می‌شود. برای صفحه‌کلید از ابزار انتقال زیر استفاده کنید.</p><div class="jb-layer-tools"><input type="search" data-jb-layers-search placeholder="جست‌وجو در لایه‌ها…" aria-label="جست‌وجو در لایه‌ها" /><button type="button" data-jb-layers-collapse-all aria-expanded="true">جمع کردن کانتینرها</button></div><div data-jb-layers></div><label>انتقال انتخاب به کانتینر<select data-jb-destination></select></label><button type="button" data-jb-action="move">انتقال به انتهای مقصد</button></section>
				<section data-jb-panel="history" hidden><h2>تاریخچهٔ این نشست</h2><p class="description">برای بازگشت به هر وضعیت روی آن کلیک کنید. تاریخچه پس از بستن صفحه حفظ نمی‌شود؛ بازگشت به گذشته سایت را منتشر نمی‌کند.</p><div data-jb-history></div></section>
                <?php if ( $post_id < 1 ) : ?><section data-jb-panel="chrome" hidden><h2>ساختار کلی سایت</h2><p class="description">این تغییرها سراسری‌اند و پس از انتشار روی همهٔ صفحات اثر می‌گذارند.</p><div class="jb-chrome-areas" role="group" aria-label="انتخاب ناحیهٔ سراسری">
					<?php foreach ( array( 'announcement_bar' => 'نوار اعلان', 'header' => 'هدر', 'header_nav' => 'ناوبری هدر', 'footer' => 'فوتر' ) as $jluxe_chrome_key => $jluxe_chrome_label ) : ?><button type="button" data-jb-chrome-select="<?php echo esc_attr( $jluxe_chrome_key ); ?>"><?php echo esc_html( $jluxe_chrome_label ); ?></button><?php endforeach; ?>
				</div><h3 data-jb-chrome-title>یک ناحیه را انتخاب کنید</h3><form class="jb-chrome-inspector" data-jb-chrome-inspector></form></section><?php endif; ?>
                <section data-jb-panel="page" hidden><h2><?php echo $post_id > 0 ? 'برگه: ' . esc_html( $page_title ) : 'صفحهٔ اصلی'; ?></h2><div class="jb-page-notice"><?php echo $post_id > 0 ? 'این ویرایشگر فقط محتوای همین برگه را می‌سازد؛ صفحهٔ اصلی و ساختار کلی سایت جدا و دست‌نخورده می‌مانند.' : 'این ویرایشگر بدنهٔ صفحهٔ اصلی پوسته را می‌سازد. تغییرها فقط با انتشار در سایت نمایش داده می‌شوند.'; ?></div><p>برای تنظیم سئو و نام برگه، از ویرایشگر برگه و افزونهٔ سئوی سایت استفاده کنید؛ این پنل آن‌ها را بازنویسی نمی‌کند.</p><footer class="jb-document-tools"><button type="button" data-jb-action="sync-live">بارگذاری نسخهٔ فعال سایت در پیش‌نویس</button><button type="button" data-jb-action="export">خروجی پشتیبان JSON</button><label>ورود چیدمان<input type="file" data-jb-import accept="application/json,.json" /></label><button type="button" data-jb-action="preview">تلاش مجدد پیش‌نمایش</button><a data-jb-open target="_blank" rel="noopener" hidden>بازکردن پیش‌نمایش در تب جدید</a></footer></section>
			</aside>
			<button type="button" class="jb-sidebar-toggle" data-jb-toggle-sidebar aria-expanded="true" aria-label="جمع کردن پنل کناری" title="جمع/باز کردن پنل · Ctrl+Shift+H"><span aria-hidden="true">›</span></button>
			<main class="jb-stage" aria-label="بوم واقعی سایت">
				<div class="jb-stage-bar">
					<div class="jb-stage-caption">پیش‌نمایش خصوصی — تا «انتشار» سایت تغییر نمی‌کند</div>
					<label class="jb-desktop-width">عرض دسکتاپ<select data-jb-desktop-width aria-label="عرض منطقی دسکتاپ"><option value="1366">۱۳۶۶ پیکسل</option><option value="1440" selected>۱۴۴۰ پیکسل</option></select></label>
					<label class="jb-zoom-control">بزرگ‌نمایی<select data-jb-zoom aria-label="مقیاس پیش‌نمایش"><option value="fit" selected>خودکار (Fit)</option><option value="1">۱۰۰٪</option><option value="0.75">۷۵٪</option><option value="0.5">۵۰٪</option></select></label>
					<span class="jb-zoom-readout" data-jb-zoom-readout>دسکتاپ ۱۴۴۰px · در حال محاسبه…</span>
					<a class="jb-stage-open" data-jb-open target="_blank" rel="noopener" hidden>پیش‌نمایش در تب جدید ↗</a>
				</div>
				<div class="jb-frame-wrap" data-jb-viewport="desktop"><div class="jb-frame-scale" data-jb-frame-scale><iframe title="<?php echo esc_attr( $post_id > 0 ? 'پیش‌نمایش برگه: ' . $page_title : 'پیش‌نمایش صفحهٔ اصلی' ); ?>" data-jb-frame></iframe></div><div class="jb-frame-loading" data-jb-frame-loading hidden>در حال به‌روزرسانی پیش‌نمایش…</div></div>
				<div class="jb-empty" data-jb-empty hidden>صفحه خالی است؛ از پنل المان‌ها یا چیدمان‌ها شروع کنید.</div><p class="jb-preview-status" data-jb-preview-status role="status"></p>
			</main>
		</div>
	</div>
	<?php
}

/** One JSON field avoids PHP max_input_vars silently truncating repeaters. */
function jluxe_builder2_parse_document( $raw ): ?array {
	if ( ! is_string( $raw ) || strlen( $raw ) > 1048576 ) { return null; }
	$data = json_decode( $raw, true, 48 );
	if ( ! is_array( $data ) ) { return null; }
	$wrapped = is_array( $data['homepage'] ?? null );
	$homepage = $wrapped ? $data['homepage'] : $data;
	if ( ! is_array( $homepage['sections'] ?? null ) || ! jluxe_builder_validate_tree( $homepage['sections'] ) ) { return null; }
	$clean_homepage = jluxe_visual_builder_sanitize_homepage_data( $homepage );
	$live = jluxe_get_theme_settings();
	$chrome = jluxe_visual_builder_sanitize_chrome( is_array( $data['chrome'] ?? null ) ? $data['chrome'] : jluxe_visual_builder_get_chrome(), $live );
	if ( ! jluxe_builder_validate_tree( $clean_homepage['sections'] ) ) { return null; }
	return $wrapped ? array( 'homepage' => $clean_homepage, 'chrome' => $chrome ) : $clean_homepage;
}

function jluxe_builder2_ajax(): void {
	if ( ! current_user_can( 'manage_options' ) || ! wp_verify_nonce( is_string( $_POST['nonce'] ?? null ) ? wp_unslash( $_POST['nonce'] ) : '', 'jluxe_builder2' ) ) {
		wp_send_json_error( array( 'message' => 'نشست معتبر نیست یا اجازهٔ ویرایش ندارید؛ صفحه را تازه کنید.' ), 403 ); return;
	}
	$op = is_string( $_POST['operation'] ?? null ) ? $_POST['operation'] : '';
	if ( ! in_array( $op, array( 'inspect', 'inspect-chrome', 'validate', 'preview', 'save', 'publish', 'list-templates', 'save-template', 'delete-template' ), true ) ) { wp_send_json_error( array( 'message' => 'عملیات ناشناخته است.' ), 400 ); return; }
	$post_id = jluxe_builder2_requested_post_id( $_POST['post_id'] ?? null );
	if ( $post_id < 0 || ( $post_id > 0 && ! jluxe_builder2_landing_access_allowed( $post_id ) ) ) { wp_send_json_error( array( 'message' => 'به این برگه دسترسی ندارید.' ), 403 ); return; }
	if ( 'list-templates' === $op ) { $saved = get_option( JLUXE_BUILDER2_SAVED_BLOCKS_OPTION, array() ); wp_send_json_success( array( 'templates' => is_array( $saved ) ? array_values( $saved ) : array() ) ); return; }
	$doc = jluxe_builder2_parse_document( isset( $_POST['document'] ) ? wp_unslash( $_POST['document'] ) : null );
	if ( null === $doc ) { wp_send_json_error( array( 'message' => 'ساختار معتبر نیست؛ شناسه یکتا، حداکثر ۱۵۰ المان و عمق ۶ رعایت شود.' ), 400 ); return; }
	if ( ! isset( $doc['homepage'] ) ) { $doc = array( 'homepage' => $doc, 'chrome' => jluxe_visual_builder_get_chrome() ); }
	if ( 'save-template' === $op ) { $title = sanitize_text_field( is_string( $_POST['title'] ?? null ) ? wp_unslash( $_POST['title'] ) : '' ); $node = $doc['homepage']['sections'][0] ?? null; if ( '' === $title || ! is_array( $node ) ) { wp_send_json_error( array( 'message' => 'عنوان و ساختار المان برای ذخیره الزامی است.' ), 400 ); return; } $saved = get_option( JLUXE_BUILDER2_SAVED_BLOCKS_OPTION, array() ); $saved = is_array( $saved ) ? array_values( $saved ) : array(); if ( count( $saved ) >= 30 ) { wp_send_json_error( array( 'message' => 'حداکثر ۳۰ الگو قابل ذخیره است.' ), 400 ); return; } $item = array( 'id' => 'tpl-' . wp_generate_uuid4(), 'title' => function_exists( 'mb_substr' ) ? mb_substr( $title, 0, 80, 'UTF-8' ) : substr( $title, 0, 80 ), 'type' => sanitize_key( (string) ( $node['type'] ?? '' ) ), 'node' => $node, 'created_at' => time() ); array_unshift( $saved, $item ); update_option( JLUXE_BUILDER2_SAVED_BLOCKS_OPTION, $saved, false ); wp_send_json_success( array( 'template' => $item, 'templates' => $saved ) ); return; }
	if ( 'delete-template' === $op ) { $tid = sanitize_text_field( is_string( $_POST['template_id'] ?? null ) ? wp_unslash( $_POST['template_id'] ) : '' ); $saved = get_option( JLUXE_BUILDER2_SAVED_BLOCKS_OPTION, array() ); $saved = is_array( $saved ) ? array_values( array_filter( $saved, static function ( $item ) use ( $tid ): bool { return is_array( $item ) && ( $item['id'] ?? '' ) !== $tid; } ) ) : array(); update_option( JLUXE_BUILDER2_SAVED_BLOCKS_OPTION, $saved, false ); wp_send_json_success( array( 'templates' => $saved ) ); return; }

	if ( 'inspect' === $op ) {
		$node = $doc['homepage']['sections'][0] ?? null;
		if ( ! $node ) { wp_send_json_error( array( 'message' => 'المان انتخاب نشده است.' ), 400 ); return; }
		ob_start(); jluxe_render_homepage_section_editor( 0, $node, jluxe_visual_builder_section_types() ); $html = ob_get_clean();
		wp_send_json_success( array( 'html' => $html ) ); return;
	}
	if ( 'inspect-chrome' === $op ) { wp_send_json_success( array( 'chrome' => $doc['chrome'] ) ); return; }
	if ( 'validate' === $op ) { wp_send_json_success( $doc ); return; }
	if ( 'preview' === $op ) {
		$revision = wp_generate_uuid4();
		if ( $post_id > 0 ) {
			jluxe_visual_builder_store_live_preview( (int) get_current_user_id(), $revision, $doc['homepage'], array(), $post_id );
			$url = add_query_arg( array( 'jluxe_builder_preview' => 'live', 'jvb_nonce' => wp_create_nonce( 'jluxe_visual_builder_preview' ), 'jvb_revision' => $revision, 'jvb_post_id' => $post_id ), get_permalink( $post_id ) );
		} else {
			jluxe_visual_builder_store_live_preview( (int) get_current_user_id(), $revision, $doc['homepage'], $doc['chrome'] );
			$url = add_query_arg( array( 'jluxe_builder_preview' => 'live', 'jvb_nonce' => wp_create_nonce( 'jluxe_visual_builder_preview' ), 'jvb_revision' => $revision ), home_url( '/' ) );
		}
		wp_send_json_success( array( 'url' => esc_url_raw( $url ) ) ); return;
	}
	$base = is_string( $_POST['revision'] ?? null ) ? $_POST['revision'] : '';
	$expected_revision = $post_id > 0 ? jluxe_builder2_landing_revision( $post_id ) : jluxe_builder2_revision();
	if ( ! hash_equals( $expected_revision, $base ) ) { wp_send_json_error( array( 'message' => 'پیش‌نویس در تب یا توسط مدیر دیگر تغییر کرده؛ ابتدا خروجی پشتیبان بگیرید و صفحه را تازه کنید.' ), 409 ); return; }
	if ( $post_id > 0 ) {
		$landing_doc = $doc['homepage'];
		update_post_meta( $post_id, JLUXE_LANDING_BUILDER_DRAFT_META, $landing_doc );
		if ( 'publish' === $op ) { update_post_meta( $post_id, JLUXE_LANDING_BUILDER_LIVE_META, $landing_doc ); update_post_meta( $post_id, JLUXE_LANDING_BUILDER_ENABLED_META, '1' ); }
		wp_send_json_success( array( 'homepage' => $landing_doc, 'chrome' => array(), 'revision' => jluxe_builder2_landing_revision( $post_id ) ) ); return;
	}
	if ( 'publish' === $op ) {
		$live = jluxe_get_theme_settings( true );
		if ( ( $live['homepage'] ?? array() ) !== $doc['homepage'] ) { jluxe_update_settings_section( 'homepage', $doc['homepage'] ); }
		$live_chrome_source = array_intersect_key( $live, array_flip( array( 'announcement_bar', 'header', 'header_nav', 'footer' ) ) );
		$live_chrome = jluxe_visual_builder_sanitize_chrome( jluxe_visual_builder_sanitize_chrome( $live_chrome_source, $live ), $live );
		$changed_raw = is_string( $_POST['chrome_changed'] ?? null ) ? json_decode( wp_unslash( $_POST['chrome_changed'] ), true ) : null;
		$has_changed_list = is_array( $changed_raw );
		$changed_keys = $has_changed_list ? array_map( 'sanitize_key', array_filter( $changed_raw, 'is_string' ) ) : array();
		$changed_sections = $has_changed_list ? array_values( array_intersect( array( 'announcement_bar', 'header', 'header_nav', 'footer' ), $changed_keys ) ) : array();
		foreach ( array( 'announcement_bar', 'header', 'header_nav', 'footer' ) as $section ) {
			$changed = $has_changed_list ? in_array( $section, $changed_sections, true ) : ( jluxe_builder2_canonicalize( $live_chrome[ $section ] ) !== jluxe_builder2_canonicalize( $doc['chrome'][ $section ] ) );
			if ( $changed ) { jluxe_update_settings_section( $section, $doc['chrome'][ $section ] ); }
		}
	}
	jluxe_visual_builder_store_draft( $doc['homepage'], $doc['chrome'] );
	wp_send_json_success( array( 'homepage' => $doc['homepage'], 'chrome' => $doc['chrome'], 'revision' => jluxe_builder2_revision() ) );
}
add_action( 'wp_ajax_jluxe_builder2', 'jluxe_builder2_ajax' );

function jluxe_builder_preview_script_loader_tag( string $tag, string $handle, string $src = '' ): string {
	if ( 'jluxe-builder-preview' !== $handle || false !== strpos( $tag, 'data-no-optimize=' ) ) { return $tag; }
	return preg_replace( '/^<script\b/', '<script data-no-optimize="1" data-no-defer="1" data-litespeed-no-optimize="1"', $tag, 1 ) ?? $tag;
}
add_filter( 'script_loader_tag', 'jluxe_builder_preview_script_loader_tag', 10, 2 );

function jluxe_builder2_preview_bridge(): void {
	if ( ! jluxe_visual_builder_preview_request_is_authorized() ) { return; }
	if ( function_exists( 'show_admin_bar' ) ) { show_admin_bar( false ); }
	wp_enqueue_script( 'jluxe-builder-preview', JLUXE_THEME_URI . '/assets/js/builder-preview.js', array(), (string) filemtime( JLUXE_THEME_DIR . '/assets/js/builder-preview.js' ), false );
	$admin = admin_url();
	$origin = wp_parse_url( $admin, PHP_URL_SCHEME ) . '://' . wp_parse_url( $admin, PHP_URL_HOST ) . ( wp_parse_url( $admin, PHP_URL_PORT ) ? ':' . wp_parse_url( $admin, PHP_URL_PORT ) : '' );
	wp_localize_script( 'jluxe-builder-preview', 'jluxeBuilderPreview', array( 'parentOrigin' => $origin ) );
}
add_action( 'wp_enqueue_scripts', 'jluxe_builder2_preview_bridge', 30 );

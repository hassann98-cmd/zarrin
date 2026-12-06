<?php
/**
 * Keep uploaded ZIP packages available while WordPress renders overwrite prompts.
 *
 * WordPress creates a private attachment for an uploaded plugin/theme ZIP and
 * places that attachment ID in the Replace link. Preserve that exact attachment
 * when an upload hits `folder_exists`, and ignore repeat clicks that could submit
 * the same Replace link after the first request has already consumed the ZIP.
 */

defined( 'ABSPATH' ) || exit;

/** Remember the attachment created for this request's uploaded plugin/theme ZIP. */
function jluxe_track_uploaded_package( $attachment_id ): void {
	$upload_actions = array(
		'upload-theme'  => array( 'field' => 'themezip', 'type' => 'theme' ),
		'upload-plugin' => array( 'field' => 'pluginzip', 'type' => 'plugin' ),
	);
	$action         = $_GET['action'] ?? '';

	if ( ! isset( $upload_actions[ $action ] ) || empty( $_FILES[ $upload_actions[ $action ]['field'] ]['name'] ) ) {
		return;
	}

	$GLOBALS['jluxe_uploaded_package_id']   = absint( $attachment_id );
	$GLOBALS['jluxe_uploaded_package_type'] = $upload_actions[ $action ]['type'];
}
add_action( 'add_attachment', 'jluxe_track_uploaded_package' );

/** Mark the exact core overwrite-confirmation path before core cleanup runs. */
function jluxe_keep_uploaded_package_for_overwrite( $result, $hook_extra ) {
	$upload_types = array(
		'upload-theme'  => 'theme',
		'upload-plugin' => 'plugin',
	);
	$action       = $_GET['action'] ?? '';

	if (
		! isset( $upload_types[ $action ] ) ||
		! empty( $_GET['overwrite'] ) ||
		empty( $GLOBALS['jluxe_uploaded_package_id'] ) ||
		$upload_types[ $action ] !== ( $GLOBALS['jluxe_uploaded_package_type'] ?? '' ) ||
		! is_array( $hook_extra ) ||
		$upload_types[ $action ] !== ( $hook_extra['type'] ?? '' ) ||
		'install' !== ( $hook_extra['action'] ?? '' ) ||
		! is_wp_error( $result ) ||
		'folder_exists' !== $result->get_error_code()
	) {
		return $result;
	}

	$GLOBALS['jluxe_preserve_uploaded_package_for_overwrite'] = true;
	return $result;
}
add_filter( 'upgrader_install_package_result', 'jluxe_keep_uploaded_package_for_overwrite', 10, 2 );

/** Prevent core cleanup from deleting the package linked by the overwrite prompt. */
function jluxe_preserve_uploaded_package_attachment( $delete, $post, $force_delete ) {
	$upload_types = array(
		'upload-theme'  => 'theme',
		'upload-plugin' => 'plugin',
	);
	$action       = $_GET['action'] ?? '';

	if (
		empty( $GLOBALS['jluxe_preserve_uploaded_package_for_overwrite'] ) ||
		! isset( $upload_types[ $action ] ) ||
		! empty( $_GET['overwrite'] ) ||
		$upload_types[ $action ] !== ( $GLOBALS['jluxe_uploaded_package_type'] ?? '' ) ||
		! is_object( $post ) ||
		absint( $post->ID ?? 0 ) !== absint( $GLOBALS['jluxe_uploaded_package_id'] ?? 0 )
	) {
		return $delete;
	}

	// Returning the post short-circuits wp_delete_attachment() without touching
	// the ZIP. The next Replace or Cancel request performs normal cleanup.
	return $post;
}
add_filter( 'pre_delete_attachment', 'jluxe_preserve_uploaded_package_attachment', 10, 3 );

/** Prevent a fast double-click from submitting the same plugin/theme replacement twice. */
function jluxe_upload_overwrite_click_guard(): void {
	if ( ! in_array( $_GET['action'] ?? '', array( 'upload-theme', 'upload-plugin' ), true ) || ! empty( $_GET['overwrite'] ) ) {
		return;
	}
	?>
	<script id="jluxe-theme-overwrite-click-guard">
	(function(){
	  var locked = false;
	  document.addEventListener('click', function(event){
	    var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
	    if (!link) return;
	    var href = link.getAttribute('href') || '';
	    var text = (link.textContent || '').trim().toLowerCase();
	    if (!(/[?&]overwrite(?:=|&|$)/.test(href)) && !(/replace/.test(text) && /theme-install\.php|upload-theme|upload-plugin/.test(href))) return;
	    if (locked) { event.preventDefault(); event.stopImmediatePropagation(); return; }
	    locked = true;
	    link.setAttribute('aria-disabled', 'true');
	    link.setAttribute('data-jluxe-overwrite-locked', 'true');
	    link.style.pointerEvents = 'none';
	    link.style.opacity = '.65';
	  }, true);
	})();
	</script>
	<?php
}
add_action( 'admin_footer', 'jluxe_upload_overwrite_click_guard' );

/** Build a per-user, per-upload marker for a successfully completed replacement. */
function jluxe_theme_upload_completion_key( int $user_id, int $package_id ): string {
	return 'jluxe_theme_upload_done_' . absint( $user_id ) . '_' . absint( $package_id );
}

/** Build a private, per-user lock key for one overwrite request. */
function jluxe_theme_upload_lock_key( int $user_id, int $package_id ): string {
	return 'jluxe_theme_upload_lock_' . absint( $user_id ) . '_' . absint( $package_id );
}

/** Atomically claim an overwrite request before core constructs File_Upload_Upgrader. */
function jluxe_acquire_theme_upload_lock( int $user_id, int $package_id ): string {
	$key = jluxe_theme_upload_lock_key( $user_id, $package_id );
	$lock = array( 'token' => bin2hex( random_bytes( 16 ) ), 'created_at' => time() );
	if ( add_option( $key, $lock, '', false ) ) {
		return $lock['token'];
	}

	$existing = get_option( $key, array() );
	if ( is_array( $existing ) && (int) ( $existing['created_at'] ?? 0 ) < time() - 15 * MINUTE_IN_SECONDS ) {
		// Recover from a PHP worker killed before its shutdown cleanup ran.
		delete_option( $key );
		if ( add_option( $key, $lock, '', false ) ) {
			return $lock['token'];
		}
	}
	return '';
}

/** Release only the exact lock token owned by this request. */
function jluxe_release_theme_upload_lock( int $user_id, int $package_id, string $token ): void {
	$key = jluxe_theme_upload_lock_key( $user_id, $package_id );
	$lock = get_option( $key, array() );
	if ( is_array( $lock ) && isset( $lock['token'] ) && hash_equals( (string) $lock['token'], $token ) ) {
		delete_option( $key );
	}
}

/** Remember that this uploaded theme package was replaced successfully. */
function jluxe_record_completed_theme_upload_overwrite( $package, $theme_data, $type ): void {
	$action    = $_GET['action'] ?? '';
	$overwrite = $_GET['overwrite'] ?? '';
	$package_id = $_GET['package'] ?? 0;
	$user_id   = get_current_user_id();

	if (
		'theme' !== $type ||
		'upload-theme' !== $action ||
		! in_array( $overwrite, array( 'update-theme', 'downgrade-theme' ), true ) ||
		! is_scalar( $package_id ) ||
		! is_numeric( $package_id ) ||
		! $user_id ||
		! current_user_can( 'upload_themes' )
	) {
		return;
	}

	$package_id = absint( $package_id );
	if ( ! $package_id ) {
		return;
	}

	// The core action fires only after Theme_Upgrader::install() succeeds, and
	// before update.php cleans up the uploaded ZIP attachment.
	set_transient(
		jluxe_theme_upload_completion_key( $user_id, $package_id ),
		1,
		30 * MINUTE_IN_SECONDS
	);
}
add_action( 'upgrader_overwrote_package', 'jluxe_record_completed_theme_upload_overwrite', 10, 3 );

/** Check whether this user/package pair has a successful replacement marker. */
function jluxe_has_completed_theme_upload( $package_id, $user_id ): bool {
	$package_id = is_scalar( $package_id ) && is_numeric( $package_id ) ? absint( $package_id ) : 0;
	$user_id    = absint( $user_id );

	if ( ! $package_id || ! $user_id ) {
		return false;
	}

	// The marker is written only after a successful replacement. Do not require
	// the attachment to be gone: a duplicate can race between this marker and
	// File_Upload_Upgrader::cleanup().
	return (bool) get_transient( jluxe_theme_upload_completion_key( $user_id, $package_id ) );
}

/** Check whether a request carries a valid nonce for a completed replacement. */
function jluxe_is_completed_theme_upload_replay( $package_id, $user_id, $nonce ): bool {
	return is_scalar( $nonce ) &&
		wp_verify_nonce( (string) $nonce, 'theme-upload' ) &&
		jluxe_has_completed_theme_upload( $package_id, $user_id );
}

/**
 * Stop stale or concurrent uploaded-theme requests before core constructs
 * File_Upload_Upgrader, which otherwise dies when the ZIP attachment vanished.
 */
function jluxe_redirect_completed_theme_upload_replay(): void {
	if (
		'upload-theme' !== ( $_GET['action'] ?? '' ) ||
		! empty( $_FILES['themezip']['name'] ) ||
		! current_user_can( 'upload_themes' )
	) {
		return;
	}

	$package_id = $_GET['package'] ?? 0;
	if ( ! is_scalar( $package_id ) || ! is_numeric( $package_id ) || ! absint( $package_id ) ) {
		return;
	}
	$package_id = absint( $package_id );
	$user_id    = get_current_user_id();
	if ( ! $user_id ) {
		return;
	}

	// A successful replacement can finish while a duplicate/late browser request
	// still points at its old nonce. The per-user/package completion marker is
	// sufficient to make this read-only replay safe to redirect before core's
	// check_admin_referer() turns that stale request into wp_nonce_ays().
	if ( jluxe_has_completed_theme_upload( $package_id, $user_id ) ) {
		set_transient( 'jluxe_theme_upload_replay_notice_' . absint( $user_id ), 'completed', 5 * MINUTE_IN_SECONDS );
		wp_safe_redirect( add_query_arg( 'jluxe_theme_upload_replayed', '1', admin_url( 'themes.php' ) ) );
		exit;
	}

	$nonce = $_GET['_wpnonce'] ?? ( $_POST['_wpnonce'] ?? '' );
	if ( ! is_scalar( $nonce ) || ! wp_verify_nonce( (string) $nonce, 'theme-upload' ) ) {
		return;
	}

	if ( ! get_post( $package_id ) ) {
		// Do not falsely claim success when WordPress has no completion marker.
		// This also covers an attachment removed by another request or cleanup.
		set_transient( 'jluxe_theme_upload_replay_notice_' . absint( $user_id ), 'missing', 5 * MINUTE_IN_SECONDS );
		wp_safe_redirect( add_query_arg( 'jluxe_theme_upload_status', 'missing', admin_url( 'themes.php' ) ) );
		exit;
	}

	$overwrite = $_GET['overwrite'] ?? '';
	if ( ! in_array( $overwrite, array( 'update-theme', 'downgrade-theme' ), true ) ) {
		return;
	}

	$lock_token = jluxe_acquire_theme_upload_lock( $user_id, $package_id );
	if ( '' === $lock_token ) {
		set_transient( 'jluxe_theme_upload_replay_notice_' . absint( $user_id ), 'in_progress', 5 * MINUTE_IN_SECONDS );
		wp_safe_redirect( add_query_arg( 'jluxe_theme_upload_status', 'in_progress', admin_url( 'themes.php' ) ) );
		exit;
	}

	// Release the request lock on both success and failure. Successful requests
	// have a separate completion marker to make later replays idempotent.
	register_shutdown_function( 'jluxe_release_theme_upload_lock', $user_id, $package_id, $lock_token );
}
add_action( 'admin_init', 'jluxe_redirect_completed_theme_upload_replay', 0 );

/** Explain whether a stale request was completed, is in flight, or needs re-upload. */
function jluxe_theme_upload_replay_admin_notice(): void {
	$user_id = get_current_user_id();
	$requested_status = '1' === ( $_GET['jluxe_theme_upload_replayed'] ?? '' )
		? 'completed'
		: sanitize_key( $_GET['jluxe_theme_upload_status'] ?? '' );
	if (
		! in_array( $requested_status, array( 'completed', 'in_progress', 'missing' ), true ) ||
		! $user_id ||
		! current_user_can( 'upload_themes' )
	) {
		return;
	}

	$notice_key = 'jluxe_theme_upload_replay_notice_' . absint( $user_id );
	if ( $requested_status !== get_transient( $notice_key ) ) {
		return;
	}
	delete_transient( $notice_key );

	if ( 'completed' === $requested_status ) {
		echo '<div class="notice notice-success is-dismissible"><p>' . esc_html__( 'پوسته قبلاً با موفقیت جایگزین شده بود؛ درخواست تکراری نادیده گرفته شد.', 'jluxe' ) . '</p></div>';
	} elseif ( 'in_progress' === $requested_status ) {
		echo '<div class="notice notice-info is-dismissible"><p>' . esc_html__( 'درخواست جایگزینی این فایل در حال پردازش است؛ درخواست تکراری اجرا نشد. وضعیت پوسته را در همین صفحه بررسی کنید.', 'jluxe' ) . '</p></div>';
	} else {
		echo '<div class="notice notice-warning is-dismissible"><p>' . esc_html__( 'فایل ZIP این درخواست دیگر در دسترس نیست. فهرست پوسته‌ها را بررسی کنید؛ اگر نسخهٔ تازه نصب نشده، فایل را دوباره بارگذاری کنید.', 'jluxe' ) . '</p></div>';
	}
}
add_action( 'admin_notices', 'jluxe_theme_upload_replay_admin_notice' );

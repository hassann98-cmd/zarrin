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

/** Check whether a missing package belongs to a recently completed replacement. */
function jluxe_is_completed_theme_upload_replay( $package_id, $user_id, $nonce ): bool {
	$package_id = is_scalar( $package_id ) && is_numeric( $package_id ) ? absint( $package_id ) : 0;
	$user_id    = absint( $user_id );

	if ( ! $package_id || ! $user_id || ! is_scalar( $nonce ) || ! wp_verify_nonce( (string) $nonce, 'theme-upload' ) ) {
		return false;
	}

	return ! get_post( $package_id ) && (bool) get_transient( jluxe_theme_upload_completion_key( $user_id, $package_id ) );
}

/** Stop a stale duplicate Replace request before core displays its generic file error. */
function jluxe_redirect_completed_theme_upload_replay(): void {
	$action     = $_GET['action'] ?? '';
	$overwrite  = $_GET['overwrite'] ?? '';
	$package_id = $_GET['package'] ?? 0;

	if (
		'upload-theme' !== $action ||
		! in_array( $overwrite, array( 'update-theme', 'downgrade-theme' ), true ) ||
		! empty( $_FILES['themezip']['name'] ) ||
		! current_user_can( 'upload_themes' )
	) {
		return;
	}

	$nonce   = $_REQUEST['_wpnonce'] ?? '';
	$user_id = get_current_user_id();
	if ( ! jluxe_is_completed_theme_upload_replay( $package_id, $user_id, $nonce ) ) {
		return;
	}

	set_transient( 'jluxe_theme_upload_replay_notice_' . absint( $user_id ), 1, 5 * MINUTE_IN_SECONDS );
	wp_safe_redirect( add_query_arg( 'jluxe_theme_upload_replayed', '1', admin_url( 'themes.php' ) ) );
	exit;
}
add_action( 'admin_init', 'jluxe_redirect_completed_theme_upload_replay' );

/** Explain why a duplicate request was redirected instead of showing a failure. */
function jluxe_theme_upload_replay_admin_notice(): void {
	$user_id = get_current_user_id();
	if (
		'1' !== ( $_GET['jluxe_theme_upload_replayed'] ?? '' ) ||
		! $user_id ||
		! current_user_can( 'upload_themes' )
	) {
		return;
	}

	$notice_key = 'jluxe_theme_upload_replay_notice_' . absint( $user_id );
	if ( ! get_transient( $notice_key ) ) {
		return;
	}

	delete_transient( $notice_key );
	echo '<div class="notice notice-success is-dismissible"><p>' . esc_html__( 'پوسته قبلاً با موفقیت جایگزین شده بود؛ درخواست تکراری نادیده گرفته شد.', 'jluxe' ) . '</p></div>';
}
add_action( 'admin_notices', 'jluxe_theme_upload_replay_admin_notice' );

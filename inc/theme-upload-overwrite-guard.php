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

/** Return the capability, nonce, overwrite modes, and clean landing page for a package upload. */
function jluxe_upload_overwrite_config( string $action ): array {
	$config = array(
		'upload-theme'  => array( 'type' => 'theme', 'field' => 'themezip', 'capability' => 'upload_themes', 'nonce' => 'theme-upload', 'overwrites' => array( 'update-theme', 'downgrade-theme' ), 'page' => 'themes.php' ),
		'upload-plugin' => array( 'type' => 'plugin', 'field' => 'pluginzip', 'capability' => 'upload_plugins', 'nonce' => 'plugin-upload', 'overwrites' => array( 'update-plugin', 'downgrade-plugin' ), 'page' => 'plugins.php' ),
	);
	return $config[ $action ] ?? array();
}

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
	  function getOverwriteLink(event) {
	    var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
	    if (!link) return null;
	    var href = link.getAttribute('href') || '';
	    var text = (link.textContent || '').trim().toLowerCase();
	    return (/[?&]overwrite(?:=|&|$)/.test(href) || (/(replace|جایگزین)/.test(text) && /theme-install\.php|upload-theme|upload-plugin/.test(href))) ? link : null;
	  }
	  function lock(link) {
	    link.setAttribute('aria-disabled', 'true');
	    link.setAttribute('data-jluxe-overwrite-locked', 'true');
	    link.style.pointerEvents = 'none';
	    link.style.opacity = '.65';
	  }
	  document.addEventListener('click', function(event){
	    var link = getOverwriteLink(event);
	    if (!link) return;
	    if (link.getAttribute('data-jluxe-overwrite-locked') === 'true') {
	      if (event.detail === 0 && link.getAttribute('data-jluxe-keyboard-click-pending') === 'true') { link.removeAttribute('data-jluxe-keyboard-click-pending'); return; }
	      event.preventDefault(); event.stopImmediatePropagation(); return;
	    }
	    lock(link);
	  }, true);
	  document.addEventListener('auxclick', function(event){
	    var link = getOverwriteLink(event);
	    if (!link) return;
	    if (link.getAttribute('data-jluxe-overwrite-locked') === 'true') {
	      event.preventDefault(); event.stopImmediatePropagation(); return;
	    }
	    lock(link);
	  }, true);
	  document.addEventListener('keydown', function(event){
	    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
	    var link = getOverwriteLink(event);
	    if (!link) return;
	    if (link.getAttribute('data-jluxe-overwrite-locked') === 'true') {
	      event.preventDefault(); event.stopImmediatePropagation(); return;
	    }
	    lock(link);
	    link.setAttribute('data-jluxe-keyboard-click-pending', 'true');
	  }, true);
	})();
	</script>
	<?php
}
add_action( 'admin_footer', 'jluxe_upload_overwrite_click_guard' );

/** Build a per-user, per-upload marker for a successfully completed replacement. */
function jluxe_theme_upload_completion_key( int $user_id, int $package_id, string $type = 'theme' ): string {
	$prefix = 'plugin' === $type ? 'jluxe_plugin_upload_done_' : 'jluxe_theme_upload_done_';
	return $prefix . absint( $user_id ) . '_' . absint( $package_id );
}

/** Build a private, per-user lock key for one overwrite request. */
function jluxe_theme_upload_lock_key( int $user_id, int $package_id, string $type = 'theme' ): string {
	$prefix = 'plugin' === $type ? 'jluxe_plugin_upload_lock_' : 'jluxe_theme_upload_lock_';
	return $prefix . absint( $user_id ) . '_' . absint( $package_id );
}

/** Atomically claim an overwrite request before core constructs File_Upload_Upgrader. */
function jluxe_acquire_theme_upload_lock( int $user_id, int $package_id, string $type = 'theme' ): string {
	$key = jluxe_theme_upload_lock_key( $user_id, $package_id, $type );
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
function jluxe_release_theme_upload_lock( int $user_id, int $package_id, string $token, string $type = 'theme' ): void {
	$key = jluxe_theme_upload_lock_key( $user_id, $package_id, $type );
	$lock = get_option( $key, array() );
	if ( is_array( $lock ) && isset( $lock['token'] ) && hash_equals( (string) $lock['token'], $token ) ) {
		delete_option( $key );
	}
}

/** Remember that this uploaded theme package was replaced successfully. */
function jluxe_record_completed_theme_upload_overwrite( $package, $theme_data, $type ): void {
	$action     = $_GET['action'] ?? '';
	$overwrite  = $_GET['overwrite'] ?? '';
	$package_id = $_GET['package'] ?? 0;
	$user_id    = get_current_user_id();
	$config     = jluxe_upload_overwrite_config( is_scalar( $action ) ? (string) $action : '' );

	if (
		empty( $config ) ||
		$config['type'] !== $type ||
		! in_array( $overwrite, $config['overwrites'], true ) ||
		! is_scalar( $package_id ) ||
		! is_numeric( $package_id ) ||
		! $user_id ||
		! current_user_can( $config['capability'] )
	) {
		return;
	}

	$package_id = absint( $package_id );
	if ( ! $package_id ) {
		return;
	}

	// The core action fires only after Theme_Upgrader::install() succeeds, and
	// before update.php cleans up the uploaded ZIP attachment. Options persist
	// across object-cache flushes; autoload is disabled because this is ephemeral.
	update_option(
		jluxe_theme_upload_completion_key( $user_id, $package_id, $config['type'] ),
		time() + 30 * MINUTE_IN_SECONDS,
		false
	);
}
add_action( 'upgrader_overwrote_package', 'jluxe_record_completed_theme_upload_overwrite', 10, 3 );

/** Check the durable success marker and remove it after its expiry. */
function jluxe_has_completed_theme_upload_marker( int $user_id, int $package_id, string $type = 'theme' ): bool {
	$user_id   = absint( $user_id );
	$package_id = absint( $package_id );
	if ( ! $user_id || ! $package_id ) {
		return false;
	}

	$key       = jluxe_theme_upload_completion_key( $user_id, $package_id, $type );
	$expires_at = get_option( $key, 0 );
	if ( ! is_numeric( $expires_at ) || (int) $expires_at <= time() ) {
		if ( false !== $expires_at && 0 !== $expires_at && '0' !== $expires_at ) {
			delete_option( $key );
		}
		return false;
	}
	return true;
}

/** Read a valid completion marker without any writes (used before nonce checks). */
function jluxe_completed_theme_upload_marker_is_current( int $user_id, int $package_id, string $type = 'theme' ): bool {
	if ( ! absint( $user_id ) || ! absint( $package_id ) ) {
		return false;
	}
	$expires_at = get_option( jluxe_theme_upload_completion_key( $user_id, $package_id, $type ), 0 );
	return is_numeric( $expires_at ) && (int) $expires_at > time();
}

/** Compatibility wrapper for the established package-first replay helper. */
function jluxe_has_completed_theme_upload( $package_id, $user_id, string $type = 'theme' ): bool {
	return is_scalar( $package_id ) && is_numeric( $package_id ) &&
		jluxe_has_completed_theme_upload_marker( absint( $user_id ), absint( $package_id ), $type );
}

/** Check whether a request carries a valid nonce for a completed replacement. */
function jluxe_is_completed_theme_upload_replay( $package_id, $user_id, $nonce, string $nonce_action = 'theme-upload', string $type = 'theme' ): bool {
	return is_scalar( $nonce ) &&
		wp_verify_nonce( (string) $nonce, $nonce_action ) &&
		jluxe_has_completed_theme_upload( $package_id, $user_id, $type );
}

/** Disable intermediary/page caching on WordPress package-upload admin screens. */
function jluxe_disable_theme_upload_page_cache(): void {
	$action = $_GET['action'] ?? '';
	if (
		( 'upload-theme' === $action && current_user_can( 'upload_themes' ) ) ||
		( 'upload-plugin' === $action && current_user_can( 'upload_plugins' ) )
	) {
		if ( ! defined( 'DONOTCACHEPAGE' ) ) {
			define( 'DONOTCACHEPAGE', true );
		}
		if ( function_exists( 'nocache_headers' ) && ! headers_sent() ) {
			nocache_headers();
		}
	}
}
add_action( 'admin_init', 'jluxe_disable_theme_upload_page_cache', -1 );

/** Test whether a per-upload replacement lock is still within its lease. */
function jluxe_is_theme_upload_lock_active( int $user_id, int $package_id, string $type = 'theme' ): bool {
	$lock = get_option( jluxe_theme_upload_lock_key( $user_id, $package_id, $type ), array() );
	return is_array( $lock ) &&
		is_numeric( $lock['created_at'] ?? null ) &&
		(int) $lock['created_at'] >= time() - 15 * MINUTE_IN_SECONDS;
}

/** Store a package-bound notice for paths that already passed nonce validation. */
function jluxe_set_theme_upload_replay_notice( int $user_id, int $package_id, string $status ): void {
	set_transient(
		'jluxe_theme_upload_replay_notice_' . absint( $user_id ),
		array( 'status' => $status, 'package_id' => absint( $package_id ) ),
		5 * MINUTE_IN_SECONDS
	);
}

/** Detect browser background-navigation requests that must never run an overwrite GET. */
function jluxe_is_theme_upload_prefetch_request(): bool {
	foreach ( array( 'HTTP_SEC_PURPOSE', 'HTTP_PURPOSE', 'HTTP_X_MOZ' ) as $header ) {
		$value = $_SERVER[ $header ] ?? '';
		if ( is_scalar( $value ) && preg_match( '/(?:prefetch|prerender)/i', (string) $value ) ) return true;
	}
	return false;
}

/**
 * Stop stale, concurrent, or browser-prefetched uploaded-theme requests before
 * core constructs File_Upload_Upgrader, which otherwise dies when the ZIP attachment vanished.
 */
function jluxe_redirect_completed_theme_upload_replay(): void {
	$action = $_GET['action'] ?? '';
	$config = is_scalar( $action ) ? jluxe_upload_overwrite_config( (string) $action ) : array();
	if ( empty( $config ) ) {
		return;
	}
	$overwrite = $_GET['overwrite'] ?? '';
	if ( ! in_array( $overwrite, $config['overwrites'], true ) ) {
		return;
	}
	if ( jluxe_is_theme_upload_prefetch_request() ) {
		status_header( 403 );
		exit;
	}
	if ( ! empty( $_FILES[ $config['field'] ]['name'] ) || ! current_user_can( $config['capability'] ) ) {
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
	$destination = admin_url( $config['page'] );
	$type_args   = array( 'jluxe_upload_type' => $config['type'], 'jluxe_pkg' => $package_id );

	// These branches are read-only and idempotent: only a durable successful
	// completion marker or an unexpired lock permits a redirect before nonce
	// validation. Neither branch can install, delete, or change package state.
	if ( jluxe_completed_theme_upload_marker_is_current( $user_id, $package_id, $config['type'] ) ) {
		$type_args['jluxe_theme_upload_replayed'] = '1';
		wp_safe_redirect( add_query_arg( $type_args, $destination ) );
		exit;
	}
	if ( jluxe_is_theme_upload_lock_active( $user_id, $package_id, $config['type'] ) ) {
		$type_args['jluxe_theme_upload_status'] = 'in_progress';
		wp_safe_redirect( add_query_arg( $type_args, $destination ) );
		exit;
	}

	$nonce = $_GET['_wpnonce'] ?? ( $_POST['_wpnonce'] ?? '' );
	if ( ! is_scalar( $nonce ) || ! wp_verify_nonce( (string) $nonce, $config['nonce'] ) ) {
		return;
	}

	if ( ! get_post( $package_id ) ) {
		// Do not falsely claim success when WordPress has no completion marker.
		// This also covers an attachment removed by another request or cleanup.
		jluxe_set_theme_upload_replay_notice( $user_id, $package_id, 'missing' );
		$type_args['jluxe_theme_upload_status'] = 'missing';
		wp_safe_redirect( add_query_arg( $type_args, $destination ) );
		exit;
	}

	$lock_token = jluxe_acquire_theme_upload_lock( $user_id, $package_id, $config['type'] );
	if ( '' === $lock_token ) {
		// A concurrent lock can win between the read above and this atomic claim.
		$type_args['jluxe_theme_upload_status'] = 'in_progress';
		wp_safe_redirect( add_query_arg( $type_args, $destination ) );
		exit;
	}

	// Release the request lock on both success and failure. Successful requests
	// have a separate completion marker to make later replays idempotent.
	register_shutdown_function( 'jluxe_release_theme_upload_lock', $user_id, $package_id, $lock_token, $config['type'] );
}
add_action( 'admin_init', 'jluxe_redirect_completed_theme_upload_replay', 0 );

/** Explain a replay only when its package-bound server state still validates. */
function jluxe_theme_upload_replay_admin_notice(): void {
	$user_id          = get_current_user_id();
	$raw_status       = $_GET['jluxe_theme_upload_status'] ?? '';
	$requested_status = '1' === ( $_GET['jluxe_theme_upload_replayed'] ?? '' )
		? 'completed'
		: ( is_scalar( $raw_status ) ? sanitize_key( (string) $raw_status ) : '' );
	$package_id = $_GET['jluxe_pkg'] ?? 0;
	$type       = ( $_GET['jluxe_upload_type'] ?? 'theme' ) === 'plugin' ? 'plugin' : 'theme';
	$config     = jluxe_upload_overwrite_config( 'upload-' . $type );
	if (
		! in_array( $requested_status, array( 'completed', 'in_progress', 'missing' ), true ) ||
		! $user_id ||
		! current_user_can( $config['capability'] ) ||
		! is_scalar( $package_id ) ||
		! is_numeric( $package_id ) ||
		! absint( $package_id )
	) {
		return;
	}
	$package_id = absint( $package_id );

	$notice_key = 'jluxe_theme_upload_replay_notice_' . absint( $user_id );
	$notice     = get_transient( $notice_key );
	$transient_matches = is_array( $notice ) &&
		$requested_status === ( $notice['status'] ?? '' ) &&
		$package_id === absint( $notice['package_id'] ?? 0 );
	$completed = jluxe_has_completed_theme_upload_marker( $user_id, $package_id, $type );
	$lock_active = jluxe_is_theme_upload_lock_active( $user_id, $package_id, $type );

	if ( 'completed' === $requested_status && ! $completed && ! $transient_matches ) {
		return;
	}
	if ( 'in_progress' === $requested_status && ! $lock_active && ! $completed && ! $transient_matches ) {
		return;
	}
	if ( 'missing' === $requested_status && ! $transient_matches ) {
		return;
	}
	if ( $transient_matches ) {
		delete_transient( $notice_key );
	}
	// A request that was in progress may have completed before this notice page
	// rendered; report the durable success rather than a stale in-progress state.
	if ( 'in_progress' === $requested_status && $completed && ! $lock_active ) {
		$requested_status = 'completed';
	}

	if ( 'completed' === $requested_status ) {
		$message = 'plugin' === $type
			? 'افزونه با موفقیت نصب و جایگزین شد (درخواست تکراری مرورگر به‌صورت خودکار مهار شد).'
			: 'پوسته با موفقیت نصب و جایگزین شد (درخواست تکراری مرورگر به‌صورت خودکار مهار شد).';
		echo '<div class="notice notice-success is-dismissible"><p>' . esc_html__( $message, 'jluxe' ) . '</p></div>';
	} elseif ( 'in_progress' === $requested_status ) {
		$message = 'plugin' === $type
			? 'درخواست جایگزینی این افزونه در حال پردازش است؛ درخواست تکراری اجرا نشد. وضعیت را در همین صفحه بررسی کنید.'
			: 'درخواست جایگزینی این فایل در حال پردازش است؛ درخواست تکراری اجرا نشد. وضعیت پوسته را در همین صفحه بررسی کنید.';
		echo '<div class="notice notice-info is-dismissible"><p>' . esc_html( $message ) . '</p></div>';
	} else {
		$message = 'plugin' === $type
			? 'فایل ZIP این درخواست دیگر در دسترس نیست. فهرست افزونه‌ها را بررسی کنید؛ اگر نسخهٔ تازه نصب نشده، فایل را دوباره بارگذاری کنید.'
			: 'فایل ZIP این درخواست دیگر در دسترس نیست. فهرست پوسته‌ها را بررسی کنید؛ اگر نسخهٔ تازه نصب نشده، فایل را دوباره بارگذاری کنید.';
		echo '<div class="notice notice-warning is-dismissible"><p>' . esc_html( $message ) . '</p></div>';
	}
}
add_action( 'admin_notices', 'jluxe_theme_upload_replay_admin_notice' );

/** Remove a completed upload/overwrite URL from browser history and refreshes. */
function jluxe_clean_completed_theme_upload_url(): void {
	$action    = $_GET['action'] ?? '';
	$config    = is_scalar( $action ) ? jluxe_upload_overwrite_config( (string) $action ) : array();
	$package_id = $_GET['package'] ?? 0;
	$user_id   = get_current_user_id();
	if (
		empty( $config ) ||
		! in_array( $_GET['overwrite'] ?? '', $config['overwrites'], true ) ||
		! current_user_can( $config['capability'] ) ||
		! $user_id ||
		! is_scalar( $package_id ) ||
		! is_numeric( $package_id ) ||
		! jluxe_has_completed_theme_upload_marker( $user_id, absint( $package_id ), $config['type'] )
	) {
		return;
	}
	$clean_url = wp_json_encode( admin_url( $config['page'] ) );
	if ( false === $clean_url ) {
		return;
	}
	echo '<script>window.history.replaceState(null, "", ' . $clean_url . ');</script>';
}
add_action( 'admin_footer', 'jluxe_clean_completed_theme_upload_url', 99 );

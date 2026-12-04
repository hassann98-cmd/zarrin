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

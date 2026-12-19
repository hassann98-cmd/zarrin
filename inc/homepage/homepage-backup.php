<?php
defined( 'ABSPATH' ) || exit;

/**
 * One-click, checksummed snapshot of the active homepage layout option.
 * This deliberately stores the raw option value (not the defaults or a sanitized
 * re-save), so restoration is byte-for-byte at the PHP value level.
 */
function jluxe_homepage_layout_backup_option(): string {
	return 'jluxe_homepage_layout_backup_v1';
}

function jluxe_homepage_layout_backup_checksum( $value ): string {
	return hash( 'sha256', serialize( $value ) );
}

function jluxe_homepage_layout_backup_is_valid( $backup ): bool {
	return is_array( $backup ) &&
		JLUXE_SETTINGS_OPTION === ( $backup['option_name'] ?? '' ) &&
		get_current_blog_id() === (int) ( $backup['blog_id'] ?? 0 ) &&
		array_key_exists( 'value', $backup ) &&
		isset( $backup['checksum'] ) &&
		hash_equals( (string) $backup['checksum'], jluxe_homepage_layout_backup_checksum( $backup['value'] ) );
}

function jluxe_save_homepage_layout_backup_snapshot(): void {
	$missing = '__jluxe_homepage_option_missing__';
	$current = get_option( JLUXE_SETTINGS_OPTION, $missing );
	$exists  = $missing !== $current;
	$value   = $exists ? $current : null;
	$backup  = array(
		'label'       => 'بکاپ چیدمان قبلی (قبل از بازطراحی)',
		'option_name' => JLUXE_SETTINGS_OPTION,
		'exists'      => $exists,
		'value'       => $value,
		'checksum'    => jluxe_homepage_layout_backup_checksum( $value ),
		'created_at'  => current_time( 'mysql' ),
		'created_by'  => get_current_user_id(),
		'blog_id'     => get_current_blog_id(),
	);
	update_option( jluxe_homepage_layout_backup_option(), $backup, false );
}

function jluxe_handle_homepage_layout_backup_action(): ?string {
	$action = isset( $_POST['jluxe_homepage_backup_action'] )
		? sanitize_key( wp_unslash( $_POST['jluxe_homepage_backup_action'] ) )
		: '';
	if ( ! in_array( $action, array( 'save', 'restore', 'apply_redesign', 'apply_preset' ), true ) ) {
		return null;
	}
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( 'دسترسی غیرمجاز.' );
	}
	$nonce = isset( $_POST['jluxe_homepage_backup_nonce'] )
		? sanitize_text_field( wp_unslash( $_POST['jluxe_homepage_backup_nonce'] ) )
		: '';
	if ( ! wp_verify_nonce( $nonce, 'jluxe_homepage_layout_backup' ) ) {
		return 'error';
	}

	$backup_key = jluxe_homepage_layout_backup_option();
	if ( 'save' === $action ) {
		jluxe_save_homepage_layout_backup_snapshot();
		return 'homepage_backup_saved';
	}

	$backup = get_option( $backup_key, null );
	if ( in_array( $action, array( 'apply_redesign', 'apply_preset' ), true ) ) {
		if ( null === $backup ) {
			// First activation automatically captures the existing active layout.
			jluxe_save_homepage_layout_backup_snapshot();
			$backup = get_option( $backup_key, null );
		}
		if ( ! jluxe_homepage_layout_backup_is_valid( $backup ) ) {
			return 'error';
		}
		$preset_id = isset( $_POST['jluxe_homepage_preset_id'] )
			? sanitize_key( wp_unslash( $_POST['jluxe_homepage_preset_id'] ) )
			: 'default_redesign';
		$preset    = jluxe_get_homepage_layout_presets( $preset_id );
		if ( empty( $preset['homepage']['sections'] ) ) {
			return 'error';
		}
		$defaults = jluxe_theme_settings_defaults();
		$clean_homepage = jluxe_sanitize_homepage( $preset['homepage'], $defaults['homepage'] );
		jluxe_update_settings_section( 'homepage', $clean_homepage );
		return 'homepage_preset_applied';
	}

	if ( ! jluxe_homepage_layout_backup_is_valid( $backup ) ) {
		return 'error';
	}

	if ( ! empty( $backup['exists'] ) ) {
		update_option( JLUXE_SETTINGS_OPTION, $backup['value'], false );
	} else {
		delete_option( JLUXE_SETTINGS_OPTION );
	}
	wp_cache_delete( 'alloptions', 'options' );
	wp_cache_delete( JLUXE_SETTINGS_OPTION, 'options' );
	update_option( 'jluxe_theme_settings_updated_at', current_time( 'mysql' ), false );
	jluxe_get_theme_settings( true );
	if ( function_exists( 'jluxe_sync_homepage_banner_exclusions' ) ) {
		$homepage = is_array( $backup['value'] ?? null ) ? ( $backup['value']['homepage'] ?? array() ) : array();
		jluxe_sync_homepage_banner_exclusions( $homepage['sections'] ?? array() );
	}
	return 'homepage_backup_restored';
}

function jluxe_render_homepage_layout_backup_controls(): void {
	$backup  = get_option( jluxe_homepage_layout_backup_option(), array() );
	$valid   = jluxe_homepage_layout_backup_is_valid( $backup );
	$catalog = function_exists( 'jluxe_get_homepage_layout_presets_catalog' ) ? jluxe_get_homepage_layout_presets_catalog() : array();
	?>
	<section class="notice notice-info" style="padding:12px 16px;margin:12px 0 18px" aria-labelledby="jluxe-homepage-backup-title">
		<h2 id="jluxe-homepage-backup-title" style="margin:4px 0 8px">پشتیبانِ چیدمان صفحهٔ اصلی</h2>
		<p>چیدمان فعلی و شناسهٔ تصاویرش در همین تنظیمات پوسته حفظ می‌شود. پیش از اعمال هر مدل پیشنهادی، اگر بکاپ نداشته باشید نسخهٔ فعلی خودکار ذخیره می‌شود و با یک کلیک قابل بازیابی است.</p>
		<?php if ( $valid ) : ?>
			<p><strong><?php echo esc_html( (string) ( $backup['label'] ?? 'بکاپ چیدمان' ) ); ?></strong>
				<?php if ( ! empty( $backup['created_at'] ) ) : ?> — زمان ثبت: <code><?php echo esc_html( (string) $backup['created_at'] ); ?></code><?php endif; ?>
			</p>
		<?php else : ?>
			<p><strong>هنوز بکاپی ثبت نشده است.</strong> برای اطمینان بیشتر، ابتدا یک بکاپ دستی هم می‌توانید ثبت کنید.</p>
		<?php endif; ?>
		<div style="display:flex;gap:8px;flex-wrap:wrap">
			<form method="post" onsubmit="return confirm('یک نسخهٔ تازه از تنظیمات فعال صفحهٔ اصلی ذخیره شود؟');">
				<?php wp_nonce_field( 'jluxe_homepage_layout_backup', 'jluxe_homepage_backup_nonce' ); ?>
				<button class="button" type="submit" name="jluxe_homepage_backup_action" value="save">ثبت/به‌روزرسانی بکاپِ چیدمان فعلی</button>
			</form>
			<?php if ( $valid ) : ?>
				<form method="post" onsubmit="return confirm('چیدمان صفحهٔ اصلی با نسخهٔ بکاپ جایگزین شود؟ این کار قابل بازگردانی نیست مگر بکاپ تازه‌ای بسازید.');">
					<?php wp_nonce_field( 'jluxe_homepage_layout_backup', 'jluxe_homepage_backup_nonce' ); ?>
					<button class="button" type="submit" name="jluxe_homepage_backup_action" value="restore">بازیابی یک‌کلیکی همین بکاپ</button>
				</form>
			<?php endif; ?>
		</div>
	</section>

	<?php if ( ! empty( $catalog ) ) : ?>
		<details class="jluxe-preset-gallery-wrap" open>
			<summary class="jluxe-preset-gallery-summary">
				<span><strong>مدل‌های چیدمان پیشنهادی با پیش‌نمایش</strong> — ۴ ساختار استاندارد و آماده برای فروشگاه جهیزیه (با بکاپ خودکار و بدون تصاویر ساختگی)</span>
			</summary>
			<div class="jluxe-preset-gallery">
				<?php foreach ( $catalog as $preset_id => $preset ) :
					$active_count = count( array_filter( (array) ( $preset['homepage']['sections'] ?? array() ), static fn( $s ) => ! empty( $s['enabled'] ) ) );
					?>
					<article class="jluxe-preset-card">
						<div class="jluxe-preset-wireframe" aria-hidden="true">
							<div class="jluxe-preset-chrome"><span></span><span></span><span></span></div>
							<div class="jluxe-preset-blocks">
								<?php foreach ( (array) ( $preset['preview'] ?? array() ) as $block ) :
									$bkind = sanitize_key( (string) ( $block['kind'] ?? 'carousel' ) );
									$cls   = 'jluxe-pw-block jluxe-pw-block--' . $bkind . ( ! empty( $block['accent'] ) ? ' is-accent' : '' ) . ( ! empty( $block['dark'] ) ? ' is-dark' : '' );
									?>
									<div class="<?php echo esc_attr( $cls ); ?>"><span><?php echo esc_html( (string) ( $block['label'] ?? '' ) ); ?></span></div>
								<?php endforeach; ?>
							</div>
						</div>
						<div class="jluxe-preset-body">
							<div class="jluxe-preset-meta">
								<span class="jluxe-preset-badge"><?php echo esc_html( (string) ( $preset['badge'] ?? '' ) ); ?></span>
								<span class="jluxe-preset-count"><?php echo esc_html( jluxe_fa_digits( (string) $active_count ) ); ?> سکشن فعال</span>
							</div>
							<h3><?php echo esc_html( (string) ( $preset['label'] ?? '' ) ); ?></h3>
							<p class="jluxe-preset-audience"><?php echo esc_html( (string) ( $preset['audience'] ?? '' ) ); ?></p>
							<p class="jluxe-preset-desc"><?php echo esc_html( (string) ( $preset['description'] ?? '' ) ); ?></p>
							<form method="post" class="jluxe-preset-form" onsubmit="return confirm('چیدمان «<?php echo esc_js( (string) ( $preset['label'] ?? '' ) ); ?>» اعمال شود؟ اگر هنوز بکاپ ندارید، نسخهٔ فعلی پیش از اعمال خودکار ذخیره می‌شود.');">
								<?php wp_nonce_field( 'jluxe_homepage_layout_backup', 'jluxe_homepage_backup_nonce' ); ?>
								<input type="hidden" name="jluxe_homepage_preset_id" value="<?php echo esc_attr( (string) $preset_id ); ?>" />
								<button class="button button-primary" type="submit" name="jluxe_homepage_backup_action" value="apply_preset">اعمال این چیدمان (با بکاپ خودکار)</button>
							</form>
						</div>
					</article>
				<?php endforeach; ?>
			</div>
		</details>
	<?php endif; ?>
	<?php
}

<?php
/**
 * فرم جزئیات حساب کاربری — هماهنگ با ورود پیامکی بدون ایمیل اجباری.
 *
 * @see woocommerce/templates/myaccount/form-edit-account.php
 * @version 11.0.0
 */

defined( 'ABSPATH' ) || exit;

$jluxe_otp_profile = function_exists( 'jluxe_user_has_otp_only_profile' ) && jluxe_user_has_otp_only_profile( $user );

do_action( 'woocommerce_before_edit_account_form' );
?>

<form class="woocommerce-EditAccountForm edit-account jluxe-account-edit-form flex flex-col gap-5 rounded-2xl border border-border bg-surface p-4 sm:p-6" action="" method="post" <?php do_action( 'woocommerce_edit_account_form_tag' ); ?>>
	<?php do_action( 'woocommerce_edit_account_form_start' ); ?>

	<div class="grid gap-4 sm:grid-cols-2">
		<p class="woocommerce-form-row woocommerce-form-row--first form-row form-row-first flex flex-col gap-1.5">
			<label for="account_first_name" class="text-small font-medium text-foreground"><?php esc_html_e( 'First name', 'woocommerce' ); ?>&nbsp;<span class="required text-error" aria-hidden="true">*</span></label>
			<input type="text" class="woocommerce-Input woocommerce-Input--text input-text h-11 rounded-xl border border-border bg-surface px-3 text-small text-foreground focus:border-primary focus:outline-none" name="account_first_name" id="account_first_name" autocomplete="given-name" value="<?php echo esc_attr( $user->first_name ); ?>" aria-required="true" required />
		</p>
		<p class="woocommerce-form-row woocommerce-form-row--last form-row form-row-last flex flex-col gap-1.5">
			<label for="account_last_name" class="text-small font-medium text-foreground"><?php esc_html_e( 'Last name', 'woocommerce' ); ?>&nbsp;<span class="required text-error" aria-hidden="true">*</span></label>
			<input type="text" class="woocommerce-Input woocommerce-Input--text input-text h-11 rounded-xl border border-border bg-surface px-3 text-small text-foreground focus:border-primary focus:outline-none" name="account_last_name" id="account_last_name" autocomplete="family-name" value="<?php echo esc_attr( $user->last_name ); ?>" aria-required="true" required />
		</p>
	</div>

	<p class="woocommerce-form-row woocommerce-form-row--wide form-row form-row-wide flex flex-col gap-1.5">
		<label for="account_display_name" class="text-small font-medium text-foreground"><?php esc_html_e( 'Display name', 'woocommerce' ); ?>&nbsp;<span class="required text-error" aria-hidden="true">*</span></label>
		<input type="text" class="woocommerce-Input woocommerce-Input--text input-text h-11 rounded-xl border border-border bg-surface px-3 text-small text-foreground focus:border-primary focus:outline-none" name="account_display_name" id="account_display_name" value="<?php echo esc_attr( $user->display_name ); ?>" aria-describedby="account_display_name_description" aria-required="true" required />
		<span id="account_display_name_description" class="text-caption text-text-muted">این نام در بخش حساب کاربری و دیدگاه‌ها نمایش داده می‌شود.</span>
	</p>

	<p class="woocommerce-form-row woocommerce-form-row--wide form-row form-row-wide flex flex-col gap-1.5">
		<label for="account_email" class="text-small font-medium text-foreground">
			<?php esc_html_e( 'Email address', 'woocommerce' ); ?>
			<?php if ( $jluxe_otp_profile ) : ?>
				<span class="text-caption font-normal text-text-muted">(اختیاری)</span>
			<?php else : ?>
				&nbsp;<span class="required text-error" aria-hidden="true">*</span>
			<?php endif; ?>
		</label>
		<input type="email" class="woocommerce-Input woocommerce-Input--email input-text h-11 rounded-xl border border-border bg-surface px-3 text-small text-foreground focus:border-primary focus:outline-none" name="account_email" id="account_email" dir="ltr" autocomplete="email" value="<?php echo esc_attr( $user->user_email ); ?>" <?php echo $jluxe_otp_profile ? '' : 'aria-required="true" required'; ?> />
		<?php if ( $jluxe_otp_profile ) : ?>
			<span class="text-caption text-text-muted">حساب شما با شماره موبایل فعال است؛ وارد کردن ایمیل اختیاری است.</span>
		<?php endif; ?>
	</p>

	<?php do_action( 'woocommerce_edit_account_form_fields' ); ?>

	<details class="rounded-xl border border-border bg-muted/40 p-3.5 sm:p-4">
		<summary class="cursor-pointer select-none text-small font-bold text-foreground">تغییر رمز عبور (اختیاری)</summary>
		<fieldset class="mt-4 flex flex-col gap-3">
			<?php if ( $jluxe_otp_profile ) : ?>
				<p class="text-caption text-text-secondary">برای ورود با پیامک نیازی به رمز عبور ندارید و خالی گذاشتن این بخش تغییری در حساب نمی‌دهد.</p>
			<?php endif; ?>
			<p class="woocommerce-form-row woocommerce-form-row--wide form-row form-row-wide flex flex-col gap-1.5">
				<label for="password_current" class="text-small font-medium text-foreground">رمز عبور فعلی (در صورت تغییر رمز)</label>
				<input type="password" class="woocommerce-Input woocommerce-Input--password input-text h-11 rounded-xl border border-border bg-surface px-3 text-small text-foreground focus:border-primary focus:outline-none" name="password_current" id="password_current" dir="ltr" autocomplete="current-password" />
			</p>
			<p class="woocommerce-form-row woocommerce-form-row--wide form-row form-row-wide flex flex-col gap-1.5">
				<label for="password_1" class="text-small font-medium text-foreground">رمز عبور جدید (حداقل ۱۲ کاراکتر)</label>
				<input type="password" class="woocommerce-Input woocommerce-Input--password input-text h-11 rounded-xl border border-border bg-surface px-3 text-small text-foreground focus:border-primary focus:outline-none" name="password_1" id="password_1" dir="ltr" autocomplete="new-password" />
			</p>
			<p class="woocommerce-form-row woocommerce-form-row--wide form-row form-row-wide flex flex-col gap-1.5">
				<label for="password_2" class="text-small font-medium text-foreground">تکرار رمز عبور جدید</label>
				<input type="password" class="woocommerce-Input woocommerce-Input--password input-text h-11 rounded-xl border border-border bg-surface px-3 text-small text-foreground focus:border-primary focus:outline-none" name="password_2" id="password_2" dir="ltr" autocomplete="new-password" />
			</p>
		</fieldset>
	</details>

	<?php do_action( 'woocommerce_edit_account_form' ); ?>

	<p class="mt-1">
		<?php wp_nonce_field( 'save_account_details', 'save-account-details-nonce' ); ?>
		<button type="submit" class="woocommerce-Button button inline-flex h-11 items-center justify-center rounded-xl bg-primary px-6 text-button font-bold text-primary-foreground transition-colors hover:bg-primary-hover<?php echo esc_attr( function_exists( 'wc_wp_theme_get_element_class_name' ) && wc_wp_theme_get_element_class_name( 'button' ) ? ' ' . wc_wp_theme_get_element_class_name( 'button' ) : '' ); ?>" name="save_account_details" value="<?php esc_attr_e( 'Save changes', 'woocommerce' ); ?>">ذخیره تغییرات</button>
		<input type="hidden" name="action" value="save_account_details" />
	</p>

	<?php do_action( 'woocommerce_edit_account_form_end' ); ?>
</form>

<?php do_action( 'woocommerce_after_edit_account_form' ); ?>

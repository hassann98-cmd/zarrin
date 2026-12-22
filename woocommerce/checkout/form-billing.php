<?php
/**
 * Checkout billing fields stay flat at the form-row level so WooCommerce,
 * WooCommerce Farsi, PWS, and address-i18n can keep managing their native controls.
 * The one visible full-name input is mapped back to WooCommerce's canonical
 * billing_first_name and billing_last_name POST keys before validation.
 *
 * @see woocommerce/templates/checkout/form-billing.php
 * @version 3.7.0
 */

defined( 'ABSPATH' ) || exit;

$fields = $checkout->get_checkout_fields( 'billing' );
$has_saved_addresses = function_exists( 'jluxe_checkout_has_saved_addresses' ) && jluxe_checkout_has_saved_addresses();
$first_name = (string) $checkout->get_value( 'billing_first_name' );
$last_name  = (string) $checkout->get_value( 'billing_last_name' );
$full_name  = trim( $first_name . ' ' . $last_name );
$full_name_required = ! empty( $fields['billing_first_name']['required'] ) || ! empty( $fields['billing_last_name']['required'] );
$full_name_require_both = ! empty( $fields['billing_first_name']['required'] ) && ! empty( $fields['billing_last_name']['required'] );
if ( isset( $_POST['jluxe_billing_full_name'] ) && is_scalar( $_POST['jluxe_billing_full_name'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Refill checkout after WooCommerce validation.
	$full_name = sanitize_text_field( wp_unslash( (string) $_POST['jluxe_billing_full_name'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing
}
if ( '' !== trim( $full_name ) && function_exists( 'jluxe_split_checkout_full_name' ) ) {
	list( $posted_first_name, $posted_last_name ) = jluxe_split_checkout_full_name( $full_name );
	$first_name = $posted_first_name;
	$last_name  = $posted_last_name;
}
$billing_phone_value = (string) $checkout->get_value( 'billing_phone' );
if ( '' === $billing_phone_value && is_user_logged_in() && function_exists( 'jluxe_checkout_identity_phone_from_meta' ) ) {
	$billing_phone_value = jluxe_checkout_identity_phone_from_meta(
		get_user_meta( get_current_user_id(), 'jluxe_phone', true ),
		get_user_meta( get_current_user_id(), 'billing_phone', true )
	);
}
uasort(
	$fields,
	function ( $a, $b ) {
		return ( $a['priority'] ?? 100 ) <=> ( $b['priority'] ?? 100 );
	}
);
?>
<div class="woocommerce-billing-fields">
	<?php $billing_heading = jluxe_cart_checkout_copy( 'checkout_billing_heading', 'اطلاعات ارسال' ); ?>
	<?php if ( ! is_user_logged_in() && '' !== trim( $billing_heading ) ) : ?>
		<h3 class="mb-4 text-h3 text-foreground"><?php echo esc_html( $billing_heading ); ?></h3>
	<?php endif; ?>

	<?php do_action( 'woocommerce_before_checkout_billing_form', $checkout ); ?>

	<div class="woocommerce-billing-fields__field-wrapper jluxe-billing-grid">
		<?php
		foreach ( $fields as $key => $field ) {
			if ( 'billing_first_name' === $key ) {
				?>
				<p class="form-row form-row-wide <?php echo $full_name_required ? 'validate-required' : ''; ?> jluxe-checkout-full-name-row" id="billing_full_name_field" data-priority="5">
					<label for="jluxe_billing_full_name">نام و نام خانوادگی <?php if ( $full_name_required ) : ?><abbr class="required" title="الزامی">*</abbr><?php endif; ?></label>
					<span class="woocommerce-input-wrapper"><input type="text" class="input-text" name="jluxe_billing_full_name" id="jluxe_billing_full_name" value="<?php echo esc_attr( $full_name ); ?>" placeholder="مثلاً سارا محمدی" autocomplete="name" <?php echo $full_name_required ? 'required aria-required="true"' : 'aria-required="false"'; ?> data-jluxe-full-name="checkout" data-jluxe-full-name-require-both="<?php echo $full_name_require_both ? '1' : '0'; ?>" /></span>
				</p>
				<input type="hidden" class="input-hidden" name="billing_first_name" id="billing_first_name" value="<?php echo esc_attr( $first_name ); ?>" autocomplete="given-name" />
				<input type="hidden" class="input-hidden" name="billing_last_name" id="billing_last_name" value="<?php echo esc_attr( $last_name ); ?>" autocomplete="family-name" />
				<?php
				continue;
			}
			if ( in_array( $key, array( 'billing_last_name', 'billing_landline' ), true ) ) {
				continue;
			}
			// With saved cards, native state/city controls are rendered once inside
			// the address editor. First-address customers use the actual checkout
			// fields here; JS moves their wrapper into the inline delivery section.
			if ( $has_saved_addresses && in_array( $key, array( 'billing_state', 'billing_city' ), true ) ) {
				continue;
			}
			$value = 'billing_phone' === $key ? $billing_phone_value : $checkout->get_value( $key );
			woocommerce_form_field( $key, $field, $value );
		}
		?>
	</div>

	<?php do_action( 'woocommerce_after_checkout_billing_form', $checkout ); ?>
</div>

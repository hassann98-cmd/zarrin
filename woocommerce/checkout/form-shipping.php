<?php
/**
 * The store uses one billing/delivery address, but keeps WooCommerce's order-note
 * and custom billing-landline keys available for integrations and order storage.
 *
 * @see woocommerce/templates/checkout/form-shipping.php
 * @version 11.3.0
 */

defined( 'ABSPATH' ) || exit;

$billing_fields = $checkout->get_checkout_fields( 'billing' );
$landline_field = $billing_fields['billing_landline'] ?? null;
$landline_value = $checkout->get_value( 'billing_landline' );
$order_fields   = apply_filters( 'woocommerce_enable_order_notes_field', 'yes' === get_option( 'woocommerce_enable_order_comments', 'yes' ) )
	? $checkout->get_checkout_fields( 'order' )
	: array();
$optional_values_present = '' !== trim( (string) $landline_value );
if ( ! empty( $order_fields['order_comments'] ) ) {
	$optional_values_present = $optional_values_present || '' !== trim( (string) $checkout->get_value( 'order_comments' ) );
}
?>
<div class="woocommerce-additional-fields mt-4">
	<?php do_action( 'woocommerce_before_order_notes', $checkout ); ?>

	<button type="button" class="jluxe-checkout-optional-toggle" data-jluxe-optional-toggle aria-expanded="<?php echo $optional_values_present ? 'true' : 'false'; ?>" aria-controls="jluxe-checkout-optional-fields">
		+ افزودن تلفن ثابت یا توضیحات سفارش
	</button>
	<div id="jluxe-checkout-optional-fields" class="jluxe-checkout-optional-group" data-jluxe-optional-group<?php echo $optional_values_present ? '' : ' hidden'; ?>>
		<?php if ( is_array( $landline_field ) ) : ?>
			<?php woocommerce_form_field( 'billing_landline', $landline_field, $landline_value ); ?>
		<?php endif; ?>
		<?php if ( ! empty( $order_fields ) ) : ?>
			<div class="woocommerce-additional-fields__field-wrapper">
				<?php foreach ( $order_fields as $key => $field ) : ?>
					<?php woocommerce_form_field( $key, $field, $checkout->get_value( $key ) ); ?>
				<?php endforeach; ?>
			</div>
		<?php endif; ?>
	</div>
	<noscript><style>body.woocommerce-checkout .woocommerce-additional-fields .jluxe-checkout-optional-group[hidden] { display: block !important; }</style></noscript>

	<?php do_action( 'woocommerce_after_order_notes', $checkout ); ?>
</div>

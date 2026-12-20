<?php
defined( 'ABSPATH' ) || exit;

/** WooCommerce compatibility loader; preserve this public include path. */

require_once __DIR__ . '/woocommerce/pricing-toman.php';
require_once __DIR__ . '/woocommerce/product-single.php';
require_once __DIR__ . '/woocommerce/checkout-fields.php';
require_once __DIR__ . '/woocommerce/pending-order-recovery.php';
require_once __DIR__ . '/woocommerce/catalog-shop.php';
require_once __DIR__ . '/woocommerce/admin-product-meta.php';
require_once __DIR__ . '/woocommerce/hooks.php';

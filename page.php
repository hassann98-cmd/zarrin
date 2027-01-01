<?php
/**
 * Generic WordPress Page template.
 */

get_header();
?>

<main id="primary" class="site-main">
	<?php
	while ( have_posts() ) {
		the_post();
		?>
		<article <?php post_class(); ?>>
			<?php if ( function_exists( 'jluxe_is_visual_builder_landing_page' ) && jluxe_is_visual_builder_landing_page( get_the_ID() ) ) : ?>
				<?php
				$landing_doc = function_exists( 'jluxe_visual_builder_get_authorized_preview_homepage' ) ? jluxe_visual_builder_get_authorized_preview_homepage() : null;
				if ( ! is_array( $landing_doc ) && function_exists( 'jluxe_visual_builder_get_landing_page_homepage' ) ) { $landing_doc = jluxe_visual_builder_get_landing_page_homepage( get_the_ID(), false ); }
				?>
				<h1 class="sr-only"><?php the_title(); ?></h1>
				<?php jluxe_render_homepage_sections( is_array( $landing_doc ) ? $landing_doc : array( 'sections' => array() ) ); ?>
			<?php else : ?>
				<?php the_title( '<h1 class="page-title">', '</h1>' ); ?>
				<div class="page-content">
					<?php the_content(); ?>
				</div>
			<?php endif; ?>
		</article>
		<?php
	}
	?>
</main>

<?php
get_footer();

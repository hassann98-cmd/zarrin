<?php
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
require __DIR__ . '/stubs.php';
if ( ! defined( 'JLUXE_TESTING' ) ) { define( 'JLUXE_TESTING', true ); }
require ABSPATH . 'functions.php';
function r144_check( bool $ok, string $message ): void { if ( ! $ok ) { throw new RuntimeException( 'FAIL: ' . $message ); } echo 'PASS: ' . $message . "\n"; }
$GLOBALS['post_types'][77] = 'product'; $GLOBALS['post_types'][78] = 'page';
$input = array( 'type'=>'shoppable_image', 'title'=>'<script>alert(1)</script>', 'aspect'=>'wrong', 'radius'=>99, 'pins'=>array_merge( array( array( 'product_id'=>77, 'x'=>-8, 'y'=>200, 'note'=>'<b>safe</b>' ), array( 'product_id'=>78 ) ), array_fill( 0, 12, array( 'product_id'=>77 ) ) ) );
$clean = jluxe_sanitize_homepage_section( $input );
r144_check( 'alert(1)' === $clean['title'] && '16/9' === $clean['aspect'] && 48 === $clean['radius'], 'shoppable image sanitizes title, aspect, and radius' );
r144_check( 9 === count( $clean['pins'] ) && 5 == $clean['pins'][0]['x'] && 95 == $clean['pins'][0]['y'] && 'safe' === $clean['pins'][0]['note'],  'lookbook validates product pins, clamps positions, caps rows, and strips markup' );
r144_check( 'always' === jluxe_homepage_section_schedule_state( array() ), 'schedule without boundaries remains always visible' );
$tz = new DateTimeZone( 'Asia/Tehran' ); $future = ( new DateTimeImmutable( '+2 days', $tz ) )->format( 'Y-m-d\\TH:i' ); $past = ( new DateTimeImmutable( '-2 days', $tz ) )->format( 'Y-m-d\\TH:i' );
r144_check( 'upcoming' === jluxe_homepage_section_schedule_state( array( 'design'=>array( 'schedule_start'=>$future ) ) ), 'future schedule is upcoming' );
r144_check( 'active' === jluxe_homepage_section_schedule_state( array( 'design'=>array( 'schedule_start'=>$past, 'schedule_end'=>$future ) ) ), 'current schedule is active' );
r144_check( 'expired' === jluxe_homepage_section_schedule_state( array( 'design'=>array( 'schedule_end'=>$past ) ) ), 'past schedule is expired' );
echo "HOMEPAGE_BUILDER_R144_TESTS_PASSED: 6\n";

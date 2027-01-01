<?php
// Development checks must never execute through a public web request.
if ( PHP_SAPI !== 'cli' ) { http_response_code( 404 ); exit; }
// Isolated behavioral tests: no real database, no network, no SMS, no real account.
error_reporting(E_ALL);
$_SERVER['REQUEST_METHOD'] = 'POST';
define( 'ABSPATH', dirname( __DIR__, 2 ) . '/' );
define( 'WP_PLUGIN_DIR', '/var/www/html/wp-content/plugins' );
const MINUTE_IN_SECONDS = 60;
const HOUR_IN_SECONDS = 3600;
const DAY_IN_SECONDS = 86400;
const MB_IN_BYTES = 1048576;
$GLOBALS['options']=[];
$GLOBALS['transients']=[];
$GLOBALS['objcache']=[];
$GLOBALS['dequeued_scripts']=[];
$GLOBALS['dequeued_styles']=[];
$GLOBALS['removed_actions']=[];
$GLOBALS['test_pw_instance']=null;
$GLOBALS['actions']=[];
$GLOBALS['scripts']=[];
$GLOBALS['styles']=[];
$GLOBALS['inline_styles']=[];
$GLOBALS['user_meta']=[];
$GLOBALS['create_calls']=0;
function add_action(...$a){$GLOBALS['actions'][]=$a;}
function add_filter(...$a){$GLOBALS['filters'][]=$a;}
function add_meta_box(...$a){$GLOBALS['meta_boxes'][]=$a;}
function add_theme_support(...$a){$GLOBALS['theme_supports'][]=$a;}
function register_nav_menus($menus){$GLOBALS['registered_nav_menus']=$menus;}
function add_image_size($name,$width=0,$height=0,$crop=false){$GLOBALS['registered_image_sizes'][$name]=array('width'=>$width,'height'=>$height,'crop'=>$crop);}
function remove_action(...$a){$GLOBALS['removed_actions'][]=$a;return true;}
function has_action($hook,$callback=false){foreach($GLOBALS['actions']??array() as $registered){if(($registered[0]??'')!==$hook)continue;if(false!==$callback&&($registered[1]??null)!==$callback)continue;return $registered[2]??10;}return false;}
function PW(){return $GLOBALS['test_pw_instance']??null;}
function do_action(...$a){$hook=(string)($a[0]??'');$GLOBALS['action_args'][]=$a;$GLOBALS['fired'][]=$hook;if(!in_array($hook,array('comment_form_before','comment_form_after','comment_form'),true))return;foreach($GLOBALS['actions']??array() as $registered){if(($registered[0]??'')!==$hook||!is_callable($registered[1]??null))continue;$accepted=max(0,(int)($registered[3]??1));call_user_func_array($registered[1],array_slice($a,1,$accepted));}}
function wp_footer(){do_action('wp_footer');}
function apply_filters($hook,$value,...$a){$GLOBALS['filtered'][]=$hook; return isset($GLOBALS['test_filters'][$hook]) ? $GLOBALS['test_filters'][$hook]($value,...$a) : $value;}
function get_bloginfo($k){if('language'===$k)return $GLOBALS['blog_language']??'fa-IR';if('charset'===$k)return 'UTF-8';return 'Audit shop';}
function number_format_i18n($number,$decimals=0){return number_format((float)$number,(int)$decimals,'.',',');}
function home_url($p=''){return 'https://shop.test/store' . ($p ? '/'.ltrim($p,'/') : '');}
function __($s,...$a){return $s;}
function get_option($k,$default=false){
 $value=$GLOBALS['options'][$k]??$default;
 $pre_option=false;
 foreach($GLOBALS['filters']??[] as $filter){
  if(($filter[0]??'')!=='pre_option_'.$k || !is_callable($filter[1]??null)) continue;
  $accepted=max(1,(int)($filter[3]??1));
  $pre_option=call_user_func_array($filter[1],array_slice(array($pre_option,$k,$default),0,$accepted));
 }
 $value=false!==$pre_option?$pre_option:$value;
 foreach($GLOBALS['filters']??[] as $filter){
  if(($filter[0]??'')!=='option_'.$k || !is_callable($filter[1]??null)) continue;
  $accepted=max(1,(int)($filter[3]??1));
  $value=call_user_func_array($filter[1],array_slice(array($value,$k),0,$accepted));
 }
 return $value;
}
function update_option($k,$v,...$a){if(array_key_exists($k,$GLOBALS['options']??[])&&$GLOBALS['options'][$k]===$v)return false;$GLOBALS['options'][$k]=$v;if($a)$GLOBALS['option_autoload'][$k]=$a[0];return true;}
function add_option($k,$v,$deprecated='',$autoload='yes'){if(array_key_exists($k,$GLOBALS['options']??[]))return false;$GLOBALS['options'][$k]=$v;$GLOBALS['option_autoload'][$k]=$autoload;return true;}
function delete_option($k){unset($GLOBALS['options'][$k],$GLOBALS['option_autoload'][$k]);}
function get_transient($k){return $GLOBALS['transients'][$k]??false;}
function set_transient($k,$v,$ttl){$GLOBALS['transients'][$k]=$v;$GLOBALS['transient_ttls'][$k]=$ttl;return true;}
function delete_transient($k){unset($GLOBALS['transients'][$k]);}
function get_user_meta($id,$key,...$a){return $GLOBALS['user_meta'][$id][$key]??'';}
function metadata_exists($meta_type,$object_id,$meta_key){$store='user'===$meta_type?($GLOBALS['user_meta'][$object_id]??[]):($GLOBALS['post_meta'][$object_id]??[]);return array_key_exists($meta_key,$store);}
function add_user_meta($id,$key,$val,$unique=false){if(!empty($GLOBALS['fail_user_meta']))return false;if($unique&&array_key_exists($key,$GLOBALS['user_meta'][$id]??[]))return false;$GLOBALS['user_meta'][$id][$key]=$val;return true;}
function update_user_meta($id,$key,$val,$prev_value=null){
 if(!empty($GLOBALS['fail_user_meta']))return false;
 if(array_key_exists($key,$GLOBALS['user_meta'][$id]??[]) && $GLOBALS['user_meta'][$id][$key] === $val)return false;
 if(func_num_args()>=4){
  $injected=$GLOBALS['mutate_user_meta_before_cas'][$id][$key]??null;
  if(is_array($injected)&&is_array($GLOBALS['user_meta'][$id][$key]??null)){$GLOBALS['user_meta'][$id][$key]=array_merge($GLOBALS['user_meta'][$id][$key],$injected);unset($GLOBALS['mutate_user_meta_before_cas'][$id][$key]);}
  if(!array_key_exists($key,$GLOBALS['user_meta'][$id]??[])||$GLOBALS['user_meta'][$id][$key]!==$prev_value)return false;
 }
 $GLOBALS['user_meta'][$id][$key]=$val;return true;
}
function delete_user_meta($id,$key){unset($GLOBALS['user_meta'][$id][$key]);return true;}
function wp_list_pluck($list,$field,$index=null){return array_column($list,$field,$index);}
function wp_is_numeric_array($a){return is_array($a) && (!$a || array_keys($a)===range(0,count($a)-1));}
function sanitize_text_field($v){if(!is_scalar($v))return '';return preg_replace('/%[a-f0-9]{2}/i','',trim(strip_tags((string)$v)));}
function sanitize_textarea_field($v){return sanitize_text_field($v);}
function sanitize_key($s){return preg_replace('/[^a-z0-9_-]/','',strtolower($s));}
function sanitize_hex_color($s){return preg_match('/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i',$s)?$s:null;}
function date_i18n($format,$timestamp=false,$gmt=false){if(array_key_exists('date_i18n_mock',$GLOBALS))return (string)$GLOBALS['date_i18n_mock'];return date((string)$format,(int)$timestamp);}
function sanitize_email($s){return $s;}
function absint($v){return abs((int)$v);}
function wp_unslash($v){return is_array($v)?array_map('wp_unslash',$v):stripslashes($v);}
function wp_check_invalid_utf8($v){return $v;}
function wp_html_excerpt($text,$length,$more='&hellip;'){$text=wp_strip_all_tags($text);$chars=preg_split('//u',$text,-1,PREG_SPLIT_NO_EMPTY);if(count($chars)<=$length)return $text;return implode('',array_slice($chars,0,$length)).$more;}
function wp_strip_all_tags($s){return strip_tags($s);}
function wp_kses_post($s){return $s;}
function wp_kses($s,...$a){return $s;}
function wp_kses_allowed_html($c=''){return array();}
function esc_url_raw($s){return $s;}
function esc_url($s){return $s;}
function esc_attr($s){return htmlspecialchars((string)$s,ENT_QUOTES);}
function esc_attr__($s,...$args){return esc_attr($s);}
function wp_http_validate_url($s){
 $parts=parse_url((string)$s);if(!is_array($parts)||empty($parts['scheme'])||empty($parts['host']))return false;
 $host=strtolower((string)$parts['host']);if(in_array($host,array('localhost','metadata.google.internal'),true)||preg_match('/\.(?:local|internal|localhost)$/',$host))return false;
 if(filter_var($host,FILTER_VALIDATE_IP)&&!filter_var($host,FILTER_VALIDATE_IP,FILTER_FLAG_NO_PRIV_RANGE|FILTER_FLAG_NO_RES_RANGE))return false;
 return (bool)filter_var($s,FILTER_VALIDATE_URL);
}
function wp_json_encode($v,...$a){return json_encode($v,...$a);}
function wp_parse_url($v,$c=-1){return parse_url($v,$c);}
function wp_validate_redirect($location,$default=''){
 $location=is_string($location)?trim($location):'';
 if(''===$location || preg_match('/[\r\n]/',$location))return $default;
 $parts=wp_parse_url($location);
 if(false===$parts)return $default;
 $home_host=strtolower((string)wp_parse_url(home_url('/'),PHP_URL_HOST));
 $target_host=strtolower((string)($parts['host']??''));
 if($target_host && $home_host && $target_host!==$home_host)return $default;
 if(isset($parts['scheme']) && !in_array(strtolower($parts['scheme']),array('http','https'),true))return $default;
 return $location;
}
function is_admin(){return (bool)($GLOBALS['is_admin']??false);}

function current_user_can(...$a){return !in_array($a[0],$GLOBALS['denied_caps']??[],true) && ($GLOBALS['can_manage']??true);}
function get_current_screen(){return $GLOBALS['current_screen']??false;}
function check_admin_referer(...$a){return true;}

function wp_doing_ajax(){return $GLOBALS['doing_ajax']??false;}
function check_ajax_referer(...$a){return $GLOBALS['valid_ajax_nonce'] ?? true;}
function wp_verify_nonce(...$a){return $GLOBALS['valid_wp_nonce']??true;}
function current_time($v){return '2026-09-23 00:00:00';}
function wp_cache_delete($key,$group=''){unset($GLOBALS['objcache'][$group][$key]);return true;}
function get_users($a){$GLOBALS['users_query']=$a; return isset($a['meta_query']) ? ($GLOBALS['billing_users']??[]) : ($GLOBALS['phone_users']??[]);}
function wp_set_current_user($id){$GLOBALS['authenticated_user']=$id;}
function wp_set_auth_cookie($id,...$a){$GLOBALS['cookie_user']=$id;}
function validate_username($s){return true;}
function username_exists($s){return false;}
function email_exists($s){return false;}
function is_email($s){return (bool)filter_var($s,FILTER_VALIDATE_EMAIL);}
function wp_insert_user($args){$GLOBALS['create_calls']++; $id=100+$GLOBALS['create_calls']; $GLOBALS['users'][$id]=new WP_User($id, [$args['role']]); foreach($args['meta_input']??[] as $key=>$value)update_user_meta($id,$key,$value); return $id;}
function wp_new_user_notification(...$a){}
function wp_generate_password(...$a){return bin2hex(random_bytes(16));}
function wp_generate_uuid4(){return bin2hex(random_bytes(16));}
function wp_enqueue_script($h,...$a){$GLOBALS['scripts'][$h]=$a;}
function wp_enqueue_style($h,...$a){$GLOBALS['styles'][$h]=$a;}
function wp_style_is($h,$state='enqueued'){if('registered'===$state){return isset($GLOBALS['registered_styles'][$h]);}return isset($GLOBALS['styles'][$h]);}
function wp_register_script($h,$src,...$a){$GLOBALS['registered_scripts'][$h]=array_merge(array($src),$a);}
function wp_register_style($h,$src,...$a){$GLOBALS['registered_styles'][$h]=array_merge(array($src),$a);}
function wp_add_inline_style($h,$css){$GLOBALS['inline_styles'][$h][]=$css;return true;}
function is_wp_error($e){return $e instanceof WP_Error;}
class WP_Error {public $code; public $data; public $message; public function __construct($code='',$message='',$data=[]){$this->code=$code;$this->data=$data;$this->message=$message;} public function get_error_code(){return $this->code;} public function get_error_message(){return $this->message;} public function get_error_data(){return $this->data;} public function has_errors(){return (bool)$this->code;}}
class WP_REST_Request {
 private $p;
 function __construct($p){$this->p=$p;}
 function get_param($k){return $this->p[$k]??null;}
 function get_query_params(){return $this->p['_query']??array();}
 function get_json_params(){return $this->p['_json']??array_diff_key($this->p,array('_headers'=>true,'_method'=>true,'_route'=>true));}
 function get_params(){return $this->p;}
 function get_header($k){return $this->p['_headers'][strtolower($k)]??'';}
 function get_method(){return $this->p['_method']??'POST';}
 function get_route(){return $this->p['_route']??'/jluxe/v1/order-track';}
}
class WP_REST_Response {
 private $data; private $status; private $headers;
 function __construct($data=null,$status=200,$headers=[]){$this->data=$data;$this->status=$status;$this->headers=$headers;}
 function get_data(){return $this->data;}
 function get_status(){return $this->status;}
 function get_headers(){return $this->headers;}
 function header($key,$value){$this->headers[$key]=$value;}
}
if(!function_exists('rest_ensure_response')){function rest_ensure_response($response){return $response instanceof WP_REST_Response?$response:new WP_REST_Response($response);}}
class WC_Order_Item_Product {
 public $name='';
 public $quantity=1;
 public $subtotal=0;
 public $total=0;
 public $product=false;
 function __construct($name='',$quantity=1,$subtotal=0,$total=0,$product=false){$this->name=$name;$this->quantity=$quantity;$this->subtotal=$subtotal;$this->total=$total;$this->product=$product;}
 function get_product(){return $this->product;}
 function get_name(){return $this->name;}
 function get_quantity(){return $this->quantity;}
 function get_subtotal(){return $this->subtotal;}
 function get_total(){return $this->total;}
}
class WC_Order {
 public $id=51;
 public $customer_id=42;
 public $status='processing';
 public $phone='09120000000';
 public $shipping_phone='';
 public $order_number='51';
 public $billing_first_name='Private';
 public $billing_last_name='Customer';
 public $billing_state='Private state';
 public $billing_city='Private city';
 public $billing_address_1='Private address';
 public $billing_address_2='Private unit';
 public $billing_email='private@example.invalid';
 public $items=[];
 public $fees=[];
 public $subtotal=450000;
 public $discount_total=0;
 public $shipping_total=0;
 public $total_tax=0;
 public $total=450000;
 public $currency='IRR';
 public $date_created=null;
 public $shipping_first_name='';
 public $shipping_last_name='';
 public $shipping_address_1='';
 public $shipping_address_2='';
 public $shipping_city='';
 public $shipping_state='';
 public $shipping_postcode='';
 public $shipping_country='';
 public $billing_postcode='Private postcode';
 public $billing_country='IR';
 public $customer_note='';
 public $internal_admin_note='';
 public $payment_method='test_gateway';
 public $payment_method_title='Test gateway';
 public $meta=array('_jsms_tracking'=>'private-tracking-token');
 public $save_count=0;
 public $needs_payment=true;
 public $status_notes=[];
 function get_id(){return $this->id;}
 function get_order_number(){return $this->order_number;}
 function get_customer_id(){return $this->customer_id;}
 function get_status(){return $this->status;}
 function has_status($statuses){return in_array($this->status,(array)$statuses,true);}
 function needs_payment(){return $this->needs_payment && in_array($this->status,array('pending','failed'),true);}
 function get_date_created(){return $this->date_created;}
 function update_status($status,$note='',$manual=false){$this->status=$status;$this->status_notes[]=[$status,$note,$manual];}
 function save_meta_data(){$this->save_count++;}
 function get_checkout_payment_url(){return home_url('/checkout/order-pay/'.$this->id.'/?pay_for_order=true&key=order-key');}
 function get_view_order_url(){return home_url('/my-account/view-order/'.$this->id.'/');}
 function get_order_key(){return 'order-key-'.$this->id;}
 function get_formatted_order_total(){return wc_price($this->total);}
 function get_formatted_line_subtotal($item){return wc_price($item->get_total());}
 function get_total_discount(){return $this->discount_total;}
 function get_date_modified(){return null;}
 function get_total(){return $this->total;}
 function get_subtotal(){return $this->subtotal;}
 function get_discount_total(){return $this->discount_total;}
 function get_shipping_total(){return $this->shipping_total;}
 function get_total_tax(){return $this->total_tax;}
 function get_currency(){return $this->currency;}
 function get_payment_method(){return $this->payment_method;}
 function get_payment_method_title(){return $this->payment_method_title;}
 function get_billing_phone(){return $this->phone;}
 function get_shipping_phone(){return $this->shipping_phone;}
 function get_billing_first_name(){return $this->billing_first_name;}
 function get_billing_last_name(){return $this->billing_last_name;}
 function get_formatted_billing_full_name(){return trim($this->billing_first_name.' '.$this->billing_last_name);}
 function get_billing_state(){return $this->billing_state;}
 function get_billing_city(){return $this->billing_city;}
 function get_billing_address_1(){return $this->billing_address_1;}
 function get_billing_address_2(){return $this->billing_address_2;}
 function get_billing_email(){return $this->billing_email;}
 function get_billing_postcode(){return $this->billing_postcode;}
 function get_billing_country(){return $this->billing_country;}
 function get_shipping_first_name(){return $this->shipping_first_name;}
 function get_shipping_last_name(){return $this->shipping_last_name;}
 function get_shipping_address_1(){return $this->shipping_address_1;}
 function get_shipping_address_2(){return $this->shipping_address_2;}
 function get_shipping_city(){return $this->shipping_city;}
 function get_shipping_state(){return $this->shipping_state;}
 function get_shipping_postcode(){return $this->shipping_postcode;}
 function get_shipping_country(){return $this->shipping_country;}
 function get_customer_note(){return $this->customer_note;}
 function get_shipping_method(){return 'Test shipping';}
 function get_items($type='line_item'){return 'fee'===$type?$this->fees:$this->items;}
 function get_meta($key){return $this->meta[$key]??'';}
 function update_meta_data($key,$value){$this->meta[$key]=$value;}
 function delete_meta_data($key){unset($this->meta[$key]);}
 function save(){$this->save_count++;}
}
function wc_get_order($id){return $GLOBALS['orders'][$id]??false;}
function wc_get_orders($args){$GLOBALS['wc_order_queries']=$GLOBALS['wc_order_queries']??[];$GLOBALS['wc_order_queries'][]=$args;return $GLOBALS['wc_orders_result']??[];}
function wc_maybe_increase_stock_levels($order_id){$GLOBALS['stock_levels_restored'][]=(int)$order_id;return true;}

function show($name,$data){echo $name.': '.json_encode($data,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES)."\n";}

function get_template_directory(){return rtrim(ABSPATH,'/');}
function get_template_directory_uri(){return home_url('/wp-content/themes/zarrin');}
function remove_filter(...$args){$GLOBALS['removed_filters'][]=$args;return true;}
function add_shortcode(...$args){}
function get_role($role){return true;}
function get_current_user_id(){return $GLOBALS['authenticated_user']??0;}
function is_user_logged_in(){return get_current_user_id()>0;}
function wp_get_current_user(){return get_userdata(get_current_user_id())?:new WP_User(0,[]);}
function get_userdata($id){return $GLOBALS['users'][$id]??false;}
function user_can($user,$capability){$caps=is_object($user)?($user->caps??[]):($GLOBALS['user_caps'][(int)$user]??[]);return in_array($capability,$caps,true);}
function wc_api_hash($key){return md5((string)$key);}
function is_ssl(){return true;}
function wp_salt($scheme='auth'){return 'unit-test-salt-not-a-deployment-secret';}
function wp_rand($min,$max){return 123456;}
function wp_schedule_single_event($time,$hook,$args=[]){$GLOBALS['scheduled'][$hook.'|'.json_encode($args)]=[$time,$hook,$args];return true;}
function wp_next_scheduled($hook,$args=[]){return $GLOBALS['scheduled'][$hook.'|'.json_encode($args)][0]??false;}
function maybe_serialize($value){return is_array($value)||is_object($value)?serialize($value):(string)$value;}
function maybe_unserialize($value){$r=@unserialize($value);return $r!==false?$r:$value;}
function get_post_field($field,$id=0){return $GLOBALS['post_fields'][$id][$field]??$GLOBALS['posts'][$id][$field]??'';}
function get_post_modified_time($format='U',$gmt=false,$post=null){return $GLOBALS['post_modified_times'][(int)($post instanceof WP_Post?$post->ID:$post)]??'2026-12-16T11:00:00+00:00';}
function wc_get_product_visibility_term_ids(){return $GLOBALS['visibility_term_ids']??array('exclude-from-catalog'=>44,'exclude-from-search'=>45);}
function get_post_status($id=0){return $GLOBALS['posts'][$id]['post_status']??$GLOBALS['post_fields'][$id]['post_status']??false;}
function get_post_type($id=0){return $GLOBALS['post_types'][$id]??'product';}
function has_excerpt($id=0){return ''!==(string)get_post_field('post_excerpt',$id);}
function get_the_excerpt($id=0){return (string)get_post_field('post_excerpt',$id);}
function has_post_thumbnail($id=0){return !empty($GLOBALS['post_thumbnail_ids'][$id]??false);}
function get_the_post_thumbnail_url($id=0,$size='post-thumbnail'){return $GLOBALS['post_thumbnail_urls'][$id]??home_url('/post-thumbnail.jpg');}
function get_the_date($format='',$id=0){return $GLOBALS['post_dates'][$id]['published']??'2026-01-02T03:04:05+00:00';}
function get_post_timestamp($id=0){return (int)($GLOBALS['post_timestamps'][$id]??1760000000);}
function wp_mail($to,$subject,$message,$headers=array(),$attachments=array()){ $GLOBALS['mail_calls'][]=array($to,$subject,$message); return $GLOBALS['wp_mail_result']??true; }
function get_the_modified_date($format='',$id=0){return $GLOBALS['post_dates'][$id]['modified']??'2026-02-03T04:05:06+00:00';}
function get_the_author_meta($field,$user_id=0){return $GLOBALS['author_meta'][$user_id][$field]??('display_name'===$field?'Test author':'');}
function get_author_posts_url($author_id,$author_nicename=''){return home_url('/author/author-'.(int)$author_id.'/');}
function get_the_category($id=0){return $GLOBALS['post_categories'][$id]??array();}
function term_description($term_id=0,$taxonomy=''){if(!$term_id)$term_id=get_queried_object_id();return $GLOBALS['term_descriptions'][$term_id]??'';}
function wp_get_document_title(){return $GLOBALS['document_title']??'Audit shop';}
function comments_open($post_id=0){
 $open=get_post_field('comment_status',$post_id)==='open';
 foreach($GLOBALS['filters']??[] as $filter){
  if(($filter[0]??'')!=='comments_open' || !is_callable($filter[1]??null)) continue;
  $accepted=max(1,(int)($filter[3]??1));
  $open=call_user_func_array($filter[1],array_slice(array($open,(int)$post_id),0,$accepted));
 }
 return (bool)$open;
}
function post_password_required($id=0){return (bool)get_post_field('post_password',$id);}
function sanitize_title($value){return (string)$value;}
function wc_clean($value){return sanitize_text_field($value);}
function wc_stock_amount($value){return (int)$value;}
function wc_get_product($id=0){$GLOBALS['stock_alert_product_loads']=($GLOBALS['stock_alert_product_loads']??0)+1;return $GLOBALS['products'][$id]??false;}
// R84 — توابعِ ووکامرس که هنگامِ رندرِ واقعیِ قالبِ کارت لازم می‌شوند.
function wc_product_class($class='',$product=null,$echo=true){$css=trim('product '.$class);if($echo){echo ' class="'.htmlspecialchars($css,ENT_QUOTES).'"';}return $css;}
function wc_get_loop_prop($prop,$default=''){return $GLOBALS['loop_props'][$prop]??$default;}
function wc_set_loop_prop($prop,$value=''){$GLOBALS['loop_props'][$prop]=$value;}
function wc_get_image_size($size='woocommerce_thumbnail'){return array('width'=>300,'height'=>300,'crop'=>1);}
function wc_placeholder_img_src($size='woocommerce_thumbnail'){return home_url('/placeholder.png');}
function wc_get_gallery_image_html($id,$main=false){return '<img src="gallery-'.(int)$id.'.jpg" alt="">';}
function wc_get_template($name,$args=array(),$path='',$default=''){$GLOBALS['wc_template_calls'][]=$name;if(isset($GLOBALS['wc_template_output'][$name]))echo $GLOBALS['wc_template_output'][$name];return true;}
function wc_get_template_part($slug,$name=''){if(function_exists('jluxe_test_render_card_probe')){jluxe_test_render_card_probe($slug,$name);}return true;}
function get_the_ID(){return $GLOBALS['current_product_id']??0;}
function wp_get_post_terms($id,$tax,$args=array()){return $GLOBALS['post_terms'][$id][$tax]??array();}

function wc_attribute_label($name,$product=null){return $GLOBALS['attribute_labels'][$name]??$name;}
function wc_dropdown_variation_attribute_options($args=array()){$options=isset($args["options"])?$args["options"]:array();$attribute=(string)($args["attribute"]??"");$selected=isset($args["selected"])?(string)$args["selected"]:"";echo '<select name="'.esc_attr("attribute_".$attribute).'">';foreach((array)$options as $o){$value=(string)$o;$label=function_exists('jluxe_attribute_option_label')?jluxe_attribute_option_label($value,$attribute,$args['product']??null):$value;echo '<option value="'.esc_attr($value).'"'.($value===$selected?' selected':'').'>'.esc_html($label).'</option>';}echo '</select>';}
function wc_get_products($args){$GLOBALS['product_query_args']=$args;if(isset($GLOBALS['product_query_handler'])&&is_callable($GLOBALS['product_query_handler'])){return call_user_func($GLOBALS['product_query_handler'],$args);}return $GLOBALS['product_query_results']??[];}
function wc_get_product_ids_on_sale(){return $GLOBALS['sale_ids']??[];}
function wc_format_coupon_code($value){return strtolower(trim($value));}
function wc_clear_notices(){$GLOBALS['notices']=[];}
function wc_add_notice($message,$type='success'){$GLOBALS['notices'][$type][]=['notice'=>(string)$message,'data'=>[]];}
function wc_get_notices($type){return $GLOBALS['notices'][$type]??[];}
function wp_send_json_error($data=[], $status=200){throw new JsonReply(false,$data,$status);}
function wp_send_json_success($data=[], $status=200){throw new JsonReply(true,$data,$status);}
function wp_die($message){throw new RuntimeException($message);}
function WC(){return $GLOBALS['wc'];}
function esc_html($value){return htmlspecialchars((string)$value,ENT_QUOTES);}
function esc_html__($value,...$args){return $value;}
function esc_html_e($value,...$args){echo esc_html($value);}
function esc_attr_e($value,...$args){echo esc_attr($value);}
function wp_login_url(){return home_url('/wp-login.php');}
function wp_lostpassword_url(){return home_url('/wp-login.php?action=lostpassword');}
function wc_get_page_permalink($page){return home_url('/'.(['shop'=>'catalog','myaccount'=>'customer-zone'][$page]??$page).'/');}
function wc_get_account_endpoint_url($endpoint){return wc_get_page_permalink('myaccount').$endpoint.'/';}
function wc_get_cart_url(){return home_url('/basket/');}
function wc_get_checkout_url(){return home_url('/pay/');}
function wc_lostpassword_url(){return wc_get_account_endpoint_url('lost-password');}
function get_woocommerce_currency(){return $GLOBALS['currency']??'IRT';}
function get_woocommerce_currency_symbol($currency=''){if(''===$currency)$currency=get_woocommerce_currency();return ['USD'=>'$','IRR'=>'ریال','IRT'=>'تومان'][$currency]??$currency;}
function wc_tax_enabled(){return (bool)($GLOBALS['wc_tax_enabled']??false);}
function wc_get_price_decimals(){return 0;}
function wc_get_price_to_display($product,$args=array()){return (float)(array_key_exists('price',$args)?$args['price']:$product->get_price());}
function wc_get_price_decimal_separator(){return '.';}
function wc_get_price_thousand_separator(){return ',';}
function wc_price($amount,$args=array()){return '<span>'.(isset($args['currency'])?esc_html($args['currency']).' ':'').$amount.'</span>';}
function get_permalink($id=0){if($id instanceof WP_Post){$id=$id->ID;}return home_url('/product/'.$id.'/');}
function get_attachment_link($id){return $GLOBALS['attachment_links'][$id]??home_url('/attachment/'.$id.'/');}
function wp_get_attachment_image_url(...$args){$id=(int)($args[0]??0);$size=$args[1]??'thumbnail';$images=$GLOBALS['attachment_image_urls']??[];if(array_key_exists($id,$images)){$value=$images[$id];if(is_array($value)){if(array_key_exists($size,$value))return $value[$size];if(array_key_exists('default',$value))return $value['default'];return false;}return $value;}return home_url('/image.jpg');}
function attachment_url_to_postid($url){return $GLOBALS['attachment_id_by_url'][$url] ?? 0;}
function wp_get_attachment_image_srcset(...$args){$id=(int)($args[0]??0);$size=$args[1]??'thumbnail';$sets=$GLOBALS['attachment_srcsets']??[];if(array_key_exists($id,$sets)){$value=$sets[$id];if(is_array($value)){if(array_key_exists($size,$value))return $value[$size];if(array_key_exists('default',$value))return $value['default'];return false;}return $value;}return 'https://shop.test/store/image-1024.jpg 1024w, https://shop.test/store/image-2048.jpg 2048w';}
function wp_get_attachment_url($id){if(array_key_exists($id,$GLOBALS['attachment_urls']??[]))return $GLOBALS['attachment_urls'][$id];return home_url('/uploads/'.$id.'.gif');}
function get_post_mime_type($id){return $GLOBALS['attachment_mimes'][$id]??'';}
function wp_get_attachment_metadata($id){if(array_key_exists($id,$GLOBALS['attachment_metadata']??[]))return $GLOBALS['attachment_metadata'][$id];return ['width'=>1200,'height'=>300];}
function wp_get_attachment_image_src($id,$size='thumbnail'){if(array_key_exists($id,$GLOBALS['attachment_image_sources']??[]))return $GLOBALS['attachment_image_sources'][$id];$url=wp_get_attachment_image_url($id,$size);return [$url,1200,300,true];}
function image_get_intermediate_size($id,$size){$id=(int)$id;$generated=$GLOBALS['attachment_generated_sizes']??[];if(array_key_exists($id,$generated)){if(!array_key_exists($size,$generated[$id])||!$generated[$id][$size])return false;return ['file'=>is_string($generated[$id][$size])?$generated[$id][$size]:$size.'.jpg'];}$url=wp_get_attachment_image_url($id,$size);return $url?['file'=>basename((string)(parse_url($url,PHP_URL_PATH)?:$url))]:false;}
function get_theme_mod($name,$default=false){return $GLOBALS['theme_mods'][$name]??$default;}
function wp_remote_get($url,$args=[]){$GLOBALS['provider_calls']=($GLOBALS['provider_calls']??0)+1; $GLOBALS['provider_url']=$url;return $GLOBALS['provider_response']??['response'=>['code'=>200],'body'=>'{"return":{"status":200},"entries":[]}'];}
function wp_remote_post($url,$args=[]){$GLOBALS['provider_args']=$args;$GLOBALS['http_posts'][]=['url'=>$url,'args'=>$args];$GLOBALS['provider_calls']=($GLOBALS['provider_calls']??0)+1;$GLOBALS['provider_url']=$url;if(!empty($GLOBALS['http_post_responses'])&&is_array($GLOBALS['http_post_responses'])){return array_shift($GLOBALS['http_post_responses']);}return $GLOBALS['http_post_response']??$GLOBALS['provider_response']??['response'=>['code'=>200],'body'=>''];}
function wp_safe_remote_post($url,$args=[]){$GLOBALS['safe_http_posts'][]=['url'=>$url,'args'=>$args];return wp_remote_post($url,$args);}
function wp_remote_retrieve_response_code($response){return $response['response']['code'];}
function wp_remote_retrieve_body($response){return $response['body'];}
function wp_create_nonce($action){return 'nonce-'.$action;}
function wp_add_inline_script(...$args){}
function wp_localize_script($handle,$name,$data){$GLOBALS['localized'][$name]=$data;}
function nocache_headers(){$GLOBALS['no_cache']=true;}
function rest_url($path){return home_url('/wp-json/'.ltrim($path,'/'));}
function admin_url($path){return home_url('/wp-admin/'.ltrim($path,'/'));}
function plugin_basename($file){return basename(dirname($file)).'/'.basename($file);}
function plugin_dir_url($file){return home_url('/wp-content/themes/zarrin/'.basename(dirname($file)).'/');}
function test_comment_meta_query_matches($query,$comment_id){
 if(!is_array($query)||!$query)return true;
 $relation=strtoupper($query['relation']??'AND');$matches=[];
 foreach($query as $clause){
  if(!is_array($clause))continue;
  if(isset($clause['relation'])||!isset($clause['key'])){$matches[]=test_comment_meta_query_matches($clause,$comment_id);continue;}
  $key=(string)$clause['key'];$meta=$GLOBALS['comment_meta'][$comment_id]??[];$exists=array_key_exists($key,$meta);$value=$exists?$meta[$key]:null;$compare=strtoupper($clause['compare']??'=');$expected=$clause['value']??'';
  switch($compare){
   case 'NOT EXISTS':$matches[]=!$exists;break;
   case 'EXISTS':$matches[]=$exists;break;
   case '=':$matches[]=$exists&&(string)$value===(string)$expected;break;
   case '!=':$matches[]=$exists&&(string)$value!==(string)$expected;break;
   case '<':$matches[]=$exists&&('NUMERIC'===strtoupper($clause['type']??'')?(float)$value<(float)$expected:$value<$expected);break;
   default:$matches[]=false;break;
  }
 }
 if(!$matches)return true;
 return 'OR'===$relation?in_array(true,$matches,true):!in_array(false,$matches,true);
}
function get_comments($args){
 $GLOBALS['comment_queries'][]=$args;
 $comments=array_values(array_filter($GLOBALS['comments']??[],function($comment)use($args){
  if(($comment->comment_post_ID??1)!=($args['post_id']??1)||($comment->comment_approved??'1')!=='1'||($comment->comment_type??'review')!==($args['type']??'review'))return false;
  return !isset($args['meta_query'])||test_comment_meta_query_matches($args['meta_query'],$comment->comment_ID??0);
 }));
 return isset($args['number']) ? array_slice($comments,$args['offset']??0,$args['number']) : $comments;
}
function get_comment_meta($id,$key,...$args){return $GLOBALS['comment_meta'][$id][$key]??'';}
function update_comment_meta($id,$key,$value){$GLOBALS['comment_meta'][$id][$key]=$value;}
function get_comment($id){return $GLOBALS['comment_objects'][$id]??null;}
function wp_strip_all_shortcodes($text){return preg_replace('/\\[[^\\]]*\\]/u','',(string)$text);}
function wp_insert_post($data,$errors=false){$GLOBALS['inserted_posts'][]=$data;return count($GLOBALS['inserted_posts']);}
function update_post_meta($id,$key,$value){$GLOBALS['post_meta'][$id][$key]=$value;}
function clean_post_cache($id){$GLOBALS['cleaned_posts'][]=(int)$id;}
function wc_delete_product_transients($id){$GLOBALS['deleted_product_transients'][]=(int)$id;}
function woocommerce_wp_checkbox($args){
 $id=(string)($args['id']??'');$value=(string)($args['value']??'');
 echo '<p class="form-field"><label for="'.esc_attr($id).'">'.esc_html($args['label']??'').'</label><input type="checkbox" id="'.esc_attr($id).'" name="'.esc_attr($id).'" value="1"'.('yes'===$value?' checked="checked"':'').' /></p>';
}
function woocommerce_wp_text_input($args){
 $id=(string)($args['id']??'');$value=(string)($args['value']??'');$placeholder=(string)($args['placeholder']??'');
 echo '<p class="form-field"><label for="'.esc_attr($id).'">'.esc_html($args['label']??'').'</label><input type="text" id="'.esc_attr($id).'" name="'.esc_attr($id).'" value="'.esc_attr($value).'" placeholder="'.esc_attr($placeholder).'" /></p>';
}
function wp_trim_words($text,$count,$more=''){return implode(' ',array_slice(explode(' ',$text),0,$count)).$more;}
function wp_trim_excerpt($text){return $text;}
function wp_parse_str($text,&$out){parse_str($text,$out);}
function wc_format_decimal($value){return is_numeric($value)?(string)$value:'';}
function get_queried_object_id(){return $GLOBALS['queried_object_id']??1;}
function is_product(){return $GLOBALS['query_kind']==='product';}
function is_product_category(){return $GLOBALS['query_kind']==='product_category';}
function is_shop(){return $GLOBALS['query_kind']==='shop';}
function is_product_taxonomy(){return in_array($GLOBALS['query_kind']??'',array('product_taxonomy','product_brand','product_attribute'),true);}
function wc_review_ratings_enabled(){return $GLOBALS['ratings_enabled']??true;}
function wc_review_ratings_required(){return $GLOBALS['ratings_required']??true;}
function is_cart(){return $GLOBALS['query_kind']==='cart';}
function sanitize_html_class($class){return preg_replace('/[^A-Za-z0-9_-]/','',$class);}
function is_checkout(){return in_array($GLOBALS['query_kind'],array('checkout','order_received'),true);}
function is_order_received_page(){return $GLOBALS['query_kind']==='order_received';}
function is_account_page(){return $GLOBALS['query_kind']==='account';}
function is_author(){return $GLOBALS['query_kind']==='author';}
function is_date(){return in_array($GLOBALS['query_kind']??'',array('date_year','date_month','date_day'),true);}
function is_year(){return $GLOBALS['query_kind']==='date_year';}
function is_month(){return $GLOBALS['query_kind']==='date_month';}
function is_day(){return $GLOBALS['query_kind']==='date_day';}
function get_year_link($year){return home_url('/date/'.(int)$year.'/');}
function get_month_link($year,$month){return home_url('/date/'.(int)$year.'/'.sprintf('%02d',(int)$month).'/');}
function get_day_link($year,$month,$day){return home_url('/date/'.(int)$year.'/'.sprintf('%02d',(int)$month).'/'.sprintf('%02d',(int)$day).'/');}
function wp_cache_get($key,$group=''){return $GLOBALS['objcache'][$group][$key]??false;}
function wp_cache_set($key,$value,$group='',$ttl=0){$GLOBALS['objcache'][$group][$key]=$value;return true;}
function wp_dequeue_script($handle){$GLOBALS['dequeued_scripts'][]=$handle;}
function wp_dequeue_style($handle){$GLOBALS['dequeued_styles'][]=$handle;}
function is_front_page(){return $GLOBALS['query_kind']==='front';}
function is_singular(){return $GLOBALS['query_kind']==='single';}
function is_category(){return false;}
function is_tag(){return false;}
function is_tax(){return $GLOBALS['query_kind']==='tax';}
function is_post_type_archive(){return $GLOBALS['query_kind']==='archive';}
function is_home(){return $GLOBALS['query_kind']==='blog';}
function is_search(){return $GLOBALS['query_kind']==='search';}
function is_404(){return $GLOBALS['query_kind']==='404';}
function get_query_var($name,$default=''){return $GLOBALS['query_vars'][$name]??$default;}
function wc_get_page_id($name){return 10;}
function get_queried_object(){return $GLOBALS['queried_object']??(object)['term_id'=>2];}
function get_term_link($term){return home_url('/category/gold/');}
function get_post_type_archive_link($type){return home_url('/'.$type.'/');}
function wp_get_canonical_url(){return home_url('/article/');}
function user_trailingslashit($value,$type=''){return rtrim($value,'/').'/';}
function trailingslashit($value){return rtrim($value,'/').'/';}
function add_query_arg($key,$value=null,$url=null){
 if(is_array($key)){ $args=$key; $url=$value; }else{$args=[$key=>$value];}
 $parts=parse_url($url);parse_str($parts['query']??'',$q);$q=array_merge($q,$args);
 foreach($q as $k=>$v)if($v===false)unset($q[$k]);
 return preg_replace('/\?.*$/','',$url).($q?'?'.http_build_query($q):'');
}
if(!function_exists('remove_query_arg')){function remove_query_arg($key,$url=''){if(''===$url)$url=home_url((string)($_SERVER['REQUEST_URI']??'/basket/'));return add_query_arg(array_fill_keys((array)$key,false),$url);}}
if(!function_exists('get_pagenum_link')){function get_pagenum_link($pagenum=1,$escape=true){
 $GLOBALS['get_pagenum_link_calls'][]=[$pagenum,$escape];
 $request=(string)($_SERVER['REQUEST_URI']??'/catalog/');$parts=parse_url($request);$path=preg_replace('~/page/\d+/?$~','/',(string)($parts['path']??'/catalog/'));
 $url=add_query_arg($_GET,home_url($path));return $escape?str_replace('&','&amp;',$url):$url;
}}
class WP_User {
 public $ID; public $roles; public $caps=[]; public $user_login; public $user_pass=''; public $display_name='Test customer'; public $user_email='test@example.invalid';
 function __construct($id,$roles=['customer']){$this->ID=$id;$this->roles=$roles;$this->user_login='customer'.$id;}
 function exists(){return $this->ID>0;}
}
class JsonReply extends RuntimeException {
 public $success;public $data;public $status;
 function __construct($success,$data,$status){parent::__construct('JSON response');$this->success=$success;$this->data=$data;$this->status=$status;}
}
class WC_Product_Attribute {
 private $id=0; private $name=''; private $options=[]; private $position=0; private $visible=false; private $variation=false;
 function set_id($value){$this->id=(int)$value;}
 function get_id(){return $this->id;}
 function set_name($value){$this->name=(string)$value;}
 function get_name(){return $this->name;}
 function set_options($value){$this->options=(array)$value;}
 function get_options(){return $this->options;}
 function set_position($value){$this->position=(int)$value;}
 function get_position(){return $this->position;}
 function set_visible($value){$this->visible=(bool)$value;}
 function get_visible(){return $this->visible;}
 function set_variation($value){$this->variation=(bool)$value;}
 function get_variation(){return $this->variation;}
 function is_taxonomy(){return $this->id>0;}
}
class WC_Product {
 public $id;public $weight='';public $length='';public $width='';public $height='';public $type='simple';public $status='publish';public $visibility='visible';public $sold=false;public $stock=20;public $stock_status=null;public $featured=false;public $manage_stock=false;public $parent=0;public $children=[];public $variationCalls=0;public $meta=[];public $image_id=0;public $attributes=[];public $save_count=0;
 function __construct($id){$this->id=$id;}
 function exists(){return true;}
 function get_id(){return $this->id;}
 function get_date_created(){return $GLOBALS['product_dates'][$this->id]??null;}
 function update_meta_data($key,$value){$this->meta[$key]=$value;}
 function delete_meta_data($key){unset($this->meta[$key]);}
 function get_meta($key,$single=true){return array_key_exists($key,$this->meta)?$this->meta[$key]:get_post_meta($this->id,$key,$single);}
 function save(){++$this->save_count;$GLOBALS['product_attributes'][$this->id]=$this->attributes?:($GLOBALS['product_attributes'][$this->id]??[]);foreach($this->meta as $key=>$value)$GLOBALS['post_meta'][$this->id][$key]=$value;return $this->id;}
 function set_attributes($attributes){$this->attributes=(array)$attributes;$GLOBALS['product_attributes'][$this->id]=$this->attributes;}
 function is_type($type){return is_array($type)?in_array($this->type,$type):$this->type===$type;}
 function get_type(){return $this->type;}
 function get_status(){return $this->status;}
 function get_catalog_visibility(){return $this->visibility;}
 function get_featured(){return $this->featured;}
 function get_stock_status($context='view'){return is_string($this->stock_status)?$this->stock_status:($this->stock>0?'instock':'outofstock');}
 function get_parent_id(){return $this->parent;}
 function is_sold_individually(){return $this->sold;}
 function is_purchasable(){return $this->status==='publish';}
 function is_in_stock(){return $this->stock>0;}
 function managing_stock(){return $this->manage_stock;}
 function get_manage_stock($context='view'){return 'variation'===$this->type&&!$this->manage_stock&&$this->parent>0&&'view'===$context?'parent':$this->manage_stock;}
 function get_stock_quantity($context='view'){return $this->stock;}
 function backorders_allowed(){return false;}
 function get_max_purchase_quantity(){return $this->sold?1:$this->stock;}
 function has_enough_stock($quantity){return $quantity<=$this->stock;}
 function get_stock_managed_by_id(){return $this->manage_stock?$this->id:($this->parent?:$this->id);}
 function get_children(){return $this->children;}
 function get_available_variations(){$this->variationCalls++;return ['test-variation'];}
 function get_image_id(){return $this->image_id;}
 function get_image($size='woocommerce_thumbnail',$attr=array()){return '<img src="'.esc_url(home_url('/product-image-'.$this->id.'.jpg')).'" width="300" height="300" alt="" />';}
 function get_variation_prices($for_display=false){return $GLOBALS['variation_prices'][$this->id]??array('regular_price'=>array(),'sale_price'=>array(),'price'=>array());}
 function get_name(){return 'Public product';}
 function get_weight(){return $this->weight;}
 function get_length(){return $this->length;}
 function get_width(){return $this->width;}
 function get_height(){return $this->height;}
 function get_sku(){return (string)($GLOBALS['product_skus'][$this->id]??'');}
 function get_global_unique_id(){return (string)($GLOBALS['product_global_unique_ids'][$this->id]??'');}
 function get_attributes(){return $GLOBALS['product_attributes'][$this->id]??[];}
 function get_price_html(){return $GLOBALS['product_price_html'][$this->id]??'100';}
 function is_on_sale(){return true;}
 function get_date_on_sale_to(){return null;}
 function get_price($context='view'){ return $GLOBALS['product_prices'][$this->id]['price']??0.0;}
 function get_regular_price($context='view'){return $GLOBALS['product_prices'][$this->id]['regular']??0.0;}
 function get_cross_sell_ids(){return $GLOBALS['product_cross_sells'][$this->id]??[];}
 function get_category_ids(){return $GLOBALS['product_category_ids'][$this->id]??[];}
 function get_default_attributes(){return $GLOBALS['product_defaults'][$this->id]??[];}
 function get_permalink(){return home_url('/product/'.$this->id.'/');}
 function get_short_description(){return 'Short description';}
 function get_description(){return 'Product description';}
 // R84 — متدهایی که قالبِ کارتِ محصول (`woocommerce/content-product.php`)
 // در زمانِ رندر صدا می‌زند. بدونِ این‌ها هیچ تستی نمی‌توانست قالب را واقعاً
 // رندر کند و خطاهای زمانِ اجرا (مثل «Undefined constant» نسخهٔ 1.65) دیده
 // نمی‌شدند — همان شکافی که یک باگِ واقعی را تا روی سرورِ زنده برد.
 function is_visible(){return true;}
 function get_variation_attributes(){return (array)($GLOBALS['variation_attributes'][$this->id]??[]);}
 function get_variation_price($min_or_max='min',$for_display=false){$range=$GLOBALS['variation_price_ranges'][$this->id]['price']??null;if(is_array($range)&&array_key_exists($min_or_max,$range))return $range[$min_or_max];return $GLOBALS['product_prices'][$this->id]['price']??0.0;}
 function get_variation_regular_price($min_or_max='min',$for_display=false){$range=$GLOBALS['variation_price_ranges'][$this->id]['regular']??null;if(is_array($range)&&array_key_exists($min_or_max,$range))return $range[$min_or_max];return $GLOBALS['product_prices'][$this->id]['regular']??0.0;}
 function get_sale_price($context='view'){return ($GLOBALS['product_prices'][$this->id]['regular']??0.0)>($GLOBALS['product_prices'][$this->id]['price']??0.0)?($GLOBALS['product_prices'][$this->id]['price']??0.0):'';}
 function get_total_sales(){return (int)($GLOBALS['product_sales'][$this->id]??0);}
 function get_review_count(){return (int)($GLOBALS['product_review_counts'][$this->id]??0);}
 function get_average_rating(){return (float)($GLOBALS['product_avg_ratings'][$this->id]??0.0);}
 function get_gallery_image_ids(){return (array)($GLOBALS['product_gallery_ids'][$this->id]??[]);}
 function add_to_cart_url(){return home_url('/?add-to-cart='.$this->id);}
}
class WC_Product_Variation extends WC_Product {
 function __construct($id){parent::__construct($id);$this->type='variation';}
}
class WooCommerce {}
class FakeSession { public $data=[]; public $sessionExists=false; public $customerCookieCalls=[];
 function get($key){return $this->data[$key]??null;}
 function set($key,$value){$this->data[$key]=$value;}
 function has_session(){return $this->sessionExists;}
 function set_customer_session_cookie($set=true){$this->customerCookieCalls[]=$set;}
 function __unset($key){unset($this->data[$key]);}
}
class FakeCart {
 public $items=[]; public $added=0;public $changed=0; public $addFails=false;public $mutateOnFailure=false; public $fees=[];public $addCalls=[];public $totalsCalls=0;public $quantityRefreshArgs=[];public $stockCheckCalls=0;public $cartContentsTotal=0.0;
 function get_cart(){return $this->items;}
 function get_cart_contents_total(){return $this->cartContentsTotal;}
 function is_empty(){return empty($this->items);}
 function add_fee($name,$amount,$taxed=true){$this->fees[]=[$name,$amount];return true;}
 function get_cart_item($key){return $this->items[$key]??[];}
 function remove_cart_item($key){if(!isset($this->items[$key]))return false;unset($this->items[$key]);return true;}
 function set_quantity($key,$quantity,$refresh=true){$this->changed++;$this->quantityRefreshArgs[]=$refresh;if(!$quantity)return $this->remove_cart_item($key);$this->items[$key]['quantity']=$quantity;if($refresh)$this->calculate_totals();return true;}
 function add_to_cart($id,$qty,$variation=0,$attrs=[]){$this->added++;$this->addCalls[]=[$id,$qty,$variation,$attrs];if(!$this->addFails||$this->mutateOnFailure)$this->items['new']=['data'=>wc_get_product($variation?:$id),'product_id'=>$id,'variation_id'=>$variation,'variation'=>$attrs,'quantity'=>$qty];return $this->addFails?false:'new';}
 public $stockFail=false;
 function check_cart_item_stock(){$this->stockCheckCalls++;return $this->stockFail?new WP_Error('out-of-stock','stub stock failure'):true;}
 function get_cart_item_quantities(){$out=[];foreach($this->items as $item){$id=$item['data']->get_stock_managed_by_id();$out[$id]=($out[$id]??0)+$item['quantity'];}return $out;}
 function calculate_totals(){$this->totalsCalls++;}
 function get_product_subtotal($product,$qty){return '100';}
 function get_applied_coupons(){return [];}
 function get_cart_contents_count(){return array_sum(array_column($this->items,'quantity'));}
 function get_total($context='view'){return 1250000.0;}
 function get_subtotal(){return 100;}
 function get_discount_total(){return 0;}
}
class FakeWpdb {
 public $options='wp_options';public $posts='wp_posts';public $comments='wp_comments';public $postmeta='wp_postmeta';public $term_relationships='wp_term_relationships';public $term_taxonomy='wp_term_taxonomy';public $terms='wp_terms';public $wc_product_meta_lookup='wp_wc_product_meta_lookup';public $prefix='wp_';public $insert_id=0;
 function prepare($sql,...$args){return serialize([$sql,$args]);}
 function get_charset_collate(){return '';}
 function get_var($prepared){
  [$sql,$args]=unserialize($prepared);
  if(preg_match('~/\\* jluxe_diag:([^ ]+) \\*/~',$sql,$diagnostic_match)){ $GLOBALS['diagnosis_sql_queries'][$diagnostic_match[1]]=$sql; return (int)($GLOBALS['diagnosis_sql_counts'][$diagnostic_match[1]]??0); }
  if(strpos($sql,'SELECT COUNT(*) FROM wp_posts p WHERE p.post_type = %s AND p.post_status = %s AND EXISTS (SELECT 1 FROM wp_postmeta stock')===0){$GLOBALS['llms_active_stock_sql']=$sql;return (int)($GLOBALS['llms_active_stock_count']??0);}
  if(strpos($sql,'SHOW TABLES LIKE')===0)return !empty($GLOBALS['llms_lookup_table_exists'])?(string)($args[0]??''):null;
  if(strpos($sql,'SELECT option_value')===0)return isset($GLOBALS['options'][$args[0]])?maybe_serialize($GLOBALS['options'][$args[0]]):null;
  if(strpos($sql,'SELECT id FROM wp_jluxe_stock_alerts WHERE id = %d AND notification_sent_at IS NULL')===0){$row=$GLOBALS['stock_alert_rows'][(int)($args[0]??0)]??null;return $row&&null===$row['notification_sent_at']?(int)$args[0]:null;}
  if(strpos($sql,'SELECT id FROM wp_jluxe_stock_alerts')===0){
   if(!empty($GLOBALS['stock_alert_db_error']))return false;
   foreach($GLOBALS['stock_alert_rows']??[] as $row){if($row['product_id']===(int)$args[0]&&$row['variation_id']===(int)$args[1]&&$row['phone_hash']===$args[2])return $row['id'];}
   return null;
  }
  if(strpos($sql,'SELECT COUNT(*) FROM wp_jluxe_stock_alerts')===0){return count($GLOBALS['stock_alert_rows']??[]);}
  if(strpos($sql,'SELECT meta_value FROM wp_postmeta')===0){
   $post_id=(int)($args[0]??0);$meta_key=(string)($args[1]??'');
   return array_key_exists($meta_key,$GLOBALS['post_meta'][$post_id]??array())?maybe_serialize($GLOBALS['post_meta'][$post_id][$meta_key]):null;
  }
  throw new RuntimeException('Unexpected SQL read: '.$sql);
 }
 function query($prepared){
  [$sql,$args]=unserialize($prepared);$key=$args[0];
  if(strpos($sql,'INSERT IGNORE')===0){if(array_key_exists($key,$GLOBALS['options']))return 0;$GLOBALS['options'][$key]=$args[1];return 1;}
  if(strpos($sql,'DELETE FROM')===0){if(isset($GLOBALS['options'][$key])&&maybe_serialize($GLOBALS['options'][$key])===$args[1]){unset($GLOBALS['options'][$key]);return 1;}return 0;}
  if(strpos($sql,'UPDATE wp_jluxe_chat_sessions SET last_message_at = %s, last_activity = %s, unread = %d')===0){
   $id=(int)end($args);if(!isset($GLOBALS['live_chat_sessions'][$id]))return 0;$row=&$GLOBALS['live_chat_sessions'][$id];$row['last_message_at']=$args[0];$row['last_activity']=$args[1];$row['unread']=(int)$args[2];if(false!==strpos($sql,'unread_admin = unread_admin + 1'))$row['unread_admin']=(int)($row['unread_admin']??0)+1;return 1;
  }
  if(strpos($sql,'UPDATE wp_jluxe_chat_sessions SET unread_admin = unread_admin + 1 WHERE id = %d')===0){$id=(int)($args[0]??0);if(!isset($GLOBALS['live_chat_sessions'][$id]))return 0;$GLOBALS['live_chat_sessions'][$id]['unread_admin']=(int)($GLOBALS['live_chat_sessions'][$id]['unread_admin']??0)+1;return 1;}
  throw new RuntimeException('Unexpected SQL write: '.$sql);
 }
 function insert($table,$data,$format=null){
  if($table==='wp_jluxe_chat_sessions'){
   $GLOBALS['live_chat_sessions']=$GLOBALS['live_chat_sessions']??[];$id=count($GLOBALS['live_chat_sessions'])+1;$this->insert_id=$id;
   $GLOBALS['live_chat_sessions'][$id]=array_merge(array('id'=>$id,'mode'=>'ai','customer_name'=>'','phone'=>'','page_url'=>'','page_title'=>'','unread'=>0,'unread_admin'=>0,'pinned'=>0,'last_customer_seen_at'=>null,'last_message_at'=>'','last_activity'=>'','created_at'=>''),$data);return 1;
  }
  if($table==='wp_jluxe_chat_messages'){
   $GLOBALS['live_chat_messages']=$GLOBALS['live_chat_messages']??[];$id=count($GLOBALS['live_chat_messages'])+1;$this->insert_id=$id;
   $GLOBALS['live_chat_messages'][$id]=array_merge(array('id'=>$id),$data);return 1;
  }
  if($table!=='wp_jluxe_stock_alerts')return false;
  foreach($GLOBALS['stock_alert_rows']??[] as $row){if($row['product_id']===$data['product_id']&&$row['variation_id']===$data['variation_id']&&$row['phone_hash']===$data['phone_hash'])return false;}
  $id=count($GLOBALS['stock_alert_rows']??[])+1;$GLOBALS['stock_alert_rows'][$id]=array_merge(['id'=>$id],$data);return 1;
 }
 function get_col($prepared){
  [$sql,$args]=unserialize($prepared);
  if(strpos($sql,'SELECT l.product_id FROM wp_wc_product_meta_lookup')===0){$GLOBALS['llms_bestseller_sql']=$sql;return (array)($GLOBALS['llms_bestseller_ids']??[]);}
  throw new RuntimeException('Unexpected SQL column read: '.$sql);
 }
 function get_row($prepared,$output=null){
  [$sql,$args]=unserialize($prepared);
  if(strpos($sql,'woocommerce_api_keys')!==false)return $GLOBALS['woocommerce_api_keys'][(string)($args[0]??'')]??null;
  if(strpos($sql,'SELECT * FROM wp_jluxe_chat_sessions WHERE token_hash = %s')===0){foreach($GLOBALS['live_chat_sessions']??[] as $row){if(($row['token_hash']??'')===(string)($args[0]??''))return $row;}return null;}
  if(strpos($sql,'SELECT * FROM wp_jluxe_chat_sessions WHERE id = %d')===0)return $GLOBALS['live_chat_sessions'][(int)($args[0]??0)]??null;
  throw new RuntimeException('Unexpected SQL row read: '.$sql);
 }
 function get_results($prepared,$output=null){
  if(isset($GLOBALS['jluxe_search_sql_handler'])&&is_callable($GLOBALS['jluxe_search_sql_handler']))return call_user_func($GLOBALS['jluxe_search_sql_handler'],$prepared,$output);
  [$sql,$args]=unserialize($prepared);
  if(strpos($sql,'SELECT option_name, option_value FROM wp_options')===0){$rows=[];foreach($GLOBALS['options']??[] as $name=>$value){if(strpos((string)$name,'jluxe_ai_q_')===0)$rows[]=['option_name'=>$name,'option_value'=>maybe_serialize($value)];}return array_slice($rows,0,500);}
  if(strpos($sql,'SELECT id, product_id, variation_id, phone_cipher FROM wp_jluxe_stock_alerts WHERE notification_sent_at IS NULL ORDER BY id ASC LIMIT %d')===0 && 50===(int)($args[0]??0)){
   if(!empty($GLOBALS['stock_alert_db_error']))return null;
   $GLOBALS['stock_alert_reconcile_query']=$sql;$GLOBALS['stock_alert_reconcile_args']=$args;$rows=[];foreach($GLOBALS['stock_alert_rows']??[] as $row){if(null===$row['notification_sent_at']){$rows[]=['id'=>$row['id'],'product_id'=>$row['product_id'],'variation_id'=>$row['variation_id'],'phone_cipher'=>$row['phone_cipher']];if(count($rows)>=50)break;}}return $rows;
  }
  if(strpos($sql,'SELECT id, phone_cipher FROM wp_jluxe_stock_alerts')===0){
   if(!empty($GLOBALS['stock_alert_db_error']))return null;
   $rows=[];foreach($GLOBALS['stock_alert_rows']??[] as $row){if($row['product_id']===(int)$args[0]&&$row['variation_id']===(int)$args[1]&&$row['notification_sent_at']===null){$rows[]=['id'=>$row['id'],'phone_cipher'=>$row['phone_cipher']];if(count($rows)>=100)break;}}
   return $rows;
  }
  if(strpos($sql,'SELECT id, product_id, variation_id, phone_cipher, created_at, notification_sent_at, manual_notification_sent_at FROM wp_jluxe_stock_alerts WHERE id = %d LIMIT 1')===0){
   $row=$GLOBALS['stock_alert_rows'][(int)$args[0]]??null;
   return $row?[$row]:[];
  }
  if(strpos($sql,'SELECT id, product_id, variation_id, phone_cipher, created_at, notification_sent_at, manual_notification_sent_at FROM wp_jluxe_stock_alerts ORDER BY')===0){
   $rows=array_values($GLOBALS['stock_alert_rows']??[]);
   usort($rows,function($a,$b){$date=strcmp((string)($b['created_at']??''),(string)($a['created_at']??''));return 0!==$date?$date:((int)$b['id']-(int)$a['id']);});
   return array_slice($rows,(int)($args[1]??0),(int)($args[0]??25));
  }
  throw new RuntimeException('Unexpected SQL result read: '.$sql);
 }
 function update($table,$data,$where,$format=null,$where_format=null){
  if($table==='wp_jluxe_chat_sessions'){$id=(int)($where['id']??0);if(!isset($GLOBALS['live_chat_sessions'][$id]))return 0;$GLOBALS['live_chat_sessions'][$id]=array_merge($GLOBALS['live_chat_sessions'][$id],$data);return 1;}
  if($table!=='wp_jluxe_stock_alerts')return false;
  foreach($GLOBALS['stock_alert_rows']??[] as $id=>$row){
   if((int)$id===(int)($where['id']??0)&&(!array_key_exists('notification_sent_at',$where)||$row['notification_sent_at']===$where['notification_sent_at'])){$GLOBALS['stock_alert_rows'][$id]=array_merge($row,$data);return 1;}
  }
  return 0;
 }
}
$GLOBALS['wc']=(object)['cart'=>new FakeCart()];
$GLOBALS['wpdb']=new FakeWpdb();
$GLOBALS['users'][42]=new WP_User(42);
$GLOBALS['query_kind']='shop';
$_SERVER['REMOTE_ADDR']='192.0.2.8';
set_error_handler(function($severity,$message,$file,$line){if(error_reporting()&$severity)throw new ErrorException($message,0,$severity,$file,$line);return false;});

function get_post_meta($id,$key,...$args){return $GLOBALS['post_meta'][$id][$key]??'';}
function wp_get_post_parent_id($id){return absint($GLOBALS['post_parent_ids'][$id]??0);}

function get_locale(){return 'fa_IR';}
function untrailingslashit($text){return rtrim($text,'/');}
function get_header(){}
function get_footer(){}
function is_wc_endpoint_url($endpoint){return ($GLOBALS['endpoint']??'')===$endpoint;}
function do_shortcode($code){return '<form data-woo-account>Native Woo account recovery</form>';}
class WP_Query {
 public $args;
 public $posts=[];
 public $found_posts=0;
 public $max_num_pages=0;
 function __construct($args=[]){
  $this->found_posts=(int)($GLOBALS['wp_query_found_posts']??0);
  $this->max_num_pages=(int)($GLOBALS['wp_query_max_num_pages']??0);
  $this->args=$args;
  $GLOBALS['wp_query_calls'][]=$args;
  if(isset($GLOBALS['wp_query_handler']) && is_callable($GLOBALS['wp_query_handler'])){
   $posts=call_user_func($GLOBALS['wp_query_handler'],$args);
   $this->posts=is_array($posts)?$posts:[];
  }else{
   $this->posts=is_array($GLOBALS['wp_query_result']??null)?$GLOBALS['wp_query_result']:[];
  }
 }
 function get($key){return $this->args[$key]??null;}
 function set($key,$value){$this->args[$key]=$value;}
 function is_main_query(){return !empty($this->args['is_main_query']);}
 function is_search(){return !empty($this->args['is_search']);}
 function is_post_type_archive($post_type=''){
  if(empty($this->args['is_post_type_archive']))return false;
  if(''===$post_type)return true;
  $archive_type=$this->args['archive_post_type']??$this->args['post_type']??'';
  return is_array($archive_type)?in_array($post_type,$archive_type,true):$post_type===$archive_type;
 }
 function is_tax($taxonomies=''){
  $queried=(array)($this->args['queried_taxonomies']??array());
  if(''===$taxonomies)return !empty($queried);
  return (bool)array_intersect($queried,(array)$taxonomies);
 }
}
function wp_reset_postdata(){}
function wp_timezone(){return new DateTimeZone('Asia/Tehran');}
function wp_date($format,$timestamp,$timezone=null){return (new DateTimeImmutable('@'.$timestamp))->setTimezone($timezone??wp_timezone())->format($format);}
const OBJECT='OBJECT';
const ARRAY_A='ARRAY_A';
function dbDelta($sql){$GLOBALS['dbdelta_calls'][]=$sql;return [];}
class WP_Post { public $ID=1; public $post_status='publish'; public $post_password=''; public $post_type='product'; public $post_title=''; public $post_name=''; public $post_content=''; }
function get_page_by_path($slug,...$args){return $GLOBALS['existing_pages'][$slug]??null;}
function taxonomy_exists($taxonomy){return array_key_exists($taxonomy,$GLOBALS['taxonomies']??[]);}
function get_object_taxonomies($object_type,$output='names'){$taxonomies=$GLOBALS['object_taxonomies'][$object_type]??('product'===$object_type?array('product_cat','product_tag','product_brand','pa_color'):array());return is_array($taxonomies)?$taxonomies:array();}
function get_term_by($field,$value,$taxonomy){$terms=$GLOBALS['terms_by_slug'][$taxonomy]??[];if(isset($terms[$value]))return $terms[$value];foreach($terms as $slug=>$term){if(!is_object($term))continue;if('slug'===$field&&isset($term->slug)&&(string)$term->slug===(string)$value)return $term;if('name'===$field&&isset($term->name)&&(string)$term->name===(string)$value)return $term;}return false;}
function wp_count_posts($type='post'){return (object)($GLOBALS['post_counts'][$type]??[]);}
function wp_update_post($data,$errors=false){$GLOBALS['updated_posts'][]=$data;return $data['ID']??0;}
function wp_safe_redirect($url,$status=302){$GLOBALS['redirects'][]=$url;if(!empty($GLOBALS['throw_redirect']))throw new RuntimeException('TEST_REDIRECT:'.$url);return true;}
function wp_nonce_field(...$a){if(isset($a[3])&&false===$a[3])return '<input type="hidden" name="'.esc_attr((string)($a[1]??'_wpnonce')).'" value="test" />';echo '';return '';}


class WP_REST_Server { const READABLE='GET'; const CREATABLE='POST'; }
function register_rest_route($namespace,$route,$args){$GLOBALS['routes'][$namespace.$route]=$args;}

function wc_reviews_enabled(){return get_option('woocommerce_enable_reviews','yes')==='yes';}

function is_multisite(){return $GLOBALS['multisite']??false;}

/* — R32: هوش مصنوعی دیدگاه‌ها (پاسخ خودکار + خلاصهٔ قابل‌ویرایش) — */
class WP_Comment { public $comment_ID=1; public $comment_post_ID=1; public $comment_parent=0; public $comment_approved="1"; public $comment_type="comment"; public $comment_author=""; public $comment_author_email=""; public $comment_author_url=""; public $comment_content=""; public $comment_date=""; public $comment_date_gmt=""; public $user_id=0; }
function get_post($id=0){ $id=(int)$id; $data=$GLOBALS['posts'][$id]??null; if(!$data){return null;} $post=new WP_Post(); foreach($data as $k=>$v){$post->$k=$v;} return $post; }
function get_the_title($id=0){ return get_post_field('post_title',$id); }
function get_posts($args=[]){ $GLOBALS['post_queries'][]=$args; $out=[]; foreach(($GLOBALS['sites_posts']??[]) as $p){ if(($args['post_type']??'post')!==($p['post_type']??'post')) continue; if(($args['post_status']??'publish')!==($p['post_status']??'publish')) continue; $out[]=(int)$p['ID']; } if(in_array($args['orderby']??'',array('ID','id'),true))sort($out,SORT_NUMERIC); $limit=(int)($args['posts_per_page']??$args['numberposts']??5);return array_slice($out,max(0,(int)($args['offset']??0)),$limit<0?null:max(0,$limit)); }
function wp_insert_comment($data){ static $next=5000; $id=$next++; $comment=new WP_Comment(); foreach(array('comment_ID'=>$id,'comment_parent'=>0,'comment_author'=>'','comment_author_email'=>'','comment_content'=>'','comment_approved'=>1,'comment_type'=>'comment') as $k=>$v){$comment->$k=$v;} foreach($data as $k=>$v){$comment->$k=$v;} $GLOBALS['comments'][$id]=$comment; $GLOBALS['comment_objects'][$id]=$comment; $GLOBALS['inserted_comments'][]=$comment; return $id; }
function delete_post_meta($id,$key){ unset($GLOBALS['post_meta'][$id][$key]); return true; }
function wp_schedule_event($time,$recurrence,$hook,$args=[]){$GLOBALS['scheduled'][$hook.'|'.json_encode($args)]=[$time,$hook,$args,$recurrence];return true;}
function wp_clear_scheduled_hook($hook){ $removed=0; foreach(array_keys($GLOBALS['scheduled']??[]) as $k){ if(strpos($k,$hook.'|')===0){ unset($GLOBALS['scheduled'][$k]); ++$removed; } } return $removed; }

/* — R34..R39: طراحی/UX (۴۰۴، توکن‌ها، آیکون‌ها، بردکرامب، نوار چسبان، preload فونت) — */
class WP_Term { public $term_id=7; public $name='دسته'; public $parent=0; public $slug='cat'; public $taxonomy='product_cat'; public $count=0; public $description=''; }
function wc_get_product_terms($id,$tax,$args=[]){
 $terms=$GLOBALS['product_terms'][$id]??[];
 if(is_array($terms)&&isset($terms[$tax])&&is_array($terms[$tax]))return $terms[$tax];
 return $terms;
}
function get_term($id,$tax){ return ($GLOBALS['terms_by_id'][$id]??null) ?: new WP_Error('invalid_term','Term not found'); }
function get_search_query(){ return $GLOBALS['search_query']??''; }
// R88 — PWA
function has_site_icon(){ return !empty($GLOBALS['site_icon']); }
function get_site_icon_url($size=512){ return !empty($GLOBALS['site_icon']) ? home_url('/wp-content/uploads/icon-'.$size.'.png') : ''; }
function status_header($code){ $GLOBALS['status_header']=$code; }
if(!function_exists('wp_hash_password')){function wp_hash_password($p){return password_hash((string)$p,PASSWORD_DEFAULT);}}
if(!function_exists('wp_check_password')){function wp_check_password($p,$h,$id=''){return password_verify((string)$p,(string)$h);}}
if(!function_exists('checked')){function checked($a,$b=true,$echo=true){$r=((string)$a===(string)$b)?' checked=\'checked\'':'';if($echo)echo $r;return $r;}}
if(!function_exists('selected')){function selected($a,$b=true,$echo=true){$r=((string)$a===(string)$b)?' selected=\'selected\'':'';if($echo)echo $r;return $r;}}
if(!function_exists('disabled')){function disabled($a,$b=true,$echo=true){$r=((string)$a===(string)$b)?' disabled=\'disabled\'':'';if($echo)echo $r;return $r;}}
if(!function_exists('esc_textarea')){function esc_textarea($s){return htmlspecialchars((string)$s,ENT_QUOTES);}}
if(!function_exists('get_terms')){function get_terms($args=array()){
 $out=array();
 foreach($GLOBALS['test_terms']??array() as $t){
  if(isset($args['taxonomy'])&&$t->taxonomy!==$args['taxonomy'])continue;
  if(array_key_exists('parent',$args)&&(int)$t->parent!==(int)$args['parent'])continue;
  if(!empty($args['hide_empty'])&&(int)$t->count<1)continue;
  if(isset($args['name__like'])&&stripos((string)$t->name,(string)$args['name__like'])===false)continue;
  if(isset($args['object_ids'])){
   $ids=array_map('intval',(array)$args['object_ids']);
   $objects=$GLOBALS['test_term_objects'][$t->taxonomy][(int)$t->term_id]??array();
   if(!array_intersect($ids,array_map('intval',(array)$objects)))continue;
  }
  $out[]=$t;
 }
 if(($args['orderby']??'')==='count'){
  usort($out,static function($a,$b)use($args){$order=($args['order']??'ASC')==='DESC'?-1:1;return $order*((int)$a->count<=>(int)$b->count);});
 }
 if(isset($args['number'])&&(int)$args['number']>0)$out=array_slice($out,0,(int)$args['number']);
 return $out;
}}
if(!function_exists('term_exists')){function term_exists($id,$tax=''){return isset($GLOBALS['terms_by_id'][(int)$id])?array('term_id'=>(int)$id):null;}}
if(!function_exists('get_term_meta')){function get_term_meta($id,$key='',$single=false){return $GLOBALS['term_meta'][(int)$id][$key]??'';}}
if(!function_exists('update_term_meta')){function update_term_meta($id,$key,$value){$GLOBALS['term_meta'][(int)$id][$key]=$value;return true;}}
if(!function_exists('delete_term_meta')){function delete_term_meta($id,$key){unset($GLOBALS['term_meta'][(int)$id][$key]);return true;}}
if(!function_exists('get_the_terms')){function get_the_terms($id,$taxonomy){$terms=$GLOBALS['product_terms'][$id][$taxonomy]??[];return is_array($terms)?$terms:[];}}
if(!function_exists('get_ancestors')){function get_ancestors($id,$taxonomy,$resource_type='taxonomy'){$term=$GLOBALS['terms_by_id'][(int)$id]??null;$out=[];while($term&&($parent=(int)($term->parent??0))>0){$out[]=$parent;$term=$GLOBALS['terms_by_id'][$parent]??null;}return $out;}}
if(!function_exists('is_paged')){function is_paged(){return !empty($GLOBALS['is_paged']);}}
if(!function_exists('wp_dropdown_pages')){function wp_dropdown_pages($a=array()){echo '<select name="'.htmlspecialchars((string)($a['name']??''),ENT_QUOTES).'"></select>';}}
if(!function_exists('is_page')){function is_page(...$a){return !empty($GLOBALS['is_page']);}}

// The real Woo helper owns public/private item-meta filtering and formatting.
function wc_display_item_meta( $item, $args = array() ) {
 $GLOBALS['item_meta_calls'][] = array( $item, $args );
 return '<ul class="wc-item-meta"><li>سایز: XL</li></ul>';
}
function wc_get_account_orders_actions( $order ) {
 $GLOBALS['account_action_calls'][] = $order->get_id();
 return $GLOBALS['account_actions_fixture'] ?? array();
}

if(!function_exists('wp_attachment_is_image')){function wp_attachment_is_image($id){$id=(int)$id;if(!empty($GLOBALS['product_manager_images'][$id]))return true;if(array_key_exists($id,$GLOBALS['attachment_images']??[]))return (bool)$GLOBALS['attachment_images'][$id];return 0===strpos((string)($GLOBALS['attachment_mimes'][$id]??''),'image/');}}
if(!function_exists('get_post_thumbnail_id')){function get_post_thumbnail_id($id){return (int)($GLOBALS['post_thumbnails'][(int)$id]??0);}}
if(!function_exists('is_user_logged_in')){function is_user_logged_in(){return !empty($GLOBALS['logged_in']);}}
if(!function_exists('wp_check_filetype_and_ext')){function wp_check_filetype_and_ext($file,$filename,$mimes=null){$ext=strtolower(pathinfo((string)$filename,PATHINFO_EXTENSION));$GLOBALS['filetype_mime_checks'][]=$mimes;$type='';foreach(is_array($mimes)?$mimes:array() as $extensions=>$mime){if(preg_match('/^(?:'.$extensions.')$/i',$ext)){$type=(string)$mime;break;}}return ['ext'=>$type?$ext:false,'type'=>$type,'proper_filename'=>false];}}
if(!function_exists('wp_get_attachment_image')){function wp_get_attachment_image($id,$size='thumbnail',$icon=false,$attr=[]){return '<img src="'.esc_url(wp_get_attachment_image_url($id,is_array($size)?'thumbnail':$size)).'" alt="'.esc_attr($attr['alt']??'').'" />';}}
if(!function_exists('wp_delete_attachment')){function wp_delete_attachment($id,$force=false){$GLOBALS['deleted_attachments'][]=[(int)$id,(bool)$force];return true;}}
if(!function_exists('get_post_field')){function get_post_field($field,$id){return $GLOBALS['posts'][(int)$id][$field]??'';}}
if(!function_exists('sanitize_file_name')){function sanitize_file_name($name){return preg_replace('/[^A-Za-z0-9._-]/','-',basename((string)$name));}}
if(!function_exists('get_attached_file')){function get_attached_file($id){return $GLOBALS['attached_files'][(int)$id]??'';}}

if(!function_exists('sanitize_mime_type')){function sanitize_mime_type($mime){return preg_replace('/[^a-zA-Z0-9.+\/-]/','',(string)$mime);}}
if(!function_exists('get_post_time')){function get_post_time($format='U',$gmt=false,$post=null){$id=is_object($post)?($post->ID??0):(int)$post;return $GLOBALS['post_times'][$id]??'2025-04-03T02:01:00+00:00';}}
if(!function_exists('is_page_template')){function is_page_template($template=''){return false;}}

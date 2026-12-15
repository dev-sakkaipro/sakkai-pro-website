"""Membuat staging/blueprint.json dan link WordPress Playground dari isi repo.

Pemakaian: python3 tools/buat_link_playground.py <folder repo> <file link keluaran>
"""
import base64, json, os, sys, urllib.parse

repo, out = sys.argv[1], sys.argv[2]
bp = json.load(open(os.path.join(repo, 'staging/blueprint.json')))

def b64(path):
    return base64.b64encode(open(os.path.join(repo, path), 'rb').read()).decode()

# Urutan: plugin dulu, baru bahasa, supaya terjemahan WooCommerce ikut terunduh.
base = [s for s in bp['steps'] if s['step'] in ('installPlugin', 'setSiteOptions')]
base = [s for s in base if s['step'] == 'installPlugin'] + [{"step": "setSiteLanguage", "language": "id_ID"}] + [s for s in base if s['step'] == 'setSiteOptions']
cats = next(s for s in bp['steps'] if s['step'] == 'runPHP' and 'product_cat' in s['code'] and 'WC_Product_Simple' not in s['code'])

prods = b64('data/produk_30sku_harga_sementara.json')
products = ("<?php require '/wordpress/wp-load.php'; $items = json_decode(base64_decode('" + prods + "'), true); "
"foreach ($items as $it) { list($sku,$name,$cat,$price,$short,$model,$alias) = $it; "
"if (wc_get_product_id_by_sku($sku)) continue; $p = new WC_Product_Simple(); $p->set_name($name); $p->set_sku($sku); "
"$p->set_regular_price((string)$price); $p->set_short_description($short); $p->set_status('publish'); $p->set_stock_status('instock'); "
"$t = get_term_by('name', $cat, 'product_cat'); if ($t) $p->set_category_ids(array($t->term_id)); "
"$p->update_meta_data('_sakkai_model', $model); $p->update_meta_data('_sakkai_search_aliases', $alias); $p->update_meta_data('_sakkai_harga_sementara', 'ya'); $p->save(); }")

files = ['wp-content/mu-plugins/sakkai-pro.php'] + ['wp-content/mu-plugins/sakkai-assets/' + f for f in sorted(os.listdir(os.path.join(repo, 'wp-content/mu-plugins/sakkai-assets')))]
write = "<?php " + " ".join(
    "@mkdir(dirname('/wordpress/%s'), 0777, true); file_put_contents('/wordpress/%s', base64_decode('%s'));" % (f, f, b64(f)) for f in files)

FOTO_BASE = 'https://beautiful-sable-d6d744.netlify.app/'  # foto uji sementara, nama file = SKU
photos = ("<?php require '/wordpress/wp-load.php'; require_once ABSPATH . 'wp-admin/includes/media.php'; require_once ABSPATH . 'wp-admin/includes/file.php'; require_once ABSPATH . 'wp-admin/includes/image.php'; "
"add_filter('intermediate_image_sizes_advanced', function ($s) { return array_intersect_key($s, array_flip(array('thumbnail','woocommerce_thumbnail','woocommerce_single'))); }); "
"foreach (wc_get_products(array('limit' => -1)) as $p) { if ($p->get_image_id()) continue; $id = media_sideload_image('" + FOTO_BASE + "' . $p->get_sku() . '.webp', $p->get_id(), $p->get_name(), 'id'); "
"if (!is_wp_error($id)) { $p->set_image_id($id); $p->save(); } }")

pages = ("<?php require '/wordpress/wp-load.php'; "
"foreach (array('sample-page','laman-contoh') as $s) { $pg = get_page_by_path($s); if ($pg) wp_delete_post($pg->ID, true); } "
"$hw = get_page_by_path('hello-world', OBJECT, 'post'); if ($hw) wp_delete_post($hw->ID, true); "
"$map = array('shop' => array('Produk','produk'), 'cart' => array('Keranjang','keranjang'), 'checkout' => array('Checkout','checkout'), 'myaccount' => array('Akun Saya','akun-saya')); "
"foreach ($map as $k => $v) { $id = wc_get_page_id($k); if ($id > 0) wp_update_post(array('ID' => $id, 'post_title' => $v[0], 'post_name' => $v[1])); } "
"$rp = wc_get_page_id('refund_returns'); if ($rp > 0) wp_update_post(array('ID' => $rp, 'post_status' => 'draft')); "
"update_option('show_on_front', 'page'); update_option('page_on_front', wc_get_page_id('shop')); flush_rewrite_rules();")

bp['steps'] = base + [cats, {"step": "runPHP", "code": products}, {"step": "runPHP", "code": photos}, {"step": "runPHP", "code": write}, {"step": "runPHP", "code": pages}]
bp['landingPage'] = '/'
json.dump(bp, open(os.path.join(repo, 'staging/blueprint.json'), 'w'), ensure_ascii=False, indent=2)
s = json.dumps(bp, separators=(',', ':'), ensure_ascii=False)
open(out, 'w').write('https://playground.wordpress.net/#' + urllib.parse.quote(s, safe=''))
print(len(s), [st['step'] for st in bp['steps']])

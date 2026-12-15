import json, base64, urllib.parse, sys
bp=json.load(open(sys.argv[1])); prods=open(sys.argv[2],'rb').read()
b64=base64.b64encode(prods).decode()
php=("<?php require '/wordpress/wp-load.php'; $items = json_decode(base64_decode('"+b64+"'), true); "
"foreach ($items as $it) { list($sku,$name,$cat,$price,$short,$model,$alias) = $it; "
"if (wc_get_product_id_by_sku($sku)) continue; $p = new WC_Product_Simple(); $p->set_name($name); $p->set_sku($sku); "
"$p->set_regular_price((string)$price); $p->set_short_description($short); $p->set_status('publish'); $p->set_stock_status('instock'); "
"$t = get_term_by('name', $cat, 'product_cat'); if ($t) $p->set_category_ids(array($t->term_id)); "
"$p->update_meta_data('_sakkai_model', $model); $p->update_meta_data('_sakkai_search_aliases', $alias); $p->update_meta_data('_sakkai_harga_sementara', 'ya'); $p->save(); }")
bp['steps']=[s for s in bp['steps'] if not (s.get('step')=='runPHP' and 'WC_Product_Simple' in s.get('code',''))]
bp['steps'].append({"step":"runPHP","code":php})
bp['landingPage']="/?post_type=product"
json.dump(bp,open(sys.argv[1],'w'),ensure_ascii=False,indent=2)
s=json.dumps(bp,separators=(',',':'),ensure_ascii=False)
open(sys.argv[3],'w').write('https://playground.wordpress.net/#'+urllib.parse.quote(s,safe=''))
print(len(s))

<?php
/**
 * Plugin Name: Sakkai Pro – tampilan dan pengaturan toko
 * Description: Palet hitam sesuai sample owner, logo crest, favicon, dan penyesuaian WooCommerce untuk Indonesia.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function sakkai_asset_url( $file ) {
	return content_url( 'mu-plugins/sakkai-assets/' . $file );
}

add_action( 'wp_head', function () {
	echo '<link rel="icon" href="' . esc_url( sakkai_asset_url( 'ikon.webp' ) ) . '" type="image/webp">' . "\n";
	$logo = esc_url( sakkai_asset_url( 'logo-horizontal.webp' ) );
	?>
<style id="sakkai-pro">
:root{--sk-ink:#111;--sk-black:#0A0A0A;--sk-muted:#62656A;--sk-line:#E6E6E6;--sk-soft:#F6F6F6;--sk-r:12px;
--wp--preset--color--base:#fff;--wp--preset--color--contrast:#111}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif!important;color:var(--sk-ink);background:#fff!important;-webkit-font-smoothing:antialiased}
body::before{content:"Toko resmi Sakkai Pro \2022 Perlengkapan akuarium dan kolam";display:block;background:var(--sk-black);color:#ECECEC;font-size:13px;text-align:center;padding:8px 16px}
header.wp-block-template-part{border-bottom:1px solid var(--sk-line);position:sticky;top:0;z-index:30;background:#fff}
.wp-block-site-title a{display:block;width:168px;height:48px;background:url(<?php echo $logo; ?>) left center/contain no-repeat;color:transparent!important;overflow:hidden;white-space:nowrap;text-decoration:none!important}
.wp-block-site-tagline{display:none}
.wp-block-navigation a{font-weight:600;color:var(--sk-ink)!important;text-decoration:none}
.wp-block-navigation a:hover{text-decoration:underline}
a{color:var(--sk-ink)}
h1,h2,h3,.wp-block-post-title{font-weight:800;letter-spacing:-.01em;color:var(--sk-ink)}
.wp-element-button,.wp-block-button__link,.button,.add_to_cart_button,.single_add_to_cart_button,.wc-block-components-button:not(.is-link),.checkout-button,.wc-block-cart__submit-button{background:var(--sk-ink)!important;color:#fff!important;border:0!important;border-radius:10px!important;font-weight:700!important}
.wp-element-button:hover,.button:hover,.add_to_cart_button:hover,.wc-block-components-button:not(.is-link):hover{background:#2E2E2E!important}
ul.products li.product,.wc-block-product,.wp-block-post.product{border:1px solid var(--sk-line);border-radius:var(--sk-r);padding:12px!important;background:#fff;transition:box-shadow .2s}
ul.products li.product:hover,.wc-block-product:hover,.wp-block-post.product:hover{box-shadow:0 1px 2px rgba(0,0,0,.06),0 4px 16px rgba(0,0,0,.08)}
.wc-block-components-product-image img,.woocommerce-loop-product__link img,.wp-block-woocommerce-product-image img{background:var(--sk-soft);border-radius:10px}
.price,.wc-block-components-product-price,.woocommerce-Price-amount{font-weight:800;color:var(--sk-ink)!important}
.woocommerce-breadcrumb,.wc-block-breadcrumbs{font-size:13px;color:var(--sk-muted)}
input[type=text],input[type=email],input[type=tel],input[type=search],select,textarea{border:1px solid #D6D6D6!important;border-radius:10px!important;background:var(--sk-soft)}
footer.wp-block-template-part{background:var(--sk-black);color:#D9D9D9;margin-top:48px}
footer.wp-block-template-part a,footer.wp-block-template-part h2,footer.wp-block-template-part p{color:#ECECEC!important}
.sk-note{background:#FFF8E1;border:1px dashed #E9B949;border-radius:10px;padding:10px 12px;font-size:13px;color:#5b4a12;margin:12px 0}
</style>
	<?php
} );

// Penanda harga sementara di halaman produk selama data owner belum masuk.
add_action( 'woocommerce_single_product_summary', function () {
	global $product;
	if ( $product && 'ya' === $product->get_meta( '_sakkai_harga_sementara' ) ) {
		echo '<p class="sk-note">Versi uji: harga dan spesifikasi masih sementara, menunggu verifikasi pabrik.</p>';
	}
}, 11 );

// Tombol keranjang berbahasa Indonesia, apa pun bahasa terjemahan yang terpasang.
add_filter( 'woocommerce_product_add_to_cart_text', function () {
	return 'Tambah ke keranjang';
} );
add_filter( 'woocommerce_product_single_add_to_cart_text', function () {
	return 'Tambah ke keranjang';
} );

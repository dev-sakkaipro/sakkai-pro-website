/* Shared by the browser (store.js) and the server (seo.js). Categories and articles are in the database; first-start values are in seed.json. */
export const ALL = {name:'Semua Produk',title:'Semua Produk Sakkai Pro',desc:'Katalog resmi Sakkai Pro: pompa, filter, lampu, aerator, dan media filter.'};
export const HOME = {title:'Sakkai Pro – Toko Resmi Perlengkapan Akuarium & Aquascape',desc:'Toko online resmi Sakkai Pro: pompa air celup, filter gantung, filter canister, lampu LED aquascape, aerator dan media filter.'};
// Info pages filled from admin Pengaturan. Syarat and Privasi are fixed pages in the database.
export const INFO_TITLES = {kontak:'Kontak',garansi:'Garansi & Retur',pengiriman:'Info pengiriman'};
export const productDesc = p => `${p.title}. Produk resmi Sakkai Pro, kode model ${p.m}. Cek harga, stok, spesifikasi, dan garansi. Pembayaran online, kirim JNE, TIKI, J&T.`;

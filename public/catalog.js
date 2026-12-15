/* Shared by the browser (store.js) and the server (seo.js): one source for category and guide names, titles and descriptions. */
export const CATS = {
  pompa:{name:'Pompa',title:'Pompa Air Celup & Power Head Aquarium',desc:'Pompa air celup dan power head Sakkai Pro untuk sirkulasi akuarium, aquascape, kolam, dan hidroponik. Pilih berdasarkan debit air dan tinggi angkat.'},
  filter:{name:'Filter',title:'Filter Aquarium: Gantung, Internal, Canister & Sponge',desc:'Filter gantung (hang on), filter internal, filter canister eksternal, filter atas, dan sponge filter Sakkai Pro. Pilih sesuai volume air akuarium Anda.'},
  lampu:{name:'Lampu',title:'Lampu LED Aquascape & Aquarium',desc:'Lampu LED gantung Sakkai Pro seri H untuk akuarium 20 sampai 60 cm. Pilih sesuai panjang akuarium.'},
  aerator:{name:'Aerator',title:'Aerator & Pompa Udara Aquarium',desc:'Aerator Sakkai Pro 1 lubang, 2 lubang, dan AC/DC untuk menambah oksigen di akuarium.'},
  media:{name:'Media Filter',title:'Media Filter Aquarium',desc:'Media filter biologis dan mekanis Sakkai Pro: rumah bakteri, kapas, dan busa filter.'}
};
export const ALL = {name:'Semua Produk',title:'Semua Produk Sakkai Pro',desc:'Katalog resmi Sakkai Pro: pompa, filter, lampu, aerator, dan media filter.'};
export const HOME = {title:'Sakkai Pro – Toko Resmi Perlengkapan Akuarium & Aquascape',desc:'Toko online resmi Sakkai Pro: pompa air celup, filter gantung, filter canister, lampu LED aquascape, aerator dan media filter.'};
export const GUIDE_META = {
  'filter-akuarium-60-cm':{title:'Filter Aquarium 60 cm Pakai Apa? Cara Memilih',desc:'Cara memilih filter untuk akuarium 60 cm: hitung volume air, pahami jenis filter gantung, internal, canister, dan sponge.'},
  'perbedaan-aa501-aa502-aa503':{title:'Perbedaan Sakkai Pro AA-501, AA-502, dan AA-503',desc:'Perbandingan filter gantung ultra tipis Sakkai Pro AA-501, AA-502, dan AA-503: debit, daya, ukuran, dan kapasitas akuarium.'},
  'pompa-aerator-atau-filter':{title:'Butuh Pompa, Aerator, atau Filter? Bedanya Apa',desc:'Penjelasan singkat fungsi pompa air, aerator, dan filter akuarium, serta kapan masing-masing dipakai.'}
};
export const INFO_TITLES = {kontak:'Kontak',garansi:'Garansi & Retur',pengiriman:'Info pengiriman',privasi:'Privasi'};
export const productDesc = p => `${p.title}. Produk resmi Sakkai Pro, kode model ${p.m}. Cek harga, stok, spesifikasi, dan garansi. Pembayaran online, kirim JNE, TIKI, J&T.`;

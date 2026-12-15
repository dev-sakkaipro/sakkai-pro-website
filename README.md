# Sakkai Pro – website resmi

Toko online resmi Sakkai Pro: WordPress + WooCommerce, pembayaran Midtrans Snap,
ongkir Biteship, notifikasi Telegram, asisten AI yang membaca katalog, SEO/AEO.

## Struktur

| Folder | Isi |
| --- | --- |
| `staging/blueprint.json` | Versi uji di WordPress Playground: WordPress bahasa Indonesia, WooCommerce, Rupiah, kategori produk |
| `data/` | Data produk untuk impor WooCommerce (draft, angka belum diverifikasi owner) |
| `wp-content/mu-plugins/` | Tampilan Sakkai Pro dan penyesuaian WooCommerce; disalin apa adanya ke hosting nanti |
| `tools/` | Skrip pembuat blueprint dan link versi uji |

## Membuka versi uji

Buka link Playground yang diberikan di thread master planner di Chrome atau Edge.
Versi uji berjalan di browser dan tidak tersimpan: setiap kali dibuka, situs dibuat ulang dari `staging/blueprint.json`.

## Status

- Hari 1: kerangka repo dan versi uji WordPress + WooCommerce
- Hari 2: 30 produk masuk dengan harga sementara (harga tertinggi reseller, dibulatkan ke atas ke ribuan); foto menyusul
- Hari 3: mu-plugin `wp-content/mu-plugins/sakkai-pro.php` (palet hitam, logo crest, favicon, teks Indonesia), halaman berbahasa Indonesia, beranda = katalog produk
- Hari 3b: foto uji 29 produk dari Netlify (sementara, dari reseller)
- Hari 3c: beranda dengan banner hitam, kolom pencarian, kategori, dan 8 produk pilihan
- Hari 4 (mulai): plugin Midtrans dan Biteship terpasang di versi uji; kunci API diisi manual oleh Loope, tidak disimpan di repo

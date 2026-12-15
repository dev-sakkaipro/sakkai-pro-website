# Sakkai Pro – website resmi (buatan sendiri)

Toko online resmi Sakkai Pro tanpa WordPress/WooCommerce: Next.js di Netlify,
database dan login admin di Supabase, pembayaran Midtrans Snap, ongkir Biteship.

## Menjalankan di komputer

```
npm install
npm run dev
```

Lalu buka http://localhost:3000.

## Struktur

| Lokasi | Isi |
| --- | --- |
| `src/app/` | Halaman: beranda, produk, kategori, cari, keranjang |
| `src/lib/katalog.ts` | Data produk sementara (dari `src/data/produk.json`) sampai Supabase siap |
| `public/brand/` | Logo dan ikon |
| `.env.example` | Daftar kunci rahasia; nilainya hanya di Netlify, tidak di repo |
| `arsip/woocommerce-playground/` | Versi uji WooCommerce sebelumnya, tidak dipakai lagi |

## Tahapan

- [x] B1 kerangka: katalog 30 produk, kategori, pencarian kode model, halaman produk
- [ ] B1 database Supabase
- [ ] B3 keranjang dan checkout
- [ ] B4 Midtrans Snap
- [ ] B5 Biteship
- [ ] B6 dashboard admin

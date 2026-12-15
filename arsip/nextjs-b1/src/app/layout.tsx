import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Sakkai Pro – Toko Resmi Perlengkapan Akuarium dan Kolam", template: "%s | Sakkai Pro" },
  description: "Toko resmi Sakkai Pro: pompa, filter, lampu LED, aerator, dan media filter untuk akuarium dan kolam.",
  icons: { icon: "/brand/ikon.png" },
  robots: { index: false, follow: false }, // versi uji: jangan diindeks Google
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>
        <div className="topbar">Toko resmi Sakkai Pro • Perlengkapan akuarium dan kolam</div>
        <header className="site">
          <div className="hrow wrap">
            <Link href="/" aria-label="Sakkai Pro beranda">
              <img src="/brand/logo-horizontal.webp" alt="Sakkai Pro" width={168} height={48} style={{ width: 168, height: "auto" }} />
            </Link>
            <form action="/cari" className="hsearch" role="search">
              <input type="search" name="q" placeholder="Cari kode model, misalnya AA-103" aria-label="Cari produk" />
            </form>
            <nav>
              <Link href="/produk">Produk</Link>
              <Link href="/keranjang">Keranjang</Link>
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <footer className="site">
          <div className="wrap">
            <b>Sakkai Pro</b> · Toko resmi perlengkapan akuarium dan kolam. Versi uji, belum menerima pesanan sungguhan.
          </div>
        </footer>
      </body>
    </html>
  );
}

import Link from "next/link";
import KartuProduk from "@/components/KartuProduk";
import { kategoriInduk, produk, slugify } from "@/lib/katalog";

export default function Beranda() {
  return (
    <>
      <section className="hero">
        <p className="eyebrow">Toko resmi Sakkai Pro</p>
        <h1>Perlengkapan akuarium dan kolam</h1>
        <p>Pompa, filter, lampu, aerator, dan media filter langsung dari merek resminya.</p>
        <form action="/cari" className="sform" role="search">
          <input type="search" name="q" placeholder="Cari kode model, misalnya AA-103" aria-label="Cari produk" />
          <button className="btn light" type="submit">Cari</button>
        </form>
      </section>
      <h2 className="sec">Belanja per kategori</h2>
      <nav className="cats">
        {kategoriInduk.map((k) => (
          <Link key={k} href={`/kategori/${slugify(k)}`} className="cat">{k}</Link>
        ))}
      </nav>
      <h2 className="sec">Produk pilihan</h2>
      <div className="grid">
        {produk.slice(0, 8).map((p) => <KartuProduk key={p.sku} p={p} />)}
      </div>
      <p style={{ textAlign: "center", margin: "24px 0" }}>
        <Link href="/produk" className="btn">Lihat semua produk</Link>
      </p>
    </>
  );
}

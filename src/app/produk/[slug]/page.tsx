import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { produk, rupiah, slugify } from "@/lib/katalog";

export function generateStaticParams() {
  return produk.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = produk.find((x) => x.slug === slug);
  return p ? { title: p.nama, description: p.ringkas } : {};
}

export default async function HalamanProduk({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = produk.find((x) => x.slug === slug);
  if (!p) notFound();
  return (
    <>
      <p className="crumb">
        <Link href="/">Beranda</Link> / <Link href={`/kategori/${slugify(p.kategoriInduk)}`}>{p.kategoriInduk}</Link> / {p.model}
      </p>
      <div className="pd">
        <div className="img">{p.foto ? <img src={p.foto} alt={p.nama} /> : null}</div>
        <div>
          <h1 style={{ marginTop: 0 }}>{p.nama}</h1>
          <p className="price" style={{ fontSize: 26 }}>{rupiah(p.harga)}</p>
          <p className="note">Versi uji: harga dan spesifikasi masih sementara, menunggu verifikasi pabrik.</p>
          <p>{p.ringkas}</p>
          <button className="btn" type="button" disabled title="Keranjang dibuat di tahap B3">Tambah ke keranjang</button>
          <p className="crumb">SKU: {p.sku} · Kode model: {p.model}</p>
        </div>
      </div>
    </>
  );
}

import Link from "next/link";
import { Produk, rupiah } from "@/lib/katalog";

export default function KartuProduk({ p }: { p: Produk }) {
  return (
    <Link href={`/produk/${p.slug}`} className="card">
      <div className="img">
        {p.foto ? <img src={p.foto} alt={p.nama} loading="lazy" /> : <span>Foto menyusul</span>}
      </div>
      <span className="kat">{p.kategori}</span>
      <span className="nm">{p.nama}</span>
      <span className="price">{rupiah(p.harga)}</span>
    </Link>
  );
}

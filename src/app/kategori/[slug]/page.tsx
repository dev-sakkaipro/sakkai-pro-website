import { notFound } from "next/navigation";
import KartuProduk from "@/components/KartuProduk";
import { kategoriInduk, produk, slugify } from "@/lib/katalog";

export function generateStaticParams() {
  return kategoriInduk.map((k) => ({ slug: slugify(k) }));
}

export default async function Kategori({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const nama = kategoriInduk.find((k) => slugify(k) === slug);
  if (!nama) notFound();
  const isi = produk.filter((p) => p.kategoriInduk === nama);
  return (
    <>
      <h1>{nama}</h1>
      <p className="crumb">{isi.length} produk</p>
      <div className="grid">{isi.map((p) => <KartuProduk key={p.sku} p={p} />)}</div>
    </>
  );
}

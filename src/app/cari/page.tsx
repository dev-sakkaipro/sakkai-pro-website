import { Suspense } from "react";
import KartuProduk from "@/components/KartuProduk";
import { cari } from "@/lib/katalog";

export const metadata = { title: "Cari produk" };

async function Hasil({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim();
  const hasil = cari(q);
  return (
    <>
      <h1>Hasil pencarian “{q}”</h1>
      <p className="crumb">{hasil.length} produk ditemukan</p>
      {hasil.length ? (
        <div className="grid">{hasil.map((p) => <KartuProduk key={p.sku} p={p} />)}</div>
      ) : (
        <p>Tidak ada produk yang cocok. Coba ketik kode model saja, misalnya AA103 atau H-600.</p>
      )}
    </>
  );
}

export default function Cari({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<p className="crumb">Mencari…</p>}>
      <Hasil searchParams={searchParams} />
    </Suspense>
  );
}

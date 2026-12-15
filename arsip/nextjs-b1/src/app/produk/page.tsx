import KartuProduk from "@/components/KartuProduk";
import { produk } from "@/lib/katalog";

export const metadata = { title: "Semua produk" };

export default function SemuaProduk() {
  return (
    <>
      <h1>Semua produk</h1>
      <p className="crumb">{produk.length} produk</p>
      <div className="grid">{produk.map((p) => <KartuProduk key={p.sku} p={p} />)}</div>
    </>
  );
}

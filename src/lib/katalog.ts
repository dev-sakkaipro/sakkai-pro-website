import data from "@/data/produk.json";

// Data sementara sampai database Supabase siap (B1). Harga = harga reseller tertinggi, dibulatkan.
export type Produk = {
  sku: string;
  nama: string;
  kategori: string;
  kategoriInduk: string;
  harga: number;
  ringkas: string;
  model: string;
  alias: string;
  slug: string;
  foto: string | null;
};

const FOTO_BASE = "https://beautiful-sable-d6d744.netlify.app/";
const INDUK: Record<string, string> = {
  "Pompa Celup": "Pompa",
  "Power Head": "Pompa",
  "Filter Gantung": "Filter",
  "Filter Internal": "Filter",
  "Filter Canister": "Filter",
  "Filter Atas & Sponge": "Filter",
  "Lampu Aquascape": "Lampu",
  Aerator: "Aerator",
  "Media Filter": "Media Filter",
};
const TANPA_FOTO = new Set(["SP-SBM500"]);

export const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, "dan").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const produk: Produk[] = (data as [string, string, string, number, string, string, string][]).map(
  ([sku, nama, kategori, harga, ringkas, model, alias]) => ({
    sku,
    nama,
    kategori,
    kategoriInduk: INDUK[kategori] ?? kategori,
    harga,
    ringkas,
    model,
    alias,
    slug: slugify(model),
    foto: TANPA_FOTO.has(sku) ? null : `${FOTO_BASE}${sku}.webp`,
  }),
);

export const kategoriInduk = ["Pompa", "Filter", "Lampu", "Aerator", "Media Filter"];

export const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");

const norm = (s: string) => s.toLowerCase().replace(/[\s-]+/g, "");

export function cari(q: string): Produk[] {
  const k = norm(q);
  if (!k) return [];
  return produk.filter((p) => norm(`${p.nama} ${p.model} ${p.alias} ${p.kategori}`).includes(k));
}

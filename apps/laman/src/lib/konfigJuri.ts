import { isLokaliti, lokaliti } from "@rangka/teras";
import konfigMentah from "../../konfig.json" with { type: "json" };

// Bahagian konfig.json untuk halaman juri: gambar produk dan pautan luar.
// Parts of konfig.json for the judges' page: product pictures and outside links.
// Tiada import next/* di sini / no next/* imports here.

export type MukaGambar = "desktop" | "telefon";

export type UkuranMuka = { muka: string; lebar: number; tinggi: number };

export type ProdukLaman = {
  laluan: string;
  desktop: UkuranMuka;
  telefon: UkuranMuka;
};

export type PautanLaman = {
  repo: string;
  lesen: string;
  kiro: string;
  sesi: string;
};

export type GambarProduk = { src: string; lebar: number; tinggi: number };

const kunciPautan = ["repo", "lesen", "kiro", "sesi"] as const;

function ialahObjek(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function bilanganBulatPositif(nilai: unknown): nilai is number {
  return typeof nilai === "number" && Number.isInteger(nilai) && nilai > 0;
}

function sahkanMuka(mentah: unknown, lokasi: string): UkuranMuka {
  if (!ialahObjek(mentah)) throw new Error(`konfig.json: ${lokasi} must be an object`);
  const { muka, lebar, tinggi } = mentah;
  if (typeof muka !== "string" || !/^[a-z0-9]+$/.test(muka)) {
    throw new Error(`konfig.json: ${lokasi}.muka must be lowercase letters and digits, like "1440"`);
  }
  if (!bilanganBulatPositif(lebar)) throw new Error(`konfig.json: ${lokasi}.lebar must be a positive integer`);
  if (!bilanganBulatPositif(tinggi)) throw new Error(`konfig.json: ${lokasi}.tinggi must be a positive integer`);
  return { muka, lebar, tinggi };
}

export function sahkanProduk(mentah: unknown): ProdukLaman {
  if (!ialahObjek(mentah)) throw new Error("konfig.json: produk must be an object");
  const { laluan, desktop, telefon } = mentah;
  if (typeof laluan !== "string" || !/^(\/[a-z0-9-]+)+$/.test(laluan)) {
    throw new Error('konfig.json: produk.laluan must be a path like "/produk"');
  }
  return {
    laluan,
    desktop: sahkanMuka(desktop, "produk.desktop"),
    telefon: sahkanMuka(telefon, "produk.telefon"),
  };
}

function urlHttpsPenuh(nilai: unknown): nilai is string {
  if (typeof nilai !== "string" || !nilai.startsWith("https://")) return false;
  try {
    return new URL(nilai).protocol === "https:";
  } catch {
    return false;
  }
}

export function sahkanPautan(mentah: unknown): PautanLaman {
  if (!ialahObjek(mentah)) throw new Error("konfig.json: pautan must be an object");
  const hasil: Record<string, string> = {};
  for (const kunci of kunciPautan) {
    const nilai = mentah[kunci];
    if (!urlHttpsPenuh(nilai)) throw new Error(`konfig.json: pautan.${kunci} must be an https:// URL`);
    hasil[kunci] = nilai;
  }
  return hasil as PautanLaman;
}

const produkSemasa: ProdukLaman = sahkanProduk((konfigMentah as Record<string, unknown>).produk);

// Gambar produk satu aplikasi: /produk/<aplikasi>-<muka>-<bahasa>.webp dengan ukuran dari konfig.
// Product picture of one app: /produk/<app>-<face>-<lang>.webp with its size from the config.
export function gambarProduk(
  app: string,
  muka: MukaGambar,
  locale: string,
  produk: ProdukLaman = produkSemasa,
): GambarProduk {
  if (!/^[a-z][a-z0-9-]*$/.test(app)) throw new Error(`gambarProduk: bad app name "${app}"`);
  if (!isLokaliti(locale)) throw new Error(`gambarProduk: locale "${locale}" must be one of: ${lokaliti.join(", ")}`);
  const ukuran = produk[muka];
  if (ukuran === undefined) throw new Error(`gambarProduk: unknown face "${muka}"`);
  return {
    src: `${produk.laluan}/${app}-${ukuran.muka}-${locale}.webp`,
    lebar: ukuran.lebar,
    tinggi: ukuran.tinggi,
  };
}

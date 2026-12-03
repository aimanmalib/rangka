import { isLokaliti, lokaliti } from "@rangka/teras";
import konfigMentah from "../../konfig.json" with { type: "json" };

// Bahagian konfig.json untuk halaman juri: gambar produk dan pautan luar.
// Parts of konfig.json for the judges' page: product pictures and outside links.
// Tiada import next/* di sini / no next/* imports here.

export type MukaGambar = "desktop" | "telefon";

export type UkuranMuka = { muka: string; lebar: number; tinggi: number };

export type ProdukLaman = {
  laluan: string;
  /** Suffix of the picture of the same screen with X-ray off, for example "-tanpa". */
  akhiranTanpa: string;
  desktop: UkuranMuka;
  telefon: UkuranMuka;
};

/** One row of the Receipts table: which number, and the repo path it is counted from. */
export type ResitLaman = { kunci: string; sumber: string };

export type PautanLaman = {
  repo: string;
  lesen: string;
  kiro: string;
  sesi: string;
};

export type GambarProduk = { src: string; lebar: number; tinggi: number };

/** The video of the judges' section: `youtube` is empty (no link) or an https YouTube watch URL. */
export type VideoLaman = { youtube: string };

/** Hosts a video link may point at (YouTube only, no embed, no third-party script). */
const hostYoutube = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"]);

export function sahkanVideo(mentah: unknown): VideoLaman {
  if (!ialahObjek(mentah)) throw new Error("konfig.json: video must be an object");
  const { youtube } = mentah;
  if (typeof youtube !== "string") throw new Error("konfig.json: video.youtube must be a string");
  const url = youtube.trim();
  if (url === "") return { youtube: "" };
  let hos = "";
  try {
    const u = new URL(url);
    if (u.protocol === "https:") hos = u.hostname.toLowerCase();
  } catch {
    // falls through to the error below
  }
  if (!hostYoutube.has(hos)) {
    throw new Error("konfig.json: video.youtube must be empty or an https://www.youtube.com or https://youtu.be URL");
  }
  return { youtube: url };
}

/** The link to show: the configured YouTube URL, or null when the value is empty. */
export function urlVideo(video: VideoLaman): string | null {
  return video.youtube === "" ? null : video.youtube;
}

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
  const { laluan, akhiranTanpa, desktop, telefon } = mentah;
  if (typeof laluan !== "string" || !/^(\/[a-z0-9-]+)+$/.test(laluan)) {
    throw new Error('konfig.json: produk.laluan must be a path like "/produk"');
  }
  if (typeof akhiranTanpa !== "string" || !/^-[a-z0-9]+(-[a-z0-9]+)*$/.test(akhiranTanpa)) {
    throw new Error('konfig.json: produk.akhiranTanpa must be a suffix like "-tanpa"');
  }
  return {
    laluan,
    akhiranTanpa,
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

const kunciResit = /^[A-Za-z][A-Za-z0-9]*$/;
// Laluan repo relatif: segmen dengan huruf, angka, titik, garis; garis condong di hujung = folder.
// Relative repo path: segments of letters, digits, dot, dash; a trailing slash means a folder.
const laluanRepo = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*\/?$/;

export function sahkanResit(mentah: unknown): ResitLaman[] {
  if (!Array.isArray(mentah) || mentah.length === 0) {
    throw new Error("konfig.json: resit must be a non-empty array");
  }
  const terpakai = new Set<string>();
  return mentah.map((item: unknown, i): ResitLaman => {
    const lokasi = `konfig.json: resit[${i}]`;
    if (!ialahObjek(item)) throw new Error(`${lokasi} must be an object`);
    const { kunci, sumber } = item;
    if (typeof kunci !== "string" || !kunciResit.test(kunci)) {
      throw new Error(`${lokasi}.kunci must be a key (letters and digits, starting with a letter)`);
    }
    if (terpakai.has(kunci)) throw new Error(`${lokasi}.kunci "${kunci}" is duplicated`);
    terpakai.add(kunci);
    const segmenBurukAtauKosong = typeof sumber === "string" && sumber.split("/").some((s) => s === ".." || s === ".");
    if (typeof sumber !== "string" || !laluanRepo.test(sumber) || segmenBurukAtauKosong) {
      throw new Error(`${lokasi}.sumber must be a relative repo path: "docs/kiro/sesi/" (folder) or "a/b.tsv" (file)`);
    }
    return { kunci, sumber };
  });
}

// Pautan GitHub satu resit: garis condong di hujung = folder (/tree/main/), selainnya fail (/blob/main/).
// GitHub link of one receipt: a trailing slash means a folder (/tree/main/), otherwise a file (/blob/main/).
export function pautanResit(repo: string, sumber: string): string {
  const jenis = sumber.endsWith("/") ? "tree" : "blob";
  return `${repo.replace(/\/+$/, "")}/${jenis}/main/${sumber}`;
}

const produkSemasa: ProdukLaman = sahkanProduk((konfigMentah as Record<string, unknown>).produk);

function binaGambar(app: string, muka: MukaGambar, locale: string, produk: ProdukLaman, akhiran: string): GambarProduk {
  if (!/^[a-z][a-z0-9-]*$/.test(app)) throw new Error(`gambarProduk: bad app name "${app}"`);
  if (!isLokaliti(locale)) throw new Error(`gambarProduk: locale "${locale}" must be one of: ${lokaliti.join(", ")}`);
  const ukuran = produk[muka];
  if (ukuran === undefined) throw new Error(`gambarProduk: unknown face "${muka}"`);
  return {
    src: `${produk.laluan}/${app}-${ukuran.muka}-${locale}${akhiran}.webp`,
    lebar: ukuran.lebar,
    tinggi: ukuran.tinggi,
  };
}

// Gambar produk satu aplikasi: /produk/<aplikasi>-<muka>-<bahasa>.webp dengan ukuran dari konfig.
// Product picture of one app: /produk/<app>-<face>-<lang>.webp with its size from the config.
export function gambarProduk(
  app: string,
  muka: MukaGambar,
  locale: string,
  produk: ProdukLaman = produkSemasa,
): GambarProduk {
  return binaGambar(app, muka, locale, produk, "");
}

// Skrin yang sama dengan X-ray dimatikan: /produk/<aplikasi>-<muka>-<bahasa><akhiranTanpa>.webp, ukuran sama.
// The same screen with X-ray off: /produk/<app>-<face>-<lang><akhiranTanpa>.webp, same size.
export function gambarProdukTanpa(
  app: string,
  muka: MukaGambar,
  locale: string,
  produk: ProdukLaman = produkSemasa,
): GambarProduk {
  return binaGambar(app, muka, locale, produk, produk.akhiranTanpa);
}

import { isLokaliti, isPeranan, type Lokaliti, lokaliti, type Peranan } from "@rangka/teras";
import { type NamaIkon, namaIkon, warnaSah } from "@rangka/ui";
import konfigMentah from "../../konfig.json" with { type: "json" };
import {
  type PautanLaman,
  type ProdukLaman,
  type ResitLaman,
  sahkanPautan,
  sahkanProduk,
  sahkanResit,
  sahkanVideo,
  type VideoLaman,
} from "./konfigJuri";

// Tiada import next/* di sini supaya next.config.ts boleh guna.
// No next/* imports here so next.config.ts can use this file.
// Senarai ikon datang dari @rangka/ui (fail tanpa JSX/CSS) / icon list comes from @rangka/ui (no JSX/CSS).

export type ItemNavigasi = {
  kunci: string;
  laluan: string;
  ikon: NamaIkon;
  peranan: Peranan[];
};

export type PwaLaman = {
  nama: string;
  namaPendek: string;
  keterangan: Record<Lokaliti, string>;
  warnaTema: string;
  warnaLatar: string;
};

export type DemoLaman = {
  kunci: string;
  urlAsas: string;
  sedia: boolean;
};

export type KonfigLaman = {
  audit: { had: number };
  papan: { hadAudit: number };
  navigasi: ItemNavigasi[];
  /** Where the other apps live, for links from this site (the demo cards carry their own `urlAsas`). */
  aplikasi: { tempah: { urlAsas: string } };
  demo: DemoLaman[];
  /** Product pictures of the home page (see `gambarProduk` in konfigJuri.ts). */
  produk: ProdukLaman;
  /** Outside links of the home page. */
  pautan: PautanLaman;
  /** Receipts table of the judges' section: number key to repo path, in page order. */
  resit: ResitLaman[];
  /** Fixed number of decimals for the page numbers named here (key of angka.json). Other keys keep the default. */
  perpuluhan: Record<string, number>;
  /** Video link of the judges' section; empty = nothing shown. */
  video: VideoLaman;
  lokaliti: { lalai: string };
  pengepala: { noindex: boolean; cacheHtml: string };
  pwa: PwaLaman;
};

export type PengepalaRule = {
  source: string;
  headers: { key: string; value: string }[];
};

function ialahObjek(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function sahkanNavigasi(mentah: unknown): ItemNavigasi[] {
  if (!Array.isArray(mentah) || mentah.length === 0) {
    throw new Error("konfig.json: navigasi must be a non-empty array");
  }
  const kunciTerpakai = new Set<string>();
  return mentah.map((item: unknown, i): ItemNavigasi => {
    const lokasi = `konfig.json: navigasi[${i}]`;
    if (!ialahObjek(item)) throw new Error(`${lokasi} must be an object`);
    const { kunci, laluan, ikon, peranan } = item;
    if (typeof kunci !== "string" || !/^[A-Za-z][A-Za-z0-9]*$/.test(kunci)) {
      throw new Error(`${lokasi}.kunci must be a message key (letters and digits, starting with a letter)`);
    }
    if (kunciTerpakai.has(kunci)) throw new Error(`${lokasi}.kunci "${kunci}" is duplicated`);
    kunciTerpakai.add(kunci);
    // "" = akar organisasi; selainnya /segmen/segmen / "" = organisation root; otherwise /segment/segment
    if (typeof laluan !== "string" || !/^(\/[a-z0-9-]+)*$/.test(laluan)) {
      throw new Error(`${lokasi}.laluan must be "" or a path like "/tetapan"`);
    }
    if (typeof ikon !== "string" || !(namaIkon as readonly string[]).includes(ikon)) {
      throw new Error(`${lokasi}.ikon must be one of: ${namaIkon.join(", ")}`);
    }
    if (
      !Array.isArray(peranan) ||
      peranan.length === 0 ||
      !peranan.every(isPeranan) ||
      new Set(peranan).size !== peranan.length
    ) {
      throw new Error(`${lokasi}.peranan must be a non-empty list of unique roles`);
    }
    return { kunci, laluan, ikon: ikon as NamaIkon, peranan: [...peranan] };
  });
}

function urlHttps(nilai: unknown): nilai is string {
  if (typeof nilai !== "string" || !nilai.startsWith("https://")) return false;
  try {
    return new URL(nilai).protocol === "https:";
  } catch {
    return false;
  }
}

function sahkanDemo(mentah: unknown): DemoLaman[] {
  if (!Array.isArray(mentah) || mentah.length === 0) {
    throw new Error("konfig.json: demo must be a non-empty array");
  }
  const kunciTerpakai = new Set<string>();
  return mentah.map((item: unknown, i): DemoLaman => {
    const lokasi = `konfig.json: demo[${i}]`;
    if (!ialahObjek(item)) throw new Error(`${lokasi} must be an object`);
    const { kunci, urlAsas, sedia } = item;
    if (typeof kunci !== "string" || !/^[A-Za-z][A-Za-z0-9]*$/.test(kunci)) {
      throw new Error(`${lokasi}.kunci must be a message key (letters and digits, starting with a letter)`);
    }
    if (kunciTerpakai.has(kunci)) throw new Error(`${lokasi}.kunci "${kunci}" is duplicated`);
    kunciTerpakai.add(kunci);
    if (!urlHttps(urlAsas) || !asalHttps.test(urlAsas)) {
      throw new Error(`${lokasi}.urlAsas must be an https:// origin without a path`);
    }
    if (typeof sedia !== "boolean") throw new Error(`${lokasi}.sedia must be a boolean`);
    return { kunci, urlAsas, sedia };
  });
}

/** An origin: scheme and host (and port), nothing after. */
const asalHttps = /^https:\/\/[^/?#\s]+$/;
const asalHttp = /^https?:\/\/[^/?#\s]+$/;

function sahkanAplikasi(mentah: unknown): KonfigLaman["aplikasi"] {
  const tempah = ialahObjek(mentah) ? mentah.tempah : undefined;
  const urlAsas = ialahObjek(tempah) ? tempah.urlAsas : undefined;
  if (typeof urlAsas !== "string" || !urlHttps(urlAsas) || !asalHttps.test(urlAsas)) {
    throw new Error("konfig.json: aplikasi.tempah.urlAsas must be an https:// origin without a path");
  }
  return { tempah: { urlAsas } };
}

function teksTidakKosong(nilai: unknown, lokasi: string): string {
  if (typeof nilai !== "string" || nilai.trim() === "") {
    throw new Error(`konfig.json: ${lokasi} must be a non-empty string`);
  }
  return nilai;
}

function warnaPwa(nilai: unknown, lokasi: string): string {
  if (typeof nilai !== "string" || !warnaSah(nilai)) {
    throw new Error(`konfig.json: ${lokasi} must be a hex colour like #1F3A33`);
  }
  return nilai;
}

function sahkanPwa(mentah: unknown): PwaLaman {
  if (!ialahObjek(mentah)) throw new Error("konfig.json: pwa must be an object");
  const { nama, namaPendek, keterangan, warnaTema, warnaLatar } = mentah;
  if (!ialahObjek(keterangan)) throw new Error("konfig.json: pwa.keterangan must be an object with every locale");
  const perLokaliti = {} as Record<Lokaliti, string>;
  for (const l of lokaliti) perLokaliti[l] = teksTidakKosong(keterangan[l], `pwa.keterangan.${l}`);
  return {
    nama: teksTidakKosong(nama, "pwa.nama"),
    namaPendek: teksTidakKosong(namaPendek, "pwa.namaPendek"),
    keterangan: perLokaliti,
    warnaTema: warnaPwa(warnaTema, "pwa.warnaTema"),
    warnaLatar: warnaPwa(warnaLatar, "pwa.warnaLatar"),
  };
}

function sahkanPerpuluhan(mentah: unknown): Record<string, number> {
  if (!ialahObjek(mentah)) throw new Error("konfig.json: perpuluhan must be an object");
  const hasil: Record<string, number> = {};
  for (const [kunci, nilai] of Object.entries(mentah)) {
    if (!/^[A-Za-z][A-Za-z0-9]*$/.test(kunci)) {
      throw new Error(`konfig.json: perpuluhan key "${kunci}" must be a number key (letters and digits)`);
    }
    if (typeof nilai !== "number" || !Number.isInteger(nilai) || nilai < 0 || nilai > 20) {
      throw new Error(`konfig.json: perpuluhan.${kunci} must be an integer from 0 to 20`);
    }
    hasil[kunci] = nilai;
  }
  return hasil;
}

// Semakan manual: zod tidak boleh diresolve dari apps/laman (pnpm ketat).
// Manual validation: zod is not resolvable from apps/laman under strict pnpm.
export function sahkanKonfigLaman(mentah: unknown): KonfigLaman {
  if (!ialahObjek(mentah)) throw new Error("konfig.json: must be an object");
  const {
    audit,
    papan,
    navigasi,
    aplikasi,
    demo,
    produk,
    pautan,
    resit,
    perpuluhan,
    video,
    lokaliti: lok,
    pengepala,
    pwa,
  } = mentah;
  if (!ialahObjek(audit) || typeof audit.had !== "number" || !Number.isInteger(audit.had) || audit.had <= 0) {
    throw new Error("konfig.json: audit.had must be a positive integer");
  }
  if (
    !ialahObjek(papan) ||
    typeof papan.hadAudit !== "number" ||
    !Number.isInteger(papan.hadAudit) ||
    papan.hadAudit <= 0
  ) {
    throw new Error("konfig.json: papan.hadAudit must be a positive integer");
  }
  const navigasiSah = sahkanNavigasi(navigasi);
  if (!ialahObjek(lok) || typeof lok.lalai !== "string") {
    throw new Error("konfig.json: lokaliti.lalai must be a string");
  }
  if (
    !ialahObjek(pengepala) ||
    typeof pengepala.noindex !== "boolean" ||
    typeof pengepala.cacheHtml !== "string" ||
    pengepala.cacheHtml === ""
  ) {
    throw new Error("konfig.json: pengepala.noindex (boolean) and pengepala.cacheHtml (string) required");
  }
  return {
    audit: { had: audit.had },
    papan: { hadAudit: papan.hadAudit },
    navigasi: navigasiSah,
    aplikasi: sahkanAplikasi(aplikasi),
    demo: sahkanDemo(demo),
    produk: sahkanProduk(produk),
    pautan: sahkanPautan(pautan),
    resit: sahkanResit(resit),
    perpuluhan: sahkanPerpuluhan(perpuluhan),
    video: sahkanVideo(video),
    lokaliti: { lalai: lok.lalai },
    pengepala: { noindex: pengepala.noindex, cacheHtml: pengepala.cacheHtml },
    pwa: sahkanPwa(pwa),
  };
}

export const konfigLaman: KonfigLaman = sahkanKonfigLaman(konfigMentah);

// Item navigasi yang boleh dilihat oleh peranan ini, ikut susunan konfig.
// Navigation items the role may see, in config order.
export function navigasiUntuk(peranan: Peranan, konfig: KonfigLaman = konfigLaman): ItemNavigasi[] {
  return konfig.navigasi.filter((item) => item.peranan.includes(peranan));
}

// Senarai demo untuk laman utama, ikut susunan konfig.
// Demo list for the home page, in config order.
export function demoUntukLaman(konfig: KonfigLaman = konfigLaman): DemoLaman[] {
  return konfig.demo;
}

// Pautan kad demo ke halaman log masuk aplikasi itu, dalam bahasa laman semasa. Laman tidak memulakan demo.
// Link of a demo card to that app's sign-in page, in the current laman locale. Laman never starts a demo.
export function urlDemoLaman(demo: Pick<DemoLaman, "urlAsas">, locale: string): string {
  return `${demo.urlAsas}/${encodeURIComponent(locale)}/masuk?demo=1`;
}

// Pilihan Intl.NumberFormat untuk satu kunci angka: perpuluhan tetap jika disenaraikan dalam konfig, jika tidak lalai.
// Intl.NumberFormat options for one number key: fixed decimals when listed in the config, otherwise the default.
export function pilihanAngka(
  kunci: string,
  konfig: Pick<KonfigLaman, "perpuluhan"> = konfigLaman,
): Intl.NumberFormatOptions {
  const n = Object.hasOwn(konfig.perpuluhan, kunci) ? konfig.perpuluhan[kunci] : undefined;
  if (n === undefined) return { maximumFractionDigits: 2 };
  return { minimumFractionDigits: n, maximumFractionDigits: n };
}

export function lokalitiLalaiLaman(konfig: KonfigLaman = konfigLaman): Lokaliti {
  const lalai = konfig.lokaliti.lalai;
  if (!isLokaliti(lalai)) {
    throw new Error(`konfig.json: lokaliti.lalai "${lalai}" must be one of: ${lokaliti.join(", ")}`);
  }
  return lalai;
}

// Laluan HTML sahaja: kecuali /_next/, /api/ dan fail berakhiran sambungan.
// HTML routes only: excludes /_next/, /api/ and paths with a file extension.
const sumberHtml = "/((?!_next/|api/|.*\\.[a-z0-9]+$).*)";

export function pengepalaLaman(konfig: KonfigLaman = konfigLaman): PengepalaRule[] {
  const peraturan: PengepalaRule[] = [];
  if (konfig.pengepala.noindex) {
    peraturan.push({
      source: "/:path*",
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    });
  }
  peraturan.push({
    source: sumberHtml,
    headers: [{ key: "Cache-Control", value: konfig.pengepala.cacheHtml }],
  });
  return peraturan;
}

// Alamat asas Tempah: dari konfig.json, atau persekitaran RANGKA_URL_TEMPAH (cth. http://localhost:3101 semasa pembangunan).
// Satu-satunya tempat env ini dibaca. Nilai env yang rosak melempar ralat, bukan senyap.
// Base URL of Tempah: from konfig.json, or the RANGKA_URL_TEMPAH environment variable (for example http://localhost:3101
// in development). The one place this variable is read. A malformed value throws instead of being ignored.
export function urlAsasTempah(
  konfig: KonfigLaman = konfigLaman,
  env: Record<string, string | undefined> = process.env,
): string {
  const ganti = env.RANGKA_URL_TEMPAH?.trim().replace(/\/+$/, "");
  if (ganti === undefined || ganti === "") return konfig.aplikasi.tempah.urlAsas;
  if (!asalHttp.test(ganti)) throw new Error("RANGKA_URL_TEMPAH must be an http(s) origin without a path");
  return ganti;
}

// Pautan ke skrin tetapan Tempah organisasi ini / link to this organisation's Tempah settings screen.
export function urlTetapanTempah(locale: string, slug: string, asas: string = urlAsasTempah()): string {
  return `${asas}/${encodeURIComponent(locale)}/o/${encodeURIComponent(slug)}/tetapan`;
}

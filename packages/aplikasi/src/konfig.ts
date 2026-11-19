// konfig.ts: skema dan pembantu untuk konfig.json setiap aplikasi. Tiada import next/*, jadi next.config.ts boleh guna.
// Schema and helpers for each app's konfig.json. No next/* imports, so next.config.ts can use it.

import { lokaliti } from "@rangka/teras";
import { z } from "zod";

const teks = z.string().min(1);
const warna = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "must be a hex colour like #1F3A33");

export const skemaKonfigAplikasi = z.object({
  nama: z.string().regex(/^[a-z][a-z0-9-]{1,39}$/, "must be a lowercase slug (a-z, 0-9, -)"),
  lokaliti: z.object({ lalai: z.enum(lokaliti) }),
  // tanpaSimpan: corak laluan (sintaks `source` Next) yang mesti `Cache-Control: no-store`. / Path patterns that must answer `no-store`.
  pengepala: z.object({ noindex: z.boolean(), cacheHtml: teks, tanpaSimpan: z.array(teks).optional() }),
  pwa: z.object({
    nama: teks,
    namaPendek: teks,
    keterangan: z.record(z.enum(lokaliti), teks),
    warnaTema: warna,
    warnaLatar: warna,
  }),
  tetapan: z.record(z.string(), z.unknown()),
});

export type KonfigAplikasi = z.infer<typeof skemaKonfigAplikasi>;

/** Sahkan objek mentah (isi konfig.json). Ralat menyebut medan yang salah. / Validate raw config; the error names the field. */
export function muatKonfig(mentah: unknown): KonfigAplikasi {
  const hasil = skemaKonfigAplikasi.safeParse(mentah);
  if (hasil.success) return hasil.data;
  const isu = hasil.error.issues[0];
  const medan = isu === undefined || isu.path.length === 0 ? "(root)" : isu.path.join(".");
  throw new Error(`konfig.json: ${medan}: ${isu?.message ?? "invalid"}`);
}

export type PeraturanPengepala = {
  source: string;
  headers: { key: string; value: string }[];
};

// Laluan HTML: semua kecuali aset Next dan ikon. / HTML routes: everything except Next assets and icons.
export const sumberHtml = "/((?!_next/|ikon/).*)";

/** Peraturan untuk `headers()` dalam next.config.ts. / Rules for `headers()` in next.config.ts. */
export function pengepalaHttp(k: KonfigAplikasi): PeraturanPengepala[] {
  const peraturan: PeraturanPengepala[] = [];
  if (k.pengepala.noindex) {
    peraturan.push({ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] });
  }
  peraturan.push({ source: sumberHtml, headers: [{ key: "Cache-Control", value: k.pengepala.cacheHtml }] });
  // Peraturan terakhir menang: Next menulis `resHeaders[key] = value` ikut urutan (resolve-routes.js, next 16.4.3), dan
  // pengepala konfigurasi menimpa yang ditetapkan oleh pengendali laluan. Maka no-store mesti datang SELEPAS cacheHtml.
  // The last rule wins: config headers overwrite the route handler's, so no-store must come after cacheHtml.
  for (const source of k.pengepala.tanpaSimpan ?? []) {
    peraturan.push({ source, headers: [{ key: "Cache-Control", value: "no-store" }] });
  }
  return peraturan;
}

export type ManifestAplikasi = {
  name: string;
  short_name: string;
  description: string;
  start_url: "/";
  display: "standalone";
  theme_color: string;
  background_color: string;
  icons: { src: string; sizes: string; type: string }[];
};

/** Manifest PWA daripada konfig; keterangan ikut lokaliti lalai. / PWA manifest; description follows the default locale. */
export function manifestDari(k: KonfigAplikasi): ManifestAplikasi {
  const { pwa } = k;
  return {
    name: pwa.nama,
    short_name: pwa.namaPendek,
    description: pwa.keterangan[k.lokaliti.lalai],
    start_url: "/",
    display: "standalone",
    theme_color: pwa.warnaTema,
    background_color: pwa.warnaLatar,
    icons: [{ src: "/ikon/aplikasi.svg", sizes: "any", type: "image/svg+xml" }],
  };
}

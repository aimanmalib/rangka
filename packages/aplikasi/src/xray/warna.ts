// warna.ts: kontras WCAG dan pilihan pasangan warna label. Tulen. Warna sebenar dibaca daripada token pada masa jalan.
// WCAG contrast and the label colour pair. Pure. The real colours are read from the tokens at run time.

export type Rgb = readonly [number, number, number];

/** "#RRGGBB" atau "#RGB" → Rgb; selain itu null. */
export function hexKeRgb(hex: string): Rgb | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  const isi = m?.[1];
  if (isi === undefined) return null;
  const penuh = isi.length === 3 ? [...isi].map((c) => c + c).join("") : isi;
  return [0, 2, 4].map((i) => Number.parseInt(penuh.slice(i, i + 2), 16)) as unknown as Rgb;
}

/** "rgb(r, g, b)", "rgb(r g b / a)", "rgba(r, g, b, a)" → { rgb, alfa }; selain itu null. */
export function bacaRgbCss(css: string): { rgb: Rgb; alfa: number } | null {
  const m =
    /^rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d+(?:\.\d+)?)(%?))?\s*\)$/i.exec(
      css.trim(),
    );
  if (m === null) return null;
  const [, r, g, b, a, peratus] = m;
  if (r === undefined || g === undefined || b === undefined) return null;
  const alfa = a === undefined ? 1 : peratus === "%" ? Number(a) / 100 : Number(a);
  return { rgb: [Number(r), Number(g), Number(b)], alfa };
}

function saluran(nilai: number): number {
  const c = nilai / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminans([r, g, b]: Rgb): number {
  return 0.2126 * saluran(r) + 0.7152 * saluran(g) + 0.0722 * saluran(b);
}

export function kontras(a: Rgb, b: Rgb): number {
  const [terang, gelap] = [luminans(a), luminans(b)].sort((x, y) => y - x) as [number, number];
  return (terang + 0.05) / (gelap + 0.05);
}

/** Latar yang cukup gelap untuk label terbalik (luminans < 0.18, kira-kira sempadan teks putih/hitam). */
export function latarGelap(rgb: Rgb): boolean {
  return luminans(rgb) < 0.18;
}

export interface WarnaToken {
  pensel: Rgb;
  dakwat: Rgb;
  papan: Rgb;
}

export type GayaLabel = "terang" | "gelap";

const KONTRAS_MIN = 4.5;

/**
 * Pasangan label: di atas permukaan terang, --dakwat atas --pensel; di atas permukaan gelap, --pensel atas --papan.
 * Pasangan pilihan jatuh ke yang satu lagi jika kontrasnya di bawah 4.5:1 (token diubah pemilik). Kedua-duanya gagal:
 * yang kontrasnya lebih tinggi.
 */
export function pilihGayaLabel(permukaanGelap: boolean, w: WarnaToken): GayaLabel {
  const kontrasTerang = kontras(w.dakwat, w.pensel);
  const kontrasGelap = kontras(w.pensel, w.papan);
  const cadangan: GayaLabel = permukaanGelap ? "gelap" : "terang";
  const kontrasCadangan = cadangan === "gelap" ? kontrasGelap : kontrasTerang;
  if (kontrasCadangan >= KONTRAS_MIN) return cadangan;
  const lain: GayaLabel = cadangan === "gelap" ? "terang" : "gelap";
  const kontrasLain = lain === "gelap" ? kontrasGelap : kontrasTerang;
  return kontrasLain > kontrasCadangan ? lain : cadangan;
}

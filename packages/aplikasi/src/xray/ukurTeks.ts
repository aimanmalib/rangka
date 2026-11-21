// ukurTeks.ts: ukur lebar teks label (px) dan baca warna token daripada halaman. Kod pelayar; tidak diuji dalam Node.
// Measures label text width (px) and reads the token colours from the page. Browser code; not run in Node tests.

import { hexKeRgb, type WarnaToken } from "./warna";

let konteks: CanvasRenderingContext2D | null | undefined;

/** Atribut elemen sonda dalam lapisan (LapisanXRay): ada kelas label, jadi fon, saiz dan padding sama dengan label sebenar. */
export const atributSonda = "data-xray-sonda";

/** Lebar teks sebenar (px) daripada sonda; null bila sonda tiada (lapisan belum dipasang). */
function ukurDenganSonda(teks: string): number | null {
  const sonda = document.querySelector<HTMLElement>(`[${atributSonda}]`);
  if (sonda === null) return null;
  sonda.textContent = teks;
  const gaya = getComputedStyle(sonda);
  const ruang =
    Number.parseFloat(gaya.paddingLeft) +
    Number.parseFloat(gaya.paddingRight) +
    Number.parseFloat(gaya.borderLeftWidth) +
    Number.parseFloat(gaya.borderRightWidth);
  const lebar = sonda.getBoundingClientRect().width - (Number.isFinite(ruang) ? ruang : 0);
  return Math.ceil(lebar);
}

/** Saiz label (px) daripada token --saiz-xs (rem) dan saiz akar; 13 jika token tiada. */
function saizLabelPx(): number {
  const akar = getComputedStyle(document.documentElement);
  const rem = Number.parseFloat(akar.getPropertyValue("--saiz-xs"));
  const asas = Number.parseFloat(akar.fontSize);
  return Number.isFinite(rem) && Number.isFinite(asas) ? rem * asas : 13;
}

export function ukurTeks(teks: string): number {
  const sebenar = ukurDenganSonda(teks);
  if (sebenar !== null) return sebenar;
  if (konteks === undefined) konteks = document.createElement("canvas").getContext("2d");
  const saiz = saizLabelPx();
  if (konteks === null) return teks.length * saiz * 0.56;
  konteks.font = `${saiz}px ${getComputedStyle(document.body).fontFamily}`;
  return Math.ceil(konteks.measureText(teks).width);
}

/** Warna --pensel, --dakwat dan --papan; null jika salah satu bukan hex enam atau tiga digit. */
export function bacaWarnaToken(): WarnaToken | null {
  const gaya = getComputedStyle(document.documentElement);
  const pensel = hexKeRgb(gaya.getPropertyValue("--pensel"));
  const dakwat = hexKeRgb(gaya.getPropertyValue("--dakwat"));
  const papan = hexKeRgb(gaya.getPropertyValue("--papan"));
  return pensel && dakwat && papan ? { pensel, dakwat, papan } : null;
}

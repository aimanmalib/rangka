// baca.ts: baca elemen [data-rangka] daripada halaman. Elemen diwakili oleh antara muka kecil supaya boleh diuji tanpa pelayar.
// Reads the [data-rangka] elements of the page. Elements are a small interface so this runs without a browser in tests.

import { atributKawasan } from "./jenis";
import type { Kotak } from "./letak";
import type { SumberKotak } from "./susun";
import { bacaRgbCss, latarGelap } from "./warna";

export interface ElemenBertanda {
  getAttribute(nama: string): string | null;
  getBoundingClientRect(): Kotak;
}

export interface AkarCari<E> {
  querySelectorAll(pemilih: string): ArrayLike<E>;
}

/** Warna latar terkira bagi satu elemen, cth "rgb(31, 58, 51)" atau "rgba(0, 0, 0, 0)". */
export type BacaLatar<E> = (el: E) => string;

/** Naik ke ibu bapa hingga latar tidak lutsinar; tiada → halaman (--kapur) yang terang. */
export function permukaanGelap<E extends { parentElement: E | null }>(el: E, bacaLatar: BacaLatar<E>): boolean {
  for (let semasa: E | null = el; semasa !== null; semasa = semasa.parentElement) {
    const warna = bacaRgbCss(bacaLatar(semasa));
    if (warna !== null && warna.alfa > 0.5) return latarGelap(warna.rgb);
  }
  return false;
}

export function bacaSumber<E extends ElemenBertanda & { parentElement: E | null }>(
  akar: AkarCari<E>,
  bacaLatar: BacaLatar<E>,
): SumberKotak[] {
  const hasil: SumberKotak[] = [];
  for (const el of Array.from(akar.querySelectorAll(`[${atributKawasan}]`))) {
    const kunci = el.getAttribute(atributKawasan);
    if (kunci === null || kunci === "") continue;
    const { left, top, width, height } = el.getBoundingClientRect();
    hasil.push({ kunci, rect: { left, top, width, height }, permukaanGelap: permukaanGelap(el, bacaLatar) });
  }
  return hasil;
}

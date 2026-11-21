// label.ts: teks label sesuatu kawasan daripada asal-usul.json dan perkataan yang sudah diterjemah. Tulen, tiada DOM.
// Label text of a region from asal-usul.json and already translated words. Pure, no DOM.

import type { KawasanAsal } from "./jenis";

/** Perkataan yang diterjemah (daripada mesej `xray.label.*` dan `xray.kawasan.*`). / Translated words. */
export interface PerkataanLabel {
  /** Perkataan "rangka" / the word for the skeleton. */
  rangka: string;
  /** Nama kawasan dalam bahasa semasa. / Region name in the current language. */
  nama: string;
  /** "sesi" / "session" */
  sesi: string;
  /** "kredit" / "credits" */
  kredit: string;
}

const awalanSpecTeras = "rangka-teras ";
const pemisah = " · ";

/** "rangka-teras R7" → "R7"; spec lain kekal penuh ("tempah R13") kerana nombor R tidak unik. / Other specs keep their name. */
export function ringkasSpec(spec: string): string {
  return spec.startsWith(awalanSpecTeras) ? spec.slice(awalanSpecTeras.length) : spec;
}

/** Kredit dengan 2 titik perpuluhan mengikut lokaliti. / Credits with 2 decimals for the locale. */
export function formatKredit(kredit: number, locale: string): string {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(kredit);
}

/**
 * Label penuh dan versi yang lebih pendek, paling panjang dahulu. Bahagian dibuang mengikut susunan: kredit, kemudian
 * rujukan spec; "rangka · nama · sesi id" tidak pernah dibuang. Kredit `null` → bahagian itu tiada (tidak dianggar).
 * Tiada data asal-usul → hanya "rangka · nama".
 * The full label and shorter versions, longest first. Parts go in this order: credits, then the spec ref;
 * "rangka · name · session id" is never dropped.
 */
export function varianLabel(asal: KawasanAsal | undefined, kata: PerkataanLabel, locale: string): string[] {
  const asas = [kata.rangka, kata.nama];
  if (asal === undefined) return [asas.join(pemisah)];
  const sesi = `${kata.sesi} ${asal.pertama.id}`;
  const spec = ringkasSpec(asal.spec);
  const kredit = asal.pertama.kredit === null ? null : `${formatKredit(asal.pertama.kredit, locale)} ${kata.kredit}`;
  const penuh = [...asas, spec, sesi, ...(kredit === null ? [] : [kredit])];
  const tanpaKredit = [...asas, spec, sesi];
  const ringkas = [...asas, sesi];
  const semua = kredit === null ? [penuh, ringkas] : [penuh, tanpaKredit, ringkas];
  return semua.map((b) => b.join(pemisah));
}

/** "rangka · nama": label ulangan bagi kawasan yang sama pada skrin yang sama. / Short label for repeats of a region. */
export function labelPendek(kata: PerkataanLabel): string {
  return [kata.rangka, kata.nama].join(pemisah);
}

/** "rangka · navigasi · R7 · sesi P4b-1 · 9.12 kredit": versi terpanjang. / The longest version. */
export function teksLabel(asal: KawasanAsal | undefined, kata: PerkataanLabel, locale: string): string {
  return varianLabel(asal, kata, locale)[0] ?? labelPendek(kata);
}

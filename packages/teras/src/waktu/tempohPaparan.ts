// View helpers of a report page with a week/month period (R13 of Tempah and Hadir). Pure: no DB, no React, no clock reads
// (today is a parameter). Shared by Tempah and Hadir.

import { type JenisTempoh, jenisTempoh, type Tempoh, tempohLaporan } from "./tempoh";

/** A search parameter as Next gives it: absent, one value, or repeated. The first value wins. */
export function satuNilai(nilai: string | string[] | undefined): string | undefined {
  return Array.isArray(nilai) ? nilai[0] : nilai;
}

/** `?tempoh` if it names a period kind, otherwise the configured default. */
export function tempohDipilih(param: string | string[] | undefined, lalai: JenisTempoh): JenisTempoh {
  const nilai = satuNilai(param);
  return jenisTempoh.find((j) => j === nilai) ?? lalai;
}

/** `?tarikh` if it is a real date the report accepts, otherwise today. */
export function tarikhLaporanDipilih(
  param: string | string[] | undefined,
  hariIni: string,
  mulaMinggu: number,
): string {
  const nilai = satuNilai(param);
  if (nilai === undefined) return hariIni;
  return tempohLaporan("bulan", nilai, mulaMinggu) === null ? hariIni : nilai;
}

/** Path of the report inside one organisation. The locale prefix is added by the router link. */
export function pautanLaporan(slug: string, jenis: JenisTempoh, tarikh: string): string {
  const q = new URLSearchParams({ tempoh: jenis, tarikh });
  return `/o/${encodeURIComponent(slug)}/laporan?${q.toString()}`;
}

/** The period as local dates in the user's locale, e.g. "16–22 Nov 2026". A calendar date has no zone, so UTC is used. */
export function formatTempoh(locale: string, tempoh: Tempoh): string {
  const format = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const dari = Date.parse(`${tempoh.dari}T00:00:00Z`);
  const hingga = Date.parse(`${tempoh.hingga}T00:00:00Z`);
  return format.formatRange(dari, hingga);
}

const satuTempatPerpuluhan = { minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;

/** A percentage (0–100 scale) with one decimal in the user's locale, e.g. "22.2%". `null` has no number: the caller shows a dash. */
export function formatPeratus(locale: string, peratus: number): string {
  return new Intl.NumberFormat(locale, { style: "percent", ...satuTempatPerpuluhan }).format(peratus / 100);
}

/** Width of a percentage bar in percent: 0–100, and 0 for no figure. */
export function lebarBar(peratus: number | null): number {
  if (peratus === null || !Number.isFinite(peratus)) return 0;
  return Math.min(100, Math.max(0, peratus));
}

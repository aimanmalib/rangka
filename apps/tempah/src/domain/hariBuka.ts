// Open days by the organisation's opening hours (R5). Pure: no DB, no clock reads. Dates are local "YYYY-MM-DD" strings.

import { hariMingguTarikh, tambahHari } from "@rangka/teras";

/** The part of `waktuOperasi` used here: one entry per weekday key, `null` when the organisation is closed that day. */
export type WaktuOperasiHari = Readonly<Record<string, unknown>>;

const MS_SEHARI = 86_400_000;
/** How far ahead the search looks by default (a year always holds an open day unless every weekday is closed). */
const HAD_CARI = 366;

/** True when the weekday of the local date has opening hours. */
export function hariBuka(tarikh: string, waktuOperasi: WaktuOperasiHari): boolean {
  return waktuOperasi[hariMingguTarikh(tarikh)] !== null;
}

/**
 * The first open local date on or after `tarikh`, looking at most `had` days ahead (0 = `tarikh` only).
 * `null` when none of those days is open.
 */
export function hariBukaPertama(tarikh: string, waktuOperasi: WaktuOperasiHari, had: number = HAD_CARI): string | null {
  for (let i = 0; i <= had; i++) {
    const d = tambahHari(tarikh, i);
    if (hariBuka(d, waktuOperasi)) return d;
  }
  return null;
}

/** Whole calendar days from `dari` to `ke` (negative when `ke` is earlier). Dates have no zone, so UTC midnights are exact. */
export function selisihHari(dari: string, ke: string): number {
  return Math.round((Date.parse(`${ke}T00:00:00Z`) - Date.parse(`${dari}T00:00:00Z`)) / MS_SEHARI);
}

/**
 * Shift anchored on the data: the first open local date on or after the copy's local date, minus `tarikhAsal` (the local
 * date of the template's earliest tempahan). `null` when the organisation has no open weekday at all.
 */
export function anjakanDariAsal(tarikhAsal: string, tarikhKlon: string, waktuOperasi: WaktuOperasiHari): number | null {
  const baharu = hariBukaPertama(tarikhKlon, waktuOperasi);
  return baharu === null ? null : selisihHari(tarikhAsal, baharu);
}

/**
 * Fallback for a template with no tempahan: how many local days a demo copy moves the template's times: the first open
 * date on or after the copy's local date,
 * minus the first open date on or after the template's local seed date. So "day 0" of the template (its first open
 * day) lands on the first open day of the copy. `null` when the organisation has no open weekday at all.
 */
export function anjakanHariBuka(
  tarikhSemai: string,
  tarikhKlon: string,
  waktuOperasi: WaktuOperasiHari,
): number | null {
  const asal = hariBukaPertama(tarikhSemai, waktuOperasi);
  const baharu = hariBukaPertama(tarikhKlon, waktuOperasi);
  return asal === null || baharu === null ? null : selisihHari(asal, baharu);
}

/**
 * Days to move each template date so that no booking of an open day lands on a closed day.
 * `tarikhAsal`: the local dates of the template's tempahan. `hariAnjak`: the one whole-day shift of the copy
 * (`anjakanDariAsal`). While that single shift keeps every open template date on an open date it is used for all dates
 * (`tetap: true`, the plain shift). Otherwise (the template spans a closed gap, such as Sunday night to Thursday, and the copy
 * starts on another weekday) every open date keeps its place in the sequence of open days: the earliest open date goes to
 * the first open date of the copy (`asal + hariAnjak`, or the next open one) and the n-th later open date to the n-th
 * open day after it. Order is kept and two different dates never meet, so no overlap can appear. A closed template date
 * keeps the plain shift.
 */
export function anjakanIkutHari(
  tarikhAsal: readonly string[],
  hariAnjak: number,
  waktuOperasi: WaktuOperasiHari,
): { tetap: boolean; hari: ReadonlyMap<string, number> } {
  const unik = [...new Set(tarikhAsal)].sort();
  const hari = new Map<string, number>(unik.map((d) => [d, hariAnjak]));
  const buka = unik.filter((d) => hariBuka(d, waktuOperasi));
  const awal = buka[0];
  if (awal === undefined || buka.every((d) => hariBuka(tambahHari(d, hariAnjak), waktuOperasi))) {
    return { tetap: true, hari };
  }
  const sasaranAwal = hariBukaPertama(tambahHari(awal, hariAnjak), waktuOperasi);
  if (sasaranAwal === null) return { tetap: true, hari };
  for (const d of buka) {
    // open days from `awal` (exclusive) to `d` (inclusive)
    let langkah = 0;
    for (let t = awal; t < d; ) {
      t = tambahHari(t, 1);
      if (hariBuka(t, waktuOperasi)) langkah += 1;
    }
    let sasaran = sasaranAwal;
    for (let i = 0; i < langkah; i++) {
      sasaran = hariBukaPertama(tambahHari(sasaran, 1), waktuOperasi) ?? sasaran;
    }
    hari.set(d, selisihHari(d, sasaran));
  }
  return { tetap: false, hari };
}

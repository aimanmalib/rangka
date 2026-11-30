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

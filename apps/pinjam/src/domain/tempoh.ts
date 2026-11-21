// Loan period, due instant and loan status (R4). Pure: no clock reads, no DB. The caller passes "now" in.
// All time-zone work comes from the skeleton helpers in `@rangka/teras`; there is no second time-zone library here.

import { bacaanTempatan, julatHari, tambahHari, tarikhSah } from "@rangka/teras";

const MS_SEHARI = 86_400_000;

/** The three states a loan can be in at one instant. */
export type StatusPinjaman = "dipinjam" | "lewat" | "dipulangkan";

/** The time facts of one loan, in epoch ms. */
export interface Pinjaman {
  /** The due instant: exclusive end of the last local day of the loan. */
  tarikhPulang: number;
  /** When the item came back; absent or `null` while it is still out. */
  dipulangkanPada?: number | null;
}

/** True only for an integer number of days in 1 ... `had` (`had` comes from `tetapan.pinjaman.hariMaks`). */
export function hariPinjamSah(hari: number, had: number): boolean {
  return Number.isInteger(hari) && hari >= 1 && hari <= had;
}

/**
 * The due instant of a loan that starts on local date `mulaTarikh` (YYYY-MM-DD) for `hari` days in `zon`:
 * the start of local day D + N + 1, so the whole of day D + N still counts. `null` for an invalid date or period.
 * `hari` is only checked to be a whole number of at least 1; the upper limit is the caller's setting
 * (see `hariPinjamSah`).
 */
export function tarikhPulang(mulaTarikh: string, hari: number, zon: string): number | null {
  if (!tarikhSah(mulaTarikh) || !Number.isInteger(hari) || hari < 1) return null;
  const hariAkhir = julatHari(tambahHari(mulaTarikh, hari), zon);
  return hariAkhir === null ? null : hariAkhir.tamat;
}

/** The status at `sekarang`: returned (return instant <= now), else late (now >= due instant), else out. */
export function statusPinjaman(pinjaman: Pinjaman, sekarang: number): StatusPinjaman {
  const pulang = pinjaman.dipulangkanPada;
  if (pulang !== undefined && pulang !== null && pulang <= sekarang) return "dipulangkan";
  return sekarang >= pinjaman.tarikhPulang ? "lewat" : "dipinjam";
}

/**
 * Days late at `sekarang`: 0 unless the status is `lewat`, else the local days from the due date (the last local day
 * of the loan) to the local date of `sekarang`, at least 1.
 */
export function hariLewat(pinjaman: Pinjaman, sekarang: number, zon: string): number {
  if (statusPinjaman(pinjaman, sekarang) !== "lewat") return 0;
  const tarikhTamat = bacaanTempatan(zon, pinjaman.tarikhPulang - 1).tarikh;
  const tarikhKini = bacaanTempatan(zon, sekarang).tarikh;
  const beza = Math.round((Date.parse(`${tarikhKini}T00:00:00Z`) - Date.parse(`${tarikhTamat}T00:00:00Z`)) / MS_SEHARI);
  return Math.max(1, beza);
}

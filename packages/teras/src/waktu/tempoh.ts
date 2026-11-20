// Report periods: a week or a calendar month as local dates (R13). Pure: no DB, no clock reads. Shared by Tempah and Hadir.

import { hariMinggu } from "../tetapan/skema";
import { tambahHari } from "./tarikh";
import { hariMingguTarikh, tarikhSah } from "./zon";

/** The kinds of period the report can show. */
export const jenisTempoh = ["minggu", "bulan"] as const;
export type JenisTempoh = (typeof jenisTempoh)[number];

/** A period as local calendar dates, both ends included. */
export interface Tempoh {
  dari: string;
  hingga: string;
}

/** Dates the report accepts. Narrower than what `Date` can hold, so date arithmetic can never leave four-digit years. */
const tarikhPaling = "1970-01-01";
const tarikhPalingLewat = "2999-12-31";

/** True for a real YYYY-MM-DD inside the accepted dates. */
export function tarikhDalamHad(tarikh: string): boolean {
  return tarikhSah(tarikh) && tarikh >= tarikhPaling && tarikh <= tarikhPalingLewat;
}

/** Number of the weekday in ISO order: 1 = Monday … 7 = Sunday. */
function nomborHari(tarikh: string): number {
  const kunci = hariMingguTarikh(tarikh);
  return hariMinggu.indexOf(kunci) + 1;
}

function akhirBulan(tarikh: string): string {
  const tahun = Number(tarikh.slice(0, 4));
  const bulan = Number(tarikh.slice(5, 7));
  const [t, b] = bulan === 12 ? [tahun + 1, 1] : [tahun, bulan + 1];
  return tambahHari(`${String(t).padStart(4, "0")}-${String(b).padStart(2, "0")}-01`, -1);
}

/**
 * The period that contains `tarikh`. A week is the 7 local dates that start on `mulaMinggu` (ISO number, 1 = Monday);
 * a month runs from its first to its last day. `null` for a date that is not real or out of range, or a bad weekday.
 */
export function tempohLaporan(jenis: JenisTempoh, tarikh: string, mulaMinggu: number): Tempoh | null {
  if (!tarikhDalamHad(tarikh)) return null;
  if (jenis === "bulan") {
    const hasil = { dari: `${tarikh.slice(0, 7)}-01`, hingga: akhirBulan(tarikh) };
    return tarikhDalamHad(hasil.hingga) ? hasil : null;
  }
  if (!Number.isInteger(mulaMinggu) || mulaMinggu < 1 || mulaMinggu > 7) return null;
  const jarak = (nomborHari(tarikh) - mulaMinggu + 7) % 7;
  const dari = tambahHari(tarikh, -jarak);
  const hingga = tambahHari(dari, 6);
  return tarikhDalamHad(dari) && tarikhDalamHad(hingga) ? { dari, hingga } : null;
}

/** The period right before `tempoh` of the same kind, or `null` when it would leave the accepted dates. */
export function tempohSebelum(jenis: JenisTempoh, tempoh: Tempoh): Tempoh | null {
  if (!tarikhDalamHad(tempoh.dari) || !tarikhDalamHad(tempoh.hingga)) return null;
  if (jenis === "bulan") return tempohLaporan("bulan", tambahHari(tempoh.dari, -1), 1);
  const dari = tambahHari(tempoh.dari, -7);
  const hingga = tambahHari(tempoh.dari, -1);
  return tarikhDalamHad(dari) ? { dari, hingga } : null;
}

/** The period right after `tempoh` of the same kind, or `null` when it would leave the accepted dates. */
export function tempohSelepas(jenis: JenisTempoh, tempoh: Tempoh): Tempoh | null {
  if (!tarikhDalamHad(tempoh.dari) || !tarikhDalamHad(tempoh.hingga)) return null;
  if (jenis === "bulan") return tempohLaporan("bulan", tambahHari(tempoh.hingga, 1), 1);
  const dari = tambahHari(tempoh.hingga, 1);
  const hingga = tambahHari(tempoh.hingga, 7);
  return tarikhDalamHad(hingga) ? { dari, hingga } : null;
}

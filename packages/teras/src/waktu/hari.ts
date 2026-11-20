// The UTC range of one local calendar day (R4). Pure: `Intl` only. Shared by Tempah and Hadir.

import { tambahHari } from "./tarikh";
import { tarikhSah, tempatanKeUtc } from "./zon";

/** A half-open UTC range `[mula, tamat)` in epoch ms. */
export interface JulatHari {
  mula: number;
  tamat: number;
}

/** First instant of a local date: local midnight, or the first time that exists if midnight falls in a clock gap. */
function awalHari(tarikh: string, zon: string): number {
  for (let minit = 0; minit < 24 * 60; minit++) {
    const instan = tempatanKeUtc(tarikh, minit, zon);
    if (instan !== null) return instan;
  }
  throw new RangeError(`No local time exists on ${tarikh} in ${zon}`);
}

/**
 * Half-open UTC range `[mula, tamat)` covering the local day `tarikh` in `zon`. A day with a clock change is
 * 23 or 25 hours long (or 23.5 / 24.5). Returns `null` for a date that is not a real YYYY-MM-DD.
 */
export function julatHari(tarikh: string, zon: string): JulatHari | null {
  if (!tarikhSah(tarikh)) return null;
  return { mula: awalHari(tarikh, zon), tamat: awalHari(tambahHari(tarikh, 1), zon) };
}

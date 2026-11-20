// Time shift of a cloned demo tenant (demo R2). Pure: `Intl` through the teras zone helpers, no clock reads.
// `delta` is the time between the template's seed instant and now, in epoch milliseconds.

import { tambahHari } from "../waktu/tarikh";
import { bacaanTempatan, ofsetZon, tempatanKeUtc } from "../waktu/zon";

const MS_SEHARI = 86_400_000;
const MS_MINIT = 60_000;

/** An instant moved by exactly `delta` ms (Hadir: an open sesi keeps its age). */
export function anjakMs(t: number, delta: number): number {
  return t + delta;
}

/** `delta` in whole days, rounded to the nearest day (Tempah shifts by whole local days). */
export function hariPenuh(delta: number): number {
  const hari = Math.round(delta / MS_SEHARI);
  return hari === 0 ? 0 : hari; // Math.round gives -0 for a small negative delta
}

/**
 * The same local clock time `hari` local days later (or earlier when negative) in `zon`. Seconds and milliseconds of
 * `instan` are kept.
 *
 * Rule for a local time that does not exist on the target day (the hour skipped by a spring-forward change): the
 * wall-clock reading is read with the UTC offset in force before the change, which lands on the same minute after the
 * gap (02:30 becomes 03:30 when the clock jumps from 02:00 to 03:00). A local time that occurs twice (autumn) maps to
 * its earlier instant, as `tempatanKeUtc` does. This never throws for a valid zone. Order is kept for every pair of
 * instants except across a repeated hour, where an instant from the second pass can land before one from the first.
 * The sub-minute part is taken from the UTC instant, which is exact for zones whose offset is a whole number of minutes.
 */
export function anjakHariTempatan(instan: number, hari: number, zon: string): number {
  const { tarikh, minitHari } = bacaanTempatan(zon, instan);
  const sisa = ((instan % MS_MINIT) + MS_MINIT) % MS_MINIT;
  const sasaran = tambahHari(tarikh, hari);
  const tepat = tempatanKeUtc(sasaran, minitHari, zon);
  if (tepat !== null) return tepat + sisa;
  // Nonexistent: the reading as if it were UTC, minus the offset that was in force a day earlier (before the change).
  const bacaan = Date.parse(`${sasaran}T00:00:00Z`) + minitHari * MS_MINIT;
  return bacaan - ofsetZon(zon, bacaan - MS_SEHARI) + sisa;
}

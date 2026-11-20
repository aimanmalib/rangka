// Local date/time <-> UTC instant for an IANA zone. Pure: `Intl` only, no clock reads, no DB.
// Instants are epoch milliseconds. A local time is a calendar date ("YYYY-MM-DD") plus minutes since local midnight.

import { type HariMinggu, hariMinggu } from "../tetapan/skema";

const MS_MINIT = 60_000;
const MS_JAM = 3_600_000;
const BENTUK_TARIKH = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface BacaanTempatan {
  /** Local calendar date, YYYY-MM-DD. */
  tarikh: string;
  /** Minutes since local midnight (0–1439); seconds are dropped. */
  minitHari: number;
}

const pemformat = new Map<string, Intl.DateTimeFormat>();

function pemformatZon(zon: string): Intl.DateTimeFormat {
  let f = pemformat.get(zon);
  if (f === undefined) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: zon,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    pemformat.set(zon, f);
  }
  return f;
}

/** Local wall-clock reading of `instan` in `zon`, as if it were UTC (epoch ms of the same digits). */
function bacaanSebagaiUtc(zon: string, instan: number): number {
  const bahagian = pemformatZon(zon).formatToParts(new Date(instan));
  const ambil = (jenis: Intl.DateTimeFormatPartTypes): number =>
    Number(bahagian.find((b) => b.type === jenis)?.value ?? Number.NaN);
  return Date.UTC(
    ambil("year"),
    ambil("month") - 1,
    ambil("day"),
    ambil("hour") % 24,
    ambil("minute"),
    ambil("second"),
  );
}

/** Offset of `zon` from UTC at `instan` in milliseconds (positive = east of UTC). */
export function ofsetZon(zon: string, instan: number): number {
  return bacaanSebagaiUtc(zon, instan) - Math.floor(instan / 1000) * 1000;
}

/** Local date and minute of day of `instan` in `zon`. */
export function bacaanTempatan(zon: string, instan: number): BacaanTempatan {
  const sebagaiUtc = new Date(bacaanSebagaiUtc(zon, instan));
  return {
    tarikh: sebagaiUtc.toISOString().slice(0, 10),
    minitHari: sebagaiUtc.getUTCHours() * 60 + sebagaiUtc.getUTCMinutes(),
  };
}

/** True when `tarikh` is a real calendar date written YYYY-MM-DD (rejects 2030-02-31). */
export function tarikhSah(tarikh: string): boolean {
  const padan = BENTUK_TARIKH.exec(tarikh);
  if (padan === null) return false;
  const d = new Date(Date.UTC(Number(padan[1]), Number(padan[2]) - 1, Number(padan[3])));
  return d.toISOString().slice(0, 10) === tarikh;
}

function msTarikh(tarikh: string): number {
  if (!tarikhSah(tarikh)) throw new RangeError(`Invalid date "${tarikh}", expected a real YYYY-MM-DD`);
  return Date.parse(`${tarikh}T00:00:00Z`);
}

/**
 * The UTC instant of a local date and minute of day in `zon`.
 * - A local time that does not exist (spring-forward gap) returns `null`.
 * - A repeated local time (autumn) returns the earlier of its two instants.
 * Throws `RangeError` for a malformed date or a non-integer minute (programmer error; callers validate input first).
 */
export function tempatanKeUtc(tarikh: string, minitHari: number, zon: string): number | null {
  if (!Number.isInteger(minitHari)) throw new RangeError(`Invalid minute of day ${minitHari}`);
  const tebakan = msTarikh(tarikh) + minitHari * MS_MINIT;

  // The offsets in force a day before, at, and a day after the wall-clock reading cover every offset the
  // requested time could have; a candidate is real only if its own offset maps it back to the same reading.
  const ofset = new Set([
    ofsetZon(zon, tebakan - 24 * MS_JAM),
    ofsetZon(zon, tebakan),
    ofsetZon(zon, tebakan + 24 * MS_JAM),
  ]);
  const calon: number[] = [];
  for (const o of ofset) {
    const instan = tebakan - o;
    if (instan + ofsetZon(zon, instan) === tebakan) calon.push(instan);
  }
  return calon.length === 0 ? null : Math.min(...calon);
}

/**
 * True when the real length of the range (`tamat - mula`, epoch ms) equals its wall-clock length
 * (`tamatMinit - mulaMinit`, minutes since local midnight). A range where they differ crosses a clock change,
 * so it contains a wall-clock slot that `janaSlot` never offers (a nonexistent or repeated local time).
 */
export function julatTanpaUbahJam(mula: number, tamat: number, mulaMinit: number, tamatMinit: number): boolean {
  return tamat - mula === (tamatMinit - mulaMinit) * MS_MINIT;
}

/** Weekday key of a local calendar date, using the teras `hariMinggu` order (isn … aha). */
export function hariMingguTarikh(tarikh: string): HariMinggu {
  const hari = new Date(msTarikh(tarikh)).getUTCDay(); // 0 = Sunday
  const kunci = hariMinggu[(hari + 6) % 7];
  if (kunci === undefined) throw new RangeError(`No weekday for ${tarikh}`);
  return kunci;
}

/** Minutes since midnight of an "HH:MM" opening-hours value. */
export function minitDariJam(jam: string): number {
  const [j, m] = jam.split(":");
  return Number(j) * 60 + Number(m);
}

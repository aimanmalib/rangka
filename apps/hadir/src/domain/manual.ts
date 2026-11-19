// When may a person still be marked present by hand (R10)? Pure: no DB, no clock read, integer epoch ms only, no zone.
// A sesi is markable while it is open and has started, and after it closed until `hariTandaManual` days after its
// closing instant (inclusive). The closing instant of a sesi that is stored `dibuka` but past its length is its planned end,
// the same instant the lazy close writes (`domain/keadaan.ts`).

import { tamatRancangan } from "./keadaan";

const MS_SEHARI = 86_400_000;

/** The fields of a sesi that decide it. `tamat` is the stored closing instant, null while stored `dibuka`. */
export interface InputManual {
  status: "dibuka" | "ditutup";
  mula: number;
  panjangMinit: number;
  tamat: number | null;
}

/** `dalam`: a mark is allowed. `belumMula`: the sesi has not started (a clock set back). `sudahLepas`: the window after close has passed. */
export type TempohManual = "dalam" | "belumMula" | "sudahLepas";

/**
 * The closing instant: the stored `tamat`; or `mula + panjangMinit × 60000` for an open sesi at or past its planned end
 * (it is closed in effect, and the lazy close will store that value); otherwise null (still open).
 */
export function tamatBerkesan(sesi: InputManual, sekarang: number): number | null {
  if (sesi.status === "ditutup") return sesi.tamat ?? tamatRancangan(sesi);
  const rancangan = tamatRancangan(sesi);
  return sekarang >= rancangan ? rancangan : null;
}

/**
 * Whether a manual mark (or its undo) is allowed at `sekarang`. Open and started: `dalam`. Open but `sekarang < mula`:
 * `belumMula`. Closed (stored or by length): `dalam` while `sekarang <= tamatBerkesan + hariTandaManual days`, else
 * `sudahLepas`. With 0 days the closing instant itself is still inside and one millisecond later is not.
 */
export function dalamTempohManual(sesi: InputManual, hariTandaManual: number, sekarang: number): TempohManual {
  const tamat = tamatBerkesan(sesi, sekarang);
  if (tamat === null) return sekarang < sesi.mula ? "belumMula" : "dalam";
  return sekarang <= tamat + hariTandaManual * MS_SEHARI ? "dalam" : "sudahLepas";
}

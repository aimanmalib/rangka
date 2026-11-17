// Overlap rule and blocking statuses (R7). Pure.

import type { StatusTempahan } from "../db/skema";

/** Half-open interval `[mula, tamat)` of UTC instants. */
export interface Julat {
  mula: number;
  tamat: number;
}

/** Statuses that hold a slot. `ditolak` and `dibatalkan` free it. */
export const statusMenyekat = ["menunggu", "diluluskan"] as const satisfies readonly StatusTempahan[];

export function menyekat(status: StatusTempahan): boolean {
  return (statusMenyekat as readonly StatusTempahan[]).includes(status);
}

/** True when the half-open intervals intersect. Back-to-back intervals (one ends where the other starts) do not. */
export function bertindih(a: Julat, b: Julat): boolean {
  return a.mula < b.tamat && b.mula < a.tamat;
}

/** The first blocking entry of `sedia` that overlaps `baharu`, or `undefined`. Callers pass one sumber's entries. */
export function cariKonflik<T extends Julat & { status: StatusTempahan }>(
  baharu: Julat,
  sedia: readonly T[],
): T | undefined {
  return sedia.find((s) => menyekat(s.status) && bertindih(baharu, s));
}

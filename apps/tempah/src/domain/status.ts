// Status transitions (R9). Pure.

import type { StatusTempahan } from "../db/skema";
import { menyekat } from "./bertindih";

const peralihan: Readonly<Record<StatusTempahan, readonly StatusTempahan[]>> = {
  menunggu: ["diluluskan", "ditolak", "dibatalkan"],
  diluluskan: ["dibatalkan"],
  ditolak: [],
  dibatalkan: [],
};

/** True for the legal edges only: `menunggu` → any other, `diluluskan` → `dibatalkan`. */
export function peralihanSah(lama: StatusTempahan, baru: StatusTempahan): boolean {
  return peralihan[lama].includes(baru);
}

/** The overlap rule must be rechecked when the new status blocks and the old one did not (R7). */
export function perluSemakBertindih(lama: StatusTempahan, baru: StatusTempahan): boolean {
  return !menyekat(lama) && menyekat(baru);
}

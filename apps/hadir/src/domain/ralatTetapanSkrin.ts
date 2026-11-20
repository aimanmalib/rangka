// Where the settings screen shows each error, and which one gets focus first (R12). Pure: no React, no config, no clock.
// An error path from the server (`peranJangkaan.1`, `jenisSesi.2.label.ms`, …) becomes the place it is shown: the role
// group takes every `peranJangkaan…` path, a type row takes its own label paths, the list takes the other `jenisSesi…`
// paths, and a path the screen does not know goes to the top of the form, so no error is ever dropped.

import type { RalatBorang } from "@rangka/teras";
import type { HadTetapanHadir } from "../tetapan/skema";

export type KunciAngkaSkrin = keyof HadTetapanHadir;

/** The number fields by group, in the order they are shown. The keys are exactly the bounds of the config. */
export const kumpulanAngka = {
  kod: ["panjangKod", "saatPutaran"],
  cubaan: ["hadSalah", "saatKunci"],
  sesi: ["lewatMinit", "panjangSesiMinit", "hariTandaManual", "saatDenyut"],
} as const satisfies Record<string, readonly KunciAngkaSkrin[]>;

/** Every place an error can be shown, in visual order (type rows are placed after the role group, see `pangkat`). */
const urutanTetap = [
  "umum",
  ...kumpulanAngka.kod,
  "grace",
  ...kumpulanAngka.cubaan,
  ...kumpulanAngka.sesi,
  "peranJangkaan",
] as const;

const labelBaris = /^jenisSesi\.(\d+)\.label\.(ms|en)$/;

/** The place an error with this path is shown at. */
export function sasaranRalat(medan: string): string {
  if (medan === "peranJangkaan" || medan.startsWith("peranJangkaan.")) return "peranJangkaan";
  if (labelBaris.test(medan)) return medan;
  if (medan === "jenisSesi" || medan.startsWith("jenisSesi.")) return "jenisSesi";
  return (urutanTetap as readonly string[]).includes(medan) ? medan : "umum";
}

/** Position in the screen, top to bottom: the lower, the earlier. */
function pangkat(sasaran: string): number {
  const tetap = (urutanTetap as readonly string[]).indexOf(sasaran);
  if (tetap >= 0) return tetap;
  const baris = labelBaris.exec(sasaran);
  if (baris?.[1] !== undefined) return urutanTetap.length + Number(baris[1]) * 2 + (baris[2] === "en" ? 1 : 0);
  return Number.MAX_SAFE_INTEGER; // the list as a whole sits under its rows
}

/** The first place to focus after a failed save, or null when there is no error. */
export function sasaranPertama(ralat: readonly RalatBorang[]): string | null {
  let terbaik: string | null = null;
  for (const r of ralat) {
    const sasaran = sasaranRalat(r.medan);
    if (terbaik === null || pangkat(sasaran) < pangkat(terbaik)) terbaik = sasaran;
  }
  return terbaik;
}

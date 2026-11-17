// Range selection on the day grid (R6, R8). Pure: no DB, no React, no clock reads.
// A selection is one run of rows in ONE sumber column. Rows are indexes into the day's slot list.

import { bertindih, type Julat } from "./bertindih";

/** What the selection needs to know about a grid row (a slot). `BarisGrid` has all of these fields. */
export interface SlotPilih extends Julat {
  /** Local start and end as minutes since local midnight. */
  mulaMinit: number;
  tamatMinit: number;
  /** Local labels "HH:MM" of the start and end, the same text the grid shows. */
  masa: string;
  masaTamat: string;
}

/** Rows `dari` … `hingga` (inclusive, `dari <= hingga`) of the column of `sumberId`. */
export interface Pilihan {
  sumberId: string;
  dari: number;
  hingga: number;
}

/** True when the slot of `sumberId` at row `indeks` is free (a button on the grid). */
export type SemakBebas = (sumberId: string, indeks: number) => boolean;

/** True when every row `dari … hingga` exists, is free, and each row starts exactly where the one above ends. */
export function rentasBebas(
  slot: readonly Julat[],
  bebas: SemakBebas,
  sumberId: string,
  dari: number,
  hingga: number,
): boolean {
  if (!Number.isInteger(dari) || !Number.isInteger(hingga) || dari > hingga || dari < 0 || hingga >= slot.length) {
    return false;
  }
  for (let i = dari; i <= hingga; i++) {
    if (!bebas(sumberId, i)) return false;
    const sebelum = slot[i - 1];
    if (i > dari && sebelum !== undefined && sebelum.tamat !== slot[i]?.mula) return false;
  }
  return true;
}

/**
 * The selection after a tap on the cell (`sumberId`, `indeks`).
 * - A cell that is not free, or does not exist: no selection (taken cells are not buttons, so this is a guard).
 * - No selection, or another column: start a new one on this slot.
 * - The only selected slot: clear.
 * - A cell inside a longer selection: start again from this slot.
 * - A cell outside the selection, same column, and the whole run from the selection to it is free and back to back:
 *   extend to cover it. Otherwise start a new selection on this slot.
 */
export function ketuk(
  semasa: Pilihan | null,
  sumberId: string,
  indeks: number,
  slot: readonly Julat[],
  bebas: SemakBebas,
): Pilihan | null {
  if (!rentasBebas(slot, bebas, sumberId, indeks, indeks)) return null;
  const baru: Pilihan = { sumberId, dari: indeks, hingga: indeks };
  if (semasa === null || semasa.sumberId !== sumberId) return baru;
  if (indeks >= semasa.dari && indeks <= semasa.hingga) return semasa.dari === semasa.hingga ? null : baru;
  const dari = Math.min(semasa.dari, indeks);
  const hingga = Math.max(semasa.hingga, indeks);
  return rentasBebas(slot, bebas, sumberId, dari, hingga) ? { sumberId, dari, hingga } : baru;
}

/** True when the cell is inside the selection. */
export function dalamPilihan(pilihan: Pilihan | null, sumberId: string, indeks: number): boolean {
  return pilihan !== null && pilihan.sumberId === sumberId && indeks >= pilihan.dari && indeks <= pilihan.hingga;
}

/** The request behind a selection: local minutes for the service, instants for conflict marking, labels for the bar. */
export interface JulatPilihan {
  mulaMinit: number;
  tamatMinit: number;
  mula: number;
  tamat: number;
  masaMula: string;
  masaTamat: string;
  bilSlot: number;
}

/** Range of a selection, or `null` when a row index no longer exists (the day's slots changed under it). */
export function julatPilihan(pilihan: Pilihan, slot: readonly SlotPilih[]): JulatPilihan | null {
  const awal = slot[pilihan.dari];
  const akhir = slot[pilihan.hingga];
  if (awal === undefined || akhir === undefined) return null;
  return {
    mulaMinit: awal.mulaMinit,
    tamatMinit: akhir.tamatMinit,
    mula: awal.mula,
    tamat: akhir.tamat,
    masaMula: awal.masa,
    masaTamat: akhir.masaTamat,
    bilSlot: pilihan.hingga - pilihan.dari + 1,
  };
}

export type KeadaanPilihan = "terpilih" | "konflik";

/**
 * How a cell looks with respect to the selection: `null` when it is outside it, `konflik` when it is inside but no longer
 * free (the grid was refreshed and someone else holds it) or overlaps the clash the service reported, else `terpilih`.
 */
export function keadaanPilihan(
  pilihan: Pilihan | null,
  sumberId: string,
  indeks: number,
  slot: readonly Julat[],
  bebas: SemakBebas,
  bertembung: Julat | null,
): KeadaanPilihan | null {
  if (!dalamPilihan(pilihan, sumberId, indeks)) return null;
  const sl = slot[indeks];
  const langgar = !bebas(sumberId, indeks) || (bertembung !== null && sl !== undefined && bertindih(sl, bertembung));
  return langgar ? "konflik" : "terpilih";
}

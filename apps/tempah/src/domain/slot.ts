// Bookable slots of one local day (R4, R5). Pure: the current instant is a parameter.

import type { Tetapan } from "@rangka/teras";
import { tambahHari, tarikhDiZon } from "@rangka/teras";
import { bertindih, type Julat } from "./bertindih";
import { hariMingguTarikh, minitDariJam, tempatanKeUtc } from "./waktu";

export interface Slot extends Julat {
  /** Local start and end as minutes since local midnight. */
  mulaMinit: number;
  tamatMinit: number;
  /** False when the slot starts in the past or the date is beyond the days-ahead limit. */
  boleh: boolean;
}

export type KeadaanSlot = "bebas" | "diambil" | "tidakBoleh";

export interface ParamSlot {
  /** Local date, YYYY-MM-DD. */
  tarikh: string;
  zon: string;
  waktuOperasi: Tetapan["waktuOperasi"];
  panjangSlotMinit: number;
  hariKeHadapan: number;
  sekarang: Date;
}

/**
 * Every slot inside the opening hours of `tarikh`, in order, with `boleh` set.
 * Slots start at `buka` and step by the slot length in local wall-clock minutes. A slot is dropped when either
 * end falls in a nonexistent local time, when its real length differs from the slot length (it spans a clock
 * change), or when it would start before the previous slot ends (a repeated local hour). So slots never overlap.
 * A closed weekday (`null`) gives `[]`.
 */
export function janaSlot(p: ParamSlot): Slot[] {
  const waktu = p.waktuOperasi[hariMingguTarikh(p.tarikh)];
  if (waktu === null) return [];

  const buka = minitDariJam(waktu.buka);
  const tutup = minitDariJam(waktu.tutup);
  const panjangMs = p.panjangSlotMinit * 60_000;
  const had = tambahHari(tarikhDiZon(p.sekarang, p.zon), p.hariKeHadapan);
  const dalamJulat = p.tarikh <= had;
  const sekarangMs = p.sekarang.getTime();

  const hasil: Slot[] = [];
  // The end of one slot is the start of the next, so each local minute is converted once.
  const ubah = new Map<number, number | null>();
  const keUtc = (minit: number): number | null => {
    if (!ubah.has(minit)) ubah.set(minit, tempatanKeUtc(p.tarikh, minit, p.zon));
    return ubah.get(minit) ?? null;
  };
  let tamatSebelum = Number.NEGATIVE_INFINITY;
  for (let mulaMinit = buka; mulaMinit + p.panjangSlotMinit <= tutup; mulaMinit += p.panjangSlotMinit) {
    const tamatMinit = mulaMinit + p.panjangSlotMinit;
    const mula = keUtc(mulaMinit);
    const tamat = keUtc(tamatMinit);
    if (mula === null || tamat === null) continue;
    if (tamat - mula !== panjangMs || mula < tamatSebelum) continue;
    tamatSebelum = tamat;
    hasil.push({ mula, tamat, mulaMinit, tamatMinit, boleh: dalamJulat && mula > sekarangMs });
  }
  return hasil;
}

/**
 * State of a slot given the blocking tempahan of the same sumber: taken wins over everything (a past booking is
 * still shown), then not bookable, else free. Callers pass blocking intervals only.
 */
export function keadaanSlot(slot: Slot, menyekat: readonly Julat[]): KeadaanSlot {
  if (menyekat.some((t) => bertindih(slot, t))) return "diambil";
  return slot.boleh ? "bebas" : "tidakBoleh";
}

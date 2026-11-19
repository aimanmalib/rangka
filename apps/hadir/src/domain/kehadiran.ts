// Shaping the attendance page (R5, R10): a person as a row ready to show, and when the "manual marks stay open" note
// applies. Pure: no DB, no React, no clock (time is a parameter, zone from the organisation, never the device).

import { formatMula, type KunciKeadaan } from "./senarai";

export type StatusBaris = "hadir" | "lewat" | "tidakHadir";

/** The fields of a service row that the shaping needs (`BarisJangkaan` and `BarisTambahan` both fit). */
export interface InputOrang {
  id: string;
  nama: string;
  status: StatusBaris;
  pada: number | null;
  manual: boolean;
  ditandaOlehNama: string | null;
}

/** One person, ready to show: the time is already formatted in the organisation's zone. */
export interface BarisOrang {
  id: string;
  nama: string;
  status: StatusBaris;
  masa: string | null;
  manual: boolean;
  penandaNama: string | null;
}

export function bentukOrang(r: InputOrang, locale: string, zonMasa: string): BarisOrang {
  return {
    id: r.id,
    nama: r.nama,
    status: r.status,
    masa: r.pada === null ? null : formatMula(r.pada, locale, zonMasa),
    manual: r.manual,
    penandaNama: r.manual ? r.ditandaOlehNama : null,
  };
}

/**
 * The number of days to name in the note "manual marks stay open after close", or null when no note applies: the note is
 * for a viewer who may mark (`bolehTanda`, which already includes the window) on a sesi that is closed.
 */
export function hariNota(keadaan: KunciKeadaan, bolehTanda: boolean, hariTandaManual: number): number | null {
  return bolehTanda && keadaan === "ditutup" ? hariTandaManual : null;
}

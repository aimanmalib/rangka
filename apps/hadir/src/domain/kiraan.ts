// Attendance counts (R5, R13). Extras (marked people not on the expected list) are counted apart and never enter x, y or a percentage.

import type { StatusKehadiran } from "./status";

export interface BarisKiraan {
  penggunaId: string;
  status: StatusKehadiran;
}

export interface Kiraan {
  /** Expected people marked present (`hadir` or `lewat`). */
  x: number;
  /** Size of the expected list. */
  y: number;
  /** Marked people who are not on the expected list. */
  tambahan: number;
  /** Of the expected people: marked `hadir`. */
  hadir: number;
  /** Of the expected people: marked `lewat`. */
  lewat: number;
  /** Expected people not marked: `y - x`. */
  tidakHadir: number;
  /** `peratus(x, y)`. */
  peratus: number | null;
}

/**
 * Attendance percentage `100 × x / y`, NOT rounded (the UI formats it); `null` when `y = 0`, so an empty expected
 * list shows no percentage, neither 0 nor 100. Serves R5, R13.
 */
export function peratus(x: number, y: number): number | null {
  return y === 0 ? null : (100 * x) / y;
}

/**
 * Counts for one sesi. The expected ids are de-duplicated. If a person appears twice in `kehadiran` the first row
 * counts (the database holds one row per person; this keeps the function total). Serves R5, R13.
 */
export function kiraKehadiran(jangkaanIds: readonly string[], kehadiran: readonly BarisKiraan[]): Kiraan {
  const jangkaan = new Set(jangkaanIds);
  const pertama = new Map<string, StatusKehadiran>();
  for (const k of kehadiran) if (!pertama.has(k.penggunaId)) pertama.set(k.penggunaId, k.status);

  let hadir = 0;
  let lewat = 0;
  let tambahan = 0;
  for (const [id, status] of pertama) {
    if (!jangkaan.has(id)) tambahan++;
    else if (status === "lewat") lewat++;
    else hadir++;
  }
  const x = hadir + lewat;
  const y = jangkaan.size;
  return { x, y, tambahan, hadir, lewat, tidakHadir: y - x, peratus: peratus(x, y) };
}

// Generators for the report properties (P19). Tests only. Invented ids. Nothing here reads a default setting.
// Periods start on ordinary dates and on 2030 clock-change days; sesi start at, just before and just after the local
// midnight cuts of the period, so the boundary rules are exercised on most runs.

import { julatHari, tambahHari } from "@rangka/teras";
import { hariUbahJamUjian } from "@rangka/teras/ujian";
import fc from "fast-check";
import type { SesiLaporan } from "../domain/laporan";
import { arbZon } from "./penjana";

const MINIT = 60_000;
const JAM = 60 * MINIT;
const HARI = 24 * JAM;

/** The people a report generator draws from: expected people and people who can only be extras. */
export const orangLaporan = ["p0", "p1", "p2", "p3", "p4", "p5"] as const;
export const orangLuarLaporan = ["x0", "x1"] as const;

/** A report period of 1 to 10 local dates, often starting on a clock-change day. */
export const arbTempohLaporan: fc.Arbitrary<{ dari: string; hingga: string }> = fc
  .tuple(
    fc.oneof(
      { weight: 3, arbitrary: fc.integer({ min: 0, max: 700 }).map((n) => tambahHari("2029-06-01", n)) },
      { weight: 2, arbitrary: fc.constantFrom(...hariUbahJamUjian) },
    ),
    fc.integer({ min: 0, max: 9 }),
  )
  .map(([dari, panjang]) => ({ dari, hingga: tambahHari(dari, panjang) }));

/** `mula` of a sesi near the edges of the period in `zon`: at, one ms, one minute and one hour either side, or anywhere around it. */
function arbMulaDekat(tempoh: { dari: string; hingga: string }, zon: string): fc.Arbitrary<number> {
  const awal = julatHari(tempoh.dari, zon);
  const akhir = julatHari(tempoh.hingga, zon);
  if (awal === null || akhir === null) throw new Error("arbMulaDekat: period is not real");
  const tepi = fc.constantFrom(awal.mula, akhir.tamat);
  const ofset = fc.constantFrom(-JAM, -MINIT, -1, 0, 1, MINIT, JAM);
  return fc.oneof(
    { weight: 4, arbitrary: fc.tuple(tepi, ofset).map(([t, o]) => t + o) },
    { weight: 3, arbitrary: fc.integer({ min: awal.mula - 2 * HARI, max: akhir.tamat + 2 * HARI }) },
  );
}

const arbBarisHadir = fc.record({
  penggunaId: fc.constantFrom(...orangLaporan, ...orangLuarLaporan),
  status: fc.constantFrom("hadir" as const, "lewat" as const),
});

/** One sesi near the period: random state, length, expected list (may be empty) and marks (some of them extras). */
export function arbSesiLaporan(
  id: string,
  tempoh: { dari: string; hingga: string },
  zon: string,
): fc.Arbitrary<SesiLaporan> {
  return fc.record({
    id: fc.constant(id),
    tajuk: fc.constant(`Sesi ${id}`),
    jenis: fc.constantFrom("kelas", "mesyuarat"),
    mula: arbMulaDekat(tempoh, zon),
    panjangMinit: fc.integer({ min: 1, max: 180 }),
    status: fc.constantFrom("dibuka" as const, "ditutup" as const),
    jangkaan: fc.uniqueArray(fc.constantFrom(...orangLaporan), { maxLength: orangLaporan.length }),
    // Several rows for one person are allowed: the first counts (the database holds one, the function stays total).
    kehadiran: fc.array(arbBarisHadir, { maxLength: 10 }),
  });
}

export interface KesLaporan {
  zonMasa: string;
  tempoh: { dari: string; hingga: string };
  sesi: SesiLaporan[];
  /** The report instant: before, inside and after the sesi. */
  sekarang: number;
}

/** A zone, a period, 0 to 8 sesi near it and a clock reading. */
export const arbKesLaporan: fc.Arbitrary<KesLaporan> = fc.tuple(arbZon, arbTempohLaporan).chain(([zonMasa, tempoh]) => {
  const awal = julatHari(tempoh.dari, zonMasa)?.mula ?? 0;
  const akhir = julatHari(tempoh.hingga, zonMasa)?.tamat ?? 0;
  return fc.record({
    zonMasa: fc.constant(zonMasa),
    tempoh: fc.constant(tempoh),
    sesi: fc
      .integer({ min: 0, max: 8 })
      .chain((n) => fc.tuple(...Array.from({ length: n }, (_, i) => arbSesiLaporan(`s${i}`, tempoh, zonMasa)))),
    sekarang: fc.integer({ min: awal - 3 * HARI, max: akhir + 3 * HARI }),
  });
});

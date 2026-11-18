// Shared fast-check generators for Tempah tests. No generator or test asserts a default setting: limits come from the
// generated settings. Used by the property tests (P1 … P16 in design.md).

import { type Tetapan, tambahHari } from "@rangka/teras";
import { hariUbahJamUjian, zonUjian } from "@rangka/teras/ujian";
import fc from "fast-check";
import { semuaStatus } from "../db/skema";
import type { TetapanTempah } from "../tetapan/skema";

export const arbZon: fc.Arbitrary<string> = fc.constantFrom(...zonUjian);

/** Real calendar dates 2024–2035 as YYYY-MM-DD, including DST-change days and their neighbours. */
export const arbTarikh: fc.Arbitrary<string> = fc.oneof(
  { weight: 4, arbitrary: fc.integer({ min: 0, max: 4380 }).map((n) => tambahHari("2024-01-01", n)) },
  {
    weight: 2,
    arbitrary: fc
      .tuple(fc.constantFrom(...hariUbahJamUjian), fc.integer({ min: -1, max: 1 }))
      .map(([hari, ofset]) => tambahHari(hari, ofset)),
  },
);

export const arbMinitHari: fc.Arbitrary<number> = fc.integer({ min: 0, max: 1439 });

const dua = (n: number): string => String(n).padStart(2, "0");
const jam = (minit: number): string => `${dua(Math.floor(minit / 60))}:${dua(minit % 60)}`;

/** One day of opening hours with `buka < tutup`, biased towards the early hours where clock changes happen. */
const arbWaktuHari = fc
  .tuple(
    fc.oneof(fc.integer({ min: 0, max: 1430 }), fc.integer({ min: 0, max: 300 })),
    fc.integer({ min: 1, max: 1439 }),
  )
  .map(([buka, panjang]) => ({ buka, tutup: Math.min(1439, buka + panjang) }))
  .map(({ buka, tutup }) => ({ buka: jam(buka), tutup: jam(tutup) }));

const arbHariAtauTutup = fc.option(arbWaktuHari, { nil: null, freq: 5 });

/** Seven opening-hours entries, each `null` (closed) or `buka < tutup`. */
export const arbWaktuOperasi: fc.Arbitrary<Tetapan["waktuOperasi"]> = fc.record({
  isn: arbHariAtauTutup,
  sel: arbHariAtauTutup,
  rab: arbHariAtauTutup,
  kha: arbHariAtauTutup,
  jum: arbHariAtauTutup,
  sab: arbHariAtauTutup,
  aha: arbHariAtauTutup,
});

/** Slot lengths that divide 60, plus multiples of 60. Small ones are left out to keep the pure tests fast. */
const arbPanjangSlot = fc.oneof(
  fc.constantFrom(10, 12, 15, 20, 30, 60),
  fc.integer({ min: 2, max: 4 }).map((k) => k * 60),
);

const arbJenis = fc.record({
  kunci: fc.stringMatching(/^[a-z0-9-]{1,12}$/),
  label: fc.record({
    ms: fc.stringMatching(/^[A-Za-z][A-Za-z ]{0,15}$/),
    en: fc.stringMatching(/^[A-Za-z][A-Za-z ]{0,15}$/),
  }),
});

/** Valid Tempah settings, built from the R3 rules (not from the defaults file). */
export const arbTetapanTempah: fc.Arbitrary<TetapanTempah> = fc
  .record({
    panjangSlotMinit: arbPanjangSlot,
    bilSlotMaks: fc.integer({ min: 1, max: 8 }),
    hariKeHadapan: fc.integer({ min: 0, max: 365 }),
    perluKelulusan: fc.boolean(),
    jenisSumber: fc.uniqueArray(arbJenis, { minLength: 1, maxLength: 5, selector: (j) => j.kunci }),
  })
  .map(({ bilSlotMaks, ...baki }) => ({ ...baki, panjangMaksMinit: baki.panjangSlotMinit * bilSlotMaks }));

/** A range expressed in slots: where it starts (slot index from opening) and how many slots it spans. */
export interface JulatSlot {
  mulaIdx: number;
  bilSlot: number;
}

export const arbJulat: fc.Arbitrary<JulatSlot> = fc.record({
  mulaIdx: fc.integer({ min: 0, max: 47 }),
  bilSlot: fc.integer({ min: 1, max: 8 }),
});

export const arbStatus: fc.Arbitrary<(typeof semuaStatus)[number]> = fc.constantFrom(...semuaStatus);

/** A request in the model-based tests. Pools are small so collisions are frequent. */
export type Operasi =
  | { jenis: "cipta"; sumberIdx: number; julat: JulatSlot }
  | { jenis: "lulus" | "tolak" | "batal"; sasaranIdx: number };

export const arbOperasi: fc.Arbitrary<Operasi> = fc.oneof(
  {
    weight: 3,
    arbitrary: fc.record({
      jenis: fc.constant("cipta" as const),
      sumberIdx: fc.integer({ min: 0, max: 2 }),
      julat: fc.record({ mulaIdx: fc.integer({ min: 0, max: 5 }), bilSlot: fc.integer({ min: 1, max: 3 }) }),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      jenis: fc.constantFrom("lulus" as const, "tolak" as const, "batal" as const),
      sasaranIdx: fc.nat({ max: 20 }),
    }),
  },
);

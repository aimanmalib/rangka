// Shared fast-check generators for Hadir tests (design.md, "Correctness properties"). Invented data only.
// Nothing here reads or asserts a default setting: settings are drawn from generated bounds and checked with the
// schema factory, so a limit always comes from the generated value. Operations carry symbolic code choices, never
// a literal kod, because codes are random per window; the runner (`servis.ts`) resolves them against the stored code.

import { type Peranan, peranan } from "@rangka/teras";
import { zonUjian } from "@rangka/teras/ujian";
import fc from "fast-check";
import { binaSkemaTetapanHadir, type HadTetapanHadir, kunciAngkaHadir, type TetapanHadir } from "../tetapan/skema";

// --- Zones and time ------------------------------------------------------------------------------------------------

export const arbZon: fc.Arbitrary<string> = fc.constantFrom(...zonUjian);

/** Exact instants (UTC epoch ms) of the 2030 clock changes of the test zones. A test checks each one against `Intl`. */
export const peralihanJamUjian: ReadonlyArray<{ zon: (typeof zonUjian)[number]; instan: number }> = [
  { zon: "America/New_York", instan: Date.UTC(2030, 2, 10, 7) },
  { zon: "America/New_York", instan: Date.UTC(2030, 10, 3, 6) },
  { zon: "Europe/London", instan: Date.UTC(2030, 2, 31, 1) },
  { zon: "Europe/London", instan: Date.UTC(2030, 9, 27, 1) },
  { zon: "Australia/Lord_Howe", instan: Date.UTC(2030, 3, 6, 15, 0) },
  { zon: "Australia/Lord_Howe", instan: Date.UTC(2030, 9, 5, 15, 30) },
];

const JAM = 3_600_000;

/** `mula` of a sesi: epoch ms over 2024 to 2035, often within three hours of a clock change. */
export const arbMula: fc.Arbitrary<number> = fc.oneof(
  { weight: 3, arbitrary: fc.integer({ min: Date.UTC(2024, 0, 1), max: Date.UTC(2035, 11, 31) }) },
  {
    weight: 2,
    arbitrary: fc
      .tuple(fc.constantFrom(...peralihanJamUjian), fc.integer({ min: -3 * JAM, max: 3 * JAM }))
      .map(([p, ofset]) => p.instan + ofset),
  },
);

/**
 * Offset in ms from `mula` for a rotation of `saatPutaran` seconds: 0, exact window edges, one ms either side of an
 * edge (so a value can be -1, before `mula`), and random values.
 */
export function arbSelang(saatPutaran: number): fc.Arbitrary<number> {
  const tetingkap = saatPutaran * 1000;
  return fc.oneof(
    { weight: 1, arbitrary: fc.constant(0) },
    {
      weight: 4,
      arbitrary: fc
        .tuple(fc.integer({ min: 0, max: 12 }), fc.constantFrom(-1, 0, 1))
        .map(([k, d]) => k * tetingkap + d),
    },
    { weight: 3, arbitrary: fc.integer({ min: -tetingkap, max: 12 * tetingkap }) },
  );
}

// --- Random source -------------------------------------------------------------------------------------------------

/** Source of an integer in `[0, maks)`, the shape of `randomInt(0, maks)` that `janaKod` takes (design, "The rotating code"). */
export type Acak = (maks: number) => number;

/** Seeded PRNG (mulberry32, two draws per value so a range up to 2^47 is covered). No `Math.random`. */
export function binaAcak(benih: number): Acak {
  let keadaan = benih >>> 0;
  const langkah = (): number => {
    keadaan = (keadaan + 0x6d2b79f5) >>> 0;
    let t = keadaan;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
  return (maks) => {
    if (!Number.isSafeInteger(maks) || maks < 1) throw new RangeError("acak: maks must be a positive safe integer");
    const u = ((langkah() >>> 5) * 67_108_864 + (langkah() >>> 6)) / 9_007_199_254_740_992;
    return Math.min(maks - 1, Math.floor(u * maks));
  };
}

/** A seed. `baru()` gives a fresh generator each time, so a replayed or shrunk case draws the same sequence. */
export interface BenihAcak {
  readonly benih: number;
  baru(): Acak;
}

export function benihAcak(benih: number): BenihAcak {
  return { benih, baru: () => binaAcak(benih) };
}

export const arbAcak: fc.Arbitrary<BenihAcak> = fc.integer({ min: 0, max: 2 ** 32 - 1 }).map(benihAcak);

// --- Settings ------------------------------------------------------------------------------------------------------

/** The widest range each generated bound may take. Kept small so the properties stay fast; 10^12 is under 2^48. */
const ruangHad: Record<(typeof kunciAngkaHadir)[number], readonly [number, number]> = {
  panjangKod: [1, 12],
  saatPutaran: [1, 600],
  hadSalah: [1, 10],
  saatKunci: [1, 600],
  lewatMinit: [0, 120],
  panjangSesiMinit: [1, 240],
  saatDenyut: [1, 30],
  hariTandaManual: [0, 30],
};

const arbJulatHad = ([bawah, atas]: readonly [number, number]) =>
  fc
    .tuple(fc.integer({ min: bawah, max: atas }), fc.integer({ min: bawah, max: atas }))
    .map(([a, b]) => ({ min: Math.min(a, b), maks: Math.max(a, b) }));

/** Generated bounds, the shape of `tetapan.hadirHad`. */
export const arbHad: fc.Arbitrary<HadTetapanHadir> = fc.record(
  Object.fromEntries(kunciAngkaHadir.map((n) => [n, arbJulatHad(ruangHad[n])])),
) as fc.Arbitrary<HadTetapanHadir>;

/** A value inside a bound, with both ends drawn often. */
const arbDalam = (j: { min: number; maks: number }) =>
  fc.oneof(fc.constant(j.min), fc.constant(j.maks), fc.integer({ min: j.min, max: j.maks }));

const huruf = fc.constantFrom(..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""));
const kunciUnit = fc.constantFrom(..."abcdefghijklmnopqrstuvwxyz0123456789-".split(""));

const arbJenisSesi = fc.record({
  kunci: fc.string({ unit: kunciUnit, minLength: 1, maxLength: 12 }),
  label: fc.record({
    ms: fc.string({ unit: huruf, minLength: 1, maxLength: 12 }),
    en: fc.string({ unit: huruf, minLength: 1, maxLength: 12 }),
  }),
});

/** Valid settings together with the bounds they were drawn from. Every value is checked with `binaSkemaTetapanHadir`. */
export const arbSetelanDenganHad: fc.Arbitrary<{ had: HadTetapanHadir; setelan: TetapanHadir }> = arbHad.chain((had) =>
  fc
    .record({
      panjangKod: arbDalam(had.panjangKod),
      saatPutaran: arbDalam(had.saatPutaran),
      grace: fc.constantFrom(0, 1),
      hadSalah: arbDalam(had.hadSalah),
      saatKunci: arbDalam(had.saatKunci),
      lewatMinit: arbDalam(had.lewatMinit),
      panjangSesiMinit: arbDalam(had.panjangSesiMinit),
      jenisSesi: fc.uniqueArray(arbJenisSesi, { minLength: 1, maxLength: 4, selector: (j) => j.kunci }),
      peranJangkaan: fc.uniqueArray(fc.constantFrom(...peranan), { minLength: 1, maxLength: peranan.length }),
      saatDenyut: arbDalam(had.saatDenyut),
      hariTandaManual: arbDalam(had.hariTandaManual),
    })
    .map((mentah) => ({ had, setelan: binaSkemaTetapanHadir(had).parse(mentah) })),
);

/** Valid settings (R3), never the defaults file. */
export const arbSetelan: fc.Arbitrary<TetapanHadir> = arbSetelanDenganHad.map((x) => x.setelan);

// --- People --------------------------------------------------------------------------------------------------------

export interface Ahli {
  id: string;
  peranan: Peranan;
}

/** Two to five members of one organisation. The first is always staf or pentadbir, so it can open and close sesi. */
export const arbAhli: fc.Arbitrary<Ahli[]> = fc
  .tuple(
    fc.constantFrom<Peranan>("staf", "pentadbir"),
    fc.array(fc.constantFrom(...peranan), { minLength: 1, maxLength: 4 }),
  )
  .map(([pertama, lain]) => [pertama, ...lain].map((p, i) => ({ id: `orang-${i + 1}`, peranan: p })));

// --- Typed codes ---------------------------------------------------------------------------------------------------

const digit = fc.constantFrom(..."0123456789".split(""));
const digits = (panjang: number) => fc.string({ unit: digit, minLength: panjang, maxLength: panjang });

/**
 * What a person may type for a code of `panjang` digits: right length, leading zeros, wrong length, non-digits of the
 * right length, one bad character among digits, and the empty string.
 */
export function arbKodTaip(panjang: number): fc.Arbitrary<string> {
  return fc.oneof(
    { weight: 3, arbitrary: digits(panjang) },
    {
      weight: 2,
      arbitrary: fc.integer({ min: 1, max: panjang }).chain((k) => digits(panjang - k).map((s) => "0".repeat(k) + s)),
    },
    {
      weight: 2,
      arbitrary: fc
        .integer({ min: 1, max: panjang + 3 })
        .filter((l) => l !== panjang)
        .chain(digits),
    },
    {
      weight: 2,
      arbitrary: fc.string({
        unit: fc.constantFrom("a", "Z", " ", "-", ".", "+", "\u0663", "e"),
        minLength: panjang,
        maxLength: panjang,
      }),
    },
    {
      weight: 1,
      arbitrary: fc
        .tuple(digits(panjang - 1), fc.constantFrom(" ", "a", "-", "\u0663"), fc.nat({ max: panjang - 1 }))
        .map(([d, c, i]) => d.slice(0, i) + c + d.slice(i)),
    },
    { weight: 1, arbitrary: fc.constant("") },
  );
}

// --- Operations ----------------------------------------------------------------------------------------------------

/** A person of the pool by index (wrapped by the runner), or a user who is not a member of the organisation. */
export type RujukOrang = number | "luar";

/**
 * Which code a check-in types. The runner resolves it against the codes the implementation stored:
 * `semasa` the code of the current window, `sebelum` of window n-1, `lebihLama` of the latest stored window n-2 or older
 * (each falls back to a code that matches nothing when none is stored), `taip` the value as given.
 */
export type PilihKod =
  | { tipe: "semasa" }
  | { tipe: "sebelum" }
  | { tipe: "lebihLama" }
  | { tipe: "taip"; nilai: string };

/** A forward step of the clock. The pools are small on purpose. */
export type MajuMasa =
  | { tipe: "ms"; ms: number }
  | { tipe: "minit"; minit: number }
  | { tipe: "tetingkap"; bil: number }
  /** To the next window edge after now (edges of the first sesi), plus `ofset` ms. */
  | { tipe: "kePinggir"; ofset: -1 | 0 | 1 }
  /** To the planned end of a sesi (`mula + panjang`), plus `ofset` ms. Never moves the clock back. */
  | { tipe: "kePenghujung"; sesi: number; ofset: -1 | 0 | 1 };

/** `tutup` and `tanda` are done by the opener of the sesi, so they hold in every phase whatever the role table says. */
export type Operasi =
  | { jenis: "daftar"; sesi: number; orang: RujukOrang; kod: PilihKod }
  | { jenis: "tutup"; sesi: number }
  | { jenis: "tanda"; sesi: number; sasaran: RujukOrang }
  | { jenis: "majuMasa"; maju: MajuMasa };

export const jenisOperasi = ["daftar", "tutup", "tanda", "majuMasa"] as const satisfies ReadonlyArray<Operasi["jenis"]>;

export interface PilihanOperasi {
  /** Code length of the sesi under test; the typed values are built from it. */
  panjangKod: number;
  /** Size of the pools; small so the same person, sesi and code recur. */
  bilOrang?: number;
  bilSesi?: number;
  panjangMaks?: number;
  /** Which kinds of operation to generate. Default: all of `jenisOperasi`, so existing callers draw the same operations. */
  jenis?: ReadonlyArray<Operasi["jenis"]>;
}

/** A list of operations over a small pool of people, sesi, code choices and time steps. */
export function arbOperasi(pilihan: PilihanOperasi): fc.Arbitrary<Operasi[]> {
  const { panjangKod, bilOrang = 3, bilSesi = 2, panjangMaks = 25 } = pilihan;
  const orang: fc.Arbitrary<RujukOrang> = fc.oneof(
    { weight: 12, arbitrary: fc.nat({ max: bilOrang - 1 }) },
    { weight: 1, arbitrary: fc.constant("luar" as const) },
  );
  const sesi = fc.nat({ max: bilSesi - 1 });
  const kod: fc.Arbitrary<PilihKod> = fc.oneof(
    { weight: 4, arbitrary: fc.constant({ tipe: "semasa" } as const) },
    { weight: 2, arbitrary: fc.constant({ tipe: "sebelum" } as const) },
    { weight: 1, arbitrary: fc.constant({ tipe: "lebihLama" } as const) },
    { weight: 3, arbitrary: arbKodTaip(panjangKod).map((nilai) => ({ tipe: "taip" as const, nilai })) },
  );
  const ofset = fc.constantFrom(-1 as const, 0 as const, 1 as const);
  const maju: fc.Arbitrary<MajuMasa> = fc.oneof(
    fc.constantFrom(1, 1000).map((ms) => ({ tipe: "ms" as const, ms })),
    fc.constantFrom(1, 5, 30).map((minit) => ({ tipe: "minit" as const, minit })),
    fc.constantFrom(1, 2, 3).map((bil) => ({ tipe: "tetingkap" as const, bil })),
    ofset.map((o) => ({ tipe: "kePinggir" as const, ofset: o })),
    fc.tuple(sesi, ofset).map(([s, o]) => ({ tipe: "kePenghujung" as const, sesi: s, ofset: o })),
  );
  const semua: ReadonlyArray<{ jenis: Operasi["jenis"]; weight: number; arbitrary: fc.Arbitrary<Operasi> }> = [
    { jenis: "daftar", weight: 5, arbitrary: fc.record({ jenis: fc.constant("daftar" as const), sesi, orang, kod }) },
    { jenis: "tutup", weight: 1, arbitrary: fc.record({ jenis: fc.constant("tutup" as const), sesi }) },
    { jenis: "tanda", weight: 2, arbitrary: fc.record({ jenis: fc.constant("tanda" as const), sesi, sasaran: orang }) },
    { jenis: "majuMasa", weight: 4, arbitrary: fc.record({ jenis: fc.constant("majuMasa" as const), maju }) },
  ];
  const dibenar = new Set(pilihan.jenis ?? jenisOperasi);
  const dipilih = semua.filter((s) => dibenar.has(s.jenis)).map(({ weight, arbitrary }) => ({ weight, arbitrary }));
  if (dipilih.length === 0) throw new Error("arbOperasi: no operation kind allowed");
  const satu: fc.Arbitrary<Operasi> = fc.oneof(...dipilih);
  return fc.array(satu, { minLength: 1, maxLength: panjangMaks });
}

// Property P13, schema half. Validates R3.
// For generated bounds and candidate settings (boundary integers, non-integers, unsafe integers, bad grace, empty or
// duplicate or malformed type lists, empty or duplicate or unknown roles): `binaSkemaTetapanHadir(had)` accepts iff an
// independent predicate written here says the R3 rules hold. The bounds schema refuses min > maks and a code length whose
// range 10^maks passes 2^48 (the range of `randomInt`).
// The other half of P13 (a settings change after `bukaSesi` leaves the sesi, its codes and kehadiran unchanged) belongs to tasks 10 and 16.

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  binaSkemaTetapanHadir,
  type HadTetapanHadir,
  kunciAngkaHadir,
  skemaHadTetapanHadir,
  tetapanHadirLalai,
} from "./skema";

type KunciAngka = (typeof kunciAngkaHadir)[number];

/** Independent restatement of R3: the lowest value of each number whatever the bounds say. */
const terendah: Record<KunciAngka, number> = {
  panjangKod: 1,
  saatPutaran: 1,
  hadSalah: 1,
  saatKunci: 1,
  lewatMinit: 0,
  panjangSesiMinit: 1,
  saatDenyut: 1,
  hariTandaManual: 0,
};
const peranSah = ["pentadbir", "staf", "pengguna"];
const had48 = 281_474_976_710_656; // 2 ** 48

const arbJulat = fc.tuple(fc.integer({ min: -3, max: 40 }), fc.nat(60)).map(([min, d]) => ({ min, maks: min + d }));

/** Valid bounds, built so that the code length range fits `randomInt`; the schema must accept every one. */
const arbHad: fc.Arbitrary<HadTetapanHadir> = fc
  .tuple(
    arbJulat,
    arbJulat,
    arbJulat,
    arbJulat,
    arbJulat,
    arbJulat,
    arbJulat,
    arbJulat,
    fc.integer({ min: -3, max: 14 }),
  )
  .map(([a, b, c, d, e, f, g, h, maksKod]) => ({
    panjangKod: { min: Math.min(a.min, maksKod), maks: maksKod },
    saatPutaran: b,
    hadSalah: c,
    saatKunci: d,
    lewatMinit: e,
    panjangSesiMinit: f,
    saatDenyut: g,
    hariTandaManual: h,
  }));

/** Values near the edges of `[min, maks]`, plus things that are not whole numbers or not numbers at all. */
function arbAngka(j: { min: number; maks: number }): fc.Arbitrary<unknown> {
  return fc.oneof(
    fc.constantFrom(j.min - 1, j.min, j.min + 1, j.maks - 1, j.maks, j.maks + 1, 0, 1, -1),
    fc.integer({ min: j.min, max: j.maks }),
    fc.constantFrom(1.5, j.min + 0.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53, -(2 ** 53)),
    fc.constantFrom("5", null, undefined),
  );
}

const arbKunciJenis = fc.constantFrom("kelas", "syif", "a-b", "x1", "Besar", "ada ruang", "g_h", "");
const arbLabel = fc.constantFrom("Label", "Nama", "", "   ");
const arbJenis = fc.record({ kunci: arbKunciJenis, label: fc.record({ ms: arbLabel, en: arbLabel }) });
const arbPeranan = fc.constantFrom("pentadbir", "staf", "pengguna", "guru", "");

function angkaSah(nilai: unknown, j: { min: number; maks: number }, n: KunciAngka): boolean {
  return (
    typeof nilai === "number" && Number.isSafeInteger(nilai) && nilai >= Math.max(j.min, terendah[n]) && nilai <= j.maks
  );
}

function sah(had: HadTetapanHadir, c: Record<string, unknown>): boolean {
  if (!kunciAngkaHadir.every((n) => angkaSah(c[n], had[n], n))) return false;
  if (c.grace !== 0 && c.grace !== 1) return false;
  const jenis = c.jenisSesi as { kunci: string; label: { ms: string; en: string } }[];
  const peran = c.peranJangkaan as string[];
  const jenisSah =
    jenis.length >= 1 &&
    jenis.every((x) => /^[a-z0-9-]+$/.test(x.kunci) && x.label.ms.trim() !== "" && x.label.en.trim() !== "") &&
    new Set(jenis.map((x) => x.kunci)).size === jenis.length;
  const peranSahSemua =
    peran.length >= 1 && peran.every((p) => peranSah.includes(p)) && new Set(peran).size === peran.length;
  return jenisSah && peranSahSemua;
}

function arbCalon(had: HadTetapanHadir): fc.Arbitrary<Record<string, unknown>> {
  return fc.record({
    panjangKod: arbAngka(had.panjangKod),
    saatPutaran: arbAngka(had.saatPutaran),
    grace: fc.constantFrom(-1, 0, 1, 2),
    hadSalah: arbAngka(had.hadSalah),
    saatKunci: arbAngka(had.saatKunci),
    lewatMinit: arbAngka(had.lewatMinit),
    panjangSesiMinit: arbAngka(had.panjangSesiMinit),
    jenisSesi: fc.array(arbJenis, { maxLength: 4 }),
    peranJangkaan: fc.array(arbPeranan, { maxLength: 4 }),
    saatDenyut: arbAngka(had.saatDenyut),
    hariTandaManual: arbAngka(had.hariTandaManual),
  });
}

/** A candidate that satisfies every rule, for bounds that leave room for every number. */
function arbCalonSah(had: HadTetapanHadir): fc.Arbitrary<Record<string, unknown>> {
  const angka = (n: KunciAngka) => fc.integer({ min: Math.max(had[n].min, terendah[n]), max: had[n].maks });
  return fc.record({
    panjangKod: angka("panjangKod"),
    saatPutaran: angka("saatPutaran"),
    grace: fc.constantFrom(0, 1),
    hadSalah: angka("hadSalah"),
    saatKunci: angka("saatKunci"),
    lewatMinit: angka("lewatMinit"),
    panjangSesiMinit: angka("panjangSesiMinit"),
    jenisSesi: fc.constant(tetapanHadirLalai.jenisSesi),
    peranJangkaan: fc.uniqueArray(fc.constantFrom(...peranSah), { minLength: 1, maxLength: 3 }),
    saatDenyut: angka("saatDenyut"),
    hariTandaManual: angka("hariTandaManual"),
  });
}

describe("P13 schema: binaSkemaTetapanHadir accepts iff the R3 rules hold", { timeout: 60_000 }, () => {
  it("accepts every generated bounds object", () => {
    fc.assert(fc.property(arbHad, (had) => skemaHadTetapanHadir.safeParse(had).success));
  });

  it("agrees with the independent predicate on boundary and invalid candidates", () => {
    fc.assert(
      fc.property(
        arbHad.chain((had) => fc.tuple(fc.constant(had), arbCalon(had))),
        ([had, calon]) => {
          expect(binaSkemaTetapanHadir(had).safeParse(calon).success).toBe(sah(had, calon));
        },
      ),
      { numRuns: 300 },
    );
  });

  it("accepts candidates that satisfy every rule (the predicate is not always false)", () => {
    const arbSahSaja = arbHad
      // A bound that leaves no allowed value (for example maks = -1) has no valid candidate; those are left out.
      .filter((had) => kunciAngkaHadir.every((n) => had[n].maks >= Math.max(had[n].min, terendah[n])))
      .chain((had) => fc.tuple(fc.constant(had), arbCalonSah(had)));
    fc.assert(
      fc.property(arbSahSaja, ([had, calon]) => {
        expect(binaSkemaTetapanHadir(had).safeParse(calon).success).toBe(true);
      }),
    );
  });
});

describe("P13 schema: the bounds schema", { timeout: 60_000 }, () => {
  const arbJulatLuas = fc
    .tuple(fc.integer({ min: -10, max: 70 }), fc.integer({ min: -10, max: 70 }))
    .map(([min, maks]) => ({ min, maks }));

  it("accepts iff every min <= maks and 10^panjangKod.maks <= 2^48", () => {
    fc.assert(
      fc.property(fc.tuple(...kunciAngkaHadir.map(() => arbJulatLuas)), (julat) => {
        const had = Object.fromEntries(kunciAngkaHadir.map((n, i) => [n, julat[i]]));
        const kod = julat[0];
        const jangka = julat.every((j) => j.min <= j.maks) && kod !== undefined && 10 ** kod.maks <= had48;
        expect(skemaHadTetapanHadir.safeParse(had).success).toBe(jangka);
      }),
      { numRuns: 500 },
    );
  });

  it("refuses min > maks for any one number", () => {
    fc.assert(
      fc.property(arbHad, fc.constantFrom(...kunciAngkaHadir), fc.integer({ min: 1, max: 20 }), (had, n, d) => {
        const rosak = { ...had, [n]: { min: had[n].maks + d, maks: had[n].maks } };
        expect(skemaHadTetapanHadir.safeParse(rosak).success).toBe(false);
      }),
    );
  });

  it("refuses a code length whose range passes 2^48 and accepts the last one that fits", () => {
    const asas = Object.fromEntries(kunciAngkaHadir.map((n) => [n, { min: 1, maks: 10 }]));
    const dengan = (maks: number) => ({ ...asas, panjangKod: { min: 1, maks } });
    expect(skemaHadTetapanHadir.safeParse(dengan(14)).success).toBe(true);
    expect(skemaHadTetapanHadir.safeParse(dengan(15)).success).toBe(false);
  });

  it("refuses unsafe integers and non-numbers as bounds", () => {
    const asas = Object.fromEntries(kunciAngkaHadir.map((n) => [n, { min: 1, maks: 10 }]));
    for (const buruk of [2 ** 53, 1.5, "5", null]) {
      expect(skemaHadTetapanHadir.safeParse({ ...asas, saatDenyut: { min: 1, maks: buruk } }).success).toBe(false);
    }
  });
});

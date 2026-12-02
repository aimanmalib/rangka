// Properties S1 to S7 of spec pinjam-stok (design.md). Validates R1, R2, R3.
// Limits come from generators or from `tetapanPinjaman`; the default value is never asserted.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { tetapanPinjaman } from "../konfig";
import { bolehPinjam, type PinjamanStok, stokTersedia } from "./stok";

const pilihan = { numRuns: 200 };

const arbKuantiti = fc.integer({ min: 0, max: 1000 });
const arbSekarang = fc.integer({ min: 1_000_000, max: 2_000_000 });
const arbHad = fc.integer({ min: 1, max: 50 });

// Offsets near `sekarang`, with the edge values (0, +-1) over-represented.
const arbOfset = fc.oneof(fc.constantFrom(-1, 0, 1), fc.integer({ min: -1000, max: 1000 }));
const arbPinjaman = (sekarang: number): fc.Arbitrary<PinjamanStok> =>
  fc.record({
    bilangan: fc.integer({ min: 1, max: 20 }),
    mulaPada: arbOfset.map((o) => sekarang + o),
    dipulangkanPada: fc.oneof(
      fc.constant(undefined),
      fc.constant(null),
      arbOfset.map((o) => sekarang + o),
    ),
  });

// Loans with `dipulangkanPada` left out entirely when undefined, so "absent" is really absent.
const bersih = (p: PinjamanStok): PinjamanStok =>
  p.dipulangkanPada === undefined ? { bilangan: p.bilangan, mulaPada: p.mulaPada } : p;

const arbKes = fc.tuple(arbKuantiti, arbSekarang).chain(([kuantiti, sekarang]) =>
  fc.record({
    kuantiti: fc.constant(kuantiti),
    sekarang: fc.constant(sekarang),
    pinjaman: fc.array(arbPinjaman(sekarang).map(bersih), { maxLength: 30 }),
  }),
);

// Reference model, written independently of stok.ts: a loan counts when it has begun and has no return at or before now.
function model(kuantiti: number, pinjaman: readonly PinjamanStok[], sekarang: number): number {
  const dipakai = pinjaman
    .filter((p) => !(p.mulaPada > sekarang) && !(p.dipulangkanPada != null && p.dipulangkanPada <= sekarang))
    .reduce((jumlah, p) => jumlah + p.bilangan, 0);
  return Math.max(0, kuantiti - dipakai);
}

const arbKuantitiTidakSah = fc.oneof(
  fc.integer({ min: -1000, max: -1 }),
  fc.double({ noInteger: true, noNaN: true, min: -1000, max: 1000 }),
  fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
);

const arbBilanganBukanBulat = fc.oneof(
  fc.double({ noInteger: true, noNaN: true, min: -100, max: 100 }),
  fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
);

describe("S1 matches a reference model", () => {
  it("equals max(0, kuantiti - units of the loans out)", () => {
    fc.assert(
      fc.property(arbKes, ({ kuantiti, pinjaman, sekarang }) => {
        expect(stokTersedia(kuantiti, pinjaman, sekarang)).toBe(model(kuantiti, pinjaman, sekarang));
      }),
      pilihan,
    );
  });
});

describe("S2 bounds", () => {
  it("is an integer in 0..kuantiti", () => {
    fc.assert(
      fc.property(arbKes, ({ kuantiti, pinjaman, sekarang }) => {
        const hasil = stokTersedia(kuantiti, pinjaman, sekarang);
        expect(Number.isInteger(hasil)).toBe(true);
        expect(hasil).toBeGreaterThanOrEqual(0);
        expect(hasil).toBeLessThanOrEqual(kuantiti);
      }),
      pilihan,
    );
  });
});

describe("S3 invalid kuantiti", () => {
  it("gives 0 units and refuses every request", () => {
    fc.assert(
      fc.property(
        arbKuantitiTidakSah,
        arbSekarang,
        fc.integer({ min: 1, max: 20 }),
        arbHad,
        (kuantiti, sekarang, bilangan, had) => {
          expect(stokTersedia(kuantiti, [], sekarang)).toBe(0);
          expect(bolehPinjam(kuantiti, [], bilangan, sekarang, had)).toBe(false);
        },
      ),
      pilihan,
    );
  });
});

describe("S4 order and purity", () => {
  it("ignores the order and leaves the arguments unchanged", () => {
    fc.assert(
      fc.property(arbKes, fc.nat(), ({ kuantiti, pinjaman, sekarang }, putar) => {
        const salinan = structuredClone(pinjaman);
        const asal = stokTersedia(kuantiti, pinjaman, sekarang);
        expect(pinjaman).toEqual(salinan);
        const k = pinjaman.length === 0 ? 0 : putar % pinjaman.length;
        const diputar = [...pinjaman.slice(k), ...pinjaman.slice(0, k)].reverse();
        expect(stokTersedia(kuantiti, diputar, sekarang)).toBe(asal);
      }),
      pilihan,
    );
  });
});

describe("S5 back and not yet started", () => {
  it("a loan that is back or not started changes nothing", () => {
    fc.assert(
      fc.property(
        arbKes,
        fc.integer({ min: 1, max: 20 }),
        fc.integer({ min: 0, max: 1000 }),
        ({ kuantiti, pinjaman, sekarang }, bilangan, jarak) => {
          const sebelum = stokTersedia(kuantiti, pinjaman, sekarang);
          const sudahBalik: PinjamanStok = { bilangan, mulaPada: sekarang - 5, dipulangkanPada: sekarang - jarak };
          const belumMula: PinjamanStok = { bilangan, mulaPada: sekarang + 1 + jarak };
          expect(stokTersedia(kuantiti, [...pinjaman, sudahBalik], sekarang)).toBe(sebelum);
          expect(stokTersedia(kuantiti, [...pinjaman, belumMula], sekarang)).toBe(sebelum);
        },
      ),
      pilihan,
    );
  });

  it("a loan that is out lowers the result by min(bilangan, result before)", () => {
    fc.assert(
      fc.property(
        arbKes,
        fc.integer({ min: 1, max: 20 }),
        fc.option(fc.integer({ min: 1, max: 1000 }), { nil: null }),
        ({ kuantiti, pinjaman, sekarang }, bilangan, pulangSelepas) => {
          const sebelum = stokTersedia(kuantiti, pinjaman, sekarang);
          const baharu: PinjamanStok = {
            bilangan,
            mulaPada: sekarang,
            dipulangkanPada: pulangSelepas === null ? null : sekarang + pulangSelepas,
          };
          expect(stokTersedia(kuantiti, [...pinjaman, baharu], sekarang)).toBe(sebelum - Math.min(bilangan, sebelum));
        },
      ),
      pilihan,
    );
  });
});

describe("S6 decision", () => {
  it("is true iff 1 <= bilangan <= had and bilangan <= units available", () => {
    fc.assert(
      fc.property(
        arbKes,
        fc.integer({ min: -3, max: 60 }),
        arbHad,
        ({ kuantiti, pinjaman, sekarang }, bilangan, had) => {
          const dijangka = bilangan >= 1 && bilangan <= had && bilangan <= model(kuantiti, pinjaman, sekarang);
          expect(bolehPinjam(kuantiti, pinjaman, bilangan, sekarang, had)).toBe(dijangka);
        },
      ),
      pilihan,
    );
  });

  it("is always false when bilangan is not a whole number", () => {
    fc.assert(
      fc.property(arbKes, arbBilanganBukanBulat, arbHad, ({ kuantiti, pinjaman, sekarang }, bilangan, had) => {
        expect(bolehPinjam(kuantiti, pinjaman, bilangan, sekarang, had)).toBe(false);
      }),
      pilihan,
    );
  });
});

describe("S7 setting", () => {
  const { unitMaks } = tetapanPinjaman;

  it("unitMaks is a whole number of at least 1", () => {
    expect(Number.isInteger(unitMaks)).toBe(true);
    expect(unitMaks).toBeGreaterThanOrEqual(1);
  });

  it("refuses unitMaks + 1 units whatever the stock, and allows unitMaks when stock suffices", () => {
    fc.assert(
      fc.property(arbSekarang, fc.integer({ min: 0, max: 100 }), (sekarang, lebih) => {
        const kuantiti = unitMaks + 1 + lebih;
        expect(bolehPinjam(kuantiti, [], unitMaks + 1, sekarang, unitMaks)).toBe(false);
        expect(bolehPinjam(kuantiti, [], unitMaks, sekarang, unitMaks)).toBe(true);
      }),
      pilihan,
    );
  });
});

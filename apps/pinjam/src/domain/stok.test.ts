import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { tetapanPinjaman } from "../konfig";
import { bolehPinjam, type PinjamanStok, stokTersedia } from "./stok";

const arbPinjaman = fc.record({
  bilangan: fc.integer({ min: 1, max: 20 }),
  mulaPada: fc.integer({ min: 0, max: 1000 }),
  dipulangkanPada: fc.option(fc.integer({ min: 0, max: 1000 }), { nil: undefined }),
});

describe("stokTersedia", () => {
  it("subtracts loans that are out and ignores future and returned ones", () => {
    const p: PinjamanStok[] = [
      { bilangan: 2, mulaPada: 10 },
      { bilangan: 3, mulaPada: 11 },
      { bilangan: 4, mulaPada: 5, dipulangkanPada: 10 },
      { bilangan: 1, mulaPada: 5, dipulangkanPada: 11 },
      { bilangan: 1, mulaPada: 6, dipulangkanPada: null },
    ];
    // at 10: out = 2 (start edge) + 1 (returns at 11) + 1 (null) ; the loan returned at 10 is back
    expect(stokTersedia(10, p, 10)).toBe(6);
  });

  it("is 0 for an invalid kuantiti and never negative", () => {
    expect(stokTersedia(-1, [], 0)).toBe(0);
    expect(stokTersedia(1.5, [], 0)).toBe(0);
    expect(stokTersedia(Number.NaN, [], 0)).toBe(0);
    expect(stokTersedia(2, [{ bilangan: 9, mulaPada: 0 }], 0)).toBe(0);
  });

  it("property: within 0..kuantiti, and equals the reference count", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 50 }),
        fc.array(arbPinjaman, { maxLength: 10 }),
        fc.integer({ min: 0, max: 1000 }),
        (k, p, t) => {
          const r = stokTersedia(k, p, t);
          const keluar = p
            .filter((x) => x.mulaPada <= t && !(typeof x.dipulangkanPada === "number" && x.dipulangkanPada <= t))
            .reduce((a, x) => a + x.bilangan, 0);
          expect(r).toBe(Math.max(0, k - keluar));
          expect(r).toBeGreaterThanOrEqual(0);
          expect(r).toBeLessThanOrEqual(k);
        },
      ),
    );
  });
});

describe("bolehPinjam", () => {
  const had = tetapanPinjaman.unitMaks;

  it("accepts up to the limit and the free stock, refuses beyond", () => {
    expect(bolehPinjam(10, [], 1, 0, 3)).toBe(true);
    expect(bolehPinjam(10, [], 3, 0, 3)).toBe(true);
    expect(bolehPinjam(10, [], 4, 0, 3)).toBe(false);
    expect(bolehPinjam(4, [{ bilangan: 3, mulaPada: 0 }], 2, 0, 5)).toBe(false);
    expect(bolehPinjam(4, [{ bilangan: 3, mulaPada: 0 }], 1, 0, 5)).toBe(true);
  });

  it("refuses non-integers, zero and negatives", () => {
    for (const b of [0, -1, 1.5, Number.NaN]) expect(bolehPinjam(10, [], b, 0, 5)).toBe(false);
  });

  it("reads the limit from config", () => {
    expect(Number.isInteger(had) && had >= 1).toBe(true);
  });

  it("property: true iff integer, >= 1, <= had and <= free stock", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -2, max: 30 }),
        fc.array(arbPinjaman, { maxLength: 6 }),
        fc.integer({ min: -3, max: 30 }),
        fc.integer({ min: 0, max: 1000 }),
        fc.integer({ min: 0, max: 10 }),
        (k, p, b, t, h) => {
          const jangka = b >= 1 && b <= h && b <= stokTersedia(k, p, t);
          expect(bolehPinjam(k, p, b, t, h)).toBe(jangka);
        },
      ),
    );
  });
});

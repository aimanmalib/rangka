// Property P3. Validates R7 (half-open overlap rule, back-to-back allowed).
// For all pairs of intervals with mula < tamat: bertindih(a, b) === bertindih(b, a) and equals
// a.mula < b.tamat && b.mula < a.tamat; touching ends never overlap; an interval overlaps itself.

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bertindih, type Julat } from "./bertindih";

const arbJulat: fc.Arbitrary<Julat> = fc
  .tuple(fc.integer({ min: -1000, max: 1000 }), fc.integer({ min: 1, max: 60 }))
  .map(([mula, panjang]) => ({ mula, tamat: mula + panjang }));

const arbPanjang = fc.integer({ min: 1, max: 60 });

describe("P3 bertindih", () => {
  it("is symmetric and equals the half-open intersection test", () => {
    fc.assert(
      fc.property(arbJulat, arbJulat, (a, b) => {
        expect(bertindih(a, b)).toBe(bertindih(b, a));
        expect(bertindih(a, b)).toBe(a.mula < b.tamat && b.mula < a.tamat);
      }),
      { numRuns: 300 },
    );
  });

  it("treats intervals that share an end point as non-overlapping", () => {
    fc.assert(
      fc.property(arbJulat, arbPanjang, (a, panjang) => {
        const sesudah = { mula: a.tamat, tamat: a.tamat + panjang };
        const sebelum = { mula: a.mula - panjang, tamat: a.mula };
        expect(bertindih(a, sesudah)).toBe(false);
        expect(bertindih(sesudah, a)).toBe(false);
        expect(bertindih(a, sebelum)).toBe(false);
        expect(bertindih(sebelum, a)).toBe(false);
      }),
      { numRuns: 300 },
    );
  });

  it("overlaps itself, and any interval that starts or ends one unit inside it", () => {
    fc.assert(
      fc.property(arbJulat, (a) => {
        expect(bertindih(a, a)).toBe(true);
        expect(bertindih(a, { mula: a.tamat - 1, tamat: a.tamat + 5 })).toBe(true);
        expect(bertindih(a, { mula: a.mula - 5, tamat: a.mula + 1 })).toBe(true);
      }),
      { numRuns: 300 },
    );
  });
});

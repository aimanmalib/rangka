// Property P4. Validates R6 (a kod is random digits of the sesi's length, leading zeros kept, and differs from its neighbours)
// and R7 (shape check before the compare).
// `janaKod` returns exactly `panjang` digits and never a value in `elak`, also for sources that return small values (0).
// Adjacency: windows created in any order with the real neighbour rule `kodJiran` never leave two adjacent windows with
// the same kod. `formatKod`, `bentukKodSah` and `padanKod` round-trip. Lengths come from generated settings.

import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { arbAcak, arbKodTaip, arbSetelan } from "../ujian/penjana";
import { bentukKodSah, formatKod, janaKod, kodJiran, padanKod } from "./kod";

// The generators build and parse full settings per case; a loaded machine needs more than the default 5 s.
vi.setConfig({ testTimeout: 30_000 });

const hanyaDigit = (s: string, panjang: number) => new RegExp(`^[0-9]{${panjang}}$`).test(s);

describe("P4 janaKod", () => {
  it("returns exactly `panjang` digits, never a value in `elak`, even when elak holds codes the source would pick", () => {
    fc.assert(
      fc.property(
        arbSetelan,
        arbAcak,
        fc.integer({ min: 0, max: 6 }),
        fc.array(fc.nat(), { maxLength: 4 }),
        (s, benih, bil, lain) => {
          const maks = 10 ** s.panjangKod;
          // Pre-draw with the same seed: these are exactly the codes the source would offer first.
          const intip = benih.baru();
          const elak = new Set<string>();
          for (let i = 0; i < bil; i++) elak.add(formatKod(intip(maks), s.panjangKod));
          for (const v of lain) elak.add(formatKod(v % maks, s.panjangKod));
          // Leave at least one value free.
          while (elak.size >= maks) elak.delete([...elak][0] as string);
          const kod = janaKod(s.panjangKod, benih.baru(), elak);
          expect(kod).toHaveLength(s.panjangKod);
          expect(hanyaDigit(kod, s.panjangKod)).toBe(true);
          expect(elak.has(kod)).toBe(false);
        },
      ),
    );
  });

  it("keeps leading zeros when the source returns small values, and skips an excluded zero", () => {
    fc.assert(
      fc.property(arbSetelan, fc.nat({ max: 9 }), (s, kecil) => {
        const maks = 10 ** s.panjangKod;
        const nilai = Math.min(kecil, maks - 1);
        const kod = janaKod(s.panjangKod, () => nilai);
        expect(kod).toBe(String(nilai).padStart(s.panjangKod, "0"));
        expect(kod).toHaveLength(s.panjangKod);
        if (s.panjangKod > 1) expect(kod.startsWith("0")).toBe(true);
        // The first draw is excluded; the source then moves on to another value.
        let panggilan = 0;
        const kod2 = janaKod(s.panjangKod, () => (panggilan++ === 0 ? nilai : (nilai + 1) % maks), [kod]);
        expect(kod2).not.toBe(kod);
        expect(kod2).toHaveLength(s.panjangKod);
      }),
    );
  });

  it("refuses when elak covers every value", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 2 }), (panjang) => {
        const semua = Array.from({ length: 10 ** panjang }, (_, v) => formatKod(v, panjang));
        expect(() => janaKod(panjang, () => 0, semua)).toThrow(RangeError);
      }),
    );
  });
});

describe("P4 neighbour rule", () => {
  it("windows created in any order never leave two adjacent windows with the same kod", () => {
    fc.assert(
      fc.property(
        arbSetelan,
        arbAcak,
        fc.integer({ min: 2, max: 14 }).chain((k) =>
          fc.shuffledSubarray(
            Array.from({ length: k }, (_, i) => i),
            { minLength: k, maxLength: k },
          ),
        ),
        (s, benih, urutan) => {
          const acak = benih.baru();
          const peta = new Map<number, string>();
          for (const n of urutan) {
            const jiran = kodJiran(peta, n);
            const kod = janaKod(s.panjangKod, acak, jiran);
            expect(jiran).not.toContain(kod);
            peta.set(n, kod);
          }
          expect(peta.size).toBe(urutan.length);
          for (let n = 0; n + 1 < urutan.length; n++) {
            expect(peta.get(n)).not.toBe(peta.get(n + 1));
          }
        },
      ),
    );
  });

  it("kodJiran returns only the stored codes of n - 1 and n + 1", () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.nat({ max: 20 }), fc.stringMatching(/^[0-9]{3}$/)), { maxLength: 15 }),
        fc.nat({ max: 20 }),
        (pasangan, n) => {
          const peta = new Map(pasangan);
          const dijangka = [peta.get(n - 1), peta.get(n + 1)].filter((k): k is string => k !== undefined);
          expect(kodJiran(peta, n)).toEqual(dijangka);
        },
      ),
    );
  });
});

describe("P4 shape and compare", () => {
  it("a formatted value of the right length is a valid shape and matches only itself", () => {
    fc.assert(
      fc.property(
        arbSetelan.chain((s) =>
          fc.tuple(
            fc.constant(s.panjangKod),
            fc.integer({ min: 0, max: 10 ** s.panjangKod - 1 }),
            fc.integer({ min: 0, max: 10 ** s.panjangKod - 1 }),
          ),
        ),
        ([panjang, a, b]) => {
          const ka = formatKod(a, panjang);
          const kb = formatKod(b, panjang);
          expect(ka).toHaveLength(panjang);
          expect(bentukKodSah(ka, panjang)).toBe(true);
          expect(padanKod(ka, ka)).toBe(true);
          expect(padanKod(ka, kb)).toBe(a === b);
        },
      ),
    );
  });

  it("bentukKodSah accepts exactly `panjang` ASCII digits; wrong length or any other character is refused", () => {
    fc.assert(
      fc.property(
        arbSetelan.chain((s) =>
          fc.tuple(
            fc.constant(s.panjangKod),
            arbKodTaip(s.panjangKod),
            fc.integer({ min: 0, max: 10 ** s.panjangKod - 1 }),
          ),
        ),
        ([panjang, taip, simpan]) => {
          const betul = hanyaDigit(taip, panjang);
          expect(bentukKodSah(taip, panjang)).toBe(betul);
          if (taip.length !== panjang) expect(bentukKodSah(taip, panjang)).toBe(false);
          if (/[^0-9]/.test(taip)) expect(bentukKodSah(taip, panjang)).toBe(false);
          // A typed value matches the stored kod only when it is the same string.
          const disimpan = formatKod(simpan, panjang);
          expect(padanKod(taip, disimpan)).toBe(taip === disimpan);
          if (taip === disimpan) expect(betul).toBe(true);
        },
      ),
    );
  });
});

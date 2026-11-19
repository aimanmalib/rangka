// Property P10. Validates R5 (x / y, extras apart) and R13 (percentage, no extras in it).
// For an expected list (a subset of generated members, possibly empty) and kehadiran rows (members, with status hadir or
// lewat, plus extras that are not members): `peratus` is null iff y = 0, otherwise 100 x |expected ∩ present| / |expected|
// computed here from sets, within 0..100. Adding extras changes none of x, y, hadir, lewat, percentage and raises `tambahan`
// by the number of distinct extras. hadir + lewat + tidakHadir = y.

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { arbAhli } from "../ujian/penjana";
import { type BarisKiraan, kiraKehadiran } from "./kiraan";
import type { StatusKehadiran } from "./status";

const arbStatus = fc.constantFrom<StatusKehadiran>("hadir", "lewat");

const arbKes = arbAhli.chain((ahli) => {
  const ids = ahli.map((a) => a.id);
  return fc.record({
    jangkaan: fc.subarray(ids),
    hadir: fc
      .subarray(ids)
      .chain((orang) =>
        fc.tuple(...orang.map((id) => arbStatus.map((status): BarisKiraan => ({ penggunaId: id, status })))),
      ),
    tambahan: fc
      .uniqueArray(fc.nat({ max: 30 }), { maxLength: 6 })
      .chain((nombor) =>
        fc.tuple(...nombor.map((k) => arbStatus.map((status): BarisKiraan => ({ penggunaId: `luar-${k}`, status })))),
      ),
  });
});

describe("P10 kiraan", () => {
  it("x, y, percentage and the split equal an independent set computation", () => {
    fc.assert(
      fc.property(arbKes, ({ jangkaan, hadir, tambahan }) => {
        const baris = [...hadir, ...tambahan];
        const k = kiraKehadiran(jangkaan, baris);
        const jangkaanSet = new Set(jangkaan);
        const sedia = baris.filter((b) => jangkaanSet.has(b.penggunaId));
        const x = sedia.length;
        const y = jangkaanSet.size;
        expect(k.x).toBe(x);
        expect(k.y).toBe(y);
        expect(k.hadir).toBe(sedia.filter((b) => b.status === "hadir").length);
        expect(k.lewat).toBe(sedia.filter((b) => b.status === "lewat").length);
        expect(k.tambahan).toBe(
          new Set(baris.filter((b) => !jangkaanSet.has(b.penggunaId)).map((b) => b.penggunaId)).size,
        );
        expect(k.hadir + k.lewat + k.tidakHadir).toBe(y);
        expect(k.tidakHadir).toBe(y - x);
        if (y === 0) {
          expect(k.peratus).toBeNull();
        } else {
          expect(k.peratus).not.toBeNull();
          const peratus = k.peratus as number;
          expect(peratus).toBeCloseTo((100 * x) / y, 9);
          expect(peratus).toBeGreaterThanOrEqual(0);
          expect(peratus).toBeLessThanOrEqual(100);
        }
        expect(k.peratus === null).toBe(y === 0);
      }),
    );
  });

  it("adding extras never changes x, y, hadir, lewat or the percentage, and raises tambahan by the distinct extras", () => {
    fc.assert(
      fc.property(
        arbKes,
        fc.uniqueArray(fc.nat({ max: 30 }), { minLength: 1, maxLength: 5 }),
        arbStatus,
        ({ jangkaan, hadir }, nombor, status) => {
          const asas = kiraKehadiran(jangkaan, hadir);
          const tambahan = nombor.map((k): BarisKiraan => ({ penggunaId: `lebih-${k}`, status }));
          const dengan = kiraKehadiran(jangkaan, [...hadir, ...tambahan]);
          expect(dengan.x).toBe(asas.x);
          expect(dengan.y).toBe(asas.y);
          expect(dengan.hadir).toBe(asas.hadir);
          expect(dengan.lewat).toBe(asas.lewat);
          expect(dengan.tidakHadir).toBe(asas.tidakHadir);
          expect(dengan.peratus).toBe(asas.peratus);
          expect(dengan.tambahan).toBe(asas.tambahan + nombor.length);
          // The same extra twice is still one extra.
          const berulang = kiraKehadiran(jangkaan, [...hadir, ...tambahan, ...tambahan]);
          expect(berulang.tambahan).toBe(dengan.tambahan);
        },
      ),
    );
  });
});

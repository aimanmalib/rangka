// Property D3 for the pure time shift (demo R2): a millisecond shift keeps order and durations; a whole-day shift keeps
// the local clock time on every day where that time exists, and never throws where it does not. Validates demo R2.

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hariUbahJamUjian, zonUjian } from "../db/ujian";
import { tambahHari } from "../waktu/tarikh";
import { bacaanTempatan, ofsetZon, tempatanKeUtc } from "../waktu/zon";
import { anjakHariTempatan, anjakMs, hariPenuh } from "./anjak";
import { arbSekarang } from "./ujian/penjana";

const MASA_HAD = 30_000;
const MS_SEHARI = 86_400_000;
const MS_MINIT = 60_000;
const modMinit = (t: number) => ((t % MS_MINIT) + MS_MINIT) % MS_MINIT;

const arbZon = fc.constantFrom(...zonUjian);
const arbHari = fc.integer({ min: -400, max: 400 });

describe("D3: millisecond shift (Hadir)", { timeout: MASA_HAD }, () => {
  it("keeps the order and every duration of a set of instants", () => {
    fc.assert(
      fc.property(
        fc.array(arbSekarang, { minLength: 2, maxLength: 8 }),
        fc.integer({ min: -3 * 365 * MS_SEHARI, max: 3 * 365 * MS_SEHARI }),
        (instan, delta) => {
          const geser = instan.map((t) => anjakMs(t, delta));
          for (let i = 0; i < instan.length; i++) {
            for (let j = 0; j < instan.length; j++) {
              const a = instan[i] ?? 0;
              const b = instan[j] ?? 0;
              expect((geser[j] ?? 0) - (geser[i] ?? 0)).toBe(b - a);
            }
          }
        },
      ),
    );
  });
});

describe("D3: hariPenuh", { timeout: MASA_HAD }, () => {
  it("is the nearest whole number of days and rises by one for each added day", () => {
    fc.assert(
      fc.property(fc.integer({ min: -1000 * MS_SEHARI, max: 1000 * MS_SEHARI }), (delta) => {
        const hari = hariPenuh(delta);
        expect(Math.abs(hari * MS_SEHARI - delta)).toBeLessThanOrEqual(MS_SEHARI / 2);
        expect(hariPenuh(delta + MS_SEHARI)).toBe(hari + 1);
        expect(hariPenuh(delta + 1)).toBeGreaterThanOrEqual(hari);
      }),
    );
  });

  it("is exact on a whole number of days", () => {
    fc.assert(
      fc.property(fc.integer({ min: -2000, max: 2000 }), (k) => {
        // `k === 0` also covers a generated -0, which `toBe` (Object.is) would tell apart from 0.
        expect(hariPenuh(k * MS_SEHARI)).toBe(k === 0 ? 0 : k);
      }),
    );
  });

  it("never returns -0", () => {
    fc.assert(
      fc.property(fc.integer({ min: -MS_SEHARI, max: MS_SEHARI }), (delta) => {
        expect(Object.is(hariPenuh(delta), -0)).toBe(false);
      }),
    );
    expect(Object.is(hariPenuh(-0), -0)).toBe(false);
    expect(Object.is(hariPenuh(-1), -0)).toBe(false);
  });
});

describe("D3: whole-day shift in a zone (Tempah)", { timeout: MASA_HAD }, () => {
  it("keeps the local clock time and the sub-minute part on every day where that time exists", () => {
    let ada = 0;
    fc.assert(
      fc.property(arbZon, arbSekarang, arbHari, (zon, instan, hari) => {
        const asal = bacaanTempatan(zon, instan);
        const sasaran = tambahHari(asal.tarikh, hari);
        const hasil = anjakHariTempatan(instan, hari, zon);
        expect(modMinit(hasil)).toBe(modMinit(instan));
        const baca = bacaanTempatan(zon, hasil);
        if (tempatanKeUtc(sasaran, asal.minitHari, zon) !== null) {
          ada++;
          expect(baca).toEqual({ tarikh: sasaran, minitHari: asal.minitHari });
        } else {
          expect(baca.tarikh).toBe(sasaran);
          expect(baca.minitHari).toBeGreaterThan(asal.minitHari);
        }
      }),
      { numRuns: 1000 },
    );
    expect(ada).toBeGreaterThan(0);
  });

  it("shifting by zero days keeps the local reading", () => {
    fc.assert(
      fc.property(arbZon, arbSekarang, (zon, instan) => {
        expect(bacaanTempatan(zon, anjakHariTempatan(instan, 0, zon))).toEqual(bacaanTempatan(zon, instan));
      }),
    );
  });

  it("a time that does not exist on the target day lands after the gap, on the same date, and never throws", () => {
    let jurang = 0;
    for (const zon of zonUjian) {
      for (const hariUbah of hariUbahJamUjian) {
        for (let minit = 0; minit < 1440; minit += 5) {
          if (tempatanKeUtc(hariUbah, minit, zon) !== null) continue;
          jurang++;
          const semalam = tempatanKeUtc(tambahHari(hariUbah, -1), minit, zon);
          if (semalam === null) throw new Error("test data: the day before a gap day has no such time");
          const baca = bacaanTempatan(zon, anjakHariTempatan(semalam, 1, zon));
          expect(baca.tarikh).toBe(hariUbah);
          // The clock skips less than an hour in every zone of the list.
          expect(baca.minitHari).toBeGreaterThan(minit);
          expect(baca.minitHari).toBeLessThanOrEqual(minit + 60);
          // The result is a real local time.
          expect(tempatanKeUtc(hariUbah, baca.minitHari, zon)).not.toBeNull();
        }
      }
    }
    expect(jurang).toBeGreaterThan(0);
  });

  describe("repeated local time", () => {
    it("a repeated local time on the target day gives its earlier instant", () => {
      let berulang = 0;
      for (const zon of zonUjian) {
        for (const hariUbah of hariUbahJamUjian) {
          // Find the clock change of that day: the first hour step (within a day either side) where the offset moves.
          const mulaUtc = Date.parse(`${hariUbah}T00:00:00Z`) - MS_SEHARI;
          let ubah: number | null = null;
          for (let jam = 0; jam < 72 && ubah === null; jam++) {
            const t = mulaUtc + jam * 3_600_000;
            if (ofsetZon(zon, t) !== ofsetZon(zon, t + 3_600_000)) ubah = t + 3_600_000;
          }
          if (ubah === null) continue;
          const pusat = bacaanTempatan(zon, ubah);
          if (pusat.tarikh !== hariUbah) continue;
          for (
            let minit = Math.max(0, pusat.minitHari - 90);
            minit <= Math.min(1439, pusat.minitHari + 90);
            minit += 5
          ) {
            const awal = tempatanKeUtc(hariUbah, minit, zon);
            const semalam = tempatanKeUtc(tambahHari(hariUbah, -1), minit, zon);
            if (awal === null || semalam === null) continue;
            const ulang = [1_800_000, 3_600_000].some((d) => {
              const b = bacaanTempatan(zon, awal + d);
              return b.tarikh === hariUbah && b.minitHari === minit;
            });
            if (ulang) berulang++;
            expect(anjakHariTempatan(semalam, 1, zon)).toBe(awal);
          }
        }
      }
      expect(berulang).toBeGreaterThan(0);
    });
  });

  it("moves by exactly the number of days where the zone has no clock change (Asia/Kuala_Lumpur)", () => {
    fc.assert(
      fc.property(arbSekarang, arbHari, (instan, hari) => {
        expect(anjakHariTempatan(instan, hari, "Asia/Kuala_Lumpur")).toBe(instan + hari * MS_SEHARI);
      }),
    );
  });
});

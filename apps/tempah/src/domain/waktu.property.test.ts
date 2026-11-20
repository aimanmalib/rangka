// Property P7. Validates R4 (UTC storage, zone conversion, DST gaps and repeats).
// For all zones and local dates/times, tempatanKeUtc followed by the local reading gives the same date and time, or null when
// the time does not exist; the result is checked against a brute-force scan of instants (so the oracle shares no logic with
// the conversion). For every slot start, UTC → local → UTC returns the same instant. A stored instant does not depend on
// the zone it is displayed in.

import { bacaanTempatan, ofsetZon, tempatanKeUtc } from "@rangka/teras";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { arbMinitHari, arbTarikh, arbWaktuOperasi, arbZon } from "../ujian/penjana";
import { janaSlot } from "./slot";

const MINIT = 60_000;
const JAM = 3_600_000;

/** Oracle: every instant on a 15-minute grid within ±16 h of the digits read as UTC whose local reading equals the request. */
function cariDenganImbasan(tarikh: string, minitHari: number, zon: string): number[] {
  const tebakan = Date.parse(`${tarikh}T00:00:00Z`) + minitHari * MINIT;
  const hasil: number[] = [];
  for (let t = tebakan - 16 * JAM; t <= tebakan + 16 * JAM; t += 15 * MINIT) {
    const bacaan = bacaanTempatan(zon, t);
    if (bacaan.tarikh === tarikh && bacaan.minitHari === minitHari) hasil.push(t);
  }
  return hasil;
}

describe("P7 waktu", () => {
  it("tempatanKeUtc returns the earliest instant that reads as the request, or null when none does", () => {
    fc.assert(
      fc.property(arbZon, arbTarikh, arbMinitHari, (zon, tarikh, minit) => {
        const calon = cariDenganImbasan(tarikh, minit, zon);
        const hasil = tempatanKeUtc(tarikh, minit, zon);
        if (calon.length === 0) {
          expect(hasil).toBeNull();
        } else {
          expect(hasil).toBe(Math.min(...calon));
          expect(bacaanTempatan(zon, hasil as number)).toEqual({ tarikh, minitHari: minit });
        }
      }),
      { numRuns: 150 },
    );
  }, 30_000);

  it("any real instant converts to a local reading and back to the same instant, or to the earlier of a repeated pair", () => {
    fc.assert(
      fc.property(
        arbZon,
        fc.integer({ min: Date.UTC(2024, 0, 1) / MINIT, max: Date.UTC(2036, 0, 1) / MINIT }),
        (zon, minitEpok) => {
          const instan = minitEpok * MINIT;
          const bacaan = bacaanTempatan(zon, instan);
          const balik = tempatanKeUtc(bacaan.tarikh, bacaan.minitHari, zon);
          expect(balik).not.toBeNull();
          expect(balik as number).toBeLessThanOrEqual(instan);
          if (balik !== instan) {
            // Only a repeated local time may come back as a different instant, and then it has another offset.
            expect(ofsetZon(zon, balik as number)).not.toBe(ofsetZon(zon, instan));
            expect(bacaanTempatan(zon, balik as number)).toEqual(bacaan);
          }
        },
      ),
      { numRuns: 300 },
    );
  });

  it("every slot start survives UTC → local → UTC unchanged", () => {
    fc.assert(
      fc.property(
        arbZon,
        arbTarikh,
        arbWaktuOperasi,
        fc.constantFrom(15, 30, 60),
        (zon, tarikh, waktuOperasi, panjang) => {
          const slot = janaSlot({
            tarikh,
            zon,
            waktuOperasi,
            panjangSlotMinit: panjang,
            hariKeHadapan: 0,
            sekarang: new Date(Date.UTC(2020, 0, 1)),
          });
          for (const s of slot) {
            const bacaan = bacaanTempatan(zon, s.mula);
            expect(tempatanKeUtc(bacaan.tarikh, bacaan.minitHari, zon)).toBe(s.mula);
          }
        },
      ),
      { numRuns: 100 },
    );
  }, 30_000);

  it("a stored instant is the same whichever zone it is shown in", () => {
    fc.assert(
      fc.property(
        arbZon,
        arbZon,
        fc.integer({ min: Date.UTC(2024, 0, 1) / MINIT, max: Date.UTC(2036, 0, 1) / MINIT }),
        (zonA, zonB, minitEpok) => {
          const instan = minitEpok * MINIT;
          // Local digits minus that zone's offset give back the instant, in both zones.
          for (const zon of [zonA, zonB]) {
            const bacaan = bacaanTempatan(zon, instan);
            const digit = Date.parse(`${bacaan.tarikh}T00:00:00Z`) + bacaan.minitHari * MINIT;
            expect(digit - ofsetZon(zon, instan)).toBe(instan);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});

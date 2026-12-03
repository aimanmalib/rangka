// Property tests of the Tempah clone (demo task 6): D2 and D3 for any clock instant, including instants whose shifted days
// fall on a clock-change day of a zone that has one. Validates demo R2.
// The template zone is set per run. Zones: one without clock changes (the shift can be undone exactly) and Lord Howe
// (a 30-minute change; its local day for the seeded morning-to-afternoon Kuala Lumpur slots is late morning to evening,
// far from its change hour, so the property tests the shift and not the documented gap rule).
// Few runs: every run is a real transaction on the shared test database.

import { anjakHariTempatan, bacaanTempatan, tambahHari } from "@rangka/teras";
import type { Db } from "@rangka/teras/pelayan";
import { bacaTetapan } from "@rangka/teras/pelayan";
import { hariUbahJamUjian, zonUjian } from "@rangka/teras/ujian";
import { arbSekarang, klonUji, type TemplatDisemai } from "@rangka/teras/ujian/demo";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { dbUjianTempah } from "../db/ujian";
import { anjakanIkutHari, hariBuka } from "../domain/hariBuka";
import { tarikhGridDibuka } from "../domain/paparan";
import { bacaTetapanTempah } from "../servis/tetapan";
import { demoTempah } from "./index";
import { semaiTemplatTempah } from "./ujian/fixture";
import {
  adaBertindih,
  hariAnjakTempah,
  kiraanTempah,
  proyeksiSumber,
  proyeksiTempahan,
  ringkasanTempah,
  tetapZon,
} from "./ujian/ringkasan";

const MS_SEHARI = 86_400_000;
const SEMAI = Date.UTC(2030, 0, 7, 6, 0, 0);
const MASA_HAD = 30_000;
const MASA_SEMAI = 120_000;
const BIL_LARIAN = 12;
const ZON_TANPA_UBAH = zonUjian[0]; // Asia/Kuala_Lumpur
const ZON_LORD_HOWE = zonUjian[4];

let db: Db;
let templat: TemplatDisemai;

beforeAll(async () => {
  db = await dbUjianTempah();
  templat = await semaiTemplatTempah(db, SEMAI);
}, MASA_SEMAI);

/** An instant 0 to 14 days before a day with a clock change in 2030, at any time of that day. */
const arbDekatUbahJam: fc.Arbitrary<number> = fc
  .tuple(
    fc.constantFrom(...hariUbahJamUjian),
    fc.integer({ min: 0, max: 14 }),
    fc.integer({ min: 0, max: MS_SEHARI - 1 }),
  )
  .map(([hari, belum, ms]) => Date.parse(`${hari}T00:00:00Z`) - belum * MS_SEHARI + ms);

const arbMasa = fc.oneof(arbSekarang, arbDekatUbahJam);
const arbZon = fc.constantFrom(ZON_TANPA_UBAH, ZON_LORD_HOWE);
const arbBenih = fc.integer({ min: 0, max: 2 ** 31 - 1 });

describe("klon Tempah (property)", { timeout: MASA_HAD }, () => {
  it("D2 and D3: for any instant and zone the copy keeps count, order, durations, local clock time and no blocking overlap, and the template is unchanged", async () => {
    await fc.assert(
      fc.asyncProperty(arbMasa, arbZon, arbBenih, async (sekarang, zon, benih) => {
        await tetapZon(db, templat.organisasiId, zon);
        const ringkasanAsal = await ringkasanTempah(db, templat.organisasiId);
        const asal = await proyeksiTempahan(db, templat.organisasiId);
        const sumberAsal = await proyeksiSumber(db, templat.organisasiId);
        const hari = await hariAnjakTempah(db, templat.organisasiId, templat.disemaiPada, sekarang);
        const waktuOperasiAsal = (await bacaTetapan(db, templat.organisasiId)).waktuOperasi;
        // The plain whole-day shift holds unless it would put an open-day booking on a closed day (then the copy keeps
        // the order of open days instead; a booking must still sit on an open day).
        const { tetap } = anjakanIkutHari(
          asal.map((a) => bacaanTempatan(zon, a.mula).tarikh),
          hari,
          waktuOperasiAsal,
        );

        const hasil = await klonUji(db, templat, demoTempah, { sekarang, benih });

        // The template did not change, and the copy has the same shape.
        expect(await ringkasanTempah(db, templat.organisasiId)).toBe(ringkasanAsal);
        const salinan = await proyeksiTempahan(db, hasil.organisasiId);
        expect(await kiraanTempah(db, hasil.organisasiId)).toEqual(await kiraanTempah(db, templat.organisasiId));
        expect(salinan.length).toBe(asal.length);
        expect((await proyeksiSumber(db, hasil.organisasiId)).length).toBe(sumberAsal.length);

        for (const [i, a] of asal.entries()) {
          const b = salinan[i];
          // Same row (order kept) with the same text fields and the same people by name.
          expect({ ...b, mula: 0, tamat: 0, dicipta: 0, dikemas: 0 }).toEqual({
            ...a,
            mula: 0,
            tamat: 0,
            dicipta: 0,
            dikemas: 0,
          });
          // Duration kept where no clock change lies inside the booking; the local clock time and the day count are kept.
          const lokalA = bacaanTempatan(zon, a.mula);
          const lokalB = bacaanTempatan(zon, b?.mula ?? 0);
          expect(lokalB.minitHari).toBe(lokalA.minitHari);
          if (tetap) expect(lokalB.tarikh).toBe(tambahHari(lokalA.tarikh, hari));
          else expect(hariBuka(lokalB.tarikh, waktuOperasiAsal)).toBe(true);
          if (zon === ZON_TANPA_UBAH) {
            if (tetap) {
              expect((b?.mula ?? 0) - a.mula).toBe(hari * MS_SEHARI);
              expect(anjakHariTempatan(b?.tamat ?? 0, -hari, zon)).toBe(a.tamat);
            }
            expect((b?.tamat ?? 0) - (b?.mula ?? 0)).toBe(a.tamat - a.mula);
          }
        }
        expect(adaBertindih(salinan)).toBe(false);
      }),
      { numRuns: BIL_LARIAN },
    );
  });

  // Validates demo R2 (J17-2): day 0 of a copy is the date the day grid opens on at the copy's creation instant.
  it("J17-2: for any instant and zone the earliest copied tempahan is on the date tarikhAwal gives with no ?tarikh", async () => {
    await fc.assert(
      fc.asyncProperty(arbMasa, arbZon, arbBenih, async (sekarang, zon, benih) => {
        await tetapZon(db, templat.organisasiId, zon);
        const { waktuOperasi } = await bacaTetapan(db, templat.organisasiId);
        const tempah = await bacaTetapanTempah(db, templat.organisasiId);
        const sasaran = tarikhGridDibuka({
          sekarang: new Date(sekarang),
          zon,
          waktuOperasi,
          panjangSlotMinit: tempah.panjangSlotMinit,
          hariKeHadapan: tempah.hariKeHadapan,
        }).tarikh;
        fc.pre(hariBuka(sasaran, waktuOperasi)); // the window holds an open day

        const hasil = await klonUji(db, templat, demoTempah, { sekarang, benih });
        const tarikh = (await proyeksiTempahan(db, hasil.organisasiId))
          .map((t) => bacaanTempatan(zon, t.mula).tarikh)
          .sort();
        expect(tarikh[0]).toBe(sasaran);
      }),
      { numRuns: BIL_LARIAN },
    );
  });
});

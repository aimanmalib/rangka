// Property tests of the Hadir clone (demo task 7): D2 and D3 for any clock instant. A millisecond shift keeps every order and
// duration exactly, an open sesi is still open at the instant of the clone, and no code or counter is copied.
// Validates demo R2. Few runs: every run is a real transaction on the shared test database.

import type { Db } from "@rangka/teras/pelayan";
import { arbSekarang, klonUji, type TemplatDisemai } from "@rangka/teras/ujian/demo";
import { and, eq } from "drizzle-orm";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { sesiHadir } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import { keadaanBerkesan } from "../domain/keadaan";
import { tutupLuputSatu } from "../servis/sesiTutup";
import { demoHadir } from "./index";
import { semaiTemplatHadir } from "./ujian/fixture";
import { kiraanHadir, proyeksiJangkaan, proyeksiKehadiran, proyeksiSesi, ringkasanHadir } from "./ujian/ringkasan";

const SEMAI = Date.UTC(2030, 0, 7, 6, 0, 0);
const MS_SEHARI = 86_400_000;
const MASA_HAD = 30_000;
const MASA_SEMAI = 120_000;
const BIL_LARIAN = 15;

let db: Db;
let templat: TemplatDisemai;
let dbTutup: Db;
let templatTutup: TemplatDisemai;

beforeAll(async () => {
  db = await dbUjianHadir();
  templat = await semaiTemplatHadir(db, SEMAI);
  // The same template after the lazy close shut its open sesi at the planned end (what production did).
  dbTutup = await dbUjianHadir();
  templatTutup = await semaiTemplatHadir(dbTutup, SEMAI);
  const terbuka = await dbTutup
    .select()
    .from(sesiHadir)
    .where(and(eq(sesiHadir.organisasi_id, templatTutup.organisasiId), eq(sesiHadir.status, "dibuka")));
  for (const s of terbuka) await tutupLuputSatu(dbTutup, s);
}, MASA_SEMAI);

describe("klon Hadir J9 (property)", { timeout: MASA_HAD }, () => {
  it("J9-a: for any clone instant up to 30 days after the template, in both template states, the copy has a sesi open at that instant", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 30 * MS_SEHARI }),
        fc.constantFrom("seeded", "tutup"),
        fc.integer({ min: 0, max: 2 ** 31 - 1 }),
        async (tambah, keadaan, benih) => {
          const sekarang = SEMAI + tambah;
          const [pangkalan, asal] = keadaan === "seeded" ? [db, templat] : [dbTutup, templatTutup];
          const hasil = await klonUji(pangkalan, asal, demoHadir, { sekarang, benih });
          const salinan = await pangkalan
            .select()
            .from(sesiHadir)
            .where(eq(sesiHadir.organisasi_id, hasil.organisasiId));
          const terbuka = salinan.filter(
            (s) =>
              keadaanBerkesan({ status: s.status, mula: s.mula, panjangMinit: s.panjang_minit }, sekarang).jenis ===
              "dibuka",
          );
          expect(terbuka.length).toBeGreaterThanOrEqual(1);
          expect(terbuka.every((s) => s.status === "dibuka" && s.tamat === null)).toBe(true);
        },
      ),
      { numRuns: BIL_LARIAN },
    );
  });
});

describe("klon Hadir (property)", { timeout: MASA_HAD }, () => {
  it("D2 and D3: for any instant the copy equals the template shifted by the delta, keeps order and durations, holds no code, and the template is unchanged", async () => {
    await fc.assert(
      fc.asyncProperty(arbSekarang, fc.integer({ min: 0, max: 2 ** 31 - 1 }), async (sekarang, benih) => {
        const delta = sekarang - templat.disemaiPada;
        const ringkasanAsal = await ringkasanHadir(db, templat.organisasiId);
        const sesiAsal = await proyeksiSesi(db, templat.organisasiId);
        const kehadiranAsal = await proyeksiKehadiran(db, templat.organisasiId);
        const jangkaanAsal = await proyeksiJangkaan(db, templat.organisasiId);
        const kiraAsal = await kiraanHadir(db, templat.organisasiId);

        const hasil = await klonUji(db, templat, demoHadir, { sekarang, benih });

        expect(await ringkasanHadir(db, templat.organisasiId)).toBe(ringkasanAsal);
        const sesiSalinan = await proyeksiSesi(db, hasil.organisasiId);
        expect(sesiSalinan.length).toBe(sesiAsal.length);
        for (const [i, a] of sesiAsal.entries()) {
          const b = sesiSalinan[i];
          expect({ ...b, mula: 0, tamat: null }).toEqual({ ...a, mula: 0, tamat: null }); // same text, same people, same settings
          expect((b?.mula ?? 0) - a.mula).toBe(delta);
          if (a.tamat === null) expect(b?.tamat).toBeNull();
          else expect((b?.tamat ?? 0) - a.tamat).toBe(delta);
          // An open sesi is as old, and so as open, at the clone instant as the template was at its seed instant.
          const keadaanAsal = keadaanBerkesan(
            { status: a.status as "dibuka" | "ditutup", mula: a.mula, panjangMinit: a.panjangMinit },
            templat.disemaiPada,
          );
          const keadaanBaru = keadaanBerkesan(
            { status: b?.status as "dibuka" | "ditutup", mula: b?.mula ?? 0, panjangMinit: b?.panjangMinit ?? 0 },
            sekarang,
          );
          expect(keadaanBaru).toEqual(keadaanAsal);
        }

        const kehadiranSalinan = await proyeksiKehadiran(db, hasil.organisasiId);
        expect(kehadiranSalinan.length).toBe(kehadiranAsal.length);
        for (const [i, a] of kehadiranAsal.entries()) {
          expect({ ...kehadiranSalinan[i], pada: 0 }).toEqual({ ...a, pada: 0 });
          expect((kehadiranSalinan[i]?.pada ?? 0) - a.pada).toBe(delta);
        }
        expect(await proyeksiJangkaan(db, hasil.organisasiId)).toEqual(jangkaanAsal);

        const kira = await kiraanHadir(db, hasil.organisasiId);
        expect(kira).toEqual({ ...kiraAsal, kod: 0, cubaan: 0 });
      }),
      { numRuns: BIL_LARIAN },
    );
  });
});

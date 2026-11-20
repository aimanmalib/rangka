// Property tests of the teras part of the clone (demo task 5): D1 (clones share nothing, a demo user belongs to exactly
// one organisation), D2 for the teras tables (the copy equals the template after the id map, the template is unchanged,
// nothing secret is copied) and the all-or-nothing rule. Validates demo R1, R2.
// Few runs: every run is a real transaction on the shared test database, whose template is seeded once.

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/sambung";
import { ahli, demoOrganisasi, demoPengguna } from "../db/skema";
import { dbUjian } from "../db/ujian";
import { type BahagianDemoAplikasi, type KonteksKlon, klonTenan } from "./klon";
import {
  anggotaIkutNama,
  arbSekarang,
  bahagianKosong,
  ciptaRawakUjian,
  kiraanTeras,
  ringkasanTeras,
  semaiTemplatTeras,
  type TemplatDisemai,
  tetapanKlonUjian,
} from "./ujian";

const MS_JAM = 3_600_000;
const SEMAI = Date.UTC(2030, 0, 7, 6, 0, 0);
const MASA_HAD = 30_000;
const MASA_SEMAI = 120_000;
const BIL_LARIAN = 15;

let db: Db;
let templat: TemplatDisemai;

beforeAll(async () => {
  db = await dbUjian();
  templat = await semaiTemplatTeras(db, { aplikasi: "ujian", slug: "sk-cempaka-biru", sekarang: SEMAI });
}, MASA_SEMAI);

const arbUmur = fc.integer({ min: 1, max: 48 });
const arbBenih = fc.integer({ min: 0, max: 2 ** 31 - 1 });

describe("klonTenan (property, teras tables)", { timeout: MASA_HAD }, () => {
  it("D1 and D2: for any instant, lifetime and random source the copy equals the template and shares nothing with earlier clones", async () => {
    const orgLihat = new Set<string>();
    const slugLihat = new Set<string>();
    const penggunaLihat = new Set<string>();
    const ringkasanAsal = await ringkasanTeras(db, templat.organisasiId);
    const anggotaAsal = await anggotaIkutNama(db, templat.organisasiId);
    const sebelum = await kiraanTeras(db);

    await fc.assert(
      fc.asyncProperty(arbSekarang, arbUmur, arbBenih, async (sekarang, umurJam, benih) => {
        const konteks: KonteksKlon[] = [];
        const bahagian: BahagianDemoAplikasi = { ...bahagianKosong, klon: async (_tx, c) => void konteks.push(c) };
        const hasil = await klonTenan(db, {
          templat: { organisasiId: templat.organisasiId, disemaiPada: templat.disemaiPada },
          sekarang,
          rawak: ciptaRawakUjian(benih),
          baruId: randomUUID,
          tetapan: { ...tetapanKlonUjian, umurJam },
          bahagian,
        });

        // D2: same members by role and name, same settings, delta and lifetime as asked.
        expect(await anggotaIkutNama(db, hasil.organisasiId)).toEqual(anggotaAsal);
        expect(konteks[0]?.delta).toBe(sekarang - templat.disemaiPada);
        const [penanda] = await db
          .select()
          .from(demoOrganisasi)
          .where(eq(demoOrganisasi.organisasi_id, hasil.organisasiId));
        expect(penanda?.dicipta_pada).toBe(sekarang);
        expect((penanda?.tamat_pada ?? 0) - (penanda?.dicipta_pada ?? 0)).toBe(umurJam * MS_JAM);

        // D1: nothing shared with the template or with an earlier clone.
        const ids = [...hasil.pengguna.values()].flat();
        expect(orgLihat.has(hasil.organisasiId) || slugLihat.has(hasil.slug)).toBe(false);
        orgLihat.add(hasil.organisasiId);
        slugLihat.add(hasil.slug);
        for (const id of ids) {
          expect(penggunaLihat.has(id)).toBe(false);
          penggunaLihat.add(id);
          const keanggotaan = await db.select().from(ahli).where(eq(ahli.pengguna_id, id));
          expect(keanggotaan.map((k) => k.organisasi_id)).toEqual([hasil.organisasiId]);
          const [markah] = await db.select().from(demoPengguna).where(eq(demoPengguna.pengguna_id, id));
          expect(markah?.organisasi_id).toBe(hasil.organisasiId);
        }

        // The template is byte-identical and no secret or per-run row appeared.
        expect(await ringkasanTeras(db, templat.organisasiId)).toBe(ringkasanAsal);
        const sekarangKiraan = await kiraanTeras(db);
        for (const jadual of ["akaun", "sesi", "audit", "pengesahan", "demoTemplat"] as const) {
          expect(sekarangKiraan[jadual]).toBe(sebelum[jadual]);
        }
      }),
      { numRuns: BIL_LARIAN },
    );
  });

  it("all or nothing: when the app part throws at any instant, no teras row of the clone is left", async () => {
    await fc.assert(
      fc.asyncProperty(arbSekarang, arbBenih, async (sekarang, benih) => {
        const sebelum = await kiraanTeras(db);
        const bahagian: BahagianDemoAplikasi = {
          ...bahagianKosong,
          klon: async () => {
            throw new Error("app part failed");
          },
        };
        await expect(
          klonTenan(db, {
            templat: { organisasiId: templat.organisasiId, disemaiPada: templat.disemaiPada },
            sekarang,
            rawak: ciptaRawakUjian(benih),
            baruId: randomUUID,
            tetapan: tetapanKlonUjian,
            bahagian,
          }),
        ).rejects.toThrow("app part failed");
        expect(await kiraanTeras(db)).toEqual(sebelum);
      }),
      { numRuns: BIL_LARIAN },
    );
  });

  it("the same random source and instant give the same slug, and the second clone is refused whole", async () => {
    const tetap = (bait: number) => new Uint8Array(bait).fill(4242 % 256);
    const pilih = () => ({
      templat: { organisasiId: templat.organisasiId, disemaiPada: templat.disemaiPada },
      sekarang: SEMAI + MS_JAM,
      rawak: tetap,
      baruId: randomUUID,
      tetapan: tetapanKlonUjian,
      bahagian: bahagianKosong,
    });
    const pertama = await klonTenan(db, pilih());
    const sebelum = await kiraanTeras(db);
    // The fixed source returns the same bytes each time, so the slug repeats.
    await expect(klonTenan(db, pilih())).rejects.toThrow();
    expect(await kiraanTeras(db)).toEqual(sebelum);
    expect(pertama.slug.startsWith(tetapanKlonUjian.awalanSlug)).toBe(true);
  });
});

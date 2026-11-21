// D4 (expiry scope) and D10 (audit contents) for the sweep `bersihLuput`. Validates demo R4, R8.
// For random mixes of demo tenants of two apps with random expiry instants, a NORMAL organisation whose slug begins with
// the demo prefix, the templates and a random `sekarang`: the sweep removes exactly the demo tenants of its app with
// `tamat_pada <= sekarang`, with their users, sessions, accounts and memberships, and every other row of every teras
// table is identical afterwards. The expected "after" is computed from the "before" dump by an independent filter.
// Few runs: each run is a real transaction on one shared test database.

import fc from "fast-check";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/sambung";
import { demoHad, demoTemplat } from "../db/skema";
import { buatOrganisasi, buatPenggunaDanAhli, dbUjian } from "../db/ujian";
import { bersihLuput, bersihSemua } from "./bersih";
import { bahagianUji, buatTenanUji, semaiTemplatTeras, type TemplatDisemai, tambahLogin, tebukTeras } from "./ujian";

const MS_JAM = 3_600_000;
const SEMAI = Date.UTC(2030, 0, 7, 6, 0, 0);
const MASA_HAD = 30_000;
const MASA_SEMAI = 120_000;
const BIL_LARIAN = 15;

let db: Db;
let templat: TemplatDisemai;
let benih = 5000;
const bahagianA1 = bahagianUji("a1");
const bahagianA2 = bahagianUji("a2");

beforeAll(async () => {
  db = await dbUjian();
  templat = await semaiTemplatTeras(db, { aplikasi: "a1", slug: "sk-cempaka-biru", sekarang: SEMAI });
  await buatOrganisasi(db, "templat-a2", "templat-a2");
  await db.insert(demoTemplat).values({ aplikasi: "a2", organisasi_id: "templat-a2", disemai_pada: SEMAI });
  // A normal organisation whose slug looks like a demo slug, with a member who has a session and an account.
  await buatOrganisasi(db, "bukan-demo", "uji-abcdefghijklmnopqrst");
  await buatPenggunaDanAhli(db, "bukan-demo", "pengguna-bukan-demo", "pentadbir");
  await tambahLogin(db, "pengguna-bukan-demo");
}, MASA_SEMAI);

afterEach(async () => {
  await bersihSemua(db, { bahagian: [bahagianA1, bahagianA2], sekarang: 0 });
});

type Baris = Record<string, unknown>;
const arbAplikasi = fc.constantFrom("a1", "a2");
// Offsets around `sekarang` in ms: exact edges and far values.
const arbOfset = fc.constantFrom(-3 * MS_JAM, -1000, -1, 0, 1, 1000, 3 * MS_JAM);
const arbTenan = fc.record({ aplikasi: arbAplikasi, ofset: arbOfset });

describe("bersihLuput (property)", { timeout: MASA_HAD }, () => {
  it("D4 and D10: removes exactly the expired demo tenants of its app, with their users; all else is identical", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(arbTenan, { minLength: 0, maxLength: 5 }),
        fc.integer({ min: SEMAI, max: SEMAI + 400 * 24 * MS_JAM }),
        arbAplikasi,
        async (tenanRancang, sekarang, sapuApl) => {
          for (const t of tenanRancang) {
            await buatTenanUji(db, {
              templat,
              bahagian: t.aplikasi === "a1" ? bahagianA1 : bahagianA2,
              sekarang: SEMAI,
              tamat: sekarang + t.ofset,
              benih: benih++,
            });
          }
          await db.insert(demoHad).values({ kunci: `k${benih}`, tetingkap: 1, bil: 1 });
          const sebelum = await tebukTeras(db);

          const bahagian = sapuApl === "a1" ? bahagianA1 : bahagianA2;
          const hasil = await bersihLuput(db, { bahagian, sekarang });
          const selepas = await tebukTeras(db);

          // Independent expectation from the "before" dump.
          const penanda = (sebelum.demoOrganisasi ?? []) as Baris[];
          const buang = penanda.filter((p) => p.aplikasi === sapuApl && Number(p.tamat_pada) <= sekarang);
          const idOrg = new Set(buang.map((p) => String(p.organisasi_id)));
          const idPengguna = new Set(
            ((sebelum.demoPengguna ?? []) as Baris[])
              .filter((p) => idOrg.has(String(p.organisasi_id)))
              .map((p) => String(p.pengguna_id)),
          );
          const kekal = (jadual: string, ambil: (b: Baris) => string, set: Set<string>): Baris[] =>
            ((sebelum[jadual] ?? []) as Baris[]).filter((b) => !set.has(ambil(b)));

          expect(hasil.bil).toBe(buang.length);
          expect(selepas.organisasi).toEqual(kekal("organisasi", (b) => String(b.id), idOrg));
          expect(selepas.ahli).toEqual(kekal("ahli", (b) => String(b.organisasi_id), idOrg));
          expect(selepas.tetapan).toEqual(kekal("tetapan", (b) => String(b.organisasi_id), idOrg));
          expect(selepas.demoOrganisasi).toEqual(kekal("demoOrganisasi", (b) => String(b.organisasi_id), idOrg));
          expect(selepas.demoPengguna).toEqual(kekal("demoPengguna", (b) => String(b.organisasi_id), idOrg));
          expect(selepas.pengguna).toEqual(kekal("pengguna", (b) => String(b.id), idPengguna));
          expect(selepas.akaun).toEqual(kekal("akaun", (b) => String(b.userId), idPengguna));
          expect(selepas.sesi).toEqual(kekal("sesi", (b) => String(b.userId), idPengguna));
          expect(selepas.demoTemplat).toEqual(sebelum.demoTemplat);
          expect(selepas.demoHad).toEqual(sebelum.demoHad);
          expect(selepas.pengesahan).toEqual(sebelum.pengesahan);

          // The normal organisation with a demo-looking slug and its user survive.
          expect(selepas.organisasi?.some((o) => o.id === "bukan-demo")).toBe(true);
          expect(selepas.sesi?.some((s) => s.userId === "pengguna-bukan-demo")).toBe(true);

          // Audit: rows of surviving organisations are unchanged; exactly one new demo.tamat iff something was removed.
          const auditKekal = kekal("audit", (b) => String(b.organisasi_id), idOrg);
          const idLama = new Set(auditKekal.map((a) => a.id));
          const baru = ((selepas.audit ?? []) as Baris[]).filter((a) => !idLama.has(a.id));
          expect(((selepas.audit ?? []) as Baris[]).filter((a) => idLama.has(a.id))).toEqual(auditKekal);
          if (buang.length === 0) {
            expect(baru).toEqual([]);
          } else {
            expect(baru).toHaveLength(1);
            const [satu] = baru as Baris[];
            const [asal] = (selepas.demoTemplat as Baris[]).filter((t) => t.aplikasi === sapuApl);
            expect(satu?.organisasi_id).toBe(asal?.organisasi_id);
            expect(satu?.tindakan).toBe("demo.tamat");
            expect(satu?.aktor_id).toBeNull();
            expect(satu?.sasaran).toBe(`demo:${sapuApl}`);
            expect(satu?.butiran).toEqual({ aplikasi: sapuApl, bil: buang.length, sebab: "luput" });
            const teks = JSON.stringify(satu);
            for (const id of idOrg) expect(teks).not.toContain(id);
          }
          // Start the next run from a clean state (the reset sweep is not part of what is asserted).
          await bersihSemua(db, { bahagian: [bahagianA1, bahagianA2], sekarang });
        },
      ),
      { numRuns: BIL_LARIAN },
    );
  });

  it("D4: a second sweep at the same instant removes nothing and changes nothing", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(arbTenan, { maxLength: 4 }), arbOfset, async (tenanRancang, ofset) => {
        const sekarang = SEMAI + 10 * MS_JAM;
        for (const t of tenanRancang) {
          await buatTenanUji(db, {
            templat,
            bahagian: t.aplikasi === "a1" ? bahagianA1 : bahagianA2,
            sekarang: SEMAI,
            tamat: sekarang + t.ofset + ofset,
            benih: benih++,
          });
        }
        await bersihLuput(db, { bahagian: bahagianA1, sekarang });
        const sebelum = await tebukTeras(db);
        const kedua = await bersihLuput(db, { bahagian: bahagianA1, sekarang });
        expect(kedua.bil).toBe(0);
        expect(await tebukTeras(db)).toEqual(sebelum);
      }),
      { numRuns: BIL_LARIAN },
    );
  });
});

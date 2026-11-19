// Properties P5 and P7, concurrency group. Validates R6 (one kod per window) and R7 (one kehadiran per person).
// Every run uses a fresh temp folder with a file database and TWO `sambungDb` connections to it, so the writers really
// compete (one connection would serialise the calls trivially). `sekarang` is explicit; the random source is seeded.
// P5: N readers of a window with no stored kod (projector reads and the check-in path's code read, mixed, alternating
//     connections) all get the same kod, and the table holds one row for (sesi, window).
// P7: N simultaneous check-ins by one person with a valid kod leave one kehadiran, one audit entry and no failed attempt.
// A busy result is allowed (counted), but at least one caller must succeed. Few runs: each run races real writers.

import { adalahRalatSibuk } from "@rangka/teras";
import type { Db } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { kehadiran, kodTetingkap } from "../db/skema";
import { bilCubaan } from "../ujian/bantuDaftar";
import { auditTindakan, bacaBaris, T } from "../ujian/bantuSesi";
import { denganDuaSambungan } from "../ujian/dbFailUjian";
import { masukkanSesi, sediakanDuaOrganisasi } from "../ujian/fixture";
import { arbAcak, binaAcak } from "../ujian/penjana";
import { arbSetelanDb } from "../ujian/penjanaDb";
import { daftarMasuk } from "./daftarMasuk";
import { bacaDenyut } from "./denyut";
import { bacaKod, pastikanKod } from "./kod";

vi.setConfig({ testTimeout: 180_000 });

const SIBUK = "ralat.hadir.sibuk";
type Bacaan = { jenis: "kod"; kod: string } | { jenis: "sibuk" };

/** Window `n` and an offset inside it give `sekarang`; the sesi is planned long enough to stay open for 8 windows. */
const arbMasa = fc.record({ n: fc.integer({ min: 0, max: 5 }), ofset: fc.nat() });
const sekarangDari = (mula: number, saatPutaran: number, n: number, ofset: number) =>
  mula + n * saatPutaran * 1000 + (ofset % (saatPutaran * 1000));
const panjangMinitCukup = (saatPutaran: number) => Math.ceil((8 * saatPutaran * 1000) / 60_000) + 1;

/** A busy database surfaces as a returned or thrown busy value; anything else is a real failure. */
async function ataiSibuk(kerja: () => Promise<Bacaan>): Promise<Bacaan> {
  try {
    return await kerja();
  } catch (ralat) {
    if (adalahRalatSibuk(ralat)) return { jenis: "sibuk" };
    throw ralat;
  }
}

describe("P5 concurrent readers of a new window", () => {
  it("give every reader the same kod and leave one row for (sesi, window)", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 2, max: 8 }),
        arbAcak,
        arbSetelanDb,
        arbMasa,
        async (bil, acak, setelan, { n, ofset }) => {
          await denganDuaSambungan(async (db1, db2) => {
            const d = await sediakanDuaOrganisasi(db1);
            const sesi = await masukkanSesi(db1, {
              id: "s1",
              organisasiId: d.a.id,
              pembukaId: d.a.staf,
              mula: T,
              setelan,
              jangkaan: [d.a.pengguna[0]],
              panjangMinit: panjangMinitCukup(setelan.saatPutaran),
            });
            const sekarang = sekarangDari(T, setelan.saatPutaran, n, ofset);
            const baris = (db: Db) =>
              db
                .select()
                .from(kodTetingkap)
                .where(and(eq(kodTetingkap.sesi_id, sesi.id), eq(kodTetingkap.tetingkap, n)));
            expect(await baris(db1)).toHaveLength(0);

            const pembaca = Array.from({ length: bil }, (_, i): Promise<Bacaan> => {
              const db = i % 2 === 0 ? db1 : db2;
              const projektor = (i + (i >> 1)) % 2 === 0;
              const acakSendiri = binaAcak(acak.benih + i); // a different draw per reader exposes a lost race
              return ataiSibuk(async () => {
                if (projektor) {
                  const h = await bacaDenyut(db, {
                    organisasiId: d.a.id,
                    aktorId: d.a.staf, // the opener may show the kod
                    sesiId: sesi.id,
                    sekarang,
                    acak: acakSendiri,
                  });
                  if (!h.ok) {
                    if (h.ralat === SIBUK) return { jenis: "sibuk" };
                    throw new Error(`bacaDenyut refused: ${h.ralat}`);
                  }
                  if (h.denyut.keadaan !== "dibuka") throw new Error("the sesi should be open");
                  return { jenis: "kod", kod: h.denyut.kod };
                }
                const ada = await bacaKod(db, sesi, n);
                if (ada !== null) return { jenis: "kod", kod: ada };
                const kod = await db.transaction((tx) => pastikanKod(tx, sesi, n, acakSendiri, sekarang));
                return { jenis: "kod", kod };
              });
            });
            const hasil = await Promise.all(pembaca);

            const kod = hasil.flatMap((h) => (h.jenis === "kod" ? [h.kod] : []));
            const sibuk = hasil.length - kod.length;
            expect(sibuk).toBeLessThan(bil); // busy readers are counted; at least one got the kod
            expect(kod.length).toBeGreaterThanOrEqual(1);
            expect(new Set(kod).size).toBe(1);
            const disimpan = await baris(db1);
            expect(disimpan).toHaveLength(1);
            expect(disimpan[0]?.kod).toBe(kod[0]);
          });
        },
      ),
      { numRuns: 8 },
    );
  });
});

describe("P7 simultaneous check-ins by one person", () => {
  it("leave one kehadiran, one audit entry and no failed attempt", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 2, max: 8 }),
        arbSetelanDb,
        arbAcak,
        arbMasa,
        async (bil, setelan, acak, { n, ofset }) => {
          await denganDuaSambungan(async (db1, db2) => {
            const d = await sediakanDuaOrganisasi(db1);
            const orang = d.a.pengguna[0];
            const sesi = await masukkanSesi(db1, {
              id: "s1",
              organisasiId: d.a.id,
              pembukaId: d.a.staf,
              mula: T,
              setelan,
              jangkaan: [orang],
              panjangMinit: panjangMinitCukup(setelan.saatPutaran),
            });
            const sekarang = sekarangDari(T, setelan.saatPutaran, n, ofset);

            // The valid kod of the current window, obtained before the burst, as the opener (the pengguna may not show it).
            const awal = await bacaDenyut(db1, {
              organisasiId: d.a.id,
              aktorId: d.a.staf,
              sesiId: sesi.id,
              sekarang,
              acak: acak.baru(),
            });
            if (!awal.ok || awal.denyut.keadaan !== "dibuka") throw new Error("setup: no kod for the open sesi");
            const kod = awal.denyut.kod;

            const hasil = await Promise.all(
              Array.from({ length: bil }, (_, i) =>
                daftarMasuk(i % 2 === 0 ? db1 : db2, {
                  organisasiId: d.a.id,
                  aktorId: orang,
                  sesiId: sesi.id,
                  kod,
                  sekarang,
                  acak: binaAcak(acak.benih + i),
                }),
              ),
            );

            const baris = await db1.select().from(kehadiran).where(eq(kehadiran.sesi_id, sesi.id));
            expect(baris).toHaveLength(1);
            const simpan = baris[0];
            if (simpan === undefined) throw new Error("no kehadiran row");
            expect(simpan.pengguna_id).toBe(orang);

            let sibuk = 0;
            let pemenang = 0;
            for (const h of hasil) {
              if (!h.ok) {
                expect(h.ralat).toBe(SIBUK); // the only refusal a valid kod may meet
                sibuk += 1;
                continue;
              }
              expect(h.pada).toBe(simpan.pada);
              if (!h.sudahHadir) pemenang += 1;
            }
            expect(sibuk).toBeLessThanOrEqual(bil - 1);
            expect(pemenang).toBe(1);
            expect(await auditTindakan(db1, d.a.id, "kehadiran.daftar")).toHaveLength(1);
            expect(await bilCubaan(db1, sesi.id)).toBe(0);
            expect((await bacaBaris(db1, sesi.id)).status).toBe("dibuka");
          });
        },
      ),
      { numRuns: 8 },
    );
  });
});

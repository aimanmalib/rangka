// Property P13, service half, through the real services. Validates R3.
// For generated pairs of settings A and B: settings A are saved with `simpanTetapanHadir`, a sesi is opened with `bukaSesi`
// (it copies A's six values), a code is shown and people check in. Then B is saved. The sesi row (all six copied values),
// its stored codes and its kehadiran rows are byte-identical before and after the save, and later calls still follow A:
// the window index and the time left come from A's rotation, the code has A's length, a kod of window n - 1 is accepted iff
// A's grace is 1, the late status follows A's threshold, and the lockout follows A's limit and length.
// The schema half of P13 is `src/tetapan/skema.property.test.ts`.

import type { Db } from "@rangka/teras/pelayan";
import { asc, eq } from "drizzle-orm";
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { kehadiran, kodTetingkap, sesiHadir } from "../db/skema";
import { acakTerlarang, daftar } from "../ujian/bantuDaftar";
import { denganDb, orangBaru } from "../ujian/bantuProperti";
import { enamNilai, HAD_TAJUK } from "../ujian/bantuSesi";
import { sediakanDuaOrganisasi } from "../ujian/fixture";
import { arbAcak, arbMula } from "../ujian/penjana";
import { arbSetelanDb } from "../ujian/penjanaDb";
import { bacaDenyut } from "./denyut";
import { bukaSesi } from "./sesi";
import { simpanTetapanHadir } from "./tetapan";

vi.setConfig({ testTimeout: 120_000 });

async function gambarSesi(db: Db, id: string): Promise<string> {
  return JSON.stringify([
    await db.select().from(sesiHadir).where(eq(sesiHadir.id, id)),
    await db.select().from(kodTetingkap).where(eq(kodTetingkap.sesi_id, id)).orderBy(asc(kodTetingkap.tetingkap)),
    await db.select().from(kehadiran).where(eq(kehadiran.sesi_id, id)).orderBy(asc(kehadiran.id)),
  ]);
}

const arbKes = fc.record({
  a: arbSetelanDb,
  b: arbSetelanDb,
  mula: arbMula,
  benih: arbAcak,
  /** The window, counted from 1, in which the later calls happen. */
  j: fc.integer({ min: 1, max: 3 }),
});

describe("P13 a settings change does not touch an existing sesi", () => {
  it("keeps the sesi row, its codes and kehadiran, and later calls still use the copied values", async () => {
    await fc.assert(
      fc.asyncProperty(arbKes, async ({ a, b, mula, benih, j }) => {
        await denganDb(async (db) => {
          const { a: o } = await sediakanDuaOrganisasi(db);
          const acak = benih.baru();
          const simpan = async (data: typeof a) =>
            simpanTetapanHadir(db, { organisasiId: o.id, aktorId: o.pentadbir, data, sekarang: new Date(0) });
          expect((await simpan(a)).ok).toBe(true);

          const putaranA = a.saatPutaran * 1000;
          const panjangMinit = Math.ceil((4 * putaranA) / 60_000) + 2;
          const jenis = a.jenisSesi[0]?.kunci ?? "";
          const buka = await bukaSesi(db, {
            id: "s1",
            organisasiId: o.id,
            aktorId: o.staf,
            tajuk: "Kelas",
            jenis,
            panjangMinit,
            hadPanjangSesi: { min: 1, maks: panjangMinit },
            jangkaan: { pengguna: [o.pengguna[0], o.pengguna[1]] },
            sekarang: mula,
            panjangTajukMaks: HAD_TAJUK,
          });
          expect(buka.ok).toBe(true);
          if (!buka.ok) return;
          expect(enamNilai(buka.sesi)).toEqual(enamNilai(a));

          const denyut = (sekarang: number) =>
            bacaDenyut(db, { organisasiId: o.id, aktorId: o.staf, sesiId: "s1", sekarang, acak });
          // Window j - 1 is shown, and one person checks in with it.
          const awal = await denyut(mula + (j - 1) * putaranA);
          const kodDahulu = awal.ok && awal.denyut.keadaan === "dibuka" ? awal.denyut.kod : "";
          expect(kodDahulu).toHaveLength(a.panjangKod);
          const pertama = await daftar(db, o, {
            aktorId: o.pengguna[0],
            kod: kodDahulu,
            sekarang: mula + (j - 1) * putaranA,
            acak,
          });
          expect(pertama).toMatchObject({ ok: true, sudahHadir: false });

          // Settings B, keeping the type the sesi uses (removing it is refused by design and would test nothing here).
          const bTetap = {
            ...b,
            jenisSesi: [...a.jenisSesi.slice(0, 1), ...b.jenisSesi.filter((x) => x.kunci !== jenis)],
          };
          const sebelum = await gambarSesi(db, "s1");
          expect((await simpan(bTetap)).ok).toBe(true);
          expect(await gambarSesi(db, "s1")).toBe(sebelum);

          // Later calls follow A.
          const t = mula + j * putaranA;
          const kini = await denyut(t);
          expect(kini.ok && kini.denyut.keadaan === "dibuka").toBe(true);
          if (!kini.ok || kini.denyut.keadaan !== "dibuka") return;
          expect(kini.denyut.tetingkap).toBe(j);
          expect(kini.denyut.bakiMs).toBe(putaranA);
          expect(kini.denyut.kod).toHaveLength(a.panjangKod);

          const grace = await daftar(db, o, {
            aktorId: o.pengguna[1],
            kod: kodDahulu,
            sekarang: t,
            acak: acakTerlarang,
          });
          if (a.grace === 1) {
            const lewat = t - mula > a.lewatMinit * 60_000;
            expect(grace).toMatchObject({ ok: true, sudahHadir: false, status: lewat ? "lewat" : "hadir" });
          } else expect(grace).toEqual({ ok: false, ralat: "ralat.hadir.kodSalah" });

          // Lockout after exactly A's limit, for A's length.
          const r = await orangBaru(db, o.id, "orang-r");
          for (let i = 0; i < a.hadSalah; i++) {
            expect(await daftar(db, o, { aktorId: r, kod: "x", sekarang: t, acak: acakTerlarang })).toEqual({
              ok: false,
              ralat: "ralat.hadir.kodSalah",
            });
          }
          expect(await daftar(db, o, { aktorId: r, kod: kini.denyut.kod, sekarang: t, acak: acakTerlarang })).toEqual({
            ok: false,
            ralat: "ralat.hadir.terkunci",
            param: { saat: a.saatKunci },
          });
        });
      }),
      { numRuns: 20 },
    );
  });
});

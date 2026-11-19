// Properties P1, P2 and P8 through `daftarMasuk` on a real test database. Validates R2, R6, R7.
// P1: a kod of a window older than n - grace, or of a window after n, is never accepted. P2: while the sesi is open the stored
// kod of the current window is accepted, and the stored kod of window n - 1 only when the sesi's grace is 1.
// The window codes are written with known values (`simpanKodUjian`) for the windows n-3 to n+2 BEFORE any attempt, and each
// is typed by a fresh person, so the verdict of one attempt cannot affect another. The random source is forbidden: every
// code exists already.
// The last property covers what the domain test cannot reach: NO stored row for window n - 1 (the first call of the sesi
// happens in window n), so a grace kod cannot match anything, although the same value is accepted in a sesi where window
// n - 1 was shown. P8: a sesi closed by hand, closed by length, or not yet started refuses every check-in with
// `sesiDitutup` or `belumMula`, creates no kehadiran and no counter, and a closed sesi keeps no stored code.
// P6 is in `daftarMasukUrutan.property.test.ts`, P9 in `daftarMasukKunci.property.test.ts`.

import type { Db } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { cubaanKod, kodTetingkap } from "../db/skema";
import { formatKod } from "../domain/kod";
import { acakTerlarang, barisKehadiran, daftar, kodTersimpan } from "../ujian/bantuDaftar";
import { acakPengira, acakUrutan, denganDb, kodUjian, orangBaru, simpanKodUjian } from "../ujian/bantuProperti";
import { masukkanSesi, sediakanDuaOrganisasi } from "../ujian/fixture";
import { arbKodTaip, arbMula, arbSelang } from "../ujian/penjana";
import { arbSetelanDb } from "../ujian/penjanaDb";
import type { HasilDaftarMasuk } from "./daftarMasuk";
import { bacaDenyut } from "./denyut";
import { tutupSesi } from "./sesi";

vi.setConfig({ testTimeout: 120_000 });

const KODSALAH = { ok: false, ralat: "ralat.hadir.kodSalah" } as const;

const arbKes = arbSetelanDb.chain((setelan) =>
  fc.record({
    setelan: fc.constant(setelan),
    mula: arbMula,
    // Before `mula` is the business of P8; here the sesi is open.
    selang: arbSelang(setelan.saatPutaran).map((s) => Math.max(0, s)),
  }),
);

type Kes = typeof arbKes extends fc.Arbitrary<infer T> ? T : never;

/** Type the stored kod of every window n-3 to n+2 at `mula + selang`, one fresh person per window. */
async function cubaSemuaTetingkap(db: Db, { setelan, mula, selang }: Kes) {
  const d = await sediakanDuaOrganisasi(db);
  const n = Math.floor(selang / (setelan.saatPutaran * 1000));
  const sekarang = mula + selang;
  const sesi = await masukkanSesi(db, {
    id: "s1",
    organisasiId: d.a.id,
    pembukaId: d.a.staf,
    mula,
    setelan,
    jangkaan: [d.a.pengguna[0]],
    // Long enough to be open at `sekarang`, whatever the generated length setting is.
    panjangMinit: Math.ceil((selang + 1) / 60_000) + 1,
  });
  const hasil = new Map<number, HasilDaftarMasuk>();
  const tetingkap: number[] = [];
  for (let w = Math.max(0, n - 3); w <= n + 2; w++) tetingkap.push(w);
  // Every code first, so no attempt makes the service create window n (the random source is forbidden).
  for (const w of tetingkap) await simpanKodUjian(db, sesi, w);
  for (const w of tetingkap) {
    const aktorId = await orangBaru(db, d.a.id, `calon-${w}`);
    hasil.set(
      w,
      await daftar(db, d.a, { aktorId, kod: kodUjian(setelan.panjangKod, w), sekarang, acak: acakTerlarang }),
    );
  }
  return { d, n, hasil };
}

describe("P1 an old or future window is never accepted", () => {
  it("refuses the kod of every window older than n - grace or after n, and creates no kehadiran for it", async () => {
    await fc.assert(
      fc.asyncProperty(arbKes, async (kes) => {
        await denganDb(async (db) => {
          const { n, hasil } = await cubaSemuaTetingkap(db, kes);
          let diterima = 0;
          for (const [w, h] of hasil) {
            if (w < n - kes.setelan.grace || w > n) expect(h, `window ${w} of ${n}`).toEqual(KODSALAH);
            else if (h.ok) diterima += 1;
          }
          expect(hasil.has(n + 1) && hasil.has(n + 2)).toBe(true);
          expect((await barisKehadiran(db, "s1")).length).toBe(diterima);
        });
      }),
      { numRuns: 20 },
    );
  });
});

describe("P2 the current window is accepted, the previous one only with grace", () => {
  it("accepts the stored kod of n, and of n - 1 exactly when grace is 1", async () => {
    await fc.assert(
      fc.asyncProperty(arbKes, async (kes) => {
        await denganDb(async (db) => {
          const { n, hasil } = await cubaSemuaTetingkap(db, kes);
          const semasa = hasil.get(n);
          expect(semasa?.ok && !semasa.sudahHadir).toBe(true);
          if (n >= 1) {
            const dahulu = hasil.get(n - 1);
            if (kes.setelan.grace === 1) expect(dahulu?.ok && !dahulu.sudahHadir).toBe(true);
            else expect(dahulu).toEqual(KODSALAH);
          }
        });
      }),
      { numRuns: 20 },
    );
  });
});

describe("P2 with no stored row for window n - 1", () => {
  const arbTanpaBaris = fc.record({
    setelan: arbSetelanDb,
    mula: arbMula,
    n: fc.integer({ min: 1, max: 8 }),
    // Where inside window n the check-in happens: its first ms, the middle, its last ms.
    dalam: fc.constantFrom("awal", "tengah", "akhir"),
  });

  it("refuses the previous window's value when the window was never shown, and creates no row for n - 1", async () => {
    await fc.assert(
      fc.asyncProperty(arbTanpaBaris, async ({ setelan, mula, n, dalam }) => {
        await denganDb(async (db) => {
          const d = await sediakanDuaOrganisasi(db);
          const tetingkapMs = setelan.saatPutaran * 1000;
          const sekarang =
            mula +
            n * tetingkapMs +
            (dalam === "awal" ? 0 : dalam === "tengah" ? Math.floor(tetingkapMs / 2) : tetingkapMs - 1);
          const buka = (id: string) =>
            masukkanSesi(db, {
              id,
              organisasiId: d.a.id,
              pembukaId: d.a.staf,
              mula,
              setelan,
              jangkaan: [d.a.pengguna[0]],
              panjangMinit: (n + 2) * Math.ceil(tetingkapMs / 60_000),
            });
          const sB = await buka("sB");
          await buka("sA");
          const K = 4321;
          const V = 1234;
          const kodK = formatKod(K, setelan.panjangKod);

          // Sesi A: window n - 1 was shown (K), then window n draws V.
          const acakA = acakPengira(acakUrutan([K, V]));
          const tampil = await bacaDenyut(db, {
            organisasiId: d.a.id,
            aktorId: d.a.staf,
            sesiId: "sA",
            sekarang: mula + (n - 1) * tetingkapMs,
            acak: acakA.acak,
          });
          expect(tampil.ok && tampil.denyut.keadaan === "dibuka" ? tampil.denyut.kod : null).toBe(kodK);
          const dalamA = await daftar(db, d.a, {
            sesiId: "sA",
            aktorId: d.a.pengguna[0],
            kod: kodK,
            sekarang,
            acak: acakA.acak,
          });
          if (setelan.grace === 1) expect(dalamA).toMatchObject({ ok: true, sudahHadir: false });
          else expect(dalamA).toEqual(KODSALAH);

          // Sesi B: the first call ever is in window n, which draws V. K matches nothing.
          const dalamB = await daftar(db, d.a, {
            sesiId: "sB",
            aktorId: d.a.pengguna[0],
            kod: kodK,
            sekarang,
            acak: acakUrutan([V]),
          });
          expect(dalamB).toEqual(KODSALAH);
          expect(await barisKehadiran(db, "sB")).toHaveLength(0);
          // Only window n was created in B; the past window stays absent.
          const tersimpan = await db
            .select({ tetingkap: kodTetingkap.tetingkap })
            .from(kodTetingkap)
            .where(and(eq(kodTetingkap.sesi_id, sB.id), eq(kodTetingkap.organisasi_id, d.a.id)));
          expect(tersimpan.map((t) => t.tetingkap)).toEqual([n]);
        });
      }),
      { numRuns: 15 },
    );
  });
});

// --- P8 -------------------------------------------------------------------------------------------------------------

type CaraTutup = "manual" | "panjang" | "belumMula";

const arbP8 = arbSetelanDb.chain((setelan) =>
  fc.record({
    setelan: fc.constant(setelan),
    mula: arbMula,
    cara: fc.constantFrom<CaraTutup>("manual", "panjang", "belumMula"),
    /** Windows shown on the projector before the close (manual and length cases). */
    ditunjuk: fc.integer({ min: 1, max: 3 }),
    /** Each attempt: a delay in ms after the close (or before `mula`), who, and whether the last shown kod is typed. */
    cubaan: fc.array(
      fc.record({
        ms: fc.integer({ min: 0, max: 3 * setelan.saatPutaran * 1000 }),
        orang: fc.nat({ max: 2 }),
        kod: fc.option(arbKodTaip(setelan.panjangKod), { nil: undefined }),
      }),
      { minLength: 1, maxLength: 6 },
    ),
  }),
);

describe("P8 a closed or not started sesi accepts nothing", () => {
  it("refuses every check-in with sesiDitutup or belumMula, creates no kehadiran, and keeps no stored codes once closed", async () => {
    await fc.assert(
      fc.asyncProperty(arbP8, async ({ setelan, mula, cara, ditunjuk, cubaan }) => {
        await denganDb(async (db) => {
          const d = await sediakanDuaOrganisasi(db);
          const tetingkapMs = setelan.saatPutaran * 1000;
          const panjangMinit = Math.ceil((ditunjuk * tetingkapMs) / 60_000) + 1;
          await masukkanSesi(db, {
            id: "s1",
            organisasiId: d.a.id,
            pembukaId: d.a.staf,
            mula,
            setelan,
            jangkaan: [d.a.pengguna[0], d.a.pengguna[1]],
            panjangMinit,
          });
          const orang = [d.a.pengguna[0], d.a.pengguna[1], d.a.staf];
          let terakhir = kodUjian(setelan.panjangKod, 0);
          let tutupPada = mula - 1;

          if (cara !== "belumMula") {
            const acak = acakUrutan(
              Array.from({ length: ditunjuk }, (_, w) => Number(kodUjian(setelan.panjangKod, w))),
            );
            for (let w = 0; w < ditunjuk; w++) {
              const h = await bacaDenyut(db, {
                organisasiId: d.a.id,
                aktorId: d.a.staf,
                sesiId: "s1",
                sekarang: mula + w * tetingkapMs,
                acak,
              });
              if (h.ok && h.denyut.keadaan === "dibuka") terakhir = h.denyut.kod;
            }
            if (cara === "manual") {
              tutupPada = mula + ditunjuk * tetingkapMs - 1;
              const t = await tutupSesi(db, {
                organisasiId: d.a.id,
                aktorId: d.a.staf,
                sesiId: "s1",
                sekarang: tutupPada,
              });
              expect(t.ok).toBe(true);
            } else {
              tutupPada = mula + panjangMinit * 60_000;
            }
          }

          const jangka = cara === "belumMula" ? "ralat.hadir.belumMula" : "ralat.hadir.sesiDitutup";
          for (const c of cubaan) {
            const sekarang = cara === "belumMula" ? mula - 1 - c.ms : tutupPada + c.ms;
            const aktorId = orang[c.orang] ?? d.a.staf;
            const h = await daftar(db, d.a, { aktorId, kod: c.kod ?? terakhir, sekarang, acak: acakTerlarang });
            expect(h).toEqual({ ok: false, ralat: jangka });
          }
          expect(await barisKehadiran(db, "s1")).toHaveLength(0);
          expect(await kodTersimpan(db, "s1")).toEqual([]);
          expect(await db.select().from(cubaanKod)).toEqual([]);
        });
      }),
      { numRuns: 20 },
    );
  });
});

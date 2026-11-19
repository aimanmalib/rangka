// Property P16 (design.md): manual marks and their undo, through the real services. Validates R10, R7.
// For generated settings (`hariTandaManual` comes from them, never from the default), sesi starts and closing instants, and
// sequences of marks, undos and self check-ins at times around every edge of the window:
//   - a mark is accepted iff the person is a member and the time is inside the window (open and started, or closed and not
//     later than `tamat + hariTandaManual` days); the refusals come in the order not-started / too-late / not-a-member;
//   - there is at most one row per (sesi, person), and the first row never changes (a second mark is `sudahHadir`);
//   - an undo deletes only a manual row; a self check-in row is never deleted.
// The oracle below is written separately from `domain/manual.ts` (it does not import it): it keeps its own `tamat`, closes
// lazily the way a request does, and compares with plain arithmetic.

import { eq } from "drizzle-orm";
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { kehadiran, sesiHadir } from "../db/skema";
import type { TetapanHadir } from "../tetapan/skema";
import { barisKehadiran } from "../ujian/bantuDaftar";
import { denganDb } from "../ujian/bantuProperti";
import {
  buatOrganisasi,
  buatPengguna,
  buatPenggunaDanAhli,
  masukkanSesi,
  tulisTetapanHadirMentah,
} from "../ujian/fixture";
import { arbAhli, arbMula } from "../ujian/penjana";
import { arbSetelanDb } from "../ujian/penjanaDb";
import { batalManual, tandaManual } from "./kehadiran";
import { bacaTetapanHadir } from "./tetapan";

vi.setConfig({ testTimeout: 120_000 });

const HARI = 86_400_000;
const MINIT = 60_000;
const ORG = "org-p16";
const SESI = "s16";
const LUAR = "orang-luar";

type Op =
  | { jenis: "tanda"; orang: number; t: number }
  | { jenis: "batal"; orang: number; t: number }
  | { jenis: "self"; orang: number; t: number };

interface Kes {
  setelan: TetapanHadir;
  mula: number;
  orang: { id: string; peranan: string }[];
  /** Closing instant at the start, or null for an open sesi. */
  tamat0: number | null;
  ops: Op[];
}

const arbKes: fc.Arbitrary<Kes> = fc.tuple(arbSetelanDb, arbMula, arbAhli).chain(([setelan, mula, orang]) => {
  const panjangMs = setelan.panjangSesiMinit * MINIT;
  const rancangan = mula + panjangMs;
  const hari = setelan.hariTandaManual * HARI;
  return fc
    .option(fc.oneof(fc.constant(0), fc.constant(panjangMs), fc.integer({ min: 0, max: panjangMs })), { nil: null })
    .chain((ofset) => {
      const tamat0 = ofset === null ? null : mula + ofset;
      // Where a request may come: around the start, the planned end, and the end of the window after every closing instant.
      const tepi = [mula, rancangan, ...(tamat0 === null ? [] : [tamat0])].flatMap((c) => [c - 1, c, c + 1]);
      const tutup = [rancangan, ...(tamat0 === null ? [] : [tamat0])].flatMap((c) => [
        c + hari - 1,
        c + hari,
        c + hari + 1,
      ]);
      const arbT = fc.oneof(
        { weight: 5, arbitrary: fc.constantFrom(...tepi, ...tutup) },
        { weight: 2, arbitrary: fc.integer({ min: mula - 5000, max: rancangan + hari + 5000 }) },
      );
      const arbOrang = fc.nat({ max: orang.length }); // `orang.length` = a user outside the organisation
      const arbOp: fc.Arbitrary<Op> = fc.oneof(
        { weight: 5, arbitrary: fc.record({ jenis: fc.constant("tanda" as const), orang: arbOrang, t: arbT }) },
        { weight: 3, arbitrary: fc.record({ jenis: fc.constant("batal" as const), orang: arbOrang, t: arbT }) },
        { weight: 1, arbitrary: fc.record({ jenis: fc.constant("self" as const), orang: arbOrang, t: arbT }) },
      );
      return fc
        .array(arbOp, { minLength: 1, maxLength: 14 })
        .map((ops): Kes => ({ setelan, mula, orang, tamat0, ops }));
    });
});

interface BarisModel {
  manual: boolean;
  pada: number;
  status: "hadir" | "lewat";
  dijangka: boolean;
  ditandaOleh: string | null;
}

describe("P16 manual marks follow the window, the uniqueness rule and the undo rule", () => {
  it("matches an independent oracle on every step, and leaves at most one row per person", async () => {
    await fc.assert(
      fc.asyncProperty(arbKes, async (kes) => {
        await denganDb(async (db) => {
          const { setelan, mula, orang, tamat0 } = kes;
          await buatOrganisasi(db, ORG);
          for (const o of orang) await buatPenggunaDanAhli(db, ORG, o.id, o.peranan as "staf");
          await buatPengguna(db, LUAR);
          const pembuka = orang[0]?.id ?? "";
          const jangkaan = orang.filter((_, i) => i % 2 === 0).map((o) => o.id);

          await tulisTetapanHadirMentah(db, ORG, setelan as unknown as Record<string, unknown>);
          expect((await bacaTetapanHadir(db, ORG)).hariTandaManual, "settings read back").toBe(setelan.hariTandaManual);
          await masukkanSesi(db, {
            id: SESI,
            organisasiId: ORG,
            pembukaId: pembuka,
            mula,
            setelan,
            jangkaan,
            ...(tamat0 === null ? {} : { tamat: tamat0 }),
          });

          // The oracle.
          const rancangan = mula + setelan.panjangSesiMinit * MINIT;
          let tamat: number | null = tamat0;
          const baris = new Map<string, BarisModel>();
          const tempoh = (t: number): "dalam" | "belumMula" | "sudahLepas" => {
            if (tamat === null && t >= rancangan) tamat = rancangan; // a request closes an expired sesi
            if (tamat === null) return t < mula ? "belumMula" : "dalam";
            return t - tamat > setelan.hariTandaManual * HARI ? "sudahLepas" : "dalam";
          };
          const idOrang = (i: number) => orang[i]?.id ?? LUAR;

          for (const [langkah, op] of kes.ops.entries()) {
            const id = idOrang(op.orang);
            const nota = `step ${langkah} ${JSON.stringify(op)}`;
            if (op.jenis === "self") {
              // A self check-in is written directly (the check-in service has its own tests); only members can have one.
              if (orang.some((o) => o.id === id) && !baris.has(id)) {
                const dijangka = jangkaan.includes(id);
                await db.insert(kehadiran).values({
                  id: `diri-${id}`,
                  organisasi_id: ORG,
                  sesi_id: SESI,
                  pengguna_id: id,
                  status: "hadir",
                  pada: op.t,
                  dijangka,
                  manual: false,
                  ditanda_oleh: null,
                });
                baris.set(id, { manual: false, pada: op.t, status: "hadir", dijangka, ditandaOleh: null });
              }
              continue;
            }

            const p = { organisasiId: ORG, aktorId: pembuka, sesiId: SESI, penggunaId: id, sekarang: op.t };
            const w = tempoh(op.t);
            const salah = w === "belumMula" ? "ralat.hadir.belumMula" : "ralat.hadir.manual.sudahLepas";
            if (op.jenis === "tanda") {
              const hasil = await tandaManual(db, p);
              if (w !== "dalam") expect(hasil, nota).toEqual({ ok: false, ralat: salah });
              else if (!orang.some((o) => o.id === id)) {
                expect(hasil, nota).toEqual({ ok: false, ralat: "ralat.hadir.manual.bukanAhli" });
              } else if (baris.has(id)) {
                expect(hasil, nota).toEqual({ ok: true, sudahHadir: true, pada: baris.get(id)?.pada });
              } else {
                const status = op.t - mula > setelan.lewatMinit * MINIT ? "lewat" : "hadir";
                const dijangka = jangkaan.includes(id);
                expect(hasil, nota).toEqual({ ok: true, sudahHadir: false, pada: op.t, status, dijangka });
                baris.set(id, { manual: true, pada: op.t, status, dijangka, ditandaOleh: pembuka });
              }
            } else {
              const hasil = await batalManual(db, p);
              if (w !== "dalam") expect(hasil, nota).toEqual({ ok: false, ralat: salah });
              else if (baris.get(id)?.manual === true) {
                expect(hasil, nota).toEqual({ ok: true });
                baris.delete(id);
              } else expect(hasil, nota).toEqual({ ok: false, ralat: "ralat.hadir.manual.tidakWujud" });
            }

            // After every step: one row per person at most, and the table equals the oracle.
            const rows = await barisKehadiran(db, SESI);
            expect(new Set(rows.map((r) => r.pengguna_id)).size, `${nota}: duplicate row`).toBe(rows.length);
            const sebenar = rows
              .map((r) => ({
                id: r.pengguna_id,
                manual: r.manual,
                pada: r.pada,
                status: r.status,
                dijangka: r.dijangka,
                oleh: r.ditanda_oleh,
              }))
              .sort((a, b) => a.id.localeCompare(b.id));
            const jangka = [...baris]
              .map(([k, v]) => ({
                id: k,
                manual: v.manual,
                pada: v.pada,
                status: v.status,
                dijangka: v.dijangka,
                oleh: v.ditandaOleh,
              }))
              .sort((a, b) => a.id.localeCompare(b.id));
            expect(sebenar, nota).toEqual(jangka);
          }

          // The stored state agrees with the oracle's lazy closes.
          const [akhir] = await db.select().from(sesiHadir).where(eq(sesiHadir.id, SESI));
          expect(akhir?.status).toBe(tamat === null ? "dibuka" : "ditutup");
          if (tamat !== null) expect(akhir?.tamat).toBe(tamat);
        });
      }),
      { numRuns: 15 },
    );
  });
});

// Property P9 through `daftarMasuk` on a real test database. Validates R8.
// For generated limits L (the sesi's `had_salah`) and sequences of wrong codes by one person p:
// - the first L wrong attempts are each answered `kodSalah`; the L-th starts the lockout;
// - every attempt inside the lockout returns `terkunci { saat }` with the seconds left, WITHOUT comparing: a correct kod is
//   refused too, and in windows that have no code yet the random source is forbidden, so a compare would throw;
// - exactly one `hadir.kunci` audit entry is written;
// - another person q (with fewer than L wrong attempts of their own) and p in another sesi are not affected;
// - once the lockout has ended, p checks in with the current kod.
// Codes are written with known values (`simpanKodUjian`), so no attempt depends on a draw.

import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { acakTerlarang, bacaCubaan, barisKehadiran, daftar } from "../ujian/bantuDaftar";
import { denganDb, kodUjian, simpanKodUjian } from "../ujian/bantuProperti";
import { auditTindakan } from "../ujian/bantuSesi";
import { masukkanSesi, sediakanDuaOrganisasi } from "../ujian/fixture";
import { arbKodTaip, arbMula } from "../ujian/penjana";
import { arbSetelanDb } from "../ujian/penjanaDb";

vi.setConfig({ testTimeout: 120_000 });

const arbP9 = arbSetelanDb.chain((setelan) => {
  const kunciMs = setelan.saatKunci * 1000;
  const betul = kodUjian(setelan.panjangKod, 0);
  return fc.record({
    setelan: fc.constant(setelan),
    mula: arbMula,
    // Wrong values typed by p: never the code of window 0 (the only accepted window at the start).
    salah: fc.array(
      arbKodTaip(setelan.panjangKod).filter((k) => k !== betul),
      { minLength: setelan.hadSalah, maxLength: setelan.hadSalah },
    ),
    // Wrong attempts of q, strictly fewer than the limit.
    salahQ: fc.integer({ min: 0, max: setelan.hadSalah - 1 }),
    // Attempts inside the lockout: offset after its start, and whether the current window already has a code.
    dalamKunci: fc.array(
      fc.record({
        ms: fc.integer({ min: 0, max: kunciMs - 1 }),
        adaKod: fc.boolean(),
        taip: arbKodTaip(setelan.panjangKod),
      }),
      { minLength: 1, maxLength: 5 },
    ),
    // After the lockout: 0 is the exact end.
    selepas: fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 2 * setelan.saatPutaran * 1000 })),
  });
});

describe("P9 wrong-code limit and lockout", () => {
  it("locks after L wrong attempts without comparing, audits once, spares others, and lets p in after it ends", async () => {
    await fc.assert(
      fc.asyncProperty(arbP9, async ({ setelan, mula, salah, salahQ, dalamKunci, selepas }) => {
        await denganDb(async (db) => {
          const d = await sediakanDuaOrganisasi(db);
          const [p, q] = d.a.pengguna;
          const L = setelan.hadSalah;
          const kunciMs = setelan.saatKunci * 1000;
          const tetingkapMs = setelan.saatPutaran * 1000;
          const mulaKunci = mula + L - 1;
          const tamatKunci = mulaKunci + kunciMs;
          // Long enough to be open until well after the lockout.
          const panjangMinit = Math.ceil((L + kunciMs + selepas + 2 * tetingkapMs) / 60_000) + 1;
          const buka = (id: string) =>
            masukkanSesi(db, {
              id,
              organisasiId: d.a.id,
              pembukaId: d.a.staf,
              mula,
              setelan,
              jangkaan: [p, q],
              panjangMinit,
            });
          const s1 = await buka("s1");
          const s2 = await buka("s2");
          const n = (t: number) => Math.floor((t - mula) / tetingkapMs);
          await simpanKodUjian(db, s1, 0);

          // L wrong attempts, one ms apart (all in window 0, which has no previous window).
          for (const [i, kod] of salah.entries()) {
            const h = await daftar(db, d.a, { aktorId: p, kod, sekarang: mula + i, acak: acakTerlarang });
            expect(h, `wrong attempt ${i + 1} of ${L}`).toEqual({ ok: false, ralat: "ralat.hadir.kodSalah" });
          }
          expect(await bacaCubaan(db, "s1", p)).toMatchObject({ bil: L, kunci_hingga: tamatKunci });

          // q's own wrong attempts, fewer than the limit.
          for (let i = 0; i < salahQ; i++) {
            const h = await daftar(db, d.a, { aktorId: q, kod: "x", sekarang: mula + i, acak: acakTerlarang });
            expect(h).toEqual({ ok: false, ralat: "ralat.hadir.kodSalah" });
          }

          // Inside the lockout: refused without a compare, even with the correct kod.
          const susun = [...dalamKunci].sort((a, b) => a.ms - b.ms);
          for (const c of susun) {
            const sekarang = mulaKunci + c.ms;
            const kod = c.adaKod ? await simpanKodUjian(db, s1, n(sekarang)) : c.taip;
            const h = await daftar(db, d.a, { aktorId: p, kod, sekarang, acak: acakTerlarang });
            expect(h).toEqual({
              ok: false,
              ralat: "ralat.hadir.terkunci",
              param: { saat: Math.ceil((tamatKunci - sekarang) / 1000) },
            });
          }
          expect(await barisKehadiran(db, "s1")).toHaveLength(0);

          // q in the same sesi and p in another sesi, during the lockout, with the correct kod.
          const semasaKunci = mulaKunci + (susun[0]?.ms ?? 0);
          const kodS1 = await simpanKodUjian(db, s1, n(semasaKunci));
          const hQ = await daftar(db, d.a, { aktorId: q, kod: kodS1, sekarang: semasaKunci, acak: acakTerlarang });
          expect(hQ).toMatchObject({ ok: true, sudahHadir: false });
          const kodS2 = await simpanKodUjian(db, s2, n(semasaKunci), 1);
          const hS2 = await daftar(db, d.a, {
            sesiId: "s2",
            aktorId: p,
            kod: kodS2,
            sekarang: semasaKunci,
            acak: acakTerlarang,
          });
          expect(hS2).toMatchObject({ ok: true, sudahHadir: false });

          // After the lockout ends, p may try again.
          const lepas = tamatKunci + selepas;
          const kodLepas = await simpanKodUjian(db, s1, n(lepas));
          const hLepas = await daftar(db, d.a, { aktorId: p, kod: kodLepas, sekarang: lepas, acak: acakTerlarang });
          expect(hLepas).toMatchObject({ ok: true, sudahHadir: false, pada: lepas });

          const kunci = await auditTindakan(db, d.a.id, "hadir.kunci");
          expect(kunci).toHaveLength(1);
          expect(kunci[0]).toMatchObject({ aktor_id: p, sasaran: "sesi:s1" });
        });
      }),
      { numRuns: 20 },
    );
  });
});

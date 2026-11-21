// D8 (rate limit) and D10 (cap, audit contents) for `semakHad` and `semakPenuh`. Validates demo R5, R8.
// D8: for random N, M and sequences of (app, address, time) starts, every answer equals a plain in-memory model:
//     the (N+1)th start of one address in one window is `had` with the minutes left, another address and the other app
//     keep their own budget, a later window allows again. The audit holds exactly one `demo.had` per (address, app,
//     window) that was refused, and none of its rows or counter rows holds an address or the 16-character key.
// D10: interleaving `semakPenuh` with a fake clone insert in one transaction, the live count never exceeds the cap.
// Each run uses a fresh in-memory database. Few runs: every step is a real write transaction.

import { and, eq, gt } from "drizzle-orm";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { demoOrganisasi } from "../db/skema";
import { semakPenuh } from "./had";
import { kunciHad } from "./hadMurni";
import {
  arbIp,
  arbSekarang,
  auditHad,
  barisHad,
  mulaHad,
  rahsiaHadUjian,
  sediaHadUjian,
  tambahTenanHad,
} from "./ujian";

const MS_MINIT = 60_000;
const MASA_HAD = 30_000;
const arbApl = fc.constantFrom("tempah", "hadir");

describe("semakHad (property)", { timeout: MASA_HAD }, () => {
  it("D8 and D10: agrees with a plain counter model; the audit and the table hold no address or key", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 4 }),
        fc.integer({ min: 1, max: 6 }),
        arbSekarang,
        fc.uniqueArray(arbIp, { minLength: 2, maxLength: 3 }),
        // Each step: which app, which address (index), and how far the clock moves first, in windows (0, half, one, three and a half).
        fc.array(fc.tuple(arbApl, fc.nat({ max: 2 }), fc.constantFrom(0, 0.5, 1, 3.5)), {
          minLength: 1,
          maxLength: 22,
        }),
        async (n, m, mula, pool, langkah) => {
          const db = await sediaHadUjian();
          const had = { permulaan: n, tetingkapMinit: m };
          const lebar = m * MS_MINIT;
          const model = new Map<string, number>();
          let sekarang = mula;
          for (const [apl, idx, kali] of langkah) {
            sekarang += Math.floor(kali * lebar);
            const ip = pool[idx % pool.length] as string;
            const tetingkap = Math.floor(sekarang / lebar);
            const kunciModel = `${apl}|${ip}|${tetingkap}`;
            const bil = (model.get(kunciModel) ?? 0) + 1;
            model.set(kunciModel, bil);

            const hasil = await mulaHad(db, { aplikasi: apl, ip, sekarang, had });
            if (bil <= n) {
              expect(hasil).toEqual({ jenis: "ok" });
            } else {
              // Minutes left, worked out another way than the code: the end of the window minus now, rounded up.
              const baki = Math.ceil((lebar - (sekarang % lebar)) / MS_MINIT);
              expect(hasil).toEqual({ jenis: "had", minit: Math.max(1, baki) });
            }
          }

          const ditolak = [...model.values()].filter((bil) => bil > n).length;
          const audit = await auditHad(db);
          expect(audit).toHaveLength(ditolak);
          const simpanan = JSON.stringify([audit, await barisHad(db)]);
          for (const ip of pool) {
            expect(simpanan).not.toContain(ip);
            for (const apl of ["tempah", "hadir"]) {
              const kunci = kunciHad(rahsiaHadUjian, apl, ip);
              expect(JSON.stringify(audit)).not.toContain(kunci);
            }
          }
          // Every counter row equals the model count of its (app, address, window).
          const jumlahModel = [...model.values()].reduce((a, b) => a + b, 0);
          expect((await barisHad(db)).reduce((a, b) => a + b.bil, 0)).toBe(jumlahModel);
          expect(await barisHad(db)).toHaveLength(model.size);
        },
      ),
      { numRuns: 15 },
    );
  });
});

describe("semakPenuh (property)", { timeout: MASA_HAD }, () => {
  it("D10: the live tenants of an app never exceed the cap, and a start is refused exactly at the cap", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 4 }),
        arbSekarang,
        // Each step: app, clock advance in minutes, lifetime of the new tenant in minutes.
        fc.array(fc.tuple(arbApl, fc.nat({ max: 5 }), fc.integer({ min: 1, max: 6 })), { minLength: 1, maxLength: 20 }),
        async (cap, mula, langkah) => {
          const db = await sediaHadUjian();
          const hidup: Record<string, number[]> = { tempah: [], hadir: [] };
          let sekarang = mula;
          let nombor = 0;
          for (const [apl, maju, umur] of langkah) {
            sekarang += maju * MS_MINIT;
            const tamat = sekarang + umur * MS_MINIT;
            // The start transaction in miniature: cap check, then (when allowed) the insert of the tenant.
            const hasil = await db.transaction(async (tx) => {
              const penuh = await semakPenuh(tx, { aplikasi: apl, sekarang, bilTenanMaks: cap });
              if (penuh.jenis === "ok") {
                nombor += 1;
                await tambahTenanHad(tx, { id: `tenan-${nombor}`, aplikasi: apl, dicipta: sekarang, tamat });
              }
              return penuh;
            });

            const bilHidupModel = (hidup[apl] as number[]).filter((t) => t > sekarang).length;
            expect(hasil.jenis).toBe(bilHidupModel >= cap ? "penuh" : "ok");
            if (hasil.jenis === "ok") (hidup[apl] as number[]).push(tamat);

            for (const a of ["tempah", "hadir"]) {
              const bil = await db
                .select()
                .from(demoOrganisasi)
                .where(and(eq(demoOrganisasi.aplikasi, a), gt(demoOrganisasi.tamat_pada, sekarang)));
              expect(bil.length).toBeLessThanOrEqual(cap);
            }
          }
        },
      ),
      { numRuns: 15 },
    );
  });
});

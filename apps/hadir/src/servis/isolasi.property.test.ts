// Property P11 through the real services. Validates R1, R3.
// Two organisations A and B (`sediakanDuaOrganisasi`). B holds a sesi with codes, kehadiran, a wrong-attempt counter and a
// settings row, all written through the services. Then generated operations are made as A: check-ins, closes, projector
// reads, settings saves, list and read calls, each on A's own sesi AND with the id of B's sesi. Afterwards every row of B in
// `sesi_hadir`, `jangkaan`, `kehadiran`, `kod_tetingkap`, `cubaan_kod`, `tetapan_hadir` and `audit` is byte-identical
// (selected ordered by primary key), every call with B's id answers `tidakDijumpai`, and nothing A reads holds a row of B.

import type { Db } from "@rangka/teras/pelayan";
import { skema } from "@rangka/teras/pelayan";
import { asc, eq } from "drizzle-orm";
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { cubaanKod, jangkaan, kehadiran, kodTetingkap, sesiHadir, tetapanHadir } from "../db/skema";
import { daftar } from "../ujian/bantuDaftar";
import { denganDb } from "../ujian/bantuProperti";
import { HAD_TAJUK } from "../ujian/bantuSesi";
import { type OrganisasiContoh, sediakanDuaOrganisasi } from "../ujian/fixture";
import { arbAcak, arbKodTaip, arbMula } from "../ujian/penjana";
import { arbSetelanDb } from "../ujian/penjanaDb";
import { bacaDenyut } from "./denyut";
import { bukaSesi, tutupSesi } from "./sesi";
import { bacaSesi, senaraiSesi } from "./sesiBaca";
import { simpanTetapanHadir } from "./tetapan";

vi.setConfig({ testTimeout: 120_000 });

const TIDAK = { ok: false, ralat: "ralat.hadir.tidakDijumpai" };

/** Every Hadir row and audit row of one organisation, ordered by primary key, as one string. */
async function gambarOrg(db: Db, id: string): Promise<string> {
  return JSON.stringify({
    sesi: await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, id)).orderBy(asc(sesiHadir.id)),
    jangkaan: await db
      .select()
      .from(jangkaan)
      .where(eq(jangkaan.organisasi_id, id))
      .orderBy(asc(jangkaan.sesi_id), asc(jangkaan.pengguna_id)),
    kehadiran: await db.select().from(kehadiran).where(eq(kehadiran.organisasi_id, id)).orderBy(asc(kehadiran.id)),
    kod: await db
      .select()
      .from(kodTetingkap)
      .where(eq(kodTetingkap.organisasi_id, id))
      .orderBy(asc(kodTetingkap.sesi_id), asc(kodTetingkap.tetingkap)),
    cubaan: await db
      .select()
      .from(cubaanKod)
      .where(eq(cubaanKod.organisasi_id, id))
      .orderBy(asc(cubaanKod.sesi_id), asc(cubaanKod.pengguna_id)),
    tetapan: await db.select().from(tetapanHadir).where(eq(tetapanHadir.organisasi_id, id)),
    audit: await db.select().from(skema.audit).where(eq(skema.audit.organisasi_id, id)).orderBy(asc(skema.audit.id)),
  });
}

const buka = (db: Db, o: OrganisasiContoh, id: string, sekarang: number, jenis: string) =>
  bukaSesi(db, {
    id,
    organisasiId: o.id,
    aktorId: o.staf,
    tajuk: `Sesi ${id}`,
    jenis,
    jangkaan: { pengguna: [o.pengguna[0]] },
    sekarang,
    panjangTajukMaks: HAD_TAJUK,
  });

type Op =
  | { j: "daftar"; orang: 0 | 1; kod: "semasa" | string }
  | { j: "tutup" }
  | { j: "denyut" }
  | { j: "tetapan" }
  | { j: "baca" }
  | { j: "masa"; ms: number };

const arbKes = arbSetelanDb.chain((setelan) =>
  fc.record({
    setelan: fc.constant(setelan),
    setelanBaru: arbSetelanDb,
    mula: arbMula,
    benih: arbAcak,
    ops: fc.array(
      fc.oneof(
        fc.record({
          j: fc.constant("daftar" as const),
          orang: fc.constantFrom(0 as const, 1 as const),
          kod: fc.oneof(fc.constant("semasa"), arbKodTaip(setelan.panjangKod)),
        }),
        fc.constant({ j: "tutup" as const }),
        fc.constant({ j: "denyut" as const }),
        fc.constant({ j: "tetapan" as const }),
        fc.constant({ j: "baca" as const }),
        fc.record({ j: fc.constant("masa" as const), ms: fc.integer({ min: 1, max: setelan.saatPutaran * 2000 }) }),
      ) as fc.Arbitrary<Op>,
      { minLength: 1, maxLength: 12 },
    ),
  }),
);

describe("P11 organisation isolation", () => {
  it("leaves every row of B byte-identical and treats B's sesi id as not found for A", async () => {
    await fc.assert(
      fc.asyncProperty(arbKes, async ({ setelan, setelanBaru, mula, benih, ops }) => {
        await denganDb(async (db) => {
          const { a, b } = await sediakanDuaOrganisasi(db);
          const acak = benih.baru();
          for (const o of [a, b]) {
            const s = await simpanTetapanHadir(db, {
              organisasiId: o.id,
              aktorId: o.pentadbir,
              data: setelan,
              sekarang: new Date(0),
            });
            expect(s.ok).toBe(true);
          }
          const jenis = setelan.jenisSesi[0]?.kunci ?? "";
          // B: a sesi with a shown code, one kehadiran and one wrong attempt.
          expect((await buka(db, b, "sesi-b", mula, jenis)).ok).toBe(true);
          const denyutB = await bacaDenyut(db, {
            organisasiId: b.id,
            aktorId: b.staf,
            sesiId: "sesi-b",
            sekarang: mula,
            acak,
          });
          const kodB = denyutB.ok && denyutB.denyut.keadaan === "dibuka" ? denyutB.denyut.kod : "";
          expect(
            (await daftar(db, b, { sesiId: "sesi-b", aktorId: b.pengguna[0], kod: kodB, sekarang: mula, acak })).ok,
          ).toBe(true);
          await daftar(db, b, { sesiId: "sesi-b", aktorId: b.pengguna[1], kod: "x", sekarang: mula, acak });
          // A: its own sesi, opened at the same instant.
          expect((await buka(db, a, "sesi-a", mula, jenis)).ok).toBe(true);
          const sebelum = await gambarOrg(db, b.id);

          let sekarang = mula;
          const sebagaiA = { organisasiId: a.id, aktorId: a.staf };
          for (const op of ops) {
            if (op.j === "masa") {
              sekarang += op.ms;
              continue;
            }
            for (const sesiId of ["sesi-a", "sesi-b"]) {
              const asing = sesiId === "sesi-b";
              let h: unknown;
              if (op.j === "daftar") {
                const aktorId = a.pengguna[op.orang];
                let kod = op.kod;
                if (kod === "semasa") {
                  const dA = await bacaDenyut(db, { ...sebagaiA, sesiId: "sesi-a", sekarang, acak });
                  kod = dA.ok && dA.denyut.keadaan === "dibuka" ? dA.denyut.kod : "";
                }
                // Typing B's own current kod into B's sesi as A must not help either.
                if (asing && op.kod === "semasa") kod = kodB;
                h = await daftar(db, a, { sesiId, aktorId, kod, sekarang, acak });
              } else if (op.j === "tutup") h = await tutupSesi(db, { ...sebagaiA, sesiId, sekarang });
              else if (op.j === "denyut") h = await bacaDenyut(db, { ...sebagaiA, sesiId, sekarang, acak });
              else if (op.j === "baca") h = await bacaSesi(db, { ...sebagaiA, sesiId, sekarang });
              else if (!asing) {
                h = await simpanTetapanHadir(db, {
                  organisasiId: a.id,
                  aktorId: a.pentadbir,
                  data: setelanBaru,
                  sekarang: new Date(0),
                });
              }
              if (asing && op.j !== "tetapan") expect(h, `${op.j} on B's sesi`).toEqual(TIDAK);
            }
            const senarai = await senaraiSesi(db, { ...sebagaiA, sekarang });
            expect(senarai.map((s) => s.id)).toEqual(["sesi-a"]);
          }
          expect(await gambarOrg(db, b.id)).toBe(sebelum);
        });
      }),
      { numRuns: 20 },
    );
  });
});

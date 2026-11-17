// Property P8. Validates R1, R3.
// For all pairs of organisations A and B and all calls made as A: no row of B changes (every table that can hold a row of
// B is compared as JSON before and after), a sumber or tempahan id of B behaves as `tidakDijumpai` for A, the lists of A
// never contain a row of B, and a member of B has no access in A. Calls are generated with `arbOperasi`: the same operation
// is run once against A's own ids and once with the ids replaced by ids of B.

import { type Db, RalatAkses, skema } from "@rangka/teras/pelayan";
import { eq } from "drizzle-orm";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { type StatusTempahan, sumber, tempahan, tetapanTempah } from "../db/skema";
import { dbUjianTempah } from "../db/ujian";
import { tempatanKeUtc } from "../domain/waktu";
import { tetapanTempahContoh } from "../ujian/fixture";
import { arbOperasi } from "../ujian/penjana";
import { arbDasar, type Persediaan, sediakanOrg, waktuSemuaHari } from "../ujian/servis";
import { kemaskiniSumber, senaraiSumber } from "./sumber";
import { buatTempahan, senaraiTempahanHari, senaraiTempahanSaya, ubahStatus } from "./tempahan";
import { simpanTetapanTempah } from "./tetapan";

const masaHad = 60_000;
const TARIKH = "2030-01-07";
const SEKARANG = new Date(tempatanKeUtc(TARIKH, 0, "UTC") ?? 0);

let db: Db;
let nombor = 0;

beforeAll(async () => {
  db = await dbUjianTempah();
});

/** Every row that belongs to the organisation, in every table that can hold one, as one string. */
async function gambarOrg(organisasiId: string): Promise<string> {
  const jadual = {
    sumber: await db.select().from(sumber).where(eq(sumber.organisasi_id, organisasiId)).orderBy(sumber.id),
    tempahan: await db.select().from(tempahan).where(eq(tempahan.organisasi_id, organisasiId)).orderBy(tempahan.id),
    tetapanTempah: await db.select().from(tetapanTempah).where(eq(tetapanTempah.organisasi_id, organisasiId)),
    tetapan: await db.select().from(skema.tetapan).where(eq(skema.tetapan.organisasi_id, organisasiId)),
    ahli: await db.select().from(skema.ahli).where(eq(skema.ahli.organisasi_id, organisasiId)),
    audit: await db
      .select()
      .from(skema.audit)
      .where(eq(skema.audit.organisasi_id, organisasiId))
      .orderBy(skema.audit.id),
  };
  return JSON.stringify(jadual);
}

/** Organisation B: three sumber and one pending tempahan on each. Written through the service. */
async function sediakanB(p: Persediaan): Promise<string[]> {
  const slot = p.tetapan.panjangSlotMinit;
  const id: string[] = [];
  for (const [i, sumberId] of p.sumberIds.entries()) {
    const hasil = await buatTempahan(db, {
      organisasiId: p.organisasiId,
      aktorId: p.stafId,
      sumberId,
      tarikh: TARIKH,
      mulaSlot: (1 + i) * slot,
      tamatSlot: (2 + i) * slot,
      sekarang: SEKARANG,
    });
    if (!hasil.ok) throw new Error(`setup: ${hasil.ralat}`);
    id.push(hasil.tempahan.id);
  }
  // Take two of them to other statuses, so B holds rows in several statuses.
  for (const [indeks, ke] of [
    [1, "diluluskan"],
    [2, "ditolak"],
  ] as const) {
    const hasil = await ubahStatus(db, {
      organisasiId: p.organisasiId,
      aktorId: p.pentadbirId,
      id: id[indeks] ?? "",
      ke,
      sekarang: SEKARANG,
    });
    if (!hasil.ok) throw new Error(`setup: ${hasil.ralat}`);
  }
  return id;
}

describe("P8 organisation isolation", { timeout: masaHad }, () => {
  it("never reads or changes a row of another organisation, and treats its ids as not found", async () => {
    await fc.assert(
      fc.asyncProperty(arbDasar, fc.array(arbOperasi, { minLength: 1, maxLength: 6 }), async (d, operasi) => {
        nombor += 1;
        const asas = { zon: "UTC", waktuOperasi: waktuSemuaHari() };
        const a = await sediakanOrg(db, `org-i${nombor}a`, { ...asas, tetapan: d.tetapan, bilSumber: 3 });
        const tetapanB = { ...d.tetapan, perluKelulusan: true };
        const b = await sediakanOrg(db, `org-i${nombor}b`, { ...asas, tetapan: tetapanB, bilSumber: 3 });
        const idTempahanB = await sediakanB(b);
        const sebelum = await gambarOrg(b.organisasiId);
        const slot = d.tetapan.panjangSlotMinit;
        const idTempahanA: string[] = [];

        for (const op of operasi) {
          if (op.jenis === "cipta") {
            const mula = (1 + op.julat.mulaIdx) * slot;
            const tamat = mula + op.julat.bilSlot * slot;
            const param = (sumberId: string) => ({
              organisasiId: a.organisasiId,
              aktorId: a.stafId,
              sumberId,
              tarikh: TARIKH,
              mulaSlot: mula,
              tamatSlot: tamat,
              sekarang: SEKARANG,
            });
            // As A, on a sumber of A (may succeed or fail) and on a sumber of B (must be not found).
            const sendiri = await buatTempahan(db, param(a.sumberIds[op.sumberIdx] ?? ""));
            if (sendiri.ok) idTempahanA.push(sendiri.tempahan.id);
            const asing = await buatTempahan(db, param(b.sumberIds[op.sumberIdx] ?? ""));
            expect(asing).toEqual({ ok: false, ralat: "ralat.tempah.tidakDijumpai" });
          } else {
            const ke: StatusTempahan =
              op.jenis === "lulus" ? "diluluskan" : op.jenis === "tolak" ? "ditolak" : "dibatalkan";
            const idSendiri = idTempahanA[op.sasaranIdx % Math.max(idTempahanA.length, 1)] ?? "tiada-id";
            await ubahStatus(db, {
              organisasiId: a.organisasiId,
              aktorId: a.pentadbirId,
              id: idSendiri,
              ke,
              sekarang: SEKARANG,
            });
            const asing = await ubahStatus(db, {
              organisasiId: a.organisasiId,
              aktorId: a.pentadbirId,
              id: idTempahanB[op.sasaranIdx % idTempahanB.length] ?? "",
              ke,
              sekarang: SEKARANG,
            });
            expect(asing).toEqual({ ok: false, ralat: "ralat.tempah.tidakDijumpai" });
          }
        }

        // Sumber of B: not found for editing as A (the name is a valid, different one, so only the lookup can refuse it).
        for (const sumberId of b.sumberIds) {
          const hasil = await kemaskiniSumber(db, {
            organisasiId: a.organisasiId,
            aktorId: a.pentadbirId,
            id: sumberId,
            namaMs: "Nama Lain",
            aktif: false,
          });
          expect(hasil).toEqual({ ok: false, ralat: "ralat.tempah.tidakDijumpai" });
        }

        // Lists of A hold no row of B.
        const sumberA = await senaraiSumber(db, { organisasiId: a.organisasiId, termasukTidakAktif: true });
        expect(sumberA.every((s) => s.organisasi_id === a.organisasiId)).toBe(true);
        expect(sumberA.some((s) => b.sumberIds.includes(s.id))).toBe(false);
        const hari = await senaraiTempahanHari(db, { organisasiId: a.organisasiId, tarikh: TARIKH });
        expect(hari.ok).toBe(true);
        if (hari.ok) expect(hari.tempahan.some((t) => idTempahanB.includes(t.id))).toBe(false);
        expect(await senaraiTempahanSaya(db, { organisasiId: a.organisasiId, penggunaId: b.stafId })).toEqual([]);
        expect(await senaraiTempahanSaya(db, { organisasiId: a.organisasiId, penggunaId: b.pentadbirId })).toEqual([]);

        // A member of B has no role in A.
        await expect(
          buatTempahan(db, {
            organisasiId: a.organisasiId,
            aktorId: b.stafId,
            sumberId: a.sumberIds[0] ?? "",
            tarikh: TARIKH,
            mulaSlot: slot,
            tamatSlot: 2 * slot,
            sekarang: SEKARANG,
          }),
        ).rejects.toBeInstanceOf(RalatAkses);

        // Saving settings as A touches the settings of A only.
        const simpan = await simpanTetapanTempah(db, {
          organisasiId: a.organisasiId,
          aktorId: a.pentadbirId,
          data: tetapanTempahContoh({ ...d.tetapan, hariKeHadapan: d.tetapan.hariKeHadapan + 1 }),
        });
        expect(simpan.ok).toBe(true);

        expect(await gambarOrg(b.organisasiId)).toBe(sebelum);
      }),
      { numRuns: 20 },
    );
  });

  it("a pentadbir of B cannot save settings or change a sumber in A", async () => {
    nombor += 1;
    const asas = { zon: "UTC", waktuOperasi: waktuSemuaHari(), bilSumber: 1 };
    const a = await sediakanOrg(db, `org-i${nombor}a`, asas);
    const b = await sediakanOrg(db, `org-i${nombor}b`, asas);
    const sebelum = await gambarOrg(a.organisasiId);
    await expect(
      simpanTetapanTempah(db, { organisasiId: a.organisasiId, aktorId: b.pentadbirId, data: a.tetapan }),
    ).rejects.toBeInstanceOf(RalatAkses);
    await expect(
      kemaskiniSumber(db, {
        organisasiId: a.organisasiId,
        aktorId: b.pentadbirId,
        id: a.sumberIds[0] ?? "",
        aktif: false,
      }),
    ).rejects.toBeInstanceOf(RalatAkses);
    expect(await gambarOrg(a.organisasiId)).toBe(sebelum);
  });
});

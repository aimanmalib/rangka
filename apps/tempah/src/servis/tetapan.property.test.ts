// Property P12. Validates R3, R4.
// For all stored tempahan (created through the service, in several statuses) and all valid Tempah settings or changes
// of `zonMasa` and opening hours: after every save the tempahan rows are unchanged (`id`, `sumber_id`, `mula`, `tamat`,
// `status`). A saved zone changes only how an instant is read, never the instant. Settings come from the generators.

import { type Db, simpanTetapan } from "@rangka/teras/pelayan";
import { asc, eq } from "drizzle-orm";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { sumber, tempahan } from "../db/skema";
import { dbUjianTempah } from "../db/ujian";
import { tempatanKeUtc } from "../domain/waktu";
import { tetapanOrgContoh } from "../ujian/fixture";
import { arbOperasi, arbTetapanTempah, arbWaktuOperasi, arbZon } from "../ujian/penjana";
import { arbDasar, sediakanOrg, waktuSemuaHari } from "../ujian/servis";
import { buatTempahan, ubahStatus } from "./tempahan";
import { simpanTetapanTempah } from "./tetapan";

const masaHad = 60_000;

let db: Db;
let nombor = 0;

beforeAll(async () => {
  db = await dbUjianTempah();
});

/** The part of every tempahan row of an organisation that a settings change must never touch. */
async function gambar(organisasiId: string) {
  const baris = await db
    .select({
      id: tempahan.id,
      sumber_id: tempahan.sumber_id,
      mula: tempahan.mula,
      tamat: tempahan.tamat,
      status: tempahan.status,
    })
    .from(tempahan)
    .where(eq(tempahan.organisasi_id, organisasiId))
    .orderBy(asc(tempahan.id));
  return baris;
}

describe("P12 settings changes keep stored tempahan", { timeout: masaHad }, () => {
  it("leaves mula, tamat and status unchanged after any valid Tempah settings or zone change", async () => {
    await fc.assert(
      fc.asyncProperty(
        arbDasar,
        fc.array(arbOperasi, { minLength: 1, maxLength: 8 }),
        fc.array(
          fc.oneof(
            fc.record({ jenis: fc.constant("tempah" as const), tetapan: arbTetapanTempah }),
            fc.record({ jenis: fc.constant("zon" as const), zon: arbZon, waktu: arbWaktuOperasi }),
          ),
          { minLength: 1, maxLength: 5 },
        ),
        async (d, operasi, perubahan) => {
          const tengahMalam = tempatanKeUtc(d.hari0, 0, d.zon);
          fc.pre(tengahMalam !== null);
          if (tengahMalam === null) return;
          const sekarang = new Date(tengahMalam);

          nombor += 1;
          const p = await sediakanOrg(db, `org-t${nombor}`, {
            zon: d.zon,
            waktuOperasi: waktuSemuaHari(),
            tetapan: { ...d.tetapan, perluKelulusan: true },
            bilSumber: 3,
          });

          // Store tempahan, then move some of them to other statuses. Refusals are fine: only what is stored matters.
          const slot = d.tetapan.panjangSlotMinit;
          const id: string[] = [];
          for (const op of operasi) {
            if (op.jenis === "cipta") {
              const mula = (1 + op.julat.mulaIdx) * slot;
              const hasil = await buatTempahan(db, {
                organisasiId: p.organisasiId,
                aktorId: p.stafId,
                sumberId: p.sumberIds[op.sumberIdx] ?? "",
                tarikh: d.hari0,
                mulaSlot: mula,
                tamatSlot: mula + op.julat.bilSlot * slot,
                sekarang,
              });
              if (hasil.ok) id.push(hasil.tempahan.id);
            } else if (id.length > 0) {
              const ke = op.jenis === "lulus" ? "diluluskan" : op.jenis === "tolak" ? "ditolak" : "dibatalkan";
              await ubahStatus(db, {
                organisasiId: p.organisasiId,
                aktorId: p.pentadbirId,
                id: id[op.sasaranIdx % id.length] ?? "",
                ke,
                sekarang,
              });
            }
          }
          const sebelum = await gambar(p.organisasiId);
          expect(sebelum).toHaveLength(id.length);

          for (const u of perubahan) {
            if (u.jenis === "tempah") {
              // A type still used by a sumber cannot be dropped (jenisDigunakan): keep the generated list valid under that rule.
              const dipakai = await db
                .select({ jenis: sumber.jenis })
                .from(sumber)
                .where(eq(sumber.organisasi_id, p.organisasiId));
              const ada = new Set(u.tetapan.jenisSumber.map((j) => j.kunci));
              const tambahan = [...new Set(dipakai.map((r) => r.jenis))]
                .filter((kunci) => !ada.has(kunci))
                .map((kunci) => ({ kunci, label: { ms: kunci, en: kunci } }));
              const hasil = await simpanTetapanTempah(db, {
                organisasiId: p.organisasiId,
                aktorId: p.pentadbirId,
                data: { ...u.tetapan, jenisSumber: [...u.tetapan.jenisSumber, ...tambahan] },
                sekarang,
              });
              expect(hasil.ok).toBe(true);
            } else {
              const hasil = await simpanTetapan(db, {
                organisasiId: p.organisasiId,
                aktorId: p.pentadbirId,
                data: tetapanOrgContoh({ zonMasa: u.zon, waktuOperasi: u.waktu }),
              });
              expect(hasil.ok).toBe(true);
            }
            expect(await gambar(p.organisasiId)).toEqual(sebelum);
          }
        },
      ),
      { numRuns: 30 },
    );
  });

  it("refuses invalid Tempah settings without touching the stored tempahan", async () => {
    nombor += 1;
    const p = await sediakanOrg(db, `org-t${nombor}`, { zon: "UTC", waktuOperasi: waktuSemuaHari() });
    const slot = p.tetapan.panjangSlotMinit;
    const hasil = await buatTempahan(db, {
      organisasiId: p.organisasiId,
      aktorId: p.stafId,
      sumberId: p.sumberIds[0] ?? "",
      tarikh: "2030-01-07",
      mulaSlot: slot,
      tamatSlot: 2 * slot,
      sekarang: new Date(Date.UTC(2030, 0, 7)),
    });
    expect(hasil.ok).toBe(true);
    const sebelum = await gambar(p.organisasiId);
    const simpan = await simpanTetapanTempah(db, {
      organisasiId: p.organisasiId,
      aktorId: p.pentadbirId,
      data: { ...p.tetapan, panjangSlotMinit: 0 },
    });
    expect(simpan.ok).toBe(false);
    expect(await gambar(p.organisasiId)).toEqual(sebelum);
  });
});

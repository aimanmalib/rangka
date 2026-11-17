// Property P1 (model-based). Validates R6, R7, R9.
// For all settings and sequences of create, approve, reject and cancel operations on a few sumber with frequent
// collisions: after every step no two blocking tempahan of one sumber overlap, the stored statuses equal those of a
// reference model, and the service accepts an operation if and only if the model accepts it.
// The model is written out here from the requirements (half-open intervals, the four legal status edges, the limits);
// it does not call the domain code. Ranges that would cross a clock change are discarded: the DST rules have their own
// properties (P4, P7), and inside one local day without a clock change instants and minutes since midnight agree.

import { eq } from "drizzle-orm";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { type StatusTempahan, tempahan } from "../db/skema";
import { dbUjianTempah } from "../db/ujian";
import { tempatanKeUtc } from "../domain/waktu";
import { arbOperasi } from "../ujian/penjana";
import { arbDasar, sediakanOrg, tanpaUbahJam, waktuSemuaHari } from "../ujian/servis";
import { buatTempahan, ubahStatus } from "./tempahan";

const masaHad = 60_000;
const minitSehari = 24 * 60 - 1;

type Db = Awaited<ReturnType<typeof dbUjianTempah>>;
let db: Db;
let nombor = 0;

beforeAll(async () => {
  db = await dbUjianTempah();
});

/** A tempahan in the reference model, with its range in minutes since local midnight. */
interface Model {
  id: string;
  sumberIdx: number;
  mula: number;
  tamat: number;
  status: StatusTempahan;
}

const menyekatModel = (s: StatusTempahan): boolean => s === "menunggu" || s === "diluluskan";
const bertindihModel = (a: { mula: number; tamat: number }, b: { mula: number; tamat: number }): boolean =>
  a.mula < b.tamat && b.mula < a.tamat;

/** The status an operation moves to, and the statuses it may start from. */
const tepi: Record<"lulus" | "tolak" | "batal", { ke: StatusTempahan; dari: readonly StatusTempahan[] }> = {
  lulus: { ke: "diluluskan", dari: ["menunggu"] },
  tolak: { ke: "ditolak", dari: ["menunggu"] },
  batal: { ke: "dibatalkan", dari: ["menunggu", "diluluskan"] },
};

describe("P1 reference model", { timeout: masaHad }, () => {
  it("accepts an operation iff the model does, and never lets two blocking tempahan of a sumber overlap", async () => {
    await fc.assert(
      fc.asyncProperty(arbDasar, fc.array(arbOperasi, { minLength: 1, maxLength: 14 }), async (d, operasi) => {
        const slot = d.tetapan.panjangSlotMinit;
        const bilMaks = d.tetapan.panjangMaksMinit / slot;
        const tengahMalam = tempatanKeUtc(d.hari0, 0, d.zon);
        fc.pre(tengahMalam !== null);
        if (tengahMalam === null) return;
        const sekarang = new Date(tengahMalam); // every range starts after local midnight, so none has started

        nombor += 1;
        const p = await sediakanOrg(db, `org-m${nombor}`, {
          zon: d.zon,
          waktuOperasi: waktuSemuaHari(),
          tetapan: d.tetapan,
          bilSumber: 3,
        });
        const model: Model[] = [];

        const periksaKeadaan = async () => {
          const baris = await db.select().from(tempahan).where(eq(tempahan.organisasi_id, p.organisasiId));
          expect(baris).toHaveLength(model.length);
          for (const m of model) {
            expect(baris.find((b) => b.id === m.id)?.status).toBe(m.status);
          }
          const sekat = baris.filter((b) => menyekatModel(b.status));
          for (const a of sekat) {
            for (const b of sekat) {
              if (a.id !== b.id && a.sumber_id === b.sumber_id) expect(bertindihModel(a, b)).toBe(false);
            }
          }
        };

        for (const op of operasi) {
          if (op.jenis === "cipta") {
            const mula = (1 + op.julat.mulaIdx) * slot;
            const tamat = mula + op.julat.bilSlot * slot;
            const dalamHad = tamat <= minitSehari && op.julat.bilSlot <= bilMaks;
            // A range inside the day must not cross a clock change (see the header).
            fc.pre(!dalamHad || tanpaUbahJam(d.hari0, 0, tamat, d.zon));
            const sumberIdx = op.sumberIdx;
            const sumberId = p.sumberIds[sumberIdx] ?? "";
            const bertembung = model.some(
              (m) => m.sumberIdx === sumberIdx && menyekatModel(m.status) && bertindihModel(m, { mula, tamat }),
            );
            const diterima = dalamHad && !bertembung;

            const hasil = await buatTempahan(db, {
              organisasiId: p.organisasiId,
              aktorId: p.stafId,
              sumberId,
              tarikh: d.hari0,
              mulaSlot: mula,
              tamatSlot: tamat,
              sekarang,
            });
            expect(hasil.ok).toBe(diterima);
            if (hasil.ok) {
              expect(hasil.tempahan.status).toBe(d.tetapan.perluKelulusan ? "menunggu" : "diluluskan");
              model.push({ id: hasil.tempahan.id, sumberIdx, mula, tamat, status: hasil.tempahan.status });
            } else if (dalamHad) {
              expect(hasil.ralat).toBe("ralat.tempah.bertindih");
            }
          } else {
            const sasaran = model.length === 0 ? undefined : model[op.sasaranIdx % model.length];
            const { ke, dari } = tepi[op.jenis];
            const diterima = sasaran !== undefined && dari.includes(sasaran.status);

            const hasil = await ubahStatus(db, {
              organisasiId: p.organisasiId,
              aktorId: p.pentadbirId,
              id: sasaran?.id ?? "tiada-id",
              ke,
              sekarang,
            });
            expect(hasil.ok).toBe(diterima);
            if (sasaran !== undefined && hasil.ok) sasaran.status = ke;
          }
          await periksaKeadaan();
        }
      }),
      { numRuns: 30 },
    );
  });
});

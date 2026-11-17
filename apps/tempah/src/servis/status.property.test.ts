// Property P9. Validates R9, R7.
// Only the edges menunggu→diluluskan|ditolak|dibatalkan and diluluskan→dibatalkan succeed. ditolak, dibatalkan and
// tempahan that have started never change. Each success appends exactly one audit entry with the old and new status;
// a refusal changes no row and adds no audit entry. `perluSemakBertindih` is false on every legal edge.
// The legal edges are written out here, not taken from `domain/status.ts`, so the test is independent of the code under test.

import { eq } from "drizzle-orm";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { type StatusTempahan, semuaStatus, tempahan } from "../db/skema";
import { dbUjianTempah } from "../db/ujian";
import { perluSemakBertindih } from "../domain/status";
import { arbStatus } from "../ujian/penjana";
import {
  arbDasarKelulusan,
  barisAudit,
  capaiStatus,
  type Dasar,
  paramBuat,
  rancang,
  sediakanOrg,
  waktuSemuaHari,
} from "../ujian/servis";
import { buatTempahan, ubahStatus } from "./tempahan";

const jalan = { numRuns: 40 };
/** Generous per-test limit: a run makes a dozen database calls. */
const masaHad = 60_000;

type Db = Awaited<ReturnType<typeof dbUjianTempah>>;
let db: Db;
let nombor = 0;

// One migrated database for the file. Every run gets its own organisation, so runs cannot see each other's rows.
beforeAll(async () => {
  db = await dbUjianTempah();
});

const tepiSah: ReadonlySet<string> = new Set([
  "menunggu>diluluskan",
  "menunggu>ditolak",
  "menunggu>dibatalkan",
  "diluluskan>dibatalkan",
]);
const sah = (daripada: StatusTempahan, kepada: StatusTempahan) => tepiSah.has(`${daripada}>${kepada}`);

const tindakanUntuk: Readonly<Partial<Record<StatusTempahan, string>>> = {
  diluluskan: "tempahan.lulus",
  ditolak: "tempahan.tolak",
  dibatalkan: "tempahan.batal",
};

/** A pentadbir, a staf and one new `menunggu` tempahan built from a generated scenario. */
async function sediakan(d: Dasar) {
  const r = rancang(d);
  fc.pre(r !== null);
  if (r === null) throw new Error("unreachable");
  nombor += 1;
  const p = await sediakanOrg(db, `org-p${nombor}`, { zon: d.zon, waktuOperasi: waktuSemuaHari(), tetapan: d.tetapan });
  const hasil = await buatTempahan(db, paramBuat(p, p.stafId, p.sumberIds[0] ?? "", r));
  if (!hasil.ok) throw new Error(`setup: ${hasil.ralat}`);
  const id = hasil.tempahan.id;
  const ubah = (ke: StatusTempahan, sekarang: Date, aktorId = p.pentadbirId) =>
    ubahStatus(db, { organisasiId: p.organisasiId, aktorId, id, ke, sekarang });
  const baris = async () => (await db.select().from(tempahan).where(eq(tempahan.id, id)))[0];
  const audit = async () => (await barisAudit(db, p.organisasiId)).filter((x) => x.sasaran === `tempahan:${id}`);
  return { db, p, r, id, ubah, baris, audit };
}

describe("P9 status changes", { timeout: masaHad }, () => {
  it("allows exactly the legal edges, and perluSemakBertindih is false on each", () => {
    for (const daripada of semuaStatus) {
      for (const kepada of semuaStatus) {
        if (sah(daripada, kepada)) expect(perluSemakBertindih(daripada, kepada)).toBe(false);
      }
    }
  });

  it("succeeds only on a legal edge, with one audit entry (old and new status); a refusal changes nothing", async () => {
    await fc.assert(
      fc.asyncProperty(arbDasarKelulusan, arbStatus, arbStatus, async (d, daripada, kepada) => {
        const s = await sediakan(d);
        await capaiStatus(s.db, s.p, s.id, daripada, s.r.sekarang);
        const sebelum = await s.baris();
        const auditSebelum = await s.audit();
        expect(sebelum?.status).toBe(daripada);

        const hasil = await s.ubah(kepada, s.r.sekarang);
        const selepas = await s.baris();
        const auditSelepas = await s.audit();

        if (sah(daripada, kepada)) {
          expect(hasil).toEqual({ ok: true, daripada, kepada });
          expect(selepas?.status).toBe(kepada);
          expect(auditSelepas).toHaveLength(auditSebelum.length + 1);
          const baharu = auditSelepas.filter((x) => !auditSebelum.some((l) => l.id === x.id));
          expect(baharu).toHaveLength(1);
          expect(baharu[0]?.tindakan).toBe(tindakanUntuk[kepada]);
          expect(baharu[0]?.butiran).toMatchObject({ daripada, kepada });
        } else {
          expect(hasil).toEqual({ ok: false, ralat: "ralat.tempah.status.tidakSah" });
          expect(selepas).toEqual(sebelum);
          expect(auditSelepas).toHaveLength(auditSebelum.length);
        }
      }),
      jalan,
    );
  });

  it("follows the legal edges along any sequence of requested statuses, and a final status never changes", async () => {
    await fc.assert(
      fc.asyncProperty(arbDasarKelulusan, fc.array(arbStatus, { minLength: 1, maxLength: 6 }), async (d, langkah) => {
        const s = await sediakan(d);
        let model: StatusTempahan = "menunggu";
        let berjaya = 0;
        for (const ke of langkah) {
          const hasil = await s.ubah(ke, s.r.sekarang);
          if (sah(model, ke)) {
            expect(hasil.ok).toBe(true);
            model = ke;
            berjaya += 1;
          } else {
            expect(hasil).toEqual({ ok: false, ralat: "ralat.tempah.status.tidakSah" });
          }
          expect((await s.baris())?.status).toBe(model);
        }
        // One audit entry for the creation plus one per successful change.
        expect(await s.audit()).toHaveLength(1 + berjaya);
      }),
      jalan,
    );
  });

  it("never changes a tempahan that has started, whatever the requested status", async () => {
    await fc.assert(
      fc.asyncProperty(
        arbDasarKelulusan,
        fc.constantFrom<StatusTempahan>("menunggu", "diluluskan"),
        arbStatus,
        fc.nat(3 * 86_400_000),
        async (d, daripada, kepada, lebihMs) => {
          const s = await sediakan(d);
          await capaiStatus(s.db, s.p, s.id, daripada, s.r.sekarang);
          const sebelum = await s.baris();
          const auditSebelum = await s.audit();
          if (sebelum === undefined) throw new Error("setup: row missing");

          // "Now" is at or after the start.
          const hasil = await s.ubah(kepada, new Date(sebelum.mula + lebihMs));
          expect(hasil).toEqual({
            ok: false,
            ralat: kepada === "dibatalkan" ? "ralat.tempah.batalSudahMula" : "ralat.tempah.status.tidakSah",
          });
          expect(await s.baris()).toEqual(sebelum);
          expect(await s.audit()).toHaveLength(auditSebelum.length);
        },
      ),
      jalan,
    );
  });
});

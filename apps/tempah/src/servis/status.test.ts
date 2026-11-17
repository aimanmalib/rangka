// ubahStatus: legal edges, audit, access, every refusal.

import { RalatAkses } from "@rangka/teras/pelayan";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { tempahan } from "../db/skema";
import { ISNIN, jam, type Konteks, SEKARANG, sediakanDasar, utc } from "../ujian/dasarTempahan";
import { barisAudit } from "../ujian/servis";
import { buatTempahan, ubahStatus } from "./tempahan";

let db: Konteks["db"];
let a: Konteks["a"];
let b: Konteks["b"];
let param: Konteks["param"];
let buatOk: Konteks["buatOk"];

beforeEach(async () => {
  ({ db, a, b, param, buatOk } = await sediakanDasar());
});

type ParamUbah = Parameters<typeof ubahStatus>[1];

const ubah = (id: string, ke: ParamUbah["ke"], ganti: Partial<ParamUbah> = {}) =>
  ubahStatus(db, { organisasiId: a.organisasiId, aktorId: a.pentadbirId, id, ke, sekarang: SEKARANG, ...ganti });

async function baris(id: string) {
  return (await db.select().from(tempahan).where(eq(tempahan.id, id)))[0];
}

describe("ubahStatus", () => {
  it("approves, records the decider and appends one audit entry with the old and new status", async () => {
    const t = await buatOk();
    expect(await ubah(t.id, "diluluskan")).toEqual({ ok: true, daripada: "menunggu", kepada: "diluluskan" });
    expect(await baris(t.id)).toMatchObject({ status: "diluluskan", diputuskan_oleh: a.pentadbirId });

    const log = (await barisAudit(db, a.organisasiId)).filter((x) => x.tindakan === "tempahan.lulus");
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ aktor_id: a.pentadbirId, sasaran: `tempahan:${t.id}` });
    expect(log[0]?.butiran).toEqual({ daripada: "menunggu", kepada: "diluluskan" });
  });

  it("rejects with a reason and stores it; a blank reason is stored as none", async () => {
    const t1 = await buatOk();
    await ubah(t1.id, "ditolak", { sebab: "  Bilik diselenggara " });
    expect(await baris(t1.id)).toMatchObject({ status: "ditolak", sebab_tolak: "Bilik diselenggara" });
    const log = (await barisAudit(db, a.organisasiId)).find((x) => x.tindakan === "tempahan.tolak");
    expect(log?.butiran).toEqual({ daripada: "menunggu", kepada: "ditolak", sebab: "Bilik diselenggara" });

    const t2 = await buatOk({ mulaSlot: jam(12), tamatSlot: jam(13) });
    await ubah(t2.id, "ditolak", { sebab: "  " });
    expect(await baris(t2.id)).toMatchObject({ status: "ditolak", sebab_tolak: null });
  });

  it("ignores a reason on any other change", async () => {
    const t = await buatOk();
    await ubah(t.id, "dibatalkan", { sebab: "tidak perlu" });
    expect(await baris(t.id)).toMatchObject({ status: "dibatalkan", sebab_tolak: null });
  });

  it("cancels an approved tempahan", async () => {
    const t = await buatOk();
    await ubah(t.id, "diluluskan");
    expect(await ubah(t.id, "dibatalkan")).toEqual({ ok: true, daripada: "diluluskan", kepada: "dibatalkan" });
  });

  it("lets staf cancel their own tempahan and pentadbir cancel anyone's", async () => {
    const milikStaf = await buatOk();
    expect((await ubah(milikStaf.id, "dibatalkan", { aktorId: a.stafId })).ok).toBe(true);
    const lain = await buatOk({ aktorId: a.pentadbirId, mulaSlot: jam(12), tamatSlot: jam(13) });
    expect((await ubah(lain.id, "dibatalkan")).ok).toBe(true);
    const batal = (await barisAudit(db, a.organisasiId)).filter((x) => x.tindakan === "tempahan.batal");
    expect(batal).toHaveLength(2);
  });

  it("refuses with RalatAkses: staf approving or rejecting, staf cancelling another's, pengguna, outsiders", async () => {
    const t = await buatOk({ aktorId: a.pentadbirId });
    const percubaan = [
      () => ubah(t.id, "diluluskan", { aktorId: a.stafId }),
      () => ubah(t.id, "ditolak", { aktorId: a.stafId }),
      () => ubah(t.id, "dibatalkan", { aktorId: a.stafId }),
      () => ubah(t.id, "dibatalkan", { aktorId: a.penggunaId }),
      () => ubah(t.id, "dibatalkan", { aktorId: b.pentadbirId }),
    ];
    for (const cuba of percubaan) await expect(cuba()).rejects.toBeInstanceOf(RalatAkses);
    expect(await baris(t.id)).toMatchObject({ status: "menunggu" });
    expect(await barisAudit(db, a.organisasiId)).toHaveLength(1);
  });

  it("refuses an edge that is not legal and changes nothing", async () => {
    const t = await buatOk();
    await ubah(t.id, "ditolak");
    const sebelum = await baris(t.id);
    const bilAudit = (await barisAudit(db, a.organisasiId)).length;
    for (const ke of ["diluluskan", "dibatalkan", "menunggu", "ditolak"] as const) {
      expect(await ubah(t.id, ke)).toEqual({ ok: false, ralat: "ralat.tempah.status.tidakSah" });
    }
    expect(await baris(t.id)).toEqual(sebelum);
    expect(await barisAudit(db, a.organisasiId)).toHaveLength(bilAudit);
  });

  it("refuses to cancel or decide a tempahan that has started", async () => {
    const t = await buatOk();
    const lewat = new Date(utc(ISNIN, 10));
    expect(await ubah(t.id, "dibatalkan", { sekarang: lewat })).toEqual({
      ok: false,
      ralat: "ralat.tempah.batalSudahMula",
    });
    expect(await ubah(t.id, "diluluskan", { sekarang: lewat })).toEqual({
      ok: false,
      ralat: "ralat.tempah.status.tidakSah",
    });
    expect(await baris(t.id)).toMatchObject({ status: "menunggu" });
  });

  it("treats an unknown id and an id of another organisation as not found", async () => {
    const t = await buatOk();
    expect(await ubah("tiada", "diluluskan")).toEqual({ ok: false, ralat: "ralat.tempah.tidakDijumpai" });
    const dariB = await ubahStatus(db, {
      organisasiId: b.organisasiId,
      aktorId: b.pentadbirId,
      id: t.id,
      ke: "diluluskan",
      sekarang: SEKARANG,
    });
    expect(dariB).toEqual({ ok: false, ralat: "ralat.tempah.tidakDijumpai" });
    expect(await baris(t.id)).toMatchObject({ status: "menunggu" });
  });

  it("reports sudahBerubah and writes nothing when the status changed after it was read", async () => {
    const t = await buatOk();
    // A competing writer rejects the tempahan between our read and our write.
    const pesaing = new Proxy(db, {
      get(sasaran, kunci) {
        if (kunci === "transaction") {
          return async (...args: unknown[]) => {
            await sasaran.update(tempahan).set({ status: "ditolak" }).where(eq(tempahan.id, t.id));
            return (sasaran.transaction as (...a: unknown[]) => unknown).apply(sasaran, args);
          };
        }
        const nilai = Reflect.get(sasaran, kunci, sasaran);
        return typeof nilai === "function" ? nilai.bind(sasaran) : nilai;
      },
    });
    const hasil = await ubahStatus(pesaing, {
      organisasiId: a.organisasiId,
      aktorId: a.pentadbirId,
      id: t.id,
      ke: "diluluskan",
      sekarang: SEKARANG,
    });
    expect(hasil).toEqual({ ok: false, ralat: "ralat.tempah.status.sudahBerubah" });
    expect(await baris(t.id)).toMatchObject({ status: "ditolak", diputuskan_oleh: null });
    expect(await barisAudit(db, a.organisasiId)).toHaveLength(1);
  });

  it("frees the slot when a tempahan is rejected or cancelled", async () => {
    const t = await buatOk();
    expect((await buatTempahan(db, param())).ok).toBe(false);
    await ubah(t.id, "ditolak");
    const baharu = await buatOk();
    await ubah(baharu.id, "dibatalkan");
    expect((await buatTempahan(db, param())).ok).toBe(true);
  });
});

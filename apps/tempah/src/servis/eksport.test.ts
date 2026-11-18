// eksportLaporan (R13 CSV): organisation isolation, all statuses, period edges, one audit row, access.
// Hours, "now" and the users come from the shared test base (`dasarTempahan.ts`).

import { RalatAkses, skema } from "@rangka/teras/pelayan";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { tempahan } from "../db/skema";
import { ISNIN, jam, type Konteks, SEKARANG, SELASA, sediakanDasar, utc } from "../ujian/dasarTempahan";
import { barisAudit } from "../ujian/servis";
import { eksportLaporan } from "./laporan";
import { ubahStatus } from "./tempahan";

const mulaMinggu = 1;
const SEPARUH = "2030-01-06"; // Sunday before the week of ISNIN
const AHAD = "2030-01-13"; // last day of that week
const ISNIN_DEPAN = "2030-01-14";

let db: Konteks["db"];
let a: Konteks["a"];
let b: Konteks["b"];
let buatOk: Konteks["buatOk"];

beforeEach(async () => {
  ({ db, a, b, buatOk } = await sediakanDasar());
});

const ubah = async (id: string, ke: "diluluskan" | "ditolak" | "dibatalkan") => {
  const hasil = await ubahStatus(db, {
    organisasiId: a.organisasiId,
    aktorId: a.pentadbirId,
    id,
    ke,
    sekarang: SEKARANG,
  });
  if (!hasil.ok) throw new Error(hasil.ralat);
};

const ambil = async (ganti: Partial<Parameters<typeof eksportLaporan>[1]> = {}) => {
  const hasil = await eksportLaporan(db, {
    organisasiId: a.organisasiId,
    aktorId: a.pentadbirId,
    jenis: "minggu",
    tarikh: ISNIN,
    mulaMinggu,
    ...ganti,
  });
  if (!hasil.ok) throw new Error(hasil.ralat);
  return hasil;
};

const auditEksport = async (organisasiId: string) =>
  (await barisAudit(db, organisasiId)).filter((r) => r.tindakan === "laporan.eksport");

/** A row written straight to the table, for instants the booking rules would not allow (open hours are 08:00–17:00). */
async function sisip(
  organisasiId: string,
  sumberId: string,
  penggunaId: string,
  id: string,
  mula: number,
  tamat: number,
) {
  await db.insert(tempahan).values({
    id,
    organisasi_id: organisasiId,
    sumber_id: sumberId,
    pengguna_id: penggunaId,
    mula,
    tamat,
    tajuk: id,
    catatan: null,
    status: "diluluskan",
    sebab_tolak: null,
    diputuskan_oleh: null,
    dicipta_pada: 0,
    dikemas_kini_pada: 0,
  });
}

describe("eksportLaporan", () => {
  it("returns tempahan of every status with sumber names, title and booker, ordered by start time", async () => {
    const menunggu = await buatOk({ mulaSlot: jam(14), tamatSlot: jam(15), tajuk: "Menunggu" });
    const lulus = await buatOk({ mulaSlot: jam(10), tamatSlot: jam(11), tajuk: "Lulus" });
    const tolak = await buatOk({ mulaSlot: jam(11), tamatSlot: jam(12), tajuk: "Tolak" });
    const batal = await buatOk({ tarikh: SELASA, mulaSlot: jam(9), tamatSlot: jam(10), tajuk: "Batal" });
    await ubah(lulus.id, "diluluskan");
    await ubah(tolak.id, "ditolak");
    await ubah(batal.id, "dibatalkan");

    const r = await ambil();
    expect(r.tempoh).toEqual({ dari: ISNIN, hingga: AHAD });
    expect(r.zonMasa).toBe("UTC");
    expect(r.baris.map((x) => [x.tajuk, x.status])).toEqual([
      ["Lulus", "diluluskan"],
      ["Tolak", "ditolak"],
      ["Menunggu", "menunggu"],
      ["Batal", "dibatalkan"],
    ]);
    expect(menunggu.status).toBe("menunggu");
    const staf = await db.select().from(skema.pengguna).where(eq(skema.pengguna.id, a.stafId));
    const [pertama] = r.baris;
    expect(pertama).toMatchObject({
      mula: utc(ISNIN, 10),
      tamat: utc(ISNIN, 11),
      nama_ms: `Sumber ${a.sumberIds[0]}`,
      nama_en: `Resource ${a.sumberIds[0]}`,
      penempah: staf[0]?.name,
    });
    expect(typeof pertama?.penempah).toBe("string");
  });

  it("never returns a row of another organisation", async () => {
    await buatOk({ tajuk: "Milik A" });
    await sisip(b.organisasiId, b.sumberIds[0] ?? "", b.stafId, "milik-b", utc(ISNIN, 9), utc(ISNIN, 10));

    const r = await ambil();
    expect(r.baris.map((x) => x.tajuk)).toEqual(["Milik A"]);
    const rB = await ambil({ organisasiId: b.organisasiId, aktorId: b.pentadbirId });
    expect(rB.baris.map((x) => x.tajuk)).toEqual(["milik-b"]);
  });

  it("includes a tempahan that crosses either edge of the period and leaves out the ones outside", async () => {
    const [s0 = "", s1 = ""] = a.sumberIds;
    await sisip(a.organisasiId, s1, a.stafId, "lintas-awal", utc(SEPARUH, 23), utc(ISNIN, 1));
    await sisip(a.organisasiId, s1, a.stafId, "lintas-akhir", utc(AHAD, 23), utc(ISNIN_DEPAN, 1));
    await sisip(a.organisasiId, s0, a.stafId, "sebelum", utc(SEPARUH, 20), utc(ISNIN, 0)); // ends exactly at the start
    await sisip(a.organisasiId, s0, a.stafId, "selepas", utc(ISNIN_DEPAN, 0), utc(ISNIN_DEPAN, 2)); // starts exactly at the end
    await sisip(a.organisasiId, s0, a.stafId, "dalam", utc(ISNIN, 9), utc(ISNIN, 10));

    const r = await ambil();
    expect(r.baris.map((x) => x.tajuk)).toEqual(["lintas-awal", "dalam", "lintas-akhir"]);
  });

  it("appends one audit entry with the number of rows, and none from a refusal or a bad date", async () => {
    await buatOk();
    await buatOk({ mulaSlot: jam(12), tamatSlot: jam(13) });
    const sebelum = await auditEksport(a.organisasiId);
    expect(sebelum).toHaveLength(0);

    await ambil();
    const log = await auditEksport(a.organisasiId);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({
      aktor_id: a.pentadbirId,
      tindakan: "laporan.eksport",
      sasaran: `laporan:minggu:${ISNIN}:${AHAD}`,
      butiran: { jenis: "minggu", dari: ISNIN, hingga: AHAD, bilBaris: 2 },
    });
    expect(await auditEksport(b.organisasiId)).toHaveLength(0);

    const buruk = await eksportLaporan(db, {
      organisasiId: a.organisasiId,
      aktorId: a.pentadbirId,
      jenis: "minggu",
      tarikh: "2030-02-30",
      mulaMinggu,
    });
    expect(buruk).toEqual({ ok: false, ralat: "ralat.tempah.tarikhTidakSah" });
    expect(await auditEksport(a.organisasiId)).toHaveLength(1);
  });

  it("audits an empty export with bilBaris 0", async () => {
    const r = await ambil({ tarikh: ISNIN_DEPAN });
    expect(r.baris).toEqual([]);
    expect((await auditEksport(a.organisasiId))[0]?.butiran).toMatchObject({ bilBaris: 0 });
  });

  it("refuses staf, pengguna, a member of another organisation and a stranger, and writes no audit row", async () => {
    await buatOk();
    for (const aktorId of [a.stafId, a.penggunaId, b.pentadbirId, "tiada-pengguna"]) {
      await expect(
        eksportLaporan(db, { organisasiId: a.organisasiId, aktorId, jenis: "minggu", tarikh: ISNIN, mulaMinggu }),
      ).rejects.toBeInstanceOf(RalatAkses);
    }
    expect(await auditEksport(a.organisasiId)).toHaveLength(0);
  });
});

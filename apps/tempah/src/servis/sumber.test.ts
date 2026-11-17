import { RalatAkses } from "@rangka/teras/pelayan";
import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianTempah } from "../db/ujian";
import { tetapanTempahContoh } from "../ujian/fixture";
import { barisAudit, type Persediaan, sediakanOrg } from "../ujian/servis";
import { ciptaSumber, kemaskiniSumber, senaraiSumber } from "./sumber";
import { simpanTetapanTempah } from "./tetapan";

type Db = Awaited<ReturnType<typeof dbUjianTempah>>;
let db: Db;
let a: Persediaan;
let b: Persediaan;

const jenisA = { kunci: "jenis-a", label: { ms: "Jenis A", en: "Type A" } };
const jenisB = { kunci: "jenis-b", label: { ms: "Jenis B", en: "Type B" } };
const jenisC = { kunci: "jenis-c", label: { ms: "Jenis C", en: "Type C" } };
const sekarang = new Date(Date.UTC(2030, 5, 1, 4, 0, 0));

beforeEach(async () => {
  db = await dbUjianTempah();
  a = await sediakanOrg(db, "org-a", { bilSumber: 0, tetapan: tetapanTempahContoh({ jenisSumber: [jenisA, jenisB] }) });
  // The other organisation lists a different type, so a type valid for A is not valid for B.
  b = await sediakanOrg(db, "org-b", { bilSumber: 0, tetapan: tetapanTempahContoh({ jenisSumber: [jenisC] }) });
});

function cipta(ganti: Partial<Parameters<typeof ciptaSumber>[1]> = {}) {
  return ciptaSumber(db, {
    organisasiId: a.organisasiId,
    aktorId: a.pentadbirId,
    namaMs: "Bilik Satu",
    namaEn: "Room One",
    jenis: jenisA.kunci,
    sekarang,
    ...ganti,
  });
}

async function ciptaOk(ganti: Partial<Parameters<typeof ciptaSumber>[1]> = {}) {
  const hasil = await cipta(ganti);
  if (!hasil.ok) throw new Error(`expected ok, got ${hasil.ralat}`);
  return hasil.sumber;
}

describe("ciptaSumber", () => {
  it("creates an active sumber with both names, trims them and appends one audit entry", async () => {
    const s = await ciptaOk({ namaMs: "  Bilik Satu ", namaEn: " Room One  ", kapasiti: 30 });
    expect(s).toMatchObject({
      organisasi_id: a.organisasiId,
      nama_ms: "Bilik Satu",
      nama_en: "Room One",
      jenis: jenisA.kunci,
      kapasiti: 30,
      aktif: true,
      dicipta_pada: sekarang.getTime(),
    });
    expect(await senaraiSumber(db, { organisasiId: a.organisasiId })).toEqual([s]);

    const log = await barisAudit(db, a.organisasiId);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ aktor_id: a.pentadbirId, tindakan: "sumber.cipta", sasaran: `sumber:${s.id}` });
    expect(log[0]?.butiran).toMatchObject({
      namaMs: "Bilik Satu",
      namaEn: "Room One",
      jenis: jenisA.kunci,
      kapasiti: 30,
    });
  });

  it("gives every sumber a new id and stores no capacity when none is given", async () => {
    const satu = await ciptaOk();
    const dua = await ciptaOk();
    expect(satu.id).not.toBe(dua.id);
    expect(satu.kapasiti).toBeNull();
  });

  it("refuses staf, pengguna and non-members with RalatAkses and writes nothing", async () => {
    for (const aktorId of [a.stafId, a.penggunaId, b.pentadbirId, "tidak-wujud"]) {
      await expect(cipta({ aktorId })).rejects.toBeInstanceOf(RalatAkses);
    }
    expect(await senaraiSumber(db, { organisasiId: a.organisasiId, termasukTidakAktif: true })).toEqual([]);
    expect(await barisAudit(db, a.organisasiId)).toHaveLength(0);
  });

  it.each([
    ["an empty Malay name", { namaMs: "   " }],
    ["an empty English name", { namaEn: "" }],
    ["a name above 80 characters", { namaMs: "x".repeat(81) }],
    ["a name that is not a string", { namaEn: 5 as unknown as string }],
  ])("rejects %s with the name key", async (_nama, ganti) => {
    expect(await cipta(ganti)).toEqual({ ok: false, ralat: "ralat.tempah.sumber.nama" });
  });

  it("accepts a name of exactly 80 characters", async () => {
    expect((await cipta({ namaMs: "x".repeat(80) })).ok).toBe(true);
  });

  it("rejects a type that is not in this organisation's settings", async () => {
    expect(await cipta({ jenis: "tiada-dalam-senarai" })).toEqual({ ok: false, ralat: "ralat.tempah.sumber.jenis" });
    // Valid for organisation B, not for A.
    expect(await cipta({ jenis: jenisC.kunci })).toEqual({ ok: false, ralat: "ralat.tempah.sumber.jenis" });
  });

  it.each([0, -3, 1.5, Number.NaN, Number.MAX_VALUE])("rejects capacity %s", async (kapasiti) => {
    expect(await cipta({ kapasiti })).toEqual({ ok: false, ralat: "ralat.tempah.sumber.kapasiti" });
  });

  it("stores nothing and no audit entry when validation fails", async () => {
    await cipta({ jenis: "tiada" });
    expect(await senaraiSumber(db, { organisasiId: a.organisasiId, termasukTidakAktif: true })).toEqual([]);
    expect(await barisAudit(db, a.organisasiId)).toHaveLength(0);
  });
});

describe("senaraiSumber", () => {
  it("lists active sumber by Malay name and leaves out inactive ones unless asked", async () => {
    const zeta = await ciptaOk({ namaMs: "Zeta", namaEn: "Zeta" });
    const alfa = await ciptaOk({ namaMs: "Alfa", namaEn: "Alpha" });
    const mati = await ciptaOk({ namaMs: "Mati", namaEn: "Dead" });
    await kemaskiniSumber(db, { organisasiId: a.organisasiId, aktorId: a.pentadbirId, id: mati.id, aktif: false });

    expect((await senaraiSumber(db, { organisasiId: a.organisasiId })).map((s) => s.id)).toEqual([alfa.id, zeta.id]);
    const semua = await senaraiSumber(db, { organisasiId: a.organisasiId, termasukTidakAktif: true });
    expect(semua.map((s) => s.id)).toEqual([alfa.id, mati.id, zeta.id]);
  });

  it("filters by type", async () => {
    const satu = await ciptaOk({ jenis: jenisA.kunci });
    await ciptaOk({ jenis: jenisB.kunci });
    const hasil = await senaraiSumber(db, { organisasiId: a.organisasiId, jenis: jenisA.kunci });
    expect(hasil.map((s) => s.id)).toEqual([satu.id]);
  });

  it("never returns the sumber of another organisation", async () => {
    await ciptaOk();
    expect(await senaraiSumber(db, { organisasiId: b.organisasiId, termasukTidakAktif: true })).toEqual([]);
  });
});

describe("kemaskiniSumber", () => {
  const ubah = (id: string, ganti: Partial<Parameters<typeof kemaskiniSumber>[1]>) =>
    kemaskiniSumber(db, { organisasiId: a.organisasiId, aktorId: a.pentadbirId, id, sekarang, ...ganti });

  it("renames in both languages and audits the old and new names", async () => {
    const s = await ciptaOk();
    const hasil = await ubah(s.id, { namaMs: "Bilik Dua", namaEn: "Room Two" });
    expect(hasil).toMatchObject({ ok: true, sumber: { nama_ms: "Bilik Dua", nama_en: "Room Two" } });

    const log = (await barisAudit(db, a.organisasiId)).filter((x) => x.tindakan === "sumber.kemaskini");
    expect(log).toHaveLength(1);
    expect(log[0]?.sasaran).toBe(`sumber:${s.id}`);
    expect(log[0]?.butiran).toEqual({
      daripada: { namaMs: "Bilik Satu", namaEn: "Room One" },
      kepada: { namaMs: "Bilik Dua", namaEn: "Room Two" },
    });
  });

  it("changes the type to another listed type, sets and clears the capacity", async () => {
    const s = await ciptaOk({ kapasiti: 10 });
    expect(await ubah(s.id, { jenis: jenisB.kunci, kapasiti: 25 })).toMatchObject({
      ok: true,
      sumber: { jenis: jenisB.kunci, kapasiti: 25 },
    });
    expect(await ubah(s.id, { kapasiti: null })).toMatchObject({ ok: true, sumber: { kapasiti: null } });
  });

  it("rejects an unlisted type, a bad name and a bad capacity and changes nothing", async () => {
    const s = await ciptaOk({ kapasiti: 10 });
    expect(await ubah(s.id, { jenis: "tiada" })).toEqual({ ok: false, ralat: "ralat.tempah.sumber.jenis" });
    expect(await ubah(s.id, { namaEn: " " })).toEqual({ ok: false, ralat: "ralat.tempah.sumber.nama" });
    expect(await ubah(s.id, { kapasiti: 0 })).toEqual({ ok: false, ralat: "ralat.tempah.sumber.kapasiti" });
    expect((await senaraiSumber(db, { organisasiId: a.organisasiId }))[0]).toEqual(s);
    expect(await barisAudit(db, a.organisasiId)).toHaveLength(1); // only the creation
  });

  it("still allows a rename when the sumber's type has since left the settings", async () => {
    const s = await ciptaOk({ jenis: jenisB.kunci });
    // Remove type B from the organisation's settings.
    await simpanTetapanTempah(db, {
      organisasiId: a.organisasiId,
      aktorId: a.pentadbirId,
      data: tetapanTempahContoh({ jenisSumber: [jenisA] }),
    });
    expect(await ubah(s.id, { namaMs: "Nama Baharu" })).toMatchObject({ ok: true, sumber: { jenis: jenisB.kunci } });
    expect(await ubah(s.id, { jenis: jenisB.kunci })).toMatchObject({ ok: true }); // same type: not rechecked
  });

  it("deactivates and reactivates with their own audit actions, keeping the row", async () => {
    const s = await ciptaOk();
    expect(await ubah(s.id, { aktif: false })).toMatchObject({ ok: true, sumber: { aktif: false } });
    expect(await senaraiSumber(db, { organisasiId: a.organisasiId })).toEqual([]);
    expect(await senaraiSumber(db, { organisasiId: a.organisasiId, termasukTidakAktif: true })).toHaveLength(1);
    expect(await ubah(s.id, { aktif: true })).toMatchObject({ ok: true, sumber: { aktif: true } });

    const tindakan = (await barisAudit(db, a.organisasiId)).map((x) => x.tindakan).sort();
    expect(tindakan).toEqual(["sumber.aktif", "sumber.cipta", "sumber.nyahaktif"]);
    const mati = (await barisAudit(db, a.organisasiId)).find((x) => x.tindakan === "sumber.nyahaktif");
    expect(mati?.butiran).toEqual({ daripada: { aktif: true }, kepada: { aktif: false } });
  });

  it("writes two audit entries when a rename and a deactivation happen together", async () => {
    const s = await ciptaOk();
    await ubah(s.id, { namaMs: "Lama Sudah", aktif: false });
    const tindakan = (await barisAudit(db, a.organisasiId)).map((x) => x.tindakan).sort();
    expect(tindakan).toEqual(["sumber.cipta", "sumber.kemaskini", "sumber.nyahaktif"]);
  });

  it("writes nothing and no audit entry when no value changes", async () => {
    const s = await ciptaOk({ kapasiti: 5 });
    const hasil = await ubah(s.id, {
      namaMs: s.nama_ms,
      namaEn: s.nama_en,
      jenis: s.jenis,
      kapasiti: 5,
      aktif: true,
      sekarang: new Date(sekarang.getTime() + 1000),
    });
    expect(hasil).toMatchObject({ ok: true, sumber: { dikemas_kini_pada: s.dikemas_kini_pada } });
    expect(await barisAudit(db, a.organisasiId)).toHaveLength(1);
  });

  it("treats a missing id and an id of another organisation as not found, and leaves the other organisation untouched", async () => {
    const dalamB = await ciptaSumber(db, {
      organisasiId: b.organisasiId,
      aktorId: b.pentadbirId,
      namaMs: "Milik B",
      namaEn: "B's",
      jenis: jenisC.kunci,
      sekarang,
    });
    if (!dalamB.ok) throw new Error("setup failed");
    const sebelum = await senaraiSumber(db, { organisasiId: b.organisasiId });

    expect(await ubah(dalamB.sumber.id, { namaMs: "Dirampas", aktif: false })).toEqual({
      ok: false,
      ralat: "ralat.tempah.tidakDijumpai",
    });
    expect(await ubah("tiada-id", { namaMs: "X" })).toEqual({ ok: false, ralat: "ralat.tempah.tidakDijumpai" });
    expect(await senaraiSumber(db, { organisasiId: b.organisasiId })).toEqual(sebelum);
  });

  it("refuses staf, pengguna and non-members with RalatAkses", async () => {
    const s = await ciptaOk();
    for (const aktorId of [a.stafId, a.penggunaId, b.pentadbirId]) {
      await expect(ubah(s.id, { aktorId, namaMs: "Curi" })).rejects.toBeInstanceOf(RalatAkses);
    }
    expect((await senaraiSumber(db, { organisasiId: a.organisasiId }))[0]).toEqual(s);
  });
});

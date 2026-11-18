// Removing a resource type that a sumber still uses is refused (R2, R3, R12): the type of an existing sumber and of its
// tempahan stays valid. Types are the test's own, not the defaults.

import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianTempah } from "../db/ujian";
import { buatSumber, tetapanTempahContoh } from "../ujian/fixture";
import { barisAudit, type Persediaan, sediakanOrg } from "../ujian/servis";
import { bacaTetapanTempah, simpanTetapanTempah } from "./tetapan";

const MASA_HAD = 30_000;
const jenisA = { kunci: "jenis-a", label: { ms: "Jenis A", en: "Type A" } };
const jenisB = { kunci: "jenis-b", label: { ms: "Jenis B", en: "Type B" } };
const jenisC = { kunci: "jenis-c", label: { ms: "Jenis C", en: "Type C" } };

type Db = Awaited<ReturnType<typeof dbUjianTempah>>;
let db: Db;
let a: Persediaan;
let b: Persediaan;

beforeEach(async () => {
  db = await dbUjianTempah();
  a = await sediakanOrg(db, "org-a", {
    bilSumber: 0,
    tetapan: tetapanTempahContoh({ jenisSumber: [jenisA, jenisB, jenisC] }),
  });
  b = await sediakanOrg(db, "org-b", { bilSumber: 0, tetapan: tetapanTempahContoh({ jenisSumber: [jenisA] }) });
});

function simpan(jenisSumber: Persediaan["tetapan"]["jenisSumber"], organisasi: Persediaan = a) {
  return simpanTetapanTempah(db, {
    organisasiId: organisasi.organisasiId,
    aktorId: organisasi.pentadbirId,
    data: { ...organisasi.tetapan, jenisSumber },
  });
}

const ralatDigunakan = (j: typeof jenisA) => ({
  medan: "jenisSumber",
  kunci: "ralat.tempah.tetapan.jenisDigunakan",
  nilai: { kunci: j.kunci, labelMs: j.label.ms, labelEn: j.label.en },
});

describe("simpanTetapanTempah: a type still in use", { timeout: MASA_HAD }, () => {
  it.each([true, false])(
    "refuses to remove a type used by a sumber (aktif: %s): field error with its labels, nothing saved, no audit",
    async (aktif) => {
      await buatSumber(db, a.organisasiId, "s1", jenisB.kunci, aktif);
      const auditSebelum = (await barisAudit(db, a.organisasiId)).length;

      const hasil = await simpan([jenisA, jenisC]);

      expect(hasil).toEqual({ ok: false, ralat: [ralatDigunakan(jenisB)] });
      expect(await bacaTetapanTempah(db, a.organisasiId)).toEqual(a.tetapan);
      expect(await barisAudit(db, a.organisasiId)).toHaveLength(auditSebelum);
    },
  );

  it("names every removed type that is in use, and none that is not", async () => {
    await buatSumber(db, a.organisasiId, "s1", jenisA.kunci);
    await buatSumber(db, a.organisasiId, "s2", jenisC.kunci, false);
    const hasil = await simpan([jenisB]);
    expect(hasil).toEqual({ ok: false, ralat: [ralatDigunakan(jenisA), ralatDigunakan(jenisC)] });
  });

  it("removes a type no sumber uses, with one audit entry", async () => {
    await buatSumber(db, a.organisasiId, "s1", jenisA.kunci);
    const hasil = await simpan([jenisA, jenisB]);
    expect(hasil.ok).toBe(true);
    expect((await bacaTetapanTempah(db, a.organisasiId)).jenisSumber).toEqual([jenisA, jenisB]);
    const log = (await barisAudit(db, a.organisasiId)).filter((r) => r.tindakan === "tetapan.tempah.simpan");
    expect(log).toHaveLength(1);
  });

  it("renaming the labels of a used type is allowed, and its key stays", async () => {
    await buatSumber(db, a.organisasiId, "s1", jenisA.kunci);
    const baru = { kunci: jenisA.kunci, label: { ms: "Nama baharu", en: "New name" } };
    const hasil = await simpan([baru, jenisB, jenisC]);
    expect(hasil.ok).toBe(true);
    expect((await bacaTetapanTempah(db, a.organisasiId)).jenisSumber[0]).toEqual(baru);
  });

  it("a sumber of another organisation does not hold a type in this one", async () => {
    await buatSumber(db, b.organisasiId, "sb", jenisA.kunci);
    expect((await simpan([jenisB, jenisC])).ok).toBe(true);
    // The other organisation's own sumber still protects its own type.
    expect(await simpan([jenisC], b)).toEqual({ ok: false, ralat: [ralatDigunakan(jenisA)] });
  });

  it("saving unchanged settings with a used type writes nothing and records no audit", async () => {
    await buatSumber(db, a.organisasiId, "s1", jenisB.kunci);
    const sebelum = (await barisAudit(db, a.organisasiId)).length;
    expect((await simpan(a.tetapan.jenisSumber)).ok).toBe(true);
    expect(await barisAudit(db, a.organisasiId)).toHaveLength(sebelum);
  });

  it("changing a number while keeping a used type is fine", async () => {
    await buatSumber(db, a.organisasiId, "s1", jenisA.kunci);
    const hasil = await simpanTetapanTempah(db, {
      organisasiId: a.organisasiId,
      aktorId: a.pentadbirId,
      data: { ...a.tetapan, hariKeHadapan: a.tetapan.hariKeHadapan + 1 },
    });
    expect(hasil.ok).toBe(true);
  });
});

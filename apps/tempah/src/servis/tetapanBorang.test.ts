// What the settings screen's server actions do, below the Next layer (R2, R3, R10, R12): the role is checked first, the
// form body is parsed, the existing services run, and the result is plain data. Types and limits are the test's own.

import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { sumber, tempahan } from "../db/skema";
import { dbUjianTempah } from "../db/ujian";
import { ISNIN, jam, SEKARANG, tetapanUjian, waktuKerja } from "../ujian/dasarTempahan";
import { tetapanTempahContoh } from "../ujian/fixture";
import { barisAudit, bilTempahan, type Persediaan, sediakanOrg } from "../ujian/servis";
import { senaraiSumber } from "./sumber";
import { buatTempahan } from "./tempahan";
import { bacaTetapanTempah } from "./tetapan";
import { simpanSumberDariBorang, simpanTetapanDariBorang, togolSumberDariBorang } from "./tetapanBorang";

const MASA_HAD = 30_000;
const had = { panjangLabelJenisMaks: 12, bilJenisMaks: 5 };
const jenisA = { kunci: "jenis-a", label: { ms: "Jenis A", en: "Type A" } };
const jenisB = { kunci: "jenis-b", label: { ms: "Jenis B", en: "Type B" } };
const TIADA_AKSES = { ok: false, ralat: [{ medan: "umum", kunci: "ralat.tiadaAkses" }] };

type Db = Awaited<ReturnType<typeof dbUjianTempah>>;
let db: Db;
let a: Persediaan;
let b: Persediaan;

beforeEach(async () => {
  db = await dbUjianTempah();
  const tetapan = tetapanTempahContoh({ ...tetapanUjian, jenisSumber: [jenisA, jenisB] });
  a = await sediakanOrg(db, "org-a", { zon: "UTC", waktuOperasi: waktuKerja, tetapan, bilSumber: 0 });
  b = await sediakanOrg(db, "org-b", { zon: "UTC", waktuOperasi: waktuKerja, tetapan, bilSumber: 1 });
});

/** The body a browser sends for the current settings of A, with `ganti` applied. */
function badanTetapan(ganti: Record<string, unknown> = {}): Record<string, unknown> {
  const t = a.tetapan;
  return {
    panjangSlotMinit: String(t.panjangSlotMinit),
    panjangMaksMinit: String(t.panjangMaksMinit),
    hariKeHadapan: String(t.hariKeHadapan),
    perluKelulusan: t.perluKelulusan,
    jenisKunci: t.jenisSumber.map((j) => j.kunci),
    jenisMs: t.jenisSumber.map((j) => j.label.ms),
    jenisEn: t.jenisSumber.map((j) => j.label.en),
    ...ganti,
  };
}

const simpanTetapan = (aktorId: string, mentah: unknown = badanTetapan()) =>
  simpanTetapanDariBorang(db, { organisasiId: a.organisasiId, aktorId, mentah, had, sekarang: SEKARANG });
const simpanSumber = (aktorId: string, mentah: unknown) =>
  simpanSumberDariBorang(db, { organisasiId: a.organisasiId, aktorId, mentah, sekarang: SEKARANG });
const togol = (aktorId: string, mentah: unknown) =>
  togolSumberDariBorang(db, { organisasiId: a.organisasiId, aktorId, mentah, sekarang: SEKARANG });

const borangSumber = (ganti: Record<string, unknown> = {}) => ({
  id: "",
  namaMs: "Makmal Sains",
  namaEn: "Science Lab",
  jenis: jenisA.kunci,
  kapasiti: "30",
  ...ganti,
});

async function ciptaSumberOk(ganti: Record<string, unknown> = {}): Promise<string> {
  const hasil = await simpanSumber(a.pentadbirId, borangSumber(ganti));
  if (!hasil.ok) throw new Error(`expected ok, got ${JSON.stringify(hasil.ralat)}`);
  return hasil.id;
}

describe("access: only a pentadbir manages settings and sumber", { timeout: MASA_HAD }, () => {
  it("staf, pengguna and a non-member get the translated access key from all three actions, and nothing is written", async () => {
    const sebelum = await barisAudit(db, a.organisasiId);
    const sumberSebelum = await senaraiSumber(db, { organisasiId: a.organisasiId, termasukTidakAktif: true });
    const id = await ciptaSumberOk();

    for (const aktorId of [a.stafId, a.penggunaId, b.pentadbirId, "tidak-wujud"]) {
      expect(await simpanTetapan(aktorId, badanTetapan({ hariKeHadapan: "1" }))).toEqual(TIADA_AKSES);
      expect(await simpanSumber(aktorId, borangSumber({ namaMs: "Lain" }))).toEqual(TIADA_AKSES);
      expect(await simpanSumber(aktorId, borangSumber({ id, namaMs: "Lain" }))).toEqual(TIADA_AKSES);
      expect(await togol(aktorId, { id, aktif: false })).toEqual(TIADA_AKSES);
    }

    expect(await bacaTetapanTempah(db, a.organisasiId)).toEqual(a.tetapan);
    const sesudah = await senaraiSumber(db, { organisasiId: a.organisasiId, termasukTidakAktif: true });
    expect(sesudah).toHaveLength(sumberSebelum.length + 1);
    expect(sesudah.find((s) => s.id === id)).toMatchObject({ nama_ms: "Makmal Sains", aktif: true });
    expect(await barisAudit(db, a.organisasiId)).toHaveLength(sebelum.length + 1); // only the create above
  });

  it("a role without access learns nothing from field errors either", async () => {
    expect(await simpanTetapan(a.stafId, badanTetapan({ panjangSlotMinit: "3.5" }))).toEqual(TIADA_AKSES);
    expect(await simpanTetapan(a.penggunaId, badanTetapan({ jenisMs: ["x".repeat(99), "B"] }))).toEqual(TIADA_AKSES);
    expect(await simpanSumber(a.stafId, { namaMs: "", kapasiti: "x" })).toEqual(TIADA_AKSES);
    expect(await togol(a.penggunaId, {})).toEqual(TIADA_AKSES);
  });
});

describe("simpanTetapanDariBorang", { timeout: MASA_HAD }, () => {
  it("saves a changed number from text, returns the saved settings and writes one audit entry", async () => {
    const baru = a.tetapan.hariKeHadapan + 1;
    const hasil = await simpanTetapan(a.pentadbirId, badanTetapan({ hariKeHadapan: ` ${baru} ` }));

    expect(hasil).toEqual({ ok: true, tetapan: { ...a.tetapan, hariKeHadapan: baru } });
    expect(await bacaTetapanTempah(db, a.organisasiId)).toEqual({ ...a.tetapan, hariKeHadapan: baru });
    const log = (await barisAudit(db, a.organisasiId)).filter((r) => r.tindakan === "tetapan.tempah.simpan");
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ aktor_id: a.pentadbirId });
  });

  it("saving the form as it was writes no audit entry", async () => {
    expect((await simpanTetapan(a.pentadbirId)).ok).toBe(true);
    expect(await barisAudit(db, a.organisasiId)).toHaveLength(0);
  });

  it("a new type row gets a derived key, which the result carries back", async () => {
    const hasil = await simpanTetapan(
      a.pentadbirId,
      badanTetapan({
        jenisKunci: [jenisA.kunci, jenisB.kunci, ""],
        jenisMs: [jenisA.label.ms, jenisB.label.ms, "Studio Seni"],
        jenisEn: [jenisA.label.en, jenisB.label.en, "Art Studio"],
      }),
    );
    const kunci = hasil.ok ? hasil.tetapan.jenisSumber.map((j) => j.kunci) : [];
    expect(kunci).toEqual([jenisA.kunci, jenisB.kunci, "studio-seni"]);
  });

  it("a malformed number is a field error under that field's key and nothing is saved", async () => {
    for (const buruk of ["", "3.5", "1e2", " 30x"]) {
      expect(await simpanTetapan(a.pentadbirId, badanTetapan({ hariKeHadapan: buruk }))).toEqual({
        ok: false,
        ralat: [{ medan: "hariKeHadapan", kunci: "ralat.tempah.tetapan.hariKeHadapan" }],
      });
    }
    expect(await bacaTetapanTempah(db, a.organisasiId)).toEqual(a.tetapan);
    expect(await barisAudit(db, a.organisasiId)).toHaveLength(0);
  });

  it("several mistakes come back together, each once", async () => {
    const hasil = await simpanTetapan(
      a.pentadbirId,
      badanTetapan({ panjangSlotMinit: "x", hariKeHadapan: "-1", jenisMs: ["", jenisB.label.ms] }),
    );
    expect(hasil.ok).toBe(false);
    const ralat = hasil.ok ? [] : hasil.ralat;
    const tanda = ralat.map((r) => `${r.medan}|${r.kunci}`);
    expect(new Set(tanda).size).toBe(tanda.length);
    expect(tanda).toEqual(
      expect.arrayContaining([
        "panjangSlotMinit|ralat.tempah.tetapan.panjangSlot",
        "hariKeHadapan|ralat.tempah.tetapan.hariKeHadapan",
        "jenisSumber.0.label.ms|ralat.tempah.tetapan.jenis",
      ]),
    );
  });

  it("a label over the form limit is refused with the limit as a value, together with the schema's own findings", async () => {
    const panjang = "x".repeat(had.panjangLabelJenisMaks + 1);
    const hasil = await simpanTetapan(
      a.pentadbirId,
      badanTetapan({ jenisMs: [panjang, jenisB.label.ms], hariKeHadapan: "z" }),
    );
    expect(hasil).toEqual({
      ok: false,
      ralat: [
        {
          medan: "jenisSumber.0.label.ms",
          kunci: "ralat.tempah.tetapan.jenisLabelPanjang",
          nilai: { had: had.panjangLabelJenisMaks },
        },
        { medan: "hariKeHadapan", kunci: "ralat.tempah.tetapan.hariKeHadapan" },
      ],
    });
    expect(await bacaTetapanTempah(db, a.organisasiId)).toEqual(a.tetapan);
  });

  it("removing a type that a sumber uses is a field error with the labels; renaming it is allowed", async () => {
    await ciptaSumberOk({ jenis: jenisB.kunci });
    const buang = await simpanTetapan(
      a.pentadbirId,
      badanTetapan({ jenisKunci: [jenisA.kunci], jenisMs: [jenisA.label.ms], jenisEn: [jenisA.label.en] }),
    );
    expect(buang).toEqual({
      ok: false,
      ralat: [
        {
          medan: "jenisSumber",
          kunci: "ralat.tempah.tetapan.jenisDigunakan",
          nilai: { kunci: jenisB.kunci, labelMs: jenisB.label.ms, labelEn: jenisB.label.en },
        },
      ],
    });

    const ubahNama = await simpanTetapan(
      a.pentadbirId,
      badanTetapan({ jenisMs: [jenisA.label.ms, "Nama lain"], jenisEn: [jenisA.label.en, "Other name"] }),
    );
    expect(ubahNama.ok).toBe(true);
  });
});

describe("simpanSumberDariBorang and togolSumberDariBorang", { timeout: MASA_HAD }, () => {
  it("creates a sumber from text, with both names, type and capacity, and audits it", async () => {
    const id = await ciptaSumberOk({ namaMs: "  Makmal Sains ", kapasiti: " 30 " });
    const [baris] = await senaraiSumber(db, { organisasiId: a.organisasiId });
    expect(baris).toMatchObject({
      id,
      nama_ms: "Makmal Sains",
      nama_en: "Science Lab",
      jenis: jenisA.kunci,
      kapasiti: 30,
      aktif: true,
    });
    const log = await barisAudit(db, a.organisasiId);
    expect(log.map((r) => r.tindakan)).toEqual(["sumber.cipta"]);
  });

  it("renames in both languages, changes the type and clears the capacity", async () => {
    const id = await ciptaSumberOk();
    const hasil = await simpanSumber(
      a.pentadbirId,
      borangSumber({ id, namaMs: "Bilik Seni", namaEn: "Art Room", jenis: jenisB.kunci, kapasiti: "" }),
    );
    expect(hasil).toEqual({ ok: true, id });
    const [baris] = await senaraiSumber(db, { organisasiId: a.organisasiId });
    expect(baris).toMatchObject({
      id,
      nama_ms: "Bilik Seni",
      nama_en: "Art Room",
      jenis: jenisB.kunci,
      kapasiti: null,
    });
    const log = await barisAudit(db, a.organisasiId);
    expect(log.map((r) => r.tindakan)).toEqual(["sumber.cipta", "sumber.kemaskini"]);
    expect(log[1]?.butiran).toMatchObject({
      daripada: { namaMs: "Makmal Sains", namaEn: "Science Lab", jenis: jenisA.kunci, kapasiti: 30 },
      kepada: { namaMs: "Bilik Seni", namaEn: "Art Room", jenis: jenisB.kunci, kapasiti: null },
    });
  });

  it("keeps a stored type that the settings no longer list when only the names change", async () => {
    const id = await ciptaSumberOk({ jenis: jenisB.kunci });
    // The type is removed from the list behind the service's back (as an older version of the settings could have).
    await db.update(sumber).set({ jenis: "jenis-lama" }).where(eq(sumber.id, id));
    const hasil = await simpanSumber(a.pentadbirId, borangSumber({ id, namaMs: "Nama baharu", jenis: "jenis-lama" }));
    expect(hasil.ok).toBe(true);
    const [baris] = await senaraiSumber(db, { organisasiId: a.organisasiId });
    expect(baris).toMatchObject({ nama_ms: "Nama baharu", jenis: "jenis-lama" });
  });

  it.each([
    [{ kapasiti: "0" }, "kapasiti", "ralat.tempah.sumber.kapasiti"],
    [{ kapasiti: "1e2" }, "kapasiti", "ralat.tempah.sumber.kapasiti"],
    [{ namaEn: "  " }, "nama", "ralat.tempah.sumber.nama"],
    [{ namaMs: "x".repeat(200) }, "nama", "ralat.tempah.sumber.nama"],
    [{ jenis: "tiada-jenis" }, "jenis", "ralat.tempah.sumber.jenis"],
    [{ jenis: "" }, "jenis", "ralat.tempah.sumber.jenis"],
  ])("refuses %j on the field %s", async (ganti, medan, kunci) => {
    expect(await simpanSumber(a.pentadbirId, borangSumber(ganti))).toEqual({ ok: false, ralat: [{ medan, kunci }] });
    expect(await senaraiSumber(db, { organisasiId: a.organisasiId, termasukTidakAktif: true })).toHaveLength(0);
  });

  it("a sumber of another organisation behaves as not found, for change and for toggle", async () => {
    const lain = b.sumberIds[0] ?? "";
    expect(await simpanSumber(a.pentadbirId, borangSumber({ id: lain }))).toEqual({
      ok: false,
      ralat: [{ medan: "umum", kunci: "ralat.tempah.tidakDijumpai" }],
    });
    expect(await togol(a.pentadbirId, { id: lain, aktif: false })).toEqual({
      ok: false,
      ralat: [{ medan: "umum", kunci: "ralat.tempah.tidakDijumpai" }],
    });
    expect((await senaraiSumber(db, { organisasiId: b.organisasiId })).map((s) => s.aktif)).toEqual([true]);
  });

  it("deactivates a sumber: gone from the active list, still listed with the inactive ones, its tempahan kept", async () => {
    const id = await ciptaSumberOk();
    const buat = await buatTempahan(db, {
      organisasiId: a.organisasiId,
      aktorId: a.stafId,
      sumberId: id,
      tarikh: ISNIN,
      mulaSlot: jam(10),
      tamatSlot: jam(11),
      sekarang: SEKARANG,
    });
    expect(buat.ok).toBe(true);

    expect(await togol(a.pentadbirId, { id, aktif: false })).toEqual({ ok: true, aktif: false });

    expect(await senaraiSumber(db, { organisasiId: a.organisasiId })).toEqual([]);
    const semua = await senaraiSumber(db, { organisasiId: a.organisasiId, termasukTidakAktif: true });
    expect(semua.map((s) => [s.id, s.aktif])).toEqual([[id, false]]);
    expect(await bilTempahan(db, a.organisasiId)).toBe(1);
    expect((await db.select().from(tempahan).where(eq(tempahan.sumber_id, id)))[0]?.status).toBe(
      a.tetapan.perluKelulusan ? "menunggu" : "diluluskan",
    );

    // Hidden from new bookings.
    const lagi = await buatTempahan(db, {
      organisasiId: a.organisasiId,
      aktorId: a.stafId,
      sumberId: id,
      tarikh: ISNIN,
      mulaSlot: jam(12),
      tamatSlot: jam(13),
      sekarang: SEKARANG,
    });
    expect(lagi).toMatchObject({ ok: false, ralat: "ralat.tempah.tidakDijumpai" });

    const log = (await barisAudit(db, a.organisasiId)).map((r) => r.tindakan);
    expect(log).toContain("sumber.nyahaktif");
  });

  it("reactivates it, and repeating a toggle changes nothing and adds no audit entry", async () => {
    const id = await ciptaSumberOk();
    await togol(a.pentadbirId, { id, aktif: false });
    const sebelum = (await barisAudit(db, a.organisasiId)).length;

    expect(await togol(a.pentadbirId, { id, aktif: false })).toEqual({ ok: true, aktif: false });
    expect(await barisAudit(db, a.organisasiId)).toHaveLength(sebelum);

    expect(await togol(a.pentadbirId, { id, aktif: true })).toEqual({ ok: true, aktif: true });
    expect((await senaraiSumber(db, { organisasiId: a.organisasiId })).map((s) => s.id)).toEqual([id]);
    expect((await barisAudit(db, a.organisasiId)).map((r) => r.tindakan)).toContain("sumber.aktif");
  });

  it("a malformed toggle body is refused as not found", async () => {
    for (const mentah of [{}, { id: "", aktif: true }, { id: "x" }, null]) {
      expect(await togol(a.pentadbirId, mentah)).toEqual({
        ok: false,
        ralat: [{ medan: "umum", kunci: "ralat.tempah.tidakDijumpai" }],
      });
    }
  });
});

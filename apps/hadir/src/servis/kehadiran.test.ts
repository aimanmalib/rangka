import { RalatAkses } from "@rangka/teras/pelayan";
import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import {
  acakTetap,
  barisKehadiran,
  daftar,
  KOD_ACAK,
  LEWAT_MINIT,
  PANJANG_SESI,
  sesiDaftar,
} from "../ujian/bantuDaftar";
import { batal, HARI_MS, HARI_TANDA, sesiManual, stafLain, tanda, tetapkanHari } from "../ujian/bantuManual";
import { orangBaru } from "../ujian/bantuProperti";
import { auditTindakan, bacaBaris, MINIT, salinanOrg, T } from "../ujian/bantuSesi";
import { type DuaOrganisasi, masukkanSesi, sediakanDuaOrganisasi } from "../ujian/fixture";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;
let p0: string;
let p1: string;
const SEKARANG = T + 2 * MINIT;

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
  p0 = d.a.pengguna[0];
  p1 = d.a.pengguna[1];
});

describe("tandaManual: permission order", () => {
  it("refuses a pengguna before any sesi is read: an unknown id is RalatAkses, not tidakDijumpai", async () => {
    await expect(
      tanda(db, d.a, { aktorId: p0, penggunaId: p1, sekarang: SEKARANG, sesiId: "tiada" }),
    ).rejects.toBeInstanceOf(RalatAkses);
    await expect(
      batal(db, d.a, { aktorId: p0, penggunaId: p1, sekarang: SEKARANG, sesiId: "tiada" }),
    ).rejects.toBeInstanceOf(RalatAkses);
  });

  it("refuses a user who is not a member of the organisation", async () => {
    await sesiManual(db, d.a);
    await expect(tanda(db, d.a, { aktorId: d.luar, penggunaId: p1, sekarang: SEKARANG })).rejects.toBeInstanceOf(
      RalatAkses,
    );
  });

  it("refuses a staf on another staf's sesi and writes nothing", async () => {
    await sesiManual(db, d.a);
    const lain = await stafLain(db, d);
    const sebelum = await salinanOrg(db, d.a.id);
    await expect(tanda(db, d.a, { aktorId: lain, penggunaId: p0, sekarang: SEKARANG })).rejects.toBeInstanceOf(
      RalatAkses,
    );
    await expect(batal(db, d.a, { aktorId: lain, penggunaId: p0, sekarang: SEKARANG })).rejects.toBeInstanceOf(
      RalatAkses,
    );
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
  });

  it("lets a pentadbir mark on a sesi opened by a staf", async () => {
    await sesiManual(db, d.a);
    const hasil = await tanda(db, d.a, { aktorId: d.a.pentadbir, penggunaId: p0, sekarang: SEKARANG });
    expect(hasil).toMatchObject({ ok: true, sudahHadir: false });
    const [baris] = await barisKehadiran(db, "s1");
    expect(baris).toMatchObject({ manual: true, ditanda_oleh: d.a.pentadbir });
  });

  it("treats a sesi id of another organisation as tidakDijumpai and leaves that organisation untouched", async () => {
    await masukkanSesi(db, { id: "sb", organisasiId: d.b.id, pembukaId: d.b.staf, mula: T });
    const sebelum = await salinanOrg(db, d.b.id);
    const hasil = await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: SEKARANG, sesiId: "sb" });
    expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.tidakDijumpai" });
    const batalan = await batal(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: SEKARANG, sesiId: "sb" });
    expect(batalan).toEqual({ ok: false, ralat: "ralat.hadir.tidakDijumpai" });
    expect(await salinanOrg(db, d.b.id)).toBe(sebelum);
  });
});

describe("tandaManual: the mark", () => {
  it("creates one manual row for an expected person and audits it with the marker as actor", async () => {
    await sesiManual(db, d.a);
    const hasil = await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: SEKARANG });
    expect(hasil).toEqual({ ok: true, sudahHadir: false, pada: SEKARANG, status: "hadir", dijangka: true });

    const baris = await barisKehadiran(db, "s1");
    expect(baris).toHaveLength(1);
    expect(baris[0]).toMatchObject({
      organisasi_id: d.a.id,
      pengguna_id: p0,
      pada: SEKARANG,
      dijangka: true,
      manual: true,
      ditanda_oleh: d.a.staf,
    });
    const audit = await auditTindakan(db, d.a.id, "kehadiran.manual");
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      aktor_id: d.a.staf,
      sasaran: `kehadiran:${baris[0]?.id}`,
      butiran: { sesiId: "s1", penggunaId: p0, dijangka: true, status: "hadir" },
    });
  });

  it("uses the check-in rule for status: lewat strictly after the threshold, also after close", async () => {
    await sesiManual(db, d.a, { jangkaan: [p0, p1] });
    const tepat = T + LEWAT_MINIT * MINIT;
    expect(await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: tepat })).toMatchObject({
      status: "hadir",
    });
    expect(await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p1, sekarang: tepat + 1 })).toMatchObject({
      status: "lewat",
    });
  });

  it("marks a member off the expected list as an extra (dijangka false)", async () => {
    await sesiManual(db, d.a);
    const hasil = await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p1, sekarang: SEKARANG });
    expect(hasil).toMatchObject({ ok: true, dijangka: false });
    expect((await barisKehadiran(db, "s1"))[0]).toMatchObject({ dijangka: false, manual: true });
  });

  it("refuses a person who is not a member, creating nothing", async () => {
    await sesiManual(db, d.a);
    const sebelum = await salinanOrg(db, d.a.id);
    const hasil = await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: d.luar, sekarang: SEKARANG });
    expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.manual.bukanAhli" });
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
  });

  it("answers sudahHadir for someone who checked in, leaving the first row untouched", async () => {
    await sesiManual(db, d.a);
    await daftar(db, d.a, { aktorId: p0, kod: KOD_ACAK, sekarang: T + 1000, acak: acakTetap });
    const [asal] = await barisKehadiran(db, "s1");
    const sebelum = await salinanOrg(db, d.a.id);
    const hasil = await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: SEKARANG });
    expect(hasil).toEqual({ ok: true, sudahHadir: true, pada: T + 1000 });
    expect(await barisKehadiran(db, "s1")).toEqual([asal]);
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
  });

  it("answers sudahHadir to a second manual mark", async () => {
    await sesiManual(db, d.a);
    await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: SEKARANG });
    const hasil = await tanda(db, d.a, { aktorId: d.a.pentadbir, penggunaId: p0, sekarang: SEKARANG + MINIT });
    expect(hasil).toEqual({ ok: true, sudahHadir: true, pada: SEKARANG });
    expect(await barisKehadiran(db, "s1")).toHaveLength(1);
    expect(await auditTindakan(db, d.a.id, "kehadiran.manual")).toHaveLength(1);
  });

  it("never writes a kod into the audit trail", async () => {
    await sesiManual(db, d.a);
    await daftar(db, d.a, { aktorId: p1, kod: KOD_ACAK, sekarang: T + 1000, acak: acakTetap });
    await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: SEKARANG });
    await batal(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: SEKARANG });
    const semua = JSON.stringify(await auditTindakan(db, d.a.id, "kehadiran.manual"));
    expect(semua).not.toContain(KOD_ACAK);
    expect(JSON.stringify(await auditTindakan(db, d.a.id, "kehadiran.batalManual"))).not.toContain(KOD_ACAK);
  });
});

describe("tandaManual: the window", () => {
  it("is not started: belumMula, nothing written", async () => {
    await sesiManual(db, d.a);
    const sebelum = await salinanOrg(db, d.a.id);
    const hasil = await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: T - 1 });
    expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.belumMula" });
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
  });

  it("accepts after a manual close inside the window and refuses one millisecond past it", async () => {
    const tamat = T + 20 * MINIT;
    await sesiManual(db, d.a, { tamat });
    const akhir = tamat + HARI_TANDA * HARI_MS;
    expect(await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: akhir })).toMatchObject({
      ok: true,
      sudahHadir: false,
      status: "lewat",
    });
    expect(await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p1, sekarang: akhir + 1 })).toEqual({
      ok: false,
      ralat: "ralat.hadir.manual.sudahLepas",
    });
    expect(await barisKehadiran(db, "s1")).toHaveLength(1);
  });

  it("closes an open sesi past its length lazily, measuring the window from the planned end", async () => {
    await sesiManual(db, d.a);
    const rancangan = T + PANJANG_SESI * MINIT;
    const hasil = await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: rancangan + MINIT });
    expect(hasil).toMatchObject({ ok: true, sudahHadir: false });
    expect(await bacaBaris(db, "s1")).toMatchObject({ status: "ditutup", tamat: rancangan });
    const tutup = await auditTindakan(db, d.a.id, "sesi.tutup");
    expect(tutup).toHaveLength(1);
    expect(tutup[0]).toMatchObject({ aktor_id: null, butiran: { sebab: "tamat" } });
  });

  it("commits the lazy close even when the mark is then refused as too late", async () => {
    await sesiManual(db, d.a);
    const lewatTempoh = T + PANJANG_SESI * MINIT + HARI_TANDA * HARI_MS + 1;
    const hasil = await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: lewatTempoh });
    expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.manual.sudahLepas" });
    expect(await bacaBaris(db, "s1")).toMatchObject({ status: "ditutup", tamat: T + PANJANG_SESI * MINIT });
    expect(await barisKehadiran(db, "s1")).toHaveLength(0);
  });

  it("reads hariTandaManual at call time, not from the sesi", async () => {
    const tamat = T + 20 * MINIT;
    await sesiManual(db, d.a, { tamat });
    const sekarang = tamat + HARI_MS;
    await tetapkanHari(db, d.a.id, 0);
    expect(await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang })).toEqual({
      ok: false,
      ralat: "ralat.hadir.manual.sudahLepas",
    });
    await tetapkanHari(db, d.a.id, HARI_TANDA);
    expect(await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang })).toMatchObject({ ok: true });
  });
});

describe("batalManual", () => {
  it("deletes a manual mark, audits it, and allows a new mark afterwards", async () => {
    await sesiManual(db, d.a);
    await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: SEKARANG });
    const [asal] = await barisKehadiran(db, "s1");

    expect(await batal(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: SEKARANG + MINIT })).toEqual({
      ok: true,
    });
    expect(await barisKehadiran(db, "s1")).toHaveLength(0);
    const audit = await auditTindakan(db, d.a.id, "kehadiran.batalManual");
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      aktor_id: d.a.staf,
      sasaran: `kehadiran:${asal?.id}`,
      butiran: { sesiId: "s1", penggunaId: p0 },
    });
    expect(await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: SEKARANG + 2 * MINIT })).toMatchObject({
      ok: true,
      sudahHadir: false,
    });
  });

  it("refuses to undo a self check-in: tidakWujud, the row stays, nothing is audited", async () => {
    await sesiManual(db, d.a);
    await daftar(db, d.a, { aktorId: p0, kod: KOD_ACAK, sekarang: T + 1000, acak: acakTetap });
    const sebelum = await salinanOrg(db, d.a.id);
    const hasil = await batal(db, d.a, { aktorId: d.a.pentadbir, penggunaId: p0, sekarang: SEKARANG });
    expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.manual.tidakWujud" });
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
    expect(await barisKehadiran(db, "s1")).toHaveLength(1);
  });

  it("answers tidakWujud when nobody was marked", async () => {
    await sesiManual(db, d.a);
    expect(await batal(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: SEKARANG })).toEqual({
      ok: false,
      ralat: "ralat.hadir.manual.tidakWujud",
    });
  });

  it("follows the same window: too late and not started are refused, a manual mark stays", async () => {
    const tamat = T + 20 * MINIT;
    await sesiManual(db, d.a, { tamat });
    await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: tamat });
    const lewat = await batal(db, d.a, {
      aktorId: d.a.staf,
      penggunaId: p0,
      sekarang: tamat + HARI_TANDA * HARI_MS + 1,
    });
    expect(lewat).toEqual({ ok: false, ralat: "ralat.hadir.manual.sudahLepas" });
    expect(await barisKehadiran(db, "s1")).toHaveLength(1);

    await sesiDaftar(db, d.a, { id: "s2", mula: T + 5 * HARI_MS });
    const belum = await batal(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: T, sesiId: "s2" });
    expect(belum).toEqual({ ok: false, ralat: "ralat.hadir.belumMula" });
  });

  it("is not available to a pengguna or a staf who did not open the sesi, and a non-member", async () => {
    await sesiManual(db, d.a);
    await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: p0, sekarang: SEKARANG });
    const lain = await orangBaru(db, d.a.id, "staf-dua", "staf");
    for (const aktorId of [p1, lain, d.luar]) {
      await expect(batal(db, d.a, { aktorId, penggunaId: p0, sekarang: SEKARANG })).rejects.toBeInstanceOf(RalatAkses);
    }
    expect(await barisKehadiran(db, "s1")).toHaveLength(1);
  });
});

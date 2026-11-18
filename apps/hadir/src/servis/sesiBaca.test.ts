import { RalatAkses } from "@rangka/teras/pelayan";
import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import { auditTindakan, bacaBaris, bukaOk, MINIT, PANJANG, salinanOrg, T } from "../ujian/bantuSesi";
import { type DuaOrganisasi, sediakanDuaOrganisasi } from "../ujian/fixture";
import { bacaSesi, senaraiSesi } from "./sesiBaca";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
});

const senarai = (sekarang: number, ganti: Partial<Parameters<typeof senaraiSesi>[1]> = {}) =>
  senaraiSesi(db, { organisasiId: d.a.id, aktorId: d.a.staf, sekarang, ...ganti });

const baca = (sesiId: string, sekarang: number, organisasiId = d.a.id, aktorId = d.a.staf) =>
  bacaSesi(db, { organisasiId, aktorId, sesiId, sekarang });

describe("senaraiSesi", () => {
  it("lists newest mula first with state, expected count and no other organisation's sesi", async () => {
    const [p1] = d.a.pengguna;
    const s1 = await bukaOk(db, d.a, { id: "s1", sekarang: T, jangkaan: { peranan: ["pengguna"] } });
    const s2 = await bukaOk(db, d.a, { id: "s2", sekarang: T + 10 * MINIT, jangkaan: { pengguna: [p1] } });
    const s3 = await bukaOk(db, d.a, { id: "s3", sekarang: T + 20 * MINIT, jangkaan: { pengguna: [] } });
    await bukaOk(db, d.b, { id: "milik-b", sekarang: T + 30 * MINIT });

    const baris = await senarai(T + 25 * MINIT);
    expect(baris.map((b) => b.id)).toEqual([s3.id, s2.id, s1.id]);
    expect(baris.map((b) => b.bilJangkaan)).toEqual([0, 1, 2]);
    expect(baris.map((b) => b.keadaan.jenis)).toEqual(["dibuka", "dibuka", "dibuka"]);
    expect(baris[0]).toMatchObject({ tajuk: s3.tajuk, jenis: s3.jenis, pembuka_id: d.a.staf, mula: s3.mula });
    expect(baris[0]).toMatchObject({ panjang_minit: PANJANG, tamat: null });
  });

  it("breaks a tie on mula by id, newest first", async () => {
    await bukaOk(db, d.a, { id: "a-sesi" });
    await bukaOk(db, d.a, { id: "b-sesi" });
    expect((await senarai(T)).map((b) => b.id)).toEqual(["b-sesi", "a-sesi"]);
  });

  it("sweeps expired sesi first, so they read as closed with the planned end", async () => {
    await bukaOk(db, d.a, { id: "s1", sekarang: T });
    await bukaOk(db, d.a, { id: "s2", sekarang: T + 10 * MINIT });
    await bukaOk(db, d.a, { id: "s3", sekarang: T + 20 * MINIT });

    const baris = await senarai(T + 45 * MINIT);
    expect(baris.map((b) => b.keadaan.jenis)).toEqual(["dibuka", "ditutup", "ditutup"]);
    expect(baris[2]).toMatchObject({ status: "ditutup", tamat: T + PANJANG * MINIT });
    expect(baris[1]).toMatchObject({ status: "ditutup", tamat: T + (10 + PANJANG) * MINIT });
    expect(await bacaBaris(db, "s1")).toMatchObject({ status: "ditutup" });
    const rekod = await auditTindakan(db, d.a.id, "sesi.tutup");
    expect(rekod.map((r) => r.butiran)).toEqual([{ sebab: "tamat" }, { sebab: "tamat" }]);
    expect(rekod.map((r) => r.aktor_id)).toEqual([null, null]);
  });

  it("filters by status and limits the rows", async () => {
    await bukaOk(db, d.a, { id: "s1", sekarang: T });
    await bukaOk(db, d.a, { id: "s2", sekarang: T + 10 * MINIT });
    await bukaOk(db, d.a, { id: "s3", sekarang: T + 20 * MINIT });
    const sekarang = T + 45 * MINIT;
    expect((await senarai(sekarang, { status: "dibuka" })).map((b) => b.id)).toEqual(["s3"]);
    expect((await senarai(sekarang, { status: "ditutup" })).map((b) => b.id)).toEqual(["s2", "s1"]);
    expect((await senarai(sekarang, { had: 2 })).map((b) => b.id)).toEqual(["s3", "s2"]);
  });

  it("does not sweep another organisation", async () => {
    await bukaOk(db, d.b, { id: "milik-b" });
    const sebelum = await salinanOrg(db, d.b.id);
    expect(await senarai(T + 500 * MINIT)).toEqual([]);
    expect(await salinanOrg(db, d.b.id)).toBe(sebelum);
  });

  it("is empty for an organisation with no sesi, and refuses a non-member", async () => {
    expect(await senarai(T)).toEqual([]);
    await expect(senarai(T, { aktorId: d.luar })).rejects.toBeInstanceOf(RalatAkses);
    await expect(senarai(T, { aktorId: d.b.pentadbir })).rejects.toBeInstanceOf(RalatAkses);
  });
});

describe("bacaSesi", () => {
  it("returns the row, the effective state and the sorted expected ids", async () => {
    const sesi = await bukaOk(db, d.a, { jangkaan: { peranan: ["pengguna"] } });
    const hasil = await baca(sesi.id, T + MINIT);
    expect(hasil.ok && hasil.sesi).toEqual({ ...sesi, keadaan: { jenis: "dibuka" } });
    expect(hasil.ok && hasil.jangkaan).toEqual([...d.a.pengguna].sort());
  });

  it("reports an expired sesi as closed without writing, and a sesi not started as belumMula", async () => {
    const sesi = await bukaOk(db, d.a);
    const sebelum = await salinanOrg(db, d.a.id);
    const luput = await baca(sesi.id, T + PANJANG * MINIT);
    expect(luput.ok && luput.sesi).toMatchObject({ status: "dibuka", keadaan: { jenis: "ditutup", sebab: "tamat" } });
    const belum = await baca(sesi.id, T - 1);
    expect(belum.ok && belum.sesi.keadaan).toEqual({ jenis: "ditutup", sebab: "belumMula" });
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
  });

  it("is not found for an unknown id and for an id of another organisation", async () => {
    const lain = await bukaOk(db, d.b, { jangkaan: { peranan: ["pengguna"] } });
    const sebelumB = await salinanOrg(db, d.b.id);
    const tiada = { ok: false, ralat: "ralat.hadir.tidakDijumpai" };
    expect(await baca("tidak-wujud", T)).toEqual(tiada);
    expect(await baca(lain.id, T)).toEqual(tiada);
    expect(await salinanOrg(db, d.b.id)).toBe(sebelumB);
    // The same id is found by its own organisation.
    expect((await baca(lain.id, T, d.b.id, d.b.staf)).ok).toBe(true);
  });

  it("refuses a non-member", async () => {
    const sesi = await bukaOk(db, d.a);
    await expect(baca(sesi.id, T, d.a.id, d.luar)).rejects.toBeInstanceOf(RalatAkses);
    await expect(baca(sesi.id, T, d.a.id, d.b.pentadbir)).rejects.toBeInstanceOf(RalatAkses);
  });
});

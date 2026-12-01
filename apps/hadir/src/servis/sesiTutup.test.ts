import { RalatAkses, skema } from "@rangka/teras/pelayan";
import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import {
  auditTindakan,
  bacaBaris,
  bilKehadiran,
  bilKod,
  bukaOk,
  MINIT,
  masukKehadiran,
  masukKod,
  PANJANG,
  salinanOrg,
  T,
} from "../ujian/bantuSesi";
import { type DuaOrganisasi, sediakanDuaOrganisasi } from "../ujian/fixture";
import { tutupSesi } from "./sesi";
import { bacaSesi } from "./sesiBaca";
import { tutupLuput } from "./sesiTutup";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
});

const TAMAT_RANCANGAN = T + PANJANG * MINIT;

const tutup = (sesiId: string, sekarang: number, aktorId = d.a.staf, organisasiId = d.a.id) =>
  tutupSesi(db, { organisasiId, aktorId, sesiId, sekarang });

describe("tutupSesi", () => {
  it("closes by hand: tamat, codes erased, kehadiran kept, one audit entry", async () => {
    const sesi = await bukaOk(db, d.a, { jangkaan: { peranan: ["pengguna"] } });
    const lain = await bukaOk(db, d.a, { id: "lain" });
    await masukKod(db, sesi, 0);
    await masukKod(db, sesi, 1);
    await masukKod(db, lain, 0);
    await masukKehadiran(db, sesi, d.a.pengguna[0]);
    const sekarang = T + 5 * MINIT;

    const hasil = await tutup(sesi.id, sekarang);
    expect(hasil.ok && hasil.sesi).toMatchObject({ id: sesi.id, status: "ditutup", tamat: sekarang });
    expect(await bacaBaris(db, sesi.id)).toMatchObject({ status: "ditutup", tamat: sekarang });
    expect(await bilKod(db, sesi.id)).toBe(0);
    expect(await bilKod(db, lain.id)).toBe(1);
    expect(await bilKehadiran(db, sesi.id)).toBe(1);

    const rekod = await auditTindakan(db, d.a.id, "sesi.tutup");
    expect(rekod).toHaveLength(1);
    expect(rekod[0]).toMatchObject({ aktor_id: d.a.staf, sasaran: `sesi:${sesi.id}`, butiran: { sebab: "manual" } });
  });

  it("closes one millisecond before the planned end", async () => {
    const sesi = await bukaOk(db, d.a);
    const hasil = await tutup(sesi.id, TAMAT_RANCANGAN - 1);
    expect(hasil.ok && hasil.sesi.tamat).toBe(TAMAT_RANCANGAN - 1);
  });

  it("closing before mula writes tamat = mula", async () => {
    const sesi = await bukaOk(db, d.a);
    const hasil = await tutup(sesi.id, T - 10 * MINIT);
    expect(hasil.ok && hasil.sesi.tamat).toBe(T);
    expect(await bacaBaris(db, sesi.id)).toMatchObject({ status: "ditutup", tamat: T });
  });

  it("a second close returns sesiDitutup and changes nothing", async () => {
    const sesi = await bukaOk(db, d.a);
    await tutup(sesi.id, T + MINIT);
    const sebelum = await salinanOrg(db, d.a.id);
    expect(await tutup(sesi.id, T + 2 * MINIT)).toEqual({ ok: false, ralat: "ralat.hadir.sesiDitutup" });
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
    expect(await auditTindakan(db, d.a.id, "sesi.tutup")).toHaveLength(1);
  });

  it("an expired sesi is closed lazily with tamat = mula + panjang and the reason tamat", async () => {
    const sesi = await bukaOk(db, d.a);
    await masukKod(db, sesi);
    for (const lewat of [0, 5 * MINIT]) {
      // Exactly at the planned end counts as expired; the first call sweeps, the second finds it closed already.
      const hasil = await tutup(sesi.id, TAMAT_RANCANGAN + lewat);
      expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.sesiDitutup" });
    }
    expect(await bacaBaris(db, sesi.id)).toMatchObject({ status: "ditutup", tamat: TAMAT_RANCANGAN });
    expect(await bilKod(db, sesi.id)).toBe(0);
    const rekod = await auditTindakan(db, d.a.id, "sesi.tutup");
    expect(rekod).toHaveLength(1);
    expect(rekod[0]).toMatchObject({ aktor_id: null, sasaran: `sesi:${sesi.id}`, butiran: { sebab: "tamat" } });
  });

  it("is not found for an unknown id and for an id of another organisation, leaving that organisation untouched", async () => {
    const lain = await bukaOk(db, d.b, { jangkaan: { peranan: ["pengguna"] } });
    await masukKod(db, lain);
    await masukKehadiran(db, lain, d.b.pengguna[0]);
    const sebelumB = await salinanOrg(db, d.b.id);
    const sebelumA = await salinanOrg(db, d.a.id);

    const tiada = { ok: false, ralat: "ralat.hadir.tidakDijumpai" };
    expect(await tutup("tidak-wujud", T)).toEqual(tiada);
    expect(await tutup(lain.id, T + MINIT)).toEqual(tiada);
    expect(await tutup(lain.id, TAMAT_RANCANGAN + MINIT)).toEqual(tiada);
    expect(await salinanOrg(db, d.b.id)).toBe(sebelumB);
    expect(await salinanOrg(db, d.a.id)).toBe(sebelumA);
  });

  it("refuses a non-member with RalatAkses and writes nothing", async () => {
    const sesi = await bukaOk(db, d.a);
    await masukKod(db, sesi);
    const sebelum = await salinanOrg(db, d.a.id);
    for (const aktorId of [d.luar, d.b.pentadbir]) {
      await expect(tutup(sesi.id, T + MINIT, aktorId)).rejects.toBeInstanceOf(RalatAkses);
    }
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
  });
});

describe("tutupLuput", () => {
  it("stays open one millisecond before the planned end and closes exactly at it", async () => {
    const sesi = await bukaOk(db, d.a);
    await masukKod(db, sesi);
    expect(await tutupLuput(db, d.a.id, TAMAT_RANCANGAN - 1)).toBe(0);
    expect(await bacaBaris(db, sesi.id)).toMatchObject({ status: "dibuka", tamat: null });
    expect(await bilKod(db, sesi.id)).toBe(1);

    expect(await tutupLuput(db, d.a.id, TAMAT_RANCANGAN)).toBe(1);
    expect(await bacaBaris(db, sesi.id)).toMatchObject({ status: "ditutup", tamat: TAMAT_RANCANGAN });
    expect(await bilKod(db, sesi.id)).toBe(0);
  });

  it("writes the planned end, not the time of the sweep, with no actor and the reason tamat, once", async () => {
    const sesi = await bukaOk(db, d.a);
    expect(await tutupLuput(db, d.a.id, TAMAT_RANCANGAN + 600 * MINIT)).toBe(1);
    expect(await bacaBaris(db, sesi.id)).toMatchObject({ tamat: TAMAT_RANCANGAN });
    expect(await tutupLuput(db, d.a.id, TAMAT_RANCANGAN + 700 * MINIT)).toBe(0);
    const rekod = await auditTindakan(db, d.a.id, "sesi.tutup");
    expect(rekod).toHaveLength(1);
    expect(rekod[0]).toMatchObject({ aktor_id: null, butiran: { sebab: "tamat" } });
  });

  it("closes only the given organisation, with its own codes, and leaves the other byte-identical", async () => {
    const a = await bukaOk(db, d.a);
    const b = await bukaOk(db, d.b);
    await masukKod(db, a);
    await masukKod(db, b);
    const sebelumB = await salinanOrg(db, d.b.id);

    expect(await tutupLuput(db, d.a.id, TAMAT_RANCANGAN + MINIT)).toBe(1);
    expect(await bacaBaris(db, a.id)).toMatchObject({ status: "ditutup" });
    expect(await salinanOrg(db, d.b.id)).toBe(sebelumB);
    expect(await bacaBaris(db, b.id)).toMatchObject({ status: "dibuka", tamat: null });
  });

  it("leaves closed sesi and sesi not yet started alone, and counts only what it closed", async () => {
    const tutupDulu = await bukaOk(db, d.a, { id: "ditutup" });
    await tutup(tutupDulu.id, T + MINIT);
    const belum = await bukaOk(db, d.a, { id: "belum", sekarang: TAMAT_RANCANGAN + 10 * MINIT });
    const luput = await bukaOk(db, d.a, { id: "luput" });

    // The clock is behind the third sesi's mula: it has not started, so it cannot be expired.
    expect(await tutupLuput(db, d.a.id, TAMAT_RANCANGAN + MINIT)).toBe(1);
    expect(await bacaBaris(db, tutupDulu.id)).toMatchObject({ tamat: T + MINIT });
    expect(await bacaBaris(db, belum.id)).toMatchObject({ status: "dibuka" });
    expect(await bacaBaris(db, luput.id)).toMatchObject({ status: "ditutup", tamat: TAMAT_RANCANGAN });
    expect(await auditTindakan(db, d.a.id, "sesi.tutup")).toHaveLength(2);
  });

  it("J9: closes nothing for a demo template (a demo_templat row), however late, and still closes an ordinary organisation", async () => {
    const templat = await bukaOk(db, d.a);
    const biasa = await bukaOk(db, d.b);
    await db.insert(skema.demoTemplat).values({ aplikasi: "hadir", organisasi_id: d.a.id, disemai_pada: T });
    const sebelum = await salinanOrg(db, d.a.id);

    expect(await tutupLuput(db, d.a.id, TAMAT_RANCANGAN + 600 * MINIT)).toBe(0);
    expect(await bacaBaris(db, templat.id)).toMatchObject({ status: "dibuka", tamat: null });
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
    expect(await auditTindakan(db, d.a.id, "sesi.tutup")).toHaveLength(0);

    expect(await tutupLuput(db, d.b.id, TAMAT_RANCANGAN + 600 * MINIT)).toBe(1);
    expect(await bacaBaris(db, biasa.id)).toMatchObject({ status: "ditutup", tamat: TAMAT_RANCANGAN });
  });

  it("a sesi opened and then read as expired through bacaSesi stays stored open until swept", async () => {
    const sesi = await bukaOk(db, d.a);
    const baca = await bacaSesi(db, {
      organisasiId: d.a.id,
      aktorId: d.a.staf,
      sesiId: sesi.id,
      sekarang: TAMAT_RANCANGAN,
    });
    expect(baca.ok && baca.sesi).toMatchObject({ status: "dibuka", keadaan: { jenis: "ditutup", sebab: "tamat" } });
    expect(await auditTindakan(db, d.a.id, "sesi.tutup")).toHaveLength(0);
  });
});

// Check-in service, part 2: the wrong-code limit, refusals before any insert, tenancy, access, busy, audit hygiene.
import { RalatAkses, senaraiAudit } from "@rangka/teras/pelayan";
import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import { daftarMasuk } from "../servis/daftarMasuk";
import { tutupSesi } from "../servis/sesi";
import {
  acakTerlarang,
  bacaCubaan,
  barisKehadiran,
  bilCubaan,
  daftar,
  HAD_SALAH,
  KOD_ACAK,
  KOD_LAIN,
  KOD_SALAH,
  kodTersimpan,
  PANJANG_SESI,
  SAAT_KUNCI,
  sesiDaftar,
  setelanDaftar,
  taruhKod,
} from "../ujian/bantuDaftar";
import { auditTindakan, bacaBaris, bilKod, MINIT, salinanOrg, T } from "../ujian/bantuSesi";
import { type DuaOrganisasi, sediakanDuaOrganisasi } from "../ujian/fixture";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;
let p0: string;

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
  p0 = d.a.pengguna[0];
});

const SEKARANG = T + 1000;

/** `HAD_SALAH` wrong codes in a row by `aktorId` at one instant; returns the last result. */
async function salahSampaiHad(aktorId: string, sesiId = "s1") {
  let hasil = await daftar(db, d.a, { sesiId, aktorId, kod: KOD_SALAH, sekarang: SEKARANG });
  for (let i = 1; i < HAD_SALAH; i++) {
    hasil = await daftar(db, d.a, { sesiId, aktorId, kod: KOD_SALAH, sekarang: SEKARANG });
  }
  return hasil;
}

describe("daftarMasuk: wrong-code limit (R8)", () => {
  it("locks at the limit, writes one `hadir.kunci` entry, and refuses a correct kod without reading the code source", async () => {
    const sesi = await sesiDaftar(db, d.a);
    // The attempt that reaches the limit is itself answered as a wrong code (as the reference model says).
    expect(await salahSampaiHad(p0)).toEqual({ ok: false, ralat: "ralat.hadir.kodSalah" });
    expect(await bacaCubaan(db, "s1", p0)).toMatchObject({
      bil: sesi.had_salah,
      kunci_hingga: SEKARANG + sesi.saat_kunci * 1000,
    });

    // 40 s later is a fresh window (30 s), still inside the 60 s lockout.
    const dalam = SEKARANG + 40_000;
    const sebelumKod = await kodTersimpan(db, "s1");
    const betul = await daftar(db, d.a, { aktorId: p0, kod: KOD_ACAK, sekarang: dalam, acak: acakTerlarang });
    const salah = await daftar(db, d.a, { aktorId: p0, kod: KOD_SALAH, sekarang: dalam, acak: acakTerlarang });
    expect(betul).toEqual({ ok: false, ralat: "ralat.hadir.terkunci", param: { saat: SAAT_KUNCI - 40 } });
    expect(salah).toEqual(betul);
    expect(await kodTersimpan(db, "s1")).toEqual(sebelumKod);
    expect(await barisKehadiran(db, "s1")).toHaveLength(0);
    expect((await bacaCubaan(db, "s1", p0))?.bil).toBe(sesi.had_salah);

    const kunci = await auditTindakan(db, d.a.id, "hadir.kunci");
    expect(kunci).toHaveLength(1);
    expect(kunci[0]).toMatchObject({ aktor_id: p0, sasaran: "sesi:s1" });
  });

  it("lets the person try again once the lockout has ended, and erases the counter on success", async () => {
    await sesiDaftar(db, d.a);
    await salahSampaiHad(p0);
    const tamatKunci = SEKARANG + SAAT_KUNCI * 1000;

    const sebelum = await daftar(db, d.a, {
      aktorId: p0,
      kod: KOD_ACAK,
      sekarang: tamatKunci - 1,
      acak: acakTerlarang,
    });
    expect(sebelum).toMatchObject({ ok: false, ralat: "ralat.hadir.terkunci", param: { saat: 1 } });

    // At the end instant the lockout is over: a wrong kod counts from 0 again (and creates the fresh window).
    const salah = await daftar(db, d.a, { aktorId: p0, kod: KOD_SALAH, sekarang: tamatKunci, acak: () => 87_654_321 });
    expect(salah).toMatchObject({ ok: false, ralat: "ralat.hadir.kodSalah" });
    expect(await bacaCubaan(db, "s1", p0)).toMatchObject({ bil: 1, kunci_hingga: null });

    const lagi = await daftar(db, d.a, { aktorId: p0, kod: KOD_LAIN, sekarang: tamatKunci + 1 });
    expect(lagi).toMatchObject({ ok: true, sudahHadir: false });
    expect(await bacaCubaan(db, "s1", p0)).toBeUndefined();
    expect(await auditTindakan(db, d.a.id, "hadir.kunci")).toHaveLength(1);
  });

  it("does not affect another person or another sesi", async () => {
    await sesiDaftar(db, d.a);
    const lain = await sesiDaftar(db, d.a, { id: "s2" });
    await taruhKod(db, lain, 0, KOD_LAIN);
    await salahSampaiHad(p0);

    const orangLain = await daftar(db, d.a, { aktorId: d.a.pengguna[1], kod: KOD_ACAK, sekarang: SEKARANG });
    const sesiLain = await daftar(db, d.a, { sesiId: "s2", aktorId: p0, kod: KOD_LAIN, sekarang: SEKARANG });
    expect(orangLain).toMatchObject({ ok: true });
    expect(sesiLain).toMatchObject({ ok: true });
    expect(await bacaCubaan(db, "s2", p0)).toBeUndefined();
  });
});

describe("daftarMasuk: refusals before any insert", () => {
  it("refuses a manually closed sesi: no row, no counter, no code", async () => {
    await sesiDaftar(db, d.a);
    await tutupSesi(db, { organisasiId: d.a.id, aktorId: d.a.staf, sesiId: "s1", sekarang: SEKARANG });
    const hasil = await daftar(db, d.a, { aktorId: p0, kod: KOD_ACAK, sekarang: SEKARANG + 1000, acak: acakTerlarang });
    expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.sesiDitutup" });
    expect(await barisKehadiran(db, "s1")).toHaveLength(0);
    expect(await bilCubaan(db, "s1")).toBe(0);
    expect(await bilKod(db, "s1")).toBe(0);
  });

  it("closes an expired sesi lazily (planned end, codes erased, one audit) and refuses", async () => {
    const sesi = await sesiDaftar(db, d.a);
    await taruhKod(db, sesi, 0, KOD_ACAK);
    const sesudah = T + PANJANG_SESI * MINIT;
    for (let i = 0; i < 2; i++) {
      const hasil = await daftar(db, d.a, { aktorId: p0, kod: KOD_ACAK, sekarang: sesudah + i, acak: acakTerlarang });
      expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.sesiDitutup" });
    }
    expect(await bacaBaris(db, "s1")).toMatchObject({ status: "ditutup", tamat: sesudah });
    expect(await bilKod(db, "s1")).toBe(0);
    expect(await barisKehadiran(db, "s1")).toHaveLength(0);
    expect(await bilCubaan(db, "s1")).toBe(0);
    const tutup = await auditTindakan(db, d.a.id, "sesi.tutup");
    expect(tutup).toHaveLength(1);
    expect(tutup[0]).toMatchObject({ aktor_id: null, butiran: { sebab: "tamat" } });
  });

  it("refuses a sesi that has not started, and creates nothing", async () => {
    await sesiDaftar(db, d.a);
    const hasil = await daftar(db, d.a, { aktorId: p0, kod: KOD_ACAK, sekarang: T - 1, acak: acakTerlarang });
    expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.belumMula" });
    expect(await bilKod(db, "s1")).toBe(0);
    expect(await bilCubaan(db, "s1")).toBe(0);
    expect(await bacaBaris(db, "s1")).toMatchObject({ status: "dibuka", tamat: null });
  });

  it("answers `tidakDijumpai` for an unknown id", async () => {
    const hasil = await daftar(db, d.a, { sesiId: "tiada", aktorId: p0, kod: KOD_ACAK, sekarang: SEKARANG });
    expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.tidakDijumpai" });
  });
});

describe("daftarMasuk: tenancy and access", () => {
  it("treats another organisation's sesi id as not found and leaves both organisations unchanged", async () => {
    await sesiDaftar(db, d.a);
    await sesiDaftar(db, d.b, { id: "sb", jangkaan: [d.b.pengguna[0]] });
    const a0 = await salinanOrg(db, d.a.id);
    const b0 = await salinanOrg(db, d.b.id);
    const hasil = await daftar(db, d.b, { sesiId: "s1", aktorId: d.b.pengguna[0], kod: KOD_ACAK, sekarang: SEKARANG });
    expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.tidakDijumpai" });
    expect(await salinanOrg(db, d.a.id)).toBe(a0);
    expect(await salinanOrg(db, d.b.id)).toBe(b0);
  });

  it("refuses a non-member with RalatAkses and writes nothing", async () => {
    await sesiDaftar(db, d.a);
    const a0 = await salinanOrg(db, d.a.id);
    for (const aktorId of [d.luar, d.b.pengguna[0]]) {
      await expect(daftar(db, d.a, { aktorId, kod: KOD_ACAK, sekarang: SEKARANG })).rejects.toBeInstanceOf(RalatAkses);
    }
    expect(await salinanOrg(db, d.a.id)).toBe(a0);
  });
});

describe("daftarMasuk: busy database", () => {
  const transaksiGagal = (ralat: Error) => ({ transaction: () => Promise.reject(ralat) }) as unknown as typeof db;
  const param = { organisasiId: "org-a", aktorId: "x", sesiId: "s1", kod: KOD_ACAK, sekarang: SEKARANG };

  it("maps SQLITE_BUSY to `sibuk` and rethrows any other error", async () => {
    const sibuk = Object.assign(new Error("database is locked"), { code: "SQLITE_BUSY" });
    expect(await daftarMasuk(transaksiGagal(new Error("wrapped", { cause: sibuk })), param)).toEqual({
      ok: false,
      ralat: "ralat.hadir.sibuk",
    });
    await expect(daftarMasuk(transaksiGagal(new Error("disk full")), param)).rejects.toThrow("disk full");
  });
});

describe("daftarMasuk: audit never holds a kod", () => {
  it("has no stored or typed kod in any `butiran` or `sasaran`", async () => {
    await sesiDaftar(db, d.a, { setelan: setelanDaftar({ hadSalah: 2 }) });
    await daftar(db, d.a, { aktorId: p0, kod: KOD_SALAH, sekarang: SEKARANG });
    await daftar(db, d.a, { aktorId: p0, kod: KOD_LAIN, sekarang: SEKARANG }); // reaches the limit: lockout entry
    await daftar(db, d.a, { aktorId: d.a.pengguna[1], kod: KOD_ACAK, sekarang: SEKARANG }); // success entry

    const audit = await senaraiAudit(db, d.a.id, 100);
    expect(audit.map((a) => a.tindakan)).toEqual(expect.arrayContaining(["hadir.kunci", "kehadiran.daftar"]));
    const baris = audit.map((a) => JSON.stringify([a.butiran, a.sasaran]));
    for (const kod of [...(await kodTersimpan(db, "s1")), KOD_SALAH, KOD_LAIN, KOD_ACAK]) {
      for (const b of baris) expect(b).not.toContain(kod);
    }
    for (const a of audit) expect(Object.keys((a.butiran ?? {}) as object)).not.toContain("kod");
  });
});

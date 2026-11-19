import { RalatAkses, senaraiAudit } from "@rangka/teras/pelayan";
import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import { hadTetapanHadir, tetapanHadirLalai } from "../tetapan/skema";
import {
  auditTindakan,
  bacaBaris,
  bilKod,
  MINIT,
  masukKehadiran,
  masukKod,
  salinanOrg,
  simpanTetapan,
  T,
} from "../ujian/bantuSesi";
import { type DuaOrganisasi, masukkanSesi, sediakanDuaOrganisasi, tetapanHadirContoh } from "../ujian/fixture";
import { bacaDenyut, type Denyut } from "./denyut";
import { tutupSesi } from "./sesi";
import type { RekodSesi } from "./sesiTutup";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
});

// Values of the sesi snapshot are chosen here; `saatDenyut` is read from the saved settings below.
const PANJANG_KOD = 4;
const SAAT_PUTARAN = 30;
const PANJANG_TETINGKAP = SAAT_PUTARAN * 1000;
const PANJANG_SESI = 30;
const setelan = tetapanHadirContoh({ panjangKod: PANJANG_KOD, saatPutaran: SAAT_PUTARAN });

const buatSesi = (ganti: Partial<Parameters<typeof masukkanSesi>[1]> = {}): Promise<RekodSesi> =>
  masukkanSesi(db, {
    id: "s1",
    organisasiId: d.a.id,
    pembukaId: d.a.staf,
    mula: T,
    setelan,
    panjangMinit: PANJANG_SESI,
    jangkaan: [d.a.pengguna[0], d.a.pengguna[1]],
    ...ganti,
  });

function urut(...nilai: number[]) {
  let i = 0;
  const acak = (_maks: number): number => nilai[Math.min(i++, nilai.length - 1)] ?? 0;
  return Object.assign(acak, { dipanggil: () => i });
}

async function denyut(sekarang: number, acak = urut(1234), ganti: Partial<Parameters<typeof bacaDenyut>[1]> = {}) {
  return bacaDenyut(db, {
    organisasiId: d.a.id,
    aktorId: d.a.staf, // the opener: staf may show the kod of their own sesi only
    sesiId: "s1",
    sekarang,
    acak,
    ...ganti,
  });
}

async function ok(sekarang: number, acak = urut(1234)): Promise<Denyut> {
  const hasil = await denyut(sekarang, acak);
  if (!hasil.ok) throw new Error(`denyut: ${hasil.ralat}`);
  return hasil.denyut;
}

describe("bacaDenyut: open sesi", () => {
  it("returns the kod, window, time left, polling interval from settings and the counts", async () => {
    const lain =
      tetapanHadirLalai.saatDenyut === hadTetapanHadir.saatDenyut.min
        ? hadTetapanHadir.saatDenyut.maks
        : hadTetapanHadir.saatDenyut.min;
    await simpanTetapan(db, d.a, { ...tetapanHadirContoh(), saatDenyut: lain });
    const sesi = await buatSesi();
    await masukKehadiran(db, sesi, d.a.pengguna[0]); // expected
    await masukKehadiran(db, sesi, d.a.staf); // extra: not on the list

    const sekarang = T + 4 * PANJANG_TETINGKAP + 12_000;
    const p = await ok(sekarang, urut(7));
    expect(p).toEqual({
      keadaan: "dibuka",
      tetingkap: 4,
      bakiMs: PANJANG_TETINGKAP - 12_000,
      saatDenyut: lain,
      kod: "0007",
      kiraan: { x: 1, y: 2, tambahan: 1 },
    });
    expect(p).not.toHaveProperty("adaKod");
    expect(p.keadaan === "dibuka" && p.bakiMs > 0 && p.bakiMs <= PANJANG_TETINGKAP).toBe(true);
  });

  it("two calls in the same window give the same kod and one row; the second draws nothing", async () => {
    const sesi = await buatSesi();
    const a = await ok(T + 1000, urut(55));
    const acak2 = urut(66);
    const b = await ok(T + 9000, acak2);
    expect(a.keadaan).toBe("dibuka");
    expect(b).toMatchObject({ keadaan: "dibuka", kod: a.keadaan === "dibuka" ? a.kod : "" });
    expect(acak2.dipanggil()).toBe(0);
    expect(await bilKod(db, sesi.id)).toBe(1);
  });

  it("at the exact window edge the window advances and a new, different kod is created; 1 ms earlier is the old window", async () => {
    const sesi = await buatSesi();
    const awal = await ok(T + PANJANG_TETINGKAP - 1, urut(1111));
    const tepi = await ok(T + PANJANG_TETINGKAP, urut(1111, 2222));
    const sebelum = await ok(T + PANJANG_TETINGKAP - 1, urut(3333));

    expect(awal).toMatchObject({ tetingkap: 0, kod: "1111", bakiMs: 1 });
    expect(tepi).toMatchObject({ tetingkap: 1, kod: "2222", bakiMs: PANJANG_TETINGKAP });
    expect(sebelum).toMatchObject({ tetingkap: 0, kod: "1111", bakiMs: 1 });
    expect(await bilKod(db, sesi.id)).toBe(2);
  });

  it("at sekarang = mula the first window starts with a full window left", async () => {
    await buatSesi();
    expect(await ok(T, urut(5))).toMatchObject({ tetingkap: 0, bakiMs: PANJANG_TETINGKAP, kod: "0005" });
  });

  it("uses the sesi's snapshot of the rotation, not the current settings", async () => {
    await buatSesi();
    await simpanTetapan(db, d.a, { ...tetapanHadirContoh(), saatPutaran: hadTetapanHadir.saatPutaran.maks });
    expect(await ok(T + PANJANG_TETINGKAP, urut(8))).toMatchObject({ tetingkap: 1, bakiMs: PANJANG_TETINGKAP });
  });
});

describe("bacaDenyut: not started, closed, expired", () => {
  it("not started: no kod field, no row, no write", async () => {
    const sesi = await buatSesi();
    const sebelum = await salinanOrg(db, d.a.id);
    const p = await ok(T - 1);
    expect(p).toEqual({ keadaan: "ditutup", sebab: "belumMula", kiraan: { x: 0, y: 2, tambahan: 0 } });
    expect("kod" in p).toBe(false);
    expect(await bilKod(db, sesi.id)).toBe(0);
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
  });

  it("closed by hand: final count, no kod field, no row created", async () => {
    const sesi = await buatSesi();
    await masukKehadiran(db, sesi, d.a.pengguna[1]);
    await masukKod(db, sesi, 0);
    await tutupSesi(db, { organisasiId: d.a.id, aktorId: d.a.staf, sesiId: sesi.id, sekarang: T + MINIT });

    const p = await ok(T + 2 * MINIT);
    expect(p).toEqual({ keadaan: "ditutup", sebab: "manual", kiraan: { x: 1, y: 2, tambahan: 0 } });
    expect("kod" in p).toBe(false);
    expect(await bilKod(db, sesi.id)).toBe(0);
  });

  it("expired but stored open: closed lazily (tamat = mula + panjang, codes erased, one audit) and answered closed", async () => {
    const sesi = await buatSesi();
    await masukKehadiran(db, sesi, d.a.pengguna[0]);
    await masukKod(db, sesi, 0);
    const tamat = T + PANJANG_SESI * MINIT;

    const p = await ok(tamat);
    expect(p).toEqual({ keadaan: "ditutup", sebab: "tamat", kiraan: { x: 1, y: 2, tambahan: 0 } });
    expect("kod" in p).toBe(false);
    expect(await bacaBaris(db, sesi.id)).toMatchObject({ status: "ditutup", tamat });
    expect(await bilKod(db, sesi.id)).toBe(0);
    const rekod = await auditTindakan(db, d.a.id, "sesi.tutup");
    expect(rekod).toHaveLength(1);
    expect(rekod[0]).toMatchObject({ aktor_id: null, sasaran: `sesi:${sesi.id}`, butiran: { sebab: "tamat" } });

    // A later call finds it closed already and writes nothing more.
    const lagi = await ok(tamat + MINIT);
    expect(lagi).toMatchObject({ keadaan: "ditutup", kiraan: { x: 1, y: 2, tambahan: 0 } });
    expect(await auditTindakan(db, d.a.id, "sesi.tutup")).toHaveLength(1);
  });

  it("one millisecond before the planned end the sesi is still open", async () => {
    await buatSesi();
    const p = await ok(T + PANJANG_SESI * MINIT - 1, urut(3));
    expect(p).toMatchObject({ keadaan: "dibuka" });
    expect(p.keadaan === "dibuka" && p.bakiMs).toBe(1);
  });
});

describe("bacaDenyut: tenancy and access", () => {
  it("unknown id and another organisation's id are both tidakDijumpai, and B is unchanged", async () => {
    await buatSesi({ id: "sb", organisasiId: d.b.id, pembukaId: d.b.staf, jangkaan: [d.b.pengguna[0]] });
    const sebelumB = await salinanOrg(db, d.b.id);
    const sebelumA = await salinanOrg(db, d.a.id);

    expect(await denyut(T, urut(1), { sesiId: "sb" })).toEqual({ ok: false, ralat: "ralat.hadir.tidakDijumpai" });
    expect(await denyut(T, urut(1), { sesiId: "tiada" })).toEqual({ ok: false, ralat: "ralat.hadir.tidakDijumpai" });
    expect(await salinanOrg(db, d.b.id)).toBe(sebelumB);
    expect(await salinanOrg(db, d.a.id)).toBe(sebelumA);
  });

  it("a non-member is refused with RalatAkses and nothing is written", async () => {
    await buatSesi();
    const sebelum = await salinanOrg(db, d.a.id);
    // A member of B only, and a user in neither organisation.
    for (const aktorId of [d.b.staf, d.luar]) {
      await expect(denyut(T, urut(1), { aktorId })).rejects.toBeInstanceOf(RalatAkses);
    }
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
  });
});

describe("bacaDenyut: the kod stays out of audit and results", () => {
  it("no audit row and no closed or error payload contains the kod", async () => {
    const setelanPanjang = tetapanHadirContoh({ panjangKod: 8, saatPutaran: SAAT_PUTARAN });
    const sesi = await buatSesi({ setelan: setelanPanjang });
    const buka = await ok(T + 1000, urut(48_151_623));
    const kod = buka.keadaan === "dibuka" ? buka.kod : "";
    expect(kod).toBe("48151623");

    const tutup = await ok(T + PANJANG_SESI * MINIT); // lazy close writes an audit row
    const tidak = await denyut(T, urut(1), { sesiId: "tiada" });
    expect(await bilKod(db, sesi.id)).toBe(0);

    const audit = JSON.stringify(await senaraiAudit(db, d.a.id, 1000));
    expect(audit).toContain("sesi.tutup");
    expect(audit).not.toContain(kod);
    expect(JSON.stringify([tutup, tidak])).not.toContain(kod);
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import { kiraKehadiran } from "../domain/kiraan";
import {
  acakTerlarang,
  acakTetap,
  bacaCubaan,
  barisKehadiran,
  bilCubaan,
  daftar,
  KOD_ACAK,
  KOD_LAIN,
  KOD_SALAH,
  kodTersimpan,
  LEWAT_MINIT,
  sesiDaftar,
  setelanDaftar,
  TETINGKAP_MS,
  taruhKod,
  tetingkapPada,
} from "../ujian/bantuDaftar";
import { auditTindakan, MINIT, T } from "../ujian/bantuSesi";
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

describe("daftarMasuk: a valid kod", () => {
  it("creates one `hadir` row for an expected person, audits once, and leaves no counter", async () => {
    await sesiDaftar(db, d.a);
    const hasil = await daftar(db, d.a, { aktorId: p0, kod: KOD_ACAK, sekarang: SEKARANG });
    expect(hasil).toEqual({ ok: true, sudahHadir: false, pada: SEKARANG, status: "hadir", dijangka: true });

    const baris = await barisKehadiran(db, "s1");
    expect(baris).toHaveLength(1);
    expect(baris[0]).toMatchObject({
      organisasi_id: d.a.id,
      pengguna_id: p0,
      status: "hadir",
      pada: SEKARANG,
      dijangka: true,
      manual: false,
      ditanda_oleh: null,
    });
    expect(await bilCubaan(db, "s1")).toBe(0);

    const audit = await auditTindakan(db, d.a.id, "kehadiran.daftar");
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      aktor_id: p0,
      sasaran: `kehadiran:${baris[0]?.id}`,
      butiran: { status: "hadir", dijangka: true },
    });
  });

  it("is `lewat` only strictly after the threshold, as the domain defines it", async () => {
    await sesiDaftar(db, d.a);
    const pada = T + LEWAT_MINIT * MINIT;
    const tepat = await daftar(db, d.a, { aktorId: d.a.pengguna[0], kod: KOD_ACAK, sekarang: pada });
    const selepas = await daftar(db, d.a, { aktorId: d.a.pengguna[1], kod: KOD_ACAK, sekarang: pada + 1 });
    expect(tepat).toMatchObject({ ok: true, status: "hadir" });
    expect(selepas).toMatchObject({ ok: true, status: "lewat" });
  });

  it("uses the lateness copied onto the sesi, not the current settings", async () => {
    await sesiDaftar(db, d.a, { setelan: setelanDaftar({ lewatMinit: 0 }) });
    const hasil = await daftar(db, d.a, { aktorId: p0, kod: KOD_ACAK, sekarang: T + 1 });
    expect(hasil).toMatchObject({ ok: true, status: "lewat" });
  });

  it("records a member off the list as an extra, counted in neither x nor y", async () => {
    await sesiDaftar(db, d.a, { jangkaan: [p0] });
    const a = await daftar(db, d.a, { aktorId: p0, kod: KOD_ACAK, sekarang: SEKARANG });
    const b = await daftar(db, d.a, { aktorId: d.a.staf, kod: KOD_ACAK, sekarang: SEKARANG });
    expect(a).toMatchObject({ ok: true, dijangka: true });
    expect(b).toMatchObject({ ok: true, dijangka: false });

    const baris = await barisKehadiran(db, "s1");
    const k = kiraKehadiran(
      [p0],
      baris.map((r) => ({ penggunaId: r.pengguna_id, status: r.status })),
    );
    expect({ x: k.x, y: k.y, tambahan: k.tambahan }).toEqual({ x: 1, y: 1, tambahan: 1 });
    expect(baris.find((r) => r.pengguna_id === d.a.staf)?.dijangka).toBe(false);
  });
});

describe("daftarMasuk: already marked", () => {
  it("answers `sudahHadir` with the first `pada`, valid or wrong kod, one row, no counter", async () => {
    await sesiDaftar(db, d.a);
    await daftar(db, d.a, { aktorId: p0, kod: KOD_ACAK, sekarang: SEKARANG });
    const lagi = await daftar(db, d.a, { aktorId: p0, kod: KOD_ACAK, sekarang: SEKARANG + 5000 });
    const salah = await daftar(db, d.a, {
      aktorId: p0,
      kod: KOD_SALAH,
      sekarang: SEKARANG + 9000,
      acak: acakTerlarang,
    });
    expect(lagi).toEqual({ ok: true, sudahHadir: true, pada: SEKARANG });
    expect(salah).toEqual({ ok: true, sudahHadir: true, pada: SEKARANG });

    const baris = await barisKehadiran(db, "s1");
    expect(baris).toHaveLength(1);
    expect(baris[0]).toMatchObject({ pada: SEKARANG, status: "hadir" });
    expect(await bilCubaan(db, "s1")).toBe(0);
    expect(await auditTindakan(db, d.a.id, "kehadiran.daftar")).toHaveLength(1);
  });
});

describe("daftarMasuk: windows and grace", () => {
  const n = 4;
  const sekarang = T + n * TETINGKAP_MS + 1000;

  it("accepts the kod of window n−1 with grace 1 and refuses it with grace 0", async () => {
    const dengan = await sesiDaftar(db, d.a, { id: "g1", setelan: setelanDaftar({ grace: 1 }) });
    const tanpa = await sesiDaftar(db, d.a, { id: "g0", setelan: setelanDaftar({ grace: 0 }) });
    await taruhKod(db, dengan, n - 1, KOD_LAIN);
    await taruhKod(db, tanpa, n - 1, KOD_LAIN);

    const a = await daftar(db, d.a, { sesiId: "g1", aktorId: p0, kod: KOD_LAIN, sekarang });
    const b = await daftar(db, d.a, { sesiId: "g0", aktorId: p0, kod: KOD_LAIN, sekarang });
    expect(a).toMatchObject({ ok: true, sudahHadir: false });
    expect(b).toEqual({ ok: false, ralat: "ralat.hadir.kodSalah" });
    expect(await barisKehadiran(db, "g0")).toHaveLength(0);
  });

  it("accepts the current kod in both cases", async () => {
    for (const grace of [0, 1] as const) {
      await sesiDaftar(db, d.a, { id: `c${grace}`, setelan: setelanDaftar({ grace }) });
      const hasil = await daftar(db, d.a, { sesiId: `c${grace}`, aktorId: p0, kod: KOD_ACAK, sekarang });
      expect(hasil).toMatchObject({ ok: true });
    }
  });

  it("refuses the kod of window n−2 and of window n+1", async () => {
    const sesi = await sesiDaftar(db, d.a);
    await taruhKod(db, sesi, n - 2, "22222222");
    await taruhKod(db, sesi, n + 1, "33333333");
    for (const [aktorId, kod] of [
      [p0, "22222222"],
      [d.a.pengguna[1], "33333333"],
    ] as const) {
      expect(await daftar(db, d.a, { aktorId, kod, sekarang })).toEqual({ ok: false, ralat: "ralat.hadir.kodSalah" });
    }
    expect(await barisKehadiran(db, "s1")).toHaveLength(0);
    expect(tetingkapPada(sesi, sekarang)).toBe(n);
  });

  it("never creates a past window: with no row for n−1 only the current one is stored", async () => {
    await sesiDaftar(db, d.a);
    await daftar(db, d.a, { aktorId: p0, kod: KOD_SALAH, sekarang });
    expect(await kodTersimpan(db, "s1")).toEqual([KOD_ACAK]);
  });
});

describe("daftarMasuk: wrong shape", () => {
  it("counts a short, long, non-digit or empty value as a wrong code", async () => {
    await sesiDaftar(db, d.a, { setelan: setelanDaftar({ hadSalah: 10 }) });
    const taip = [KOD_ACAK.slice(1), `${KOD_ACAK}0`, "1234567a", ""];
    for (const [i, kod] of taip.entries()) {
      const hasil = await daftar(db, d.a, { aktorId: p0, kod, sekarang: SEKARANG + i });
      expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.kodSalah" });
      expect((await bacaCubaan(db, "s1", p0))?.bil).toBe(i + 1);
    }
    expect(await barisKehadiran(db, "s1")).toHaveLength(0);
  });

  it("treats a value that is not a string as a wrong code", async () => {
    await sesiDaftar(db, d.a);
    const hasil = await daftar(db, d.a, { aktorId: p0, kod: 12_345_678 as unknown as string, sekarang: SEKARANG });
    expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.kodSalah" });
    expect((await bacaCubaan(db, "s1", p0))?.bil).toBe(1);
  });
});

describe("daftarMasuk: the counter commits", () => {
  it("keeps the wrong-attempt counter after a returned `kodSalah`", async () => {
    await sesiDaftar(db, d.a);
    await daftar(db, d.a, { aktorId: p0, kod: KOD_SALAH, sekarang: SEKARANG });
    expect(await bacaCubaan(db, "s1", p0)).toMatchObject({ bil: 1, kunci_hingga: null, dikemas_kini_pada: SEKARANG });
    await daftar(db, d.a, { aktorId: p0, kod: KOD_SALAH, sekarang: SEKARANG + 1, acak: acakTetap });
    expect((await bacaCubaan(db, "s1", p0))?.bil).toBe(2);
  });
});

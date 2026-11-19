// "My attendance" (R10): `kehadiranSaya` reads only the actor's own rows of one organisation, derives "tidak hadir" for
// closed sesi, writes nothing, and never exposes the marker of a manual mark. Settings come from fixtures; no default is asserted.

import { RalatAkses } from "@rangka/teras/pelayan";
import { buatPenggunaDanAhli } from "@rangka/teras/ujian";
import { beforeEach, describe, expect, it } from "vitest";
import { kehadiran } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import { bacaBaris, MINIT, salinanOrg, T } from "../ujian/bantuSesi";
import { type DuaOrganisasi, masukkanSesi, type OrganisasiContoh, sediakanDuaOrganisasi } from "../ujian/fixture";
import { type HasilKehadiranSaya, kehadiranSaya } from "./kehadiran";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
});

const HARI = 86_400_000;
const PANJANG = 30;
/** After every sesi of these tests has ended. */
const KEMUDIAN = T + 100 * HARI;
const HAD = 50;

function lihat(org: OrganisasiContoh, aktorId: string, ganti: { sekarang?: number; had?: number } = {}) {
  return kehadiranSaya(db, {
    organisasiId: org.id,
    aktorId,
    sekarang: ganti.sekarang ?? KEMUDIAN,
    had: ganti.had ?? HAD,
  });
}

/** A sesi that was closed by hand `PANJANG` minutes after it started (`tamat` set), or one still stored open. */
async function sesi(id: string, org: OrganisasiContoh, mula: number, jangkaan: string[], tutup = true) {
  await masukkanSesi(db, {
    id,
    organisasiId: org.id,
    pembukaId: org.staf,
    mula,
    jangkaan,
    panjangMinit: PANJANG,
    ...(tutup ? { tamat: mula + PANJANG * MINIT } : {}),
  });
}

async function tandaDb(
  org: OrganisasiContoh,
  sesiId: string,
  penggunaId: string,
  p: { status?: "hadir" | "lewat"; pada: number; oleh?: string; dijangka?: boolean },
) {
  await db.insert(kehadiran).values({
    id: `k-${sesiId}-${penggunaId}`,
    organisasi_id: org.id,
    sesi_id: sesiId,
    pengguna_id: penggunaId,
    status: p.status ?? "hadir",
    pada: p.pada,
    dijangka: p.dijangka ?? true,
    manual: p.oleh !== undefined,
    ditanda_oleh: p.oleh ?? null,
  });
}

const idSesi = (h: HasilKehadiranSaya) => h.baris.map((b) => b.sesiId);

describe("kehadiranSaya: scope", () => {
  it("every role sees only its own rows, never another member's", async () => {
    const [p0, p1] = d.a.pengguna;
    await sesi("s1", d.a, T, [p0, p1]);
    await tandaDb(d.a, "s1", p0, { pada: T + MINIT });
    await tandaDb(d.a, "s1", p1, { status: "lewat", pada: T + 20 * MINIT });
    await tandaDb(d.a, "s1", d.a.staf, { pada: T + 2 * MINIT, dijangka: false });
    await tandaDb(d.a, "s1", d.a.pentadbir, { pada: T + 3 * MINIT, dijangka: false });

    const hasil = {
      p0: await lihat(d.a, p0),
      p1: await lihat(d.a, p1),
      staf: await lihat(d.a, d.a.staf),
      pentadbir: await lihat(d.a, d.a.pentadbir),
    };
    expect(hasil.p0.baris.map((b) => [b.status, b.pada])).toEqual([["hadir", T + MINIT]]);
    expect(hasil.p1.baris.map((b) => [b.status, b.pada])).toEqual([["lewat", T + 20 * MINIT]]);
    expect(hasil.staf.baris.map((b) => b.pada)).toEqual([T + 2 * MINIT]);
    expect(hasil.pentadbir.baris.map((b) => b.pada)).toEqual([T + 3 * MINIT]);
  });

  it("never lists rows of another organisation, even for a person who belongs to both", async () => {
    const [p0] = d.a.pengguna;
    await buatPenggunaDanAhli(db, d.b.id, p0, "pengguna");
    await sesi("sa", d.a, T, [p0]);
    await sesi("sb-hadir", d.b, T + HARI, [p0]);
    await sesi("sb-tiada", d.b, T + 2 * HARI, [p0]);
    await tandaDb(d.b, "sb-hadir", p0, { pada: T + HARI + MINIT });

    const dalamA = await lihat(d.a, p0);
    expect(idSesi(dalamA)).toEqual(["sa"]);
    expect(dalamA.jumlah).toEqual({ hadir: 0, lewat: 0, tidakHadir: 1 });
    const dalamB = await lihat(d.b, p0);
    expect(idSesi(dalamB)).toEqual(["sb-tiada", "sb-hadir"]);
    expect(dalamB.jumlah).toEqual({ hadir: 1, lewat: 0, tidakHadir: 1 });
  });

  it("refuses a non-member, and a member of another organisation only", async () => {
    for (const aktorId of [d.luar, d.b.pengguna[0]]) {
      await expect(lihat(d.a, aktorId)).rejects.toBeInstanceOf(RalatAkses);
    }
  });
});

describe("kehadiranSaya: tidak hadir", () => {
  it("lists only closed sesi the person was expected in and has no row for", async () => {
    const [p0, p1] = d.a.pengguna;
    await sesi("tutup-jangka", d.a, T, [p0]);
    await sesi("tutup-lain", d.a, T + HARI, [p1]);
    await sesi("tutup-ada", d.a, T + 2 * HARI, [p0]);
    await tandaDb(d.a, "tutup-ada", p0, { pada: T + 2 * HARI + MINIT });
    await sesi("buka", d.a, T + 3 * HARI, [p0], false);

    const hasil = await lihat(d.a, p0, { sekarang: T + 3 * HARI + 5 * MINIT });
    expect(hasil.baris.map((b) => [b.sesiId, b.status])).toEqual([
      ["tutup-ada", "hadir"],
      ["tutup-jangka", "tidakHadir"],
    ]);
    expect(hasil.baris.find((b) => b.status === "tidakHadir")).toMatchObject({ pada: null, manual: false });
    expect(hasil.jumlah).toEqual({ hadir: 1, lewat: 0, tidakHadir: 1 });
  });

  it("leaves out an open sesi without a row and one that has not started", async () => {
    const [p0] = d.a.pengguna;
    await sesi("buka", d.a, T, [p0], false);
    await sesi("belum", d.a, T + 5 * HARI, [p0], false);
    const hasil = await lihat(d.a, p0, { sekarang: T + 5 * MINIT });
    expect(hasil.baris).toEqual([]);
    expect(hasil.jumlah).toEqual({ hadir: 0, lewat: 0, tidakHadir: 0 });
  });

  it("reads a sesi past its end as closed, and writes nothing", async () => {
    const [p0] = d.a.pengguna;
    await sesi("luput", d.a, T, [p0], false);
    const sebelum = await salinanOrg(db, d.a.id);

    const hasil = await lihat(d.a, p0, { sekarang: T + (PANJANG + 1) * MINIT });
    expect(hasil.baris).toHaveLength(1);
    expect(hasil.baris[0]).toMatchObject({
      sesiId: "luput",
      status: "tidakHadir",
      keadaan: { jenis: "ditutup", sebab: "tamat" },
    });
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
    expect((await bacaBaris(db, "luput")).status).toBe("dibuka");
  });

  it("gives a sesi the person attended its own state, open or past its end", async () => {
    const [p0] = d.a.pengguna;
    await sesi("buka", d.a, T, [p0], false);
    await tandaDb(d.a, "buka", p0, { pada: T + MINIT });
    const semasa = await lihat(d.a, p0, { sekarang: T + 5 * MINIT });
    expect(semasa.baris[0]?.keadaan).toEqual({ jenis: "dibuka" });
    const lepas = await lihat(d.a, p0, { sekarang: T + (PANJANG + 10) * MINIT });
    expect(lepas.baris[0]?.keadaan).toEqual({ jenis: "ditutup", sebab: "tamat" });
  });
});

describe("kehadiranSaya: the row", () => {
  it("flags a manual mark and carries no marker, no id and no name of anybody else", async () => {
    const [p0] = d.a.pengguna;
    await sesi("s1", d.a, T, [p0]);
    await tandaDb(d.a, "s1", p0, { status: "lewat", pada: T + 20 * MINIT, oleh: d.a.staf });

    const hasil = await lihat(d.a, p0);
    expect(hasil.baris).toHaveLength(1);
    expect(hasil.baris[0]).toMatchObject({
      sesiId: "s1",
      status: "lewat",
      pada: T + 20 * MINIT,
      manual: true,
      mula: T,
    });
    expect(Object.keys(hasil.baris[0] ?? {}).sort()).toEqual([
      "jenis",
      "keadaan",
      "manual",
      "mula",
      "pada",
      "sesiId",
      "status",
      "tajuk",
    ]);
    const teks = JSON.stringify(hasil);
    for (const lain of [d.a.staf, d.a.pentadbir, d.a.pengguna[1], d.b.staf]) expect(teks).not.toContain(lain);
    expect(hasil.jumlah).toEqual({ hadir: 0, lewat: 1, tidakHadir: 0 });
  });

  it("orders newest sesi first, limits the rows and totals over all of them", async () => {
    const [p0] = d.a.pengguna;
    // Oldest first: s0 hadir, s1 tidak hadir, s2 lewat, s3 hadir, s4 tidak hadir.
    for (let i = 0; i < 5; i++) await sesi(`s${i}`, d.a, T + i * HARI, [p0]);
    await tandaDb(d.a, "s0", p0, { pada: T });
    await tandaDb(d.a, "s2", p0, { status: "lewat", pada: T + 2 * HARI });
    await tandaDb(d.a, "s3", p0, { pada: T + 3 * HARI });

    const semua = await lihat(d.a, p0);
    expect(idSesi(semua)).toEqual(["s4", "s3", "s2", "s1", "s0"]);
    const terhad = await lihat(d.a, p0, { had: 3 });
    expect(idSesi(terhad)).toEqual(["s4", "s3", "s2"]);
    expect(terhad.jumlah).toEqual({ hadir: 2, lewat: 1, tidakHadir: 2 });
    expect(terhad.jumlah).toEqual(semua.jumlah);
  });

  it("returns an empty list and zero totals for a member with nothing", async () => {
    expect(await lihat(d.a, d.a.pengguna[0])).toEqual({ baris: [], jumlah: { hadir: 0, lewat: 0, tidakHadir: 0 } });
  });
});

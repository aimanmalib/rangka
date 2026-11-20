// eksportLaporanHadir (R13, R10, R1, R6): pentadbir only with nothing read or audited for anyone else, rows of THIS
// organisation only, exactly the sesi of the report page, one audit row per export without a kod or a name (P12), and the
// three row kinds. Fixtures only; no default is asserted.

import { tetapanLalai } from "@rangka/teras";
import { RalatAkses, skema } from "@rangka/teras/pelayan";
import { tulisTetapanOrg } from "@rangka/teras/ujian";
import { inArray } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import { csvLaporanHadir, type DataEksport, type JenisBaris } from "../domain/laporanCsv";
import { acakTetap, KOD_ACAK, sesiDaftar } from "../ujian/bantuDaftar";
import { PANJANG_LAPORAN, SELASA_PAGI, sesiLaporan, tandaLaporan } from "../ujian/bantuLaporan";
import { KL, teksContoh } from "../ujian/bantuLaporanCsv";
import { auditTindakan, MINIT, salinanOrg } from "../ujian/bantuSesi";
import { type DuaOrganisasi, type OrganisasiContoh, sediakanDuaOrganisasi } from "../ujian/fixture";
import { pastikanKod } from "./kod";
import { lihatLaporanHadir } from "./laporan";
import { eksportLaporanHadir, type ParamEksportHadir } from "./laporanEksport";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;

const HAD = 50;
const MINGGU = { dari: "2030-01-07", hingga: "2030-01-13" };
const KEMUDIAN = Date.UTC(2031, 0, 1);
const TINDAKAN = "laporan.hadir.eksport";

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
  for (const o of [d.a, d.b]) await tulisTetapanOrg(db, o.id, { ...tetapanLalai, zonMasa: KL });
});

function eksport(baris: JenisBaris, ganti: Partial<ParamEksportHadir> = {}, org = d.a, aktorId = org.pentadbir) {
  return eksportLaporanHadir(db, {
    organisasiId: org.id,
    aktorId,
    jenis: "minggu",
    tarikh: "2030-01-08",
    sekarang: KEMUDIAN,
    mulaMinggu: 1,
    hadSesi: HAD,
    baris,
    ...ganti,
  });
}

async function data(baris: JenisBaris, ganti: Partial<ParamEksportHadir> = {}, org = d.a): Promise<DataEksport> {
  const h = await eksport(baris, ganti, org);
  if (!h.ok) throw new Error(`expected an export, got ${h.ralat}`);
  return h.data;
}

function sesi(id: string, org: OrganisasiContoh, mula: number, jangkaan: string[] = [], buka = false) {
  return sesiLaporan(db, id, org, mula, jangkaan, buka);
}

type GantiTanda = Parameters<typeof tandaLaporan>[4];
const tanda = (org: OrganisasiContoh, sesiId: string, penggunaId: string, ganti?: GantiTanda) =>
  tandaLaporan(db, org, sesiId, penggunaId, ganti);

const bilAudit = async (org: OrganisasiContoh) => (await auditTindakan(db, org.id, TINDAKAN)).length;

describe("eksportLaporanHadir: access (R10)", () => {
  it("refuses staf, pengguna, a non-member and an unknown organisation, with no audit row and no change", async () => {
    await sesi("a1", d.a, SELASA_PAGI, [d.a.pengguna[0]]);
    const sebelum = await salinanOrg(db, d.a.id);
    for (const aktor of [d.a.staf, d.a.pengguna[0], d.luar, d.b.pentadbir]) {
      await expect(eksport("kehadiran", {}, d.a, aktor)).rejects.toBeInstanceOf(RalatAkses);
    }
    await expect(eksportLaporanHadir(db, { ...(await param()), organisasiId: "tiada-org" })).rejects.toBeInstanceOf(
      RalatAkses,
    );
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
    expect(await bilAudit(d.a)).toBe(0);
  });

  async function param(): Promise<ParamEksportHadir> {
    return {
      organisasiId: d.a.id,
      aktorId: d.a.pentadbir,
      jenis: "minggu",
      tarikh: "2030-01-08",
      sekarang: KEMUDIAN,
      mulaMinggu: 1,
      hadSesi: HAD,
      baris: "sesi",
    };
  }
});

describe("eksportLaporanHadir: rows", () => {
  it("holds only the sesi, people and records of this organisation", async () => {
    await sesi("a1", d.a, SELASA_PAGI, [d.a.pengguna[0], d.a.pengguna[1]]);
    await tanda(d.a, "a1", d.a.pengguna[0]);
    await sesi("b1", d.b, SELASA_PAGI, [d.b.pengguna[0]]);
    await tanda(d.b, "b1", d.b.pengguna[0]);

    for (const baris of ["sesi", "orang", "kehadiran"] as const) {
      const teks = JSON.stringify((await data(baris)).rows);
      expect(teks, baris).not.toContain("b1");
      for (const id of [d.b.pengguna[0], d.b.pengguna[1], d.b.staf, d.b.pentadbir]) expect(teks).not.toContain(id);
    }
    const sesiB = await data("sesi", {}, d.b);
    if (sesiB.baris !== "sesi") throw new Error("wrong kind");
    expect(sesiB.rows.map((r) => r.sesiId)).toEqual(["b1"]);
  });

  it("is exactly the sesi of the report page: same period, same cut, same order", async () => {
    for (const [i, id] of ["a1", "a2", "a3"].entries()) await sesi(id, d.a, SELASA_PAGI + i * 60 * MINIT);
    const halaman = await lihatLaporanHadir(db, {
      organisasiId: d.a.id,
      aktorId: d.a.pentadbir,
      jenis: "minggu",
      tarikh: "2030-01-08",
      sekarang: KEMUDIAN,
      mulaMinggu: 1,
      hadSesi: 2,
    });
    if (!halaman.ok) throw new Error("report refused");
    const fail = await eksport("sesi", { hadSesi: 2 });
    if (!fail.ok || fail.data.baris !== "sesi") throw new Error("export refused");
    expect(fail.dipotong).toBe(halaman.dipotong);
    expect(fail.dipotong).toBe(true);
    expect(fail.data.rows.map((r) => r.sesiId)).toEqual(halaman.sesi.map((r) => r.sesiId));
    expect(fail.data.rows.map((r) => r.sesiId)).toEqual(["a1", "a2"]);
  });

  it("sesi: a closed sesi has its end, a sesi still open has none and is not final", async () => {
    await sesi("a1", d.a, SELASA_PAGI);
    await sesi("a2", d.a, SELASA_PAGI + 120 * MINIT, [], true);
    const r = await data("sesi", { sekarang: SELASA_PAGI + 130 * MINIT });
    if (r.baris !== "sesi") throw new Error("wrong kind");
    expect(r.rows.map((b) => [b.sesiId, b.muktamad, b.tamat])).toEqual([
      ["a1", true, SELASA_PAGI + PANJANG_LAPORAN * MINIT],
      ["a2", false, null],
    ]);
  });

  it("sesi: a sesi that ran out but was not swept yet ends at its planned end", async () => {
    await sesi("a1", d.a, SELASA_PAGI, [], true);
    const r = await data("sesi");
    if (r.baris !== "sesi") throw new Error("wrong kind");
    expect(r.rows[0]).toMatchObject({ muktamad: true, tamat: SELASA_PAGI + PANJANG_LAPORAN * MINIT });
  });

  it("orang: names and the final-only counts", async () => {
    await sesi("a1", d.a, SELASA_PAGI, [d.a.pengguna[0], d.a.pengguna[1]]);
    await tanda(d.a, "a1", d.a.pengguna[0]);
    const r = await data("orang");
    if (r.baris !== "orang") throw new Error("wrong kind");
    const nama = await namaIkutId([d.a.pengguna[0], d.a.pengguna[1]]);
    expect(r.rows.map((o) => [o.nama, o.dijangka, o.hadirJumlah]).sort()).toEqual(
      [
        [nama.get(d.a.pengguna[0]), 1, 1],
        [nama.get(d.a.pengguna[1]), 1, 0],
      ].sort(),
    );
  });

  it("kehadiran: records with the manual flag and extras, and absent rows for a final sesi only", async () => {
    const [p0, p1] = d.a.pengguna;
    await sesi("a1", d.a, SELASA_PAGI, [p0, p1]);
    await tanda(d.a, "a1", p0, { manual: true, ditanda_oleh: d.a.staf });
    await tanda(d.a, "a1", d.a.staf, { dijangka: false });
    await sesi("a2", d.a, SELASA_PAGI + 120 * MINIT, [p0, p1], true);

    const r = await data("kehadiran", { sekarang: SELASA_PAGI + 130 * MINIT });
    if (r.baris !== "kehadiran") throw new Error("wrong kind");
    const ringkas = r.rows.map((b) => [b.sesiId, b.penggunaId, b.status, b.dijangka, b.manual]);
    expect(ringkas).toHaveLength(3);
    expect(ringkas).toContainEqual(["a1", p0, "hadir", true, true]);
    expect(ringkas).toContainEqual(["a1", d.a.staf, "hadir", false, false]);
    expect(ringkas).toContainEqual(["a1", p1, "tidakHadir", true, false]);
    expect(r.rows.every((b) => b.sesiId === "a1")).toBe(true); // a2 is open: no absent rows for it
  });

  it("an empty period is a success with no rows", async () => {
    const r = await eksport("kehadiran", { tarikh: "2031-06-10" });
    expect(r.ok && r.data.rows).toEqual([]);
  });

  it("a date that is not real is refused with a key, and writes no audit row", async () => {
    const r = await eksport("sesi", { tarikh: "2030-13-45" });
    expect(r).toMatchObject({ ok: false, ralat: "ralat.hadir.tarikhTidakSah" });
    expect(await bilAudit(d.a)).toBe(0);
  });
});

describe("eksportLaporanHadir: audit (R6, R13) and P12", () => {
  it("appends one row per export with the period, kind and count, and nothing else", async () => {
    await sesi("a1", d.a, SELASA_PAGI, [d.a.pengguna[0]]);
    await sesi("a2", d.a, SELASA_PAGI + 60 * MINIT, [d.a.pengguna[0]]);
    await eksport("sesi");
    const [baris] = await auditTindakan(db, d.a.id, TINDAKAN);
    expect(baris).toMatchObject({
      aktor_id: d.a.pentadbir,
      sasaran: `laporan:minggu:${MINGGU.dari}:${MINGGU.hingga}`,
      butiran: { tempoh: "minggu", baris: "sesi", ...MINGGU, bilBaris: 2 },
    });
    await eksport("kehadiran");
    await eksport("orang", { tarikh: "2031-06-10" });
    expect(await bilAudit(d.a)).toBe(3);
    expect(await bilAudit(d.b)).toBe(0);
    const butiran = (await auditTindakan(db, d.a.id, TINDAKAN)).map((a) => a.butiran);
    const kosong = { tempoh: "minggu", baris: "orang", dari: "2031-06-09", hingga: "2031-06-15", bilBaris: 0 };
    expect(butiran).toContainEqual(kosong);
  });

  it("no stored kod appears in the audit row or in the CSV text", async () => {
    const [p0, p1] = d.a.pengguna;
    const s = await sesiDaftar(db, d.a, { id: "a1", mula: SELASA_PAGI, jangkaan: [p0, p1] });
    const kod = await db.transaction((tx) => pastikanKod(tx, s, 0, acakTetap));
    expect(kod).toBe(KOD_ACAK);
    await tanda(d.a, "a1", p0);

    const nama = await namaIkutId([p0, p1]);
    for (const baris of ["sesi", "orang", "kehadiran"] as const) {
      const h = await eksport(baris); // the sesi ran out, so it is final; its stored code is still in the table
      if (!h.ok) throw new Error("export refused");
      const csv = csvLaporanHadir(h.data, teksContoh());
      expect(csv).not.toContain(kod);
      expect(JSON.stringify(h.data)).not.toContain(kod);
    }
    const audit = JSON.stringify(await auditTindakan(db, d.a.id, TINDAKAN));
    expect(audit).not.toContain(kod);
    expect(audit).not.toMatch(/"kod"/);
    for (const n of nama.values()) expect(audit).not.toContain(n);
    expect(await auditTindakan(db, d.a.id, TINDAKAN)).toHaveLength(3);
  });
});

async function namaIkutId(ids: string[]): Promise<Map<string, string>> {
  const baris = await db
    .select({ id: skema.pengguna.id, name: skema.pengguna.name })
    .from(skema.pengguna)
    .where(inArray(skema.pengguna.id, ids));
  return new Map(baris.map((b) => [b.id, b.name]));
}
